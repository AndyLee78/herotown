import { describe, expect, it } from 'vitest'
import { unreachable } from './cloudSync'
import { readSignInReturn } from './nativeApp'

describe('sign-in returning to the app', () => {
  it('reads the code or the reason it failed', () => {
    expect(readSignInReturn('com.novelsoft.herotown://login?code=abc-1')).toEqual({ code: 'abc-1' })
    expect(readSignInReturn('com.novelsoft.herotown://login/?code=abc-1')).toEqual({ code: 'abc-1' })
    expect(readSignInReturn('com.novelsoft.herotown://login?error=access_denied&error_description=User+said+no#x=1')).toEqual({ error: 'User said no' })
    expect(readSignInReturn('com.novelsoft.herotown://login#error=server_error')).toEqual({ error: 'server_error' })
  })

  it('ignores other links', () => {
    expect(readSignInReturn('https://example.com/?code=abc')).toBeNull()
  })

  it('knows a server that did not answer', () => {
    expect(unreachable('Failed to fetch')).toBe(true)
    expect(unreachable('Invalid login')).toBe(false)
  })
})
