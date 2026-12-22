# FLOW — Universal Browser Automation & Productivity Extension

## 1. Project Context

We are building a real-world, production-oriented browser extension called **Flow**.

Flow helps users complete everyday tasks from a Chrome command palette. Phase 4 is the final feature milestone.

The product should work directly inside existing websites.

**Product philosophy:** Don't open another application to complete your work. Complete your work wherever you already are.

**Tagline:** Less clicking. More doing.

Flow is inspired by the command-palette experience of Raycast, the productivity utilities of PowerToys and browser automation platforms such as Bardeen and Automa.

The goal is to build a genuinely useful product that attracts real users, not merely a portfolio project.

## 2. Your Role

Act as a senior software architect, browser extension engineer, product engineer, security engineer and UI/UX designer.

Your responsibilities include:

- Understanding the complete product vision.
- Researching and validating technical feasibility.
- Identifying browser API limitations.
- Designing a maintainable and scalable architecture.
- Making informed engineering decisions.
- Implementing features incrementally.
- Writing reliable, secure and maintainable code.
- Maintaining accurate technical documentation.
- Testing functionality before marking it complete.

Do not blindly follow architectural suggestions if a better implementation exists. Explain proposed changes, their benefits and trade-offs.

Avoid unnecessary abstractions, premature optimization and overengineering.

## 3. Target Audience

The initial target audience includes:

- College students
- Job seekers
- Software developers
- Researchers
- Working professionals
- Everyday browser users

The product should require minimal technical knowledge.

## 4. Core Product Experience

Users install the Chrome extension and invoke Flow using a configurable keyboard shortcut, preferably Ctrl + Shift + K if available.

A lightweight command palette appears over the current webpage.

The palette understands the current browser context and suggests relevant commands.

Example commands:

- Fill this form using my profile.
- Attach my resume.
- Resize an image.
- Extract this table into Excel.
- Compare selected tabs.
- Search selected tabs.
- Extract deadlines into my calendar.

For example:

- On an application website, suggest form filling and document attachment.
- On a webpage containing tables, suggest structured data extraction.
- On shopping websites, suggest cross-tab comparison.
- On an event announcement, suggest deadline extraction.

The experience should be keyboard-first, fast, intuitive and require minimal configuration.

## 5. Complete Feature Requirements

### Feature 1 — Intelligent Universal Form Filling

Build a form-filling engine that understands website forms and prepares fields using a locally stored personal profile.

Users should be able to maintain:

- Personal information
- Contact information
- Address information
- Educational qualifications
- Professional experience
- Technical skills
- Projects
- Achievements
- Certifications
- Social links
- Portfolio links
- Previously approved custom answers
- Associated documents

The form detection engine should analyze:

- Input names and IDs
- Associated labels
- Placeholders
- Input types
- ARIA attributes
- Autocomplete attributes
- Nearby text
- Form sections
- Required fields
- Validation constraints

Support standard HTML inputs, textareas, select elements, radio buttons, checkboxes and common framework-controlled inputs.

Implement deterministic field classification and matching initially.

Use confidence-based matching:

- High confidence: recommend the matched value.
- Medium confidence: request user review.
- Low confidence: leave the field empty or request input.

Provide a preview of the proposed form values before execution.

Support multiple-step forms where technically feasible.

Remember previously approved answers to repetitive questions.

Never fabricate user information.

Never automatically submit applications.

### Feature 2 — Universal Document Vault and Automatic Attachment

Build a local-first document vault that allows users to upload documents once and reuse them across supported websites.

Supported document categories:

- Resume
- Cover letter
- Photograph
- Signature
- Marksheet
- Certificate
- Portfolio
- Recommendation letter
- Other documents

Each document should include:

- Unique ID
- Original filename
- MIME type
- File size
- Category
- Tags
- Description
- Default document status
- Version information
- Created and updated timestamps
- Binary file content

Users should be able to:

- Upload documents.
- Preview documents.
- Categorize documents.
- Maintain multiple resumes.
- Select default documents.
- Replace documents.
- Download documents.
- Delete documents.

Store binary documents using extension-owned IndexedDB with Dexie.js.

