import { loginErrors, registrationErrors, updateErrors } from './util/constants'

// Two error conventions coexist below, matching what each endpoint needs:
// - Endpoints with curated per-status copy (login/registration/update) throw
//   with `cause: <string>` — the message meant to be shown to the user.
// - Endpoints callers need to branch on programmatically (session/list
//   endpoints) throw with `cause: { status }` instead.

// Empty by default: relative paths resolve against Vite's dev proxy (see
// vite.config.js) or against this app's own origin if it's served from the
// same origin as simple-auth in production. Set VITE_API_URL at build time
// when simple-auth is hosted elsewhere (e.g. a subdomain), and see the
// README for the same-parent-domain requirement that comes with it — the
// refresh cookie is SameSite=Strict, so this app and simple-auth must share
// a parent domain no matter what this is set to.
const API_BASE_URL = import.meta.env.VITE_API_URL ?? ''

const TOKEN_KEY = 'accessToken'

export const getStoredToken = () => localStorage.getItem(TOKEN_KEY)

// Error bodies aren't guaranteed to be JSON (a proxy's 502 page is HTML), and
// a SyntaxError from parsing one would hide the status callers branch on.
const parseJson = response => response.json().catch(() => null)

// SessionContext registers this so a refresh that's rejected outright (the
// session is genuinely over) signs the UI out, whichever request hit it.
let sessionExpiredHandler = null

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler
}

// Only a refresh the server actually rejected means the session is over.
// Network failures and 5xx are transient: keep the token and let the user
// retry, rather than signing out every tab over a blip.
export const isSessionDeadError = error =>
  error?.cause?.status === 401 || error?.cause?.status === 403

// /auth/refresh is entirely cookie-driven — simple-auth's refreshHandler
// never reads the Authorization header.
//
// simple-auth rotates the refresh token on every use and treats a replayed
// older one as theft, revoking every session the user has. So two refreshes
// must never race, in this tab or across tabs:
// - Concurrent callers in this tab share one in-flight promise.
// - Across tabs, the Web Locks API serialises refreshes; whichever tab gets
//   the lock second finds the token the first one already stored (the
//   access token lives in localStorage, which every tab shares) and adopts
//   it instead of spending its now-stale cookie.
//
// `staleToken` is the access token the caller's request was rejected with.
let refreshPromise = null

export function refreshAccessToken(staleToken) {
  if (refreshPromise) return refreshPromise

  const refresh = async () => {
    const current = getStoredToken()
    if (current && current !== staleToken) return current

    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include', // sends the httpOnly refreshToken cookie
    });
    const jsonResponse = await parseJson(response);

    if (!response.ok) {
      throw new Error(jsonResponse?.error || 'Failed to refresh your session.', {
        cause: { status: response.status }
      });
    }

    localStorage.setItem(TOKEN_KEY, jsonResponse.accessToken)
    return jsonResponse.accessToken
  }

  refreshPromise = (navigator.locks?.request
    ? navigator.locks.request('session-refresh', refresh)
    : refresh()
  ).finally(() => { refreshPromise = null })

  return refreshPromise
}

function withAuthHeader(headers = {}) {
  const token = getStoredToken()
  return token ? { ...headers, Authorization: `Bearer ${token}` } : headers
}

// Every bearer-authenticated request goes through here. Access tokens live
// 15 minutes, and any refresh (from any tab) retires the previous one, so a
// 401 here usually just means "stale token": refresh once and retry once.
// If the refresh itself is rejected, the session is over — the registered
// handler signs the UI out, and callers get an error flagged
// `cause.sessionExpired` so they can skip their own error toast.
async function authFetch(path, { headers, ...options } = {}) {
  const tokenUsed = getStoredToken()
  const send = () => fetch(`${API_BASE_URL}${path}`, { ...options, headers: withAuthHeader(headers) })

  const response = await send()
  if (response.status !== 401) return response

  try {
    await refreshAccessToken(tokenUsed)
  } catch (error) {
    if (isSessionDeadError(error)) {
      sessionExpiredHandler?.()
      throw new Error('Your session has ended. Please log in again.', {
        cause: { status: 401, sessionExpired: true }
      })
    }
    throw error
  }

  return send()
}

