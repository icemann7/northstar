/**
 * Audio Utility Tests
 * Tests for audio notification functions
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { playNotificationSound, playTestSound } from './audio'

describe('audio', () => {
  let mockOscillator
  let mockGainNode
  let mockAudioContext
  let originalAudioContext
  let originalWebkitAudioContext

  beforeEach(() => {
    // Save original values
    originalAudioContext = window.AudioContext
    originalWebkitAudioContext = window.webkitAudioContext

    // Create mock oscillator
    mockOscillator = {
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      frequency: { value: 0 },
      type: '',
      onended: null
    }

    // Create mock gain node
    mockGainNode = {
      connect: vi.fn(),
      gain: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn()
      }
    }

    // Create mock AudioContext
    mockAudioContext = {
      createOscillator: vi.fn(() => mockOscillator),
      createGain: vi.fn(() => mockGainNode),
      destination: {},
      currentTime: 0,
      close: vi.fn().mockResolvedValue(undefined)
    }

    // Mock window.AudioContext as a class
    window.AudioContext = class MockAudioContext {
      constructor() {
        Object.assign(this, mockAudioContext)
        return mockAudioContext
      }
    }
    window.webkitAudioContext = undefined
  })

  afterEach(() => {
    // Restore original values
    window.AudioContext = originalAudioContext
    window.webkitAudioContext = originalWebkitAudioContext
    vi.restoreAllMocks()
  })

  describe('playNotificationSound', () => {
    it('should create AudioContext and play sound with default parameters', () => {
      playNotificationSound()

      expect(mockAudioContext.createOscillator).toHaveBeenCalled()
      expect(mockAudioContext.createGain).toHaveBeenCalled()
    })

    it('should connect oscillator to gain node and destination', () => {
      playNotificationSound()

      expect(mockOscillator.connect).toHaveBeenCalledWith(mockGainNode)
      expect(mockGainNode.connect).toHaveBeenCalledWith(mockAudioContext.destination)
    })

    it('should set correct frequency for "low" priority (440 Hz - A4)', () => {
      playNotificationSound('low')

      expect(mockOscillator.frequency.value).toBe(440)
    })

    it('should set correct frequency for "medium" priority (523 Hz - C5)', () => {
      playNotificationSound('medium')

      expect(mockOscillator.frequency.value).toBe(523)
    })

    it('should set correct frequency for "high" priority (659 Hz - E5)', () => {
      playNotificationSound('high')

      expect(mockOscillator.frequency.value).toBe(659)
    })

    it('should set correct frequency for "urgent" priority (880 Hz - A5)', () => {
      playNotificationSound('urgent')

      expect(mockOscillator.frequency.value).toBe(880)
    })

    it('should use medium frequency for unknown priority', () => {
      playNotificationSound('unknown')

      expect(mockOscillator.frequency.value).toBe(523) // medium frequency
    })

    it('should use medium frequency when no priority provided', () => {
      playNotificationSound()

      expect(mockOscillator.frequency.value).toBe(523)
    })

    it('should set oscillator type to sine wave', () => {
      playNotificationSound()

      expect(mockOscillator.type).toBe('sine')
    })

    it('should set volume with fade out effect', () => {
      playNotificationSound('medium', 0.3, 0.1)

      expect(mockGainNode.gain.setValueAtTime).toHaveBeenCalledWith(0.1, 0)
      expect(mockGainNode.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.01, 0.3)
    })

    it('should use custom duration parameter', () => {
      playNotificationSound('medium', 0.5, 0.1)

      expect(mockGainNode.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.01, 0.5)
      expect(mockOscillator.stop).toHaveBeenCalledWith(0.5)
    })

    it('should use custom volume parameter', () => {
      playNotificationSound('medium', 0.3, 0.5)

      expect(mockGainNode.gain.setValueAtTime).toHaveBeenCalledWith(0.5, 0)
    })

    it('should start and stop oscillator with correct timing', () => {
      playNotificationSound('medium', 0.3)

      expect(mockOscillator.start).toHaveBeenCalledWith(0)
      expect(mockOscillator.stop).toHaveBeenCalledWith(0.3)
    })

    it('should set onended handler for AudioContext cleanup', () => {
      playNotificationSound()

      expect(mockOscillator.onended).toBeInstanceOf(Function)
    })

    it('should close AudioContext when sound ends', () => {
      playNotificationSound()

      // Simulate sound ending
      mockOscillator.onended()

      expect(mockAudioContext.close).toHaveBeenCalled()
    })

    it('should handle AudioContext close errors gracefully', async () => {
      mockAudioContext.close.mockRejectedValue(new Error('Already closed'))

      playNotificationSound()

      // onended should not throw even when close fails
      expect(() => mockOscillator.onended()).not.toThrow()
    })

    it('should use webkitAudioContext as fallback', () => {
      window.AudioContext = undefined
      window.webkitAudioContext = class MockWebkitAudioContext {
        constructor() {
          Object.assign(this, mockAudioContext)
          return mockAudioContext
        }
      }

      playNotificationSound()

      expect(mockAudioContext.createOscillator).toHaveBeenCalled()
    })

    it('should warn and return if Web Audio API is not supported', () => {
      window.AudioContext = undefined
      window.webkitAudioContext = undefined
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      playNotificationSound()

      expect(consoleWarnSpy).toHaveBeenCalledWith('[Audio] Web Audio API not supported')
    })

    it('should catch and warn on AudioContext creation error', () => {
      window.AudioContext = class {
        constructor() {
          throw new Error('AudioContext creation failed')
        }
      }
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      playNotificationSound()

      expect(consoleWarnSpy).toHaveBeenCalledWith(
        '[Audio] Failed to play notification sound:',
        expect.any(Error)
      )
    })

    it('should catch and warn on oscillator connection error', () => {
      mockOscillator.connect.mockImplementation(() => {
        throw new Error('Connection failed')
      })
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      playNotificationSound()

      expect(consoleWarnSpy).toHaveBeenCalledWith(
        '[Audio] Failed to play notification sound:',
        expect.any(Error)
      )
    })
  })

  describe('playTestSound', () => {
    it('should call playNotificationSound with default parameters', () => {
      playTestSound()

      expect(mockOscillator.frequency.value).toBe(523) // medium
    })

    it('should call playNotificationSound with specified priority', () => {
      playTestSound('high')

      expect(mockOscillator.frequency.value).toBe(659) // high
    })

    it('should call playNotificationSound with urgent priority', () => {
      playTestSound('urgent')

      expect(mockOscillator.frequency.value).toBe(880) // urgent
    })

    it('should use default duration and volume from playNotificationSound', () => {
      playTestSound('medium')

      // Default duration is 0.3, volume is 0.1
      expect(mockGainNode.gain.setValueAtTime).toHaveBeenCalledWith(0.1, 0)
      expect(mockOscillator.stop).toHaveBeenCalledWith(0.3)
    })
  })

  describe('FREQUENCIES constant behavior', () => {
    it('should have distinct frequencies for all priority levels', () => {
      const frequencies = []

      playNotificationSound('low')
      frequencies.push(mockOscillator.frequency.value)

      playNotificationSound('medium')
      frequencies.push(mockOscillator.frequency.value)

      playNotificationSound('high')
      frequencies.push(mockOscillator.frequency.value)

      playNotificationSound('urgent')
      frequencies.push(mockOscillator.frequency.value)

      // Check all are distinct
      const uniqueFreqs = new Set(frequencies)
      expect(uniqueFreqs.size).toBe(4)
    })

    it('should have frequencies in ascending order by priority', () => {
      const freqs = []

      playNotificationSound('low')
      freqs.push(mockOscillator.frequency.value)

      playNotificationSound('medium')
      freqs.push(mockOscillator.frequency.value)

      playNotificationSound('high')
      freqs.push(mockOscillator.frequency.value)

      playNotificationSound('urgent')
      freqs.push(mockOscillator.frequency.value)

      expect(freqs[0]).toBeLessThan(freqs[1])
      expect(freqs[1]).toBeLessThan(freqs[2])
      expect(freqs[2]).toBeLessThan(freqs[3])
    })
  })
})
