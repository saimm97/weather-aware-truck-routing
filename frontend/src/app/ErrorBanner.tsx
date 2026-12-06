import { AlertCircle } from 'lucide-react'

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="absolute top-3 left-1/2 flex w-[min(520px,calc(100%-1.5rem))] -translate-x-1/2 items-start gap-2 rounded-xl border border-destructive/40 bg-card p-3 text-sm text-destructive shadow-lg"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" /> {message}
    </div>
  )
}
