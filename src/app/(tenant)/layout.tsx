import { redirect } from 'next/navigation'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { hasActiveLease } from '@/lib/tenancy'
import { NavTenant } from '@/components/nav-tenant'

export default async function TenantLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
    return (
      <div className="flex min-h-dvh">
        <NavTenant unreadCount={1} unitLabel="Unit 1A" fullName="Sarah Johnson" />
        <main className="flex-1 min-w-0 pb-32 px-4 pt-8 max-w-2xl mx-auto w-full">
          {children}
        </main>
      </div>
    )
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role, units(label)')
    .eq('id', user.id)
    .single()

  // Signed in but not a tenant (e.g. the landlord account): end the session first, otherwise
  // the middleware sends a logged-in user from /login straight back to / and it loops
  if (!profile || profile.role !== 'tenant') redirect('/auth/signout?reason=not_tenant')

  // A former tenant (lease ended while they were signed in) is signed out.
  if (!(await hasActiveLease(await createAdminClient(), user.id))) redirect('/auth/signout?reason=tenancy_ended')

  const [{ count: unreadCount }, { count: unreadDirect }, { count: broadcasts }, { count: broadcastReads }] = await Promise.all([
    supabase.from('notifications').select('id', { count: 'exact', head: true })
      .eq('user_id', user.id).is('read_at', null),
    supabase.from('messages').select('id', { count: 'exact', head: true })
      .eq('recipient_id', user.id).is('read_at', null),
    // RLS limits this to broadcasts sent since the current lease began.
    supabase.from('messages').select('id', { count: 'exact', head: true }).is('recipient_id', null),
    supabase.from('message_reads').select('message_id', { count: 'exact', head: true }).eq('user_id', user.id),
  ])
  const unreadMessages = (unreadDirect ?? 0) + Math.max((broadcasts ?? 0) - (broadcastReads ?? 0), 0)

  const unitLabel = (profile.units as { label: string } | null)?.label ?? 'No unit'

  return (
    <div className="flex min-h-dvh">
      <NavTenant
        unreadCount={unreadCount ?? 0}
        unreadMessages={unreadMessages}
        unitLabel={unitLabel}
        fullName={profile.full_name}
      />
      <main className="flex-1 min-w-0 pb-32 px-4 pt-8 max-w-2xl mx-auto w-full">
        {children}
      </main>
    </div>
  )
}
