import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowDownToLine, ArrowRight, ArrowUpRight, BookOpen, Check, CircleHelp,
  Compass, FilePlus2, FileText, FlaskConical, FolderKanban, Globe2, LayoutDashboard,
  Library, LoaderCircle, LogOut, Menu, Microscope, MoreHorizontal,
  Pencil, Plus, Quote, Search, Settings, ShieldCheck, Sparkles, Table2, Target, Upload, Users, X,
  type LucideIcon,
} from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { hasPasswordRecoveryEvent, isSupabaseConfigured, missingSupabaseEnvironmentVariables, supabase } from './lib/supabase'

type Page = 'overview' | 'projects' | 'discovery' | 'library' | 'analyzer' | 'gaps' | 'matrix' | 'questionnaire' | 'citations' | 'reports' | 'admin' | 'settings'
type Project = { id: string; title: string; description: string; topic: string; status: string; created_at: string }
type Paper = { id: string; project_id: string | null; title: string; authors: string[]; year: number | null; journal: string; doi: string | null; abstract: string; url: string | null; storage_path: string | null; extracted_text: string }
type ResearchOutput = { id: string; project_id: string | null; kind: string; title: string; input: Record<string, unknown>; output: Record<string, unknown>; created_at: string }
type Citation = { id: string; paper_id: string | null; style: string; citation_text: string; created_at: string }
type Profile = { id: string; full_name: string; plan: 'free' | 'pro' | 'team'; plan_expires_at: string | null; role: string }
type PurchasePeriod = 'daily' | 'monthly'
type PaymentRequest = {
  id: string
  user_id: string
  plan: 'pro' | 'team'
  billing_period: PurchasePeriod | 'legacy'
  amount: number
  status: 'pending' | 'approved' | 'rejected'
  proof_path: string | null
  provider: string | null
  provider_order_id: string | null
  provider_reference: string | null
  provider_payment_url: string | null
  provider_status: string | null
  created_at: string
  reviewed_at: string | null
}
type DiscoveryPaper = Omit<Paper, 'id' | 'project_id' | 'storage_path' | 'extracted_text'> & { source: string }
type RecoveryStatus = 'idle' | 'checking' | 'valid' | 'invalid' | 'unavailable'

const navigation: { label: string; items: { id: Page; label: string; icon: LucideIcon }[] }[] = [
  { label: 'RUANG KERJA', items: [{ id: 'overview', label: 'Ringkasan', icon: LayoutDashboard }, { id: 'projects', label: 'Proyek saya', icon: FolderKanban }] },
  { label: 'ALAT RISET', items: [
    { id: 'discovery', label: 'Penelusuran literatur', icon: Compass }, { id: 'library', label: 'Pustaka literatur', icon: Library },
    { id: 'analyzer', label: 'Penganalisis artikel', icon: Microscope }, { id: 'gaps', label: 'Pencari kesenjangan riset', icon: Target },
    { id: 'matrix', label: 'Matriks riset', icon: Table2 },
    { id: 'questionnaire', label: 'Pembuat kuesioner', icon: FlaskConical }, { id: 'citations', label: 'Pengelola sitasi', icon: Quote },
    { id: 'reports', label: 'Pembuat laporan', icon: FileText },
  ] },
]

const pageTitles: Record<Page, string> = {
  overview: 'Riset dalam fokus', projects: 'Proyek riset', discovery: 'Penelusuran literatur',
  library: 'Pustaka literatur', analyzer: 'Penganalisis artikel AI', gaps: 'Pencari kesenjangan riset',
  matrix: 'Matriks riset', questionnaire: 'Pembuat kuesioner',
  citations: 'Pengelola sitasi', reports: 'Pembuat laporan', admin: 'Dasbor admin', settings: 'Pengaturan akun',
}

const styles = ['APA 7', 'IEEE', 'Harvard', 'Chicago']

function BrandMark({ size = 40 }: { size?: number }) {
  return <span className="brand-mark inline-flex shrink-0 items-center justify-center rounded-[14px] text-white" style={{ width: size, height: size }} aria-hidden="true">
    <svg viewBox="0 0 36 36" width={size * 0.62} height={size * 0.62} fill="none">
      <circle cx="15.5" cy="15.5" r="9.5" stroke="currentColor" strokeWidth="2.2" />
      <path d="m22.5 22.5 7 7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M11.5 15.5h8M15.5 11.5v8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".8" />
      <circle cx="27.5" cy="8.5" r="2.5" fill="#E2B875" />
    </svg>
  </span>
}

function planLabel(plan: Profile['plan'] | undefined, expiresAt?: string | null) {
  if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) plan = 'free'
  return plan === 'free' ? 'Gratis' : 'Premium'
}

function hasPremiumAccess(profile: Profile | null) {
  return Boolean(profile && (profile.role === 'admin' || (profile.plan !== 'free'
    && (!profile.plan_expires_at || new Date(profile.plan_expires_at).getTime() > Date.now()))))
}

function UpgradeCard({ feature, setPage }: { feature: string; setPage: (page: Page) => void }) {
  return (
    <Card className="mx-auto max-w-2xl p-8 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eaf0ed] text-forest"><Sparkles size={22} /></span>
      <h2 className="mt-5 font-display text-xl font-bold">Upgrade to Premium</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#78877e]">
        Fitur <strong>{feature}</strong> tersedia untuk pengguna Premium aktif.
      </p>
      <Button className="mt-5" onClick={() => setPage('settings')}>Lihat pilihan paket <ArrowRight size={14} /></Button>
    </Card>
  )
}

function purchasePeriodLabel(period: PaymentRequest['billing_period']) {
  return period === 'daily' ? 'Harian' : period === 'monthly' ? 'Bulanan' : 'Paket sebelumnya'
}

function researchKindLabel(kind: string) {
  const labels: Record<string, string> = {
    analysis: 'Analisis artikel', gap: 'Kesenjangan riset', matrix: 'Matriks riset',
    questionnaire: 'Kuesioner',
  }
  return labels[kind] ?? kind
}

function projectStatusLabel(status: string) {
  const labels: Record<string, string> = {
    active: 'Aktif',
    'in progress': 'Berlangsung',
    completed: 'Selesai',
    paused: 'Ditunda',
  }
  return labels[status.toLowerCase()] ?? status
}

function roleLabel(role: string) {
  return role === 'admin' ? 'Administrator' : role === 'user' ? 'Pengguna' : role
}

function Button({ children, onClick, variant = 'primary', disabled = false, className = '', type = 'button' }: {
  children: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; disabled?: boolean; className?: string; type?: 'button' | 'submit'
}) {
  const variants = {
    primary: 'button-primary text-white',
    secondary: 'bg-white text-ink border border-[#e4e6e1] hover:border-soft hover:bg-[#fbfaf7]',
    ghost: 'text-[#62736a] hover:bg-[#eef0ec] hover:text-ink',
    danger: 'bg-[#fff4f1] text-[#b65b49] hover:bg-[#ffebe5]',
  }
  return <button type={type} onClick={onClick} disabled={disabled} className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}>{children}</button>
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-[#e9e5dd] bg-white shadow-card ${className}`}>{children}</section>
}

function Field({ label, value, onChange, placeholder, multiline = false, type = 'text' }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string; multiline?: boolean; type?: string
}) {
  const common = 'w-full rounded-xl border border-[#e4e6e1] bg-[#fbfaf7] px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-[#a0aaa2] focus:border-sage focus:ring-4 focus:ring-[#e9e1d4]/60'
  return <label className="block space-y-1.5"><span className="text-sm font-semibold text-[#46564c]">{label}</span>{multiline
    ? <textarea className={`${common} min-h-32 resize-y`} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    : <input className={common} type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}</label>
}

