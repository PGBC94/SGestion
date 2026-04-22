---
slug: super-admin-role
status: complete
completed: 2026-04-19
---

# Summary: Super Admin Role

Added `isSuperAdmin Boolean @default(false)` to User model. `admin@sgestion.com` set as super admin.

## What changed

- `schema.prisma` — `isSuperAdmin Boolean @default(false)` on User
- `permissions.js` — `isSuperAdmin()` helper; `getProjectMember` returns synthetic OWNER+SCRUM_MASTER; `getCompanyMember` returns synthetic OWNER; `requireSameCompany` bypasses for super admin
- `auth.service.js` — `isSuperAdmin` included in JWT payload on login/register
- `projects.service.js` — `getUserProjects` returns all projects; `getProjectById` bypasses inline membership check
- `companies.service.js` — `getUserCompanies` returns all companies

## DB state

`admin@sgestion.com` — `isSuperAdmin: true` (updated directly in DB 2026-04-19)

## To activate

Restart the server. The server must reload the updated Prisma client (DLL was locked during generate due to running server). Then log in as `admin@sgestion.com`.
