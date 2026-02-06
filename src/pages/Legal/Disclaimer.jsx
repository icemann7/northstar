/**
 * Risk Disclaimer Page
 *
 * Important legal disclaimer about trading risks.
 */

import { Link } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import './Legal.css'

export default function Disclaimer() {
  const lastUpdated = 'February 1, 2024'

  return (
    <div className="legal-page">
      <div className="legal-page__container">
        <div className="legal-page__warning">
          <AlertTriangle size={32} />
          <span>Important Risk Disclosure</span>
        </div>

        <h1 className="legal-page__title">Trading Risk Disclaimer</h1>
        <p className="legal-page__updated">Last updated: {lastUpdated}</p>

        <div className="legal-page__content">
          <section className="legal-section legal-section--highlight">
            <h2>General Risk Warning</h2>
            <p>
              <strong>
                Trading financial instruments, including stocks, options, futures, and
                cryptocurrencies, involves substantial risk of loss and is not suitable for all
                investors. You should carefully consider whether trading is appropriate for you
                based on your financial condition, investment objectives, and risk tolerance.
              </strong>
            </p>
            <p>
              <strong>
                Past performance is not indicative of future results. Backtested and hypothetical
                performance results have many inherent limitations.
              </strong>
            </p>
          </section>

          <section className="legal-section">
            <h2>No Financial Advice</h2>
            <p>
              NORTHSTAR is a tool for educational and informational purposes only. We do not provide
              financial, investment, tax, or legal advice. The information presented through our
              Service, including:
            </p>
            <ul>
              <li>Backtest results</li>
              <li>Strategy performance metrics</li>
              <li>Market data and analysis</li>
              <li>Technical indicators</li>
            </ul>
            <p>
              Should not be construed as a recommendation to buy, sell, or hold any security or
              implement any investment strategy.
            </p>
          </section>

          <section className="legal-section">
            <h2>Limitations of Backtesting</h2>
            <p>
              Backtesting uses historical data to simulate how a trading strategy would have
              performed. However, backtesting has significant limitations:
            </p>
            <ul>
              <li>
                <strong>Hindsight Bias:</strong> Strategies are designed with knowledge of past
                data, which may lead to over-optimization.
              </li>
              <li>
                <strong>No Market Impact:</strong> Backtests assume trades execute at exact prices
                without affecting the market.
              </li>
              <li>
                <strong>Simplified Execution:</strong> Real trading involves slippage, partial
                fills, and execution delays not fully captured in simulations.
              </li>
              <li>
                <strong>Data Quality:</strong> Historical data may contain errors, gaps, or
                survivorship bias.
              </li>
              <li>
                <strong>Changing Markets:</strong> Market conditions change over time; strategies
                that worked historically may not work in the future.
              </li>
              <li>
                <strong>Overfitting:</strong> Strategies may be optimized to fit historical data
                perfectly but fail in live trading.
              </li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>Paper Trading Disclaimer</h2>
            <p>
              Paper trading simulates real trading using virtual money. While useful for learning,
              paper trading does not replicate all aspects of real trading:
            </p>
            <ul>
              <li>No real money is at risk, which affects decision-making psychology</li>
              <li>Execution assumes perfect fills which may not occur in live markets</li>
              <li>Does not account for the emotional impact of real losses</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>Cryptocurrency Risks</h2>
            <p>Cryptocurrency trading carries additional risks including:</p>
            <ul>
              <li>Extreme price volatility</li>
              <li>Limited regulatory oversight</li>
              <li>Exchange and custody risks</li>
              <li>Technology and security risks</li>
              <li>Regulatory uncertainty</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>You Are Responsible</h2>
            <p>
              You are solely responsible for your own investment decisions. Before trading with real
              money, you should:
            </p>
            <ul>
              <li>Consult with a qualified financial advisor</li>
              <li>Thoroughly understand the products you trade</li>
              <li>Only invest money you can afford to lose</li>
              <li>Diversify your investments</li>
              <li>Continuously educate yourself about markets and risks</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>No Guarantee of Results</h2>
            <p>We make no representations or warranties about:</p>
            <ul>
              <li>The accuracy of any data or analysis</li>
              <li>The performance of any trading strategy</li>
              <li>Your ability to achieve profits</li>
              <li>The suitability of any strategy for your situation</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>Third-Party Data</h2>
            <p>
              Market data displayed in NORTHSTAR is provided by third-party sources. We do not
              guarantee the accuracy, completeness, or timeliness of this data. Data may be delayed
              or contain errors.
            </p>
          </section>

          <section className="legal-section">
            <h2>Acknowledgment</h2>
            <p>
              By using NORTHSTAR, you acknowledge that you have read and understood this disclaimer
              and agree that:
            </p>
            <ul>
              <li>You understand the risks of trading financial instruments</li>
              <li>You will not rely solely on our Service for investment decisions</li>
              <li>You accept full responsibility for your trading decisions</li>
              <li>NORTHSTAR is not liable for any trading losses you may incur</li>
            </ul>
          </section>
        </div>

        <div className="legal-page__footer">
          <Link to="/terms">Terms of Service</Link>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/dashboard">Back to Dashboard</Link>
        </div>
      </div>
    </div>
  )
}