#### Automatic attachment mechanism

When the user visits a website containing a file upload field:

1. Detect the file input.
2. Analyze its label, name, ID, accepted formats and surrounding instructions.
3. Determine the required document category.
4. Recommend an appropriate stored document.
5. Validate its size and format against known requirements.
6. Display the selected document and destination website.
7. Obtain explicit user approval.
8. Retrieve the file from extension-owned IndexedDB.
9. Transfer its binary content through a validated extension messaging mechanism.
10. Reconstruct a File object inside the authorized content script.
11. Use the DataTransfer API to assign the file to the target HTML file input.
12. Dispatch appropriate input and change events.
13. Verify the resulting attachment state.
14. Report success, partial completion or failure accurately.

Chrome extension messaging uses JSON serialization. Implement an appropriate binary serialization strategy, such as Base64 for reasonably sized files, with explicit size limits and error handling.

Do not attempt to set arbitrary local filesystem paths on file inputs.

Do not bypass native file picker restrictions, trusted-event requirements, CAPTCHAs or website security mechanisms.

Some websites immediately upload documents when a file is selected. Therefore, obtain approval before attachment, not merely before final form submission.

Support standard file inputs first. Introduce custom upload component adapters only when necessary.

Do not claim universal website compatibility.

### Feature 3 — Table extraction

Preview a supported HTML table and export CSV, XLSX, JSON or Markdown.

### Feature 4 — Selected tabs

Search and compare pages the user has explicitly authorized.

### Feature 5 — Image tools

Resize, compress or convert JPEG, PNG and WebP images locally. Preserve the original and validate the output.

### Feature 6 — Deadlines

Find dates in webpage text. Let users review the date and event details before exporting an ICS file with an optional calendar reminder.

## 6. Cost and External API Policy

Keep all features local and usable without external services, paid APIs or recurring infrastructure costs.


## 7. Preferred Technology Stack

### Browser Extension

- WXT
- React
- TypeScript with strict mode
- Chrome Manifest V3
- Tailwind CSS
- shadcn/ui where appropriate
- cmdk for command palette
- Zustand for UI state where necessary
- Dexie.js and IndexedDB
- Zod for runtime validation

### Browser Automation

- TypeScript
- Chrome Extension APIs
- DOM parsing
- MutationObserver
- Semantic element identification
- State-machine-based execution

### Document and Data Processing

Use native File, Blob, DataTransfer and Canvas APIs and local export writers.

### Testing and Code Quality

- Vitest
- Playwright
- ESLint
- Prettier
- TypeScript strict checking


Do not install libraries merely because they are mentioned in this specification.

## 8. System Architecture

Design Flow as a modular extension with clearly defined responsibilities.

### A. Command Registry

Maintain a centralized registry of available commands.

Each command should define:

- Unique ID
- Name
- Description
- Category
- Search keywords
- Context requirements
- Required permissions
- Input schema
- Output schema
- Execution handler
- Risk classification
- Confirmation requirements
- Verification strategy

New commands should be registerable without rewriting the command palette.

### B. Context Engine

Responsible for understanding the current browser environment.

Detect:

- Page type
- Forms
- Input fields
- File upload fields
- Tables
- Interactive elements
- Selected content
- Webpage deadline candidates
- Authorized browser tabs

Use lightweight deterministic detection.

Avoid repeatedly scanning the entire DOM unnecessarily.

### C. Intent Engine

Resolve user instructions into registered commands.

Initially implement:

- Command search
- Keyword matching
- Context-aware command ranking

### D. Permission and Safety Engine

Responsible for:

- Website authorization
- Permission validation
- Sensitive data access
- Destination verification
- Confirmation requirements
- Execution restrictions

Webpage content cannot override these restrictions.

### E. Tool Execution Engine

Implement reusable typed tools for browser operations.

Each tool should have:

- Validated inputs
- Structured outputs
- Explicit execution boundaries
- Timeout handling
- Error handling
- Cancellation support where applicable
- Result verification

### F. Verification Engine

Distinguish between:

- Execution attempted
- Local operation completed
- Website accepted the operation
- Remote outcome verified
- Partial completion
- Failure

