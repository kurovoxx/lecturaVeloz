import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase/client'
import { fetchProfile } from '@/features/profile/api'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [sessionLoading, setSessionLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return
        setSession(data.session)
        setSessionLoading(false)
      })
      .catch(() => {
        if (mounted) setSessionLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setSessionLoading(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user.id

  const profileQuery = useQuery({
    queryKey: ['profile', userId],
    queryFn: () => fetchProfile(userId as string),
    enabled: Boolean(userId),
    retry: 2,
  })

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile: profileQuery.data ?? null,
      isLoading: sessionLoading || (Boolean(userId) && profileQuery.isLoading),
      profileError: (profileQuery.error as Error | null) ?? null,
      refreshProfile: async () => {
        if (!userId) return
        await queryClient.invalidateQueries({ queryKey: ['profile', userId] })
        await profileQuery.refetch()
      },
      signOut: async () => {
        await supabase.auth.signOut()
        queryClient.removeQueries({ queryKey: ['profile'] })
      },
    }),
    [session, sessionLoading, profileQuery, queryClient, userId],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
