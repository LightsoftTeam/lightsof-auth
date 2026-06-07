import bcrypt from 'bcryptjs'
import type { PasswordHasherPort } from '../../../application/ports/outbound/password-hasher.port.js'

export class BcryptjsPasswordHasher implements PasswordHasherPort {
  private readonly rounds: number

  constructor(rounds = 12) {
    this.rounds = rounds
  }

  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, this.rounds)
  }

  async compare(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash)
  }
}
