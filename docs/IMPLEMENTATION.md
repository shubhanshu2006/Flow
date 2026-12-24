# Progress and open issues
## Phase 0 record · 12 December 2026
Inspected the Windows workspace, AGENTS.md and the complete product context. Initial inventory consisted of those two Markdown files and Git metadata on master with no commits. Observed Node 22.19.0, npm 11.6.2, Git 2.55.0 and a pnpm command on PATH. No package manager has been selected for the project. The Chrome executable was not on PATH in this check; installed browser version remains unverified.

Phase 0 produced the documents indexed in the [README](../README.md), covering scope, official API evidence, interfaces, feasibility, threat model, costs, staged work and acceptance criteria. The reviewed mechanisms support a conditional Chrome desktop design. No runtime functionality, dependencies, real-site compatibility results or performance measurements exist. Type checking, lint, automated tests and production build have no runnable targets in this documentation-only checkout.

## Risks to retire
| Open issue | Decision point and evidence needed |
|---|---|
| Browser floor and shortcut conflicts | In Phase 1 identify minimum supported Chrome for document-targeted messaging/injection. Confirm WXT tooling on the installed Node version and smoke-test both invocation paths. |
| Native inputs vs real uploaders | In Phase 2 test native, immediate-upload, rejecting and rerendering fixtures, then permitted representative sites. Publish what each observation proves. |
| Transfer limits and worker loss | In Phase 2 measure peak memory and latency at/around the proposed cap and interrupt dispatch. Keep manual fallback when state is unclear. |
| Protection at rest and user recovery | Before Phase 2 real-data use, review passphrase burden, key lifetime, loss/reset policy and retention with the owner. Exercise lock, migration and tamper cases. |
| Controlled forms and sensitive field detection | In Phase 3 evaluate ambiguous fields, framework reversion and user edits. Publish fixture coverage and unsupported categories. |
| XLSX dependencies, ambiguous dates and cross-tab grants | At Phase 4 evaluate writer license/advisories and independently parse output. Test consent per tab and ambiguous source formats. |

## Phase 1 · Extension foundation

The owner approved Phase 1 after reviewing Phase 0. The workspace now contains a production WXT/React MV3 build, isolated on-demand palette, toolbar and options pages, runtime-validated messages, document-targeted command delivery, trusted local settings and four deterministic structural inspection commands. The unit-tested registry filters by available context and search text. A debounced observer updates the bounded snapshot while the palette is open. Form values, link destinations and page text are outside the scan.

The production manifest declares activeTab, scripting and storage with no persistent host access or static content scripts. Chrome enforces the temporary site grant at injection. Only the packaged popup can request opening and only the options page can change appearance. Phase 1 uses npm with a lockfile and WXT 0.21.5 on Node 22.19.0. Chrome 120 is the configured minimum.

Verification commands and unpacked installation instructions are in the [README](../README.md). Automated coverage includes context/search ranking, strict schema rejection, the production manifest, settings persistence, sender-role rejection, actual toolbar invocation, keyboard selection, Escape/focus restoration and worker termination followed by a fresh settings read. The browser fixture uses Playwright Chromium 160.0.8195.19. The shortcut was registered in Chromium. Headless page key injection did not trigger the global browser accelerator. Manually check the physical shortcut using the README steps on minimum and current stable Chrome. The 5,000-element local fixture met the proposed 300 ms p95 target. On Windows with an AMD Ryzen 5 5600H, 30 cold trials measured 73 ms p95 and 30 warm trials measured 94 ms p95, from invoking the popup button to a visible command input. Cold trials reloaded the document and stopped the worker. Warm trials reused the document and worker. This excludes opening the toolbar bubble. To reproduce, set FLOW_BENCHMARK=1 when running the browser suite. Type checking, lint, unit tests, the production build and packaged Chromium tests passed. npm audit reported zero known vulnerabilities at verification time.

