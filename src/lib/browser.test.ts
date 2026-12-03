import { afterEach, describe, expect, it } from 'vitest'

import { detectBrowser } from './browser'

const CHROME_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const BRAVE_UA = CHROME_UA.replace('Chrome/', 'HeadlessChrome/')
const FIREFOX_UA = 'Mozilla/5.0 (X11; Linux x86_64; rv:141.0) Gecko/20100101 Firefox/141.0'
const SAFARI_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
const EDGE_UA = `${CHROME_UA} Edg/140.0.0.0`
const OPERA_UA = `${CHROME_UA} OPR/119.0.0.0`
const SAMSUNG_UA = `${CHROME_UA} SamsungBrowser/27.0 Chrome/125.0.0.0`

function setUserAgent(userAgent: string): void {
  Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true })
}

function setBrave(isBrave: (() => Promise<boolean>) | undefined): void {
  Object.defineProperty(navigator, 'brave', {
    value: isBrave ? { isBrave } : undefined,
    configurable: true,
  })
}

afterEach(() => {
  setBrave(undefined)
  setUserAgent(CHROME_UA)
})

describe('browser detection', () => {
  it('detects Brave even though it reports a Chrome user agent', async () => {
    setUserAgent(BRAVE_UA)
    setBrave(async () => true)
    await expect(detectBrowser()).resolves.toBe('brave')
  })

  it('does not treat Chrome as Brave when isBrave() is false', async () => {
    setBrave(async () => false)
    await expect(detectBrowser()).resolves.toBe('chromium')
  })

  it('falls back to the user agent when isBrave() throws', async () => {
    setUserAgent(CHROME_UA)
    setBrave(async () => {
      throw new Error('blocked')
    })
    await expect(detectBrowser()).resolves.toBe('chromium')
  })

  it('recognises Firefox on desktop and iOS', async () => {
    setUserAgent(FIREFOX_UA)
    await expect(detectBrowser()).resolves.toBe('firefox')
    setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) FxiOS/140.0 Mobile Safari')
    await expect(detectBrowser()).resolves.toBe('firefox')
  })

  it('recognises Safari without mistaking Chrome for it', async () => {
    setUserAgent(SAFARI_UA)
    await expect(detectBrowser()).resolves.toBe('safari')
    setUserAgent(CHROME_UA)
    await expect(detectBrowser()).resolves.toBe('chromium')
  })

  it('treats Edge, Opera and Samsung as chromium-based', async () => {
    for (const ua of [EDGE_UA, OPERA_UA, SAMSUNG_UA]) {
      setUserAgent(ua)
      await expect(detectBrowser()).resolves.toBe('chromium')
    }
  })

  it('returns other for unknown user agents', async () => {
    setUserAgent('SomeCustomBrowser/1.0')
    await expect(detectBrowser()).resolves.toBe('other')
  })
})
