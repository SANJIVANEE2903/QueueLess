import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { UserRole } from '../types/api'

export function ProtectedRoute({
  children,
  roles,
}: {
  children: JSX.Element
  roles?: UserRole[]
}) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-cream-50 flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-forest-500 border-t-transparent animate-spin" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (roles && !roles.includes(user.role) && user.role !== 'admin') {
    return <Navigate to="/" replace />
  }

  return children
}
