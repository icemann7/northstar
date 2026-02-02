/**
 * Audio Utility
 * Centralized audio generation for notifications and alerts
 */

/**
 * Frequency mapping for different priority levels
 */
const FREQUENCIES = {
  low: 440,      // A4
  medium: 523,   // C5
  high: 659,     // E5
  urgent: 880    // A5
}

/**
 * Plays a notification sound based on priority level
 * @param {string} priority - Priority level: 'low', 'medium', 'high', 'urgent'
 * @param {number} duration - Sound duration in seconds (default: 0.3)
 * @param {number} volume - Volume level 0-1 (default: 0.1)
 */
export function playNotificationSound(priority = 'medium', duration = 0.3, volume = 0.1) {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) {
      console.warn('[Audio] Web Audio API not supported')
      return
    }

    const audioContext = new AudioContextClass()
    const oscillator = audioContext.createOscillator()
    const gainNode = audioContext.createGain()

    oscillator.connect(gainNode)
    gainNode.connect(audioContext.destination)

    // Set frequency based on priority
    oscillator.frequency.value = FREQUENCIES[priority] || FREQUENCIES.medium
    oscillator.type = 'sine'

    // Set volume with fade out
    gainNode.gain.setValueAtTime(volume, audioContext.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration)

    // Play sound
    oscillator.start(audioContext.currentTime)
    oscillator.stop(audioContext.currentTime + duration)

    // Clean up AudioContext after sound ends to prevent memory leak
    oscillator.onended = () => {
      audioContext.close().catch(() => {
        // Ignore close errors (context may already be closed)
      })
    }
  } catch (error) {
    console.warn('[Audio] Failed to play notification sound:', error)
  }
}

/**
 * Plays a test sound to verify audio is working
 * @param {string} priority - Priority level to test
 */
export function playTestSound(priority = 'medium') {
  playNotificationSound(priority, 0.3, 0.1)
}
