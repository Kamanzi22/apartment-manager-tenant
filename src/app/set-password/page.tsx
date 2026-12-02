import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { SetPasswordForm } from './set-password-form'

export default async function SetPasswordPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-10">
      <div className="glass w-full max-w-sm p-6 space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Create your password</h1>
          <p className="text-sm text-slate-500 mt-1">
            You signed in with Google as <span className="font-medium">{user.email}</span>. Choose a password so you
            can also sign in with your email or phone number.
          </p>
        </div>
        <SetPasswordForm />
      </div>
    </div>
  )
}