## Phase 2 · Personal profile and document vault

Implemented the authorized phase with a single encrypted local profile, repeatable profile entries, import and replacement, category defaults, tags, descriptions, previews, download and deletion. A separate review tab binds a single-use approval to the chosen file, version, site, document and native target. The production manifest retains the three Phase 1 permissions. See [vault operation](DOCUMENT_VAULT.md), [storage](DATA_MODEL.md) and [security](SECURITY.md) for the boundaries.

Packaged Chromium tests exercised relaunching the same browser profile, changing the passphrase, rendering a synthetic PDF, comparing download bytes and rejecting a tampered encrypted record. An immediate-upload fixture checked cancellation, cross-tab impersonation, target replacement, revision changes, interruption, single use and byte-for-byte delivery at 5 MiB. A widget that cleared its input yielded an unconfirmed outcome. One local 5 MiB run took 316 ms from approval to reported local selection, including the delayed field recheck. This is a fixture measurement; peak memory and lower-end device performance remain uncharacterized.

Type check, lint, unit tests, build and browser verification commands are in the [README](../README.md). The next planned phase is deterministic form matching and reviewed field filling. Phase 3 requires approval. Manual compatibility checks on representative permitted sites, minimum Chrome and independent security review remain outstanding.

### Phase 2 verification follow-up, 22 December 2026

Type checking, lint, unit tests, production build and both packaged Chromium suites passed. The vault rejected empty files and files one byte above 5 MiB. Neither appeared after reopening the vault. Navigating to another same-origin form before approval left its input empty and the fixture received no bytes. A change handler that set a custom validity error and stopped propagation produced the expected rejection message. The exact-limit transfer took 350 ms in this run. Peak memory and interruption after dispatch remain open.

### Phase 2 interruption and memory checks, 22 December 2026

The local receiver stopped the service worker after receiving all 5 MiB and before returning control to the field handler. Flow reported an unconfirmed result. The file remained selected, the receiver saw exactly one byte-identical upload during the check and the restarted worker refused the old review. Type checking, lint, unit tests, build and both packaged browser suites passed.

A separate successful transfer within the same run took 375 ms. Across nine samples, Chromium private bytes rose from 588 MiB to a sampled peak of 681 MiB. This single Windows run does not establish an upper bound or isolate extension allocations. Keep the 5 MiB cap pending lower-end device testing. See TESTING.md for reproduction.

## Phase 3 · Reviewed contact filling · 22 December 2026

The owner approved Phase 3. The first milestone adds Fill contact fields, an editable trusted review and per-field local status after a 150 ms recheck. See FORM_ENGINE.md for supported fields and README.md for manual verification. No new permissions, dependencies or storage schema changes. Type checking, lint, unit tests, production build and both packaged Chromium suites passed. The fixture confirmed cancellation, a successful edited name, preservation of a manually entered email, skipped replacement, delayed reversion and native rejection. No form submission was observed.

Remaining Phase 3 work includes repeatable profile sections, other native controls, controlled React and multi-step fixtures, and broader sensitive-field coverage. Later page changes and server outcomes are unverified. Phase 2 compatibility and independent review checks remain open.

### Phase 3 · Repeatable entries and controlled forms · 22 December 2026

Fill profile fields replaces Fill contact fields. Whole Address and Education entries can be reviewed for compatible text inputs and textareas. Choosing another saved entry clears the field checkbox. Edits affect the current review only. The label reader excludes nested control contents so React updates to textarea text nodes no longer invalidate an otherwise unchanged target.

Type check, lint, unit tests, production build and both packaged Chromium suites passed. The two-step React fixture retained the chosen multiline address, reverted the controlled email and accepted an edited education entry after a separate review. Duplicate address inputs, date and consent stayed untouched. The fixture recorded zero submissions. No new permissions, storage migrations or packages were added.

