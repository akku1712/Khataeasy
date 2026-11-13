# KhataEasy Firestore Security Specification

## 1. Data Invariants

1. **Identity & Role Integrity**: Client writes to `/users/{userId}` on creation must strictly enforce `id == request.auth.uid`, `role == 'owner'`, and `plan == 'free'`. Clients cannot self-assign `superadmin`, `support_admin`, `finance_admin`, `operations_admin`, or paid plans (`premium_monthly`, `premium_yearly`).
2. **Shop Ownership (Master Gate)**: Every shop document in `/shops/{shopId}` belongs to an immutable `ownerId == request.auth.uid`. Every shop sub-entity (`customers`, `customerTransactions`, `suppliers`, `supplierTransactions`, `products`, `stockMovements`, `bills`, `cashbookEntries`, `shopExpenses`, `auditLogs`) must reference an existing shop owned by `request.auth.uid` AND stamp `ownerId == request.auth.uid`.
3. **Immutable Append-Only Financial Ledgers**: `customerTransactions`, `supplierTransactions`, `stockMovements`, `cashbookEntries`, `auditLogs`, and `admin_audit_logs` cannot be updated or deleted once written. `bills` allow only cancellation transitions (`COMPLETED` -> `CANCELLED`) affecting only `status`, `cancellationReason`, `cancelledAt`, and `syncedAt`.
4. **Personal Mode Isolation**: Every record in `personalTransactions`, `billReminders`, `shoppingLists`, `savingsGoals`, and `borrowedLentRecords` must have `userId == request.auth.uid` (immutable). Non-owners have zero read/write access.
5. **Admin Subdomain RBAC & Email Verification**: Administrative collections (`/admin_users`, `/admin_config`, `/admin_audit_logs`) and global user/shop reads require `request.auth.token.email_verified == true` AND either an active `/admin_users/{uid}` document (`isActive == true`, valid role) or the verified bootstrapped owner email (`akashraj8434@gmail.com`). Finance edits require `superadmin` or `finance_admin`; Operations edits require `superadmin` or `operations_admin`; Staff role grants require `superadmin`.
6. **Zero List Cost Explosion**: Every `allow list` rule evaluates direct document fields (`resource.data.ownerId == request.auth.uid` or `resource.data.userId == request.auth.uid`) with zero `get()`/`exists()` calls on user data queries.

## 2. The "Dirty Dozen" Attack Payloads

1. **Privilege Escalation on User Signup**: Creating `/users/{uid}` with `{"id": "{uid}", "role": "superadmin", "plan": "premium_yearly"}` -> `PERMISSION_DENIED`.
2. **Plan Self-Activation Update**: Updating `/users/{uid}` with `{"plan": "premium_monthly", "hasCloudPlus": true}` -> `PERMISSION_DENIED`.
3. **Shadow Ghost Field Injection**: Creating `/users/{uid}` or `/shops/{shopId}` with extra undocumented key `{"isAdmin": true}` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Shop Hijack**: Creating `/customers/c1` with `{"shopId": "victim_shop", "ownerId": "{attacker_uid}"}` -> `PERMISSION_DENIED` (fails `isShopOwner(shopId)`).
5. **Email Spoofing Admin Bypass**: Authenticating with `{ email: "akashraj8434@gmail.com", email_verified: false }` to read `/users` or write `/admin_config/pricing` -> `PERMISSION_DENIED`.
6. **Support Admin Writing Finance Pricing**: Authenticating as `support_admin` and writing `/admin_config/pricing` -> `PERMISSION_DENIED`.
7. **Immutable Ledger Tampering**: Updating or deleting an existing `/customerTransactions/{txId}` to alter `amountPaise` -> `PERMISSION_DENIED`.
8. **Negative/Float Paise Poisoning**: Creating `/customerTransactions/{txId}` with `{"amountPaise": -500}` or `{"amountPaise": 12.5}` -> `PERMISSION_DENIED`.
9. **Cancelled Bill Re-Activation**: Updating a `/bills/{billId}` already at `status == 'CANCELLED'` back to `'COMPLETED'` -> `PERMISSION_DENIED`.
10. **PII Cross-User Read**: Regular user reading `/users/{other_uid}` or executing unfiltered list on `/users` -> `PERMISSION_DENIED`.
11. **ID Poisoning / Resource Exhaustion**: Writing to `/shops/{1500_char_garbage}` or setting `name` > 100 chars -> `PERMISSION_DENIED`.
12. **Catalogue Public Defacement**: Non-admin authenticated user writing to `/catalogue_packages/kirana` or `/platform_announcements/active` -> `PERMISSION_DENIED`.
