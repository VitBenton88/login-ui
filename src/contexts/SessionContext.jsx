import { createContext, useReducer, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react'
import {
  clearStoredToken,
  getSessionUserInfo,
  getStoredToken,
  isSessionDeadError,
  refreshAccessToken,
  setSessionExpiredHandler,
  updateUserEmailbyId,
  userLogin,
  userLogout
} from '../api'
import { useNotification } from './NotificationContext'

const SessionContext = createContext()

function userReducer(state, action) {
  switch (action.type) {
    case 'SET_USER':
      return {
        email: action.payload.email,
        created: action.payload.created,
        isAdmin: action.payload.isAdmin
      };
    case 'CLEAR_USER':
      return { email: '', created: '', isAdmin: false };
    default:
      return state;
  }
}

const initialUserState = {
  email: '',
  created: '',
  isAdmin: false
}

export function SessionProvider({ children }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  // True only while the initial session check runs. Form submissions track
  // their own pending state: toggling this would swap the whole app for
  // the loader and unmount the form mid-submit, losing what was typed.
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState(null)
  const [user, userDispatch] = useReducer(userReducer, initialUserState)
  const { notify } = useNotification()
  const channelRef = useRef(null)

  // Local sign-out only: no network, no broadcast. Callers decide whether
  // sibling tabs need telling.
  const clearSession = useCallback(() => {
    clearStoredToken()
    setUserId(null)
    userDispatch({ type: 'CLEAR_USER' })
    setIsLoggedIn(false)
  }, [])

  const endSessionEverywhere = useCallback(() => {
    clearSession()
    channelRef.current?.postMessage({ type: 'session-ended' })
  }, [clearSession])

  // Resolves true only once /auth/me has actually confirmed a session —
  // never throws, so callers always get a definitive answer instead of a
  // mix of thrown errors and silently-swallowed failures. `isRetry` is
  // local to each call chain (not shared component state) so that two
  // genuinely concurrent chains — e.g. StrictMode's double-invoked mount
  // effect — each get their own bounded single retry instead of
  // interfering with each other's.
  const fetchSession = useCallback(async (isRetry = false) => {
    // A stored accessToken can only have gotten there via a prior
    // successful login or refresh (this tab or a sibling — localStorage is
    // shared) — so its presence before this call chain touches anything is
    // real evidence this browser believed it had a session, and unlike an
    // in-memory ref, that evidence survives a reload. Only the top-level
    // (non-retry) call's snapshot matters.
    const storedTokenAtStart = isRetry ? null : getStoredToken()
    const hadStoredSession = !isRetry && !!storedTokenAtStart

    try {
      const { id, email, created, isAdmin } = await getSessionUserInfo()
      setUserId(id)
      userDispatch({ type: 'SET_USER', payload: { email, created, isAdmin } })
      setIsLoggedIn(true)
      return true
    } catch (error) {
      if (error.cause?.status === 401 && !isRetry) {
        try {
          // Serialised across tabs (see refreshAccessToken): if a sibling
          // already refreshed, this adopts its token instead of replaying
          // our stale cookie and tripping simple-auth's reuse detection.
          await refreshAccessToken(storedTokenAtStart)
          return await fetchSession(true)
        } catch (refreshError) {
          if (refreshError.cause?.status === 429) {
            notify('Too many attempts. Please wait a moment and try again.', 'error')
          } else if (!isSessionDeadError(refreshError)) {
            // Network failure or server error: the session may well be
            // fine. Keep the token so a reload can pick it back up, and
            // don't tell other tabs anything.
            notify('Could not reach the server to restore your session. Please try again.', 'error')
          } else {
            if (hadStoredSession) {
              // Distinct from the silent first-visit case below: this
              // browser had a stored token — i.e. was genuinely logged in
              // — and the refresh got rejected.
              notify('Your session ended (perhaps you signed in elsewhere). Please log in again.', 'error')
              endSessionEverywhere()
            } else {
              // No stored token at all means this was never a real session
              // to begin with (e.g. first visit) — no toast, straight to login.
              clearSession()
            }
          }

          setIsLoggedIn(false)
          return false
        }
      }

      if (error.cause?.status !== 401) {
        notify(error.message, 'error')
      }

      setIsLoggedIn(false)
      return false
    } finally {
      setLoading(false)
    }
  }, [notify, clearSession, endSessionEverywhere])

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return

    const channel = new BroadcastChannel('session')
    channelRef.current = channel

    channel.onmessage = event => {
      if (event.data?.type === 'session-ended') {
        clearSession()
      } else if (event.data?.type === 'signed-in') {
        // A sibling tab signed in (or re-signed in after an email change);
        // the token it stored is already in shared localStorage.
        fetchSession()
      }
    }

    return () => channel.close()
  }, [clearSession, fetchSession])

  // Any authenticated request whose refresh gets rejected ends up here.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      notify('Your session has ended. Please log in again.', 'error')
      endSessionEverywhere()
    })
    return () => setSessionExpiredHandler(null)
  }, [notify, endSessionEverywhere])

  useEffect(() => {
    fetchSession()
  }, [fetchSession])

  const login = useCallback(async (email, password) => {
    try {
      await userLogin(email, password)
      const succeeded = await fetchSession()

      if (!succeeded) {
        throw new Error('Logged in, but failed to load your session. Please try again.')
      }

      channelRef.current?.postMessage({ type: 'signed-in' })
    } catch (error) {
      console.error(error)
      throw new Error(error.cause || error.message)
    }
  }, [fetchSession])

  const updateEmail = useCallback(async (id, email, currentPassword) => {
    try {
      await updateUserEmailbyId(id, email, currentPassword)
    } catch (error) {
      console.error(error)
      // Curated copy (a string cause) when the API has it, otherwise the
      // error's own message (network failure, session expired, ...).
      throw new Error(typeof error.cause === 'string' ? error.cause : error.message)
    }

    // A successful email change revokes every token this account holds,
    // so sign straight back in with the new email (the password the user
    // just confirmed) for a fresh pair. fetchSession() then reloads the
    // profile so the new email shows up, and sibling tabs are told to do
    // the same with the new token.
    try {
      await userLogin(email, currentPassword)
      await fetchSession()
      channelRef.current?.postMessage({ type: 'signed-in' })
    } catch (error) {
      console.error(error)
      endSessionEverywhere()
      throw new Error('Your email was updated, but signing you back in failed. Please log in with your new email.')
    }
  }, [fetchSession, endSessionEverywhere])

  // The local sign-out always happens, even if the server call fails
  // (offline, 5xx): a user who asks to log out must end up logged out
  // here. The error is still rethrown so the caller can say the server
  // side may not have been revoked.
  const logout = useCallback(async () => {
    try {
      await userLogout()
    } catch (error) {
      console.error(error)
      throw new Error('Signed out of this browser, but the server could not be reached to end the session.')
    } finally {
      endSessionEverywhere()
    }
  }, [endSessionEverywhere])

  const value = useMemo(
    () => ({ isLoggedIn, logout, loading, login, userId, updateEmail, user }),
    [isLoggedIn, logout, loading, login, userId, updateEmail, user]
  )

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSession() {
  return useContext(SessionContext)
}
