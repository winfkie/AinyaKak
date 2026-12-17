import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const missingSupabaseEnvironmentVariables = [
  ...(!url ? ['VITE_SUPABASE_URL'] : []),
  ...(!anonKey ? ['VITE_SUPABASE_ANON_KEY'] : []),
]

export const isSupabaseConfigured = missingSupabaseEnvironmentVariables.length === 0
export const supabase = url && anonKey
  ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null

let passwordRecoveryEventDetected = false
export const hasPasswordRecoveryEvent = () => passwordRecoveryEventDetected

if (supabase) {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') passwordRecoveryEventDetected = true
  })
}
