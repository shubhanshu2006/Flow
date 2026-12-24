# Form detection and matching

## Current Phase 3 scope

Flow checks for custom picker signals before reading field values, before dispatch and at verification. It skips ARIA comboboxes, listboxes, spinbuttons, search boxes, datalist inputs and controls marked with popup or autocomplete behavior. It also skips ARIA-disabled and ARIA-readonly controls. These checks cannot identify every custom widget. Frames and shadow trees are outside the current scan.

Flow supports empty native text, email and telephone inputs for full name, email and phone. Whole address and education entries also work in text inputs and textareas. Multiline text that a single-line input would alter is skipped.

Address components use separately entered text. Graduation date requires a labeled native date input. Flow checks native constraints on a detached copy before writing. Each section uses one saved entry at a time. Changing it discards edits and approvals for that section. No component is inferred from free text.

City, state and country can also target an empty single-select with up to 500 options. Matching uses the displayed option label with case and surrounding whitespace ignored. Duplicate labels, hidden or disabled matches, conflicting values and changed option lists cause a skip. The option list stays in the content script. The approved text reaches that script before option resolution. Flow rechecks the selected value and option list after dispatch.

Empty native radio groups support City, State and Country. Empty Skills or Technical skills checklists support one approved skill. Each group needs a fieldset, matching legend and shared name, 2–50 visible controls, and distinct explicit values and associated labels. The skills name may be skills or skills[]. Matching ignores case and outer whitespace. Required checkboxes, mixed groups, ambiguous options and controls sharing a group outside the fieldset are skipped. The script rechecks member identity and selection before and after dispatch. It sets checked and sends bubbling input and change events without clicking.

A top-document scan visits up to 5,000 elements. More than 13 candidates stops the review. Duplicate matches for the same key are omitted. English labels and compatible autocomplete tokens give high confidence, while contact field hints alone give medium confidence. Every suggestion requires selection. Switching saved entries clears approval for that section. Flow skips prefilled fields and offers no overwrite. The broader policy below describes planned coverage.

For grouped controls, **Selected locally** confirms the checked state at the 150 ms recheck. Framework state can differ from the DOM. Flow does not synthesize clicks or retry a later reset. Check the form manually after it updates.

## Target behavior
Inspect an authorized document on demand. Enumerate native inputs, textareas, selects, radios and checkboxes with their form owner and section/fieldset. Resolve accessible names from explicit and wrapping labels, aria-labelledby and aria-label. Collect bounded name, ID, autocomplete tokens, placeholder, input type, required, pattern, ranges, option labels and nearby instructions. Read structure before values. Ignore hidden, disabled, read-only and sensitive controls. Exclude credential, one-time-code and payment fields by type, tokens and surrounding evidence. If uncertain about sensitivity, skip.

## Matching policy
Normalize labels, tokens and locale-aware synonyms into known profile keys. Rank explicit compatible autocomplete first, then associated label plus section/type, then weaker names or nearby text. Conflicting evidence lowers confidence even for a strong token. High confidence recommends an existing value in preview. Medium requires explicit selection. Low or tied candidates remain blank. For example, “City” in two address sections needs the address role, and a graduation year must reference the selected education entry. A missing phone number stays missing. Scope approved free-text answers to question, profile and site unless the user explicitly broadens reuse.

Show old and proposed values, target origin and match explanation in trusted review. Preserve prefilled values by default, require explicit overwrite, and skip a field edited after preview. Apply only selected values to the original connected controls. Match select/radio options by value and label, respect grouping and never infer consent for legal or marketing checkboxes. Use native value/checked setters as appropriate and dispatch expected bubbling events. Re-read after framework render and check native validity and visible field errors. Report reversion, coercion or rejection per control. A controlled React field may restore its state after a DOM update. [HTML input semantics](https://html.spec.whatwg.org/multipage/input.html), [React controlled inputs](https://react.dev/reference/react-dom/components/input)

For multi-step forms, the user advances and Flow rescans and previews each new step. Never trigger submit, purchase, authentication or page advancement as a side effect of matching. Open shadow roots can be traversed with a scan budget. Closed roots, inaccessible frames and widgets requiring trusted gestures get a manual fallback. File controls always delegate to the separate [attachment approval](DOCUMENT_VAULT.md).
