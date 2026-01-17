import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout/Layout'
import Dashboard from './pages/Dashboard'
import Watchlists from './pages/Watchlists'
import News from './pages/News'
import Backtest from './pages/Backtest'
import Social from './pages/Social'

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/watchlists" element={<Watchlists />} />
        <Route path="/news" element={<News />} />
        <Route path="/backtest" element={<Backtest />} />
        <Route path="/social" element={<Social />} />
        <Route path="/notifications" element={<div style={{ padding: '24px' }}><h2>Notifications</h2><p style={{ color: 'var(--text-secondary)' }}>Coming soon...</p></div>} />
      </Routes>
    </Layout>
  )
}

export default App
