import { useCallback, useEffect, useRef, useState } from 'react'
import { useNotification } from '../contexts/NotificationContext'

const PAGE_SIZE = 50

// Shared state for the admin list views: the first page on mount, then
// "load more" pages appended. `fetchPage({ limit, offset }, signal)` must be
// a stable function (the api.js exports are). The next page's offset is
// simply how many items are loaded, which stays right after a removal too.
export default function usePaginatedList(fetchPage, forbiddenMessage) {
  const { notify } = useNotification()
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(null)
  const loadMoreControllerRef = useRef(null)

  // Returns the message shown, or null when there's nothing to show: an
  // abort is this component going away, and an expired session has already
  // been announced (and signed the UI out).
  const reportError = useCallback(err => {
    if (err.name === 'AbortError' || err.cause?.sessionExpired) return null

    const message = err.cause?.status === 403 ? forbiddenMessage : err.message
    notify(message, 'error')
    return message
  }, [forbiddenMessage, notify])

  useEffect(() => {
    const controller = new AbortController()

    const fetchFirstPage = async () => {
      try {
        const { data, total: fetchedTotal } = await fetchPage({ limit: PAGE_SIZE, offset: 0 }, controller.signal)
        setItems(data)
        setTotal(fetchedTotal)
      } catch (err) {
        if (controller.signal.aborted) return
        setError(reportError(err))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    fetchFirstPage()

    return () => {
      controller.abort()
      loadMoreControllerRef.current?.abort()
    }
  }, [fetchPage, reportError])

  const loadMore = useCallback(async () => {
    const controller = new AbortController()
    loadMoreControllerRef.current = controller
    setLoadingMore(true)

    try {
      const { data, total: fetchedTotal } = await fetchPage({ limit: PAGE_SIZE, offset: items.length }, controller.signal)
      setItems(prev => [...prev, ...data])
      setTotal(fetchedTotal)
    } catch (err) {
      if (!controller.signal.aborted) reportError(err)
    } finally {
      if (!controller.signal.aborted) setLoadingMore(false)
    }
  }, [fetchPage, items.length, reportError])

  const removeItem = useCallback(id => {
    setItems(prev => prev.filter(item => item.id !== id))
    setTotal(prev => prev - 1)
  }, [])

  return {
    items,
    total,
    remaining: total - items.length,
    loading,
    loadingMore,
    error,
    loadMore,
    removeItem
  }
}
