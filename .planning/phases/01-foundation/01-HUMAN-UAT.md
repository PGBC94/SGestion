---
status: resolved
phase: 01-foundation
source: [01-VERIFICATION.md]
started: 2026-04-18T00:00:00Z
updated: 2026-04-18T00:00:00Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Company invite flow end-to-end
expected: Register two users. As User A, create a company and invite User B by email. User B appears in the company member list after accepting. Requires running server + live DB.
result: PASS — Bob appears in member list with role MEMBER alongside Alice (OWNER)

### 2. Cross-company 403 integration test
expected: As a Company A admin, assign a Company A team to a Company B project via `POST /api/teams/:teamId/assign-project`. Server returns HTTP 403 with body containing "El proyecto no pertenece a esta empresa."
result: PASS — HTTP 403 + {"error":"El proyecto no pertenece a esta empresa."} confirmed

## Summary

total: 2
passed: 2
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps
