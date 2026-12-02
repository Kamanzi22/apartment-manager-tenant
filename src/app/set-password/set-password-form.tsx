'use client'

import { useState } from 'react'
import { setFirstPassword } from './actions'

export function SetPasswordForm() {
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const result = await setFirstPassword(new FormData(e.currentTarget))
    // On success the action redirects, so only errors come back here.
    if (result?.error) setError(result.error)
    setLoading(false)
  }

  const inputCls = 'w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2.5 text-base'
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="space-y-1">
        <label htmlFor="password" className="text-sm font-medium">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className={inputCls} />
      </div>
      <div className="space-y-1">
        <label htmlFor="confirm" className="text-sm font-medium">Repeat password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className={inputCls} />
      </div>
      {error && <p role="alert" className="text-sm text-[var(--danger-text)]">{error}</p>}
      <button type="submit" disabled={loading} className="w-full min-h-11 rounded-xl bg-[var(--ink)] text-white font-medium disabled:opacity-60">
        {loading ? 'Saving…' : 'Save password and continue'}
      </button>
    </form>
  )
}
