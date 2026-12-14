import { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react'

const NotificationContext = createContext()

const emptyNotification = { message: null, type: null }

export function NotificationProvider({ children }) {
  const timeoutRef = useRef(null)
  const [notification, setNotification] = useState(emptyNotification)

  const notify = useCallback((message, type, timeout = 10000) => {
    setNotification({ message, type })

    // Clear existing timeout if it's still pending
    clearTimeout(timeoutRef.current)

    // Set a new timeout to clear the message
    timeoutRef.current = setTimeout(() => {
      setNotification(emptyNotification)
      timeoutRef.current = null
    }, timeout)
  }, [])

  useEffect(() => () => clearTimeout(timeoutRef.current), [])

  // Memoised so consumers re-render when the notification changes, not on
  // every render of this provider.
  const value = useMemo(() => ({ ...notification, notify }), [notification, notify])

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
