import { describe, it, expect } from 'vitest'
import { SystemClock } from './system-clock.js'

describe('SystemClock', () => {
  const clock = new SystemClock()

  it('returns a Date object', () => {
    const result = clock.now()
    expect(result).toBeInstanceOf(Date)
  })

  it('returns current time (within 1 second of Date.now())', () => {
    const before = Date.now()
    const result = clock.now()
    const after = Date.now()
    expect(result.getTime()).toBeGreaterThanOrEqual(before)
    expect(result.getTime()).toBeLessThanOrEqual(after)
  })

  it('successive calls return non-decreasing times', () => {
    const t1 = clock.now()
    const t2 = clock.now()
    expect(t2.getTime()).toBeGreaterThanOrEqual(t1.getTime())
  })
})
