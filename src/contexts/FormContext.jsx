import { createContext, useContext, useState } from 'react'

const FormContext = createContext()

export function FormProvider({ children }) {
  const [showLogin, setShowLogin] = useState(true)

  return (
    <FormContext.Provider value={{ showLogin, setShowLogin }}>
      {children}
    </FormContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFormContext() {
  return useContext(FormContext)
}
