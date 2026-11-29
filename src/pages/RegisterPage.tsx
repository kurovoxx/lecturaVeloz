import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Logo } from '@/components/layout/Logo'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { cn } from '@/lib/utils'
import { authErrorMessage } from '@/lib/auth-errors'
import { env } from '@/lib/env'
import { supabase } from '@/lib/supabase/client'
import { fetchProfile } from '@/features/profile/api'
import type { UserRole } from '@/types/database'

const roles: Array<{
  value: Extract<UserRole, 'student' | 'teacher'>
  label: string
  icon: string
}> = [
  { value: 'student', label: 'Estudiante', icon: '🧑‍🎓' },
  { value: 'teacher', label: 'Docente', icon: '🧑‍🏫' },
]

export function RegisterPage() {
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'student' | 'teacher'>('student')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (fullName.trim().length < 2) {
      setError('Escribe tu nombre completo.')
      return
    }
    if (!email.trim()) {
      setError('Ingresa tu correo.')
      return
    }
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }

    setLoading(true)
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          role,
        },
        emailRedirectTo: `${env.appUrl}/onboarding`,
      },
    })

    if (signUpError) {
      setError(authErrorMessage(signUpError))
      setLoading(false)
      return
    }

    if (!data.session) {
      navigate('/verifica-correo', { replace: true, state: { email: email.trim() } })
      return
    }

    try {
      const profile = await fetchProfile(data.user!.id)
      navigate(profile.role === 'teacher' ? '/docente' : '/onboarding', { replace: true })
    } catch (profileError) {
      setError(
        `Creamos tu cuenta, pero no pudimos cargar tu perfil. ${authErrorMessage(profileError)}`,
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
        <h1 className="text-3xl font-extrabold text-ink">Crea tu cuenta</h1>
        <p className="mt-1 text-base font-semibold text-muted">
          En menos de un minuto empiezas a leer mejor.
        </p>
      </header>

      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        {error ? <Alert variant="error">{error}</Alert> : null}

        <Field label="Soy…" htmlFor="role-student">
          <div
            className="grid grid-cols-2 gap-2"
            role="group"
            aria-label="Tipo de cuenta"
          >
            {roles.map((option) => (
              <button
                key={option.value}
                id={`role-${option.value}`}
                type="button"
                onClick={() => setRole(option.value)}
                aria-pressed={role === option.value}
                className={cn(
                  'flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 px-2 py-2 text-sm font-extrabold transition-colors',
                  role === option.value
                    ? 'border-teal bg-teal text-white'
                    : 'border-line bg-white text-ink hover:border-teal/50',
                )}
              >
                <span className="text-xl" aria-hidden="true">
                  {option.icon}
                </span>
                {option.label}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Nombre completo" htmlFor="full-name">
          <Input
            id="full-name"
            name="name"
            autoComplete="name"
            placeholder="Sofía González"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            maxLength={80}
            required
          />
        </Field>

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
            required
          />
        </Field>

        <Field
          label="Contraseña"
          htmlFor="password"
          hint="Mínimo 8 caracteres. Usa algo fácil de recordar."
        >
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Crea una contraseña"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="pr-20"
              minLength={8}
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
          Crear cuenta
        </Button>
      </form>

      <p className="text-center text-sm font-semibold text-muted">
        ¿Ya tienes cuenta?{' '}
        <Link
          to="/login"
          className="font-extrabold text-teal underline-offset-2 hover:underline"
        >
          Inicia sesión
        </Link>
      </p>
    </AppShell>
  )
}
