import { createContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { ProfileWithCourse } from '@/types/database'

export interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: ProfileWithCourse | null
  isLoading: boolean
  profileError: Error | null
  refreshProfile: () => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
