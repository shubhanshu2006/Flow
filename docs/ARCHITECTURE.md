# Architecture
Target Chrome desktop, Manifest V3. Package all executable assets locally. WXT with React, strict TypeScript and Tailwind supplies the build and UI. Keep browser operations behind narrow adapters so detection, matching, ranking and verification rules can run in unit tests. [WXT entrypoints](https://wxt.dev/guide/essentials/entrypoints.html), [Chrome extension CSP](https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy)

| Execution context | Ownership | Lifetime |
|---|---|---|
| Extension service worker | Route messages, validate sender/permission, authorize tool calls, coordinate storage, schedule and reconcile work. Register event listeners at startup. | Event driven, no DOM. Persist resumable intent and outcomes. Invalidate volatile approvals on termination. [Worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle) |
| Isolated content script | On user invocation inspect bounded DOM signals, hold ephemeral element references, render Shadow DOM palette and perform scoped operations. | One authorized document. The host shares and can mutate the DOM. [Content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) |
| Toolbar popup | Launch commands and explain blocked or unbound shortcuts. | Transient. Closing the popup must never imply approval. |
| Extension-owned options/dashboard | Manage profile, vault and permissions. Use a top-level extension page for sensitive previews, unlock and approval. | Independent of host styling and page scripts. Bind preview to the original destination even when switching tabs. |
| Storage | Trusted extension contexts use versioned IndexedDB transactions. Small preferences may use restricted chrome.storage.local. | Per extension/browser profile. Content scripts must never open the vault using the website origin. [Storage and cookies](https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies) |

## Permission budget
Phase 1 proposes activeTab and scripting for user-triggered injection. Add storage only when using chrome.storage. Declare the command shortcut and toolbar action in the manifest. A browser command or action can grant temporary access to the invoked tab's main-frame origin. Same-origin navigation may retain the browser grant, while Flow always invalidates document-bound approvals. Browser pages and other protected surfaces get a toolbar explanation. Do not request blanket install-time hosts, tabs, debugger, cookies or unlimitedStorage. [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab), [scripting](https://developer.chrome.com/docs/extensions/reference/api/scripting), [commands](https://developer.chrome.com/docs/extensions/reference/api/commands)

Enroll each source tab through explicit invocation. Limit inspection to the authorized top frame.

## Proposed repository layout
WXT entrypoints live in src/entrypoints. Shared command and message logic lives in src/core. Feature modules cover forms, vault, tables, comparison, images and deadlines. Keep browser fixtures and verification suites under tests. Inspect the generated manifest for unintended host access or static injection.

The registry and intent engine choose candidate tools. Only the permission and safety engine can authorize their execution. Verification reports evidence to the UI.
