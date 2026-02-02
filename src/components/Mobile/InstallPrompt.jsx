import { useState, useEffect, createContext, useContext } from 'react'
import { Download, X, Smartphone } from 'lucide-react'

// Context for sharing install state across components
const InstallContext = createContext({
  isInstallable: false,
  triggerInstall: () => {}
})

export const useInstallPrompt = () => useContext(InstallContext)

/**
 * InstallPrompt - Prompts users to install the PWA
 * Shows on mobile browsers that support PWA installation
 */
export default function InstallPrompt({ children }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [showPrompt, setShowPrompt] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [showIOSInstructions, setShowIOSInstructions] = useState(false)
  const [isInstallable, setIsInstallable] = useState(false)

  useEffect(() => {
    // Check if already installed
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
    const isInWebAppiOS = window.navigator.standalone === true

    if (isStandalone || isInWebAppiOS) {
      return
    }

    // Check if dismissed recently (24 hours expiration)
    const dismissedAt = localStorage.getItem('pwa-install-dismissed-at')
    const DISMISS_DURATION = 24 * 60 * 60 * 1000 // 24 hours in ms
    if (dismissedAt && Date.now() - parseInt(dismissedAt, 10) < DISMISS_DURATION) {
      return
    }

    // Detect iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream
    setIsIOS(isIOSDevice)

    // Listen for beforeinstallprompt (Chrome, Edge, etc.)
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setIsInstallable(true)
      setShowPrompt(true)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)

    // Show prompt for iOS after delay
    if (isIOSDevice && !navigator.standalone) {
      setIsInstallable(true)
      const timer = setTimeout(() => {
        setShowPrompt(true)
      }, 3000)
      return () => clearTimeout(timer)
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    }
  }, [])

  const handleInstall = async () => {
    if (isIOS) {
      setShowIOSInstructions(true)
      return
    }

    if (!deferredPrompt) return

    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice

    if (outcome === 'accepted') {
      console.log('PWA installed')
    }

    setDeferredPrompt(null)
    setShowPrompt(false)
    setIsInstallable(false)
  }

  // Function to trigger install from external components (e.g., header button)
  const triggerInstall = () => {
    if (isIOS) {
      setShowIOSInstructions(true)
      setShowPrompt(true)
    } else if (deferredPrompt) {
      handleInstall()
    }
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    setShowIOSInstructions(false)
    // Store dismissal with timestamp for 24-hour expiration
    localStorage.setItem('pwa-install-dismissed-at', Date.now().toString())
  }

  const handleRemindLater = () => {
    setShowPrompt(false)
    setShowIOSInstructions(false)
    // Will show again on next session
  }

  const renderPromptUI = () => {
    if (!showPrompt) return null

    // iOS Instructions Modal
    if (showIOSInstructions) {
      return (
        <div className="install-prompt-backdrop">
          <div className="install-prompt-modal ios-instructions">
            <button className="install-prompt-close" onClick={handleDismiss}>
              <X size={20} />
            </button>

            <div className="install-prompt-icon">
              <Smartphone size={48} />
            </div>

            <h3 className="install-prompt-title">Install NORTHSTAR</h3>

            <div className="ios-steps">
              <div className="ios-step">
                <span className="ios-step-number">1</span>
                <span className="ios-step-text">
                  Tap the <strong>Share</strong> button
                  <span className="ios-share-icon">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                      <path d="M16 5l-1.42 1.42-1.59-1.59V16h-2V4.83L9.41 6.42 8 5l4-4 4 4zm4 5v11c0 1.1-.9 2-2 2H6c-1.11 0-2-.9-2-2V10c0-1.11.89-2 2-2h3v2H6v11h12V10h-3V8h3c1.1 0 2 .89 2 2z"/>
                    </svg>
                  </span>
                </span>
              </div>
              <div className="ios-step">
                <span className="ios-step-number">2</span>
                <span className="ios-step-text">
                  Scroll down and tap <strong>Add to Home Screen</strong>
                </span>
              </div>
              <div className="ios-step">
                <span className="ios-step-number">3</span>
                <span className="ios-step-text">
                  Tap <strong>Add</strong> to install
                </span>
              </div>
            </div>

            <div className="install-prompt-actions">
              <button className="btn btn-ghost" onClick={handleDismiss}>
                Got it
              </button>
            </div>
          </div>
        </div>
      )
    }

    // Standard Install Prompt
    return (
      <div className="install-prompt">
        <div className="install-prompt-content">
          <div className="install-prompt-icon">
            <Download size={24} />
          </div>
          <div className="install-prompt-text">
            <strong>Install NORTHSTAR</strong>
            <span>Add to home screen for the best experience</span>
          </div>
        </div>
        <div className="install-prompt-actions">
          <button
            className="install-prompt-btn install"
            onClick={handleInstall}
          >
            Install
          </button>
          <button
            className="install-prompt-btn dismiss"
            onClick={handleRemindLater}
          >
            Later
          </button>
        </div>
      </div>
    )
  }

  // If used as a provider with children, wrap them with context
  if (children) {
    return (
      <InstallContext.Provider value={{ isInstallable, triggerInstall }}>
        {children}
        {renderPromptUI()}
      </InstallContext.Provider>
    )
  }

  // Standalone usage (backwards compatible)
  return renderPromptUI()
}

/**
 * UpdatePrompt - Prompts users when a new version is available
 */
export function UpdatePrompt({ onUpdate, onDismiss }) {
  return (
    <div className="update-prompt">
      <div className="update-prompt-content">
        <strong>Update Available</strong>
        <span>A new version of NORTHSTAR is ready</span>
      </div>
      <div className="update-prompt-actions">
        <button className="update-prompt-btn refresh" onClick={onUpdate}>
          Update Now
        </button>
        <button className="update-prompt-btn dismiss" onClick={onDismiss}>
          Later
        </button>
      </div>
    </div>
  )
}
