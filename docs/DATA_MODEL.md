# Local data model

Address and Education entries may include a `details` object alongside `id` and `text` in the encrypted catalog. Address stores optional string keys Address line 1, Address line 2, City, State, Postal code and Country. Education stores an optional Graduation date in native date format. Postal codes retain leading zeros. Older entries without details remain valid. No IndexedDB version change is required.

## Phase 2 physical schema

Dexie opens the extension-origin database `flow-personal-vault` at version 1. The `header` store contains one v1 KDF configuration with a random salt, generation ID and wrapped data key. The `records` store contains the encrypted catalog and encrypted file versions keyed by opaque document ID and revision. A catalog contains one profile with repeatable entries, document metadata and one optional default per category. Replacing a file adds a binary version. Users select the current version of a document. Import a separate document to keep two versions independently selectable.

An origin-wide Web Lock serializes commits and approved file reads. A Dexie transaction checks generation and catalog revision and commits the catalog and associated ciphertext changes together. Stale editors must reopen the vault. Erasure clears both stores. The earlier Phase 1 settings stay in trusted chrome.storage.local.

## Logical models by phase
Logical stores below are introduced in their owning phase. Use opaque IDs, UTC timestamps, explicit schema versions and revisions for optimistic concurrency. Keep browser session identifiers out of permanent grants. IndexedDB supports structured values including blobs and transactions across stores. Dexie is the proposed local wrapper. [IndexedDB](https://www.w3.org/TR/IndexedDB-3/), [Dexie](https://dexie.org/)

| Store / key | Principal fields and relations |
|---|---|
| Profiles / profileId | Personal and contact information, addresses, education, work history, skills, projects, achievements, certifications, social and portfolio links. Repeatable sections have stable item IDs. Optional fields retain missing state. |
| Approved answers / answerId | Profile ID, normalized question, origin/section scope, value, approval date, revision. Reconfirm if context changes. |
| Documents / documentId | Profile ID, category, tags, description, current version, creation/update time. Category enum covers résumé, cover letter, photo, signature, marksheet, certificate, portfolio, recommendation and other. |
| Document versions / (documentId, version) | Original filename, MIME type, size, modified time, binary Blob or encrypted payload, encryption parameters, created time. |
| Defaults / (profileId, category) | One selected document ID per category. Derive default status from this relation. |
| Settings / key | Theme, favorites, bounded recent command IDs, user retention choices. Keep only non-sensitive preferences in trusted chrome.storage. |

Replace a document by committing version bytes, metadata and current pointer in one transaction. Reject stale revisions. On delete remove versions and defaults together and invalidate pending previews. On profile removal present affected records and cascade confirmed deletion. Migrations run as version upgrades with transaction rollback, deterministic defaults for old rows and retryable failures. Check quota before large imports and handle write failure without losing the previous version. Do not rely on local storage as the user's only copy.

Keep comparisons temporary and retain vault records until deletion. Discard buffer references and revoke preview URLs on close. Never persist approval tokens, plaintext attachment messages, passwords, OTPs or payment credentials. Vault metadata can identify a person and shares the payload protection policy in [Security](SECURITY.md).
