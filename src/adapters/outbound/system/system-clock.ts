import type { ClockPort } from '../../../application/ports/outbound/clock.port.js'

export class SystemClock implements ClockPort {
  now(): Date {
    return new Date()
  }
}
