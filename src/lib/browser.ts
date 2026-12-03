export type BrowserKind = 'brave' | 'firefox' | 'safari' | 'chromium' | 'other'

interface BraveNavigator extends Navigator {
  brave?: { isBrave?: () => Promise<boolean> }
}

/**
 * Brave reports a Chrome user agent, so `navigator.brave.isBrave()` is the only
 * reliable signal. Everything else falls back to the user-agent string.
 */
export async function detectBrowser(): Promise<BrowserKind> {
  if (typeof navigator === 'undefined') return 'other'

  const brave = (navigator as BraveNavigator).brave
  if (typeof brave?.isBrave === 'function') {
    try {
      if (await brave.isBrave()) return 'brave'
    } catch {
      // Ignore and fall through to the user agent.
    }
  }

  const ua = navigator.userAgent
  if (/Firefox\/|FxiOS\//.test(ua)) return 'firefox'
  if (/Edg\/|EdgA\/|OPR\/|SamsungBrowser\//.test(ua)) return 'chromium'
  if (/Chrome\/|Chromium\//.test(ua)) return 'chromium'
  if (/Safari\//.test(ua)) return 'safari'
  return 'other'
}

export const BROWSER_LABELS: Record<BrowserKind, string> = {
  brave: 'Brave',
  firefox: 'Firefox',
  safari: 'Safari',
  chromium: 'Chromium-based browser',
  other: 'This browser',
}
