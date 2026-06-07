# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

`@lightsoft-pe/auth` — a hexagonal authentication library for Node.js (ESM, TypeScript).
Part of the `lightsof/libraries` workspace. Published as a **public**, MIT-licensed,
**scoped** npm package (`@lightsoft-pe/auth`, `publishConfig.access: public`). Not yet released.

## Commands

```bash
# Build (emit JS + .d.ts to dist/)
npm run build        # npx tsc

# Type-check only (no emit)
npm run typecheck    # tsc --noEmit

# Run all tests (185 tests, ~700 ms)
npm test             # vitest run

# Watch mode
npm run test:watch   # vitest

# Lint
npm run lint         # eslint src --ext .ts
```

## Architecture

Hexagonal (ports & adapters). Dependency always flows inward — the core has zero
knowledge of Azure, HTTP, or any infrastructure framework.

```
src/
├── domain/                          ← Entities, value objects, domain errors
│   ├── user.ts                      ← User<TProfile> (generic profile) + account state
│   ├── email.ts
│   ├── role.ts
│   └── errors.ts
├── application/
│   ├── ports/
│   │   ├── inbound/
│   │   │   └── auth-facade.ts       ← AuthCore / AuthWithReset interfaces + DTOs
│   │   └── outbound/                ← Repository, hasher, token, clock, etc. ports
│   └── use-cases/                   ← One file per use case, ~11 use cases
│       └── __fakes__/fakes.ts       ← Shared in-memory fakes for tests
├── adapters/outbound/
│   ├── bcrypt/                      ← BcryptjsPasswordHasher
│   ├── crypto/                      ← CryptoIdGenerator, Sha256TokenHasher
│   ├── jwt/                         ← JoseTokenIssuer (jose library)
│   ├── system/                      ← SystemClock
│   └── cosmos/                      ← CosmosUserRepository, CosmosResetTokenRepository
│                                       (published via separate entry point, optional peer dep)
├── composition/
│   └── create-auth.ts               ← createAuth() factory — composition root
└── index.ts                         ← Public API surface (entry point ".")
```

### Dual exports

```json
{
  ".":                  "dist/index.js"                             (core — no @azure/cosmos),
  "./adapters/cosmos":  "dist/adapters/outbound/cosmos/index.js"   (optional, requires @azure/cosmos peer)
}
```

`@azure/cosmos` is an **optional peer dependency**. The core entry point (`"."`) imports
zero cosmos code — verified by `grep -r "from.*@azure/cosmos" dist/ --exclude-dir=cosmos`.

### Inbound adapters live in consumer projects

HTTP triggers, Azure Functions handlers, and Express routes belong in the **consumer project**,
not in this package. See `examples/azure-functions/` for a reference wiring.

### Key design decisions

- `createAuth<TProfile>(options)` is the single composition entry point; it returns `AuthCore<TProfile>`
  or `AuthWithReset<TProfile>` depending on whether `emailSender` + `resetTokenRepository` are provided.
- **User is generic over its profile**: `User<TProfile = Record<string, unknown>>`. Auth-owned state
  (`status: 'active'|'disabled'`, `emailVerified` + `emailVerifiedAt`, `lastLoginAt`) lives in the core;
  app-specific identity (name, etc.) goes in `profile`, whose shape the consumer defines. `profile` is
  required on `register`/`createUser`; `updateUser` can patch `profile` (full replace), `status`, `emailVerified`.
- **Login enforces account state with anti-enumeration**: wrong credentials always yield
  `InvalidCredentialsError`; `AccountDisabledError` and (when `requireVerifiedEmail` is set)
  `EmailNotVerifiedError` are thrown ONLY after a correct password, so existence never leaks. Successful
  login updates `lastLoginAt` (persisted via `recordLogin`, which does not bump `updatedAt`).
- Reset-token hashing is deterministic (`Sha256TokenHasher`) so reset tokens are looked up by hash;
  user passwords use `BcryptjsPasswordHasher` (pure JS — chosen to avoid native builds on Azure Functions).
- `checkPermission` is synchronous — it reads the `rolePermissions` map provided at wiring time.
- All use cases accept explicit port interfaces — no singletons, fully injectable for tests.
- Test doubles live in `src/application/use-cases/__fakes__/fakes.ts` (shared in-memory fakes).
- Email-verification token flow (issue + confirm) is NOT built-in yet — only the `emailVerified` field
  and the login gate exist. Password reset is the implemented optional capability.
