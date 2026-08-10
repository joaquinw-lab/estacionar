import { Link } from 'react-router-dom'
import { MapPinOff } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'

export function NotFoundPage() {
  return (
    <div className="h-full grid place-items-center bg-canvas">
      <EmptyState
        icon={MapPinOff}
        title="Esta página no existe"
        description="Puede que el enlace esté mal escrito o que la sección haya cambiado."
        action={<Link to="/" className="btn-primary">Volver al mapa</Link>}
      />
    </div>
  )
}
