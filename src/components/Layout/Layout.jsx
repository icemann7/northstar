import Sidebar from './Sidebar'
import Header from './Header'
import { useResponsive } from '../../hooks/useResponsive'
import { MobileNav, MobileHeader, InstallPrompt, OfflineBanner } from '../Mobile'

function Layout({ children }) {
  const { isMobile } = useResponsive()

  // Mobile layout - wrap with InstallPrompt provider for header access
  if (isMobile) {
    return (
      <InstallPrompt>
        <div className="app-layout mobile">
          <a href="#main-content" className="skip-link">Skip to content</a>
          <MobileHeader showSearch />
          <OfflineBanner />
          <main id="main-content" className="main-content mobile">
            {children}
          </main>
          <MobileNav />
        </div>
      </InstallPrompt>
    )
  }

  // Desktop layout
  return (
    <div className="app-layout">
      <a href="#main-content" className="skip-link">Skip to content</a>
      <Sidebar />
      <div className="main-wrapper">
        <Header />
        <main id="main-content" className="main-content">
          {children}
        </main>
      </div>
    </div>
  )
}

export default Layout