export async function getUserbyId(userId, signal) {
  const response = await authFetch(`/users/${userId}`, { signal });
  const jsonResponse = await parseJson(response);

  if (!response.ok) {
    throw new Error(jsonResponse?.error || 'Failed to fetch user.', {
      cause: { status: response.status }
    });
  }

  return jsonResponse;
}

export async function deleteUserById(userId, signal) {
  const response = await authFetch(`/users/delete/${userId}`, {
    method: 'DELETE',
    signal
  });

  if (!response.ok) {
    // Failure responses still carry a JSON body; success is a 204 with none.
    const jsonResponse = await parseJson(response);
    throw new Error(jsonResponse?.error || 'Failed to delete user.', {
      cause: { status: response.status }
    });
  }

  return null;
}

function paginationQuery({ limit, offset } = {}) {
  const params = new URLSearchParams()
  if (limit != null) params.set('limit', limit)
  if (offset != null) params.set('offset', offset)
  const query = params.toString()
  return query ? `?${query}` : ''
}

export async function getAllLogs(pagination, signal) {
  const response = await authFetch(`/logs${paginationQuery(pagination)}`, { signal });
  const jsonResponse = await parseJson(response);

  if (!response.ok) {
    throw new Error(jsonResponse?.error || 'Failed to fetch all logs.', {
      cause: { status: response.status }
    });
  }

  return jsonResponse;
}

export async function getAllUsers(pagination, signal) {
  const response = await authFetch(`/users${paginationQuery(pagination)}`, { signal });
  const jsonResponse = await parseJson(response);

  if (!response.ok) {
    throw new Error(jsonResponse?.error || 'Failed to fetch all users.', {
      cause: { status: response.status }
    });
  }

  return jsonResponse;
}

// simple-auth requires the account's current password to change its own
// email, and revokes every existing token for the account on success.
// A wrong password is also a 401: authFetch's one refresh-and-retry runs
// first, so a 401 that reaches the check below is the password, not a
// stale access token.
export async function updateUserEmailbyId(id, email, currentPassword) {
  const response = await authFetch(`/users/update/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, currentPassword })
  })

  if (!response.ok) {
    const cause = updateErrors[response.status] || updateErrors.default
    throw new Error('User update failed.', { cause })
  }
}

export async function registerUser(email, password) {
  const response = await fetch(`${API_BASE_URL}/users/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password })
  })

  if (!response.ok) {
    const cause = registrationErrors[response.status] || registrationErrors.default
    throw new Error('Registration failed.', { cause })
  }
}

// Deliberately not routed through authFetch: SessionContext's fetchSession
// owns the startup 401 → refresh → retry flow for /auth/me, because what a
// failure there means (first visit vs. a session that just ended) depends on
// state only it has.
export async function getSessionUserInfo(signal) {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: withAuthHeader(),
    signal
  });
  const jsonResponse = await parseJson(response);

  if (!response.ok) {
    throw new Error(jsonResponse?.error || 'Failed to fetch session user data.', {
      cause: { status: response.status }
    });
  }

  return jsonResponse;
}

export async function userLogin(email, password, signal) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    credentials: 'include', // stores the httpOnly refreshToken cookie the response sets
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password }),
    signal
  })
  const jsonResponse = await parseJson(response);

  if (!response.ok || !jsonResponse?.accessToken) {
    const cause = loginErrors[response.status] || loginErrors.default
    throw new Error('User login failed.', { cause })
  }

  localStorage.setItem(TOKEN_KEY, jsonResponse.accessToken);

  return jsonResponse;
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY)
}

// simple-auth's logout is cookie-driven (it revokes whatever refresh token
// the cookie carries) and needs no access token, so this skips authFetch:
// a stale access token must not trigger a refresh just to log out.
export async function userLogout(signal) {
  const response = await fetch(`${API_BASE_URL}/auth/logout`, {
    method: 'POST',
    credentials: 'include', // sends the refreshToken cookie so the server can revoke it
    signal
  })

  if (!response.ok) {
    throw new Error('User logout failed.', {
      cause: { status: response.status }
    })
  }
}
