/**
 * Futures Pricing and Contract Specifications Service
 *
 * Handles futures contract calculations, roll-over logic, and margin requirements.
 */

/**
 * Common futures contract specifications
 */
export const FUTURES_CONTRACTS = {
  // Equity Index Futures
  ES: {
    name: 'E-mini S&P 500',
    exchange: 'CME',
    symbol: 'ES',
    underlying: 'S&P 500 Index',
    multiplier: 50,
    tickSize: 0.25,
    tickValue: 12.5,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['H', 'M', 'U', 'Z'], // Mar, Jun, Sep, Dec
    marginInitial: 12650,
    marginMaintenance: 11500,
    settlementType: 'cash',
  },
  NQ: {
    name: 'E-mini NASDAQ-100',
    exchange: 'CME',
    symbol: 'NQ',
    underlying: 'NASDAQ-100 Index',
    multiplier: 20,
    tickSize: 0.25,
    tickValue: 5.0,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['H', 'M', 'U', 'Z'],
    marginInitial: 17600,
    marginMaintenance: 16000,
    settlementType: 'cash',
  },
  YM: {
    name: 'E-mini Dow',
    exchange: 'CBOT',
    symbol: 'YM',
    underlying: 'Dow Jones Industrial Average',
    multiplier: 5,
    tickSize: 1,
    tickValue: 5.0,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['H', 'M', 'U', 'Z'],
    marginInitial: 9350,
    marginMaintenance: 8500,
    settlementType: 'cash',
  },
  RTY: {
    name: 'E-mini Russell 2000',
    exchange: 'CME',
    symbol: 'RTY',
    underlying: 'Russell 2000 Index',
    multiplier: 50,
    tickSize: 0.1,
    tickValue: 5.0,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['H', 'M', 'U', 'Z'],
    marginInitial: 7150,
    marginMaintenance: 6500,
    settlementType: 'cash',
  },

  // Commodity Futures
  CL: {
    name: 'Crude Oil',
    exchange: 'NYMEX',
    symbol: 'CL',
    underlying: 'West Texas Intermediate Crude',
    multiplier: 1000,
    tickSize: 0.01,
    tickValue: 10.0,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['F', 'G', 'H', 'J', 'K', 'M', 'N', 'Q', 'U', 'V', 'X', 'Z'], // All months
    marginInitial: 6160,
    marginMaintenance: 5600,
    settlementType: 'physical',
    unit: 'barrels',
  },
  GC: {
    name: 'Gold',
    exchange: 'COMEX',
    symbol: 'GC',
    underlying: 'Gold',
    multiplier: 100,
    tickSize: 0.1,
    tickValue: 10.0,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['G', 'J', 'M', 'Q', 'V', 'Z'], // Feb, Apr, Jun, Aug, Oct, Dec
    marginInitial: 10450,
    marginMaintenance: 9500,
    settlementType: 'physical',
    unit: 'troy ounces',
  },
  SI: {
    name: 'Silver',
    exchange: 'COMEX',
    symbol: 'SI',
    underlying: 'Silver',
    multiplier: 5000,
    tickSize: 0.005,
    tickValue: 25.0,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['H', 'K', 'N', 'U', 'Z'], // Mar, May, Jul, Sep, Dec
    marginInitial: 9900,
    marginMaintenance: 9000,
    settlementType: 'physical',
    unit: 'troy ounces',
  },
  NG: {
    name: 'Natural Gas',
    exchange: 'NYMEX',
    symbol: 'NG',
    underlying: 'Henry Hub Natural Gas',
    multiplier: 10000,
    tickSize: 0.001,
    tickValue: 10.0,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['F', 'G', 'H', 'J', 'K', 'M', 'N', 'Q', 'U', 'V', 'X', 'Z'],
    marginInitial: 2970,
    marginMaintenance: 2700,
    settlementType: 'physical',
    unit: 'MMBtu',
  },

  // Agricultural Futures
  ZC: {
    name: 'Corn',
    exchange: 'CBOT',
    symbol: 'ZC',
    underlying: 'Corn',
    multiplier: 5000,
    tickSize: 0.25,
    tickValue: 12.5,
    tradingHours: '19:00-07:45, 08:30-13:20 CT',
    expirationMonths: ['H', 'K', 'N', 'U', 'Z'], // Mar, May, Jul, Sep, Dec
    marginInitial: 1650,
    marginMaintenance: 1500,
    settlementType: 'physical',
    unit: 'bushels',
  },
  ZS: {
    name: 'Soybeans',
    exchange: 'CBOT',
    symbol: 'ZS',
    underlying: 'Soybeans',
    multiplier: 5000,
    tickSize: 0.25,
    tickValue: 12.5,
    tradingHours: '19:00-07:45, 08:30-13:20 CT',
    expirationMonths: ['F', 'H', 'K', 'N', 'Q', 'U', 'X'], // Jan, Mar, May, Jul, Aug, Sep, Nov
    marginInitial: 2200,
    marginMaintenance: 2000,
    settlementType: 'physical',
    unit: 'bushels',
  },
  ZW: {
    name: 'Wheat',
    exchange: 'CBOT',
    symbol: 'ZW',
    underlying: 'Chicago SRW Wheat',
    multiplier: 5000,
    tickSize: 0.25,
    tickValue: 12.5,
    tradingHours: '19:00-07:45, 08:30-13:20 CT',
    expirationMonths: ['H', 'K', 'N', 'U', 'Z'],
    marginInitial: 1815,
    marginMaintenance: 1650,
    settlementType: 'physical',
    unit: 'bushels',
  },

  // Currency Futures
  _6E: {
    name: 'Euro FX',
    exchange: 'CME',
    symbol: '6E',
    underlying: 'Euro/US Dollar',
    multiplier: 125000,
    tickSize: 0.00005,
    tickValue: 6.25,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['H', 'M', 'U', 'Z'],
    marginInitial: 2420,
    marginMaintenance: 2200,
    settlementType: 'physical',
    unit: 'euros',
  },
  _6J: {
    name: 'Japanese Yen',
    exchange: 'CME',
    symbol: '6J',
    underlying: 'Japanese Yen/US Dollar',
    multiplier: 12500000,
    tickSize: 0.0000005,
    tickValue: 6.25,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['H', 'M', 'U', 'Z'],
    marginInitial: 3300,
    marginMaintenance: 3000,
    settlementType: 'physical',
    unit: 'yen',
  },

  // Interest Rate Futures
  ZN: {
    name: '10-Year T-Note',
    exchange: 'CBOT',
    symbol: 'ZN',
    underlying: '10-Year US Treasury Note',
    multiplier: 1000,
    tickSize: 0.015625, // 1/64 point
    tickValue: 15.625,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['H', 'M', 'U', 'Z'],
    marginInitial: 2200,
    marginMaintenance: 2000,
    settlementType: 'physical',
    unit: 'face value',
  },
  ZB: {
    name: 'T-Bond',
    exchange: 'CBOT',
    symbol: 'ZB',
    underlying: '30-Year US Treasury Bond',
    multiplier: 1000,
    tickSize: 0.03125, // 1/32 point
    tickValue: 31.25,
    tradingHours: '17:00-16:00 CT (Sun-Fri)',
    expirationMonths: ['H', 'M', 'U', 'Z'],
    marginInitial: 4290,
    marginMaintenance: 3900,
    settlementType: 'physical',
    unit: 'face value',
  },
}

