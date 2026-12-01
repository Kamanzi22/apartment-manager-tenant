import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { publicOrigin } from '@/lib/public-origin'

// After Google sign-in. Only existing tenants get in: a Google account the landlord has not added
// as a tenant, or a landlord account (this is the tenant app), is signed out again.
export async function GET(request: NextRequest) {
  const origin = publicOrigin(request)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(`${origin}/login?error=google_failed`)

  const admin = await createAdminClient()
  const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle()

  if (profile?.role === 'landlord') {
    await supabase.auth.signOut()
    return NextResponse.redirect(`${origin}/login?error=not_tenant`)
  }

  // No self sign-up: only the landlord creates tenant accounts (Add Tenant). A Google account with no
  // tenant profile is signed out again. Its login (made by Google sign-in) is kept: when the landlord
  // adds this email, Add Tenant reuses it and Google sign-in works from then on.
  if (!profile) {
    await supabase.auth.signOut()
    return NextResponse.redirect(`${origin}/login?error=no_account`)
  }

  return NextResponse.redirect(`${origin}/`)
}
