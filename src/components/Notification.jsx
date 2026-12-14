import { useNotification } from '../contexts/NotificationContext'

// Both live regions stay in the DOM permanently: screen readers only
// announce changes inside a region that already existed, so mounting one
// together with its message is often silent. Errors go in the assertive
// (alert) region, everything else in the polite (status) one.
export default function Notification() {
  const { message, type, pause, resume } = useNotification()

  const toast = message && (
    <div className={`notification ${type ?? ''}`} onMouseEnter={pause} onMouseLeave={resume}>
      <p>{message}</p>
    </div>
  )

  return (
    <>
      <div role="status">{type !== 'error' && toast}</div>
      <div role="alert">{type === 'error' && toast}</div>
    </>
  )
}
