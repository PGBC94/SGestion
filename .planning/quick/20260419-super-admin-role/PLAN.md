---
slug: super-admin-role
created: 2026-04-19
status: in-progress
---

# Quick Task: Super Admin Role

Add `isSuperAdmin` boolean to User model. Users with this flag bypass all project/company/scrum permission guards. Assign the flag to `admin@sgestion.com`.

## Tasks

1. Add `isSuperAdmin Boolean @default(false)` to User in schema.prisma
2. Run `prisma db push` + `prisma generate`
3. Modify `permissions.js` — add `checkIsSuperAdmin` helper; bypass in `getProjectMember`, `getCompanyMember`, `requireSameCompany`
4. Modify `auth.service.js` — include `isSuperAdmin` in JWT payload (login, register, refresh)
5. Modify `projects.service.js` — `getUserProjects` returns all; `getProjectById` bypasses inline membership check
6. Modify `companies.service.js` — `getUserCompanies` returns all companies
7. Set `admin@sgestion.com` isSuperAdmin = true in DB
8. Commit

## Constraints

- No TypeScript — JS only
- Do NOT touch Prisma enum types (use boolean field, not enum extension)
- DB lookup for isSuperAdmin inside permission helpers (acceptable overhead for admin-only path)
