# Verification plan

## Reproduce Phase 3 checks

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run test:forms` and `npm run test:browser`. The standalone form fixture throws if the engine reads or writes the value of a marked password, OTP or payment input. Packaged tests reject requests from another tab, canceled and consumed review tokens, and inputs changed to an OTP or picker during review.

For installed Chrome 159 on Windows, use a fresh PowerShell session after the build. Playwright creates disposable profiles. The optional practice check fetches public HTML from QA Practice and Test Automation Practice. The fixture blocks other page traffic, scripts and form actions and checks only a synthetic email selection. Leave FLOW_PRACTICE unset for local-only tests.

```powershell
$env:FLOW_EXTENSION_BROWSER = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
$env:FLOW_LOAD_API = '1'
$env:FLOW_PRACTICE = '1'
npm.cmd run test:browser
```

For Chrome for Testing 120 use a separate shell, set FLOW_EXTENSION_BROWSER to its executable and leave FLOW_LOAD_API unset. Run `node --test tests/vault-persistence.test.mjs`. The full toolbar suite needs a newer browser with Extensions.triggerAction. To check the accelerator manually, load the unpacked build in an isolated profile, verify the binding at chrome://extensions/shortcuts and press Ctrl+Shift+K on a permitted HTTP page. Review one synthetic field, cancel, then repeat and approve. Confirm only that field changed and the page stayed open.

**Phase 2 evidence.** The packaged Chromium suites in `tests/browser.test.mjs` and `tests/vault-persistence.test.mjs` passed alongside the unit suite, type check, lint and production build. The local receiver compared the 5 MiB payload with its source bytes. Negative cases include stale targets and revisions, wrong review tab, canceled and interrupted approval, and a site clearing its file input. A persistent-profile relaunch verified the PDF preview and download after passphrase rotation. The storage suite injected a low-capacity estimate and aborted a real IndexedDB transaction, then verified the original file survived. These simulate failure modes without filling the user's disk. The locked dependency audit reported zero known vulnerabilities at verification time.
These are proposed acceptance tests. Phase 0 researched the mechanisms and did not execute an extension. Use deterministic unit fixtures, a real extension origin for integration tests and Playwright's bundled Chromium with a persistent context for end-to-end tests. Add manual checks in the declared minimum Chrome and current stable before claiming support. Keep fixtures synthetic. [Playwright extension testing](https://playwright.dev/docs/chrome-extensions)

| Phase / case | Observable pass condition |
|---|---|
| 1 · Install and invoke | Production manifest is MV3 with only budgeted permissions. Configured shortcut and toolbar each open exactly one palette on an eligible page. Restricted page and unbound shortcut show actionable feedback. Escape restores focus. Keyboard-only user can search and select. |
| 1 · Context and performance | On fixtures with a form, upload, table or neither, eligible commands rank deterministically. Large SPA mutation bursts produce bounded scans. Proposed budget is p95 first usable palette within 300 ms on a defined 5,000-node fixture. Record hardware, cold/warm results and 30 trials each. |
| 1 · Messaging and lifecycle | Malformed payload, wrong role, stale document and revoked permission cause zero privileged actions. Stop worker with DevTools detached for the actual restart test. Next invocation restores settings and registers one handler. |
| 2 · Storage | Add/edit profile, store two résumés, select default, restart a persistent profile and compare bytes. Replace/delete and simulate quota or migration failure. No dangling defaults or partial revision. Locked/corrupted records reveal no plaintext. |
| 2 · Native attachment | Exercise actual palette/review entrypoints with a fixture that uploads immediately on change. Zero bytes delivered before approval or after cancellation. Exactly one approved selection reaches the intended document. Compare fixture receiver bytes against original; assert local-only, UI-acknowledged and receipt-backed outcomes separately. |
| 2 · Adverse attachment | Test empty/over-budget files, exact limit, wrong accept/size, stale version, target replacement, same-origin navigation, forbidden frame, repeated approval and worker interruption on both sides of dispatch. No unintended files, recipients or retries. Unknown result stays unknown. |
| 3 · Forms | Cover text, date, textarea, select, grouped radio, checkbox, controlled React input, repeated address, SPA rerender and multi-step fixture. Verify every approved supported value after render. Conflicts require review, unknowns stay blank, manually edited fields survive. Zero submissions and zero secret values in messages, logs or storage. |
| 4 · Export and tabs | Parse exports independently, including Unicode, quotes, formula-like text and leading zeros. XLSX opens as a workbook with expected cells. Cross-tab search returns only enrolled sources with correct provenance. Revoking one source yields a partial result. |
| 4 · Image and dates | Original hash stays identical. Independently decode derived image, check type/dimensions/byte limit and show failure if infeasible. Parse ICS independently and test ambiguous date and timezone across daylight-saving transitions. |
| All · Local cost/privacy | Disable external network on local fixtures. Core operations complete with no provider, authentication or backend. Inspect extension-origin requests for zero unsolicited traffic. Verify delete-all clears records, cached previews and pending grants. |

For manual site checks use permitted representative pages, test accounts and disposable data. Record browser/version, fixture or site class, frame type, expected/observed result and redacted evidence. Never submit a real application as a test. Track unsupported cases separately from regressions. Run strict type check, lint, relevant tests and production build at each implementation milestone, then record exact commands and outcomes in [progress](IMPLEMENTATION.md).

## Phase 2 transfer measurements

On Windows, run npm.cmd run build, then set $env:FLOW_MEMORY = '1' in PowerShell and run npm.cmd run test:browser. Remove-Item Env:FLOW_MEMORY restores normal runs if the variable was previously unset.

The optional sampler sums PrivateMemorySize64 for the disposable Chromium process IDs reported immediately before approval. It sleeps 10 ms between reads until the review reports the result. Sampling overhead and scheduling can miss brief peaks. The sample includes unrelated browser allocations and excludes processes started later. Compare results across several runs on the same machine.

The interruption fixture uses a synchronous local upload to hold the page change handler while the receiver closes the worker. Check that the review reports uncertainty, the file remains selected, the old operation is refused and the receiver records one intact payload. This fixture uses disposable data only.

## Phase 3 contact milestone

Use `npm run test:forms` for standalone DOM compatibility. To include more local Chromium-family browsers, set `FLOW_FORM_BROWSERS` to absolute executable paths separated by the platform path delimiter (semicolon on Windows). The test always includes bundled Chromium. Each launch uses a fresh context and an intercepted synthetic page. Vite builds the form target module in memory and a test transport captures proposals. The fixture checks message contents, event targets, manual fallback for widgets, frame and shadow boundaries, and a control changing roles after preview.

This test does not exercise MV3 loading, toolbar permissions, vault storage or the actual review UI. Run `npm run build` followed by `npm run test:browser` for packaged Chromium coverage, including a phone input that becomes a combobox while the review tab is open.

Steps 3 and 4 of the React fixture compare controlled country radios and skills checkboxes. Approve India and TypeScript, verify the local selection message, then force a rerender. The input-aware fixture should retain both choices in React state and the DOM. The change-only fixture should lose both on rerender. Neither should observe a click on the options or a submission.

The grouped-control fixture approves a country and one skill, then checks the exact selected values including a prefilled state. Consent and marketing controls must stay unchecked. In a fresh review, change the country manually and replace the skill input with a clone. Both results must be skipped and the manual selection preserved.

Run the unit and packaged browser suites from the README. The local fixture covers explicit selection, cancellation, edit-before-apply, preservation of manual edits and existing content, replacement, delayed reversion, native custom validity and no submission. Sensitive and hidden controls share hints with eligible inputs.

The browser suite also bundles `tests/controlled-form.jsx` in memory with the installed Vite toolchain. Verify that switching between two saved addresses clears the previous selection. React should retain a multiline address and revert a controlled email. The second step requires manual advancement and fresh approval. Compare the edited education entry with the React state and verify that duplicate address inputs, the date, consent and submit count remain untouched.

The structured profile fixture in tests/vault-scenario.mjs saves two addresses and two education entries. Check that switching addresses resets all related approvals, leading zeros survive, a unique country label selects the expected option, duplicate state labels and changed option values are skipped, and date limits are enforced. A verification-code label must override a misleading postal-code token.

## Phase 4 table exports

Run the standard unit and packaged Chromium suites after building. The table scenario opens the command through the toolbar on a synthetic page. It switches tables, filters columns, removes duplicates, checks provenance, changes the underlying page, downloads all four files and rejects a second snapshot request after reload. It checks that secrets, hidden rows, URL query parameters and fragments are absent.

For independent file verification set FLOW_EXPORT_FIXTURES=1 before running npm run test:browser. This writes the four synthetic files under test-results. Run python tests/verify-exports.py with openpyxl 3.1.5 available in a temporary Python environment. It checks workbook cell types, exact values, CSV quoting, JSON keys and sanitized source paths. Markdown escaping is covered by the JS tests. Python is optional and never runs in the extension.

## Phase 4 selected tabs

Use npm run test:browser after building. The synthetic comparison scenario opens three local pages and adds two through separate toolbar invocations. A settings-page request and replayed ticket must fail. Verify unchecked defaults, single-source search, local search across both selections, provenance without query strings and fragments, excluded form and editable text, aligned prices, identical row filtering, return to the original tab, source removal after navigation, a partial scan and clearing on deselection. Unit cases cover literal search, repeated labels, missing values and message limits.

## Phase 4 image tools

Run the normal unit and packaged browser suites. The image scenario creates a deterministic 640 × 480 PNG with a transparent corner. Verify proportional and independent resizing, a 30 KB JPEG target, infeasible 1 KB JPEG and PNG requests, conversion to WebP, stale output invalidation, malformed-file rejection and a separate encrypted vault copy. The original vault download must match every input byte.

For an independent pixel check, set FLOW_IMAGE_FIXTURES=1 when running npm run test:browser, then run python tests/verify-images.py in an environment with Pillow. It decodes the three downloads and checks formats, dimensions, the JPEG byte budget, white JPEG background and PNG/WebP alpha. Pillow is test-only.

## Phase 4 deadline export

Run the normal unit and packaged browser suites. The fixture detects three visible dates, excludes a form and hidden text, requires an explicit time zone and ambiguous date correction, and exercises a repeated and a nonexistent New York time. Only two events are selected. Verify the edited Unicode title, UTC timestamp, all-day date, one reminder, redacted source URLs, consumed preview and empty-page behavior.

Set FLOW_CALENDAR_FIXTURES=1 when running npm run test:browser to save the synthetic download. Run python tests/verify-calendar.py with icalendar 7.3.3 in an isolated test environment to parse it independently. For manual checks import the synthetic file into a disposable calendar and inspect the reminder settings. Desktop and mobile calendar apps may handle imported alarms differently.
