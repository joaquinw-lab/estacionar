import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '@/context/AuthContext'
import { FullScreenLoader } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ShieldAlert } from 'lucide-react'

export function ProtectedRoute({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) {
  const { session, loading, isAdmin, profileLoading } = useAuth()
  const location = useLocation()

  if (loading) return <FullScreenLoader label="Verificando tu sesión…" />

  if (!session) {
    return <Navigate to="/entrar" state={{ from: location.pathname }} replace />
  }

  if (adminOnly) {
    if (profileLoading) return <FullScreenLoader label="Verificando permisos…" />
    if (!isAdmin) {
      return (
        <div className="h-full grid place-items-center">
          <EmptyState
            icon={ShieldAlert}
            title="No tenés acceso a esta sección"
            description="El panel es solo para el equipo de moderación."
            tone="error"
          />
        </div>
      )
    }
  }

  return <>{children}</>
}
