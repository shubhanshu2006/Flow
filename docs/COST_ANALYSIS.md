# Costs and dependency decisions

Phase 2 includes Dexie 4.4.7 for local IndexedDB transactions and pdfjs-dist 6.5.438 for local PDF previews. Both use Apache-2.0 licenses, included in the production package. The PDF parser loads on preview. Phase 2 adds no host permissions, backend, credentials, metered API or recurring service expense.
Estimated mandatory recurring API, hosting, database, storage and authentication expense is **$0/month** for the extension. Work runs on user devices. Website bandwidth, device disk/CPU and engineering/support time are real resource costs. Unpacked development needs no store registration. Chrome Web Store publication carries a separate one-time developer registration fee. Verify the amount at registration. [Chrome Web Store registration](https://developer.chrome.com/docs/webstore/register)

| Timing | Proposed choice | Benefit and cost control |
|---|---|---|
| Foundation | WXT, React, strict TypeScript, Tailwind, cmdk and Zod | Packaged MV3 entrypoints, keyboard navigation and runtime schemas. Use component state first. Introduce shadcn/ui or Zustand only for a concrete gap. [WXT](https://wxt.dev/guide/essentials/entrypoints.html), [cmdk](https://github.com/pacocoursey/cmdk) |
| Quality | Vitest, ESLint, Prettier, Playwright with bundled Chromium | Local dev dependencies. Persistent browser profile exercises extension boundaries. [Playwright extension testing](https://playwright.dev/docs/chrome-extensions) |
| Vault | Local Dexie core, IndexedDB, native File/Blob, Web Crypto and DataTransfer | Local transactions and binary storage. Dexie Cloud is unnecessary. [Dexie](https://dexie.org/) |
| Phase 4 | Local table and calendar writers, fflate for XLSX packaging and browser image processing | Check licenses, output compatibility and memory limits. |

Before installing each pinned release, verify upstream provenance, maintenance, Node/Chrome compatibility, license and bundled transitive notices, advisories and package footprint. MIT and Apache-2.0 components require preserving applicable notices. Model weights, fonts and other assets require separate checks. Document results with the lockfile. No package version or legal clearance was approved in Phase 0.