Individual address and education components, dates, select controls, radio groups and checkbox filling remain outside this milestone. Real-site and minimum-browser compatibility remain unverified.

### Phase 3 · Address components, dropdowns and graduation dates

Optional details on saved addresses and education entries feed the existing profile review. Switching entries clears that section's selections. Older free-text entries still work. See the README for setup and FORM_ENGINE.md for supported controls. No new packages, permissions or database version changes.

Type checking, lint, all nine unit tests, production build and both packaged Chromium suites passed. The fixture preserved a leading zero in a postal code, selected India by label, skipped duplicate state options, rejected a changed option value and left a misleading verification-code input empty. It skipped a graduation date below the minimum and applied a valid date on fresh review. Radio groups and checkboxes remain manual. Real-site and minimum-browser compatibility remain unverified.

### Phase 3 · Reviewed radio groups and skills checklists

Implemented city, state and country radios and one optional skill checkbox per review. The group must be empty and match the supported structure documented in FORM_ENGINE.md. Existing selections stay untouched. No additional permissions, dependencies or storage changes.

Type checking, lint, 10 unit tests, production build and both packaged Chromium suites passed. The local fixture selected India and TypeScript, preserved a preselected state and left consent and marketing unchecked. Manual selection and a cloned checkbox during review each produced Skipped. Custom widgets, multiple skills per review, controlled React group behavior, minimum Chrome and representative sites remain unverified. Phase 3 remains in progress.

### Phase 3 · Controlled React group validation

The packaged Chromium suite exercised React 19.3.1 radio and checkbox groups. Both fixtures initially showed India and TypeScript selected. The fixture listening to input events retained both after a rerender. The change-only fixture never stored them in React state and cleared both on rerender. Neither recorded option clicks or submissions. Flow now reports Selected locally for retained group selections and warns that sites may reset them. Users must select manually on incompatible forms.

Type checking, lint, 10 unit tests, production build and both packaged Chromium suites passed. See TESTING.md for reproduction. Custom widgets, representative sites and minimum Chrome remain unverified. Phase 3 remains in progress.

### Phase 3 · Browser compatibility and custom picker fallback

The form engine now skips recognized custom picker inputs, datalists and ARIA-disabled or readonly controls. It rechecks eligibility after approval. A packaged test confirmed that a phone field changed into a combobox remained untouched.

Type checking, lint, 10 unit tests, production build and both packaged Chromium 160 suites passed. The separate npm run test:forms fixture passed on Chrome for Testing 120.0.6099.109, Chromium 131.0.6778.33, Chromium 148.0.7778.96, Chrome 159.0.8154.110 and Chromium 160.0.8195.19. The isolated fixture uses a substitute message transport. It verified native input and select behavior, excluded widgets, sensitive inputs, frames and shadow trees, and checked the outgoing proposal shape. See TESTING.md for reproduction.

The temporary unsigned Chrome 120 archive matched the size and checksum in Google Storage metadata. The temporary files were removed after testing. Full extension testing on minimum and stable Chrome, physical shortcuts and permitted representative sites remain open. Phase 3 is still in progress.

## Phase 3 completion

