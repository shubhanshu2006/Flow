# System design
## Invocation to verified result
A toolbar invocation or shortcut wakes the worker. Resolve the original tab, verify eligibility and inject a packaged isolated content script once per document. A document-scoped handshake returns a bounded context summary. The palette searches the registry locally. For a sensitive command, the worker freezes a plan, opens an extension-owned review surface and displays destination and proposed data. After approval it rechecks site access, document identity, selected revision and target. Apply once, collect evidence, show results and discard transient data. Stale previews require a new plan.

## Internal protocol
Use a discriminated, versioned envelope with type, request ID and bounded typed payload. Responses carry matching ID, status and a typed result or error. Strict runtime schemas reject unknown versions, message kinds, surplus properties, out-of-range lengths and unsupported encodings before privileged work. TypeScript alone cannot validate a received message. Use a single router with a sender-role allowlist. [Chrome messaging](https://developer.chrome.com/docs/extensions/develop/concepts/messaging)

| Direction | Allowed message examples | Authority check |
|---|---|---|
| Authorized document → worker | context summary, propose command, field status, result evidence | Derive identity from runtime sender.id, tab.id, frameId, documentId, origin and URL. Compare to expected live document. Treat labels and results as untrusted observations. |
| Internal review page → worker | review a pending operation, approve its exact revision, reject, cancel | Verify extension ID and exact extension-page URL/path and top-level context. Match pending operation and review instance. A content-script approval has no authority. |
| Worker → document | inspect target, apply selected fields, deliver one approved file, verify | Target precise tab and document. Receiver binds operation to original connected element, frame origin and page route. Return stale-target if any changed. |
| Worker ↔ storage | internal typed repository calls | Expose no message allowing caller-selected document reads, arbitrary URLs, selectors with privileged effects or generic script execution. |

Use short-lived single-use authority held by the worker, mapping operation ID to command, origin, tab/frame/document, element handle, revision, review digest and expiry. Consume synchronously before asynchronous dispatch to prevent duplicate approvals. Keep a bounded redacted operation ledger. On disconnect, expiry, revocation or worker restart invalidate outstanding authority. Reconcile ambiguous post-dispatch outcomes before a user can retry. Error categories distinguish unsupported, denied, stale, invalid, timeout, interrupted and site rejection.
