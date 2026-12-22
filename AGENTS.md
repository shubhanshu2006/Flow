# Flow — Agent Instructions

## Project Context

Flow is a universal, context-aware browser automation and productivity extension.

Before planning, implementing or modifying any feature, read `docs/PROJECT_CONTEXT.md` and the relevant project documentation.

Use `README.md` as the documentation index. Check `docs/ROADMAP.md` and `docs/IMPLEMENTATION.md` for the approved scope and current review gate. Consult `docs/SECURITY.md` and `docs/TESTING.md` when changing a trust boundary or acceptance criterion.

## Core Principles

- Local-first architecture.
- Deterministic local execution.
- Privacy and security by design.
- Modular and maintainable architecture.
- Zero mandatory recurring API and infrastructure costs.
- Prioritize real user value over unnecessary complexity.

## Development Rules

- Follow the approved implementation roadmap.
- Keep feature work within Phases 0 through 4.
- Do not introduce paid APIs or services without explicit approval.
- Do not introduce unnecessary dependencies.
- Use strict TypeScript and maintain separation of concerns.
- Follow Chrome Manifest V3 requirements.
- Request minimum necessary browser permissions.
- Never expose sensitive user data or private API keys.
- Never claim functionality is complete without verification.
- Avoid modifying unrelated files.

## Documentation

Read relevant documentation before making architectural or implementation changes.

Maintain documentation alongside implementation.

Record important architectural decisions, completed work, known limitations and pending tasks.

## Verification

After each implementation milestone:

- Run type checking.
- Run linting.
- Run relevant tests.
- Run the production build.
- Resolve discovered errors.
- Update implementation documentation.

## Current Phase

Phase 4 is complete and is the final milestone. Maintain the existing features and their tests. See `docs/IMPLEMENTATION.md` for evidence and limitations.
