// Wraps a table so it scrolls sideways on narrow screens instead of
// widening the page. It's focusable so keyboard users can scroll it, and
// labelled so that focus stop announces what it is. It also serves as a
// stable place to send focus when the focused row or button disappears.
export default function TableRegion({ label, ref, children }) {
  return (
    <div className="table-region" role="region" aria-label={label} tabIndex={0} ref={ref}>
      {children}
    </div>
  )
}
