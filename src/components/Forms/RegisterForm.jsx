import { useRef, useState } from 'react'
import { useNotification } from '../../contexts/NotificationContext'
import { registerUser } from '../../api'

export default function RegisterForm() {
  const emailRef = useRef()
  const passwordRef = useRef()
  const { notify } = useNotification()
  const [pending, setPending] = useState(false)
  // The ref closes the gap before the disabled fieldset renders, so a fast
  // double submit can't send two requests.
  const pendingRef = useRef(false)

  const clearForm = () => {
    emailRef.current.value = ""
    passwordRef.current.value = ""
  }

  const handleSubmit = async e => {
    e.preventDefault()

    const email = emailRef.current.value
    const password = passwordRef.current.value

    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)

    try {
      await registerUser(email, password)

      notify('Successfully registered!', 'success')
      clearForm()
    } catch (err) {
      console.error(err)
      notify(err.cause || err.message, 'error')
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <fieldset disabled={pending}>
        <legend>Registration</legend>

        <div>
          <label htmlFor="email">Email:</label>
          <br />
          <input type="email" id="email" ref={emailRef} autoComplete="email" maxLength={254} required />
        </div>

        <div>
          <label htmlFor="password">Password:</label>
          <br />
          <input
            type="password"
            id="password"
            ref={passwordRef}
            autoComplete="new-password"
            // simple-auth's limits; checking here gives a specific message
            // instead of the generic 400 copy.
            minLength={8}
            maxLength={128}
            required
          />
        </div>

        <br />

        <button type="submit">Register</button>
      </fieldset>
    </form>
  )
}
