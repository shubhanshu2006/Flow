# Product requirements
Flow helps people complete everyday tasks from a Chrome command palette. The [roadmap](ROADMAP.md) ends at Phase 4.

## Core experience
Open Flow from the keyboard or toolbar, search available commands and review sensitive actions before applying them.

## Feature feasibility and boundaries
| Capability | User outcome and local mechanism | Boundary and fallback |
|---|---|---|
| Form filling | Preview and edit suggestions for standard controls, repeated education or work sections and approved custom answers. Apply selected values and verify per field. | Ambiguous mappings need review. User advances steps and submits. See [form engine](FORM_ENGINE.md). |
| Document vault | Import, preview, categorize, tag, replace, download and delete files. Keep multiple versions and a category default. Approve a specific attachment. | Native file inputs first. Present manual selection for incompatible widgets. See [vault](DOCUMENT_VAULT.md). |
| Tables | Preview HTML tables and export CSV, XLSX, JSON or Markdown. | Only loaded, supported tables are available. |
| Selected tabs | Search and compare authorized pages locally. | Each source requires permission. |
| Images | Resize, compress and convert JPEG, PNG and WebP images locally. | Check the output before saving a copy. |
| Deadlines | Review dates found in webpage text and export an ICS file with an optional reminder. | The calendar app handles import and notifications. |

All commands run locally. See the [implementation record](IMPLEMENTATION.md) for tested behavior and limitations.
