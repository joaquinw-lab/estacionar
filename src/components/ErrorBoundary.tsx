import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'

interface State { hasError: boolean; message: string }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // En producción conviene enviarlo a un servicio de monitoreo.
    console.error('Error no controlado:', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="h-full grid place-items-center bg-canvas p-6">
        <div className="card p-6 max-w-sm text-center space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-danger/10 text-danger grid place-items-center mx-auto">
            <AlertTriangle size={22} />
          </div>
          <h1 className="text-lg font-semibold text-ink">Algo se rompió</h1>
          <p className="text-sm text-muted leading-relaxed">
            Recargá la página. Si vuelve a pasar, avisanos con el detalle de lo que estabas haciendo.
          </p>
          <button className="btn-primary w-full" onClick={() => window.location.reload()}>
            Recargar
          </button>
        </div>
      </div>
    )
  }
}
