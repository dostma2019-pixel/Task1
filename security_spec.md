# Security Specification & Threat Model (Takt Timetable)

## Data Invariants
1. **Strict Single-User Isolation**: Every document under `/users/{userId}/...` belongs exclusively to `userId`. No authenticated user can read, list, create, update, or delete another user's plan settings, daily records, or past history.
2. **Verified Identity Mandate**: All write operations require `request.auth != null && request.auth.uid == userId && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `ownerId` must equal `request.auth.uid` on create and remain identical on update. `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` / `completedAt` must equal `request.time`.
4. **Strict Key Allowlisting & Size Bounds**: Every document enforces `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update. Every string enforces `.size()` limits, every list enforces `.size() <= MAX` plus first-element type checks when non-empty, and every ID path variable enforces `isValidId()`.
5. **Query Security**: Every `allow list` validates `resource.data.ownerId == request.auth.uid` with zero `get()`/`exists()` calls.

## Dirty Dozen Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B attempts `get` on `/users/{userA}/settings/plan`.
2. **Cross-Tenant List**: User B attempts `list` on `/users/{userA}/history`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` writes to `/users/{uid}/days/2026-11-29`.
4. **Owner Spoofing on Create**: User A creates `/users/{userA}/history/2026-11-29_b01` with `ownerId: "userB"`.
5. **Shadow Field Injection (Ghost Field)**: User A creates or updates `PlanSettings` with extra key `isAdmin: true`.
6. **ID Poisoning**: User A writes to `/users/{userA}/days/../../evil$id`.
7. **Oversized String DoW**: User A sets `dayReflection` to a 5,000-character string (> 1000 max).
8. **Unbounded Array DoW**: User A sends `blocks` array with 50 items (> 30 max).
9. **Client Timestamp Spoofing**: User A sets `updatedAt` to a client-fabricated timestamp instead of `serverTimestamp()`.
10. **Immutable Field Tampering**: User A updates `DayProgress` attempting to change `createdAt` or `dateStr`.
11. **Type Poisoning**: User A sets `loggedMinutes` to `"999"` (string instead of number) or `-50` (negative).
12. **Unscoped Root Write**: Any user attempts write to `/arbitrary/doc`.
