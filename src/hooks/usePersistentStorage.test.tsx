import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { usePersistentStorage } from './usePersistentStorage'

interface StorageMock {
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

describe('usePersistentStorage', () => {
  it('reports best-effort storage with usage figures', async () => {
    setStorage({
      persisted: async () => false,
      persist: async () => false,
      estimate: async () => ({ usage: 2048, quota: 4096 }),
    })

    const { result } = renderHook(() => usePersistentStorage())
    await waitFor(() => expect(result.current.status).toBe('best-effort'))
    expect(result.current.usage).toBe(2048)
    expect(result.current.quota).toBe(4096)
  })

  it('reports a silent denial instead of appearing to do nothing', async () => {
    setStorage({
      persisted: async () => false,
      persist: async () => false,
      estimate: async () => ({ usage: 0, quota: 1024 }),
    })

    const { result } = renderHook(() => usePersistentStorage())
    await waitFor(() => expect(result.current.status).toBe('best-effort'))

    await act(async () => {
      await result.current.request()
    })

    expect(result.current.lastResult).toBe('denied')
    expect(result.current.status).toBe('best-effort')
    expect(result.current.requesting).toBe(false)
  })

  it('updates to granted when the browser accepts', async () => {
    let granted = false
    setStorage({
      persisted: async () => granted,
      persist: async () => {
        granted = true
        return true
      },
      estimate: async () => ({ usage: 512, quota: 2048 }),
    })

    const { result } = renderHook(() => usePersistentStorage())
    await waitFor(() => expect(result.current.status).toBe('best-effort'))

    await act(async () => {
      expect(await result.current.request()).toBe('granted')
    })

    expect(result.current.lastResult).toBe('granted')
    expect(result.current.status).toBe('persisted')
  })

  it('handles browsers without the API', async () => {
    setStorage(undefined)
    const { result } = renderHook(() => usePersistentStorage())
    await waitFor(() => expect(result.current.status).toBe('unsupported'))

    await act(async () => {
      expect(await result.current.request()).toBe('unsupported')
    })
    expect(result.current.lastResult).toBe('unsupported')
  })

  it('re-reads the real state when the app becomes visible again', async () => {
    let granted = false
    setStorage({
      persisted: async () => granted,
      persist: async () => true,
      estimate: async () => ({ usage: 0, quota: 1024 }),
    })

    const { result } = renderHook(() => usePersistentStorage())
    await waitFor(() => expect(result.current.status).toBe('best-effort'))

    granted = true
    act(() => {
      window.dispatchEvent(new Event('focus'))
    })
    await waitFor(() => expect(result.current.status).toBe('persisted'))
  })
})
