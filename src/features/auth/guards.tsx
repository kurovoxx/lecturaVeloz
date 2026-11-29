import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { LoadingScreen } from '@/components/layout/LoadingScreen'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { useAuth } from './useAuth'
import type { UserRole } from '@/types/database'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return <LoadingScreen message="Preparando tu cuenta…" />
  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <>{children}</>
}

export function RequireRole({ role, children }: { role: UserRole; children: ReactNode }) {
  const { profile, isLoading, profileError, refreshProfile } = useAuth()

  if (isLoading) return <LoadingScreen message="Cargando tu perfil…" />

  if (profileError) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 bg-mist px-5">
        <Alert variant="error">No pudimos cargar tu perfil. {profileError.message}</Alert>
        <Button onClick={() => void refreshProfile()}>Reintentar</Button>
      </div>
    )
  }

  if (!profile) return <LoadingScreen message="Cargando tu perfil…" />

  if (profile.role !== role) {
    return <Navigate to={profile.role === 'teacher' ? '/docente' : '/app'} replace />
  }

  return <>{children}</>
}

export function RequireStudentCourse({ children }: { children: ReactNode }) {
  const { profile, isLoading } = useAuth()

  if (isLoading) return <LoadingScreen message="Cargando tu curso…" />
  if (profile?.role === 'student' && !profile.course_id) {
    return <Navigate to="/onboarding" replace />
  }
  return <>{children}</>
}

export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { session, profile, isLoading } = useAuth()

  if (isLoading) return <LoadingScreen message="Revisando tu sesión…" />
  if (session) {
    if (!profile) return <LoadingScreen message="Cargando tu perfil…" />
    if (profile.role === 'teacher') return <Navigate to="/docente" replace />
    return <Navigate to={profile.course_id ? '/app' : '/onboarding'} replace />
  }
  return <>{children}</>
}
