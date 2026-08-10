import { Outlet } from 'react-router-dom'
import { BottomNav } from './BottomNav'
import { Sidebar } from './Sidebar'

export function AppLayout() {
  return (
    <div className="flex h-full">
      <Sidebar />
      <main className="flex-1 min-w-0 relative overflow-hidden">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