function App() {
  const isRecoveryRoute = window.location.pathname.replace(/\/+$/, '') === '/reset-password'
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [page, setPage] = useState<Page>('overview')
  const [pendingPurchasePlan, setPendingPurchasePlan] = useState<PurchasePeriod | null>(() => {
    const savedPlan = window.sessionStorage.getItem('researchlens-pending-purchase')
    return savedPlan === 'daily' || savedPlan === 'monthly' ? savedPlan : null
  })
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authName, setAuthName] = useState('')
  const [projects, setProjects] = useState<Project[]>([])
  const [papers, setPapers] = useState<Paper[]>([])
  const [outputs, setOutputs] = useState<ResearchOutput[]>([])
  const [citations, setCitations] = useState<Citation[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [recoveryStatus, setRecoveryStatus] = useState<RecoveryStatus>(() =>
    isRecoveryRoute ? (supabase ? 'checking' : 'unavailable') : 'idle',
  )
  const [recoveryMessage, setRecoveryMessage] = useState('')
  const [recoverySession, setRecoverySession] = useState<Session | null>(null)
  const [mobileMenu, setMobileMenu] = useState(false)

  const notifyError = useCallback((message: string) => { setError(message); setNotice('') }, [])
  const notify = useCallback((message: string) => { setNotice(message); setError('') }, [])
  const isPremium = hasPremiumAccess(profile)
  const choosePlan = (plan: 'free' | PurchasePeriod) => {
    if (plan === 'free') {
      window.sessionStorage.removeItem('researchlens-pending-purchase')
      setPendingPurchasePlan(null)
    } else {
      window.sessionStorage.setItem('researchlens-pending-purchase', plan)
      setPendingPurchasePlan(plan)
    }
    if (session) setPage('settings')
    else {
      setAuthMode('register')
      setPage('overview')
    }
  }
  const clearPendingPurchasePlan = useCallback(() => {
    window.sessionStorage.removeItem('researchlens-pending-purchase')
    setPendingPurchasePlan(null)
  }, [])

  useEffect(() => {
    if (!supabase) {
      if (isRecoveryRoute) setRecoveryStatus('unavailable')
      return
    }

    let active = true
    let recoveryEventReceived = hasPasswordRecoveryEvent()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') {
        recoveryEventReceived = Boolean(nextSession)
        if (nextSession) {
          setRecoveryMessage('')
          setRecoverySession(nextSession)
          setRecoveryStatus('checking')
        } else {
          setRecoveryMessage('Supabase tidak memberikan sesi pemulihan yang valid.')
          setRecoveryStatus('invalid')
        }
      }
    })

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      setSession(data.session)
      if (!isRecoveryRoute) return
      if (sessionError) {
        setRecoveryMessage(`Sesi pemulihan tidak dapat diperiksa: ${sessionError.message}`)
        setRecoveryStatus('invalid')
        return
      }
      if (!data.session) {
        setRecoveryMessage('Tautan reset tidak menghasilkan sesi. Minta tautan pemulihan baru.')
        setRecoveryStatus('invalid')
        return
      }
      if (!recoveryEventReceived) {
        setRecoveryMessage('Tautan ini bukan sesi pemulihan password yang valid. Minta tautan baru.')
        setRecoveryStatus('invalid')
        return
      }
      setRecoverySession(data.session)
    }).catch((error: unknown) => {
      if (active && isRecoveryRoute) {
        setRecoveryMessage(error instanceof Error ? error.message : 'Sesi pemulihan tidak dapat diperiksa.')
        setRecoveryStatus('invalid')
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    const client = supabase
    if (!client || !recoverySession) return
    let active = true
    setRecoveryStatus('checking')

    const validateRecoverySession = async () => {
      const { data: { session: currentSession }, error: sessionError } = await client.auth.getSession()
      if (sessionError) {
        if (active) {
          setRecoveryMessage(`Sesi pemulihan tidak dapat diperiksa: ${sessionError.message}`)
          setRecoveryStatus('invalid')
        }
        return
      }
      if (!currentSession || currentSession.user.id !== recoverySession.user.id) {
        if (active) {
          setRecoveryMessage('Sesi pemulihan sudah tidak valid. Minta tautan reset password yang baru.')
          setRecoveryStatus('invalid')
        }
        return
      }

      const { data: { user }, error: userError } = await client.auth.getUser(currentSession.access_token)
      if (active) {
        if (userError) {
          setRecoveryMessage(`Sesi pemulihan tidak dapat diverifikasi: ${userError.message}`)
          setRecoveryStatus('invalid')
        } else if (user?.id === recoverySession.user.id) {
          setRecoveryMessage('')
          setRecoveryStatus('valid')
        } else {
          setRecoveryMessage('Sesi pemulihan tidak cocok dengan akun yang diminta.')
          setRecoveryStatus('invalid')
        }
      }
    }

    void validateRecoverySession().catch((error: unknown) => {
      if (active) {
        setRecoveryMessage(error instanceof Error ? error.message : 'Sesi pemulihan tidak dapat diverifikasi.')
        setRecoveryStatus('invalid')
      }
    })

    return () => { active = false }
  }, [recoverySession])

  useEffect(() => {
    if (!supabase || !session?.user) { setProfile(null); return }
    let active = true
    supabase.from('profiles').select('id, full_name, plan, plan_expires_at, role').eq('id', session.user.id).single()
      .then(({ data, error: profileError }) => {
        if (!active) return
        if (profileError) notifyError(profileError.message)
        else setProfile(data as Profile)
      })
    return () => { active = false }
  }, [session])

  useEffect(() => {
    if (session && pendingPurchasePlan) setPage('settings')
  }, [session, pendingPurchasePlan])

  useEffect(() => {
    if (!profile?.plan_expires_at) return
    const remaining = new Date(profile.plan_expires_at).getTime() - Date.now()
    if (remaining <= 0) return
    const timeout = window.setTimeout(
      () => setProfile((current) => current ? { ...current } : current),
      remaining + 1000,
    )
    return () => window.clearTimeout(timeout)
  }, [profile?.plan_expires_at])

  const reloadData = async () => {
    if (!supabase || !session?.user) return
    setLoading(true)
    try {
      const [projectResult, paperResult, outputResult, citationResult] = await Promise.all([
        supabase.from('projects').select('*').order('created_at', { ascending: false }),
        supabase.from('papers').select('*').order('created_at', { ascending: false }),
        supabase.from('research_outputs').select('*').order('created_at', { ascending: false }),
        supabase.from('citations').select('*').order('created_at', { ascending: false }),
      ])
      const failure = projectResult.error ?? paperResult.error ?? outputResult.error ?? citationResult.error
      if (failure) notifyError(failure.message)
      else {
        setProjects(projectResult.data as Project[])
        setPapers(paperResult.data as Paper[])
        setOutputs(outputResult.data as ResearchOutput[])
        setCitations(citationResult.data as Citation[])
      }
    } catch (error) {
      notifyError(error instanceof Error ? error.message : 'Ruang kerja tidak dapat dimuat.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void reloadData() }, [session])

  const signIn = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    setLoading(true); setAuthMessage('')
    try {
      if (authMode === 'login') {
        const result = await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword })
        if (result.error) {
          const message = result.error.message.toLowerCase()
          if (message.includes('invalid login credentials')) {
            setAuthMessage('Email atau kata sandi tidak cocok. Pastikan email sudah dikonfirmasi atau gunakan Lupa kata sandi.')
          } else if (message.includes('email not confirmed')) {
            setAuthMessage('Email belum dikonfirmasi. Buka tautan konfirmasi yang dikirim ke email Anda, lalu coba masuk kembali.')
          } else {
            setAuthMessage(result.error.message)
          }
        }
        return
      }

      const result = await supabase.auth.signUp({
        email: authEmail.trim(),
        password: authPassword,
        options: { data: { full_name: authName } },
      })
      if (result.error) {
        const message = result.error.message.toLowerCase()
        if (message.includes('already registered') || result.error.code === 'user_already_exists') {
          setAuthMode('login')
          setAuthMessage('Email ini sudah terdaftar. Formulir sudah dialihkan ke Masuk—gunakan email dan kata sandi yang sama.')
        } else {
          setAuthMessage(result.error.message)
        }
      } else if (result.data.user?.identities?.length === 0) {
        setAuthMode('login')
        setAuthMessage('Email ini sudah terdaftar. Formulir sudah dialihkan ke Masuk—gunakan email dan kata sandi yang sama.')
      } else if (!result.data.session) {
        setAuthMessage('Pendaftaran berhasil. Periksa email untuk konfirmasi, lalu masuk dengan akun Anda.')
      }
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'Tidak dapat memproses permintaan. Coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  const sendPasswordReset = async (email: string) => {
    if (!supabase) throw new Error('Hubungkan Supabase untuk memulihkan kata sandi.')
    const redirectTo = `${window.location.origin}/reset-password`
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
    if (resetError) throw resetError
  }

  const updatePassword = async (password: string) => {
    if (!supabase) throw new Error('Hubungkan Supabase untuk memperbarui kata sandi.')
    if (recoveryStatus !== 'valid' || !recoverySession) {
      throw new Error('Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.')
    }

    const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession()
    if (sessionError) throw sessionError
    if (!currentSession || currentSession.user.id !== recoverySession.user.id) {
      throw new Error('Sesi pemulihan sudah tidak valid. Minta tautan reset password yang baru.')
    }

    const { data: { user }, error: userError } = await supabase.auth.getUser(currentSession.access_token)
    if (userError) throw userError
    if (!user || user.id !== recoverySession.user.id) {
      throw new Error('Sesi pemulihan tidak dapat diverifikasi. Minta tautan reset password yang baru.')
    }

    const { error: updateError } = await supabase.auth.updateUser({ password })
    if (updateError) throw updateError
  }

  const saveProject = async (values: { title: string; topic: string; description: string }) => {
    if (!supabase || !session?.user) return
    const { error: saveError } = await supabase.from('projects').insert({ ...values, user_id: session.user.id })
    if (saveError) notifyError(saveError.message)
    else { notify('Proyek dibuat dan disimpan.'); await reloadData() }
  }

  const savePaper = async (paper: DiscoveryPaper, projectId?: string) => {
    if (!supabase || !session?.user) return
    const { error: saveError } = await supabase.from('papers').insert({
      user_id: session.user.id, project_id: projectId || null, title: paper.title,
      authors: paper.authors, year: paper.year, journal: paper.journal, doi: paper.doi,
      abstract: paper.abstract, url: paper.url,
    })
    if (saveError) notifyError(saveError.message)
    else { notify('Artikel disimpan ke pustaka Anda.'); await reloadData() }
  }

  const saveOutput = async (kind: ResearchOutput['kind'], title: string, input: Record<string, unknown>, result: string) => {
    if (!supabase || !session?.user) throw new Error('Anda harus masuk untuk menyimpan riset.')
    if (!hasPremiumAccess(profile)) throw new Error('Penyimpanan hasil riset tersedia untuk paket Harian atau Bulanan.')
    const { error: saveError } = await supabase.from('research_outputs').insert({
      user_id: session.user.id, project_id: typeof input.project_id === 'string' ? input.project_id : null,
      kind, title, input, output: { text: result },
    })
    if (saveError) throw saveError
    await reloadData()
  }

  const runAi = async (action: string, prompt: string) => {
    if (!supabase) throw new Error('Hubungkan Supabase untuk menggunakan alat riset berbasis AI.')
    if (!hasPremiumAccess(profile)) throw new Error('Alat riset AI tersedia untuk paket Harian atau Bulanan.')
    const { data, error: functionError } = await supabase.functions.invoke('researchlens-ai', { body: { action, prompt } })
    if (functionError) throw new Error(await edgeFunctionErrorMessage(functionError))
    if (data?.error) throw new Error(data.error)
    if (typeof data?.result !== 'string') throw new Error('Layanan AI mengembalikan respons yang tidak valid.')
    return data.result
  }

  const signOut = async () => { if (supabase) await supabase.auth.signOut(); setPage('overview') }

  const returnToLogin = async () => {
    if (supabase) {
      const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError
      if (currentSession) {
        const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' })
        if (signOutError) throw signOutError
      }
    }
    window.location.replace('/?auth=login')
  }

  if (recoveryStatus !== 'idle') {
    return <PasswordRecovery status={recoveryStatus} message={recoveryMessage} onUpdate={updatePassword} onComplete={returnToLogin} />
  }

  if (!session) {
    return <Landing
      configured={isSupabaseConfigured}
      missingSupabaseEnvironmentVariables={missingSupabaseEnvironmentVariables}
      mode={authMode}
      setMode={setAuthMode}
      showAuth={(mode) => { setAuthMode(mode); setPage('overview') }}
      onChoosePlan={choosePlan}
      authEmail={authEmail} setAuthEmail={setAuthEmail}
      authPassword={authPassword} setAuthPassword={setAuthPassword}
      authName={authName} setAuthName={setAuthName}
      sendPasswordReset={sendPasswordReset}
      signIn={signIn} loading={loading} message={authMessage}
    />
  }

  return (
    <div className="app-shell bg-paper text-ink">
      <aside className={`sidebar soft-scroll border-r border-[#e9e5dd] bg-white px-4 py-6 ${mobileMenu ? 'block' : ''}`}>
        <div className="mb-9 flex items-center gap-3 px-2">
          <BrandMark />
          <div className="brand-name"><div className="font-display text-[17px] font-extrabold tracking-tight">Research<span className="text-forest">Lens</span></div><div className="text-[10px] font-semibold tracking-[.13em] text-[#91a096]">RUANG KERJA RISET</div></div>
        </div>
        {navigation.map((group) => {
          const items = group.items
          if (!items.length) return null
          return <div key={group.label} className="mb-7">
            <div className="sidebar-label mb-2 px-3 text-[10px] font-bold tracking-[.14em] text-[#9ba79e]">{group.label}</div>
            <nav className="space-y-1">{items.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => { setPage(id); setMobileMenu(false); setError(''); setNotice('') }}
                title={label} className={`nav-button flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition ${page === id ? 'bg-[#eaf0ed] text-forest' : 'text-[#69786f] hover:bg-[#f7f5f0] hover:text-ink'}`}>
                <Icon size={17} strokeWidth={1.9} /><span>{label}</span>
              </button>
            ))}</nav>
          </div>
        })}
        <div className="mb-7">
          <div className="sidebar-label mb-2 px-3 text-[10px] font-bold tracking-[.14em] text-[#9ba79e]">AKUN</div>
          <nav className="space-y-1">
            {profile?.role === 'admin' && <NavItem id="admin" label="Dasbor admin" icon={ShieldCheck} active={page === 'admin'} onClick={() => setPage('admin')} />}
            <NavItem id="settings" label="Pengaturan" icon={Settings} active={page === 'settings'} onClick={() => setPage('settings')} />
          </nav>
        </div>
        <div className="plan-card mt-6 rounded-2xl bg-[#edf2ef] p-4">
          <div className="mb-2 flex items-center justify-between"><span className="text-xs font-bold text-forest">PAKET {planLabel(profile?.plan, profile?.plan_expires_at)}</span><Sparkles size={14} className="text-sage" /></div>
          <p className="mb-3 text-xs leading-5 text-[#738178]">Kelola literatur dan gagasan Anda di satu tempat.</p>
          <button onClick={() => setPage('settings')} className="text-xs font-bold text-forest hover:underline">Lihat paket <ArrowRight size={12} className="ml-1 inline" /></button>
        </div>
        <div className="mt-7 border-t border-[#e9ebe7] pt-4">
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mint text-sm font-bold text-forest">{(profile?.full_name || session.user.email || 'R').charAt(0).toUpperCase()}</div>
            <div className="user-details min-w-0 flex-1"><div className="truncate text-xs font-semibold">{profile?.full_name || 'Peneliti'}</div><div className="truncate text-[10px] text-[#8b978f]">{session.user.email}</div></div>
            <button title="Keluar" onClick={signOut} className="user-details rounded-lg p-2 text-[#91a096] hover:bg-white hover:text-ink"><LogOut size={15} /></button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <div className="mobile-header hidden items-center justify-between border-b border-[#e9e5dd] bg-white px-4 py-3">
          <button onClick={() => setMobileMenu(!mobileMenu)} className="rounded-lg p-2"><Menu size={19} /></button>
          <div className="font-display font-extrabold">Research<span className="text-forest">Lens</span></div>
          <button onClick={signOut} className="rounded-lg p-2 text-[#829087]"><LogOut size={17} /></button>
        </div>
        <div className="page-container animate-in">
          <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div><p className="mb-2 text-[11px] font-bold uppercase tracking-[.15em] text-sage">RUANG KERJA RISET</p><h1 className="font-display text-[30px] font-bold tracking-tight text-ink">{pageTitles[page]}</h1><p className="mt-1.5 text-sm text-[#849087]">{pageSubtitle(page)}</p></div>
            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-2 rounded-xl border border-[#e7ede7] bg-white px-3 py-2.5 text-xs text-[#8c9990] sm:flex"><Search size={14} /> Ruang kerja Anda</div>
              {isPremium && <button onClick={() => setPage('projects')} className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest text-white shadow-sm transition hover:bg-[#123a35]" title="Proyek baru"><Plus size={19} /></button>}
            </div>
          </header>
          {error && <Notice kind="error" message={error} onClose={() => setError('')} />}
          {notice && <Notice kind="success" message={notice} onClose={() => setNotice('')} />}
          {loading && <div className="mb-4 flex items-center gap-2 text-xs text-[#849087]"><LoaderCircle size={14} className="animate-spin" /> Menyinkronkan ruang kerja…</div>}
          {page === 'overview' && <Dashboard projects={projects} papers={papers} outputs={outputs} citations={citations} setPage={setPage} profile={profile} />}
          {page === 'projects' && <ProjectsPage projects={projects} papers={papers} onCreate={saveProject} onRefresh={reloadData} onError={notifyError} onNotice={notify} />}
          {page === 'discovery' && <DiscoveryPage projects={projects} onSave={savePaper} />}
          {page === 'library' && <LibraryPage papers={papers} projects={projects} userId={session.user.id} onRefresh={reloadData} onError={notifyError} onNotice={notify} />}
          {!isPremium && page === 'analyzer' && <UpgradeCard feature="Penganalisis artikel" setPage={setPage} />}
          {isPremium && page === 'analyzer' && <AnalyzerPage papers={papers} onRun={runAi} onSave={saveOutput} onError={notifyError} />}
          {!isPremium && page === 'gaps' && <UpgradeCard feature="Pencari kesenjangan riset" setPage={setPage} />}
          {isPremium && page === 'gaps' && <InsightPage kind="gap" papers={papers} projects={projects} onRun={runAi} onSave={saveOutput} onError={notifyError} />}
          {!isPremium && page === 'matrix' && <UpgradeCard feature="Matriks riset" setPage={setPage} />}
          {isPremium && page === 'matrix' && <InsightPage kind="matrix" papers={papers} projects={projects} onRun={runAi} onSave={saveOutput} onError={notifyError} />}
          {!isPremium && page === 'questionnaire' && <UpgradeCard feature="Pembuat kuesioner" setPage={setPage} />}
          {isPremium && page === 'questionnaire' && <QuestionnairePage projects={projects} onRun={runAi} onSave={saveOutput} onError={notifyError} />}
          {page === 'citations' && <CitationPage papers={papers} citations={citations} onRefresh={reloadData} onError={notifyError} onNotice={notify} />}
          {!isPremium && page === 'reports' && <UpgradeCard feature="Pembuat laporan" setPage={setPage} />}
          {isPremium && page === 'reports' && <ReportsPage outputs={outputs} />}
          {page === 'settings' && <SettingsPage profile={profile} email={session.user.email ?? ''} userId={session.user.id} initialPurchasePlan={pendingPurchasePlan} onPurchaseIntentHandled={clearPendingPurchasePlan} onError={notifyError} onNotice={notify} onSave={async (name) => {
            if (!supabase) return
            const { error: saveError } = await supabase.from('profiles').update({ full_name: name, updated_at: new Date().toISOString() }).eq('id', session.user.id)
            if (saveError) notifyError(saveError.message)
            else { setProfile((current) => current ? { ...current, full_name: name } : current); notify('Profil diperbarui.') }
          }} />}
          {page === 'admin' && profile?.role === 'admin' && <AdminPage profiles={supabase} onError={notifyError} onNotice={notify} />}
        </div>
      </main>
    </div>
  )
}

function pageSubtitle(page: Page) {
  const subtitles: Record<Page, string> = {
    overview: 'Pantau gagasan, artikel, dan kemajuan riset Anda.', projects: 'Hubungkan setiap pertanyaan, sumber, dan langkah berikutnya.',
    discovery: 'Telusuri metadata ilmiah dari Crossref dan OpenAlex.', library: 'Artikel tersimpan Anda siap dibaca dan ditelusuri.',
    analyzer: 'Ubah artikel menjadi ringkasan terstruktur yang berpijak pada bukti.', gaps: 'Bandingkan sumber untuk menemukan pertanyaan yang layak ditelusuri.',
    matrix: 'Rangkum poin penting literatur dalam satu tampilan.',
    questionnaire: 'Susun draf konstruk, indikator, dan pertanyaan berdasarkan tujuan riset Anda.', citations: 'Susun sitasi dari metadata sumber Anda.',
    reports: 'Ekspor hasil riset tersimpan sebagai PDF atau DOCX.', admin: 'Tinjau aktivitas ruang kerja dan akses akun.',
    settings: 'Kelola profil dan paket ResearchLens Anda.',
  }
  return subtitles[page]
}

function NavItem({ id: _id, label, icon: Icon, active, onClick }: { id: string; label: string; icon: typeof Settings; active: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={`nav-button flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium ${active ? 'bg-[#eaf0ed] text-forest' : 'text-[#69786f] hover:bg-[#f7f5f0]'}`}><Icon size={17} /><span>{label}</span></button>
}

function Notice({ kind, message, onClose }: { kind: 'error' | 'success'; message: string; onClose: () => void }) {
  return <div className={`mb-5 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${kind === 'error' ? 'border-[#f2d4cd] bg-[#fff7f4] text-[#a54c3d]' : 'border-[#e9e1d4] bg-[#f0f7f0] text-forest'}`} role="status">{message}<button onClick={onClose} className="ml-3 opacity-60 hover:opacity-100"><X size={15} /></button></div>
}

async function edgeFunctionErrorMessage(error: unknown) {
  if (typeof error === 'object' && error !== null && 'context' in error) {
    const context = (error as { context: unknown }).context
    if (context instanceof Response) {
      const body = await context.text()
      let detail = ''
      let errorCode = ''
      try {
        const parsed: unknown = JSON.parse(body)
        if (typeof parsed === 'object' && parsed !== null) {
          if ('error' in parsed && typeof parsed.error === 'string') {
            detail = parsed.error
          } else if ('message' in parsed && typeof parsed.message === 'string') {
            detail = parsed.message
          }
          if ('code' in parsed && typeof parsed.code === 'string') errorCode = parsed.code
        }
      } catch {
        detail = body.trim()
      }
      if (context.status === 404 && errorCode === 'NOT_FOUND') return 'Fungsi AI belum ditemukan di Supabase. Deploy fungsi researchlens-ai terlebih dahulu.'
      if (detail === 'Konfigurasi server AI belum lengkap (GEMINI_API_KEY).') return 'Secret GEMINI_API_KEY belum dikonfigurasi untuk Edge Function di Supabase.'
      if (detail.startsWith('Kuota AI bulanan sudah habis')) return detail
      if (detail) return detail
      return `Layanan AI gagal (HTTP ${context.status}). Periksa deployment dan log Edge Function di Supabase.`
    }
  }
  return error instanceof Error ? error.message : 'Tidak dapat terhubung ke layanan AI.'
}

function Landing({ configured, missingSupabaseEnvironmentVariables, mode, setMode, showAuth, onChoosePlan, authEmail, setAuthEmail, authPassword, setAuthPassword, authName, setAuthName, sendPasswordReset, signIn, loading, message }: {
  configured: boolean; missingSupabaseEnvironmentVariables: string[]; mode: 'login' | 'register'; setMode: (mode: 'login' | 'register') => void; showAuth: (mode: 'login' | 'register') => void
  onChoosePlan: (plan: 'free' | PurchasePeriod) => void
  authEmail: string; setAuthEmail: (value: string) => void; authPassword: string; setAuthPassword: (value: string) => void
  authName: string; setAuthName: (value: string) => void; sendPasswordReset: (email: string) => Promise<void>
  signIn: (event: FormEvent) => void; loading: boolean; message: string
}) {
  const [authOpen, setAuthOpen] = useState(() => new URLSearchParams(window.location.search).get('auth') === 'login')
  const [resetBusy, setResetBusy] = useState(false)
  const [resetMessage, setResetMessage] = useState('')
  const open = (next: 'login' | 'register') => { setMode(next); setAuthOpen(true); showAuth(next) }
  const requestPasswordReset = async () => {
    const email = authEmail.trim()
    if (!email) { setResetMessage('Masukkan alamat email terlebih dahulu.'); return }
    setResetBusy(true); setResetMessage('')
    try {
      await sendPasswordReset(email)
      setResetMessage('Jika akun dengan alamat ini terdaftar, tautan pemulihan akan dikirim ke email Anda.')
    } catch (error) {
      setResetMessage(error instanceof Error ? error.message : 'Tautan pemulihan tidak dapat dikirim.')
    } finally { setResetBusy(false) }
  }
  return <div className="min-h-screen bg-paper">
    <nav className="mx-auto flex max-w-[1240px] items-center justify-between px-6 py-5 lg:px-10">
      <a href="#" className="flex items-center gap-3"><BrandMark /><span className="font-display text-lg font-extrabold tracking-tight">Research<span className="text-forest">Lens</span></span></a>
      <div className="hidden items-center gap-8 text-sm font-medium text-[#718078] md:flex"><a href="#features" className="hover:text-forest">Fitur</a><a href="#workflow" className="hover:text-forest">Cara kerja</a><a href="#pricing" className="hover:text-forest">Harga</a></div>
      <div className="flex items-center gap-2"><button onClick={() => open('login')} className="hidden px-3 py-2 text-sm font-semibold text-[#53645a] sm:inline-flex">Masuk</button><Button onClick={() => open('register')} className="!rounded-xl !px-4 !py-2.5">Mulai sekarang <ArrowRight size={15} /></Button></div>
    </nav>

    <section className="relative mx-auto grid max-w-[1240px] items-center gap-12 overflow-hidden px-6 pb-20 pt-10 lg:grid-cols-[1.04fr_.96fr] lg:px-10 lg:pb-28 lg:pt-16">
      <div className="absolute -left-48 top-20 h-96 w-96 rounded-full bg-[#e8eee8] blur-3xl" />
      <div className="relative z-10">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#dce8e3] bg-white/80 px-3 py-1.5 text-xs font-semibold text-forest"><Sparkles size={13} /> MITRA RISET ANDA</div>
        <h1 className="max-w-[660px] font-display text-[44px] font-extrabold leading-[1.1] tracking-[-.045em] text-ink sm:text-[58px]">Riset lebih cermat.<br /><span className="brand-text">Temukan lebih dalam.</span></h1>
        <p className="mt-6 max-w-[530px] text-[16px] leading-7 text-[#76837b]">Cara yang lebih terarah untuk menjalani riset akademik. Temukan literatur tepercaya, pahami artikel, dan hubungkan gagasan dalam satu ruang kerja yang tertata.</p>
        <div className="mt-8 flex flex-wrap gap-3"><Button onClick={() => open('register')} className="!px-5 !py-3">Mulai riset Anda <ArrowRight size={16} /></Button><a href="#workflow" className="inline-flex items-center gap-2 rounded-xl border border-[#e3ebe3] bg-white px-5 py-3 text-sm font-semibold text-[#54645a] hover:border-soft">Lihat cara kerjanya <ArrowDownToLine size={15} className="rotate-[-45deg]" /></a></div>
        <div className="mt-9 flex items-center gap-3 text-xs text-[#819087]"><div className="flex -space-x-2">{['#4f756b', '#c49a63', '#17443d', '#d8c6a9'].map((color, i) => <span key={color} className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-paper text-[9px] font-bold text-white" style={{ backgroundColor: color }}>{['A', 'M', 'J', 'S'][i]}</span>)}</div><span>Untuk pemikir ingin tahu dan peneliti yang cermat</span></div>
      </div>
      <div className="relative z-10 mx-auto w-full max-w-[520px]">
        <div className="absolute -right-4 -top-8 h-64 w-64 rounded-full bg-[#e5eeec] blur-3xl" />
        <Card className="relative overflow-hidden !rounded-[24px] border-white/80 p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#79a286]" /><span className="text-xs font-semibold text-[#68786e]">RINGKASAN PROYEK</span></div><MoreHorizontal size={17} className="text-[#98a39c]" /></div>
          <div className="mb-5 rounded-2xl bg-[#eff2ee] p-4"><div className="mb-2 flex items-center gap-2 text-[11px] font-semibold text-sage"><Microscope size={14} /> RISET AKTIF</div><div className="font-display text-[18px] font-bold">Kesejahteraan digital & fokus mahasiswa</div><div className="mt-1 text-xs text-[#8b978f]">12 artikel · Diperbarui saat ini</div><div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#dee8e3]"><div className="h-full w-[68%] rounded-full bg-sage" /></div><div className="mt-2 text-right text-[10px] font-semibold text-forest">68% ditelusuri</div></div>
          <div className="mb-3 flex items-center justify-between"><span className="text-xs font-bold text-[#536158]">Wawasan literatur</span><span className="text-[10px] text-[#a0aaa2]">DARI PUSTAKA ANDA</span></div>
          <div className="space-y-2.5">
            <div className="flex items-start gap-3 rounded-xl border border-[#e9ebe7] p-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eaf0ed] text-forest"><BookOpen size={15} /></span><div><div className="text-xs font-semibold">Tema baru yang saling terhubung</div><div className="mt-1 text-[11px] leading-4 text-[#89958d]">Artikel Anda menunjukkan peluang untuk meneliti rancangan studi longitudinal.</div></div><ArrowUpRight size={13} className="ml-auto shrink-0 text-[#9ba69e]" /></div>
            <div className="flex items-start gap-3 rounded-xl border border-[#e9ebe7] p-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f6f2e8] text-[#ab9059]"><Target size={15} /></span><div><div className="text-xs font-semibold">Pertanyaan riset mulai terbentuk</div><div className="mt-1 text-[11px] leading-4 text-[#89958d]">Bandingkan hasil dari sumber yang Anda pilih.</div></div><ArrowUpRight size={13} className="ml-auto shrink-0 text-[#9ba69e]" /></div>
          </div>
          <div className="brand-surface mt-4 flex items-center gap-2 rounded-xl px-3.5 py-3 text-white"><Sparkles size={15} /><span className="text-xs font-medium">Riset Anda, terhubung dengan cermat.</span><ArrowRight size={14} className="ml-auto" /></div>
        </Card>
        <div className="mt-4 hidden w-fit items-center gap-3 rounded-2xl border border-white bg-white px-4 py-3 shadow-card sm:flex"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eaf0ed] text-forest"><Globe2 size={17} /></span><div><div className="text-xs font-bold">Penelusuran global</div><div className="mt-0.5 text-[10px] text-[#8b978f]">Crossref + OpenAlex</div></div></div>
      </div>
    </section>

    <section id="features" className="bg-white px-6 py-20 lg:px-10">
      <div className="mx-auto max-w-[1160px]"><div className="mx-auto mb-12 max-w-[600px] text-center"><p className="mb-3 text-xs font-bold tracking-[.16em] text-sage">CARA RISET YANG LEBIH BAIK</p><h2 className="font-display text-3xl font-bold tracking-tight sm:text-[38px]">Dari sumber yang tersebar menjadi<br />pemikiran yang lebih jernih.</h2><p className="mt-4 text-sm leading-6 text-[#829087]">Perangkat yang Anda perlukan untuk mengembangkan pertanyaan awal menjadi laporan riset yang didukung bukti.</p></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[
          [Compass, 'Temukan literatur tepercaya', 'Telusuri metadata ilmiah dari Crossref dan OpenAlex. Simpan artikel penting ke pustaka Anda.'],
          [Microscope, 'Pahami setiap artikel', 'Ekstrak teori, variabel, metode, hasil, dan keterbatasan dari PDF Anda.'],
          [Target, 'Temukan hal yang belum diketahui', 'Bandingkan artikel pilihan dan telusuri kemungkinan kesenjangan riset berdasarkan sumber Anda.'],
          [Table2, 'Buat matriks riset Anda', 'Bandingkan metode, sampel, temuan, dan keterbatasan secara berdampingan.'],
          [FlaskConical, 'Susun pertanyaan riset', 'Atur tujuan, konstruk, metode, dan indikator dalam satu alur kerja yang terarah.'],
          [FileText, 'Hubungkan seluruh pekerjaan', 'Kelola proyek, sitasi, kuesioner, dan catatan riset yang dapat diekspor di satu tempat.'],
        ].map(([Icon, title, text]) => <Card key={title as string} className="p-5 transition hover:-translate-y-0.5 hover:shadow-lg"><span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf0ed] text-forest"><Icon size={19} /></span><h3 className="font-display text-[15px] font-bold">{title as string}</h3><p className="mt-2 text-[13px] leading-5 text-[#839087]">{text as string}</p></Card>)}</div>
      </div>
    </section>

    <section id="workflow" className="px-6 py-20 lg:px-10"><div className="mx-auto grid max-w-[1160px] items-center gap-10 md:grid-cols-2"><div><p className="mb-3 text-xs font-bold tracking-[.16em] text-sage">ALUR YANG LEBIH JELAS</p><h2 className="font-display text-3xl font-bold tracking-tight sm:text-[38px]">Wawasan berikutnya<br />lebih dekat dari yang Anda kira.</h2><p className="mt-4 max-w-md text-sm leading-6 text-[#829087]">Mulai dari sebuah topik, kumpulkan sumber tepercaya, lalu gunakan perangkat yang tepat untuk menata bacaan dan mengembangkan arah riset Anda.</p><div className="mt-7 space-y-4">{['Buat proyek berdasarkan pertanyaan riset Anda', 'Temukan dan kelola sumber ilmiah tepercaya', 'Analisis, bandingkan, dan ekspor hasil riset'].map((item, index) => <div key={item} className="flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-mint text-xs font-bold text-forest">{index + 1}</span><span className="text-sm font-medium text-[#627168]">{item}</span></div>)}</div></div><Card className="bg-[#eaf0ed] p-6 sm:p-8"><div className="mb-5 flex items-center justify-between"><span className="text-xs font-bold tracking-wider text-forest">RUANG KERJA YANG TUMBUH BERSAMA ANDA</span><Sparkles size={17} className="text-sage" /></div><div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-white p-4"><div className="text-2xl font-bold">01</div><div className="mt-1 text-xs text-[#829087]">Proyek terarah</div></div><div className="rounded-xl bg-white p-4"><div className="text-2xl font-bold">02</div><div className="mt-1 text-xs text-[#829087]">Sumber tepercaya</div></div><div className="rounded-xl bg-white p-4"><div className="text-2xl font-bold">03</div><div className="mt-1 text-xs text-[#829087]">Wawasan yang saling terhubung</div></div><div className="rounded-xl bg-forest p-4 text-white"><div className="text-2xl font-bold">→</div><div className="mt-1 text-xs text-white/75">Pertanyaan Anda berikutnya</div></div></div><div className="mt-4 flex items-center gap-2 rounded-xl border border-[#e2ebe2] bg-white px-4 py-3 text-xs text-[#718078]"><Check size={15} className="text-forest" /> Pastikan setiap gagasan tetap berpijak pada bukti.</div></Card></div></section>

    <section id="pricing" className="bg-white px-6 py-20 lg:px-10"><div className="mx-auto max-w-[1120px]"><div className="mb-10 text-center"><p className="mb-3 text-xs font-bold tracking-[.16em] text-sage">PAKET SEDERHANA</p><h2 className="font-display text-3xl font-bold">Ruang untuk mengembangkan riset Anda.</h2><p className="mt-3 text-sm text-[#829087]">Pilih ruang kerja yang sesuai dengan cara Anda bekerja.</p></div><div className="grid gap-4 md:grid-cols-3">{[
      { name: 'Gratis', label: 'Gratis', price: 'Rp0', desc: 'Kelola literatur dan karya riset Anda secara gratis.', period: 'selamanya', term: 'free' as const, features: ['Pengelolaan literatur', 'Pustaka literatur', 'Sitasi', 'Ringkasan', 'Proyek saya'] },
      { name: 'Harian', label: 'Harian', price: 'Rp1.500', desc: 'Akses seluruh fitur Premium selama 24 jam.', period: '24 jam', term: 'daily' as const, features: ['Semua fitur Gratis', 'Penganalisis artikel', 'Pencari kesenjangan riset', 'Matriks riset', 'Kuesioner & laporan'] },
      { name: 'Bulanan', label: 'Bulanan', price: 'Rp30.000', desc: 'Akses seluruh fitur Premium selama 30 hari.', period: '30 hari', term: 'monthly' as const, features: ['Semua fitur Gratis', 'Penganalisis artikel', 'Pencari kesenjangan riset', 'Matriks riset', 'Kuesioner & laporan'] },
    ].map((plan, index) => <Card key={plan.name} className={`p-6 ${index === 2 ? 'border-forest ring-1 ring-forest' : ''}`}><div className="flex items-center justify-between"><h3 className="font-display text-lg font-bold">{plan.label}</h3>{index === 2 && <span className="rounded-full bg-mint px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-forest">POPULER</span>}</div><p className="mt-2 text-xs text-[#829087]">{plan.desc}</p><div className="mt-5 font-display text-3xl font-extrabold">{plan.price}<span className="font-sans text-sm font-medium text-[#8b978f]"> / {plan.period}</span></div><ul className="my-6 space-y-3">{plan.features.map((feature) => <li key={feature} className="flex items-center gap-2 text-xs text-[#66766c]"><Check size={14} className="text-forest" />{feature}</li>)}</ul><Button variant={index === 2 ? 'primary' : 'secondary'} className="w-full" onClick={() => { onChoosePlan(plan.term); if (plan.term !== 'free') open('register') }}>{index === 0 ? 'Mulai gratis' : `Pilih ${plan.label}`} <ArrowRight size={14} /></Button></Card>)}</div><p className="mt-5 text-center text-xs text-[#97a198]">Pembayaran otomatis melalui QRIS Sumopod. Masa Premium dimulai setelah pembayaran berhasil.</p></div></section>

    <footer className="flex flex-wrap items-center justify-between gap-3 px-6 py-7 text-xs text-[#849087] lg:px-10"><span>© 2025 ResearchLens. Untuk riset yang bermakna.</span><span>Perangkat yang cermat. Bukti Anda. Gagasan Anda.</span></footer>

    {authOpen && <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#20342a]/35 p-4 backdrop-blur-sm" onClick={() => setAuthOpen(false)}><div className="w-full max-w-[430px] rounded-3xl bg-white p-7 shadow-2xl" onClick={(event) => event.stopPropagation()}>
      <div className="mb-6 flex items-start justify-between"><div><div className="font-display text-xl font-bold">{mode === 'login' ? 'Selamat datang kembali' : 'Mulai riset Anda'}</div><p className="mt-1 text-sm text-[#89958d]">{mode === 'login' ? 'Masuk ke ruang kerja riset Anda.' : 'Buat akun ResearchLens Anda.'}</p></div><button onClick={() => setAuthOpen(false)} className="rounded-lg p-2 text-[#87938a] hover:bg-paper"><X size={18} /></button></div>
      <div role="tablist" aria-label="Pilih masuk atau daftar" className="mb-5 grid grid-cols-2 rounded-xl bg-[#f3f4f0] p-1">
        {(['login', 'register'] as const).map((nextMode) => <button key={nextMode} type="button" role="tab" aria-selected={mode === nextMode} onClick={() => open(nextMode)} className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${mode === nextMode ? 'bg-white text-forest shadow-sm' : 'text-[#718078] hover:text-ink'}`}>{nextMode === 'login' ? 'Masuk' : 'Daftar'}</button>)}
      </div>
      {!configured ? <div className="rounded-xl border border-[#f0dfb9] bg-[#fff9eb] p-4 text-sm leading-6 text-[#856d35]">Konfigurasi Supabase belum tersedia. Variabel yang belum terbaca: <code>{missingSupabaseEnvironmentVariables.join(', ')}</code>. Di Vercel, tambahkan variabel tersebut di <strong>Project Settings → Environment Variables</strong> untuk Production (dan Preview jika digunakan), lalu redeploy. Untuk lokal, isi <code>.env</code> dari <code>.env.example</code>. Gunakan hanya publishable/anon key, bukan <code>service_role</code>.</div> : <form onSubmit={signIn} className="space-y-4">
        {mode === 'register' && <Field label="Nama lengkap" value={authName} onChange={setAuthName} placeholder="Nama Anda" />}
        <Field label="Alamat email" value={authEmail} onChange={setAuthEmail} placeholder="nama@universitas.ac.id" type="email" />
        <Field label="Kata sandi" value={authPassword} onChange={setAuthPassword} placeholder="Minimal 8 karakter" type="password" />
        {mode === 'login' && <div className="-mt-2 text-right"><button type="button" onClick={() => void requestPasswordReset()} disabled={resetBusy} className="text-xs font-semibold text-forest hover:underline disabled:opacity-50">{resetBusy ? 'Mengirim tautan…' : 'Lupa kata sandi?'}</button></div>}
        {resetMessage && <p role="status" className="text-sm text-[#53645a]">{resetMessage}</p>}
        {message && <p role="status" className="text-sm text-[#a54c3d]">{message}</p>}
        <Button type="submit" disabled={loading} className="w-full">{loading ? <LoaderCircle size={16} className="animate-spin" /> : mode === 'login' ? 'Masuk' : 'Buat akun'}</Button>
      </form>}
    </div></div>}
  </div>
}

function PasswordRecovery({ status, message: recoveryMessage, onUpdate, onComplete }: {
  status: Exclude<RecoveryStatus, 'idle'>; message: string; onUpdate: (password: string) => Promise<void>; onComplete: () => Promise<void>
}) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const continueToLogin = async () => {
    try {
      await onComplete()
    } catch (error) {
      setIsError(true)
      setMessage(error instanceof Error ? error.message : 'Tidak dapat kembali ke halaman masuk.')
    }
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (password.length < 8) { setIsError(true); setMessage('Kata sandi harus memiliki minimal 8 karakter.'); return }
    if (password !== confirmation) { setIsError(true); setMessage('Kata sandi dan konfirmasi tidak sama.'); return }
    setBusy(true); setMessage('')
    try {
      await onUpdate(password)
      setIsError(false)
      setSaved(true)
      setMessage('Kata sandi berhasil diperbarui. Mengarahkan ke halaman masuk…')
      await continueToLogin()
    } catch (error) {
      setIsError(true)
      setMessage(error instanceof Error ? error.message : 'Kata sandi tidak dapat diperbarui.')
    } finally { setBusy(false) }
  }
  return <main className="flex min-h-screen items-center justify-center bg-paper p-4">
    <Card className="w-full max-w-[430px] p-7">
      <div className="mb-6 flex items-center gap-3"><BrandMark /><div><h1 className="font-display text-xl font-bold">Buat kata sandi baru</h1><p className="mt-1 text-sm text-[#89958d]">Gunakan minimal 8 karakter.</p></div></div>
      {status === 'checking' && <p role="status" className="text-sm text-[#53645a]">Memvalidasi tautan dan sesi pemulihan…</p>}
      {status === 'unavailable' && <p role="alert" className="text-sm text-[#a54c3d]">Supabase belum dikonfigurasi. Hubungkan Supabase sebelum menggunakan tautan reset password.</p>}
      {status === 'invalid' && <p role="alert" className="text-sm text-[#a54c3d]">{recoveryMessage || 'Tautan reset password tidak valid atau sudah kedaluwarsa. Kembali ke halaman masuk dan minta tautan baru.'}</p>}
      {status === 'valid' && (saved
        ? <div className="space-y-4"><p role={isError ? 'alert' : 'status'} className={`text-sm ${isError ? 'text-[#a54c3d]' : 'text-forest'}`}>{message}</p><Button onClick={() => void continueToLogin()} className="w-full">Kembali ke halaman masuk</Button></div>
        : <form onSubmit={submit} className="space-y-4">
        <Field label="Kata sandi baru" value={password} onChange={setPassword} placeholder="Minimal 8 karakter" type="password" />
        <Field label="Ulangi kata sandi" value={confirmation} onChange={setConfirmation} placeholder="Ketik ulang kata sandi" type="password" />
        {message && <p role={isError ? 'alert' : 'status'} className={`text-sm ${isError ? 'text-[#a54c3d]' : 'text-forest'}`}>{message}</p>}
        <Button type="submit" disabled={busy} className="w-full">{busy ? 'Menyimpan…' : 'Simpan kata sandi baru'}</Button>
      </form>)}
      {status !== 'valid' && <button onClick={() => void continueToLogin()} className="mt-5 w-full text-center text-sm font-semibold text-[#718078] hover:text-forest">Kembali ke halaman masuk</button>}
      {status === 'valid' && !saved && <button onClick={() => void continueToLogin()} className="mt-5 w-full text-center text-sm font-semibold text-[#718078] hover:text-forest">Batalkan reset password</button>}
    </Card>
  </main>
}

function Dashboard({ projects, papers, outputs, citations, setPage, profile }: {
  projects: Project[]; papers: Paper[]; outputs: ResearchOutput[]; citations: Citation[]; setPage: (page: Page) => void; profile: Profile | null
}) {
  const stats = [{ label: 'Proyek aktif', value: projects.length, icon: FolderKanban, note: 'Riset sedang berjalan' }, { label: 'Artikel tersimpan', value: papers.length, icon: BookOpen, note: 'Di pustaka Anda' }, { label: 'Wawasan AI', value: outputs.length, icon: Sparkles, note: 'Dibuat oleh Anda' }, { label: 'Sitasi', value: citations.length, icon: Quote, note: 'Siap dikutip' }]
  const recent = [...outputs.map((item) => ({ ...item, category: item.kind })), ...papers.map((item) => ({ ...item, category: 'artikel', created_at: '' }))].slice(0, 5)
  return <div className="space-y-6">
    <Card className="relative overflow-hidden bg-forest p-6 text-white sm:p-8"><div className="absolute -right-8 -top-14 h-56 w-56 rounded-full border-[34px] border-white/5" /><div className="absolute right-32 top-20 h-36 w-36 rounded-full border-[22px] border-white/5" /><div className="relative"><p className="text-xs font-semibold tracking-wide text-white/70">LANGKAH KECIL MEMBAWA KEMAJUAN</p><h2 className="mt-2 font-display text-2xl font-bold sm:text-[28px]">Senang melihat Anda, {profile?.full_name?.split(' ')[0] || 'Peneliti'}.</h2><p className="mt-2 max-w-lg text-sm leading-6 text-white/75">Riset Anda mulai terbentuk. Lanjutkan pekerjaan terakhir atau jelajahi arah baru.</p><Button variant="secondary" onClick={() => setPage('projects')} className="mt-5 !border-white/30 !bg-white !text-forest">Buka proyek <ArrowRight size={14} /></Button></div></Card>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({ label, value, icon: Icon, note }) => <Card key={label} className="p-4"><div className="flex items-center justify-between"><span className="text-xs font-medium text-[#819087]">{label}</span><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f0f1ed] text-forest"><Icon size={16} /></span></div><div className="mt-3 font-display text-2xl font-bold">{value}</div><div className="mt-1 text-[11px] text-[#9aa49c]">{note}</div></Card>)}</div>
    <div className="grid gap-5 lg:grid-cols-[1.35fr_.8fr]">
      <Card className="p-5"><div className="mb-4 flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Aktivitas terbaru</h3><p className="mt-1 text-xs text-[#92a097]">Aktivitas riset terbaru Anda</p></div><button onClick={() => setPage('reports')} className="text-xs font-semibold text-forest">Lihat semua</button></div>
        {recent.length ? <div className="divide-y divide-[#ebece8]">{recent.map((item) => <div key={`${item.category}-${item.id}`} className="flex items-center gap-3 py-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f0f1ed] text-forest">{item.category === 'artikel' ? <BookOpen size={16} /> : <Sparkles size={16} />}</span><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{item.title || 'Hasil riset'}</div><div className="mt-1 text-[11px] capitalize text-[#98a39b]">{item.category === 'artikel' ? 'Artikel' : researchKindLabel(item.category)}{item.created_at ? ` · ${new Date(item.created_at).toLocaleDateString()}` : ''}</div></div><ArrowUpRight size={15} className="text-[#aab3ac]" /></div>)}</div> : <EmptyState icon={FilePlus2} title="Riset Anda dimulai di sini" text="Buat proyek atau simpan literatur untuk memulai riset." />}
      </Card>
      <Card className="p-5"><div className="mb-4"><h3 className="font-display text-[15px] font-bold">Aksi cepat</h3><p className="mt-1 text-xs text-[#92a097]">Langkah berikutnya</p></div><div className="space-y-2">{[
        ['Mulai proyek', 'Atur pertanyaan riset baru', FolderKanban, 'projects'],
        ['Temukan literatur', 'Telusuri metadata ilmiah tepercaya', Compass, 'discovery'],
        ['Analisis artikel', 'Telusuri sumber di pustaka Anda', Microscope, 'analyzer'],
      ].map(([label, sub, Icon, page]) => <button key={label as string} onClick={() => setPage(page as Page)} className="flex w-full items-center gap-3 rounded-xl border border-[#e9ebe7] p-3 text-left hover:border-soft hover:bg-[#fbfaf7]"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f0f1ed] text-forest"><Icon size={16} /></span><span className="min-w-0 flex-1"><span className="block text-xs font-semibold">{label as string}</span><span className="mt-0.5 block text-[10px] text-[#98a39b]">{sub as string}</span></span><ArrowRight size={14} className="text-[#aab3ac]" /></button>)}</div></Card>
    </div>
    <div className="grid gap-5 md:grid-cols-2"><Card className="p-5"><div className="mb-3 flex items-center justify-between"><h3 className="font-display text-sm font-bold">Proyek terbaru</h3><button onClick={() => setPage('projects')} className="text-xs font-semibold text-forest">Lihat semua</button></div>{projects.slice(0, 3).map((project) => <div key={project.id} className="flex items-center gap-3 border-t border-[#ebece8] py-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f0f1ed] text-forest"><FolderKanban size={15} /></span><div className="min-w-0"><div className="truncate text-xs font-semibold">{project.title}</div><div className="text-[10px] text-[#98a39b]">{project.topic || 'Proyek riset'}</div></div></div>)}{projects.length === 0 && <p className="py-4 text-xs text-[#98a39b]">Belum ada proyek. Buat proyek saat Anda siap.</p>}</Card><Card className="p-5"><div className="mb-3 flex items-center justify-between"><h3 className="font-display text-sm font-bold">Sorotan pustaka</h3><button onClick={() => setPage('library')} className="text-xs font-semibold text-forest">Buka pustaka</button></div>{papers.slice(0, 3).map((paper) => <div key={paper.id} className="flex items-center gap-3 border-t border-[#ebece8] py-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f9f4e9] text-[#ab9059]"><BookOpen size={15} /></span><div className="min-w-0"><div className="truncate text-xs font-semibold">{paper.title}</div><div className="text-[10px] text-[#98a39b]">{paper.year || 'Tahun tidak diketahui'}{paper.journal ? ` · ${paper.journal}` : ''}</div></div></div>)}{papers.length === 0 && <p className="py-4 text-xs text-[#98a39b]">Simpan sumber pertama dari penelusuran literatur.</p>}</Card></div>
  </div>
}

function EmptyState({ icon: Icon, title, text }: { icon: typeof BookOpen; title: string; text: string }) {
  return <div className="flex flex-col items-center justify-center py-11 text-center"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f0f1ed] text-forest"><Icon size={20} /></span><h3 className="mt-3 text-sm font-semibold">{title}</h3><p className="mt-1 max-w-xs text-xs leading-5 text-[#929d95]">{text}</p></div>
}

function ProjectsPage({ projects, papers, onCreate, onRefresh, onError, onNotice }: {
  projects: Project[]; papers: Paper[]
  onCreate: (values: { title: string; topic: string; description: string }) => Promise<void>
  onRefresh: () => Promise<void>; onError: (message: string) => void; onNotice: (message: string) => void
}) {
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Project | null>(null)
  const [title, setTitle] = useState('')
  const [topic, setTopic] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState('')
  const create = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    if (editing && supabase) {
      const { error: updateError } = await supabase.from('projects').update({ title, topic, description, updated_at: new Date().toISOString() }).eq('id', editing.id)
      if (updateError) onError(updateError.message)
      else { onNotice('Proyek diperbarui.'); await onRefresh() }
    } else await onCreate({ title, topic, description })
    setBusy(false); setTitle(''); setTopic(''); setDescription(''); setEditing(null); setShowForm(false)
  }
  const edit = (project: Project) => { setEditing(project); setTitle(project.title); setTopic(project.topic); setDescription(project.description); setShowForm(true) }
  const remove = async (id: string) => { if (!supabase || !window.confirm('Hapus proyek ini? Artikel di dalamnya akan tetap ada di pustaka Anda.')) return; const { error: deleteError } = await supabase.from('projects').delete().eq('id', id); if (deleteError) setLocalError(deleteError.message); else await onRefresh() }
  return <div className="space-y-5">
    <div className="flex items-center justify-between"><p className="text-sm text-[#849087]">{projects.length} {projects.length === 1 ? 'proyek' : 'proyek'} di ruang kerja Anda</p><Button onClick={() => { setEditing(null); setTitle(''); setTopic(''); setDescription(''); setShowForm(!showForm) }}><Plus size={15} /> Proyek baru</Button></div>
    {localError && <p className="rounded-lg bg-[#fff4f1] p-3 text-sm text-[#a54c3d]">{localError}</p>}
    {showForm && <Card className="p-5"><form className="grid gap-4 md:grid-cols-2" onSubmit={create}><div className="md:col-span-2"><Field label="Judul proyek" value={title} onChange={setTitle} placeholder="misalnya kesejahteraan digital dan fokus mahasiswa" /></div><Field label="Topik riset" value={topic} onChange={setTopic} placeholder="Topik atau pertanyaan utama Anda" /><Field label="Deskripsi" value={description} onChange={setDescription} placeholder="Apa yang ingin Anda telusuri?" /><div className="flex gap-2 md:col-span-2"><Button type="submit" disabled={!title.trim() || busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Buat proyek'}</Button><Button variant="secondary" onClick={() => { setShowForm(false); setEditing(null) }}>Batal</Button></div></form></Card>}
    {projects.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{projects.map((project) => {
      const count = papers.filter((paper) => paper.project_id === project.id).length
      return <Card key={project.id} className="group p-5"><div className="mb-4 flex items-start justify-between"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf0ed] text-forest"><FolderKanban size={18} /></span><div className="flex gap-1"><button onClick={() => edit(project)} title="Ubah proyek" className="rounded-lg p-2 text-[#aab3ac] opacity-0 transition hover:bg-[#eef0ec] hover:text-forest group-hover:opacity-100"><Pencil size={14} /></button><button onClick={() => remove(project.id)} title="Hapus proyek" className="rounded-lg p-2 text-[#aab3ac] opacity-0 transition hover:bg-[#fff4f1] hover:text-[#b65b49] group-hover:opacity-100"><X size={15} /></button></div></div><h3 className="font-display text-[16px] font-bold">{project.title}</h3><p className="mt-1 min-h-10 text-xs leading-5 text-[#86938a]">{project.description || project.topic || 'Ruang untuk pertanyaan riset dan sumber Anda.'}</p><div className="mt-4 flex items-center justify-between border-t border-[#ebece8] pt-3"><span className="text-[11px] text-[#929d95]">{count} {count === 1 ? 'artikel' : 'artikel'}</span><span className="rounded-full bg-[#eaf0ed] px-2.5 py-1 text-[10px] font-semibold text-forest">{projectStatusLabel(project.status)}</span></div></Card>
    })}</div> : <Card><EmptyState icon={FolderKanban} title="Buat proyek pertama Anda" text="Sediakan ruang bagi riset Anda. Mulai dengan pertanyaan, lalu hubungkan artikel dan wawasan seiring prosesnya." /></Card>}
  </div>
}

function DiscoveryPage({ projects, onSave }: { projects: Project[]; onSave: (paper: DiscoveryPaper, projectId?: string) => Promise<void> }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<DiscoveryPaper[]>([])
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState('')
  const [source, setSource] = useState('Kedua sumber')
  const [projectByPaper, setProjectByPaper] = useState<Record<string, string>>({})
  const search = async (event: FormEvent) => {
    event.preventDefault()
    if (!query.trim()) return
    setBusy(true); setLocalError(''); setResults([])
    try {
      const searches: { name: string; request: Promise<DiscoveryPaper[]> }[] = []
      if (source !== 'OpenAlex') searches.push({ name: 'Crossref', request: searchCrossref(query) })
      if (source !== 'Crossref') searches.push({ name: 'OpenAlex', request: searchOpenAlex(query) })
      type SearchOutcome = { name: string; ok: true; results: DiscoveryPaper[] } | { name: string; ok: false; error: string }
      const outcomes: SearchOutcome[] = await Promise.all(searches.map(async ({ name, request }): Promise<SearchOutcome> => {
        try { return { name, ok: true, results: await request } }
        catch (error) { return { name, ok: false, error: error instanceof Error ? error.message : 'Terjadi kesalahan jaringan.' } }
      }))
      const found = outcomes.reduce<DiscoveryPaper[]>((papers, outcome) => {
        if (outcome.ok) papers.push(...outcome.results)
        return papers
      }, [])
      const failures = outcomes.filter((outcome): outcome is Extract<SearchOutcome, { ok: false }> => !outcome.ok)
      const unique = new Map<string, DiscoveryPaper>()
      found.forEach((paper) => unique.set(paper.doi ? paper.doi.toLowerCase() : `${paper.title.toLowerCase()}-${paper.year}`, paper))
      setResults([...unique.values()])
      if (found.length === 0 && failures.length) setLocalError(`Pencarian gagal pada ${failures.map((item) => item.name).join(' dan ')}. ${failures.map((item) => item.error).join(' ')}`)
      else if (found.length === 0) setLocalError('Tidak ada rekaman yang cocok. Coba topik yang lebih luas atau kata kunci lain.')
      else if (failures.length) setLocalError(`Sebagian sumber tidak dapat diakses (${failures.map((item) => item.name).join(', ')}). Hasil dari sumber lain tetap ditampilkan.`)
    } catch (error) { setLocalError(error instanceof Error ? error.message : 'Pencarian gagal. Silakan coba lagi.') }
    finally { setBusy(false) }
  }
  return <div className="space-y-5">
    <Card className="p-5 sm:p-6"><form onSubmit={search} className="flex flex-col gap-3 sm:flex-row"><div className="relative min-w-0 flex-1"><Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9ba69e]" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari topik, judul, penulis, atau DOI…" className="w-full rounded-xl border border-[#e4e6e1] bg-[#fbfaf7] py-3 pl-10 pr-3 text-sm outline-none focus:border-sage focus:ring-4 focus:ring-[#e9e1d4]/60" /></div><select value={source} onChange={(e) => setSource(e.target.value)} className="rounded-xl border border-[#e4e6e1] bg-[#fbfaf7] px-3 py-3 text-sm text-[#65736a]"><option>Kedua sumber</option><option>Crossref</option><option>OpenAlex</option></select><Button type="submit" disabled={busy || !query.trim()}>{busy ? <LoaderCircle size={16} className="animate-spin" /> : <Search size={15} />} Cari artikel</Button></form><div className="mt-3 flex items-center gap-2 text-[11px] text-[#96a198]"><Globe2 size={13} /> Hasil pencarian berasal langsung dari API metadata ilmiah Crossref dan OpenAlex.</div></Card>
    {localError && <div className="rounded-xl border border-[#f0dfb9] bg-[#fff9eb] px-4 py-3 text-sm text-[#856d35]">{localError}</div>}
    {results.length > 0 && <div className="flex items-center justify-between"><span className="text-sm font-semibold">{results.length} rekaman ilmiah</span><span className="text-xs text-[#98a39b]">Selalu verifikasi metadata melalui penerbit asli.</span></div>}
    <div className="space-y-3">{results.map((paper) => <Card key={`${paper.source}-${paper.doi || paper.title}`} className="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><div className="mb-2 flex flex-wrap gap-2"><span className="rounded-full bg-[#eaf0ed] px-2.5 py-1 text-[10px] font-bold text-forest">{paper.source}</span>{paper.year && <span className="rounded-full bg-[#f5f6f3] px-2.5 py-1 text-[10px] font-semibold text-[#78857d]">{paper.year}</span>}</div><h3 className="font-display text-[16px] font-bold leading-6">{paper.title}</h3><p className="mt-1.5 text-xs text-[#859188]">{paper.authors.join(', ') || 'Metadata penulis tidak tersedia'}{paper.journal ? ` · ${paper.journal}` : ''}</p>{paper.abstract && <p className="mt-3 line-clamp-3 text-xs leading-5 text-[#718078]">{paper.abstract}</p>}<div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#97a198]">{paper.doi && <span>DOI: {paper.doi}</span>}<a className="font-semibold text-forest hover:underline" href={paper.url || (paper.doi ? `https://doi.org/${paper.doi}` : '#')} target="_blank" rel="noreferrer">Lihat sumber <ArrowUpRight className="ml-1 inline" size={11} /></a></div></div><div className="flex items-center gap-2"><select aria-label="Tambahkan ke proyek" value={projectByPaper[paper.doi || paper.title] || ''} onChange={(e) => setProjectByPaper({ ...projectByPaper, [paper.doi || paper.title]: e.target.value })} className="max-w-36 rounded-lg border border-[#e4e6e1] bg-white px-2 py-2 text-[11px] text-[#65736a]"><option value="">Tanpa proyek</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select><Button variant="secondary" onClick={() => onSave(paper, projectByPaper[paper.doi || paper.title])}><Plus size={14} /> Simpan</Button></div></div></Card>)}</div>
    {!busy && results.length === 0 && !localError && <Card><EmptyState icon={Compass} title="Temukan literatur dari sumber tepercaya" text="Cari rekaman ilmiah yang tersedia melalui Crossref dan OpenAlex. Hasil pencarian tidak pernah dibuat oleh AI." /></Card>}
  </div>
}

async function searchCrossref(query: string): Promise<DiscoveryPaper[]> {
  const response = await fetch(`https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=10&select=DOI,title,author,published,container-title,abstract,URL,type`)
  if (!response.ok) throw new Error(`Crossref search failed (${response.status}).`)
  const json = await response.json()
  return (json.message.items ?? []).map((item: any) => ({
    title: item.title?.[0] ?? 'Untitled work',
    authors: (item.author ?? []).map((author: any) => [author.given, author.family].filter(Boolean).join(' ')).filter(Boolean),
    year: item.published?.['date-parts']?.[0]?.[0] ?? null,
    journal: item['container-title']?.[0] ?? '',
    doi: item.DOI ?? null,
    abstract: stripHtml(item.abstract ?? ''),
    url: item.URL ?? (item.DOI ? `https://doi.org/${item.DOI}` : null),
    source: 'Crossref',
  }))
}

async function searchOpenAlex(query: string): Promise<DiscoveryPaper[]> {
  const response = await fetch(`https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=10&select=id,doi,title,authorships,publication_year,primary_location,biblio,abstract_inverted_index`)
  if (!response.ok) throw new Error(`OpenAlex search failed (${response.status}).`)
  const json = await response.json()
  return (json.results ?? []).map((item: any) => ({
    title: item.title ?? 'Untitled work',
    authors: (item.authorships ?? []).map((author: any) => author.author?.display_name).filter(Boolean),
    year: item.publication_year ?? null,
    journal: item.primary_location?.source?.display_name ?? '',
    doi: item.doi?.replace(/^https:\/\/doi\.org\//, '') ?? null,
    abstract: restoreAbstract(item.abstract_inverted_index),
    url: item.doi ?? item.id,
    source: 'OpenAlex',
  }))
}

function restoreAbstract(index: Record<string, number[]> | null | undefined) {
  if (!index) return ''
  const words: string[] = []
  for (const [word, positions] of Object.entries(index)) for (const position of positions) words[position] = word
  return words.join(' ')
}

function stripHtml(value: string) { return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() }

function LibraryPage({ papers, projects, userId, onRefresh, onError, onNotice }: {
  papers: Paper[]; projects: Project[]; userId: string; onRefresh: () => Promise<void>; onError: (message: string) => void; onNotice: (message: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [projectId, setProjectId] = useState('')
  const upload = async (file?: File) => {
    if (!file || !supabase) return
    if (file.type !== 'application/pdf') { onError('Pilih file PDF.'); return }
    if (file.size > 25 * 1024 * 1024) { onError('Ukuran PDF ini melebihi batas unggahan 25 MB.'); return }
    setBusy(true)
    try {
      const pdfjs = await import('pdfjs-dist')
      const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
      const document = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
      let text = ''
      for (let pageNumber = 1; pageNumber <= Math.min(document.numPages, 80); pageNumber++) {
        const page = await document.getPage(pageNumber)
        const content = await page.getTextContent()
        text += `${content.items.map((item) => 'str' in item ? item.str : '').join(' ')}\n`
        if (text.length > 40000) break
      }
      const path = `${userId}/${crypto.randomUUID()}.pdf`
      const { error: storageError } = await supabase.storage.from('research-papers').upload(path, file, { contentType: 'application/pdf', upsert: false })
      if (storageError) throw storageError
      const { error: insertError } = await supabase.from('papers').insert({
        user_id: userId, project_id: projectId || null, title: file.name.replace(/\.pdf$/i, ''),
        authors: [], year: null, journal: '', abstract: '', storage_path: path, extracted_text: text,
      })
      if (insertError) {
        await supabase.storage.from('research-papers').remove([path])
        throw insertError
      }
      onNotice(`PDF berhasil diunggah dan ${document.numPages} halaman diindeks untuk dianalisis.`)
      await onRefresh()
    } catch (uploadError) {
      onError(uploadError instanceof Error ? uploadError.message : 'PDF ini tidak dapat dibaca atau diunggah.')
    } finally { setBusy(false) }
  }
  const openPdf = async (paper: Paper) => {
    if (!supabase || !paper.storage_path) return
    const { data, error: signedError } = await supabase.storage.from('research-papers').createSignedUrl(paper.storage_path, 300)
    if (signedError) onError(signedError.message)
    else window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }
  const removePaper = async (paper: Paper) => {
    if (!supabase || !window.confirm(`Hapus "${paper.title}" dari pustaka Anda?`)) return
    if (paper.storage_path) {
      const { error: storageError } = await supabase.storage.from('research-papers').remove([paper.storage_path])
      if (storageError) { onError(storageError.message); return }
    }
    const { error: deleteError } = await supabase.from('papers').delete().eq('id', paper.id)
    if (deleteError) onError(deleteError.message)
    else { onNotice('Artikel dihapus dari pustaka Anda.'); await onRefresh() }
  }
  return <div className="space-y-5">
    <Card className="p-5"><div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="font-display text-sm font-bold">Tambahkan PDF artikel</h2><p className="mt-1 text-xs text-[#8d9991]">PDF disimpan secara privat; teks diekstrak untuk analisis artikel (maksimal 40.000 karakter).</p></div><div className="flex items-center gap-2"><select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="max-w-40 rounded-xl border border-[#e4e6e1] bg-[#fbfaf7] px-3 py-2.5 text-xs"><option value="">Tanpa proyek</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}</select><label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#123a35] ${busy ? 'pointer-events-none opacity-60' : ''}`}>{busy ? <LoaderCircle size={15} className="animate-spin" /> : <Upload size={15} />}{busy ? 'Membaca PDF…' : 'Unggah PDF'}<input type="file" accept="application/pdf,.pdf" className="hidden" disabled={busy} onChange={(e) => { void upload(e.target.files?.[0]); e.currentTarget.value = '' }} /></label></div></div></Card>
    <div className="flex items-center justify-between"><p className="text-sm text-[#849087]">{papers.length} artikel tersimpan</p><span className="text-xs text-[#98a39b]">Ukuran maksimum PDF: 25 MB</span></div>
    {papers.length ? <div className="grid gap-3">{papers.map((paper) => <Card key={paper.id} className="flex flex-wrap items-center gap-4 p-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f9f1ed] text-[#a86e5e]"><FileText size={18} /></span><div className="min-w-[180px] flex-1"><h3 className="font-display text-sm font-bold">{paper.title}</h3><p className="mt-1 text-xs text-[#87938b]">{paper.authors.join(', ') || (paper.storage_path ? 'PDF yang diunggah' : 'Rekaman metadata')}{paper.year ? ` · ${paper.year}` : ''}{paper.journal ? ` · ${paper.journal}` : ''}</p><p className="mt-1 text-[10px] text-[#a2aba4]">{projects.find((project) => project.id === paper.project_id)?.title || 'Belum ditetapkan'}{paper.doi ? ` · DOI ${paper.doi}` : ''}</p></div><div className="flex items-center gap-2">{paper.storage_path && <Button variant="secondary" onClick={() => void openPdf(paper)}><BookOpen size={14} /> Baca PDF</Button>}{paper.url && <a className="rounded-xl border border-[#e4e6e1] px-3 py-2.5 text-xs font-semibold text-forest hover:bg-[#f4f3ef]" href={paper.url} target="_blank" rel="noreferrer">Sumber <ArrowUpRight size={12} className="ml-1 inline" /></a>}<button onClick={() => void removePaper(paper)} className="rounded-lg p-2 text-[#aab3ac] hover:bg-[#fff4f1] hover:text-[#b65b49]" title="Hapus artikel"><X size={15} /></button></div></Card>)}</div> : <Card><EmptyState icon={Library} title="Pustaka Anda siap" text="Unggah PDF atau simpan rekaman ilmiah tepercaya dari penelusuran literatur." /></Card>}
  </div>
}

function PaperPicker({ papers, value, onChange, label = 'Pilih artikel' }: { papers: Paper[]; value: string; onChange: (value: string) => void; label?: string }) {
  return <label className="block space-y-1.5"><span className="text-sm font-semibold text-[#46564c]">{label}</span><select value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl border border-[#e4e6e1] bg-[#fbfaf7] px-3.5 py-3 text-sm text-ink outline-none focus:border-sage"><option value="">Pilih artikel tersimpan</option>{papers.map((paper) => <option key={paper.id} value={paper.id}>{paper.title}</option>)}</select></label>
}

function AiResult({ title, result }: { title: string; result: string }) {
  return <Card className="p-5 sm:p-6"><div className="mb-4 flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#eaf0ed] text-forest"><FileText size={16} /></span><h3 className="font-display text-sm font-bold">{title}</h3></div><div className="whitespace-pre-wrap text-sm leading-7 text-[#53645a]">{result}</div><div className="mt-5 border-t border-[#e9ebe7] pt-3 text-[11px] leading-5 text-[#99a39b]">Periksa setiap klaim pada sumber asli sebelum mengutip atau mengandalkannya.</div></Card>
}

function AnalyzerPage({ papers, onRun, onSave, onError }: { papers: Paper[]; onRun: (action: string, prompt: string) => Promise<string>; onSave: (kind: string, title: string, input: Record<string, unknown>, result: string) => Promise<void>; onError: (message: string) => void }) {
  const [paperId, setPaperId] = useState('')
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const paper = papers.find((item) => item.id === paperId)
  const analyze = async () => {
    if (!paper) return
    const source = paper.extracted_text || paper.abstract
    if (!source.trim()) { onError('Artikel ini tidak memiliki teks PDF atau abstrak untuk dianalisis. Unggah PDF atau pilih artikel yang memiliki abstrak.'); return }
    setBusy(true); setResult('')
    const prompt = `Analisis hanya sumber yang disediakan di bawah. Jangan mengarang informasi yang tidak tersedia. Untuk setiap poin, tandai "Tidak disebutkan dalam sumber" jika sesuai. Rangkum: (1) teori atau kerangka konseptual, (2) variabel/konstruk dan hubungannya, (3) desain riset, sampel, dan metode, (4) hasil yang dilaporkan, (5) keterbatasan yang dinyatakan penulis, dan (6) pertanyaan lanjutan yang bermanfaat. Pisahkan informasi langsung dari sumber dan interpretasi Anda. Sertakan kutipan bukti singkat atau petunjuk bagian jika memungkinkan.\\n\\nMETADATA SUMBER\\nJudul: ${paper.title}\\nPenulis: ${paper.authors.join(', ') || 'tidak tersedia'}\\nTahun: ${paper.year ?? 'tidak tersedia'}\\nDOI: ${paper.doi ?? 'tidak tersedia'}\\n\\nTEKS SUMBER\\n${source.slice(0, 36000)}`
    try { const answer = await onRun('analysis', prompt); await onSave('analysis', paper.title, { paper_id: paper.id }, answer); setResult(answer) }
    catch (error) { onError(error instanceof Error ? error.message : 'Analisis artikel gagal.') }
    finally { setBusy(false) }
  }
  return <div className="space-y-5"><Card className="p-5"><div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end"><PaperPicker papers={papers} value={paperId} onChange={setPaperId} label="Artikel yang akan dianalisis" /><Button onClick={() => void analyze()} disabled={!paper || busy}>{busy ? <LoaderCircle size={15} className="animate-spin" /> : <Sparkles size={15} />}{busy ? 'Menganalisis…' : 'Analisis artikel'}</Button></div>{paper && <p className="mt-3 text-xs text-[#8d9991]">{paper.extracted_text ? `${paper.extracted_text.length.toLocaleString()} karakter hasil ekstraksi tersedia` : paper.abstract ? 'Menggunakan abstrak metadata' : 'Teks yang dapat dibaca tidak tersedia'} · Analisis hanya menggunakan teks sumber dan metadata yang Anda simpan.</p>}</Card>{result ? <AiResult title="Analisis artikel" result={result} /> : <Card><EmptyState icon={Microscope} title="Pahami bukti dalam artikel" text="Pilih PDF atau rekaman dengan abstrak untuk menyusun teori, variabel, metode, hasil, dan keterbatasan." /></Card>}</div>
}

function InsightPage({ kind, papers, projects, onRun, onSave, onError }: {
  kind: 'gap' | 'matrix'; papers: Paper[]; projects: Project[]
  onRun: (action: string, prompt: string) => Promise<string>
  onSave: (kind: string, title: string, input: Record<string, unknown>, result: string) => Promise<void>
  onError: (message: string) => void
}) {
  const [selected, setSelected] = useState<string[]>([])
  const [projectId, setProjectId] = useState('')
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const chosen = papers.filter((paper) => selected.includes(paper.id))
  const toggle = (id: string) => setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id])
  const run = async () => {
    if (chosen.length < 2) { onError('Pilih setidaknya dua artikel untuk dibandingkan.'); return }
    setBusy(true); setResult('')
    const sources = chosen.map((paper, index) => `SOURCE ${index + 1}\\nTitle: ${paper.title}\\nAuthors: ${paper.authors.join(', ') || 'tidak tersedia'}\\nYear: ${paper.year ?? 'tidak tersedia'}\\nDOI: ${paper.doi ?? 'tidak tersedia'}\\nAbstract: ${paper.abstract || 'tidak tersedia'}\\nExtracted text: ${(paper.extracted_text || '').slice(0, 10000) || 'tidak tersedia'}`).join('\\n\\n')
    const instruction = kind === 'gap'
      ? 'Bandingkan sumber yang diberikan. Identifikasi tema yang selaras, perbedaan teori/metode/sampel/temuan hanya jika didukung teks, serta peluang riset yang mungkin. Untuk setiap kesenjangan yang diusulkan, sebutkan judul sumber dan jelaskan bahwa hal itu masih hipotesis yang perlu divalidasi. Jangan menyimpulkan kesenjangan literatur secara definitif dari pilihan sumber yang terbatas ini. Tandai bukti yang tidak tersedia dengan jelas.'
      : 'Susun matriks riset terstruktur hanya berdasarkan sumber berikut. Untuk setiap sumber, cantumkan metadata sitasi yang tersedia, tujuan/pertanyaan riset, teori, konstruk/variabel, metodologi, sampel/konteks, temuan, dan keterbatasan. Jika informasi tidak tersedia, tulis "Tidak dilaporkan dalam teks yang diberikan". Akhiri dengan perbandingan singkat antarartikel. Jangan mengarang fakta atau sitasi.'
    try {
      const answer = await onRun(kind, `${instruction}\\n\\n${sources}`)
      await onSave(kind, kind === 'gap' ? 'Perbandingan kesenjangan riset' : 'Matriks riset', { paper_ids: chosen.map((paper) => paper.id), project_id: projectId || null }, answer)
      setResult(answer)
    } catch (error) { onError(error instanceof Error ? error.message : 'Perbandingan ini tidak dapat dibuat.') }
    finally { setBusy(false) }
  }
  return <div className="grid items-start gap-5 lg:grid-cols-[.8fr_1.2fr]"><Card className="p-5"><div className="mb-4"><h2 className="font-display text-sm font-bold">{kind === 'gap' ? 'Pilih artikel untuk dibandingkan' : 'Sumber untuk matriks Anda'}</h2><p className="mt-1 text-xs leading-5 text-[#8d9991]">Gunakan setidaknya dua sumber tersimpan. AI tidak akan menambahkan penelitian dari luar.</p></div><div className="max-h-80 space-y-2 overflow-y-auto">{papers.map((paper) => <label key={paper.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e9ebe7] p-3 hover:bg-[#fbfaf7]"><input type="checkbox" checked={selected.includes(paper.id)} onChange={() => toggle(paper.id)} className="mt-1 accent-[#17443d]" /><span className="min-w-0"><span className="block text-xs font-semibold leading-5">{paper.title}</span><span className="mt-1 block text-[10px] text-[#98a39b]">{paper.year || 'Tahun tidak diketahui'} · {paper.doi || 'DOI tidak tersedia'}</span></span></label>)}</div>{papers.length === 0 && <p className="py-5 text-center text-xs text-[#98a39b]">Simpan artikel ke pustaka terlebih dahulu.</p>}<label className="mt-4 block space-y-1.5"><span className="text-xs font-semibold text-[#66766c]">Proyek riset (opsional)</span><select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="w-full rounded-xl border border-[#e4e6e1] bg-white px-3 py-2.5 text-xs"><option value="">Tanpa proyek</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label><Button onClick={() => void run()} disabled={busy || chosen.length < 2} className="mt-4 w-full">{busy ? <LoaderCircle size={15} className="animate-spin" /> : kind === 'gap' ? <Target size={15} /> : <Table2 size={15} />}{busy ? 'Memproses…' : kind === 'gap' ? 'Telusuri kesenjangan riset' : 'Buat matriks riset'}</Button></Card>{result ? <AiResult title={kind === 'gap' ? 'Penelusuran kesenjangan berbasis sumber' : 'Matriks riset'} result={result} /> : <Card><EmptyState icon={kind === 'gap' ? Target : Table2} title={kind === 'gap' ? 'Temukan pertanyaan yang belum terjawab' : 'Satukan penelitian terdahulu'} text={kind === 'gap' ? 'Bandingkan sumber tersimpan untuk menelusuri kemungkinan kesenjangan. Verifikasi setiap saran sebagai hipotesis.' : 'Buat rangkuman metode, konstruk, hasil, dan keterbatasan berdasarkan sumber.'} /></Card>}</div>
}

function QuestionnairePage({ projects, onRun, onSave, onError }: { projects: Project[]; onRun: (action: string, prompt: string) => Promise<string>; onSave: (kind: string, title: string, input: Record<string, unknown>, result: string) => Promise<void>; onError: (message: string) => void }) {
  const [topic, setTopic] = useState('')
  const [population, setPopulation] = useState('')
  const [method, setMethod] = useState('Survei kuantitatif')
  const [projectId, setProjectId] = useState('')
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const generate = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setResult('')
    const prompt = `Buat kerangka instrumen riset sebagai draf untuk ditinjau peneliti; jangan menyatakan bahwa instrumen telah tervalidasi. Topik/tujuan: ${topic}. Populasi/konteks sasaran: ${population || 'tidak ditentukan'}. Pendekatan yang direncanakan: ${method}. Sertakan: kemungkinan konstruk beserta definisi operasional, calon indikator dan alasannya, draf pertanyaan/butir yang dipetakan ke konstruk, saran skala respons, pemeriksaan redaksi netral, serta catatan etika dan uji coba. Tandai setiap konstruk/butir sebagai usulan yang perlu didukung literatur, ditinjau ahli, dan diuji coba. Jangan mengarang skala tervalidasi atau sitasi.`
    try { const answer = await onRun('questionnaire', prompt); await onSave('questionnaire', `Kuesioner: ${topic.slice(0, 70)}`, { project_id: projectId || null, topic, population, method }, answer); setResult(answer) }
    catch (error) { onError(error instanceof Error ? error.message : 'Draf kuesioner tidak dapat dibuat.') }
    finally { setBusy(false) }
  }
  return <div className="grid items-start gap-5 lg:grid-cols-[.8fr_1.2fr]"><Card className="p-5"><form onSubmit={generate} className="space-y-4"><div><h2 className="font-display text-sm font-bold">Jelaskan penelitian Anda</h2><p className="mt-1 text-xs leading-5 text-[#8d9991]">Buat draf instrumen untuk ditinjau, didukung bukti, dan diuji coba sebelum digunakan.</p></div><Field label="Topik atau tujuan riset" value={topic} onChange={setTopic} placeholder="Apa yang ingin Anda ukur?" multiline /><Field label="Populasi / konteks" value={population} onChange={setPopulation} placeholder="misalnya mahasiswa sarjana di..." /><label className="block space-y-1.5"><span className="text-sm font-semibold text-[#46564c]">Pendekatan riset</span><select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full rounded-xl border border-[#e4e6e1] bg-white px-3.5 py-3 text-sm"><option>Survei kuantitatif</option><option>Panduan wawancara kualitatif</option><option>Metode campuran</option></select></label><label className="block space-y-1.5"><span className="text-sm font-semibold text-[#46564c]">Simpan ke proyek (opsional)</span><select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="w-full rounded-xl border border-[#e4e6e1] bg-white px-3.5 py-3 text-sm"><option value="">Tanpa proyek</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label><Button type="submit" disabled={!topic.trim() || busy} className="w-full">{busy ? <LoaderCircle size={15} className="animate-spin" /> : <FlaskConical size={15} />}{busy ? 'Menyusun draf…' : 'Buat draf instrumen'}</Button></form></Card>{result ? <AiResult title="Buat kerangka draf kuesioner" result={result} /> : <Card><EmptyState icon={FlaskConical} title="Buat draf instrumen riset" text="Buat usulan konstruk, indikator, dan butir pertanyaan. Semua draf perlu didukung literatur dan divalidasi." /></Card>}</div>
}

function formatCitation(paper: Paper, style: string) {
  const authors = paper.authors.filter(Boolean)
  const authorText = authors.length ? authors.join(', ') : '[Author not supplied]'
  const title = paper.title || '[Title not supplied]'
  const journal = paper.journal
  const year = paper.year ? String(paper.year) : 'n.d.'
  const doi = paper.doi ? `https://doi.org/${paper.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')}` : ''
  if (style === 'APA 7') return `${authorText} (${year}). ${title}.${journal ? ` ${journal}.` : ''}${doi ? ` ${doi}` : ''}`
  if (style === 'IEEE') return `${authorText}, “${title},”${journal ? ` ${journal},` : ''}${paper.year ? ` ${paper.year}.` : ''}${doi ? ` doi: ${paper.doi}.` : ''}`
  if (style === 'Harvard') return `${authorText} ${paper.year ? `(${paper.year})` : '(no date)'}, '${title}'${journal ? `, ${journal}` : ''}.${doi ? ` Available at: ${doi}.` : ''}`
  return `${authorText}${paper.year ? ` (${paper.year})` : ''}, “${title}.”${journal ? ` ${journal}.` : ''}${doi ? ` ${doi}.` : ''}`
}

function CitationPage({ papers, citations, onRefresh, onError, onNotice }: { papers: Paper[]; citations: Citation[]; onRefresh: () => Promise<void>; onError: (message: string) => void; onNotice: (message: string) => void }) {
  const [paperId, setPaperId] = useState('')
  const [style, setStyle] = useState(styles[0])
  const paper = papers.find((item) => item.id === paperId)
  const citation = paper ? formatCitation(paper, style) : ''
  const save = async () => {
    if (!supabase || !paper) return
    const { error: saveError } = await supabase.from('citations').insert({ user_id: (await supabase.auth.getUser()).data.user?.id, paper_id: paper.id, style, citation_text: citation })
    if (saveError) onError(saveError.message)
    else { onNotice('Sitasi tersimpan. Periksa kembali datanya dan pedoman gaya sitasi institusi Anda.'); await onRefresh() }
  }
  const remove = async (id: string) => {
    if (!supabase) return
    const { error: deleteError } = await supabase.from('citations').delete().eq('id', id)
    if (deleteError) onError(deleteError.message)
    else await onRefresh()
  }
  return <div className="space-y-5"><Card className="p-5"><div className="grid gap-4 md:grid-cols-[1fr_180px]"><PaperPicker papers={papers} value={paperId} onChange={setPaperId} label="Buat dari metadata tersimpan" /><label className="block space-y-1.5"><span className="text-sm font-semibold text-[#46564c]">Gaya sitasi</span><select value={style} onChange={(e) => setStyle(e.target.value)} className="w-full rounded-xl border border-[#e4e6e1] bg-[#fbfaf7] px-3.5 py-3 text-sm">{styles.map((item) => <option key={item}>{item}</option>)}</select></label></div>{citation && <div className="mt-4 rounded-xl border border-[#e6ede6] bg-[#fbfaf7] p-4"><div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#92a097]">{style} · Draf hanya berdasarkan kolom yang tersedia</div><p className="text-sm leading-6 text-[#53645a]">{citation}</p><Button onClick={() => void save()} className="mt-4"><Plus size={14} /> Simpan sitasi</Button></div>}<p className="mt-4 text-[11px] leading-5 text-[#98a39b]">Pemformatan sitasi hanya menggunakan metadata tersimpan; informasi yang tidak tersedia tidak akan dikarang. Periksa kapitalisasi, urutan penulis, dan detail gaya berdasarkan panduan institusi Anda.</p></Card>
    <Card className="p-5"><div className="mb-3 flex items-center justify-between"><div><h3 className="font-display text-sm font-bold">Sitasi tersimpan</h3><p className="mt-1 text-xs text-[#92a097]">{citations.length} referensi tersimpan</p></div></div>{citations.length ? <div className="space-y-3">{citations.map((item) => <div key={item.id} className="flex items-start gap-3 rounded-xl border border-[#e9ebe7] p-4"><div className="min-w-0 flex-1"><span className="rounded-full bg-[#eaf0ed] px-2 py-1 text-[10px] font-bold text-forest">{item.style}</span><p className="mt-2 text-xs leading-5 text-[#627168]">{item.citation_text}</p></div><button onClick={() => void remove(item.id)} className="rounded-lg p-2 text-[#aab3ac] hover:bg-[#fff4f1] hover:text-[#b65b49]" title="Hapus sitasi"><X size={14} /></button></div>)}</div> : <p className="py-7 text-center text-xs text-[#98a39b]">Buat sitasi dari artikel di pustaka Anda.</p>}</Card></div>
}

function ReportsPage({ outputs }: { outputs: ResearchOutput[] }) {
  const [selectedId, setSelectedId] = useState('')
  const [exportError, setExportError] = useState('')
  const selected = outputs.find((item) => item.id === selectedId)
  const content = selected && typeof selected.output?.text === 'string' ? selected.output.text : ''
  const exportPdf = async () => {
    if (!selected) return
    setExportError('')
    try {
      const { jsPDF } = await import('jspdf')
      const doc = new jsPDF({ unit: 'pt', format: 'a4' })
      const margin = 52
      const width = doc.internal.pageSize.getWidth() - margin * 2
      doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text(selected.title || 'Laporan ResearchLens', margin, 55)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(95, 112, 101)
      doc.text(`${selected.kind.toUpperCase()} · ${new Date(selected.created_at).toLocaleDateString()}`, margin, 75)
      doc.setTextColor(39, 56, 46); doc.setFontSize(11)
      const lines = doc.splitTextToSize(content || JSON.stringify(selected.output, null, 2), width)
      let cursor = 102
      for (const line of lines) {
        if (cursor > doc.internal.pageSize.getHeight() - margin) { doc.addPage(); cursor = margin }
        doc.text(line, margin, cursor); cursor += 16
      }
      doc.save(`${safeFileName(selected.title || selected.kind)}.pdf`)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Ekspor PDF gagal.')
    }
  }
  const exportDocx = async () => {
    if (!selected) return
    setExportError('')
    try {
      const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx')
      const { saveAs } = await import('file-saver')
      const paragraphs = [
        new Paragraph({ text: selected.title || 'Laporan ResearchLens', heading: HeadingLevel.TITLE }),
        new Paragraph({ text: `${selected.kind.toUpperCase()} · ${new Date(selected.created_at).toLocaleDateString()}` }),
        ...content.split(/\r?\n/).map((line) => new Paragraph({ children: [new TextRun(line || ' ')] })),
      ]
      const blob = await Packer.toBlob(new Document({ sections: [{ children: paragraphs }] }))
      saveAs(blob, `${safeFileName(selected.title || selected.kind)}.docx`)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Ekspor DOCX gagal.')
    }
  }
  return <div className="grid items-start gap-5 lg:grid-cols-[.72fr_1.28fr]"><Card className="p-5"><h2 className="font-display text-sm font-bold">Hasil riset tersimpan</h2><p className="mt-1 text-xs text-[#8d9991]">Pilih analisis atau catatan riset untuk diekspor.</p><div className="mt-4 space-y-2">{outputs.map((item) => <button key={item.id} onClick={() => { setSelectedId(item.id); setExportError('') }} className={`w-full rounded-xl border p-3 text-left ${selectedId === item.id ? 'border-sage bg-[#edf2ef]' : 'border-[#e9ebe7] hover:bg-[#fbfaf7]'}`}><span className="block truncate text-xs font-semibold">{item.title || item.kind}</span><span className="mt-1 block text-[10px] capitalize text-[#98a39b]">{item.kind} · {new Date(item.created_at).toLocaleDateString()}</span></button>)}</div>{outputs.length === 0 && <p className="py-6 text-center text-xs text-[#98a39b]">Hasil riset Anda akan muncul di sini.</p>}</Card><Card className="p-5 sm:p-6">{selected ? <><div className="flex flex-wrap items-start justify-between gap-3"><div><span className="rounded-full bg-[#eaf0ed] px-2.5 py-1 text-[10px] font-bold uppercase text-forest">{researchKindLabel(selected.kind)}</span><h2 className="mt-3 font-display text-lg font-bold">{selected.title}</h2></div><div className="flex gap-2"><Button variant="secondary" onClick={() => void exportPdf()}><ArrowDownToLine size={14} /> PDF</Button><Button onClick={() => void exportDocx()}><ArrowDownToLine size={14} /> DOCX</Button></div></div>{exportError && <p role="alert" className="mt-3 text-xs text-[#a54c3d]">{exportError}</p>}<div className="mt-5 max-h-[60vh] overflow-y-auto whitespace-pre-wrap border-t border-[#e9ebe7] pt-4 text-sm leading-7 text-[#53645a]">{content || JSON.stringify(selected.output, null, 2)}</div></> : <EmptyState icon={FileText} title="Ekspor hasil riset" text="Pilih analisis, matriks, kuesioner, atau catatan riset tersimpan untuk diunduh sebagai PDF atau DOCX." />}</Card></div>
}

function safeFileName(value: string) { return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'researchlens-report' }

function SettingsPage({ profile, email, userId, initialPurchasePlan, onPurchaseIntentHandled, onSave, onError, onNotice }: {
  profile: Profile | null
  email: string
  userId: string
  initialPurchasePlan: PurchasePeriod | null
  onPurchaseIntentHandled: () => void
  onSave: (name: string) => Promise<void>
  onError: (message: string) => void
  onNotice: (message: string) => void
}) {
  const [name, setName] = useState(profile?.full_name ?? '')
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([])
  const [paymentRequestsLoaded, setPaymentRequestsLoaded] = useState(false)
  const [autoCheckoutHandled, setAutoCheckoutHandled] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<PaymentRequest | null>(null)
  const [paymentBusy, setPaymentBusy] = useState(false)
  const plans: { name: 'free' | PurchasePeriod; label: string; price: string; duration: string; detail: string }[] = [
    { name: 'free', label: 'Gratis', price: 'Rp0', duration: 'selamanya', detail: 'Literatur, pustaka, sitasi, ringkasan, dan proyek' },
    { name: 'daily', label: 'Harian', price: 'Rp1.500', duration: '1 hari', detail: 'Akses semua fitur Premium' },
    { name: 'monthly', label: 'Bulanan', price: 'Rp30.000', duration: '30 hari', detail: 'Akses semua fitur Premium' },
  ]
  useEffect(() => setName(profile?.full_name ?? ''), [profile?.full_name])

  const loadPaymentRequests = useCallback(async () => {
    if (!supabase) return
    const { data, error: requestError } = await supabase.from('payment_requests')
      .select('id, user_id, plan, billing_period, amount, status, proof_path, provider, provider_order_id, provider_reference, provider_payment_url, provider_status, created_at, reviewed_at')
      .eq('user_id', userId).order('created_at', { ascending: false }).limit(10)
    if (requestError) onError(`Riwayat pembayaran tidak dapat dimuat: ${requestError.message}`)
    else {
      const requests = data as PaymentRequest[]
      setPaymentRequests(requests)
      setSelectedRequest((current) => current ? requests.find((request) => request.id === current.id) ?? null : null)
      setPaymentRequestsLoaded(true)
    }
  }, [userId, onError])
  useEffect(() => { void loadPaymentRequests() }, [loadPaymentRequests])

  const createPaymentRequest = useCallback(async (period: PurchasePeriod) => {
    if (!supabase) { onError('Supabase belum dikonfigurasi.'); return }
    setPaymentBusy(true)
    const { data, error: requestError } = await supabase.functions.invoke('researchlens-payment', {
      body: {
        action: 'create-payment',
        period,
        success_return_url: window.location.origin,
      },
    })
    if (requestError || data?.error) {
      onError(data?.error ?? 'Permintaan pembayaran gagal dibuat.')
    } else if (typeof data?.payment_url === 'string') {
      await loadPaymentRequests()
      onNotice(`Pesanan ${purchasePeriodLabel(period)} dibuat. Lanjutkan pembayaran QRIS melalui Sumopod.`)
      window.open(data.payment_url, '_blank', 'noopener,noreferrer')
    } else {
      onError('Provider tidak mengembalikan tautan pembayaran.')
    }
    setPaymentBusy(false)
  }, [userId, onError, onNotice, loadPaymentRequests])

  useEffect(() => {
    if (!initialPurchasePlan || !paymentRequestsLoaded || autoCheckoutHandled) return
    setAutoCheckoutHandled(true)
    const pendingRequest = paymentRequests.find((request) => request.status === 'pending')
    if (pendingRequest) {
      setSelectedRequest(pendingRequest)
      onNotice('Lanjutkan pembayaran yang masih menunggu verifikasi.')
    } else {
      void createPaymentRequest(initialPurchasePlan)
    }
    onPurchaseIntentHandled()
  }, [initialPurchasePlan, paymentRequestsLoaded, autoCheckoutHandled, paymentRequests, createPaymentRequest, onNotice, onPurchaseIntentHandled])
  const pendingPaymentRequest = paymentRequests.find((request) => request.status === 'pending')

  return <div className="space-y-5">
    <Card className="p-5 sm:p-6"><div className="mb-5"><h2 className="font-display text-sm font-bold">Profil</h2><p className="mt-1 text-xs text-[#8d9991]">Identitas dan preferensi akun Anda.</p></div><div className="grid gap-4 md:max-w-xl"><Field label="Nama lengkap" value={name} onChange={setName} placeholder="Nama Anda" /><label className="block space-y-1.5"><span className="text-sm font-semibold text-[#46564c]">Alamat email</span><input disabled value={email} className="w-full rounded-xl border border-[#e4e6e1] bg-[#f7f5f0] px-3.5 py-3 text-sm text-[#849087]" /></label><div><Button onClick={() => void onSave(name)}>Simpan profil</Button></div></div></Card>
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-sm font-bold">Paket Anda</h2><p className="mt-1 text-xs text-[#8d9991]">Paket saat ini: <span className="font-bold text-forest">{planLabel(profile?.plan, profile?.plan_expires_at)}</span>{profile?.plan_expires_at && new Date(profile.plan_expires_at).getTime() > Date.now() && <span> · aktif sampai {new Date(profile.plan_expires_at).toLocaleDateString('id-ID')}</span>}</p></div><span className="rounded-full bg-[#eaf0ed] px-3 py-1.5 text-[10px] font-bold text-forest">SUMOPOD · QRIS</span></div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">{plans.map((plan) => {
        const activePeriod = paymentRequests.find((request) => request.status === 'approved')?.billing_period
        const isCurrent = plan.name === 'free'
          ? planLabel(profile?.plan, profile?.plan_expires_at) === 'Gratis'
          : hasPremiumAccess(profile) && activePeriod === plan.name
        return <div key={plan.name} className={`rounded-xl border p-4 ${isCurrent ? 'border-sage bg-[#edf2ef]' : 'border-[#e9ebe7]'}`}><div className="flex items-center justify-between"><h3 className="font-display text-sm font-bold">{plan.label}</h3>{isCurrent && <Check size={15} className="text-forest" />}</div><div className="mt-3 font-display text-2xl font-bold">{plan.price}<span className="font-sans text-xs font-normal text-[#8c9990]"> / {plan.duration}</span></div><p className="mt-1 text-xs text-[#88958c]">{plan.detail}</p>{plan.name === 'daily' || plan.name === 'monthly' ? <Button className="mt-4 w-full" disabled={paymentBusy || paymentRequests.some((request) => request.status === 'pending')} onClick={() => void createPaymentRequest(plan.name === 'daily' ? 'daily' : 'monthly')}>Pilih {plan.label}</Button> : null}</div>
      })}</div>
      {pendingPaymentRequest && <div className="mt-4 rounded-xl border border-[#e9ebe7] bg-[#fbfaf7] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold">Pembayaran {purchasePeriodLabel(pendingPaymentRequest.billing_period)} menunggu konfirmasi</p><p className="mt-1 text-xs text-[#849087]">Selesaikan pembayaran QRIS melalui tautan Sumopod. Status akan diperbarui otomatis.</p></div><Button variant="secondary" onClick={() => setSelectedRequest(pendingPaymentRequest)}>Lihat pembayaran</Button></div></div>}
      {paymentRequests.some((request) => request.status !== 'pending') && <div className="mt-5 border-t border-[#e9ebe7] pt-4"><h3 className="text-xs font-bold">Riwayat pembayaran</h3><div className="mt-2 space-y-2">{paymentRequests.filter((request) => request.status !== 'pending').slice(0, 5).map((request) => <div key={request.id} className="flex justify-between gap-3 text-xs"><span>{purchasePeriodLabel(request.billing_period)} · Rp{request.amount.toLocaleString('id-ID')} · {new Date(request.created_at).toLocaleDateString('id-ID')}</span><span className={request.status === 'approved' ? 'font-semibold text-forest' : 'font-semibold text-[#a54c3d]'}>{request.status === 'approved' ? 'Disetujui' : 'Ditolak'}</span></div>)}</div></div>}
      <p className="mt-4 rounded-xl bg-[#fff9eb] p-3 text-xs leading-5 text-[#856d35]">Pembayaran diproses melalui Sumopod. Masa Premium Harian dimulai 24 jam dan Bulanan 30 hari setelah status pembayaran berhasil diterima.</p>
    </Card>
    {selectedRequest && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="qris-dialog-title">
      <Card className="my-auto w-full max-w-lg p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4"><div><h2 id="qris-dialog-title" className="font-display text-lg font-bold">Paket {purchasePeriodLabel(selectedRequest.billing_period)}</h2><p className="mt-1 text-sm text-[#849087]">Total: <strong className="text-ink">Rp{selectedRequest.amount.toLocaleString('id-ID')}</strong> untuk {selectedRequest.billing_period === 'daily' ? '24 jam' : '30 hari'}</p></div><button aria-label="Tutup QRIS" onClick={() => setSelectedRequest(null)} className="rounded-lg p-2 text-[#849087] hover:bg-[#f1f2ee]"><X size={18} /></button></div>
        {selectedRequest.provider_payment_url
          ? <a href={selectedRequest.provider_payment_url} target="_blank" rel="noopener noreferrer" className="button-primary mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white">Bayar dengan QRIS <ArrowUpRight size={15} /></a>
          : <p className="mt-5 rounded-xl bg-[#fff9eb] p-3 text-xs text-[#856d35]">Tautan pembayaran belum tersedia.</p>}
        <p className="mt-3 text-xs leading-5 text-[#62736a]">Pembayaran diproses otomatis oleh Sumopod. Jangan menutup halaman ini sampai pembayaran selesai.</p>
      </Card>
    </div>}
    <Card className="p-5"><div className="flex items-start gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eaf0ed] text-forest"><CircleHelp size={17} /></span><div><h3 className="text-sm font-semibold">Riset Anda tetap milik Anda</h3><p className="mt-1 max-w-2xl text-xs leading-5 text-[#849087]">ResearchLens menyimpan pekerjaan Anda di proyek Supabase yang dikonfigurasi. PDF yang diunggah bersifat pribadi untuk akun Anda. Permintaan AI mengirimkan teks yang Anda pilih ke penyedia AI yang dikonfigurasi.</p></div></div></Card>
  </div>
}

type AdminUser = Profile & { email: string; ai_usage: number; banned: boolean; created_at: string }
type AdminPaymentRequest = PaymentRequest & { email: string; full_name: string; proof_url: string | null }

function AdminPage({ profiles, onError, onNotice }: { profiles: typeof supabase; onError: (message: string) => void; onNotice: (message: string) => void }) {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [payments, setPayments] = useState<AdminPaymentRequest[]>([])
  const [stats, setStats] = useState({ users: 0, projects: 0, papers: 0, aiUsage: 0 })
  const [busy, setBusy] = useState(true)
  const loadUsers = useCallback(async () => {
    if (!profiles) { setBusy(false); return }
    setBusy(true)
    const { data, error: requestError } = await profiles.functions.invoke('researchlens-admin', { body: { action: 'list-users' } })
    if (requestError || data?.error) onError(data?.error ?? requestError.message)
    else { setUsers(data.users as AdminUser[]); setStats(data.stats) }
    setBusy(false)
  }, [profiles, onError])
  useEffect(() => { void loadUsers() }, [loadUsers])

  const loadPayments = useCallback(async () => {
    if (!profiles) return
    const { data, error: requestError } = await profiles.functions.invoke('researchlens-admin', { body: { action: 'list-payment-requests' } })
    if (requestError || data?.error) onError(data?.error ?? requestError.message)
    else setPayments(data.payments as AdminPaymentRequest[])
  }, [profiles, onError])
  useEffect(() => { void loadPayments() }, [loadPayments])

  const reviewPayment = async (request: AdminPaymentRequest, decision: 'approved' | 'rejected') => {
    if (!profiles) return
    const { data, error: requestError } = await profiles.functions.invoke('researchlens-admin', {
      body: { action: 'review-payment-request', requestId: request.id, decision },
    })
    if (requestError || data?.error) onError(data?.error ?? requestError.message)
    else {
      onNotice(decision === 'approved'
        ? `Pembayaran ${purchasePeriodLabel(request.billing_period)} disetujui; Premium aktif ${request.billing_period === 'daily' ? '1 hari' : '30 hari'}.`
        : 'Pembayaran ditolak.')
      await Promise.all([loadPayments(), loadUsers()])
    }
  }

  const changeUser = async (user: AdminUser, action: 'set-plan' | 'set-access', value: string | boolean) => {
    if (!profiles) return
    const body = action === 'set-plan'
      ? { action, userId: user.id, plan: value }
      : { action, userId: user.id, suspended: value }
    const { data, error: requestError } = await profiles.functions.invoke('researchlens-admin', { body })
    if (requestError || data?.error) onError(data?.error ?? requestError.message)
    else { onNotice(action === 'set-plan' ? 'Paket pengguna diperbarui.' : `Akses pengguna ${value ? 'ditangguhkan' : 'dipulihkan'}.`); await loadUsers() }
  }

  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[
      { label: 'Pengguna terdaftar', value: stats.users, icon: Users },
      { label: 'Proyek riset', value: stats.projects, icon: FolderKanban },
      { label: 'Artikel di pustaka', value: stats.papers, icon: Library },
      { label: 'Permintaan AI bulan ini', value: stats.aiUsage, icon: Sparkles },
    ].map(({ label, value, icon: Icon }) => <Card key={label} className="p-4"><div className="flex items-center justify-between text-xs text-[#819087]">{label}<Icon size={16} className="text-forest" /></div><div className="mt-2 font-display text-2xl font-bold">{value}</div></Card>)}</div>
    <Card className="overflow-hidden"><div className="border-b border-[#e9ebe7] p-5"><h2 className="font-display text-sm font-bold">Verifikasi pembayaran QRIS</h2><p className="mt-1 text-xs text-[#8d9991]">Periksa nominal dan transaksi di rekening merchant sebelum menyetujui.</p></div>
      {payments.length ? <div className="divide-y divide-[#ebece8]">{payments.map((payment) => <div key={payment.id} className="flex flex-wrap items-center justify-between gap-4 p-5"><div className="min-w-[220px]"><p className="text-sm font-semibold">{payment.full_name || 'Peneliti'} · {purchasePeriodLabel(payment.billing_period)} · Rp{payment.amount.toLocaleString('id-ID')}</p><p className="mt-1 text-xs text-[#849087]">{payment.email} · {new Date(payment.created_at).toLocaleString('id-ID')}</p><p className="mt-1 text-xs font-semibold">{payment.status === 'pending' ? 'Menunggu verifikasi' : payment.status === 'approved' ? 'Disetujui' : 'Ditolak'}</p></div><div className="flex items-center gap-2">{payment.proof_url ? <a href={payment.proof_url} target="_blank" rel="noreferrer" className="rounded-xl border border-[#e4e6e1] px-3 py-2 text-xs font-semibold text-forest hover:bg-[#fbfaf7]">Lihat bukti</a> : <span className="text-xs text-[#a54c3d]">Belum ada bukti</span>}{payment.status === 'pending' && <><Button disabled={!payment.proof_url} onClick={() => void reviewPayment(payment, 'approved')}>Setujui</Button><Button variant="danger" onClick={() => void reviewPayment(payment, 'rejected')}>Tolak</Button></>}</div></div>)}</div> : <p className="p-5 text-sm text-[#849087]">Belum ada permintaan pembayaran.</p>}
    </Card>
    <Card className="overflow-hidden"><div className="flex items-center justify-between border-b border-[#e9ebe7] p-5"><div><h2 className="font-display text-sm font-bold">Akun pengguna</h2><p className="mt-1 text-xs text-[#8d9991]">Kelola akses paket, serta tangguhkan atau pulihkan akun.</p></div><span className="rounded-full bg-[#f0f1ed] px-2.5 py-1 text-[10px] font-bold text-forest">ADMIN</span></div>
      {busy ? <div className="p-5 text-sm text-[#849087]">Memuat akun…</div> : users.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-[#fbfaf7] text-[10px] uppercase tracking-wider text-[#98a39b]"><tr><th className="px-5 py-3">Pengguna</th><th className="px-5 py-3">Paket</th><th className="px-5 py-3">Peran</th><th className="px-5 py-3">AI bulan ini</th><th className="px-5 py-3">Akses</th></tr></thead>
        <tbody className="divide-y divide-[#ebece8]">{users.map((user) => <tr key={user.id}><td className="px-5 py-3 font-semibold">{user.full_name || 'Peneliti'}<span className="mt-1 block font-normal text-[#9aa49c]">{user.email || `${user.id.slice(0, 8)}…`}</span></td>
          <td className="px-5 py-3"><select aria-label={`Plan for ${user.email}`} value={user.plan} onChange={(e) => void changeUser(user, 'set-plan', e.target.value)} className="rounded-lg border border-[#e4e6e1] bg-white px-2 py-1.5 text-[11px] font-bold uppercase text-forest"><option value="free">Gratis</option><option value="pro">Premium</option><option value="team">Tim lama</option></select></td>
          <td className="px-5 py-3 capitalize">{roleLabel(user.role)}</td><td className="px-5 py-3">{user.ai_usage}</td>
          <td className="px-5 py-3"><button onClick={() => void changeUser(user, 'set-access', !user.banned)} className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${user.banned ? 'bg-[#eaf0ed] text-forest' : 'bg-[#fff4f1] text-[#a54c3d]'}`}>{user.banned ? 'Pulihkan' : 'Tangguhkan'}</button></td></tr>)}</tbody></table></div> : <p className="p-5 text-sm text-[#849087]">Profil akun tidak ditemukan.</p>}
    </Card>
    <div className="rounded-xl border border-[#f0dfb9] bg-[#fff9eb] p-4 text-xs leading-5 text-[#856d35]">Paket Gratis hanya mencakup penelusuran, pustaka, dan sitasi. Paket Harian aktif 1 hari; Bulanan aktif 30 hari setelah bukti pembayaran disetujui.</div>
  </div>
}

export default App
