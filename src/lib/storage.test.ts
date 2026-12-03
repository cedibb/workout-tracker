import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  formatBytes,
  isPersistent,
  persistenceSupported,
  requestPersistentStorage,
  storageEstimate,
} from './storage'

type StorageMock = {
  persisted?: () => Promise<boolean>
  persist?: () => Promise<boolean>
  estimate?: () => Promise<StorageEstimate>
}

function setStorage(value: StorageMock | undefined): void {
  Object.defineProperty(navigator, 'storage', {
    value,
    configurable: true,
    writable: true,
  })
}

afterEach(() => {
  setStorage(undefined)
})

describe('persistent storage helpers', () => {
  it('reports unsupported browsers without throwing', async () => {
    setStorage(undefined)
    expect(persistenceSupported()).toBe(false)
    await expect(requestPersistentStorage()).resolves.toBe('unsupported')
    await expect(isPersistent()).resolves.toBeNull()
  })

  it('returns granted when the origin is already persisted', async () => {
    const persist = vi.fn(async () => true)
    setStorage({ persisted: async () => true, persist })
    await expect(requestPersistentStorage()).resolves.toBe('granted')
    expect(persist).not.toHaveBeenCalled()
  })

  it('returns denied when the browser silently refuses', async () => {
    setStorage({ persisted: async () => false, persist: async () => false })
    await expect(requestPersistentStorage()).resolves.toBe('denied')
  })

  it('treats a thrown persist() as denied', async () => {
    setStorage({
      persisted: async () => false,
      persist: async () => {
        throw new Error('permission policy')
      },
    })
    await expect(requestPersistentStorage()).resolves.toBe('denied')
  })

  it('surfaces granted after a successful request', async () => {
    let granted = false
    setStorage({
      persisted: async () => granted,
      persist: async () => {
        granted = true
        return true
      },
    })
    await expect(requestPersistentStorage()).resolves.toBe('granted')
    await expect(isPersistent()).resolves.toBe(true)
  })

  it('returns null estimates when the API is missing or fails', async () => {
    setStorage({})
    await expect(storageEstimate()).resolves.toBeNull()

    setStorage({
      estimate: async () => {
        throw new Error('nope')
      },
    })
    await expect(storageEstimate()).resolves.toBeNull()

    setStorage({ estimate: async () => ({ usage: 2048, quota: 4096 }) })
    await expect(storageEstimate()).resolves.toEqual({ usage: 2048, quota: 4096 })
  })

  it('formats byte sizes for small and large usage', () => {
    expect(formatBytes(0)).toBe('0 KB')
    expect(formatBytes(871_765)).toBe('851 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB')
    expect(formatBytes(2 * 1024 * 1024 * 1024)).toBe('2.00 GB')
  })
})
