import { useRef, useState } from 'react'
import { useNotification } from '../../contexts/NotificationContext'
import { useSession } from '../../contexts/SessionContext'
import { isValidEmail } from '../../util/validation'

export default function UserForm({ onSuccess }) {
  const { updateEmail, userId, user } = useSession()
  const [newEmail, setEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)

  const { notify } = useNotification()

  const handleSubmit = async e => {
    e.preventDefault()

    if (!isValidEmail(newEmail)) {
      return notify('Invalid email format.', 'error')
    }

    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)

    try {
      await updateEmail(userId, newEmail, currentPassword)
      notify('Email updated successfully.', 'success')
      onSuccess?.()
    } catch (err) {
      setCurrentPassword('')
      notify(`Failed to update email: ${err.message}`, 'error')
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Email:
        <input
          type='email'
          value={newEmail}
          autoComplete='email'
          maxLength={254}
          // Opened by the "Update Info" button: put the user where they
          // meant to go.
          autoFocus
          placeholder={user.email}
          onChange={e => setEmail(e.target.value)}
          required
        />
      </label>
      <label>
        Current password:
        <input
          type='password'
          value={currentPassword}
          autoComplete='current-password'
          onChange={e => setCurrentPassword(e.target.value)}
          required
        />
      </label>
      <button disabled={pending || !newEmail || !currentPassword} type='submit'>Update Email</button>
    </form>
  )
}
