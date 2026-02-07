import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout/Layout'
import { PageLoadingSpinner } from './components/common/LoadingSpinner'
import PerfMonitor from './components/common/PerfMonitor'

// Lazy-loaded page components for code splitting
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Watchlists = lazy(() => import('./pages/Watchlists'))
const News = lazy(() => import('./pages/News'))
const Backtest = lazy(() => import('./pages/Backtest'))
const Social = lazy(() => import('./pages/Social'))
const Alerts = lazy(() => import('./pages/Alerts'))
const AssetDetail = lazy(() => import('./pages/AssetDetail'))
const OptionsAnalysis = lazy(() => import('./pages/OptionsAnalysis'))
const Profile = lazy(() => import('./pages/Profile'))
const Settings = lazy(() => import('./pages/Settings'))
const Preferences = lazy(() => import('./pages/Preferences'))
const Billing = lazy(() => import('./pages/Billing'))
const ForYou = lazy(() => import('./pages/ForYou'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Pricing = lazy(() => import('./pages/Pricing'))
const TermsOfService = lazy(() => import('./pages/Legal/TermsOfService'))
const PrivacyPolicy = lazy(() => import('./pages/Legal/PrivacyPolicy'))
const Disclaimer = lazy(() => import('./pages/Legal/Disclaimer'))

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
          <Route path="/social" element={<Social />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/options" element={<OptionsAnalysis />} />
          <Route path="/asset/:symbol" element={<AssetDetail />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/preferences" element={<Preferences />} />
          <Route path="/billing" element={<Billing />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/legal/terms" element={<TermsOfService />} />
          <Route path="/legal/privacy" element={<PrivacyPolicy />} />
          <Route path="/legal/disclaimer" element={<Disclaimer />} />
        </Routes>
      </Suspense>
    </Layout>
  )
}

export default App
