import { useNotification } from '../../contexts/NotificationContext'
import { useSession } from '../../contexts/SessionContext'

export default function UserNav() {
  const { logout } = useSession()
  const { notify } = useNotification()

  const handleClick = async () => {
    try {
      await logout()
      notify('Successfully logged out!', 'success')
    } catch (error) {
      notify(error.message, 'error')
    }
  }

  return (
    <nav aria-label="User menu">
      <button type="button" onClick={handleClick}>
        Logout
      </button>
    </nav>
  );
}
