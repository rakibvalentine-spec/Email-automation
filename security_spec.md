# Security Specification — Email Automation Admin

## 1. Data Invariants
1. **Admin Isolation**: Only an authenticated user whose verified token email is in `['rakib.valentine@gmail.com', 'abrarplus26@gmail.com']` (`request.auth.token.email_verified == true`) may read or write any document in `templates`, `email_list`, or `followup_list`. All other paths are denied by default.
2. **Template ID Allowlist**: Only the 4 canonical template IDs (`re_main`, `re_followup`, `fashion_main`, `fashion_followup`) may exist in `templates`. Immutable metadata (`label`, `type`, `niche`) cannot be altered after creation; updates may only modify `subject`, `body`, and `updatedAt`.
3. **Email-Keyed Duplicate Prevention**: Every document in `email_list` and `followup_list` must have a document ID equal to a valid normalized lowercase email address (`^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$`) matching `request.resource.data.email`.
4. **Follow-up Prerequisite Invariant**: A document in `followup_list/{emailId}` can ONLY be created if `/email_list/{emailId}` already exists.
5. **Lead Immutability**: Once recorded after a Gmail draft succeeds, `email_list` and `followup_list` documents cannot be mutated in place (`allow update: if false`), only read or deleted.
6. **Temporal Integrity**: `createdAt` (on lead creates) and `updatedAt` (on template creates/updates) must strictly equal `request.time`.
7. **Strict Schema & Volumetric Bounds**: All documents reject unknown/shadow fields (`hasOnly`) and enforce length limits on every string.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: Anonymous client calls `getDocs(collection(db, 'email_list'))`.
2. **Unauthorized Authenticated User**: Signed-in user `attacker@gmail.com` attempts to read `templates/re_main`.
3. **Email Spoofing (Unverified)**: Token has `email: "rakib.valentine@gmail.com"` with `email_verified: false`.
4. **Shadow Field Injection on Lead Create**: Admin creates `email_list/a@b.com` with extra field `isAdmin: true`.
5. **Orphan Follow-up Creation**: Admin creates `followup_list/never-emailed@example.com` when `email_list/never-emailed@example.com` does not exist.
6. **ID/Email Mismatch Poisoning**: Admin creates `email_list/alice@example.com` with `email: "bob@example.com"`.
7. **Invalid Email ID Poisoning**: Admin creates `email_list/UPPERCASE_OR_JUNK` or a 300-character document ID.
8. **Arbitrary Template ID Creation**: Admin attempts to create `templates/injected_template`.
9. **Immutable Template Metadata Tampering**: Admin updates `templates/re_main` attempting to change `type` from `"main"` to `"followup"`.
10. **Client-Spoofed Timestamp**: Admin creates `email_list/lead@example.com` with a client-supplied past timestamp instead of `serverTimestamp()`.
11. **Oversized String DoS (Denial of Wallet)**: Admin updates `templates/re_main` with a 50,000-character `body`.
12. **Lead Record Mutation Attempt**: Admin attempts to `updateDoc` on `email_list/lead@example.com` to alter `draftId` or `createdAt`.
