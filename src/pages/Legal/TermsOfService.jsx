/**
 * Terms of Service Page
 */

import { Link } from 'react-router-dom'
import './Legal.css'

export default function TermsOfService() {
  const lastUpdated = 'February 1, 2024'

  return (
    <div className="legal-page">
      <div className="legal-page__container">
        <h1 className="legal-page__title">Terms of Service</h1>
        <p className="legal-page__updated">Last updated: {lastUpdated}</p>

        <div className="legal-page__content">
          <section className="legal-section">
            <h2>1. Acceptance of Terms</h2>
            <p>
              By accessing or using NORTHSTAR (&quot;the Service&quot;), you agree to be bound by
              these Terms of Service. If you do not agree to these terms, please do not use the
              Service.
            </p>
          </section>

          <section className="legal-section">
            <h2>2. Description of Service</h2>
            <p>
              NORTHSTAR is a trading strategy backtesting and paper trading platform. The Service
              allows users to:
            </p>
            <ul>
              <li>Test trading strategies against historical market data</li>
              <li>Create and save custom trading strategies</li>
              <li>Practice trading with virtual (paper) money</li>
              <li>Analyze market data and technical indicators</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>3. No Financial Advice</h2>
            <p>
              <strong>Important:</strong> NORTHSTAR does not provide financial, investment, tax, or
              legal advice. The information and tools provided through the Service are for
              educational and informational purposes only. Past performance does not guarantee
              future results.
            </p>
            <p>
              You should consult with qualified professionals before making any investment
              decisions. We are not responsible for any investment decisions you make based on
              information from our Service.
            </p>
          </section>

          <section className="legal-section">
            <h2>4. Account Registration</h2>
            <p>To use certain features of the Service, you must create an account. You agree to:</p>
            <ul>
              <li>Provide accurate and complete information</li>
              <li>Maintain the security of your account credentials</li>
              <li>Notify us immediately of any unauthorized access</li>
              <li>Accept responsibility for all activities under your account</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>5. Subscription and Payment</h2>
            <p>Some features require a paid subscription. By subscribing, you agree to:</p>
            <ul>
              <li>Pay all applicable fees</li>
              <li>Automatic renewal until cancelled</li>
              <li>Our refund policy as described below</li>
            </ul>
            <p>
              Refunds: We offer a 30-day money-back guarantee for new subscriptions. Contact support
              to request a refund within 30 days of your initial purchase.
            </p>
          </section>

          <section className="legal-section">
            <h2>6. Acceptable Use</h2>
            <p>You agree not to:</p>
            <ul>
              <li>Use the Service for any illegal purpose</li>
              <li>Attempt to gain unauthorized access to our systems</li>
              <li>Interfere with other users&apos; use of the Service</li>
              <li>Reverse engineer or copy our proprietary technology</li>
              <li>Use automated systems to access the Service without permission</li>
              <li>Resell or redistribute the Service without authorization</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>7. Intellectual Property</h2>
            <p>
              The Service and its content are protected by copyright, trademark, and other laws. You
              may not copy, modify, or distribute our content without permission.
            </p>
            <p>
              Custom strategies you create remain your intellectual property. However, by using the
              Service, you grant us a license to store and process your strategies as needed to
              provide the Service.
            </p>
          </section>

          <section className="legal-section">
            <h2>8. Data Accuracy</h2>
            <p>
              We strive to provide accurate market data, but we cannot guarantee the accuracy,
              completeness, or timeliness of any data. Market data is provided by third-party
              sources and may be delayed or contain errors.
            </p>
          </section>

          <section className="legal-section">
            <h2>9. Limitation of Liability</h2>
            <p>
              To the maximum extent permitted by law, NORTHSTAR shall not be liable for any
              indirect, incidental, special, consequential, or punitive damages, including but not
              limited to loss of profits, data, or other intangible losses.
            </p>
          </section>

          <section className="legal-section">
            <h2>10. Indemnification</h2>
            <p>
              You agree to indemnify and hold harmless NORTHSTAR and its affiliates from any claims,
              damages, or expenses arising from your use of the Service or violation of these Terms.
            </p>
          </section>

          <section className="legal-section">
            <h2>11. Modifications</h2>
            <p>
              We may modify these Terms at any time. We will notify you of material changes via
              email or through the Service. Continued use after changes constitutes acceptance of
              the modified Terms.
            </p>
          </section>

          <section className="legal-section">
            <h2>12. Termination</h2>
            <p>
              We may suspend or terminate your account for violations of these Terms. You may cancel
              your account at any time through your account settings.
            </p>
          </section>

          <section className="legal-section">
            <h2>13. Governing Law</h2>
            <p>
              These Terms are governed by the laws of the State of Delaware, United States, without
              regard to conflict of law principles.
            </p>
          </section>

          <section className="legal-section">
            <h2>14. Contact</h2>
            <p>
              For questions about these Terms, contact us at:{' '}
              <a href="mailto:legal@northstar.app">legal@northstar.app</a>
            </p>
          </section>
        </div>

        <div className="legal-page__footer">
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/disclaimer">Risk Disclaimer</Link>
          <Link to="/dashboard">Back to Dashboard</Link>
        </div>
      </div>
    </div>
  )
}
