# Security Specification — আড্ডা

## 1. Data Invariants
1. **Verified Identity**: Only signed-in users with `request.auth.token.email_verified == true` may read group profiles, messages, or voice clips, or write their own presence/profile/messages.
2. **Owner-Only Message Deletion**: Only the verified owner/admin email (`jarifhidayah.53@gmail.com` with `email_verified == true`) can delete any document in `/messages/{messageId}` or `/voiceClips/{messageId}`. Regular members cannot delete or edit messages (not even their own).
3. **Immutable Messages**: Both `/messages` and `/voiceClips` reject all `update` operations.
4. **Sender Identity Integrity**: On `create`, `senderId` must equal `request.auth.uid`, and `createdAt` must equal `request.time`.
5. **Atomic Voice Message Pairing**: Creating a `type: 'voice'` message requires `existsAfter(/voiceClips/$(messageId))`, and creating a `/voiceClips/{messageId}` doc requires `existsAfter(/messages/$(messageId))`.
6. **PII Isolation**: `/members/{uid}` never stores `email` or phone numbers. Email is stored strictly in `/members/{uid}/private/info`, readable only by `isOwner(uid)` or `isAdmin()`.
7. **Strict Query Enforcement**: `allow list` on `/members` checks `resource.data.isPublic == true`. `allow list` on `/messages` checks `resource.data.roomId == 'adda-main'`. `allow list` on `/voiceClips` is denied.
8. **Size & Type Bounds**: Every string field enforces `.size()` limits matching `firebase-blueprint.json`, IDs match `^[a-zA-Z0-9_\-]+$`, and `hasOnly` prevents shadow fields.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Spoof**: `delete /messages/m1` with `email: 'jarifhidayah.53@gmail.com'`, `email_verified: false`.
2. **Regular Member Delete**: `delete /messages/m1` as non-admin user even when `senderId == request.auth.uid`.
3. **Sender Spoofing**: `create /messages/m2` with `senderId: 'victim_uid'` different from `request.auth.uid`.
4. **Shadow Field Injection**: `create /messages/m3` containing extra key `isAdmin: true`.
5. **Message Tampering**: `update /messages/m1` changing `text` or `senderName`.
6. **Backdated Timestamp**: `create /messages/m4` with client timestamp instead of `request.time`.
7. **Orphan Voice Clip**: `create /voiceClips/orphan1` without creating `/messages/orphan1` in the same batch.
8. **Ghost Voice Message**: `create /messages/ghost1` with `type: 'voice'` without creating `/voiceClips/ghost1`.
9. **Oversized Text Poisoning**: `create /messages/big1` with `text` length > 2000 characters.
10. **PII Snooping**: `get /members/other_uid/private/info` by a non-owner, non-admin authenticated user.
11. **Voice Clip Scraping**: `list /voiceClips` by any signed-in user.
12. **Member ID Poisoning**: `create /members/bad id with spaces!` violating `^[a-zA-Z0-9_\-]+$`.
