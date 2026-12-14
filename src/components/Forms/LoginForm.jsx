import { useRef, useState } from 'react'
import { useNotification } from '../../contexts/NotificationContext'
import { useSession } from '../../contexts/SessionContext'

export default function LoginForm() {
  const emailRef = useRef()
  const passwordRef = useRef()

  const { notify } = useNotification()
  const { login } = useSession()
  const [pending, setPending] = useState(false)
  // The ref closes the gap before the disabled fieldset renders, so a fast
  // double submit can't send two requests.
  const pendingRef = useRef(false)

  const handleSubmit = async e => {
    e.preventDefault()

    const email = emailRef.current.value
    const password = passwordRef.current.value

    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)

    try {
      await login(email, password)
      notify('Successfully logged in!', 'success')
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
        <legend>Login</legend>

        <div>
          <label htmlFor="email">Email:</label>
          <br />
          <input type="email" id="email" ref={emailRef} autoComplete="username" required />
        </div>

        <div>
          <label htmlFor="password">Password:</label>
          <br />
          <input type="password" id="password" ref={passwordRef} autoComplete="current-password" required />
        </div>

        <br />

        <button type="submit">Login</button>
      </fieldset>
    </form>
  )
}