Phase 3 meets the roadmap exit criteria for the controls in [Form detection and matching](FORM_ENGINE.md). Phase 4 has not started and requires approval. The [test instructions](TESTING.md#reproduce-phase-3-checks) cover automated reproduction and the manual shortcut check.

| Exit criterion | Evidence |
|---|---|
| Reviewed, per-field outcomes | The packaged suite exercises editable and unchecked suggestions, native controls, a multistep React fixture, local selection, invalidity, skipped changes and site reversion. A separate command and approval handle files. |
| No unintended overwrites | Existing entries, manual edits, replaced targets, changed option lists, a new widget role and a new OTP designation were preserved or skipped. Wrong-tab, canceled and consumed review requests were denied. |
| No application submission | Synthetic submission counters remained zero. Two public practice pages accepted a local synthetic email edit without navigation or submission. Scripts and subsequent requests were blocked, so this covers markup only. |
| Sensitive data excluded | Instrumented password, OTP and payment value accessors were never invoked in the standalone fixture. Proposals contained only fixed keys, reason codes and tokens. This evidence covers the tested signals. A misleading site can still mislabel fields. |

Type checking, lint, 10 unit tests and the production build passed. The standalone form engine passed on Chrome for Testing 120.0.6099.109, Chromium 131.0.6778.33 and 148.0.7778.96, installed Chrome 159.0.8154.110 and Chromium 160.0.8195.19. Both packaged suites passed on Chrome 159 and Chromium 160. The Chrome 159 run also exercised [QA Practice](https://www.qa-practice.com/elements/input/email) and [Test Automation Practice](https://testautomationpractice.blogspot.com/) with disposable data.

Chrome 120 loaded the production worker and registered the accelerator. The first packaged vault test exposed a PDF preview failure. Switching the reader and worker to the existing PDF.js compatibility build restored rendering, relaunch, download and tamper checks. No production permissions, dependencies or paid services were added.

Chrome 120 lacks the toolbar test API. A headless synthetic keypress did not activate the browser shortcut. Physical shortcut activation and the complete Chrome 120 toolbar-to-review path remain manual compatibility checks. Controlled groups may reset on rerender. Other unsupported cases remain manual as described in FORM_ENGINE.md. No claim of general site compatibility or production readiness is made.

## Phase 4 · Table preview and local file export

The owner approved Phase 4. The first milestone adds Export a table to the palette. A one-time grant opens an extension preview with table selection, a header switch, 25-row preview pages, column selection, optional deduplication and optional source origin and path. Export Excel, CSV, JSON or Markdown from the snapshot. See [usage](../README.md#export-a-table), [privacy](SECURITY.md#table-export), [writer choice](DECISIONS.md#table-export-writer) and [test instructions](TESTING.md#phase-4-table-exports).

The top-document reader considers the first 12 tables and accepts regular grids up to 1,001 rows including headings and 100 columns. Shared scan budgets are 20,000 cells, 500,000 text characters and 80,000 visited cell nodes. Cells over 8,192 text characters, merged or nested tables and uneven rows are unsupported. Oversized grids are skipped. Text spacing is normalized. CSS, pagination and virtualization may limit what is extracted. JSON also limits repeated heading size. No browser permissions were added.

Type checking, lint, 13 unit tests, production build and packaged suites passed on Chromium 160 and installed Chrome 159 in the final separate runs. During verification, a stale palette could race toolbar invocation after worker termination. The test now dismisses old palettes first. Avoid rebuilding the output directory during browser runs. The export scenario confirmed all four downloads, source redaction, hidden and control exclusions, column selection, deduplication and one-use preview. Independent openpyxl 3.1.5, CSV and JSON checks passed on downloaded fixtures including Unicode, quotes, leading zeros and inert formula-like text. Desktop Excel and Chrome 120 export behavior remain unverified.

At this milestone, selected-tab comparison, image tools and deadline extraction remained pending.

### Phase 4 · Search and compare selected tabs

The palette now offers Add tab to search and compare. The comparison view accepts up to six sources in one window, reads only checked tabs on request and keeps snapshots in memory. Search is literal and case-insensitive, with up to ten excerpts per tab. The comparison aligns main headings, definition pairs and two-column table rows by label. Missing or unequal values are flagged. Go to tab returns to the original page. See [usage](../README.md#search-and-compare-tabs) and [access boundaries](SECURITY.md#cross-tab-search-and-comparison).

Each scan is limited to 10,000 nodes, depth 64, 60,000 text characters and 40 structured pairs. Large pages can produce partial results. Only rendered top-document content is considered. The tool cannot infer equivalent labels, normalize currencies, inspect frames or search form fields. Refresh snapshots after dynamic page updates.

Type checking, lint, 16 unit tests, the production build and both packaged suites passed on Chromium 160 and Chrome 159. A three-tab local fixture verified separate enrollment, unchecked defaults, unrelated source exclusion, label comparison, return navigation, stale source removal, partial results and deselection. No new packages, browser permissions or services were added. Chrome 120 cross-tab behavior and live-site comparison remain unverified. Phase 4 is in progress with image processing and deadline extraction pending.

### Phase 4 · Local image processing

Image tools are available from the popup, command palette and supported vault previews. The editor supports still JPEG, PNG and WebP images, proportional or independent resizing, quality selection, decimal KB budgets, before-and-after previews, downloads and separate vault copies. Input and verified output are limited to 15 MiB, 8,192 pixels per side and 16 megapixels. Vault storage retains its 5 MiB limit. JPEG and WebP use a bounded quality search down to 40%. PNG is lossless. Flow blocks download if the requested budget is unmet. The user checks readability. See the README and TESTING.md for reproduction.

Type checking, lint, 19 unit tests, production build and both packaged suites passed on Chromium 160 and Chrome 159. Independent Pillow 13 checks verified the JPEG, PNG and WebP downloads, dimensions, transparency behavior and JPEG byte budget. The Chromium 160 JPEG measured 29,893 bytes for a 30,000-byte target. Both impossible 1 KB tests withheld downloads. The vault test confirmed an independent v1 copy and byte-identical original. No new runtime dependencies, permissions or services were added.

Animation, automatic website-specific image preparation and direct upload from the editor are outside this milestone. Phase 4 remains open for deadline extraction and reviewed calendar export.

## Phase 4 completion

Find deadlines completes the approved everyday productivity scope alongside table export, selected-tab comparison and image tools. See [usage](../README.md#find-deadlines-and-export-a-calendar), [test instructions](TESTING.md#phase-4-deadline-export) and [privacy](SECURITY.md#deadline-review).

The review shows excerpts and editable titles, dates, times and zones. All events start unchecked. Missing years and ambiguous numeric dates require correction. Timed events need a zone or offset. The exporter blocks nonexistent times and requires a choice for repeated hours. Calendar files support date-only entries, UTC timestamps, optional display alarms and optional source links. No new runtime dependencies, permissions, paid services or backend were added.

Type checking, lint, 24 unit tests, the production build and both packaged browser suites passed on Chromium 160 and Chrome 159. The synthetic browser scenario confirmed ambiguity handling, daylight-saving checks, one-time review and selection. An independent icalendar 7.3.3 parser verified downloaded files with two events, a Unicode title, the UTC conversion, an all-day date, sanitized links and one reminder.

This is a candidate finder for supported webpage text. It scans up to 60,000 characters, 10,000 nodes and 40 distinct suggestions. It may miss relative dates, ranges, unsupported languages, hidden or dynamic content and dates in documents. It cannot tell whether every detected date is actionable. Calendar-client import behavior, reminder delivery and Chrome 120 deadline export remain unverified.

## Final feature scope

The owner closed the roadmap at Phase 4. Later proposals were removed from the documentation. No extension code or tests needed removal.

## Interface refresh

Updated the popup, command palette, vault, settings, comparison, calendar, image and export screens. Shared styles cover focus, spacing and actions. Theme selection applies to the command palette. The popup stays dark and tool pages stay light. No new permissions or dependencies.

Type checking, lint, 24 unit tests, production build, both packaged tests and the form compatibility test passed. Inspected popup, settings, locked vault, image selection and both palette themes in Chromium 160. Rebuilt Flow-Chrome.zip with the manifest at the root.

Hid scrollbars only inside the command palette. Checked zero scrollbar width, wheel scrolling and keyboard access to the last command in both themes in Chromium. Type checking, lint, 24 unit tests and production build passed. Updated Flow-Chrome.zip.
