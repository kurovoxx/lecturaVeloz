import { Spinner } from '@/components/ui/Spinner'

export function LoadingScreen({ message = 'Cargando…' }: { message?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-mist px-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <Spinner className="size-10 text-teal" />
        <p className="text-sm font-bold text-muted">{message}</p>
      </div>
    </div>
  )
}