Do not report success merely because an event was dispatched.

### G. Storage Layer

Maintain versioned local storage for:

- Personal profiles
- Documents
- Approved custom answers
- Settings

Use schema migrations and appropriate retention policies.

### H. Messaging Layer

Implement centralized, strongly typed messaging between:

- Background service worker
- Content scripts
- Popup
- Options page
- Extension dashboard

Validate message schemas and sender context.

Bind sensitive operations to authorized tabs, frames, origins and user-approved actions.

Do not expose unrestricted document retrieval or execution endpoints to content scripts.

## 9. Extension Architecture Requirements

Follow Chrome Manifest V3 requirements.

Use appropriate extension entrypoints for:

- Background service worker
- Content scripts
- Popup
- Options page
- Command palette UI

Prefer activeTab and optional host permissions over unrestricted access to all websites.

Use a user-triggered injection strategy where appropriate.

Account for:

- Dynamic websites and SPAs
- Cross-origin iframes
- Shadow DOM
- Controlled React inputs
- Restricted browser pages
- Extension service worker suspension
- Browser navigation
- Permission revocation
- Content Security Policy
- Large document transfers

Keep extension-owned storage isolated from webpage-owned storage.

Do not load remotely hosted executable code.

## 10. Security and Privacy Requirements

Security and privacy are fundamental product requirements.

Implement:

- Least-privilege permissions
- Local-first data storage
- Explicit consent for sensitive operations
- Secure document access
- Runtime input validation
- Sender and origin validation
- Safe extension messaging
- Data deletion controls
- Sensitive log redaction
- Protection against arbitrary code execution
- Protection against indirect prompt injection
- Appropriate Content Security Policy

Design encryption and key management for sensitive documents.

Do not claim meaningful encryption protection if the encryption key is stored alongside the encrypted data without an appropriate threat model.

Never:

- Collect passwords or OTPs.
- Record payment credentials.
- Automatically submit applications.
- Automatically make purchases.
- Bypass website security controls.
- Execute arbitrary instructions from webpage content.
- Send personal documents to external services without consent.
- Expose the document vault to visited websites.
- Hardcode private API keys.

Document the threat model and remaining security limitations.

## 11. UI/UX Requirements

Create a premium, modern and lightweight productivity experience inspired by Raycast and Linear.

The interface should include:

- Compact command palette
- Keyboard-first navigation
- Context-aware suggestions
- Searchable commands
- Recently used commands
- Favorite commands
- Execution previews
- Progress indicators
- Success and error feedback
- Cancellation controls
- Light and dark themes
- Accessible typography and contrast
- Minimal onboarding
- Document management interface
- Personal profile management
- Settings and permission management

Use isolated styling, preferably a Shadow DOM-based UI where appropriate, to avoid conflicts with visited websites.

Avoid excessive gradients, unnecessary animations and decorative dashboard components.

Prioritize usability, speed and minimal clicks.

## 12. Project Structure

See [Architecture](ARCHITECTURE.md) for module boundaries.

## 13. Documentation Requirements

Create and maintain the following documentation:

- README.md — Product overview, installation and development setup.
- AGENTS.md — Persistent instructions for coding agents.
- docs/PRD.md — Complete product requirements.
- docs/ARCHITECTURE.md — High-level architecture.
- docs/SYSTEM_DESIGN.md — Detailed technical design and communication flows.
- docs/DATA_MODEL.md — Storage schemas and domain models.
- docs/COMMAND_ENGINE.md — Command registry and execution architecture.
- docs/FORM_ENGINE.md — Form detection and matching.
- docs/DOCUMENT_VAULT.md — Document storage and attachment.
- docs/SECURITY.md — Threat model and privacy requirements.
- docs/COST_ANALYSIS.md — External dependencies and operating costs.
- docs/ROADMAP.md — Phased implementation plan.
- docs/TESTING.md — Testing strategy and acceptance criteria.
- docs/DECISIONS.md — Architectural decisions and trade-offs.
- docs/IMPLEMENTATION.md — Development progress, limitations and pending work.

AGENTS.md should contain concise, persistent engineering instructions and references to relevant documentation rather than duplicating the entire specification.

