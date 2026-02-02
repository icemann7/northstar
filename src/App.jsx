import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout/Layout'
import { PageLoadingSpinner } from './components/common/LoadingSpinner'

// Lazy-loaded page components for code splitting
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Watchlists = lazy(() => import('./pages/Watchlists'))
const News = lazy(() => import('./pages/News'))
const Backtest = lazy(() => import('./pages/Backtest'))
const PaperTrading = lazy(() => import('./pages/PaperTrading'))
const Social = lazy(() => import('./pages/Social'))
const Alerts = lazy(() => import('./pages/Alerts'))
const AssetDetail = lazy(() => import('./pages/AssetDetail'))
const Research = lazy(() => import('./pages/Research'))
const OptionsAnalysis = lazy(() => import('./pages/OptionsAnalysis'))
const Profile = lazy(() => import('./pages/Profile'))
const ForYou = lazy(() => import('./pages/ForYou'))

function App() {
  return (
    <Layout>
      <Suspense fallback={<PageLoadingSpinner />}>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/for-you" element={<ForYou />} />
          <Route path="/watchlists" element={<Watchlists />} />
          <Route path="/news" element={<News />} />
          <Route path="/backtest" element={<Backtest />} />
          <Route path="/paper-trading" element={<PaperTrading />} />
          <Route path="/social" element={<Social />} />
          <Route path="/notifications" element={<Alerts />} />
          <Route path="/research" element={<Research />} />
          <Route path="/options" element={<OptionsAnalysis />} />
          <Route path="/asset/:symbol" element={<AssetDetail />} />
          <Route path="/profile" element={<Profile />} />
        </Routes>
      </Suspense>
    </Layout>
  )
}

export default App
