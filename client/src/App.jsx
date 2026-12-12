import { Link, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import CampsPage from './pages/CampsPage'
import CampDetailPage from './pages/CampDetailPage'

function NotFound() {
  return (
    <div className="empty">
      <strong>Page not found</strong>
      <p>
        <Link to="/">Go to camps</Link>
      </p>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<CampsPage />} />
          <Route path="camps/:id" element={<CampDetailPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  )
}
