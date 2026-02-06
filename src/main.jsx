import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { WatchlistProvider } from './contexts/WatchlistContext'
import { StrategyProvider } from './contexts/StrategyContext'
import { CopyTradingProvider } from './contexts/CopyTradingContext'
import { NotificationProvider } from './contexts/NotificationContext'
import { SubscriptionProvider } from './contexts/SubscriptionContext'
import { OnboardingProvider } from './contexts/OnboardingContext'
import ErrorBoundary from './components/ErrorBoundary'
import App from './App.jsx'
import './styles/index.css'
import './styles/layout.css'
import './styles/components.css'
import './styles/dashboard.css'
import './styles/pages.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <NotificationProvider>
            <WatchlistProvider>
              <StrategyProvider>
                <CopyTradingProvider>
                  <SubscriptionProvider>
                    <OnboardingProvider>
                      <App />
                    </OnboardingProvider>
                  </SubscriptionProvider>
                </CopyTradingProvider>
              </StrategyProvider>
            </WatchlistProvider>
          </NotificationProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
)
