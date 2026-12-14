import { useFormContext } from '../../contexts/FormContext'

// A two-way toggle, not a tab widget: plain buttons with aria-pressed. The
// active one stays enabled (and focusable), because disabling the button
// that was just clicked drops keyboard focus to the page.
export default function FormNav() {
  const { showLogin, setShowLogin } = useFormContext()

  return (
    <nav aria-label="Select form">
      <button
        type="button"
        aria-pressed={showLogin}
        onClick={() => setShowLogin(true)}
      >
        Login
      </button>
      <button
        type="button"
        aria-pressed={!showLogin}
        onClick={() => setShowLogin(false)}
      >
        Register
      </button>
    </nav>
  );
}
