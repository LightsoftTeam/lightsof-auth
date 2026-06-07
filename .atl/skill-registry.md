# Skill Registry — auth

Generated: 2026-06-06
Project: auth
Location: /Users/joseluis/Documents/lightsof/libraries/auth

---

## Project-Level Skills

These skills are scoped to this project and take precedence over user-level skills with the same name.

| Skill | Trigger | Source |
|-------|---------|--------|
| hexagonal-architecture | Design, implement, or refactor Ports & Adapters systems; any work touching domain, application, or adapter layers; boundary definitions, dependency inversion, use-case orchestration | `.claude/skills/hexagonal-architecture/README.md` |

**Governing standard**: `hexagonal-architecture` governs ALL spec, design, and apply phases for this project. Inject its compact rules into every sub-agent that touches source code or architecture decisions.

---

## User-Level Skills

| Skill | Trigger |
|-------|---------|
| branch-pr | When creating a pull request, opening a PR, or preparing changes for review |
| issue-creation | When creating a GitHub issue, reporting a bug, or requesting a feature |
| npm-publish | When the user says "publish", "release", "npm publish", "subir a npm", "publicar", "nueva versión", or asks about releasing a package |
| judgment-day | When user says "judgment day", "judgment-day", "review adversarial", "dual review", "doble review", "juzgar", "que lo juzguen" |
| skill-creator | When user asks to create a new skill, add agent instructions, or document patterns for AI |

> `go-testing` is a user-level skill but NOT relevant to this project (TypeScript, not Go).
> SDD skills (`sdd-*`) are orchestrator-internal; they are not listed here.

---

## Compact Rules (hexagonal-architecture)

Inject these rules in every sub-agent that touches source code or architecture:

```
HEXAGONAL ARCHITECTURE RULES (governing standard for auth project):
- Domain layer (src/domain): pure business rules only — no framework imports, no I/O, no SDK clients.
- Application layer (src/application): ports/inbound, ports/outbound interfaces + use-case classes. Use cases receive ports via constructor injection.
- Adapters layer (src/adapters/outbound): infrastructure implementations of outbound ports (bcrypt, jwt, cosmos, clock, crypto-id). Inbound adapters live in CONSUMER projects (Azure Functions), not this package.
- Composition root (src/composition/create-auth.ts): ONLY wiring location — instantiates adapters, injects into use cases, exposes facade.
- Dependency direction is always inward: adapters → application → domain.
- Ports model capabilities, not technologies (e.g., PasswordHasherPort, not BcryptPort).
- Errors are translated at boundaries: infrastructure errors → application/domain errors.
- Use cases are testable with simple in-memory fakes for ports (no real DB, no real bcrypt).
- Mapping stays in adapters, never inside use cases or domain.
- No side effects in domain entities: return new values/instances, never mutate shared state.
```

---

## Project Conventions (from CLAUDE.md)

- Status: placeholder project — only package.json and CLAUDE.md exist. No source code yet.
- Package name: `auth`
- Node.js / npm package (TypeScript target)
