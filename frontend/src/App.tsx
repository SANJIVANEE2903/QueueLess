import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import AnalyticsPage from './pages/AnalyticsPage'
import CustomerTrackingPage from './pages/CustomerTrackingPage'
import IntelligencePage from './pages/IntelligencePage'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import OwnerDashboardPage from './pages/OwnerDashboardPage'
import PublicQueueJoinPage from './pages/PublicQueueJoinPage'
import QrManagementPage from './pages/QrManagementPage'
import RegisterPage from './pages/RegisterPage'
import StaffDeskPage from './pages/StaffDeskPage'
import TeamCountersPage from './pages/TeamCountersPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/q/:publicCode" element={<PublicQueueJoinPage />} />
      <Route path="/track/:trackingToken" element={<CustomerTrackingPage />} />

      <Route
        path="/staff"
        element={
          <ProtectedRoute roles={['staff', 'business_owner']}>
            <StaffDeskPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute roles={['business_owner']}>
            <OwnerDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/qr"
        element={
          <ProtectedRoute roles={['business_owner']}>
            <QrManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/intelligence"
        element={
          <ProtectedRoute roles={['business_owner']}>
            <IntelligencePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/analytics"
        element={
          <ProtectedRoute roles={['business_owner']}>
            <AnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/team"
        element={
          <ProtectedRoute roles={['business_owner']}>
            <TeamCountersPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
