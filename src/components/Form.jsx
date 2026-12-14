import FormNav from '../components/Navs/FormNav'
import RegisterForm from '../components/Forms/RegisterForm'
import LoginForm from '../components/Forms/LoginForm'
import { useFormContext } from '../contexts/FormContext'

export default function Form() {
  const { showLogin } = useFormContext()

  return (
    <>
      <FormNav />
      {showLogin ? <LoginForm /> : <RegisterForm />}
    </>
  )
}
