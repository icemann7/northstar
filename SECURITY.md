# Security Policy

## Reporting a Vulnerability

The NORTHSTAR team takes security seriously. We appreciate your efforts to responsibly disclose any security vulnerabilities you find.

**Please do NOT report security vulnerabilities through public GitHub issues.**

### How to Report

Email your findings to: **security@theradicalsoftware.com**

Please include:

- A description of the vulnerability
- Steps to reproduce the issue
- Potential impact assessment
- Any suggested remediation (optional)

### What to Expect

| Timeline | Action |
|----------|--------|
| **24 hours** | Acknowledgment of your report |
| **72 hours** | Initial assessment and severity classification |
| **7 days** | Status update with remediation plan |
| **30 days** | Target resolution for critical vulnerabilities |

### Scope

The following are in scope for security reports:

- Authentication and authorization bypasses
- Data exposure or leakage
- Cross-site scripting (XSS)
- Cross-site request forgery (CSRF)
- SQL injection or NoSQL injection
- Server-side request forgery (SSRF)
- Remote code execution
- Privilege escalation
- API key or secret exposure

### Out of Scope

- Denial of service (DoS/DDoS) attacks
- Social engineering attacks
- Issues in third-party dependencies (report these upstream)
- Issues requiring physical access to a device

### Safe Harbor

We consider security research conducted in accordance with this policy to be:

- Authorized and not subject to legal action
- Helpful and conducted in good faith
- Exempt from restrictions in our Terms of Service that would interfere with security research

We will not pursue civil or criminal action against researchers who follow this policy.

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.1.x   | Yes       |

## Security Best Practices for Contributors

- Never commit API keys, tokens, or secrets
- Use environment variables for all sensitive configuration
- Validate and sanitize all user inputs
- Follow the principle of least privilege for Supabase RLS policies
- Keep dependencies updated and audit regularly with `npm audit`
