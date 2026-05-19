import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider } from './ThemeContext'
import Layout from './Layout'
import Login from './Login'
import Stock from './Stock'

import DeletedItems from './DeletedItems'

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('token')
  if (!token) return <Navigate to="/login" replace />
  return <Layout>{children}</Layout>
}

function App() {
  return (
    <ThemeProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/stock" element={<ProtectedRoute><Stock /></ProtectedRoute>} />
          <Route path="/deleted-items" element={<ProtectedRoute><DeletedItems /></ProtectedRoute>} />
          <Route path="/" element={<Navigate to="/stock" replace />} />
          <Route path="*" element={<Navigate to="/stock" replace />} />
        </Routes>
      </Router>
    </ThemeProvider>
  )
}

export default App
