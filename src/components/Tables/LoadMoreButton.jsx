import { useEffect, useRef } from 'react'

// aria-disabled rather than disabled while loading: disabling the focused
// button would drop keyboard focus to the page. And once the last page is
// in, the button unmounts, so focus moves to the table (`returnFocusRef`)
// instead of being lost.
export default function LoadMoreButton({ remaining, loadingMore, onLoadMore, returnFocusRef }) {
  const hasFocusRef = useRef(false)

  useEffect(() => () => {
    if (hasFocusRef.current) returnFocusRef.current?.focus()
  }, [returnFocusRef])

  const handleClick = () => {
    if (!loadingMore) onLoadMore()
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-disabled={loadingMore}
      onFocus={() => { hasFocusRef.current = true }}
      onBlur={() => { hasFocusRef.current = false }}
    >
      {loadingMore ? 'Loading…' : `Load more (${remaining} remaining)`}
    </button>
  )
}
