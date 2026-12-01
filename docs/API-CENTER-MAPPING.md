# E-sign frontend ↔ DID SPF Web API Center — endpoint mapping

Audience: the DID SPF Web API Center team, and whoever wires this frontend to it.

| | |
|---|---|
| API | **DID SPF Web API Center v1** — `https://did.smartalliance.co.th/didapicenter/swagger/index.html` (spec: `/didapicenter/swagger/v1/swagger.json`, 1,387 operations) |
| Frontend contract | `D:\AI\E-sign\BACKEND-HANDOFF.md` (the `§` numbers below point into it); client calls in `src/lib/api/api-main.ts` |
| Read on | 2026-12-01, from the published spec only. No endpoint was called, so request/response details marked *undocumented* could not be checked. |

**Verdict:** API Center covers sign-in, profile, notifications, the logon log, request
details, and the signing chain *as read-only data*. It has **no endpoints for the E-sign
work itself**: no per-officer signing queue, no approve / reject / return of a signing step,
no digital signing. Those are the requests in §4, P1.

Legend for **Fit**: **Use** = same meaning, only the shape differs · **Adapt** = usable with
frontend changes noted · **Partial** = covers part of what the screen needs · **Missing** =
nothing in API Center.

---

## 1. Conventions that differ from the frontend contract

| Topic | Frontend contract (§0) | API Center | Frontend action |
|---|---|---|---|
| Envelope | `{ data, message? }` | `{ status_code, message, data }`, `status_code = "000"` on success; `message` is shown to the user on error | Adapter in each service: unwrap `data`, treat `status_code != "000"` as an error with `message` |
| Lists | `{ data: T[], total, page, limit }`, paging via `page` / `limit` | `data: { list: T[], total }`. The search endpoints checked (`request-license-inform/search`, `log-logon/search`) show **no paging or sort parameters** in the spec | Confirm how paging and sorting are passed (see §5) |
| Search | `GET` with query params | `POST .../search` with a JSON body; filter options from `GET .../search-filter` | Adapter per list |
| Field names | camelCase | snake_case; dates come as ISO plus a display string (`*_str`) | Map in the service `toItem`-style functions; the UI formats dates itself, so `*_str` is not needed |
| IDs | opaque strings | encrypted strings (`request_id`, `key_gen`, `refId`) | Fine — the frontend already treats IDs as opaque strings |
| Auth | `Authorization: Bearer <accessToken>` | Bearer JWT; `POST /api/v1/auth/refresh { refresh_token }` | Keep the refresh token in the NextAuth cookie and refresh before expiry (same pattern as the SSO refresh today) |
| 401 | session expired only | *undocumented* | Confirm that validation/business errors never use 401 |
| Base URL | `NEXT_PUBLIC_API_BASE_URL` + `/api/...` | `https://did.smartalliance.co.th/didapicenter` + `/api/v1/...` | Env + path prefix change |
| CORS | browser calls the API directly | *undocumented* | Not needed if the frontend is served from `did.smartalliance.co.th` under a basePath (already supported) |

---

## 2. Endpoint mapping

### 2.1 Authentication and the signed-in user (§1)

