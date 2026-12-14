import { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react'

const NotificationContext = createContext()

const emptyNotification = { message: null, type: null }

export function NotificationProvider({ children }) {
  const timeoutRef = useRef(null)
  const [notification, setNotification] = useState(emptyNotification)

  const scheduleDismiss = useCallback(timeout => {
    clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => {
      setNotification(emptyNotification)
      timeoutRef.current = null
    }, timeout)
  }, [])

  const notify = useCallback((message, type, timeout = 10000) => {
    setNotification({ message, type })
    scheduleDismiss(timeout)
  }, [scheduleDismiss])

  // Hovering the toast holds it open (WCAG 2.2.1): it would otherwise vanish
  // while someone is still reading it. Leaving gives a few more seconds.
  const pause = useCallback(() => clearTimeout(timeoutRef.current), [])
  const resume = useCallback(() => scheduleDismiss(5000), [scheduleDismiss])

  useEffect(() => () => clearTimeout(timeoutRef.current), [])

  // Memoised so consumers re-render when the notification changes, not on
  // every render of this provider.
  const value = useMemo(
    () => ({ ...notification, notify, pause, resume }),
    [notification, notify, pause, resume]
  )

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotification() {
  return useContext(NotificationContext)
}
