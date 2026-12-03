# Security Specification – NAHID FASHION DESIGNER

## 1. Data Invariants
1. **Admin Authority**: Only verified admins (`request.auth.token.email == 'shaghilsiddiqui60@gmail.com' && request.auth.token.email_verified == true` or `exists(/databases/$(database)/documents/admins/$(request.auth.uid))`) may create, update, or delete `categories`, `products`, `offers`, `siteConfig`, and `admins`.
2. **Order Identity & Initial State**: A newly created order MUST belong to `request.auth.uid`, start with `status == 'Pending'`, and contain bounded non-empty line items (`items.size() >= 1 && items.size() <= 50`). Customers cannot elevate their own order to `Confirmed` or `Delivered`.
3. **Terminal Order Locking**: Once an order reaches `Delivered` or `Cancelled`, non-admin users can never mutate it. Admins can transition order statuses and update `orderTracking` synchronously.
4. **PII Isolation**: `users/{userId}` and `orders/{orderId}` contain customer PII (`email`, `mobile`, `whatsapp`, `addressLine`, `pinCode`). Neither `allow get` nor `allow list` is ever granted to non-owners or unauthenticated callers; `allow list` enforces `resource.data.userId == request.auth.uid || isAdmin()`.
5. **Non-PII Order Tracking**: `orderTracking/{trackingKey}` disables public `list` queries (`allow list: if isAdmin();`) and stores zero PII (no name, mobile, email, or street address).
6. **Review Integrity**: A review in `products/{productId}/reviews/{reviewId}` requires `exists(/databases/$(database)/documents/products/$(productId))`, `userId == request.auth.uid`, and bounded `rating` (`1..5`).
7. **Strict Timestamps & Immutable Fields**: `createdAt` is immutable on updates and validated against `request.time` on create; `updatedAt` equals `request.time` on create and update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on User Profile**: `{ uid: attackerUid, displayName: "A", ..., isAdmin: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Email Spoofing Admin Bypass**: Token with `email: 'shaghilsiddiqui60@gmail.com'` and `email_verified: false` attempting product write -> Rejected by `request.auth.token.email_verified == true`.
3. **Order Status Shortcutting**: Customer creating order with `status: 'Delivered'` or `paymentStatus: 'Paid_Verified'` without verified reference -> Customer create forces `status == 'Pending'`; customer cannot update `status` to `'Confirmed'`.
4. **Cross-User Order Scraping**: Signed-in User B calling `list` on `/orders` without `userId == B` -> Rejected by `allow list: if isAdmin() || (isSignedIn() && resource.data.userId == request.auth.uid)`.
5. **Cross-User Profile Read (PII Leak)**: Signed-in User B calling `get` on `/users/UserA` -> Rejected by `request.auth.uid == userId || isAdmin()`.
6. **ID Poisoning**: Creating `/orders/../../etc/passwd` or 500-char ID -> Rejected by `isValidId()` regex `^[a-zA-Z0-9_\-]+$` and `.size() <= 128`.
7. **Denial-of-Wallet String Bloat**: Creating review with 100KB `comment` -> Rejected by `data.comment.size() <= 1000`.
8. **Orphaned Review Write**: Creating review under `/products/nonexistent/reviews/r1` -> Rejected by `exists(/databases/$(database)/documents/products/$(productId))`.
9. **Owner Reassignment Update**: Updating `/orders/o1` to change `userId` to another user -> Rejected by `incoming().userId == existing().userId`.
10. **Immutable CreatedAt Tampering**: Updating `/orders/o1` with a forged `createdAt` -> Rejected by `incoming().createdAt == existing().createdAt`.
11. **Public Tracking Enumeration**: Anonymous or non-admin caller running `list` on `/orderTracking` -> Rejected by `allow list: if isAdmin()`.
12. **Unbounded Array Flood**: Creating product with 500 image URLs or order with 200 items -> Rejected by `images.size() <= 8` and `items.size() <= 50`.
