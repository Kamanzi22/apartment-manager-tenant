'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

/**
 * First sign-in with Google: the tenant chooses a password so they can also sign in with their
 * email or phone number. Marks the login with password_set so they are not asked again.
 */
export async function setFirstPassword(formData: FormData): Promise<{ error?: string }> {
  const password = String(formData.get('password') ?? '')
  const confirm = String(formData.get('confirm') ?? '')
  if (password.length < 8) return { error: 'Use at least 8 characters.' }
  if (password !== confirm) return { error: 'The two passwords do not match.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.auth.updateUser({ password, data: { password_set: true } })
  if (error) return { error: error.message }
  redirect('/')
}
