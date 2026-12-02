'use server'

import { createClient, createAdminClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { emailLayout, sendEmail } from '@/lib/email'
import { publicOriginFromHeaders } from '@/lib/public-origin'
import { hasActiveLease, TENANCY_ENDED_MESSAGE } from '@/lib/tenancy'

export async function signOut() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
    redirect('/login')
  }
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}

// Same message whether or not the account exists, so the login form cannot be
// used to find out who has an account.
const GENERIC_ERROR = 'Invalid credentials. Check your email/phone and password.'
const NETWORK_ERROR = 'Could not reach the server. Check your connection and try again.'

async function tenantEmailForPhone(phone: string): Promise<string | null> {
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 6) return null
  const admin = await createAdminClient()
  const { data: profiles } = await admin
    .from('profiles')
    .select('id, phone')
    .eq('role', 'tenant')
    .not('phone', 'is', null)
  const matches = (profiles ?? []).filter(p => p.phone && p.phone.replace(/\D/g, '') === digits)
  if (matches.length !== 1) return null
  const { data } = await admin.auth.admin.getUserById(matches[0].id)
  return data.user?.email ?? null
}

/**
 * Signs in with an email or a phone number. The email for a phone number is
 * looked up and used here on the server; it is never sent to the browser.
 */
export async function signInWithIdentifier(identifier: string, password: string): Promise<{ error?: string }> {
  const id = (identifier ?? '').trim()
  if (!id || !password) return { error: GENERIC_ERROR }
  try {
    const email = id.includes('@') ? id : await tenantEmailForPhone(id)
    if (!email) return { error: GENERIC_ERROR }
    const supabase = await createClient()
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { error: error.status && error.status >= 500 ? NETWORK_ERROR : GENERIC_ERROR }

    // Only current tenants may sign in. (A landlord account is turned away by the tenant layout.)
    const admin = await createAdminClient()
    const { data: profile } = await admin.from('profiles').select('role').eq('id', data.user.id).maybeSingle()
    if (profile?.role === 'tenant' && !(await hasActiveLease(admin, data.user.id))) {
      await supabase.auth.signOut()
      return { error: TENANCY_ENDED_MESSAGE }
    }
    // They signed in with a password, so they have one: don't send them to "create a password".
    if (data.user.user_metadata?.password_set !== true) {
      await supabase.auth.updateUser({ data: { password_set: true } })
    }
    return {}
  } catch {
    return { error: NETWORK_ERROR }
  }
}

// No self sign-up: tenant accounts are created only by the landlord (Add Tenant), so there is no
// registerTenant action. A server action stays callable from outside the app even without a
// button, so it was removed, not just hidden.

export async function sendPasswordResetEmail(email: string): Promise<{ error?: string }> {
  if (!process.env.BREVO_API_KEY || !process.env.EMAIL_FROM) {
    return { error: 'Email service not configured. Contact your property manager to reset your password.' }
  }

  const admin = await createAdminClient()
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email: email.trim(),
  })

  // Generic success to avoid revealing whether the email is registered
  if (error || !data?.properties?.hashed_token) return {}

  // Link straight to our own /auth/confirm, which verifies the token server-side and sets the
  // session cookies. Supabase's action_link instead returns tokens in the URL hash (implicit
  // flow), which the PKCE browser client rejects — every reset showed "link expired".
  const origin = await publicOriginFromHeaders()
  const resetLink = `${origin}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=recovery&next=/reset-password`

  const ok = await sendEmail(email.trim(), 'Reset your Tenant Portal password', emailLayout(
    'Password Reset',
    'Click the button below to set a new password for your Tenant Portal account. This link expires in 24&nbsp;hours. If you did not request this, you can safely ignore this email.',
    { href: resetLink, label: 'Reset Password' },
  ))
  if (!ok) return { error: 'Failed to send email. Please try again.' }
  return {}
}
