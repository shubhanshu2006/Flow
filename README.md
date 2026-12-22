# Flow
Less clicking. More doing.

Flow is a Chrome command palette for completing tasks on the site already open. Review saved profile values, fill supported fields and attach a document with separate approval. Core commands run locally, without an account or AI provider.

## Project status and setup
Phase 4 is complete and defines the final feature scope. Flow includes local table exports, selected-tab search and comparison, image tools and reviewed calendar exports. See the [verification record](docs/IMPLEMENTATION.md#phase-4-completion) for browser coverage and limitations.

Flow provides a local Chrome MV3 command palette, an encrypted personal profile and a document vault. The palette inspects up to 5,000 elements in the top document per structural scan. On supported pages it can attach one approved file to an empty native upload field.

Use Node 22.19 or later in the Node 22 line and npm. Run `npm ci` from the repository root, then `npm run dev` for development or `npm run build` for the production package. In Chrome, open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select `.output/chrome-mv3`.

Open a regular webpage and press **Ctrl+Shift+K** or select **Flow → Open command palette** in the toolbar. Type “structure” and press Enter to see the counts. Escape returns focus to the page. Customize the shortcut at `chrome://extensions/shortcuts`. Open **Settings** in the toolbar popup to change the palette appearance.

Run `npm run typecheck`, `npm run lint` and `npm test`. For the browser smoke test, install the test browser once using `npx playwright install chromium`, build, then run `npm run test:browser`. The test uses a disposable browser profile and a local HTTP fixture.

## Review guide

### Find deadlines and export a calendar

1. Open Flow on a webpage and choose **Find deadlines**. Review each proposed event against the excerpt. Flow also finds dates that may be unrelated to a deadline.
2. Edit the title, date and time. Fill in missing years and resolve ambiguous dates yourself. Leave the time blank for an all-day event. For timed events, choose a time zone such as Asia/Kolkata or enter a fixed offset such as +05:30. Check the UTC preview.
3. Check **Include event** for each event to keep. Choose optional reminders and decide whether to include the source link. The link omits credentials, query parameters and fragments. Its path can still reveal private details.
4. Click **Download calendar (.ics)** and import the file into your calendar app. Confirm the imported times and alerts there. Flow does not sync events or send notifications. Repeated imports can create duplicates.

The reader looks for English month names, ISO dates and numeric dates with four-digit years in top-level webpage text. It skips forms and frames. It can miss relative dates, time ranges, dates in images and content that has not loaded. It does not scan PDF files.

### Resize, compress or convert an image

Choose **Image tools** in the toolbar popup or **Resize and compress an image** in the palette. Select a still JPEG, PNG or WebP up to 15 MiB, 16 megapixels and 8,192 pixels per side. For a saved file, open **Preview** in the vault and expand **Resize and compress an image**.

Set the dimensions and format. Proportions stay locked unless you turn that off. Enter an optional maximum size in decimal KB (1 KB = 1,000 bytes). Choose **Create copy** and check the preview for readability. JPEG fills transparent areas with white. PNG and WebP support transparency.

Choose **Download copy** or, from a vault preview, **Save copy to vault**. Vault copies have the usual 5 MiB limit. If the size target cannot be met, reduce the dimensions or choose another format. The original file stays unchanged.

### Search and compare tabs

1. Open Flow on a page and choose **Add tab to search and compare**. Repeat on up to six pages in the same window.
2. In the comparison tab, check the sources you want and click **Load selected tabs**. Use the search box to find a word or phrase. Click **Go to tab** to return to the original page.
3. Load at least two tabs to compare headings, definition lists and two-column tables. **Differences only** hides identical rows. A missing value can mean Flow could not extract the detail.

Search uses local snapshots. Load again after a page changes. Uncheck a source to clear its snapshot or choose **Remove** to forget it. Closing or reloading the comparison clears the workspace. Form content, frames and shadow roots are excluded. A partial scan can miss text beyond the scan limits.

### Export a table

Open Flow on a page with a regular HTML table and choose **Export a table**. In the new tab, choose the table, check whether the first row contains headings and select the columns to keep. **Remove duplicate rows** compares only the columns you selected. **Include source URL** adds the origin and path to each row. Check the path for private information before enabling it.

Choose Excel, CSV, JSON or Markdown and press **Download**. Excel cells are text so codes retain leading zeros. CSV prefixes formula-like values with an apostrophe. JSON uses unique column names. The preview is a snapshot. Reopen the command to refresh it.

Flow skips merged cells, nested tables, uneven rows and unsupported sizes. It extracts rendered text from the top document and omits form controls. Virtualized or paginated tables may have more rows than the page currently renders. Check the row count before relying on an export.

### Try profile filling

Use native form controls for this preview. Custom pickers, inputs with datalists and controls inside frames or shadow roots require manual entry. To run the standalone form compatibility fixture, use `npm run test:forms`. See [Testing](docs/TESTING.md) for testing additional browser versions.

**Selected locally** means a radio button or checkbox was visibly selected during Flow’s check. Some sites reset the choice when they update the form. Verify it before continuing and select it manually if needed.

For a skills checklist, save one skill per **Skills** entry. Choose **Fill profile fields**, select a saved skill and check **Fill Skills** to approve one matching option. City, state and country radio groups use the selected address. Flow skips groups with existing selections. Handle consent, terms and marketing preferences yourself.

Under **Personal profile**, add an address or education entry and expand **Individual fields** to save address lines, city, state, postal code, country or graduation date. For dropdowns, use the displayed option name. Switch entries during review to see the related suggestions change and their checkboxes reset.

Save a full name, email, phone number, address or education entry in **Personal profile**. On a permitted test form with empty inputs, open Flow and choose **Fill profile fields**. Unlock the review tab and verify the destination. If you saved several addresses or education entries, choose one for each matching field. Review the entire text, edit it if needed and check each field you want to share.

Choose **Fill selected fields** or **Cancel**. Edits apply only to this review. A site can read or save values immediately. Inspect the form before continuing. Advance to the next step yourself and open Flow again for a fresh review. For an upload, use the separate attachment command.

### Try the document vault

1. Open **Flow → Profile and document vault**. Create a passphrase of at least 12 characters. Keep the passphrase and original files somewhere safe. Forgetting the passphrase requires erasing the local vault.
2. Expand **Personal profile** to edit your information. Import a file up to 5 MiB, choose its category, and optionally mark it as the default. Preview a raster image or the first page of a supported PDF.
3. Invoke the palette on a page with a visible, empty file input and choose **Attach a saved document**. Unlock the separate review tab, check the site, field, filename, byte count and version, then approve or cancel. The site can upload immediately on selection.
4. Check the outcome in the review tab. For an expired review, return to the destination and invoke Flow again. For unsupported fields, use the website’s file picker.

### Documentation

| Question | Document |
|---|---|
| What does Flow promise? | [Product requirements](docs/PRD.md) and [original specification](docs/PROJECT_CONTEXT.md) |
| Where does code run? | [Architecture](docs/ARCHITECTURE.md) and [system design](docs/SYSTEM_DESIGN.md) |
| How do commands handle user data? | [Command engine](docs/COMMAND_ENGINE.md), [forms](docs/FORM_ENGINE.md), [vault](docs/DOCUMENT_VAULT.md), [data model](docs/DATA_MODEL.md) |
| What can go wrong and what will it cost? | [Security](docs/SECURITY.md), [decisions](docs/DECISIONS.md), [costs](docs/COST_ANALYSIS.md) |
| What happens next? | [Roadmap](docs/ROADMAP.md), [acceptance tests](docs/TESTING.md), [progress and open issues](docs/IMPLEMENTATION.md), [engineering instructions](AGENTS.md) |
