import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Logo } from '@/components/layout/Logo'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { authErrorMessage } from '@/lib/auth-errors'
import { supabase } from '@/lib/supabase/client'
import { fetchProfile } from '@/features/profile/api'

interface LocationState {
  from?: string
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state ?? {}) as LocationState

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contraseña.')
      return
    }

    setLoading(true)
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (signInError) {
      setError(authErrorMessage(signInError))
      setLoading(false)
      return
    }

    try {
      const profile = await fetchProfile(data.user.id)
      const fallback =
        profile.role === 'teacher'
          ? '/docente'
          : profile.course_id
            ? '/app'
            : '/onboarding'
      const target = state.from && state.from !== '/login' ? state.from : fallback
      navigate(target, { replace: true })
    } catch (profileError) {
      setError(
        `Entraste, pero no pudimos cargar tu perfil. ${authErrorMessage(profileError)}`,
      )
      setLoading(false)
    }
  }

  return (
    <AppShell>
      <div className="pt-2">
        <Logo />
      </div>

      <header className="pt-4">
        <h1 className="text-3xl font-extrabold text-ink">¡Hola de nuevo!</h1>
        <p className="mt-1 text-base font-semibold text-muted">
          Entra para seguir entrenando tu lectura.
        </p>
      </header>

      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        {error ? <Alert variant="error">{error}</Alert> : null}

        <Field label="Correo" htmlFor="email">
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="tu@correo.cl"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(error) || undefined}
            required
          />
        </Field>

        <Field label="Contraseña" htmlFor="password">
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Tu contraseña"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="pr-20"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute inset-y-0 right-1 my-auto h-9 rounded-lg px-3 text-xs font-extrabold text-teal hover:bg-mist"
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {showPassword ? 'Ocultar' : 'Ver'}
            </button>
          </div>
        </Field>

        <Button type="submit" size="lg" loading={loading}>
          Entrar
        </Button>
      </form>

      <p className="text-center text-sm font-semibold text-muted">
        ¿No tienes cuenta?{' '}
        <Link
          to="/registro"
          className="font-extrabold text-teal underline-offset-2 hover:underline"
        >
          Regístrate
        </Link>
      </p>
    </AppShell>
  )
}
