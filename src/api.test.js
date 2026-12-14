import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// api.js keeps module-level state (the in-flight refresh and the session-
// expired handler), so each test gets a fresh copy of the module.
let api
let fetchMock

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const authHeaderOf = call => call[1]?.headers?.Authorization
const urlOf = call => call[0]

beforeEach(async () => {
  vi.resetModules()
  localStorage.clear()
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  api = await import('./api')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('authFetch (via the admin list calls)', () => {
  it('sends no Authorization header when there is no token', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { data: [], total: 0 }))

    await api.getAllUsers({ limit: 50, offset: 0 })

    expect(authHeaderOf(fetchMock.mock.calls[0])).toBeUndefined()
    expect(urlOf(fetchMock.mock.calls[0])).toBe('/users?limit=50&offset=0')
  })

  it('on a 401, refreshes once and retries with the new token', async () => {
    localStorage.setItem('accessToken', 'expired')
    fetchMock
      .mockResolvedValueOnce(json(401, { error: 'Unauthorized: Invalid or expired access token' }))
      .mockResolvedValueOnce(json(200, { accessToken: 'fresh' }))
      .mockResolvedValueOnce(json(200, { data: [{ id: 1 }], total: 1 }))

    const result = await api.getAllUsers()

    expect(result).toEqual({ data: [{ id: 1 }], total: 1 })
    expect(fetchMock.mock.calls.map(urlOf)).toEqual(['/users', '/auth/refresh', '/users'])
    expect(authHeaderOf(fetchMock.mock.calls[0])).toBe('Bearer expired')
    expect(authHeaderOf(fetchMock.mock.calls[2])).toBe('Bearer fresh')
    expect(localStorage.getItem('accessToken')).toBe('fresh')
  })

  it('retries only once: a second 401 is returned to the caller, not looped on', async () => {
    localStorage.setItem('accessToken', 'expired')
    fetchMock
      .mockResolvedValueOnce(json(401, {}))
      .mockResolvedValueOnce(json(200, { accessToken: 'fresh' }))
      .mockResolvedValueOnce(json(401, { error: 'still no' }))

    await expect(api.getAllLogs()).rejects.toMatchObject({ cause: { status: 401 } })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('a wrong current password still reports as such after the refresh-and-retry', async () => {
    localStorage.setItem('accessToken', 'expired')
    fetchMock
      .mockResolvedValueOnce(json(401, {}))
      .mockResolvedValueOnce(json(200, { accessToken: 'fresh' }))
      .mockResolvedValueOnce(json(401, { error: 'Current password is incorrect.' }))

    await expect(api.updateUserEmailbyId(1, 'new@example.com', 'wrong'))
      .rejects.toMatchObject({ cause: 'Your current password is incorrect.' })
  })

  it('when the refresh is rejected, signs the session out and flags the error', async () => {
    const onExpired = vi.fn()
    api.setSessionExpiredHandler(onExpired)
    localStorage.setItem('accessToken', 'expired')
    fetchMock
      .mockResolvedValueOnce(json(401, {}))
      .mockResolvedValueOnce(json(401, { error: 'Refresh token has been revoked' }))

    await expect(api.deleteUserById(5)).rejects.toMatchObject({
      cause: { status: 401, sessionExpired: true }
    })
    expect(onExpired).toHaveBeenCalledTimes(1)
  })

  it('when the refresh fails on the network, keeps the session and rethrows', async () => {
    const onExpired = vi.fn()
    api.setSessionExpiredHandler(onExpired)
    localStorage.setItem('accessToken', 'expired')
    fetchMock
      .mockResolvedValueOnce(json(401, {}))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await expect(api.getAllUsers()).rejects.toThrow('Failed to fetch')
    expect(onExpired).not.toHaveBeenCalled()
    expect(localStorage.getItem('accessToken')).toBe('expired')
  })

  it('keeps the status when an error body is not JSON (e.g. a proxy 502 page)', async () => {
    localStorage.setItem('accessToken', 'valid')
    fetchMock.mockResolvedValueOnce(new Response('<html>Bad Gateway</html>', { status: 502 }))

    await expect(api.getAllLogs()).rejects.toMatchObject({
      message: 'Failed to fetch all logs.',
      cause: { status: 502 }
    })
  })
})

describe('refreshAccessToken', () => {
  it('shares one in-flight request between concurrent callers in a tab', async () => {
    let resolveRefresh
    fetchMock.mockReturnValueOnce(new Promise(resolve => { resolveRefresh = resolve }))

    const first = api.refreshAccessToken(null)
    const second = api.refreshAccessToken(null)
    resolveRefresh(json(200, { accessToken: 'fresh' }))

    await expect(Promise.all([first, second])).resolves.toEqual(['fresh', 'fresh'])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('starts a new request once the previous one has settled, success or failure', async () => {
    fetchMock
      .mockResolvedValueOnce(json(401, {}))
      .mockResolvedValueOnce(json(200, { accessToken: 'second' }))

    await expect(api.refreshAccessToken(null)).rejects.toMatchObject({ cause: { status: 401 } })
    await expect(api.refreshAccessToken(null)).resolves.toBe('second')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('adopts a token a sibling tab already stored instead of spending the cookie again', async () => {
    // Another tab refreshed while this one's request was failing with the
    // old token: replaying our (now rotated) cookie would look like token
    // theft to simple-auth and revoke every session.
    localStorage.setItem('accessToken', 'refreshed-by-sibling')

    await expect(api.refreshAccessToken('stale')).resolves.toBe('refreshed-by-sibling')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('serialises the refresh across tabs with a Web Lock when available', async () => {
    const request = vi.fn((name, callback) => callback())
    vi.stubGlobal('navigator', { ...navigator, locks: { request } })
    fetchMock.mockResolvedValueOnce(json(200, { accessToken: 'fresh' }))

    await expect(api.refreshAccessToken(null)).resolves.toBe('fresh')
    expect(request).toHaveBeenCalledWith('session-refresh', expect.any(Function))
  })
})

describe('userLogout', () => {
  it('needs no access token, so a stale one never triggers a refresh', async () => {
    localStorage.setItem('accessToken', 'expired')
    fetchMock.mockResolvedValueOnce(json(200, { message: 'Logged out successfully.' }))

    await api.userLogout()

    expect(fetchMock.mock.calls.map(urlOf)).toEqual(['/auth/logout'])
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', credentials: 'include' })
  })
})