| Frontend call | API Center | Fit | Notes |
|---|---|---|---|
| `POST /api/auth/login { username, pwd, otp? }` (§1.1) | `POST /api/v1/officer/auth/login { username, password }` | Adapt | **No MFA**: no `otp` field and no 202/401/423 codes. Response body is *undocumented*. |
| SSO — NextAuth is the OIDC client (§1.2) | (`officer/auth/sso/authorize-url`, `officer/auth/sso/callback` — **not used**) | Not used | **Decided 2026-12-01:** SSO stays direct between the app and the SSO server, not through API Center. API Center must therefore accept the SSO access token on officer endpoints (§4, P2 #9). |
| token refresh | `POST /api/v1/auth/refresh { refresh_token }` | Use | Password sessions only. SSO sessions keep refreshing at the SSO server. |
| logout (`/api/auth/logout`, local) | `POST /api/v1/auth/logout` | Use | Call it before clearing the NextAuth session. |
| roles / permissions in the session (§1.3) | `GET /api/v1/officer/auth/permission` → `{ menus }` | Adapt | Frontend gates on `MODULE:ACTION` keys; API Center returns a menu list. Need the menu codes and a mapping (see §5). |
| `GET /api/me` (§1.4) | `GET /api/v1/officer/user/profile` | Adapt | Response is *undocumented*. The frontend needs `approvalLevel`, `signingMethod`, `certificateFileName`, `roles`, and the profile fields. |
| `PATCH /api/me` (§1.4) | `PATCH /api/v1/officer/user/profile` | Adapt | Request body *undocumented*. |
| `POST /api/me/password` (§1.5) | `POST /api/v1/auth/change-password` | Use | Check the password policy and lock rules match §1.5. |
| `POST /api/me/avatar` (§1.4, optional) | — | Missing | Optional. |

### 2.2 Applications (คำขอ) (§2)

| Frontend call | API Center | Fit | Notes |
|---|---|---|---|
| `GET /api/applications` (§2.1) | `POST /api/v1/officer/request-license-inform/search` (+ `GET .../search-filter`) | Partial | The row fields line up with the list columns: `register_no` (เลขที่คำขอ), `document_no` (เลขรับเรื่อง), `document_date`, `trader_name`, `buyer_name`, `fast_track` (ด่วน), `request_type`, `request_status`. **Missing per caller:** `myStep`, `canAct`, `isFinalSigner`, and the filters `status=MY_TURN` and `myDecision`. Also missing: `urgentRemark`, sorting, paging parameters. The list is not scoped to the caller's queue. |
| `GET /api/applications/stats` (§2.2) | — (`GET /api/v1/officer/dashboard` exists; its response is *undocumented*) | Missing | Needs at least `pending` = count of `canAct` rows. |
| `GET /api/applications/:id` (§2.3) | `GET /api/v1/officer/request/{requestId}`, `.../form-request`, `.../applicant`, `GET /api/v1/officer/request-doc/{requestId}/{section}`, `GET /api/v1/officer/request-workflow-log/{requestId}` | Adapt | One frontend detail = several API Center calls. Per-type sections use type-specific endpoints (อ.1, อ.3, อ.4, อ.6, อ.9, อ.14, อ.15). |
| signing chain on the detail (§2.3 timeline, `myStep`) | `GET /api/v1/officer/request-approval/{requestid}` and `.../history` | Use | Gives `authorize_level`, `person_full_name`, `position`, `status`, `approval_date`, `description` per step, and previous rounds in `/history`. Does not say which step is the caller's. |
| `PATCH /api/applications/:id/decision` (§2.4) — reject / return a signing step | — | Missing | `PATCH /api/v1/officer/requests/{id}/request-status/reject` exists, but it changes the request status for the examining officer, not a signing step. |
| `POST /api/applications/:id/sign/prepare` (§3) | — | Missing | USB-token digest. |
| `POST /api/applications/:id/sign` (§3) | — | Missing | `PATCH /api/v1/officer/license/{requestId}/approve` and `.../approve-manual` exist, but both are described as ลงนามปกติ (wet-ink signing), not E-sign. |
| `POST /api/applications/bulk/decision`, `bulk/sign` (§2.6, optional) | — | Missing | Optional; the frontend can loop the single calls. |
| `GET /api/applications/:id/license` (§2.7) | `GET /api/v1/officer/license-approve/{requestId}`, `GET /api/v1/officer/download/license-preview/{requestId}` | Partial | Preview PDF exists. Download of the **signed** licence is not clear from the spec. |
| request PDF / attachments (§2.3) | `GET /api/v1/officer/download/request-form/{requestId}`, `.../request-checklist/{requestId}`, `GET /api/v1/officer/request-doc/{requestDocId}/info` | Adapt | The PDF viewer needs either signed URLs or to fetch with the Bearer header (handoff §9.3). |

### 2.3 Reports (§4)

| Frontend call | API Center | Fit | Notes |
|---|---|---|---|
| `GET /api/reports/summary`, `/options` (§4.1) | — | Missing | API Center's `dashboard-*` endpoints cover import, movement, and licence-book statistics, not E-sign volume. |
| `GET /api/reports/signature-verification` (§4.2) | — | Missing | Legacy `Report/ReportSignatureVerification`. |
| `GET /api/reports/export` | — | Missing | |

### 2.4 Notifications (§5)

| Frontend call | API Center | Fit | Notes |
|---|---|---|---|
| `GET /api/notifications` | `GET /api/v1/officer/notification` | Adapt | Item: `key_gen`, `title`, `message`, `is_read` (0/1), `create_date_str`, `read_date_str`, `refId` (encrypted, for the link), `program_code`, `trader_name`. No ISO date, only `*_str`. |
| `PATCH /api/notifications/:id/read` | `POST /api/v1/officer/notification-read/{keygen}` | Use | POST, not PATCH. |
| `PATCH /api/notifications/read-all` | `POST /api/v1/officer/notification-read-all` | Use | POST, not PATCH. |

### 2.5 Settings (§6)

| Frontend call | API Center | Fit | Notes |
|---|---|---|---|
| `/api/users` list / get / create / update / delete (§6.1) | `PATCH /api/v1/officer/users/{userid}/unlock` only; `GET /api/v1/reference/authorize-persons` (read-only) | Missing | Includes approval level, signing method, certificate file and PIN, signature image. |
| `POST /api/users/certificate-check` (§6.1) | — | Missing | |
| `GET /api/positions` | — | Missing | `reference/plant-officer-position` is for factory control officers, not signers. |
| `/api/signing-workflows` CRUD (§6.2) | `GET /api/v1/reference/approval-process`, `GET /api/v1/reference/approval-process-dtl/{approvalProcessId}` | Partial | Read-only. No create, update, or delete. |
| `/api/roles` CRUD (§6.3) | — | Missing | Only `auth/permission` for the signed-in user. |
| `GET /api/logs/logon` (§6.4) | `POST /api/v1/officer/log-logon/search { date_from, date_to, status }` | Adapt | Dates are **required**, while the frontend allows empty ones. Filter is `status` = Success / Fail only, with no keyword and no action filter (เข้าสู่ระบบ / ออกจากระบบ). Item: `create_date`, `user_logon`, `action`, `status`, `auth_method`, `ip_address`, `user_agent`, `system_type`, `message`. |
| `GET /api/logs/changes` (§6.4) | — | Missing | |

### 2.6 Master data (§7)

| Frontend call | API Center | Fit | Notes |
|---|---|---|---|
| `/api/master/application-types` | `GET /api/v1/officer/request-license-inform/search-filter` (probably lists the forms, filter key `form_id`) | Adapt | Confirm the response. |
| `/api/master/decision-reasons?action=` | — | Missing | Reject and return reasons. |
| `/api/master/weapon-categories` | `GET /api/v1/reference/product/type-groups` or `GET /api/v1/reference/product-catagory` | Adapt | Confirm which one matches. |
| `/api/master/person-types` | maybe `GET /api/v1/common-codes/{group_code}` | Adapt | Need the group code. |
| `/api/master/prefixes` | `GET /api/v1/reference/prefix-names/{type}` | Adapt | Need the `type` value for officers. |

---

## 3. Frontend changes if API Center is the backend

1. **Response adapter.** Unwrap `{ status_code, message, data }`, map `{ list, total }`, and
   convert snake_case to the app types. This happens in `src/services/*`; hooks and components
   do not change.
2. **SSO stays direct** (decided 2026-12-01).
   - NextAuth keeps redeeming the OIDC `code` with the SSO server, as today.
   - API Center's `sso/authorize-url` and `sso/callback` are not used.
   - The SSO access token is what the app sends to API Center, so API Center has to accept it
     (§4, P2 #9). No frontend change.
3. **Password sign-in.** The body changes to `{ username, password }`. The OTP step is
   switched off unless API Center adds MFA (see §4, P2).
4. **Token refresh.** Password sessions use `POST /api/v1/auth/refresh`. SSO sessions keep
   refreshing at the SSO server.
5. **Permissions.** Map `auth/permission` menus onto the frontend's `MODULE:ACTION` keys.
6. **Composite detail.** Build one detail object from several calls (§2.2).
7. **Notification links.** Build the link from `program_code` + `refId`.
8. **Logon log.** Require วันที่เริ่ม and วันที่สิ้นสุด on the logs screen, or default them to
   today, because API Center requires both.

---

## 4. Requests to the API Center team

### P1 — needed before any E-sign screen works

| # | Endpoint (frontend's proposed name) | What it must do | Handoff |
|---|---|---|---|
| 1 | Signing queue — `GET /api/v1/officer/esign/requests` or extra fields and filters on `request-license-inform/search` | Requests on the caller's signing chains. Per row: `myStep { stepNo, status, decidedAt, remark }`, `canAct`, `isFinalSigner`, `urgentRemark`. Filters: `MY_TURN`, `myDecision`, request status, ด่วน, date range, keyword. Paging and sorting. | §2.1 |
| 2 | Counts — `GET .../esign/requests/stats` | At least `pending` = number of `canAct` rows. | §2.2 |
| 3 | Decide a step — `PATCH .../esign/requests/{id}/decision` | ไม่อนุมัติ / ส่งคืนเพื่อแก้ไข on the caller's step, with reason code and remark. Server checks `canAct`. | §2.4 |
| 4 | Approve or sign a step — `POST .../esign/requests/{id}/sign` | `method` ∈ `CONFIRM` (levels 1–19, no signature), `USB_TOKEN`, `CERTIFICATE_FILE` (final signer). Optional remark. The server checks `method` against the caller's level and signing method, and for `USB_TOKEN` checks that the CMS signer certificate belongs to the caller. | §3 |
| 5 | Digest for the token — `POST .../esign/requests/{id}/sign/prepare` | Returns the digest the USB token signs (PAdES). | §3 |
| 6 | Signed licence download | The final signed PDF. | §2.7 |

### P2 — sign-in and profile

| # | Request | Handoff |
|---|---|---|
| 7 | Document the responses of `officer/auth/login` and `officer/user/profile`. The profile must include `approvalLevel`, `signingMethod`, `certificateFileName`. | §1.1, §1.4 |
| 8 | Decide on MFA for password sign-in (e-mailed OTP): either add `otp` + 202/401/423 to `officer/auth/login`, or confirm the app drops it. | §1.1 |
| 9 | Accept the **SSO access token** as the Bearer on officer endpoints. The app signs in with the SSO server directly, not through `sso/callback`. Map the token to the officer the way legacy did (citizen ID claim → `T_S_USER.ID_CARD_NO`), and never answer 401 to a valid SSO token. | §1.2 |
| 10 | List the menu codes `auth/permission` returns for E-sign screens. | §1.3 |

### P3 — settings, logs, reports

| # | Request | Handoff |
|---|---|---|
| 11 | Users and signers CRUD, including approval level, signing method, certificate upload + PIN, certificate check, signature image. | §6.1 |
| 12 | Signing workflow (approval process) create / update / delete, including the final-signer rule and 409 when in use. | §6.2 |
| 13 | Roles CRUD. | §6.3 |
| 14 | Change log (`ประวัติการเปลี่ยนแปลงข้อมูล`). | §6.4 |
| 15 | Signature verification report. | §4.2 |
| 16 | E-sign report summary, options, and export. | §4.1 |
| 17 | Reject / return reason list. | §7 |

---

## 5. Open questions for the API Center team

1. How do the `POST .../search` endpoints take paging and sorting? The spec shows neither,
   but the responses carry `total`.
2. Does any error use HTTP 401 other than an expired token? (The frontend logs out on every 401.)
3. Is CORS open for another origin, or will the frontend be served under
   `did.smartalliance.co.th` (e.g. `/e-sign`)?
4. `request-license-inform/search` — does it return only requests already นำเรียน into E-sign,
   and can it be scoped to the caller?
5. `officer/dashboard` — what does it return, and does it include E-sign counts?

---

## 6. What the frontend calls today (wired 2026-12-01)

`NEXT_PUBLIC_USE_MOCK=false` with `NEXT_PUBLIC_API_BASE_URL=https://did.smartalliance.co.th/didapicenter`
switches the features below to API Center. Every other feature keeps its mock: `isMocked()`
in `src/lib/env.ts`, list `ON_API_CENTER`. Add a feature to that list once API Center serves it.
With `NEXT_PUBLIC_USE_MOCK=true` (the default), nothing calls API Center.

**Not yet run against API Center.** No test account was available, so everything below follows
the swagger only and is covered by unit tests on the mapping (`src/lib/api/api-center.mappers.test.ts`).

### 6.1 Live on API Center

| Feature | Calls | Code | Unverified assumptions |
|---|---|---|---|
| Password sign-in | `POST /api/v1/officer/auth/login` (server side) | `src/lib/api-center-auth.ts`, `src/lib/auth.ts` | The reply is `LoginResponse` inside the usual envelope; the swagger lists the schema but does not attach it to the operation. Any non-"000" reply = wrong credentials (generic message). |
| Token refresh | `POST /api/v1/auth/refresh` | same | The reply is a `LoginResponse` too (undocumented). Refresh runs 60 s before `expire_in` ends. |
| Logout | `POST /api/v1/auth/logout { refresh_token }` | `src/app/api/auth/logout/route.ts` | Failure is ignored; the token expires on its own. |
| Profile | `GET /api/v1/officer/user/profile`, `GET /api/v1/officer/auth/permission`, name from the sign-in | `src/services/profile.service.ts` | Profile reply is undocumented. Only `username`, `email_address` and `phone_no` (the PATCH body's names) are read. |
| Permissions | `auth/permission` menus → `MODULE:ACTION` via the legacy program codes `RQ01`, `RP01`, `MA14`, `SC01`, `SC02`, `SC04`, `SC05` | `src/lib/api/api-center.mappers.ts` | API Center returns the legacy codes (same database). Unknown codes grant nothing. |
| Profile edit | `PATCH /api/v1/officer/user/profile` | `profile.service.ts` | Only the phone is saved. The PATCH is sent with the current username and e-mail, assuming omitted fields would be blanked. |
| Change password | `POST /api/v1/auth/change-password` | `profile.service.ts` | Errors come back with `message`. |
| Logon log | `POST /api/v1/officer/log-logon/search` | `src/services/log.service.ts` | Unpaged. Keyword, event and paging are applied in the browser. Empty dates are sent as one month up to today, because both dates are required. |

### 6.2 Still on mocks, and why

| Feature | Missing in API Center | Request (§4) |
|---|---|---|
| Application list, stats, detail, decisions, signing (`applications`, `signing`) | Signing queue per caller (`myStep`, `canAct`, `isFinalSigner`), counts, step decision, sign / prepare. The detail could be built from existing endpoints, but its IDs must come from the same list, so it waits for #1. | P1 #1–#6 |
| Notifications | Only display dates (`create_date_str`, `read_date_str`), no ISO date. Links use `refId` into a list that is still mocked. | add ISO dates; P1 #1 |
| Reports and the signature report | No endpoints. | P3 #15, #16 |
| Change log | No endpoint. | P3 #14 |
| Users, roles, signing workflows | Read-only references or nothing. | P3 #11–#13 |
| Master data | Lists exist (`prefix-names`, `product/type-groups`, `common-codes`), but their values must match the still-mocked applications. | with P1 #1; P3 #17 |

### 6.3 Known effects of running with `NEXT_PUBLIC_USE_MOCK=false` today

- **SSO sign-in** stays direct by decision, so an SSO session sends the SSO server's token.
  Until API Center accepts it (P2 #9), the live profile call gets a 401, and the app logs out on
  any 401. Use password sign-in to try the live features until then.
- **No MFA step**: API Center's login takes no OTP (P2 #8).
- **Mocked lists show nothing** for a real officer, because the mock data is keyed by the mock
  officers' e-mails and an API Center session carries no e-mail.
- **The profile is partial**: no prefix, position, dates, roles or signing method (P2 #7). The
  signing method decides USB token vs certificate, but signing is mocked anyway.
