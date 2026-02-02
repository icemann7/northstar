import { useState, useEffect } from 'react'
import {
  X,
  Key,
  Shield,
  ExternalLink,
  AlertTriangle,
  CheckCircle,
  Loader,
  Eye,
  EyeOff,
  Info,
  Server,
  ChevronRight,
} from 'lucide-react'
import { AlpacaAdapter } from '../../services/brokers/alpaca/AlpacaAdapter'
import { IBKRAdapter } from '../../services/brokers/ibkr/IBKRAdapter'
import { CoinbaseAdapter } from '../../services/brokers/coinbase/CoinbaseAdapter'
// CONNECTION_STATUS imported for potential future use
// import { CONNECTION_STATUS } from '../../services/brokers/base/BrokerAdapter'

// Broker configurations
const BROKERS = {
  alpaca: {
    id: 'alpaca',
    name: 'Alpaca',
    logo: '/icons/alpaca-logo.svg',
    description: 'Commission-free stock trading',
    docsUrl: 'https://alpaca.markets/docs/api-documentation/',
    fields: ['apiKey', 'secretKey'],
    authType: 'api_key',
    category: 'stocks',
  },
  ibkr: {
    id: 'ibkr',
    name: 'Interactive Brokers',
    logo: '/icons/ibkr-logo.svg',
    description: 'Professional trading platform',
    docsUrl: 'https://www.interactivebrokers.com/en/trading/ib-api.php',
    fields: ['gatewayUrl'],
    authType: 'gateway',
    gatewayNote: 'Requires Client Portal Gateway running locally',
    category: 'stocks',
  },
  coinbase: {
    id: 'coinbase',
    name: 'Coinbase',
    logo: '/icons/coinbase-logo.svg',
    description: 'US-regulated crypto exchange',
    docsUrl: 'https://docs.cloud.coinbase.com/advanced-trade-api/',
    fields: ['apiKey', 'secretKey'],
    authType: 'api_key',
    category: 'crypto',
  },
}

/**
 * Broker Connection Modal
 * Securely enter and validate broker credentials
 * Supports: Alpaca, Interactive Brokers, Coinbase
 */
