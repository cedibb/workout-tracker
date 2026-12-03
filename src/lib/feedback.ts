let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AudioCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtor) return null
  if (!audioContext || audioContext.state === 'closed') {
    audioContext = new AudioCtor()
  }
  return audioContext
}

/**
 * Unlocks the AudioContext while a user gesture is still active. Browsers block
 * audio that is only created after a timer expires, so this is called on start.
 */
export function prepareTimerAudio(): void {
  const context = getAudioContext()
  if (context && context.state === 'suspended') {
    void context.resume().catch(() => undefined)
  }
}

/** Short two-tone beep generated with WebAudio; no audio asset needed. */
export function playTimerSound(): void {
  const context = getAudioContext()
  if (!context) return
  void context.resume().catch(() => undefined)

  const now = context.currentTime
  const beep = (start: number, frequency: number) => {
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, now + start)
    gain.gain.exponentialRampToValueAtTime(0.25, now + start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + 0.22)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(now + start)
    oscillator.stop(now + start + 0.24)
  }

  beep(0, 880)
  beep(0.3, 1174)
}

export function vibrateRestComplete(): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  navigator.vibrate([200, 100, 200])
}

export function triggerRestComplete(soundEnabled: boolean, vibrationEnabled: boolean): void {
  if (soundEnabled) playTimerSound()
  if (vibrationEnabled) vibrateRestComplete()
}
