import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function textValue(value: unknown) {
  return typeof value === 'string' ? value : null
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return respond({}, 204)
  if (request.method !== 'POST') return respond({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    return respond({ error: 'Konfigurasi server pembayaran belum lengkap.' }, 500)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return respond({ error: 'Permintaan tidak valid.' }, 400)
  }

  if (body.action === 'sumopod-webhook' || request.headers.has('x-webhook-token')) {
    const webhookToken = Deno.env.get('SUMOPOD_WEBHOOK_TOKEN')
    if (!webhookToken) return respond({ error: 'Webhook Sumopod belum dikonfigurasi.' }, 500)
    if (request.headers.get('x-webhook-token') !== webhookToken) {
      return respond({ error: 'Token webhook tidak valid.' }, 401)
    }

    const rawPayload = body.payload ?? body.data ?? body
    const payload = rawPayload && typeof rawPayload === 'object'
      ? rawPayload as Record<string, unknown>
      : body
    const orderId = textValue(payload.order_id)
      ?? textValue(payload.orderId)
      ?? textValue(payload.reference_id)
      ?? textValue(payload.payment_id)
    const completedStatuses = ['completed', 'success', 'paid', 'succeeded', 'payment.completed', 'payment_success', 'payment.succeeded']
    const statuses = [
      payload.status,
      payload.event_type,
      payload.event,
      payload.payment_status,
    ].filter((value): value is string => typeof value === 'string').map((value) => value.toLowerCase())

    if (!orderId) return respond({ error: 'Order ID tidak ditemukan.' }, 400)
    if (!statuses.some((status) => completedStatuses.includes(status))) {
      return respond({ received: true, status: statuses[0] ?? 'unknown' })
    }

    const { data: payment, error: paymentError } = await admin
      .from('payment_requests')
      .select('id')
      .eq('provider_order_id', orderId)
      .eq('status', 'pending')
      .maybeSingle()
    if (paymentError) return respond({ error: 'Pembayaran tidak dapat dicari.' }, 500)
    if (!payment) return respond({ received: true })

    const { error } = await admin.rpc('activate_provider_payment', {
      p_request_id: payment.id,
      p_provider_status: 'completed',
    })
    if (error) return respond({ error: 'Pembayaran tidak dapat diaktifkan.' }, 500)
    return respond({ received: true, activated: true })
  }

  const authHeader = request.headers.get('Authorization')
  if (!authHeader) return respond({ error: 'Autentikasi diperlukan.' }, 401)
  const authClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: { user }, error: authError } = await authClient.auth.getUser()
  if (authError || !user) return respond({ error: 'Sesi tidak valid.' }, 401)

  if (body.action !== 'create-payment') return respond({ error: 'Aksi tidak dikenal.' }, 400)
  const period = body.period
  if (period !== 'daily' && period !== 'monthly') {
    return respond({ error: 'Paket tidak valid.' }, 400)
  }

  const apiKey = Deno.env.get('SUMOPOD_API_KEY')
  if (!apiKey) return respond({ error: 'SUMOPOD_API_KEY belum dikonfigurasi.' }, 500)

  const environment = Deno.env.get('SUMOPOD_ENVIRONMENT') === 'production'
    ? 'production'
    : 'sandbox'
  const sumopodBaseUrl = Deno.env.get('SUMOPOD_API_URL')
    ?? (environment === 'production'
      ? 'https://api-gate-v2.sumopod.com'
      : 'https://api-gate-v2.sumopod.com')

  const { data: pending } = await admin
    .from('payment_requests')
    .select('id')
    .eq('user_id', user.id)
    .eq('status', 'pending')
    .maybeSingle()
  if (pending) return respond({ error: 'Anda sudah memiliki pembayaran yang menunggu verifikasi.' }, 409)

  const orderId = `RL-${period === 'daily' ? 'DAY' : 'MON'}-${crypto.randomUUID()}`
  const amount = period === 'daily' ? 1500 : 30000
  const insert = await admin
    .from('payment_requests')
    .insert({
      user_id: user.id,
      plan: 'pro',
      billing_period: period,
      provider: 'sumopod',
      provider_order_id: orderId,
    })
    .select('id')
    .single()
  if (insert.error) return respond({ error: 'Permintaan pembayaran gagal dibuat.' }, 500)

  const origin = textValue(body.success_return_url)
  const appOrigin = origin || Deno.env.get('APP_ORIGIN') || 'https://researchlens.site'

  const payload = {
    order_id: orderId,
    amount,
    currency: 'IDR',
    expires_in_hours: period === 'daily' ? 24 : 24,
    success_return_url: `${appOrigin}/?payment=success`,
    cancel_return_url: `${appOrigin}/?payment=cancelled`,
    payment_method_type_code: 'QRIS',
    environment,
  }

  const paymentResponse = await fetch(
    `${sumopodBaseUrl}/webhook/sumopod/managed-payment/create-payment-link`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Api-Key': apiKey },
      body: JSON.stringify(payload),
    },
  )
  const paymentData = await paymentResponse.json().catch(() => null) as Record<string, unknown> | null
  if (!paymentResponse.ok) {
    await admin.from('payment_requests').delete().eq('id', insert.data.id)
    return respond({ error: textValue(paymentData?.error) ?? 'Link pembayaran gagal dibuat.' }, 502)
  }

  const paymentLinkUrl = textValue(paymentData?.payment_link_url)
    ?? textValue((paymentData?.data as Record<string, unknown> | undefined)?.payment_link_url)
  const providerReference = textValue(paymentData?.reference_id)
    ?? textValue((paymentData?.data as Record<string, unknown> | undefined)?.reference_id)
  if (!paymentLinkUrl) {
    await admin.from('payment_requests').delete().eq('id', insert.data.id)
    return respond({ error: 'Provider tidak mengembalikan tautan pembayaran.' }, 502)
  }

  await admin
    .from('payment_requests')
    .update({
      provider_payment_url: paymentLinkUrl,
      provider_reference: providerReference,
      provider_status: 'pending',
    })
    .eq('id', insert.data.id)

  return respond({
    payment_request_id: insert.data.id,
    payment_url: paymentLinkUrl,
    amount,
  })
})
