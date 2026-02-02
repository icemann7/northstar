/**
 * FactorAnalysisChart Component Tests
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import FactorAnalysisChart from './FactorAnalysisChart'

// Mock the factorDataLoader module
vi.mock('../../services/backtest/factorDataLoader', () => ({
  getFactorDescriptions: () => ({
    MKT: { name: 'Market', description: 'Excess market return', interpretation: 'Market beta' },
    'Mkt-RF': { name: 'Market', description: 'Excess market return', interpretation: 'Market beta' },
    SMB: { name: 'Size', description: 'Small minus Big', interpretation: 'Size exposure' },
    HML: { name: 'Value', description: 'High minus Low', interpretation: 'Value exposure' }
  })
}))

// Mock factor analysis data - uses 'Mkt-RF' instead of 'MKT' to match real data
const mockFactorAnalysis = {
  model: 'FF3',
  modelName: 'Fama-French 3 Factor',
  factors: ['Mkt-RF', 'SMB', 'HML'],
  alpha: 0.0002,
  alphaAnnualized: 5.04,
  alphaTStat: 2.15,
  alphaPValue: 0.032,
  alphaSignificant: true,
  rSquared: 0.72,
  adjRSquared: 0.71,
  factorExposures: {
    'Mkt-RF': { beta: 1.12, tStat: 15.3, pValue: 0.0001, significant: true },
    SMB: { beta: 0.35, tStat: 3.2, pValue: 0.002, significant: true },
    HML: { beta: -0.18, tStat: -1.5, pValue: 0.14, significant: false }
  },
  attribution: {
    factors: {
      'Mkt-RF': {
        beta: 1.12,
        avgReturn: 0.05,
        contribution: 0.056,
        contributionAnnualized: 14.11
      },
      SMB: {
        beta: 0.35,
        avgReturn: 0.02,
        contribution: 0.007,
        contributionAnnualized: 1.76
      },
      HML: {
        beta: -0.18,
        avgReturn: 0.01,
        contribution: -0.0018,
        contributionAnnualized: -0.45
      }
    },
    alphaContribution: 0.02,
    alphaContributionAnnualized: 5.04,
    totalFactorContribution: 0.000243, // Daily contribution
    totalFactorContributionAnnualized: 15.42
  },
  riskContribution: {
    factorRisk: {
      'Mkt-RF': {
        beta: 1.12,
        factorVariance: 1.2,
        varianceContribution: 1.5,
        volatilityContribution: 12.5,
        percentageOfSystematicRisk: 75.0
      },
      SMB: {
        beta: 0.35,
        factorVariance: 0.8,
        varianceContribution: 0.1,
        volatilityContribution: 3.2,
        percentageOfSystematicRisk: 15.0
      },
      HML: {
        beta: -0.18,
        factorVariance: 0.6,
        varianceContribution: 0.02,
        volatilityContribution: 1.4,
        percentageOfSystematicRisk: 10.0
      }
    },
    totalSystematicVariance: 2.0,
    totalSystematicVolatility: 14.2,
    rSquared: 0.72,
    idiosyncraticRiskPercent: 28.0
  },
  interpretation: {
    insights: [
      'Strategy generates 5.0% annualized alpha (statistically significant).',
      'Moderate R² (72%) - factors explain about half of return variance.',
      'Significant factor exposures: Market (positive: 1.12), Size (positive: 0.35).'
    ],
    summary: 'Strategy has positive alpha with market and size exposure.'
  },
  n: 252,
  dateRange: { start: '2023-01-03', end: '2023-12-29' },
  observationCount: 252
}

// ============================================================================
// Rendering Tests
// ============================================================================

describe('FactorAnalysisChart', () => {
  describe('rendering', () => {
    it('renders without crashing', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      expect(screen.getByText('Factor Analysis')).toBeInTheDocument()
    })

    it('displays unavailable state when no data', () => {
      render(<FactorAnalysisChart factorAnalysis={null} />)
      expect(screen.getByText('Factor Analysis Unavailable')).toBeInTheDocument()
    })

    it('shows model name in subtitle', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      // The model name appears as "Fama-French 3 Factor Model"
      expect(screen.getByText(/Fama-French 3 Factor/)).toBeInTheDocument()
    })
  })

  // ============================================================================
  // Tab Navigation Tests
  // ============================================================================

  describe('tab navigation', () => {
    it('renders all three tabs', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      expect(screen.getByText('Exposures')).toBeInTheDocument()
      expect(screen.getByText('Attribution')).toBeInTheDocument()
      expect(screen.getByText('Risk')).toBeInTheDocument()
    })

    it('starts with exposures tab active', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      const exposuresBtn = screen.getByText('Exposures').closest('button')
      expect(exposuresBtn).toHaveClass('active')
    })

    it('switches to attribution tab on click', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      const attributionBtn = screen.getByText('Attribution').closest('button')
      fireEvent.click(attributionBtn)
      expect(attributionBtn).toHaveClass('active')
    })

    it('switches to risk tab on click', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      const riskBtn = screen.getByText('Risk').closest('button')
      fireEvent.click(riskBtn)
      expect(riskBtn).toHaveClass('active')
    })
  })

  // ============================================================================
  // Alpha Display Tests
  // ============================================================================

  describe('alpha display', () => {
    it('shows annualized alpha value with formatting', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      // Alpha is displayed as "+5.04%"
      expect(screen.getByText('+5.04%')).toBeInTheDocument()
    })

    it('shows R-squared value', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      // R-squared displayed as "72.0%"
      expect(screen.getByText('72.0%')).toBeInTheDocument()
    })

    it('shows t-stat with significance marker for significant alpha', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      // t-stat shows "t-stat: 2.15 **" for significant alpha
      expect(screen.getByText(/t-stat: 2\.15/)).toBeInTheDocument()
    })

    it('handles non-significant alpha', () => {
      const nonSigData = {
        ...mockFactorAnalysis,
        alphaSignificant: false,
        alphaPValue: 0.15,
        // Also make market factor non-significant to test label display
        factorExposures: {
          ...mockFactorAnalysis.factorExposures,
          'Mkt-RF': { beta: 1.12, tStat: 1.5, pValue: 0.15, significant: false }
        }
      }
      render(<FactorAnalysisChart factorAnalysis={nonSigData} />)
      // With non-significant alpha and market beta, "Not Significant" should appear
      const notSigLabels = screen.getAllByText('Not Significant')
      expect(notSigLabels.length).toBeGreaterThanOrEqual(1)
    })
  })

  // ============================================================================
  // Factor Exposures Tab Tests
  // ============================================================================

  describe('exposures tab', () => {
    it('displays factor betas with formatting', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      // Betas shown as "+1.120", "+0.350", "-0.180"
      expect(screen.getByText('+1.120')).toBeInTheDocument()
      expect(screen.getByText('+0.350')).toBeInTheDocument()
      expect(screen.getByText('-0.180')).toBeInTheDocument()
    })

    it('displays factor names', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      // Factor codes are shown
      expect(screen.getByText('Mkt-RF')).toBeInTheDocument()
      expect(screen.getByText('SMB')).toBeInTheDocument()
      expect(screen.getByText('HML')).toBeInTheDocument()
    })

    it('shows significance markers for significant factors', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      // Significant factors show "**"
      const markers = screen.getAllByText('**')
      expect(markers.length).toBeGreaterThanOrEqual(2)
    })

    it('shows factor exposures heading', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      expect(screen.getByText('Factor Exposures (Betas)')).toBeInTheDocument()
    })
  })

  // ============================================================================
  // Attribution Tab Tests
  // ============================================================================

  describe('attribution tab', () => {
    it('shows factor contributions when attribution tab is clicked', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      fireEvent.click(screen.getByText('Attribution'))

      // Should show annualized contributions like "+14.11%"
      expect(screen.getByText('+14.11%')).toBeInTheDocument()
    })

    it('shows alpha contribution section', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      fireEvent.click(screen.getByText('Attribution'))

      // Alpha is shown as a separate row - may appear multiple times in different contexts
      expect(screen.getByText('Alpha')).toBeInTheDocument()
      const alphaValues = screen.getAllByText('+5.04%')
      expect(alphaValues.length).toBeGreaterThanOrEqual(1)
    })

    it('shows total factor contribution', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      fireEvent.click(screen.getByText('Attribution'))

      expect(screen.getByText('Total Factor Contribution')).toBeInTheDocument()
    })

    it('shows return attribution heading', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      fireEvent.click(screen.getByText('Attribution'))

      expect(screen.getByText('Return Attribution (Annualized)')).toBeInTheDocument()
    })
  })

  // ============================================================================
  // Risk Tab Tests
  // ============================================================================

  describe('risk tab', () => {
    it('shows risk contribution percentages', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      fireEvent.click(screen.getByText('Risk'))

      // MKT risk contribution is 75.0% - may appear multiple times
      const riskValues = screen.getAllByText('75.0%')
      expect(riskValues.length).toBeGreaterThanOrEqual(1)
    })

    it('shows idiosyncratic risk', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      fireEvent.click(screen.getByText('Risk'))

      // Idiosyncratic risk is 28.0% - may appear multiple times
      const idioRiskValues = screen.getAllByText('28.0%')
      expect(idioRiskValues.length).toBeGreaterThanOrEqual(1)
    })

    it('shows risk contribution heading', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      fireEvent.click(screen.getByText('Risk'))

      expect(screen.getByText('Risk Contribution by Factor')).toBeInTheDocument()
    })

    it('shows unexplained risk label', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)
      fireEvent.click(screen.getByText('Risk'))

      expect(screen.getByText('Idiosyncratic (Unexplained)')).toBeInTheDocument()
    })
  })

  // ============================================================================
  // Interpretation Tests
  // ============================================================================

  describe('interpretation', () => {
    it('displays interpretation section', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)

      expect(screen.getByText('Interpretation')).toBeInTheDocument()
    })

    it('shows interpretation summary', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)

      expect(screen.getByText('Strategy has positive alpha with market and size exposure.')).toBeInTheDocument()
    })
  })

  // ============================================================================
  // Edge Cases
  // ============================================================================

  describe('edge cases', () => {
    it('handles missing attribution data', () => {
      const dataWithoutAttribution = {
        ...mockFactorAnalysis,
        attribution: null
      }
      render(<FactorAnalysisChart factorAnalysis={dataWithoutAttribution} />)
      fireEvent.click(screen.getByText('Attribution'))

      // Should not crash - component still renders
      expect(screen.getByText('Factor Analysis')).toBeInTheDocument()
    })

    it('handles missing risk contribution data', () => {
      const dataWithoutRisk = {
        ...mockFactorAnalysis,
        riskContribution: null
      }
      render(<FactorAnalysisChart factorAnalysis={dataWithoutRisk} />)
      fireEvent.click(screen.getByText('Risk'))

      // Should not crash - component still renders
      expect(screen.getByText('Factor Analysis')).toBeInTheDocument()
    })

    it('handles error in factor analysis', () => {
      const errorData = {
        error: 'No factor data available',
        model: 'FF3'
      }
      render(<FactorAnalysisChart factorAnalysis={errorData} />)

      // Shows error message
      expect(screen.getByText('No factor data available')).toBeInTheDocument()
    })

    it('handles negative alpha', () => {
      const negativeAlphaData = {
        ...mockFactorAnalysis,
        alphaAnnualized: -3.50,
        alphaSignificant: true
      }
      render(<FactorAnalysisChart factorAnalysis={negativeAlphaData} />)

      // Shows negative alpha as "-3.50%"
      expect(screen.getByText('-3.50%')).toBeInTheDocument()
    })

    it('handles missing interpretation gracefully', () => {
      const noInterpData = {
        ...mockFactorAnalysis,
        interpretation: null
      }
      render(<FactorAnalysisChart factorAnalysis={noInterpData} />)

      // Should not crash and should not show interpretation section
      expect(screen.getByText('Factor Analysis')).toBeInTheDocument()
      expect(screen.queryByText('Interpretation')).not.toBeInTheDocument()
    })

    it('allows custom title', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} title="Custom Factor Title" />)

      expect(screen.getByText('Custom Factor Title')).toBeInTheDocument()
    })

    it('can hide risk attribution', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} showRiskAttribution={false} />)

      // Risk tab should not be present
      expect(screen.queryByText('Risk')).not.toBeInTheDocument()
    })

    it('can hide interpretation', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} showInterpretation={false} />)

      // Interpretation section should not be present
      expect(screen.queryByText('Interpretation')).not.toBeInTheDocument()
    })
  })

  // ============================================================================
  // Interaction Tests
  // ============================================================================

  describe('interactions', () => {
    it('expands factor details on click', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)

      // Click on a factor row to expand it
      const mktRow = screen.getByText('Mkt-RF').closest('.exposure-row')
      fireEvent.click(mktRow)

      // Should show expanded details with t-stat and p-value info
      expect(screen.getByText(/t-stat: 15\.30/)).toBeInTheDocument()
    })

    it('collapses factor details on second click', () => {
      render(<FactorAnalysisChart factorAnalysis={mockFactorAnalysis} />)

      // Click to expand
      const mktRow = screen.getByText('Mkt-RF').closest('.exposure-row')
      fireEvent.click(mktRow)

      // Click again to collapse
      fireEvent.click(mktRow)

      // Expanded t-stat info should be gone (the main metric row still shows it differently)
      expect(screen.queryByText(/p-value:/)).not.toBeInTheDocument()
    })
  })
})
