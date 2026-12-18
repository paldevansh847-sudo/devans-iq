import { Outlet } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext'

export function AuthShell() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}
