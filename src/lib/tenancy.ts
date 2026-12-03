import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

/**
 * Only current tenants may use the tenant app. A former tenant (lease ended, moved out or
 * replaced) keeps their history in the database but cannot sign in until the landlord adds
 * them to a unit again. Pass the admin client so RLS can't hide the lease.
 */
export async function hasActiveLease(admin: SupabaseClient<Database>, userId: string): Promise<boolean> {
  const { count, error } = await admin
    .from('leases')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', userId)
    .eq('status', 'active')
  // On a lookup error, don't lock a tenant out: the layout checks again on every page.
  if (error) return true
  return (count ?? 0) > 0
}

export const TENANCY_ENDED_MESSAGE =
  'Your tenancy has ended, so this account can no longer sign in. If you are moving back in, ask your landlord to add you again.'
