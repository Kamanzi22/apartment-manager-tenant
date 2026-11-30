'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { signInWithIdentifier, registerTenant, sendPasswordResetEmail } from '@/app/actions/auth'
import { GoogleButton } from '@/components/google-button'
import { InstallAppButton } from '@/components/install-app-button'
import { Building2, ArrowLeft, Eye, EyeOff, Mail } from 'lucide-react'

type Mode = 'signin' | 'register' | 'forgot'

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('signin')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const [forgotEmail, setForgotEmail] = useState('')
  const [resetSent, setResetSent] = useState(false)

  // Safety net: if user lands here with a ?code= (old reset link flow), exchange it
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') return
    const code = new URLSearchParams(window.location.search).get('code')
    const params = new URLSearchParams(window.location.search)
    const linkError = params.get('error')
    // eslint-disable-next-line react-hooks/set-state-in-effect -- window.location is only readable after hydration; this shows the error from the sign-in link once
    if (linkError === 'not_tenant') { setError('This account is not a tenant account. Use the manager app to sign in.'); return }
    if (linkError === 'google_failed') { setError('Google sign-in did not finish. Please try again.'); return }
    if (linkError) { setError('This reset link is invalid or has expired. Please request a new one.'); return }
    if (!code) return
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) { window.location.replace('/reset-password'); return }
      supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
        if (!error) window.location.replace('/reset-password')
      })
    })
  }, [])

  function switchMode(next: Mode) {
    setMode(next)
    setError('')
    setIdentifier('')
    setPassword('')
    setFullName('')
    setPhone('')
    setForgotEmail('')
    setResetSent(false)
  }

  async function handleSignIn(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
      window.location.replace('/')
      return
    }

    try {
      // The phone -> email lookup and the sign-in both happen on the server.
      const result = await signInWithIdentifier(identifier, password)
      if (result.error) {
        setError(result.error)
        setLoading(false)
      } else {
        window.location.replace('/')
      }
    } catch {
      setError('Could not reach the server. Check your connection and try again.')
      setLoading(false)
    }
  }

  async function handleRegister(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
      window.location.replace('/')
      return
    }

    const fd = new FormData()
    fd.set('email', identifier)
    fd.set('password', password)
    fd.set('full_name', fullName)
    fd.set('phone', phone)

    let result: Awaited<ReturnType<typeof registerTenant>>
    try {
      result = await registerTenant(fd)
    } catch {
      setError('Could not reach the server. Check your connection and try again.')
      setLoading(false)
      return
    }
    if (result.error) {
      setError(result.error)
      setLoading(false)
      return
    }

    const supabase = createClient()
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: result.email!,
      password,
    })
    if (signInError) {
      setError('Account created — please sign in.')
      switchMode('signin')
      setLoading(false)
    } else {
      window.location.replace('/')
    }
  }

  async function handleSendReset(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
      setResetSent(true)
      setLoading(false)
      return
    }

    try {
      const result = await sendPasswordResetEmail(forgotEmail)
      if (result.error) setError(result.error)
      else setResetSent(true)
    } catch {
      setError('Could not reach the server. Check your connection and try again.')
    }
    setLoading(false)
  }

  const inputCls = 'glass-input text-sm'
  const labelCls = 'block text-sm font-semibold text-[var(--ink)]'
  const btnPrimary = 'btn-primary w-full'
  const btnBack = "flex items-center gap-1 min-h-11 text-sm font-medium text-slate-600 hover:text-slate-900 -mt-1"

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="bg-[var(--ink)] rounded-2xl p-3 mb-3 shadow-lg">
            <Building2 className="h-7 w-7 text-[var(--metal)]" />
          </div>
          <h1 className="on-photo text-3xl font-semibold tracking-tight">Tenant Portal</h1>
          <p className="on-photo text-sm mt-1 opacity-95">
            {mode === 'signin' ? 'Sign in to your account'
              : mode === 'register' ? 'Create your account'
              : 'Reset your password'}
          </p>
        </div>

        {(mode === 'signin' || mode === 'register') && (
          <div className="glass rounded-full! flex p-1 mb-4">
            {(['signin', 'register'] as const).map(m => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`flex-1 min-h-11 rounded-full text-sm font-semibold transition-colors ${
                  mode === m
                    ? "bg-white/85 text-slate-900 shadow-sm"
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {m === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>
        )}

        <div className="glass p-6 space-y-4">
          {error && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {/* SIGN IN */}
          {mode === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Email or Phone</label>
                <input type="text" required value={identifier} onChange={e => setIdentifier(e.target.value)} className={inputCls} placeholder="you@example.com or +1 555 000 0000" autoComplete="username" />
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Password</label>
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} required value={password} onChange={e => setPassword(e.target.value)} className={inputCls + ' pr-10'} autoComplete="current-password" />
                  <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-0.5 top-1/2 -translate-y-1/2 h-11 w-11 inline-flex items-center justify-center rounded-full text-slate-500 hover:text-slate-700">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <button type="submit" disabled={loading} className={btnPrimary}>
                {loading ? 'Signing in…' : 'Sign In'}
              </button>
              <button type="button" onClick={() => switchMode('forgot')} className="w-full min-h-11 text-sm font-medium text-slate-600 hover:text-slate-900 text-center transition-colors">
                Forgot your password?
              </button>
            </form>
          )}

          {(mode === 'signin' || mode === 'register') && (
            <>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-white/80" />or<span className="h-px flex-1 bg-white/80" />
              </div>
              <GoogleButton next="/auth/google" onError={setError} />
            </>
          )}

          {/* REGISTER */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Full name *</label>
                <input type="text" required value={fullName} onChange={e => setFullName(e.target.value)} className={inputCls} placeholder="Jane Doe" autoComplete="name" />
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Email *</label>
                <input type="email" required value={identifier} onChange={e => setIdentifier(e.target.value)} className={inputCls} placeholder="you@example.com" autoComplete="email" />
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Password * <span className="text-slate-400 font-normal">(min 8 chars)</span></label>
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} required minLength={8} value={password} onChange={e => setPassword(e.target.value)} className={inputCls + ' pr-10'} autoComplete="new-password" />
                  <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-0.5 top-1/2 -translate-y-1/2 h-11 w-11 inline-flex items-center justify-center rounded-full text-slate-500 hover:text-slate-700">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Phone <span className="text-slate-400 font-normal">(optional)</span></label>
                <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className={inputCls} placeholder="+1 555 000 0000" autoComplete="tel" />
              </div>
              <button type="submit" disabled={loading} className={btnPrimary}>
                {loading ? 'Creating account…' : 'Create Account'}
              </button>
              <p className="text-xs text-center text-slate-400">Your manager will link your account to your unit.</p>
            </form>
          )}

          {/* FORGOT PASSWORD */}
          {mode === 'forgot' && (
            <div className="space-y-4">
              <button type="button" onClick={() => switchMode('signin')} className={btnBack}>
                <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
              </button>

              {!resetSent ? (
                <form onSubmit={handleSendReset} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className={labelCls}>Your email address</label>
                    <input type="email" required value={forgotEmail} onChange={e => setForgotEmail(e.target.value)} className={inputCls} placeholder="you@example.com" autoComplete="email" />
                    <p className="text-xs text-slate-400">We&apos;ll email you a link to reset your password.</p>
                  </div>
                  <button type="submit" disabled={loading} className={btnPrimary}>
                    {loading ? 'Sending…' : 'Send Reset Link'}
                  </button>
                </form>
              ) : (
                <div className="flex flex-col items-center gap-3 py-4 text-center">
                  <div className="bg-slate-100 rounded-full p-3">
                    <Mail className="h-6 w-6 text-slate-600" />
                  </div>
                  <p className="text-sm font-medium text-slate-900">Check your email</p>
                  <p className="text-sm text-slate-500">
                    If an account exists for <strong>{forgotEmail}</strong>, a reset link has been sent. Click it to set a new password.
                  </p>
                  <button
                    type="button"
                    onClick={() => { setResetSent(false); setError('') }}
                    className="text-sm text-slate-500 hover:text-slate-700"
                  >
                    Use a different email
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <InstallAppButton />
      </div>
    </div>
  )
}