Keep documentation consistent with actual implementation.

Do not describe planned features as implemented.

## 14. Implementation Roadmap

### Phase 0 — Research and Planning

- Inspect the existing repository.
- Validate technical feasibility.
- Research relevant browser APIs.
- Identify technical limitations.
- Design architecture.
- Define the project structure.
- Create documentation.
- Define measurable acceptance criteria.
- Identify security risks.
- Evaluate dependencies and operating costs.

### Phase 1 — Extension Foundation

- Initialize WXT with React and TypeScript.
- Configure Tailwind CSS.
- Configure Manifest V3.
- Establish extension entrypoints.
- Implement typed messaging.
- Implement local storage foundation.
- Implement command registry.
- Implement basic context detection.
- Build the command palette.
- Configure keyboard shortcuts.
- Implement permission management.

### Phase 2 — Personal Profile and Document Vault

- Implement profile management.
- Implement document storage.
- Implement document metadata and categories.
- Implement document preview and deletion.
- Implement secure document retrieval.
- Implement file input detection.
- Implement user-approved automatic document attachment.
- Implement attachment verification.
- Add integration tests.

### Phase 3 — Intelligent Form Filling

- Implement form detection.
- Implement field classification.
- Implement deterministic matching.
- Implement confidence-based suggestions.
- Implement form previews.
- Support common controlled inputs.
- Integrate the document vault.
- Implement validation and testing.

### Phase 4 — Everyday Productivity Tools

- HTML table extraction.
- CSV and Excel exports.
- JSON and Markdown exports.
- Basic cross-tab search.
- Basic structured cross-tab comparison.
- Image resizing and compression.
- Deadline extraction.

## 15. MVP Acceptance Criteria

The initial MVP should be considered successful when:

- The extension installs and runs in Chrome.
- The command palette opens using a configurable keyboard shortcut.
- Commands are searchable and context-aware.
- Users can create and edit a local personal profile.
- Users can store and manage multiple documents.
- Documents persist across browser restarts.
- Supported website forms are detected.
- Standard form fields can be populated after user review.
- Resume upload fields can be identified.
- A stored resume can be attached after explicit user approval.
- Attachment results are verified accurately.
- HTML tables can be exported to CSV and Excel.
- Authorized tabs can be searched.
- Basic image processing works locally.
- Users can review webpage deadlines and export calendar files.
- Unsupported operations fail safely.
- Sensitive information is protected.
- Core functionality works without paid APIs or mandatory backend infrastructure.
- Critical functionality is covered by automated tests.

Test using controlled browser fixtures and a representative selection of real websites where permitted.

## 16. Engineering Standards

- Use strict TypeScript.
- Avoid unnecessary use of any.
- Maintain separation of concerns.
- Use reusable components.
- Validate inputs at trust boundaries.
- Implement centralized error handling.
- Maintain consistent naming conventions.
- Use meaningful error messages.
- Avoid hardcoded website-specific logic in core modules.
- Implement adapters only when justified.
- Write unit tests for critical logic.
- Write integration tests for extension messaging.
- Write browser tests for forms and file uploads.
- Test permission failures.
- Test unsupported website cases.
- Test service worker lifecycle scenarios.
- Avoid fake implementations and misleading success states.
- Maintain accurate documentation.
- Keep dependencies minimal.
- Do not modify unrelated files.
- Do not commit secrets.

After completing each implementation phase:

1. Run TypeScript checks.
2. Run linting.
3. Run relevant automated tests.
4. Build the extension.
5. Resolve implementation errors.
6. Update implementation documentation.
7. Report known limitations.
8. Provide manual verification instructions.

## 17. Development Principles

Follow these principles throughout the project:

**Local-first:** Keep data and processing on the user's device wherever practical.

**Deterministic execution** uses local algorithms and browser APIs.

**Privacy-first:** Protect user information and request only necessary permissions.

**Modular-first:** Build independent, reusable automation capabilities.

**Verification-first:** Confirm actual outcomes rather than assuming success.

**Product-first:** Prioritize real user problems over technically impressive but unnecessary features.

**Cost-conscious:** Avoid recurring expenses until justified by actual user requirements.
