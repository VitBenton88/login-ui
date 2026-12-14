import { useEffect, useRef } from 'react'
import { useSession } from '../contexts/SessionContext'
import AuthPage from './AuthPage'
import ProtectedApp from './ProtectedApp'
import Loader from '../components/Loader'

const APP_NAME = 'Login UI'

export default function Main() {
  const { isLoggedIn, loading } = useSession()
  const headingRef = useRef(null)
  const previousLoggedInRef = useRef(null)

  const heading = isLoggedIn ? 'Your account' : 'Sign in or register'

  useEffect(() => {
    if (loading) return

    document.title = `${heading} · ${APP_NAME}`

    // Signing in or out swaps the whole view, which would otherwise drop
    // keyboard/screen-reader focus to the top of the page. Move it to the
    // new view's heading — but not on first load, where the browser's
    // default starting point is the right one.
    if (previousLoggedInRef.current !== null && previousLoggedInRef.current !== isLoggedIn) {
      headingRef.current?.focus()
    }
    previousLoggedInRef.current = isLoggedIn
  }, [isLoggedIn, loading, heading])

  return (
    <main>
      {loading ? <Loader /> : (
        <>
          <h1 className="sr-only" tabIndex={-1} ref={headingRef}>{heading}</h1>
          {isLoggedIn ? <ProtectedApp /> : <AuthPage />}
        </>
      )}
    </main>
  )
}