export default function BrokerConnectionModal({
  isOpen,
  onClose,
  onConnect,
  initialBroker = null,
}) {
  const [selectedBroker, setSelectedBroker] = useState(initialBroker)
  const [apiKey, setApiKey] = useState('')
  const [secretKey, setSecretKey] = useState('')
  const [gatewayUrl, setGatewayUrl] = useState('https://localhost:5000')
  const [isPaper, setIsPaper] = useState(true)
  const [showSecret, setShowSecret] = useState(false)
  const [isConnecting, setIsConnecting] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedBroker(initialBroker)
      setApiKey('')
      setSecretKey('')
      setGatewayUrl('https://localhost:5000')
      setIsPaper(true)
      setShowSecret(false)
      setError(null)
      setSuccess(false)
      setIsConnecting(false)
    }
  }, [isOpen, initialBroker])

  // Handle broker selection
  const handleSelectBroker = brokerId => {
    setSelectedBroker(brokerId)
    setError(null)
  }

  // Handle back to broker selection
  const handleBack = () => {
    setSelectedBroker(null)
    setError(null)
  }

  // Handle Alpaca connection
  const handleAlpacaConnect = async () => {
    if (!apiKey.trim() || !secretKey.trim()) {
      setError('Please enter both API Key and Secret Key')
      return
    }

    setIsConnecting(true)
    setError(null)

    try {
      const adapter = new AlpacaAdapter({ paper: isPaper })

      await adapter.authenticate({
        apiKey: apiKey.trim(),
        secretKey: secretKey.trim(),
      })

      const account = await adapter.getAccount()

      setSuccess(true)

      setTimeout(() => {
        onConnect({
          adapter,
          account,
          isPaper,
          brokerType: 'alpaca',
        })
        onClose()
      }, 1000)
    } catch (err) {
      // Connection error - show user-friendly message
      setError(err.message || 'Failed to connect. Please check your credentials.')
    } finally {
      setIsConnecting(false)
    }
  }

  // Handle IBKR connection
  const handleIBKRConnect = async () => {
    setIsConnecting(true)
    setError(null)

    try {
      const adapter = new IBKRAdapter({
        gatewayUrl: gatewayUrl.trim(),
        paper: isPaper,
      })

      await adapter.authenticate({ gatewayUrl: gatewayUrl.trim() })

      const account = await adapter.getAccount()

      setSuccess(true)

      setTimeout(() => {
        onConnect({
          adapter,
          account,
          isPaper,
          brokerType: 'ibkr',
        })
        onClose()
      }, 1000)
    } catch (err) {
      // Connection error - show user-friendly message
      setError(err.message || 'Failed to connect. Ensure Client Portal Gateway is running.')
    } finally {
      setIsConnecting(false)
    }
  }

  // Handle Coinbase connection
  const handleCoinbaseConnect = async () => {
    if (!apiKey.trim() || !secretKey.trim()) {
      setError('Please enter both API Key and API Secret')
      return
    }

    setIsConnecting(true)
    setError(null)

    try {
      const adapter = new CoinbaseAdapter({ paper: isPaper })

      await adapter.authenticate({
        apiKey: apiKey.trim(),
        apiSecret: secretKey.trim(),
      })

      const account = await adapter.getAccount()

      setSuccess(true)

      setTimeout(() => {
        onConnect({
          adapter,
          account,
          isPaper,
          brokerType: 'coinbase',
        })
        onClose()
      }, 1000)
    } catch (err) {
      // Connection error - show user-friendly message
      setError(err.message || 'Failed to connect. Please check your credentials.')
    } finally {
      setIsConnecting(false)
    }
  }

  // Handle connection based on broker
  const handleConnect = () => {
    if (selectedBroker === 'alpaca') {
      handleAlpacaConnect()
    } else if (selectedBroker === 'ibkr') {
      handleIBKRConnect()
    } else if (selectedBroker === 'coinbase') {
      handleCoinbaseConnect()
    }
  }

  // Check if form is valid
  const isFormValid = () => {
    if (selectedBroker === 'alpaca' || selectedBroker === 'coinbase') {
      return apiKey.trim() && secretKey.trim()
    } else if (selectedBroker === 'ibkr') {
      return gatewayUrl.trim()
    }
    return false
  }

  if (!isOpen) return null

  const broker = selectedBroker ? BROKERS[selectedBroker] : null

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- modal inner div stops click propagation */}
      <div
        className="modal-content broker-modal"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="broker-modal-title"
      >
        {/* Header */}
        <div className="modal-header">
          <div className="modal-title-row">
            {selectedBroker && (
              <button className="back-btn" onClick={handleBack}>
                <ChevronRight size={18} style={{ transform: 'rotate(180deg)' }} />
              </button>
            )}
            {broker ? (
              <>
                {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- onError for graceful image fallback */}
                <img
                  src={broker.logo}
                  alt={broker.name}
                  className="broker-logo"
                  onError={e => {
                    e.target.style.display = 'none'
                  }}
                />
                <h3>Connect to {broker.name}</h3>
              </>
            ) : (
              <h3 id="broker-modal-title">Connect Broker</h3>
            )}
          </div>
          <button className="modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {!selectedBroker ? (
            // Broker Selection Screen
            <div className="broker-selection">
              {/* Stock Brokers */}
              <div className="broker-category">
                <span className="category-label">Stock Brokers</span>
                {Object.values(BROKERS)
                  .filter(b => b.category === 'stocks')
                  .map(b => (
                    <button
                      key={b.id}
                      className="broker-option"
                      onClick={() => handleSelectBroker(b.id)}
                    >
                      <div className="broker-option-icon">
                        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- onError for graceful image fallback */}
                        <img
                          src={b.logo}
                          alt=""
                          onError={e => {
                            e.target.style.display = 'none'
                            e.target.nextSibling.style.display = 'flex'
                          }}
                        />
                        <div className="broker-icon-fallback" style={{ display: 'none' }}>
                          <Server size={24} />
                        </div>
                      </div>
                      <div className="broker-option-info">
                        <span className="broker-option-name">{b.name}</span>
                        <span className="broker-option-desc">{b.description}</span>
                      </div>
                      <ChevronRight size={18} className="broker-option-arrow" />
                    </button>
                  ))}
              </div>

              {/* Crypto Exchanges */}
              <div className="broker-category">
                <span className="category-label">Crypto Exchanges</span>
                {Object.values(BROKERS)
                  .filter(b => b.category === 'crypto')
                  .map(b => (
                    <button
                      key={b.id}
                      className="broker-option"
                      onClick={() => handleSelectBroker(b.id)}
                    >
                      <div className="broker-option-icon">
                        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- onError for graceful image fallback */}
                        <img
                          src={b.logo}
                          alt=""
                          onError={e => {
                            e.target.style.display = 'none'
                            e.target.nextSibling.style.display = 'flex'
                          }}
                        />
                        <div className="broker-icon-fallback" style={{ display: 'none' }}>
                          <Server size={24} />
                        </div>
                      </div>
                      <div className="broker-option-info">
                        <span className="broker-option-name">{b.name}</span>
                        <span className="broker-option-desc">{b.description}</span>
                      </div>
                      <ChevronRight size={18} className="broker-option-arrow" />
                    </button>
                  ))}
              </div>
            </div>
          ) : (
            // Broker Connection Form
            <>
              {/* Security Notice */}
              <div className="security-notice">
                <Shield size={16} />
                <div>
                  <strong>Your credentials are secure</strong>
                  <p>
                    {selectedBroker === 'ibkr'
                      ? 'Connection is made directly to your local gateway.'
                      : 'API keys are stored locally and never sent to our servers.'}
                  </p>
                </div>
              </div>

              {/* IBKR Gateway Note */}
              {selectedBroker === 'ibkr' && (
                <div className="gateway-notice">
                  <Server size={16} />
                  <div>
                    <strong>Client Portal Gateway Required</strong>
                    <p>
                      IBKR requires the Client Portal Gateway to be running locally.
                      <a
                        href="https://www.interactivebrokers.com/en/trading/ib-api.php"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Download Gateway <ExternalLink size={10} />
                      </a>
                    </p>
                  </div>
                </div>
              )}

              {/* Paper vs Live Toggle */}
              <div className="trading-mode-toggle" role="radiogroup" aria-label="Trading mode">
                {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- label wraps input */}
                <label className={`mode-option ${isPaper ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="tradingMode"
                    checked={isPaper}
                    onChange={() => setIsPaper(true)}
                  />
                  <span className="mode-label">
                    <span className="mode-name">Paper Trading</span>
                    <span className="mode-desc">Simulated trading with no real money</span>
                  </span>
                </label>
                {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- label wraps input */}
                <label className={`mode-option ${!isPaper ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="tradingMode"
                    checked={!isPaper}
                    onChange={() => setIsPaper(false)}
                  />
                  <span className="mode-label">
                    <span className="mode-name">Live Trading</span>
                    <span className="mode-desc warning">
                      <AlertTriangle size={12} />
                      Real money - use with caution
                    </span>
                  </span>
                </label>
              </div>

              {/* Alpaca Fields */}
              {selectedBroker === 'alpaca' && (
                <>
                  <div className="form-group">
                    <label htmlFor="apiKey">
                      <Key size={14} />
                      API Key ID
                    </label>
                    <input
                      id="apiKey"
                      type="text"
                      value={apiKey}
                      onChange={e => setApiKey(e.target.value)}
                      placeholder="PKXXXXXXXXXXXXXXXX"
                      disabled={isConnecting}
                      autoComplete="off"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="secretKey">
                      <Key size={14} />
                      Secret Key
                    </label>
                    <div className="input-with-toggle">
                      <input
                        id="secretKey"
                        type={showSecret ? 'text' : 'password'}
                        value={secretKey}
                        onChange={e => setSecretKey(e.target.value)}
                        placeholder="Enter your secret key"
                        disabled={isConnecting}
                        autoComplete="off"
                      />
                      <button
                        type="button"
                        className="toggle-visibility"
                        onClick={() => setShowSecret(!showSecret)}
                        tabIndex={-1}
                      >
                        {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* IBKR Fields */}
              {selectedBroker === 'ibkr' && (
                <div className="form-group">
                  <label htmlFor="gatewayUrl">
                    <Server size={14} />
                    Gateway URL
                  </label>
                  <input
                    id="gatewayUrl"
                    type="text"
                    value={gatewayUrl}
                    onChange={e => setGatewayUrl(e.target.value)}
                    placeholder="https://localhost:5000"
                    disabled={isConnecting}
                    autoComplete="off"
                  />
                  <span className="form-hint">Default: https://localhost:5000</span>
                </div>
              )}

              {/* Coinbase Fields */}
              {selectedBroker === 'coinbase' && (
                <>
                  <div className="form-group">
                    <label htmlFor="apiKey">
                      <Key size={14} />
                      API Key (Cloud API Key)
                    </label>
                    <input
                      id="apiKey"
                      type="text"
                      value={apiKey}
                      onChange={e => setApiKey(e.target.value)}
                      placeholder="Enter your Coinbase API key"
                      disabled={isConnecting}
                      autoComplete="off"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="secretKey">
                      <Key size={14} />
                      API Secret
                    </label>
                    <div className="input-with-toggle">
                      <input
                        id="secretKey"
                        type={showSecret ? 'text' : 'password'}
                        value={secretKey}
                        onChange={e => setSecretKey(e.target.value)}
                        placeholder="Enter your API secret (base64)"
                        disabled={isConnecting}
                        autoComplete="off"
                      />
                      <button
                        type="button"
                        className="toggle-visibility"
                        onClick={() => setShowSecret(!showSecret)}
                        tabIndex={-1}
                      >
                        {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div className="testnet-notice info">
                    <Info size={14} />
                    <span>
                      Coinbase does not offer a testnet. Paper mode uses real API but simulates
                      trades.
                    </span>
                  </div>
                </>
              )}

              {/* Error Message */}
              {error && (
                <div className="connection-error">
                  <AlertTriangle size={16} />
                  <span>{error}</span>
                </div>
              )}

              {/* Success Message */}
              {success && (
                <div className="connection-success">
                  <CheckCircle size={16} />
                  <span>Connected successfully!</span>
                </div>
              )}

              {/* Help Link */}
              <div className="help-link">
                <Info size={14} />
                <a href={broker.docsUrl} target="_blank" rel="noopener noreferrer">
                  {selectedBroker === 'ibkr'
                    ? 'IBKR API Documentation'
                    : 'How to get your API keys'}
                  <ExternalLink size={12} />
                </a>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button
            className="btn btn-secondary"
            onClick={selectedBroker ? handleBack : onClose}
            disabled={isConnecting}
          >
            {selectedBroker ? 'Back' : 'Cancel'}
          </button>
          {selectedBroker && (
            <button
              className="btn btn-primary"
              onClick={handleConnect}
              disabled={isConnecting || !isFormValid()}
            >
              {isConnecting ? (
                <>
                  <Loader size={16} className="spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Shield size={16} />
                  Connect
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
