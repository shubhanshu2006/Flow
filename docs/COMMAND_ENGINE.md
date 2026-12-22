# Command engine
A command definition owns its unique ID, user-facing name, description, category, keywords, required context, required permissions, input/output schemas, typed handler, risk class, preview and confirmation rules, timeout and verification strategy. Validate registrations for duplicate IDs and missing policies at startup. The UI consumes this registry so adding a capability does not require a palette rewrite.

## Discovery and ranking
Collect counts/flags for forms, editable controls, file inputs, tables, links, selected content and enrolled sources only after invocation. Defer reading selected text and full tables until needed. Start with a bounded top-frame scan. While open, coalesce MutationObserver records for changed subtrees and invalidate handles on route changes. Disconnect on close. Omit Flow's own UI. Sparse or truncated context is a valid result. [DOM observation](https://dom.spec.whatwg.org/#mutation-observers)

Filter by capability and page support. Rank exact name or keyword match first, then applicable context, favorite and recent use, with stable command ID tie-breaking. Offer a permission request only when the corresponding action is chosen. An upload field raises “Attach document” above generic commands. An empty query on a table surfaces export. Missing matches produce a plain empty state. Suggest Ctrl+Shift+K where available, detect an unassigned command, expose toolbar fallback and point to chrome://extensions/shortcuts. [Chrome commands](https://developer.chrome.com/docs/extensions/reference/api/commands)

## Risk and verification
Read-only inspection needs a scoped invocation. Local mutations show their effect. Disclosure to a page or across sites needs an extension-owned review of exact fields/files and origin. Destructive/consequential steps require explicit confirmation. Application submission, purchases, secret collection and arbitrary code are prohibited tools.

Return per-target evidence. Distinguish attempted, locally completed, website accepted (specific UI acknowledgment), remotely verified (reliable service receipt), partial and failed. Indeterminate outcomes remain visibly unconfirmed. Count successful fields separately from skipped/failed ones. A click, event or timeout alone cannot establish a business outcome.
