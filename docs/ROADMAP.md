# Delivery roadmap
Phase 4 is the final milestone. See the [implementation record](IMPLEMENTATION.md#phase-4-completion) for verification and limitations.

| Phase | Deliverable | Evidence to exit |
|---|---|---|
| 0 · Research and planning | Repository and environment inventory, feature assessment, architecture, safety, local cost model and acceptance plan | Review the [decision record](DECISIONS.md) and [remaining risks](IMPLEMENTATION.md). Owner decides whether to authorize foundation work. |
| 1 · Extension foundation | WXT, React, strict TypeScript, Tailwind, MV3 worker, injected isolated content UI, popup/options, typed messaging, settings storage, permissions, command registry, context detection, search and shortcut | Install production build, open palette on an eligible page, rank a harmless contextual inspection command, reject invalid messages and recover after worker restart. |
| 2 · Profile and document vault | Profile CRUD, metadata/version/default management, storage, preview/deletion, secure retrieval, native input detection, approved attachment and verification | Restart persistence, attachment consent, integrity and negative disclosure tests pass using disposable data. Resolve vault lock and transfer budgets. |
| 3 · Form filling | Deterministic classification, confidence, editable preview, native and tested controlled inputs, vault integration | Field-by-field outcome evidence, no unintended overwrites, no application submission or sensitive collection. |
| 4 · Everyday productivity | Table extraction, CSV/XLSX/JSON/Markdown, selected-tab search/comparison, image processing and deadline extraction | Export round trip, provenance, local size validation and date confirmation verified. |

After every implementation milestone run type checking, lint, relevant automated tests and production build. Fix failures and record the tested versions, manual reproduction steps and remaining limits.
