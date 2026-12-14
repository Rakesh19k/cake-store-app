# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
- `/users/{userId}` documents contain customer PII (`email`, `phone`, `address`, `city`, `postalCode`) and can only be read (`get`) or written by the verified owner (`request.auth.uid == userId` and `request.auth.token.email_verified == true`). Collection listing on `/users` is strictly denied.
- On creation of `/users/{userId}`, `uid` must equal `request.auth.uid`, `email` must match `request.auth.token.email`, and `createdAt == request.time && updatedAt == request.time`.
- On updates to `/users/{userId}`, `uid`, `email`, and `createdAt` are immutable, `updatedAt == request.time`, and only explicit allowed profile/sync keys can be modified.
- `/users/{userId}/orders/{orderId}` requires the parent `/users/{userId}` document to exist (Master Gate), `ownerUid == request.auth.uid`, `customerEmail == request.auth.token.email`, `orderId == orderId` path variable, and `createdAt == request.time`.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read or write on `/users/{uid}`.
2. User A attempting `get` on `/users/{userB}` (PII leak test).
3. Any user attempting `list` on `/users` (enumeration/scraping test).
4. Spoofed `email_verified: false` token attempting `create` or `update` on `/users/{uid}`.
5. Identity spoofing: User A creating `/users/{userA}` with `uid: "userB"` or `email: "other@gmail.com"`.
6. Shadow update: Updating `/users/{userA}` with an unexpected ghost key (e.g., `isAdmin: true`).
7. Immutable hijack: Updating `/users/{userA}` attempting to change `email`, `uid`, or `createdAt`.
8. Client timestamp forgery: Creating or updating `/users/{userA}` with a fabricated `createdAt` or `updatedAt` != `request.time`.
9. Resource poisoning: Document ID exceeding 128 chars or invalid characters (`../etc`), or oversized `address` (> 160 chars) / `name` (> 80 chars).
10. Value poisoning: Updating `crumbsBalance` to a string or negative number.
11. Orphaned order creation: Creating `/users/{uid}/orders/{orderId}` without parent `/users/{uid}` existing.
12. Cross-user order query: User A listing `/users/{userB}/orders` or inserting `ownerUid: "userB"`.
