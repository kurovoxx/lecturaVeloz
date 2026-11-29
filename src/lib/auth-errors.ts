const messages: Record<string, string> = {
  'Invalid login credentials': 'Correo o contraseña incorrectos.',
  'Email not confirmed': 'Debes confirmar tu correo antes de entrar. Revisa tu bandeja.',
  'User already registered': 'Ese correo ya tiene una cuenta. Inicia sesión.',
  'Password should be at least 6 characters':
    'La contraseña debe tener al menos 6 caracteres.',
  'Signup requires a valid password': 'Ingresa una contraseña válida.',
  'Unable to validate email address: invalid format':
    'El correo no tiene un formato válido.',
  'Email rate limit exceeded':
    'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  'For security purposes, you can only request this after 60 seconds.':
    'Por seguridad, espera 60 segundos antes de reintentar.',
}

export function authErrorMessage(error: unknown): string {
  if (!error) return 'Ocurrió un error inesperado.'
  if (error instanceof Error) {
    return messages[error.message] ?? error.message
  }
  if (typeof error === 'string') {
    return messages[error] ?? error
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string' && message.length > 0) {
      return messages[message] ?? message
    }
  }
  return 'Ocurrió un error inesperado. Inténtalo de nuevo.'
}