/**
 * Month code mapping
 */
export const MONTH_CODES = {
  F: { month: 1, name: 'January' },
  G: { month: 2, name: 'February' },
  H: { month: 3, name: 'March' },
  J: { month: 4, name: 'April' },
  K: { month: 5, name: 'May' },
  M: { month: 6, name: 'June' },
  N: { month: 7, name: 'July' },
  Q: { month: 8, name: 'August' },
  U: { month: 9, name: 'September' },
  V: { month: 10, name: 'October' },
  X: { month: 11, name: 'November' },
  Z: { month: 12, name: 'December' },
}

/**
 * Get month code from month number
 */
export function getMonthCode(month) {
  const codes = Object.entries(MONTH_CODES)
  const entry = codes.find(([, data]) => data.month === month)
  return entry ? entry[0] : null
}

/**
 * Parse futures symbol to extract contract info
 * e.g., "ESH24" -> { root: "ES", monthCode: "H", year: 2024 }
 */
export function parseFuturesSymbol(symbol) {
  const match = symbol.match(/^([A-Z0-9]+)([FGHJKMNQUVXZ])(\d{1,2})$/)
  if (!match) return null

  const [, root, monthCode, yearDigits] = match
  const currentYear = new Date().getFullYear()
  const currentCentury = Math.floor(currentYear / 100) * 100

  let year = parseInt(yearDigits)
  if (yearDigits.length === 1) {
    year = currentCentury + year
    // Handle wrap-around for single digit years
    if (year < currentYear - 5) {
      year += 10
    }
  } else {
    year = currentCentury + year
    if (year < currentYear - 50) {
      year += 100
    }
  }

  return {
    root,
    monthCode,
    month: MONTH_CODES[monthCode]?.month,
    monthName: MONTH_CODES[monthCode]?.name,
    year,
    fullSymbol: symbol,
  }
}

