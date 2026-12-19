import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return respond({ ok: true })
  if (req.method !== 'POST') return respond({ error: 'Method not allowed' }, 405)

  const authorization = req.headers.get('Authorization')
  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!authorization || !url || !anonKey || !serviceRoleKey) {
    return respond({ error: 'Authentication or server configuration missing' }, 401)
  }

  const callerClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } })
  const { data: { user: caller }, error: authError } = await callerClient.auth.getUser()
  if (authError || !caller) return respond({ error: 'Invalid or expired session' }, 401)

  const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false } })
  const { data: callerProfile, error: roleError } = await admin.from('profiles').select('role').eq('id', caller.id).single()
  if (roleError || callerProfile?.role !== 'admin') return respond({ error: 'Administrator access required' }, 403)

  try {
    const body = await req.json()
    if (body.action === 'list-users') {
      const [
        { data: profileRows, error: profileError },
        { data: usageRows, error: usageError },
        { data: authUsers, error: usersError },
        { count: projectCount, error: projectsError },
        { count: paperCount, error: papersError },
      ] = await Promise.all([
        admin.from('profiles').select('id, full_name, plan, plan_expires_at, role, created_at').order('created_at', { ascending: false }),
        admin.from('ai_usage').select('user_id, usage_count, month').eq('month', new Date().toISOString().slice(0, 7) + '-01'),
        admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
        admin.from('projects').select('id', { count: 'exact', head: true }),
        admin.from('papers').select('id', { count: 'exact', head: true }),
      ])
      if (profileError || usageError || usersError || projectsError || papersError) {
        console.error('Admin list users failed', profileError ?? usageError ?? usersError ?? projectsError ?? papersError)
        return respond({ error: 'Could not load user accounts' }, 500)
      }
      const emailById = new Map((authUsers?.users ?? []).map((item) => [item.id, item.email ?? '']))
      const usageById = new Map((usageRows ?? []).map((item) => [item.user_id, item.usage_count]))
      const users = (profileRows ?? []).map((profile) => ({
        ...profile,
        email: emailById.get(profile.id) ?? '',
        ai_usage: usageById.get(profile.id) ?? 0,
        banned: Boolean(authUsers?.users.find((item) => item.id === profile.id)?.banned_until),
      }))
      return respond({
        users,
        stats: {
          users: profileRows?.length ?? 0,
          projects: projectCount ?? 0,
          papers: paperCount ?? 0,
          aiUsage: (usageRows ?? []).reduce((total, item) => total + item.usage_count, 0),
        },
      })
    }

    if (body.action === 'list-payment-requests') {
      const [
        { data: requests, error: requestsError },
        { data: profiles, error: profilesError },
        { data: authUsers, error: usersError },
      ] = await Promise.all([
        admin.from('payment_requests')
          .select('id, user_id, plan, billing_period, amount, status, proof_path, created_at, reviewed_at')
          .order('created_at', { ascending: false }).limit(50),
        admin.from('profiles').select('id, full_name'),
        admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ])
      if (requestsError || profilesError || usersError) {
        console.error('Admin list payment requests failed', requestsError ?? profilesError ?? usersError)
        return respond({ error: 'Could not load payment requests' }, 500)
      }

      const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]))
      const emailById = new Map((authUsers?.users ?? []).map((item) => [item.id, item.email ?? '']))
      const payments = await Promise.all((requests ?? []).map(async (request) => {
        let proofUrl: string | null = null
        if (request.proof_path) {
          const { data, error: proofError } = await admin.storage.from('payment-proofs')
            .createSignedUrl(request.proof_path, 300)
          if (proofError) throw proofError
          proofUrl = data.signedUrl
        }
        return {
          ...request,
          full_name: profileById.get(request.user_id) ?? '',
          email: emailById.get(request.user_id) ?? '',
          proof_url: proofUrl,
        }
      }))
      return respond({ payments })
    }

    if (body.action === 'review-payment-request') {
      if (typeof body.requestId !== 'string' || !['approved', 'rejected'].includes(body.decision)) {
        return respond({ error: 'A valid payment request and decision are required' }, 400)
      }
      const { error: reviewError } = await admin.rpc('review_payment_request', {
        p_request_id: body.requestId,
        p_decision: body.decision,
      })
      if (reviewError) {
        console.error('Admin payment review failed', reviewError)
        return respond({ error: 'Could not review payment request; it may already have been reviewed' }, 409)
      }
      return respond({ ok: true })
    }

    if (body.action === 'set-plan') {
      if (typeof body.userId !== 'string' || !['free', 'pro', 'team'].includes(body.plan)) {
        return respond({ error: 'A valid user and plan are required' }, 400)
      }
      const { error: updateError } = await admin.from('profiles').update({ plan: body.plan, plan_expires_at: null }).eq('id', body.userId)
      if (updateError) return respond({ error: 'Could not update the user plan' }, 500)
      return respond({ ok: true })
    }

    if (body.action === 'set-access') {
      if (typeof body.userId !== 'string' || typeof body.suspended !== 'boolean') {
        return respond({ error: 'A valid user and access state are required' }, 400)
      }
      if (body.userId === caller.id) return respond({ error: 'You cannot suspend your own account' }, 400)
      const { error: updateError } = await admin.auth.admin.updateUserById(body.userId, {
        ban_duration: body.suspended ? '876000h' : 'none',
      })
      if (updateError) return respond({ error: 'Could not update account access' }, 500)
      return respond({ ok: true })
    }

    return respond({ error: 'Unsupported administrator action' }, 400)
  } catch (error) {
    console.error('researchlens-admin failed', error)
    return respond({ error: 'Unable to process the administrator request' }, 500)
  }

  function respond(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
})
