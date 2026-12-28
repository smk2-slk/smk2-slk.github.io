# Security Specification — Landing Page SMK2

## 1. Data Invariants
1. Only the singleton document `/siteConfig/landing` is publicly readable (`allow get`). Collection listing (`allow list`) is denied.
2. Only verified Google users who are either bootstrapped owner admins (`smk2.slk@gmail.com`, `miqbalsyachjaya@gmail.com`) or active records in `/adminUsers/{emailKey}` may create or update `/siteConfig/landing`, `/siteActivities/{activityId}`, `/siteApps/{appId}`, `/siteNews/{newsId}`, `/siteAchievements/{achievementId}`, and `/siteMedia/{mediaId}`.
3. Portal destination URLs, `/siteApps.url`, `/siteNews.externalUrl`, and `announcementUrl` must be empty (`""`) or start strictly with `http://` or `https://` (`^https?://[^\s]+$`). Image references (`heroImageUrl`, `approvalImageUrl`, `auditImageUrl`, `orgchartImageUrl`, `siteActivities.imageUrl`, `siteApps.imageUrl`, `siteNews.imageUrl`, `siteAchievements.imageUrl`) must be empty, `http(s)://...`, or `media:<id>`.
4. `/siteActivities/{activityId}`, `/siteApps/{appId}`, `/siteNews/{newsId}`, and `/siteAchievements/{achievementId}` enforce `active == true || isAdmin()` on `allow list`, keeping inactive drafts private to admins while public visitors read only published items.
5. `/siteMedia/{mediaId}` allows single-doc `get` only (no `list`), strictly limits `dataUrl` to `<= 500000` chars matching `^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$`, and blocks all non-admin writes.
6. `/adminUsers/{emailKey}` enforces SHA-256 document ID integrity, strict PII isolation, and owner-only create/update/delete/list.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated write to `/siteConfig/landing` → `PERMISSION_DENIED`.
2. Verified non-admin write to `/siteActivities/{id}`, `/siteApps/{id}`, `/siteNews/{id}`, or `/siteAchievements/{id}` → `PERMISSION_DENIED`.
3. Spoofed owner email with `email_verified: false` updating `/siteMedia/{id}` → `PERMISSION_DENIED`.
4. XSS URL payload in `approvalPortal.url`, `siteApps.url`, `siteNews.externalUrl`, or `announcementUrl` → `PERMISSION_DENIED`.
5. Unsafe image URL in `heroImageUrl`, `orgchartImageUrl`, `siteNews.imageUrl`, or `siteAchievements.imageUrl` → `PERMISSION_DENIED`.
6. Non-image or SVG XSS payload in `/siteMedia/{id}` (`data:image/svg+xml;base64,...`) → `PERMISSION_DENIED`.
7. Oversized media payload (> 500,000 chars) in `/siteMedia/{id}` → `PERMISSION_DENIED`.
8. Shadow field injection `{ ...validDoc, isFeatured: true }` → `PERMISSION_DENIED`.
9. Unauthenticated query listing inactive `/siteActivities`, `/siteApps`, `/siteNews`, or `/siteAchievements` → `PERMISSION_DENIED`.
10. Collection list attempt on `/siteMedia` or `/siteConfig` → `PERMISSION_DENIED`.
11. Client-forged `updatedAt` timestamp not equal to `request.time` → `PERMISSION_DENIED`.
12. Mismatched `adminUsers` document ID where `id != sha256(email.lower())` → `PERMISSION_DENIED`.