/**
 * Generate futures symbol from components
 */
export function buildFuturesSymbol(root, month, year) {
  const monthCode = typeof month === 'number' ? getMonthCode(month) : month
  const yearDigit = year % 10 // Single digit year
  return `${root}${monthCode}${yearDigit}`
}

/**
 * Calculate theoretical futures price using cost-of-carry model
 *
 * @param {number} spotPrice - Current spot price
 * @param {number} riskFreeRate - Annual risk-free rate
 * @param {number} dividendYield - Annual dividend yield (for equity)
 * @param {number} storageCost - Annual storage cost rate (for commodities)
 * @param {number} daysToExpiry - Days until contract expiration
 * @returns {number} Theoretical futures price
 */
export function calculateTheoreticalPrice(
  spotPrice,
  riskFreeRate,
  dividendYield = 0,
  storageCost = 0,
  daysToExpiry
) {
  const T = daysToExpiry / 365
  // F = S * e^((r - d + c) * T)
  return spotPrice * Math.exp((riskFreeRate - dividendYield + storageCost) * T)
}

/**
 * Calculate basis (difference between futures and spot price)
 */
export function calculateBasis(futuresPrice, spotPrice) {
  return futuresPrice - spotPrice
}

/**
 * Calculate basis in percentage terms
 */
export function calculateBasisPercent(futuresPrice, spotPrice) {
  return ((futuresPrice - spotPrice) / spotPrice) * 100
}

/**
 * Calculate annualized implied yield from futures price
 */
export function calculateImpliedYield(futuresPrice, spotPrice, daysToExpiry) {
  if (daysToExpiry <= 0) return 0
  const T = daysToExpiry / 365
  return Math.log(futuresPrice / spotPrice) / T
}

/**
 * Calculate P&L for a futures position
 *
 * @param {string} position - 'long' or 'short'
 * @param {number} entryPrice - Entry price
 * @param {number} currentPrice - Current price
 * @param {number} contracts - Number of contracts
 * @param {number} multiplier - Contract multiplier
 * @returns {number} P&L in dollars
 */
export function calculateFuturesPnL(position, entryPrice, currentPrice, contracts, multiplier) {
  const priceChange = currentPrice - entryPrice
  const direction = position === 'long' ? 1 : -1
  return priceChange * contracts * multiplier * direction
}

/**
 * Calculate margin requirement for a position
 */
export function calculateMarginRequired(symbol, contracts, isInitial = true) {
  const contract = FUTURES_CONTRACTS[symbol]
  if (!contract) return null

  const marginRate = isInitial ? contract.marginInitial : contract.marginMaintenance
  return marginRate * contracts
}

/**
 * Calculate position value (notional)
 */
export function calculateNotionalValue(price, contracts, multiplier) {
  return price * contracts * multiplier
}

/**
 * Calculate number of ticks between two prices
 */
export function calculateTicks(price1, price2, tickSize) {
  return Math.round((price2 - price1) / tickSize)
}

/**
 * Calculate P&L in ticks
 */
export function calculateTickPnL(ticks, tickValue, contracts) {
  return ticks * tickValue * contracts
}

/**
 * Get next expiration date for a contract
 *
 * @param {string} symbol - Contract symbol (e.g., 'ES')
 * @param {Date} fromDate - Starting date
 * @returns {Object} Next expiration info
 */
export function getNextExpiration(symbol, fromDate = new Date()) {
  const contract = FUTURES_CONTRACTS[symbol]
  if (!contract) return null

  const currentMonth = fromDate.getMonth() + 1
  const currentYear = fromDate.getFullYear()

  // Find next available expiration month
  const availableMonths = contract.expirationMonths.map(code => MONTH_CODES[code].month)

  let nextMonth = availableMonths.find(m => m > currentMonth)
  let nextYear = currentYear

  if (!nextMonth) {
    // Wrap to next year
    nextMonth = availableMonths[0]
    nextYear = currentYear + 1
  }

  // Calculate expiration date (typically 3rd Friday of the month)
  const expirationDate = getThirdFriday(nextYear, nextMonth)

  return {
    symbol: buildFuturesSymbol(symbol, nextMonth, nextYear),
    month: nextMonth,
    monthCode: getMonthCode(nextMonth),
    year: nextYear,
    expirationDate,
    daysToExpiry: Math.ceil((expirationDate - fromDate) / (1000 * 60 * 60 * 24)),
  }
}

