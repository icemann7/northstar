# NORTHSTAR-v2 Development Workflow

## Default Feature Workflow (Happy Path)

Use this for any non-trivial change, backend or frontend:

### 1. `/plan`
Break feature into 2-6 small steps, each ending in "tests passing and committed".

### 2. `/tdd`
For each step:
- Write a failing unit/integration test
- Run tests
- Implement just enough code to go green
- Prefer integration-style tests that exercise real flows (e.g., API + DB or React component + state)

### 3. Agent: `code-reviewer`
After each logical chunk:
- Run review focused on correctness, readability, and API design
- Apply suggestions
- Re-run tests

### 4. `/coding-standards`
Normalize style: TS types, React patterns, error handling, naming, and comments.

### 5. `/e2e`
Add/refresh Playwright tests only for critical user journeys and edge flows.
- Keep them high-level (user-visible behavior, stable locators, isolated tests)

### 6. Agent: `doc-updater`
Update codemaps, architecture notes, and "how to run/tests" sections after meaningful changes.

### 7. Agent: `refactor-cleaner`
Once tests are green and docs updated:
- Remove dead code
- Consolidate duplicate logic
- Clarify boundaries

---

## When to Branch to Specialized Skills

### Architecture and Patterns

| Skill | When to Use |
|-------|-------------|
| `/backend-patterns` | Before adding/changing API endpoints, background jobs, or cross-cutting concerns (auth, logging, rate limiting) |
| `/frontend-patterns` | When touching complex React/Next.js screens, state management, or performance-sensitive components |
| `/postgres-patterns` | For schema changes, migrations, and non-trivial queries. Use before writing SQL or changing Supabase structure |

These typically run right after `/plan` and before `/tdd` for each area.

### Quality, Safety, and Failures

| Skill | When to Use |
|-------|-------------|
| `/security-review` | Any time you touch: auth, sessions, API inputs, webhooks, secrets, or data access rules. Run after implementation but before merging |
| Agent: `build-error-resolver` | When TypeScript/bundler fails or you hit opaque errors. Treat as focused loop: fix -> re-run build/tests -> continue |

---

## Mini-Loop Per Task

For each small task in your feature:

1. **Clarify design** (optional): `/backend-patterns` or `/frontend-patterns` or `/postgres-patterns`
2. **Red**: `/tdd` to write failing tests for that task
3. **Green**: Implement enough code to pass tests
4. **Refactor**: Agent: `refactor-cleaner` on the touched files
5. **Review**: Agent: `code-reviewer`, then `/coding-standards`
6. **Security** (if relevant): `/security-review`
7. **Update docs**: Agent: `doc-updater`
8. **Extend E2E** (as needed): `/e2e`

---

## NORTHSTAR-v2 Specific Recommendations

For backtesting/fintech work:

| Area | Primary Skills |
|------|----------------|
| Data models & simulation APIs | `/postgres-patterns` + `/backend-patterns` |
| Core numerics, risk checks, order routing | `/tdd` |
| User flows (define strategy -> run backtest -> inspect results -> save/share) | `/e2e` |
| Broker APIs, credentials, PII | `code-reviewer` + `/security-review` |

---

## Current Test Coverage

| Module | Tests | Coverage |
|--------|-------|----------|
| metrics.js | 186 | 98.69% statements |
| strategyCompiler.js | 70 | 96.42% statements |
| AuthContext.jsx | 34 | 99.05% statements |
| walkForward.js | 40 | 98.18% statements |
| factorAnalysis.js | 40 | 93.30% statements |
| riskParity.js | 87 | 98.62% statements |
| authGuards.js | 25 | High |
| audio.js | 26 | High |
| logger.js | 30 | High |
| **Total** | **538** | **97%+ statements** |

### Utility Module Tests (Added 2026-01-29)

The following utility modules have comprehensive test coverage:

- **authGuards.js** (25 tests) - Authentication and Supabase guards
- **audio.js** (26 tests) - Web Audio API notification sounds
- **logger.js** (30 tests) - Module-prefixed logging with safe error handling
