import type { CloudBackend, CloudHead, SaveSummary } from './cloudSync'

// The Supabase side of the cloud save (Docs/cloud-save.md): table `saves`,
// one row per user, guarded by row-level security.
export async function supabaseBackend(url: string, anonKey: string): Promise<CloudBackend> {
  const { createClient } = await import('@supabase/supabase-js')
  const client = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'herotown.auth' } })
  const userId = async () => {
    const { data } = await client.auth.getSession()
    const id = data.session?.user.id
    if (!id) throw new Error('signedOut')
    return id
  }
  const toHead = (row: { updated_at: string; device_id: string; summary: SaveSummary }): CloudHead => ({ updatedAt: row.updated_at, deviceId: row.device_id, summary: row.summary })
  return {
    async session() {
      const { data } = await client.auth.getSession()
      const email = data.session?.user.email
      return data.session ? { email: email ?? '' } : null
    },
    onAuth(listener) {
      const { data } = client.auth.onAuthStateChange((_event, session) => listener(session ? { email: session.user.email ?? '' } : null))
      return () => data.subscription.unsubscribe()
    },
    async signIn(email, redirectTo) {
      const { error } = await client.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })
      if (error) throw new Error(error.message)
    },
    // The code in the same email signs in where the link would open elsewhere
    // (an installed app on iOS keeps its own storage).
    async verify(email, code) {
      const { error } = await client.auth.verifyOtp({ email, token: code, type: 'email' })
      if (error) throw new Error(error.message)
    },
    // Leaves for Google and comes back signed in.
    async google(redirectTo) {
      const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
      if (error) throw new Error(error.message)
    },
    async remove() {
      const id = await userId()
      const { error } = await client.from('saves').delete().eq('user_id', id)
      if (error) throw new Error(error.message)
    },
    async signOut() {
      await client.auth.signOut()
    },
    async head() {
      const id = await userId()
      const { data, error } = await client.from('saves').select('updated_at, device_id, summary').eq('user_id', id).maybeSingle()
      if (error) throw new Error(error.message)
      return data ? toHead(data) : null
    },
    async pull() {
      const id = await userId()
      const { data, error } = await client.from('saves').select('data, updated_at, device_id, summary').eq('user_id', id).maybeSingle()
      if (error) throw new Error(error.message)
      return data ? { text: data.data as string, head: toHead(data) } : null
    },
    async push(text, summary, deviceId) {
      const id = await userId()
      const updatedAt = new Date().toISOString()
      const { data, error } = await client.from('saves').upsert({ user_id: id, data: text, summary, device_id: deviceId, updated_at: updatedAt }).select('updated_at').single()
      if (error) throw new Error(error.message)
      return (data?.updated_at as string | undefined) ?? updatedAt
    },
  }
}
