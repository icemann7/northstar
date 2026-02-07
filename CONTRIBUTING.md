# Contributing to NORTHSTAR v2

Thank you for your interest in contributing to NORTHSTAR! This guide will help you get started.

## Table of Contents

- [Development Setup](#development-setup)
- [Code Style](#code-style)
- [Testing](#testing)
- [Pull Request Process](#pull-request-process)
- [Architecture Guidelines](#architecture-guidelines)

## Development Setup

### Prerequisites

- Node.js 18+ (recommended: 20.x)
- npm 9+
- Git

### Installation

```bash
# Clone the repository
git clone https://github.com/theRadicalSoftware/.northstar-v2.git
cd .northstar-v2

# Install dependencies
npm install

# Start development server
npm run dev
```

### Environment Variables

Create a `.env` file in the root directory:

```env
# Supabase (required)
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_anon_key

# Market Data APIs (optional - for development)
VITE_ALPHA_VANTAGE_KEY=your_key
VITE_POLYGON_KEY=your_key
```

**Important**: Never commit API keys or secrets to the repository.

## Code Style

We use ESLint and Prettier to maintain consistent code style.

### ESLint Rules

- `eslint:recommended`
- `plugin:react/recommended`
- `plugin:react-hooks/recommended`
- `plugin:jsx-a11y/recommended`

### Prettier Configuration

```json
{
  "semi": false,
  "singleQuote": true,
  "tabWidth": 2,
  "trailingComma": "es5"
}
```

### Running Linters

```bash
# Check for linting errors
npm run lint

# Auto-fix linting errors
npm run lint:fix

# Format code
npm run format
```

### Pre-commit Hooks

Husky and lint-staged automatically run on commit:
- ESLint fix on staged `.js` and `.jsx` files
- Prettier format on staged files

## Testing

### Test Framework

We use Vitest for unit and integration tests.

### Running Tests

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch

# Run specific test file
npm test -- src/services/alerts/AlertEngine.test.js
```

### Coverage Thresholds

| Category | Threshold |
|----------|-----------|
| Global   | 60%       |
| Financial Services | 85% |
| `src/services/paperTrading/**` | 85% |
| `src/services/brokers/**` | 85% |
| `src/services/alerts/**` | 80% |

### Writing Tests

```javascript
import { describe, it, expect, vi, beforeEach } from 'vitest'

describe('MyComponent', () => {
  beforeEach(() => {
    // Setup before each test
  })

  it('should do something specific', () => {
    // Arrange
    const input = 'test'

    // Act
    const result = myFunction(input)

    // Assert
    expect(result).toBe('expected')
  })
})
```

### Test File Naming

- Unit tests: `ComponentName.test.js` or `serviceName.test.js`
- Located next to the file being tested

## Pull Request Process

### 1. Create a Branch

```bash
# Feature branch
git checkout -b feature/my-feature

# Bug fix branch
git checkout -b fix/bug-description

# Refactor branch
git checkout -b refactor/description
```

### 2. Make Changes

- Write clear, focused commits
- Include tests for new features
- Update documentation as needed

### 3. Commit Messages

Follow conventional commit format:

```
type(scope): description

[optional body]

[optional footer]
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Adding or updating tests
- `chore`: Maintenance tasks

**Examples:**
```
feat(backtest): add Monte Carlo simulation

Implements Monte Carlo simulation for strategy robustness testing.
- Adds shuffle, bootstrap, and random start methods
- Includes progress callbacks for UI updates
- Adds confidence interval calculations
```

### 4. Create Pull Request

1. Push your branch to GitHub
2. Open a Pull Request against `main`
3. Fill out the PR template
4. Request review from maintainers

### 5. CI Checks

Your PR must pass:
- ESLint (no errors)
- Prettier formatting
- All tests passing
- Coverage thresholds met

### 6. Code Review

- Address reviewer feedback
- Keep discussions constructive
- Squash commits if requested

## Architecture Guidelines

### File Structure

```
src/
├── components/     # Reusable UI components
├── contexts/       # React Context providers
├── hooks/          # Custom React hooks
├── pages/          # Route-level components
├── services/       # Business logic (no React)
└── utils/          # Pure utility functions
```

### Component Guidelines

```jsx
// Use functional components
function MyComponent({ prop1, prop2 }) {
  // Hooks at the top
  const [state, setState] = useState(initialValue)
  const memoizedValue = useMemo(() => compute(state), [state])

  // Event handlers
  const handleClick = useCallback(() => {
    // ...
  }, [dependencies])

  // Render
  return (
    <div>
      {/* JSX */}
    </div>
  )
}
```

### Service Guidelines

```javascript
// Services should be pure JavaScript (no React)
// Export named functions, not default exports

export async function fetchData(params) {
  // Implementation
}

export function calculateMetrics(data) {
  // Implementation
}
```

### State Management

- **Local state**: `useState` for component-specific state
- **Complex state**: `useReducer` for complex state logic (see Backtest)
- **Shared state**: React Context for cross-component state
- **Server state**: Supabase with Context wrappers

### JSDoc Comments

Add JSDoc to all public functions:

```javascript
/**
 * Execute a paper trade
 * @param {Object} session - Active trading session
 * @param {string} symbol - Asset symbol (e.g., 'AAPL')
 * @param {Object} signal - Trading signal from strategy
 * @param {number} signal.size - Position size (0-1 for percent, >1 for shares)
 * @returns {Promise<Object>} Trade execution result
 * @throws {Error} If session is not active
 */
async function executeTrade(session, symbol, signal) {
  // Implementation
}
```

## Questions?

- Check existing issues and discussions
- Open a new issue for bugs or feature requests
- Join our Discord for real-time help

Thank you for contributing!
