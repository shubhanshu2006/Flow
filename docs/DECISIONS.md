# Architectural decisions proposed for approval
| Decision | Rationale | Trade-off and review trigger |
|---|---|---|
| Invoke on demand using activeTab | Align inspection with an explicit user gesture and reduce install-time access. | Additional enrollment for multiple tabs. |
| Put discovery in the page and sensitive confirmation in extension chrome/pages | A shared DOM gives helpful context but lets a page imitate or interfere with an overlay. | Extra interaction for disclosure. Test return-to-tab and keyboard focus on the first attachment journey. |
| Use document-scoped, one-shot plans | Same-origin navigation can preserve Chrome access while replacing the intended target. | More stale previews. Replanning has lower cost than an unintended disclosure. |
| Native file inputs with bounded JSON/Base64 transport first | Standardized FileList setter and portable default Chrome serialization give a narrow testable path. | Copies and ~33% encoded expansion before envelope overhead. Measure 5 MiB cap. Revisit structured clone with a confirmed Chrome floor. |
| Use extension IndexedDB and scoped trusted access | Transactions can keep file versions/defaults consistent. | Quota, migration and loss on uninstall remain. User retains originals. |
| Use local deterministic matching, typed state transitions and evidence levels | Explain why a command was suggested and resume safely after MV3 suspension. | More manual handoffs on ambiguous sites. Add adapters only for verified compatibility issues. |

These decisions establish a planning baseline. Browser floor, transport budget, retention defaults, vault unlock UX and performance thresholds are proposals requiring validation. Standards support is distinct from tested site compatibility. See [system design](SYSTEM_DESIGN.md), [vault](DOCUMENT_VAULT.md) and [acceptance plan](TESTING.md).

## Table export writer

Use fflate 0.8.4 (MIT, pinned, no runtime dependencies) exclusively for packaging locally generated workbook parts. Its license ships under licenses/fflate.txt. The npm installation audit reported no known vulnerabilities. The single-sheet writer emits a small fixed set of Open XML parts with text cells, column widths and a frozen heading row. It does not import spreadsheets, infer data types, generate formulas or attach external links. This keeps the writer independent of the profile and vault. Reassess a full spreadsheet library if editing, rich formatting or multi-sheet support becomes necessary.

## Calendar export

Use deterministic English date patterns and explicit review. All-day events use calendar dates. Timed deadlines are single instants stored in UTC. A named zone is resolved by sampling offsets on both sides of the requested wall time and round-tripping each candidate through Intl.DateTimeFormat. Missing years, ambiguous numeric dates and unresolved time zones require user input. A skipped hour blocks export, and a repeated hour requires choosing one UTC instant. No default time or event duration is inferred. Each export generates fresh event IDs. Calendar apps control imported reminders.
