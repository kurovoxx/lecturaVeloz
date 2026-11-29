import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { env } from '@/lib/env'
import { supabase } from '@/lib/supabase/client'
import { authErrorMessage } from '@/lib/auth-errors'

interface LocationState {
  email?: string
}

export function CheckEmailPage() {
  const location = useLocation()
  const email = (location.state as LocationState | null)?.email

  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function resend() {
    if (!email) return
    setStatus('sending')
    setError(null)
    const { error: resendError } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${env.appUrl}/onboarding` },
    })
    if (resendError) {
      setError(authErrorMessage(resendError))
      setStatus('error')
      return
    }
    setStatus('sent')
  }

  return (
    <AppShell>
      <div className="flex min-h-[60dvh] flex-col justify-center gap-4">
        <span className="text-5xl" aria-hidden="true">
          📬
        </span>
        <h1 className="text-3xl font-extrabold text-ink">Revisa tu correo</h1>
        <p className="text-base font-semibold text-muted">
          Te enviamos un enlace de confirmación
          {email ? (
            <>
              {' '}
              a <strong className="text-ink">{email}</strong>
            </>
          ) : null}
          . Ábrelo para activar tu cuenta y continuar.
        </p>

        <Card className="space-y-2">
          <p className="text-sm font-bold text-ink">¿No lo ves?</p>
          <p className="text-sm font-semibold text-muted">
            Revisa tu carpeta de spam o promociones. El enlace puede tardar un par de
            minutos.
          </p>
        </Card>

        {status === 'sent' ? (
          <Alert variant="success">Correo reenviado. Revisa tu bandeja nuevamente.</Alert>
        ) : null}
        {error ? <Alert variant="error">{error}</Alert> : null}

        {email ? (
          <Button
            variant="ghost"
            onClick={() => void resend()}
            loading={status === 'sending'}
          >
            Reenviar correo
          </Button>
        ) : null}

        <Link
          to="/login"
          className="text-center text-sm font-extrabold text-teal hover:underline"
        >
          Volver a iniciar sesión
        </Link>
      </div>
    </AppShell>
  )
}
