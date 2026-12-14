import { useState } from 'react'
import { useNotification } from '../../contexts/NotificationContext'
import { useSession } from '../../contexts/SessionContext'
import { isValidEmail } from '../../util/validation'

export default function UserForm() {
  const { updateEmail, userId, user } = useSession()
  const [newEmail, setEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')

  const { notify } = useNotification()

  const handleSubmit = async e => {
    e.preventDefault()

    if (!isValidEmail(newEmail)) {
      return notify('Invalid email format.')
    }

    try {
      await updateEmail(userId, newEmail, currentPassword)
      setEmail('')
      setCurrentPassword('')
      notify('✅ Email updated successfully')
    } catch (err) {
      setCurrentPassword('')
      notify(`❌ Failed to update email: ${err.message}`)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Email:
        <input
          type='email'
          value={newEmail}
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
      <button disabled={!newEmail || !currentPassword} type='submit'>Update Email</button>
    </form>
  )
}
