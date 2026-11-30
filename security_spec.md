# SIPANGGAR Firestore Security Specification

## 1. Data Invariants
1. **Default-Deny Perimeter**: No unauthenticated or unverified Google user can read or write any collection (`invites`, `members`, `workspace`, `snapshots`, `loginLogs`).
2. **Invite-Gated Membership**: A user UID cannot create `/members/{uid}` unless an active `/invites/{inviteId}` document exists whose `email` strictly equals `request.auth.token.email` (`email_verified == true`), and the created member `role` matches the invite `role` (`PIMPINAN` cannot self-escalate to `ADMIN`).
3. **Synchronous Revocation (Master Gate)**: Every member check verifies that both `/members/{uid}.aktif == true` AND its linked `/invites/{inviteId}.aktif == true`. Deactivating an invite revokes access immediately.
4. **Role Segregation**: Only verified `ADMIN` users (or the bootstrapped admin email) can create/update/delete `/invites`, `/snapshots`, `/workspace/config`, `/workspace/catalog`, `/workspace/usersIndex`, and `/workspace/auditFeed`. `PIMPINAN` is strictly read-only for budget data (`workspace/config`, `workspace/catalog`, `snapshots`).
5. **PII Isolation**: `/invites` (`list`/`get`) and `/workspace/usersIndex` (`get`) never permit blanket reads; non-admins can only read their own email's invite.
6. **Temporal & Structural Integrity**: Document IDs must match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), `createdAt`/`updatedAt` must equal `request.time`, all strings/arrays/nested maps (`thresholds`, `integration`, `records[0]`, `accounts[0]`, `events[0]`, `history[0]`) enforce strict `.size()` bounds and `hasAll`/`hasOnly` allowlists, and every rule evaluates Auth → Static Schema → Relational `get()`/`exists()` order (Denial-of-Wallet guard).
7. **Reference Seed & UID Binding Protection**: The official LPJ reference snapshot (`isReferenceSeed: true`) cannot be deleted via Firestore rules, and non-admin invite `boundUid` binding cannot overwrite an already-bound differing UID.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Snapshot Read**: Anonymous client attempts `get /snapshots/snap-lpj-2026-ref` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: User with `email_verified: false` matching admin email attempts `get /workspace/config` -> `PERMISSION_DENIED`.
3. **Unauthorized Google User Read**: Random signed-in Gmail user not in `/invites` attempts `get /snapshots/snap-lpj-2026-ref` -> `PERMISSION_DENIED`.
4. **Self-Service Member Creation Without Invite**: Random signed-in user attempts `create /members/{uid}` pointing to non-existent `inviteId` -> `PERMISSION_DENIED`.
5. **Privilege Escalation on Member Join**: User invited with `role: "PIMPINAN"` attempts `create /members/{uid}` with `role: "ADMIN"` -> `PERMISSION_DENIED`.
6. **Inactive Invite Bypass**: User whose `/invites/{inviteId}.aktif` is `false` attempts `create /members/{uid}` or `get /snapshots/...` -> `PERMISSION_DENIED`.
7. **Pimpinan Snapshot Tampering**: Verified `PIMPINAN` attempts `create` or `update` on `/snapshots/{id}` -> `PERMISSION_DENIED`.
8. **Shadow / Ghost Field Injection**: User or Admin attempts `create /invites/{id}` with extra field `isSuperAdmin: true` -> `PERMISSION_DENIED`.
9. **Invite List Scraping**: `PIMPINAN` attempts `list /invites` without `email == request.auth.token.email` filter -> `PERMISSION_DENIED`.
10. **PII Directory Snooping**: `PIMPINAN` attempts `get /workspace/usersIndex` -> `PERMISSION_DENIED`.
11. **Path Variable Poisoning**: Request targeting `/snapshots/` with a 500-char or invalid-char ID (`../../etc`) -> `PERMISSION_DENIED`.
12. **Client-Forged Timestamp / Immutable Field Mutation**: Updating `createdAt`, `uid`, or `email` on `/members/{uid}`, or writing non-`request.time` timestamp -> `PERMISSION_DENIED`.
