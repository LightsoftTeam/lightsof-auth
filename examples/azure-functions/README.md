# Azure Functions v4 — Auth Package Integration Example

This directory shows how to wire the `auth` package into an **Azure Functions v4** HTTP trigger app.

> **This is NOT part of the published `auth` package.**
> The `examples/` folder is excluded from the package `files` and from the TypeScript build (`tsconfig.json` `exclude`).
> These files live in your **consumer project** — the Azure Functions app.

---

## Architecture

```
Azure Functions app (consumer project)
│
├── composition.ts          ← wires createAuth() with Cosmos repos + email sender
├── middleware/
│   └── requireAuth.ts      ← extracts & verifies Bearer token, returns Principal
└── functions/
    ├── register.ts         ← POST /api/register
    ├── login.ts            ← POST /api/login
    ├── verify.ts           ← GET  /api/verify  (token check demo)
    └── users.ts            ← GET  /api/users   (admin-only, checkPermission demo)
```

The inbound adapters (HTTP triggers) live here — **in the consumer project**.
The `auth` package knows nothing about Azure Functions or HTTP. Dependency flows inward.

---

## Environment Variables

| Variable          | Required | Description                                          |
|-------------------|----------|------------------------------------------------------|
| `JWT_SECRET`      | yes      | HS256 signing secret (min 32 chars recommended)      |
| `COSMOS_ENDPOINT` | yes      | Azure Cosmos DB account endpoint URL                 |
| `COSMOS_KEY`      | yes      | Cosmos DB primary or secondary key                   |
| `COSMOS_DATABASE` | no       | Cosmos DB database name (default: `authdb`)          |

Set these in `local.settings.json` for local development:

```json
{
  "IsEncrypted": false,
  "Values": {
    "AzureWebJobsStorage": "UseDevelopmentStorage=true",
    "FUNCTIONS_WORKER_RUNTIME": "node",
    "JWT_SECRET": "change-me-in-production-use-a-long-random-secret",
    "COSMOS_ENDPOINT": "https://your-account.documents.azure.com:443/",
    "COSMOS_KEY": "your-cosmos-key==",
    "COSMOS_DATABASE": "authdb"
  }
}
```

---

## Cosmos DB Containers

Before running, create these containers in your Cosmos DB database:

| Container     | Partition Key  | Purpose                              |
|---------------|----------------|--------------------------------------|
| `users`       | `/id`          | User accounts                        |
| `resetTokens` | `/id`          | Password-reset token records         |

---

## Package Imports

The example uses the package's two public entry points:

```ts
import { createAuth, ... } from '@lightsoft-pe/auth'                     // core + types
import { createCosmosUserRepository, ... } from '@lightsoft-pe/auth/adapters/cosmos'  // Cosmos adapters
```

These match the `exports` map in `auth/package.json`:
- `"."` → `dist/index.js`
- `"./adapters/cosmos"` → `dist/adapters/outbound/cosmos/index.js`

---

## Extending with Password Reset

`composition.ts` already wires `emailSender` and `resetTokenRepository`, so `auth` is
typed as `AuthWithReset`. Add two more HTTP triggers to expose reset endpoints:

```ts
// POST /api/request-password-reset
const { email } = await req.json()
await auth.requestPasswordReset({ email })

// POST /api/reset-password
const { rawToken, newPassword } = await req.json()
await auth.resetPassword({ rawToken, newPassword })
```

Replace the `emailSender` stub in `composition.ts` with your SendGrid / nodemailer adapter.

---

## RBAC — Adding Permissions

Edit the `rolePermissions` map in `composition.ts` to control what each role can do:

```ts
rolePermissions: {
  admin: ['users:read', 'users:write', 'users:delete'],
  user:  ['users:read:self'],
}
```

Then guard endpoints with `auth.checkPermission`:

```ts
const allowed = auth.checkPermission({ roles: principal.roles, permission: 'users:write' })
if (!allowed) return { status: 403, jsonBody: { error: 'Forbidden' } }
```
