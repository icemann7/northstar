/**
 * Privacy Policy Page
 */

import { Link } from 'react-router-dom'
import './Legal.css'

export default function PrivacyPolicy() {
  const lastUpdated = 'February 1, 2024'

  return (
    <div className="legal-page">
      <div className="legal-page__container">
        <h1 className="legal-page__title">Privacy Policy</h1>
        <p className="legal-page__updated">Last updated: {lastUpdated}</p>

        <div className="legal-page__content">
          <section className="legal-section">
            <h2>1. Introduction</h2>
            <p>
              NORTHSTAR (&quot;we,&quot; &quot;our,&quot; or &quot;us&quot;) is committed to
              protecting your privacy. This Privacy Policy explains how we collect, use, and share
              information about you when you use our trading strategy backtesting platform.
            </p>
          </section>

          <section className="legal-section">
            <h2>2. Information We Collect</h2>

            <h3>Information You Provide</h3>
            <ul>
              <li>
                <strong>Account information:</strong> Email address, password, display name
              </li>
              <li>
                <strong>Profile information:</strong> Avatar, bio, preferences
              </li>
              <li>
                <strong>Trading strategies:</strong> Custom strategies you create
              </li>
              <li>
                <strong>Payment information:</strong> Processed securely by Stripe
              </li>
            </ul>

            <h3>Information Collected Automatically</h3>
            <ul>
              <li>
                <strong>Usage data:</strong> Features used, backtests run, pages visited
              </li>
              <li>
                <strong>Device information:</strong> Browser type, operating system
              </li>
              <li>
                <strong>Log data:</strong> IP address, access times, error logs
              </li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>3. How We Use Your Information</h2>
            <p>We use your information to:</p>
            <ul>
              <li>Provide and maintain the Service</li>
              <li>Process your transactions</li>
              <li>Send you updates and marketing communications (with consent)</li>
              <li>Improve our Service and develop new features</li>
              <li>Detect and prevent fraud or abuse</li>
              <li>Comply with legal obligations</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>4. Information Sharing</h2>
            <p>We may share your information with:</p>
            <ul>
              <li>
                <strong>Service providers:</strong> Stripe (payments), Supabase (database), Sentry
                (error tracking), PostHog (analytics)
              </li>
              <li>
                <strong>Legal compliance:</strong> When required by law or to protect rights
              </li>
              <li>
                <strong>Business transfers:</strong> In connection with a merger or acquisition
              </li>
            </ul>
            <p>We do not sell your personal information to third parties.</p>
          </section>

          <section className="legal-section">
            <h2>5. Data Security</h2>
            <p>
              We implement appropriate security measures to protect your information, including:
            </p>
            <ul>
              <li>Encryption of data in transit (HTTPS)</li>
              <li>Secure password hashing</li>
              <li>Regular security audits</li>
              <li>Access controls for employees</li>
            </ul>
            <p>
              However, no method of transmission over the Internet is 100% secure. We cannot
              guarantee absolute security.
            </p>
          </section>

          <section className="legal-section">
            <h2>6. Your Rights</h2>
            <p>Depending on your location, you may have the right to:</p>
            <ul>
              <li>Access your personal data</li>
              <li>Correct inaccurate data</li>
              <li>Delete your data</li>
              <li>Export your data</li>
              <li>Opt out of marketing communications</li>
              <li>Withdraw consent</li>
            </ul>
            <p>
              To exercise these rights, contact us at{' '}
              <a href="mailto:privacy@northstar.app">privacy@northstar.app</a>
            </p>
          </section>

          <section className="legal-section">
            <h2>7. Cookies and Tracking</h2>
            <p>We use cookies and similar technologies to:</p>
            <ul>
              <li>Keep you logged in</li>
              <li>Remember your preferences</li>
              <li>Understand how you use our Service</li>
              <li>Improve our Service</li>
            </ul>
            <p>
              You can control cookies through your browser settings. Disabling cookies may affect
              Service functionality.
            </p>
          </section>

          <section className="legal-section">
            <h2>8. Analytics</h2>
            <p>
              We use PostHog for analytics to understand how users interact with our Service. This
              helps us improve the user experience. You can opt out of analytics tracking in your
              account settings.
            </p>
          </section>

          <section className="legal-section">
            <h2>9. Data Retention</h2>
            <p>
              We retain your information for as long as your account is active or as needed to
              provide services. We may retain certain information as required by law or for
              legitimate business purposes.
            </p>
            <p>
              When you delete your account, we will delete your personal information within 30 days,
              except for data we are required to retain.
            </p>
          </section>

          <section className="legal-section">
            <h2>10. International Transfers</h2>
            <p>
              Your information may be transferred to and processed in countries other than your own.
              We ensure appropriate safeguards are in place for such transfers.
            </p>
          </section>

          <section className="legal-section">
            <h2>11. Children&apos;s Privacy</h2>
            <p>
              Our Service is not intended for users under 18 years of age. We do not knowingly
              collect information from children under 18.
            </p>
          </section>

          <section className="legal-section">
            <h2>12. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will notify you of material
              changes via email or through the Service. Your continued use after changes constitutes
              acceptance.
            </p>
          </section>

          <section className="legal-section">
            <h2>13. Contact Us</h2>
            <p>For questions about this Privacy Policy or your data, contact us at:</p>
            <ul>
              <li>
                Email: <a href="mailto:privacy@northstar.app">privacy@northstar.app</a>
              </li>
            </ul>
          </section>
        </div>

        <div className="legal-page__footer">
          <Link to="/terms">Terms of Service</Link>
          <Link to="/disclaimer">Risk Disclaimer</Link>
          <Link to="/dashboard">Back to Dashboard</Link>
        </div>
      </div>
    </div>
  )
}