/**
 * Get third Friday of a month (common expiration day)
 */
function getThirdFriday(year, month) {
  const firstDay = new Date(year, month - 1, 1)
  const dayOfWeek = firstDay.getDay()

  // Find first Friday
  let firstFriday = 1 + ((5 - dayOfWeek + 7) % 7)
  if (firstFriday <= 0) firstFriday += 7

  // Third Friday
  const thirdFriday = firstFriday + 14

  return new Date(year, month - 1, thirdFriday)
}

/**
 * Get the roll date for a contract (typically before expiration)
 */
export function getRollDate(expirationDate, rollDaysBefore = 3) {
  const rollDate = new Date(expirationDate)
  rollDate.setDate(rollDate.getDate() - rollDaysBefore)
  return rollDate
}

/**
 * Generate continuous contract data by rolling futures
 *
 * @param {Array} frontMonthData - Array of {date, price, symbol} for front month
 * @param {Array} backMonthData - Array of {date, price, symbol} for back month
 * @param {Date} rollDate - Date to roll from front to back
 * @param {string} adjustmentMethod - 'ratio' or 'difference'
 * @returns {Array} Adjusted continuous contract data
 */
export function createContinuousContract(
  frontMonthData,
  backMonthData,
  rollDate,
  adjustmentMethod = 'ratio'
) {
  const rollTimestamp = rollDate.getTime()

  // Find prices at roll date for adjustment
  const frontAtRoll = frontMonthData.find(d => new Date(d.date).getTime() >= rollTimestamp)
  const backAtRoll = backMonthData.find(d => new Date(d.date).getTime() >= rollTimestamp)

  if (!frontAtRoll || !backAtRoll) {
    throw new Error('Cannot find prices at roll date')
  }

  let adjustment
  if (adjustmentMethod === 'ratio') {
    adjustment = backAtRoll.price / frontAtRoll.price
  } else {
    adjustment = backAtRoll.price - frontAtRoll.price
  }

  const continuousData = []

  // Front month data (before roll) - adjusted
  for (const point of frontMonthData) {
    const pointDate = new Date(point.date)
    if (pointDate < rollDate) {
      const adjustedPrice =
        adjustmentMethod === 'ratio' ? point.price * adjustment : point.price + adjustment

      continuousData.push({
        date: point.date,
        price: adjustedPrice,
        originalPrice: point.price,
        symbol: point.symbol,
        adjusted: true,
      })
    }
  }

  // Back month data (after roll) - unadjusted
  for (const point of backMonthData) {
    const pointDate = new Date(point.date)
    if (pointDate >= rollDate) {
      continuousData.push({
        date: point.date,
        price: point.price,
        originalPrice: point.price,
        symbol: point.symbol,
        adjusted: false,
      })
    }
  }

  // Sort by date
  continuousData.sort((a, b) => new Date(a.date) - new Date(b.date))

  return continuousData
}

/**
 * Analyze a futures position
 */
export function analyzePosition(symbol, position, entryPrice, currentPrice, contracts) {
  const contract = FUTURES_CONTRACTS[symbol]
  if (!contract) return null

  const pnl = calculateFuturesPnL(
    position,
    entryPrice,
    currentPrice,
    contracts,
    contract.multiplier
  )
  const notional = calculateNotionalValue(currentPrice, contracts, contract.multiplier)
  const marginRequired = calculateMarginRequired(symbol, contracts, true)
  const ticks = calculateTicks(entryPrice, currentPrice, contract.tickSize)
  const _tickPnl = calculateTickPnL(ticks, contract.tickValue, contracts)

  return {
    symbol,
    contractName: contract.name,
    position,
    entryPrice,
    currentPrice,
    contracts,
    pnl: Number(pnl.toFixed(2)),
    pnlPercent: Number(((pnl / marginRequired) * 100).toFixed(2)),
    notionalValue: Number(notional.toFixed(2)),
    marginRequired: Number(marginRequired.toFixed(2)),
    leverage: Number((notional / marginRequired).toFixed(1)),
    ticks,
    tickValue: contract.tickValue,
    multiplier: contract.multiplier,
  }
}

export default {
  FUTURES_CONTRACTS,
  MONTH_CODES,
  parseFuturesSymbol,
  buildFuturesSymbol,
  calculateTheoreticalPrice,
  calculateBasis,
  calculateBasisPercent,
  calculateImpliedYield,
  calculateFuturesPnL,
  calculateMarginRequired,
  calculateNotionalValue,
  calculateTicks,
  calculateTickPnL,
  getNextExpiration,
  getRollDate,
  createContinuousContract,
  analyzePosition,
}
