# MCR Notes Hub — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` holds `email` and `phone`. Only the authenticated owner (`request.auth.uid == userId`) or a verified Admin may `get` a profile; only a verified Admin may `list` `/users`.
2. **No Self-Assigned Privileges**: Self-registered users MUST set `role == 'student'` and `status == 'active'`, and cannot alter `role`, `status`, `uid`, `email`, or `createdAt` on update.
3. **Verified Admin Boundary**: Admin access strictly requires `request.auth.token.email_verified == true` AND either the bootstrapped admin email (`myselfsubhamkumar@gmail.com`) or an existing `/admins/{uid}` document.
4. **Private Feedback Storage**: Anyone can submit a suggestion to `/feedback/{feedbackId}` with `isRead == false`, bounded fields, and `createdAt == request.time`, while `get`, `list`, `update`, and `delete` are strictly Admin-only.
5. **Relational Integrity**: Every `/notes/{noteId}` MUST reference an existing `/departments/{departmentId}` and every `/downloads/{downloadId}` MUST reference an existing `/notes/{noteId}` with `userUid == request.auth.uid`.
6. **Atomic Counters**: Non-admin updates to `/notes/{noteId}` are restricted strictly to incrementing `downloadCount` by `+1` and updating `updatedAt == request.time`. Non-admin updates to `/stats/public` are restricted strictly to `+1` on `totalStudents` (with `existsAfter` on `/users/{uid}`) or `+1` on `totalDownloads`.
7. **Server-Protected Files**: Study material binaries are stored in a confined server directory (`storage/notes/`) and served exclusively via `/api/files/notes/:fileId` after verifying a Firebase ID token with `adminAuth.verifyIdToken`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Privilege Escalation on Signup**: Student attempts `create /users/{uid}` with `{ role: 'admin', ... }` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Student attempts `create /users/{uid}` with extra ghost field `{ isVerifiedAdmin: true }` -> `PERMISSION_DENIED`.
3. **Cross-User PII Read**: Student A attempts `get /users/{studentB}` -> `PERMISSION_DENIED`.
4. **Student Collection Scraping**: Non-admin attempts `list /users` -> `PERMISSION_DENIED`.
5. **Unverified Admin Email Spoof**: User with email `myselfsubhamkumar@gmail.com` and `email_verified: false` attempts admin write on `/departments/new` -> `PERMISSION_DENIED`.
6. **Feedback Eavesdropping**: Authenticated student attempts `list /feedback` or `get /feedback/{id}` -> `PERMISSION_DENIED`.
7. **Unauthorized Note Upload**: Non-admin student attempts `create /notes/{noteId}` -> `PERMISSION_DENIED`.
8. **Note Tampering via Download Update**: Student attempts `update /notes/{noteId}` changing `title` or jumping `downloadCount` by `+500` -> `PERMISSION_DENIED`.
9. **Orphaned Note Creation**: Admin attempts `create /notes/{noteId}` pointing to non-existent `departmentId` -> `PERMISSION_DENIED`.
10. **Path Variable Poisoning**: Attacker attempts `create /feedback/<1500-char-invalid-id>` -> `PERMISSION_DENIED`.
11. **Backdated Timestamp Spoof**: Attacker submits `create /feedback/{id}` with client timestamp != `request.time` -> `PERMISSION_DENIED`.
12. **Download Spoofing for Another User**: Student A attempts `create /downloads/{id}` with `userUid: 'studentB'` -> `PERMISSION_DENIED`.
