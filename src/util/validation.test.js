import { describe, expect, it } from 'vitest'
import { isValidEmail } from './validation'

describe('isValidEmail', () => {
  it.each(['user@example.com', 'first.last+tag@sub.example.co'])('accepts %s', email => {
    expect(isValidEmail(email)).toBe(true)
  })

  it.each(['', 'user', 'user@', '@example.com', 'user@example', 'a b@example.com'])('rejects %j', email => {
    expect(isValidEmail(email)).toBe(false)
  })
})
