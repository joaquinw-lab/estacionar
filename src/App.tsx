import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthContext'
import { LocationProvider } from '@/context/LocationContext'
import { ToastProvider } from '@/context/ToastContext'
import { AppLayout } from '@/components/layout/AppLayout'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { ErrorBoundary } from '@/components/ErrorBoundary'

import { MapPage } from '@/pages/MapPage'
import { RewardsPage } from '@/pages/RewardsPage'
import { ActivityPage } from '@/pages/ActivityPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { EmailVerifiedPage } from '@/pages/auth/EmailVerifiedPage'

import { AdminLayout } from '@/pages/admin/AdminLayout'
import { AdminDashboard } from '@/pages/admin/AdminDashboard'
import { AdminUsers } from '@/pages/admin/AdminUsers'
import { AdminModeration } from '@/pages/admin/AdminModeration'
import { AdminBusinesses } from '@/pages/admin/AdminBusinesses'
import { AdminAudit } from '@/pages/admin/AdminAudit'

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <LocationProvider>
              <Routes>
                {/* Auth (público) */}
                <Route path="/entrar" element={<LoginPage />} />
                <Route path="/crear-cuenta" element={<RegisterPage />} />
                <Route path="/recuperar" element={<ForgotPasswordPage />} />
                <Route path="/nueva-contrasena" element={<ResetPasswordPage />} />
                <Route path="/correo-verificado" element={<EmailVerifiedPage />} />

                {/* App */}
                <Route element={<AppLayout />}>
                  <Route index element={<MapPage />} />
                  <Route
                    path="/recompensas"
                    element={<ProtectedRoute><RewardsPage /></ProtectedRoute>}
                  />
                  <Route
                    path="/actividad"
                    element={<ProtectedRoute><ActivityPage /></ProtectedRoute>}
                  />
                  <Route
                    path="/perfil"
                    element={<ProtectedRoute><ProfilePage /></ProtectedRoute>}
                  />
                </Route>

                {/* Panel */}
                <Route
                  path="/admin"
                  element={<ProtectedRoute adminOnly><AdminLayout /></ProtectedRoute>}
                >
                  <Route index element={<AdminDashboard />} />
                  <Route path="usuarios" element={<AdminUsers />} />
                  <Route path="moderacion" element={<AdminModeration />} />
                  <Route path="estacionamientos" element={<AdminBusinesses />} />
                  <Route path="auditoria" element={<AdminAudit />} />
                </Route>

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </LocationProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
