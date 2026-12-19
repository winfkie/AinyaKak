import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return respond({ error: 'Metode permintaan tidak didukung.' }, 405)

  const authorization = req.headers.get('Authorization')
  if (!authorization) return respond({ error: 'Autentikasi diperlukan. Silakan masuk kembali.' }, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const geminiKey = Deno.env.get('GEMINI_API_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !geminiKey) {
    return respond({ error: 'Konfigurasi server AI belum lengkap (GEMINI_API_KEY).' }, 500)
  }

  const client = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } })
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
  const { data: { user }, error: authError } = await client.auth.getUser()
  if (authError || !user) return respond({ error: 'Sesi login tidak valid atau sudah berakhir. Silakan masuk kembali.' }, 401)

  let quotaReserved = false
  const refundQuota = async () => {
    const { error: refundError } = await serviceClient.rpc('refund_ai_quota', { p_user_id: user.id })
    quotaReserved = false
    if (refundError) {
      console.error('AI quota refund failed', refundError)
      return false
    }
    return true
  }

  try {
    const body = await req.json()
    const allowedActions = ['analysis', 'gap', 'matrix', 'assistant', 'questionnaire']
    if (!allowedActions.includes(body.action) || typeof body.prompt !== 'string' || !body.prompt.trim()) {
      return respond({ error: 'Jenis permintaan AI atau instruksi belum valid.' }, 400)
    }

    const { data: quotaRows, error: quotaError } = await client.rpc('consume_ai_quota')
    if (quotaError) {
      console.error('AI quota reservation failed', quotaError)
      return respond({ error: 'Kuota AI tidak dapat diverifikasi. Pastikan migrasi database sudah diterapkan.' }, 500)
    }
    const quota = quotaRows?.[0]
    if (quota?.monthly_limit === 0) {
      return respond({ error: 'Fitur AI tersedia untuk paket Harian atau Bulanan. Pilih paket di Pengaturan.' }, 403)
    }
    if (!quota?.allowed) {
      return respond({ error: `Kuota AI bulanan sudah habis (${quota?.used ?? 0}/${quota?.monthly_limit ?? 0}).` }, 429)
    }
    quotaReserved = true

    const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite'
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': geminiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: 'Anda adalah ResearchLens, penelaah akademik yang cermat. Jawab sepenuhnya dalam bahasa Indonesia, kecuali istilah akademik, kutipan, judul karya, DOI, dan nama jurnal yang perlu dipertahankan. Gunakan gaya telaah peneliti senior: matang, natural, kritis, spesifik pada sumber, dan runtut. Langsung bahas substansi; hindari pembuka generik, pengulangan, bahasa promosi, serta frasa seperti "Sebagai AI". Jangan mengaku sebagai manusia atau profesor. Gunakan hanya informasi yang diberikan pengguna. Jangan pernah mengarang artikel, sitasi, DOI, temuan penelitian, atau bukti. Bedakan temuan yang benar-benar dilaporkan dari interpretasi Anda dengan bahasa yang wajar, dan nyatakan secara singkat bila informasi penting tidak tersedia. Tulis sebagai teks biasa tanpa Markdown, tanda pagar, tanda bintang, bullet, emoji, atau tabel Markdown. Gunakan judul bagian sederhana tanpa simbol dan paragraf utuh; bila tugas meminta butir instrumen, letakkan setiap butir pada baris tersendiri tanpa bullet.',
          }],
        },
        contents: [{ role: 'user', parts: [{ text: body.prompt.slice(0, 45000) }] }],
        generationConfig: { temperature: 0.3 },
      }),
    })
    const result = await response.json()
    if (!response.ok) {
      await refundQuota()
      return respond({ error: result.error?.message ?? 'Penyedia AI gagal memproses permintaan.' }, response.status)
    }
    const content = result.candidates?.[0]?.content?.parts
      ?.map((part: { text?: unknown }) => typeof part.text === 'string' ? part.text : '')
      .join('')
    if (typeof content !== 'string' || !content.trim()) {
      await refundQuota()
      return respond({ error: 'Penyedia AI mengembalikan jawaban kosong.' }, 502)
    }
    return respond({ result: normalizeAcademicText(content) })
  } catch (error) {
    console.error('researchlens-ai failed', error)
    if (quotaReserved) {
      await refundQuota()
    }
    return respond({ error: 'Permintaan AI tidak dapat diproses.' }, 500)
  }

  function respond(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

function normalizeAcademicText(value: string) {
  return value
    .replace(/^ {0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*[•*+-]\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/`{1,3}/g, '')
    .trim()
}
