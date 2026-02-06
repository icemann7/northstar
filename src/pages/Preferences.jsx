/**
 * Preferences Page
 *
 * User preferences for display, notifications, and performance settings.
 * All preferences are stored in localStorage.
 */

import { useState, useEffect } from 'react'
import {
  Monitor,
  Bell,
  Database,
  Eye,
  Volume2,
  VolumeX,
  RefreshCw,
  Trash2,
  Sidebar,
  Moon,
} from 'lucide-react'
import Card from '../components/common/Card'
import ToggleSwitch from '../components/common/ToggleSwitch'

const PREFS_KEY = 'northstar_preferences'

const defaultPrefs = {
  colorblindMode: false,
  sidebarCollapsed: false,
  chartAnimations: true,
  autoRefreshInterval: 30000,
  soundEnabled: true,
  emailNotifications: true,
}

/**
 * Apply colorblind mode to the document
 */
function applyColorblindMode(enabled) {
  if (enabled) {
    document.documentElement.classList.add('colorblind-mode')
  } else {
    document.documentElement.classList.remove('colorblind-mode')
  }
}

function Preferences() {
  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem(PREFS_KEY)
      if (saved) {
        return { ...defaultPrefs, ...JSON.parse(saved) }
      }
      // Check legacy colorblind-mode key
      const legacyColorblind = localStorage.getItem('colorblind-mode') === 'true'
      const legacySidebar = localStorage.getItem('sidebar-collapsed') === 'true'
      return {
        ...defaultPrefs,
        colorblindMode: legacyColorblind,
        sidebarCollapsed: legacySidebar,
      }
    } catch {
      return defaultPrefs
    }
  })
  const [saveMessage, setSaveMessage] = useState('')

  // Save preferences and apply effects
  useEffect(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))

    // Apply colorblind mode
    applyColorblindMode(prefs.colorblindMode)
    localStorage.setItem('colorblind-mode', prefs.colorblindMode ? 'true' : 'false')

    // Apply sidebar collapsed state
    localStorage.setItem('sidebar-collapsed', prefs.sidebarCollapsed ? 'true' : 'false')
    document.documentElement.style.setProperty(
      '--sidebar-width',
      prefs.sidebarCollapsed ? '64px' : '240px'
    )
  }, [prefs])

  const updatePref = (key, value) => {
    setPrefs(prev => ({ ...prev, [key]: value }))
    setSaveMessage('Preferences saved')
    setTimeout(() => setSaveMessage(''), 2000)
  }

  const clearCache = () => {
    // Clear news cache
    localStorage.removeItem('northstar_news_cache')
    // Clear backtest history
    localStorage.removeItem('northstar_backtest_history')
    setSaveMessage('Cache cleared successfully')
    setTimeout(() => setSaveMessage(''), 2000)
  }

  const resetToDefaults = () => {
    if (window.confirm('Reset all preferences to defaults?')) {
      setPrefs(defaultPrefs)
      setSaveMessage('Preferences reset to defaults')
      setTimeout(() => setSaveMessage(''), 2000)
    }
  }

  return (
    <div className="settings-page">
      <div className="settings-header">
        <h1>Preferences</h1>
        <p>Customize your NORTHSTAR experience</p>
        {saveMessage && <span className="save-message">{saveMessage}</span>}
      </div>

      <div className="settings-content">
        {/* Display Settings */}
        <Card>
          <Card.Header title="Display" icon={Monitor} />
          <Card.Body>
            <div className="settings-section">
              <div className="settings-row">
                <div className="settings-row-info">
                  <Moon size={18} />
                  <div>
                    <span className="settings-row-label">Theme</span>
                    <span className="settings-row-hint">Visual appearance</span>
                  </div>
                </div>
                <span className="settings-value-text">Dark (Only option)</span>
              </div>

              <div className="settings-row">
                <div className="settings-row-info">
                  <Eye size={18} />
                  <div>
                    <span className="settings-row-label">Colorblind Mode</span>
                    <span className="settings-row-hint">
                      Blue/Orange color scheme for better accessibility
                    </span>
                  </div>
                </div>
                <ToggleSwitch
                  id="colorblind-mode"
                  checked={prefs.colorblindMode}
                  onChange={val => updatePref('colorblindMode', val)}
                />
              </div>

              <div className="settings-row">
                <div className="settings-row-info">
                  <Sidebar size={18} />
                  <div>
                    <span className="settings-row-label">Sidebar Collapsed by Default</span>
                    <span className="settings-row-hint">Start with compact sidebar</span>
                  </div>
                </div>
                <ToggleSwitch
                  id="sidebar-collapsed"
                  checked={prefs.sidebarCollapsed}
                  onChange={val => updatePref('sidebarCollapsed', val)}
                />
              </div>
            </div>
          </Card.Body>
        </Card>

        {/* Notification Settings */}
        <Card>
          <Card.Header title="Notifications" icon={Bell} />
          <Card.Body>
            <div className="settings-section">
              <div className="settings-row">
                <div className="settings-row-info">
                  {prefs.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
                  <div>
                    <span className="settings-row-label">Alert Sounds</span>
                    <span className="settings-row-hint">Play sound when price alerts trigger</span>
                  </div>
                </div>
                <ToggleSwitch
                  id="sound-enabled"
                  checked={prefs.soundEnabled}
                  onChange={val => updatePref('soundEnabled', val)}
                />
              </div>

              <div className="settings-row">
                <div className="settings-row-info">
                  <Bell size={18} />
                  <div>
                    <span className="settings-row-label">Email Notifications</span>
                    <span className="settings-row-hint">
                      Receive alerts via email (coming soon)
                    </span>
                  </div>
                </div>
                <ToggleSwitch
                  id="email-notifications"
                  checked={prefs.emailNotifications}
                  onChange={val => updatePref('emailNotifications', val)}
                  disabled
                />
              </div>
            </div>
          </Card.Body>
        </Card>

        {/* Data & Performance */}
        <Card>
          <Card.Header title="Data & Performance" icon={Database} />
          <Card.Body>
            <div className="settings-section">
              <div className="settings-row">
                <div className="settings-row-info">
                  <RefreshCw size={18} />
                  <div>
                    <span className="settings-row-label">Chart Animations</span>
                    <span className="settings-row-hint">Smooth transitions in charts</span>
                  </div>
                </div>
                <ToggleSwitch
                  id="chart-animations"
                  checked={prefs.chartAnimations}
                  onChange={val => updatePref('chartAnimations', val)}
                />
              </div>

              <div className="settings-row">
                <div className="settings-row-info">
                  <RefreshCw size={18} />
                  <div>
                    <span className="settings-row-label">Auto-Refresh Interval</span>
                    <span className="settings-row-hint">How often to refresh market data</span>
                  </div>
                </div>
                <select
                  className="settings-select"
                  value={prefs.autoRefreshInterval}
                  onChange={e => updatePref('autoRefreshInterval', Number(e.target.value))}
                >
                  <option value={15000}>15 seconds</option>
                  <option value={30000}>30 seconds</option>
                  <option value={60000}>1 minute</option>
                  <option value={300000}>5 minutes</option>
                </select>
              </div>

              <div className="settings-row">
                <div className="settings-row-info">
                  <Trash2 size={18} />
                  <div>
                    <span className="settings-row-label">Clear Cache</span>
                    <span className="settings-row-hint">Remove cached news and backtest data</span>
                  </div>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={clearCache}>
                  Clear Cache
                </button>
              </div>
            </div>
          </Card.Body>
        </Card>

        {/* Reset Section */}
        <div className="settings-footer">
          <button className="btn btn-ghost" onClick={resetToDefaults}>
            Reset to Defaults
          </button>
        </div>
      </div>
    </div>
  )
}

export default Preferences
