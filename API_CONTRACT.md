# Operion Backend — API Contract (Auth, Part, Procurement, Units)

**Source of truth:** read directly from the backend Java source at `c:\demo\src\main\java\com\example\operion`
(controllers, request/response DTOs, validation annotations, service-layer checks) — not inferred from the
mobile client, not guessed, not from any spec doc (none exists). Where the mobile app's own types previously
disagreed with this, the app was wrong (see [Known gaps](#known-gaps-and-footguns) — `requestedBy` was the
first one found and fixed; `receivedBy` was the same bug, fixed 14 Oct 2026).

Regenerate this by re-reading the backend rather than hand-editing if it drifts from the code.

---

## Changes since BE-43 (backend `main` b91d9a7, 24 Dec 2026)

Read from source on backend `main` (`module/part` `PartService.setPhoto`, `PartController`, `PartResponse`; `module/upload` `UploadPurpose`, `UploadService.latestAttachedIds`; `module/unitpart` `AirsoftUnitPartResponse`) and checked live against the local database the same day.

| Change | Status / shape | Mobile handling |
|---|---|---|
| A photo on each item (BE-44) | New upload purpose `PART_PHOTO`. `PUT /parts/{partId}/photo` with `{ uploadId }`: the store's MANAGER+ or an ADMIN, for an item of the caller's own store (else `400 "Part not found"`). The upload must be the caller's, unattached, purpose `PART_PHOTO`, and an image (`400 "An item's photo must be an image: JPEG, PNG or WebP"`, nothing attached). Returns the item. One photo per item, not per fitted piece: setting another keeps the old upload, but the latest attached is the one shown. | The app doesn't set photos yet (no input forms in v1); the Hi-Capa's photos were loaded with a script. `UploadPurpose` in `api/types.ts` includes `PART_PHOTO`. |
| Items and unit parts say which photo (BE-44) | `PartResponse` and every unit-part row (`GET /unit-parts/{unitId}`, `/unit-parts/history/{unitId}`) add `photoUploadId` (UUID or `null`). View it with `GET /uploads/{id}`: a 5-minute signed `getUrl`, visible to the item's store and the stores above it. | `lib/useUploadUrl.ts` asks once per photo, shares the link across the screen and asks again before it expires. `components/PartPhoto.tsx` shows it whole on a light plate in the map's photo boxes, the part panel (180 pt) and the parts list (48 pt thumbnails). |

## Changes since BE-41 (backend `main` 12e2828, 23 Dec 2026)

Read from source on backend `main` (`module/unitpart` `AirsoftUnitPart*`, `module/airsoft` `AirsoftUnit*`, `module/maintenance` `PartLifeRule`, `PartLifeStatus`, `MaintenancePolicyService`) and checked live against the local database the same day.

| Change | Status / shape | Mobile handling |
|---|---|---|
| A unit's parts are read in your tree (BE-43) | `GET /unit-parts/{unitId}` (fitted parts) and `GET /unit-parts/history/{unitId}` (fitted and removed) now check the unit is in the caller's tree. A unit outside it, or a made-up id, gets the same `400 "Unit not found"`, so the answer never says whether the id exists. HQ can open its stores' units. No token → 401. Anyone signed in at the store can read; there is no role check. | `api/units.ts` `listFittedParts`. The unit page shows the server's message in a red note and loads again each time it is opened. |
| Each part's life, worked out once on the server (BE-43) | `AirsoftUnitPartResponse` adds `partId`, `expectedLifespanDays`, `daysOnUnit`, `daysLeft`, `lifeStatus`, `barcode`. `lifeStatus` is `NO_LIFESPAN` (no lifespan on the part), `REPLACE` (`daysLeft` ≤ 0), `DUE_SOON` (`daysLeft` ≤ the store's `partEndOfLifeWarningDays`, default 30) or `GOOD`. `daysLeft` and `lifeStatus` are filled only for fitted parts; removed rows in history carry `daysOnUnit` (same as `usageDays`) and no `lifeStatus`. `barcode` is the scanned part instance's code, or `null` if the part was never scanned. One rule (`PartLifeRule`) also feeds the preventive-maintenance suggestions, so the two never disagree. | `lib/unitParts/status.ts`: the pin colour is the worse of `lifeStatus` and the recorded `condition` (`FAILED` → Replace, `WORN` → Due soon). The app never recomputes life from dates. |
| The unit list says whose unit it is (BE-43) | `GET /airsoft-units` returns the units of the caller's tree. `AirsoftUnitResponse` adds `tenantId`, `tenantName`, `healthScore`. | Units list (UNIT-01) shows the store and health on each card. |
| Not changed | `GET /airsoft-units/{id}/overview` still answers for the caller's own store only. There is no part photo (added in BE-44, above), unit photo, or "part inside an assembly" link (`parent_unit_part_id`) yet; the app's per-platform layout decides which parts sit inside the gearbox. | Assemblies come from `lib/unitParts/layouts.ts`. |

## Changes since BE-28 (backend `main` 6ea67d6, 30 Oct 2026)

Read from source on backend `main` (`module/auth`, `config/SecurityConfig`, `common/security/MoneyAccess`, `module/maintenance` `StoreSettings*`, `module/procurement` `Cashflow*` and `RealisasiService`, `module/part` category and type services) and the change queue's "What was done" notes for BE-29…BE-41. Where these contradict a section below, these win.

| Change | Status / shape | Mobile handling |
|---|---|---|
| One category list (BE-29) | Categories and types live once, at the root tenant. `GET /part-categories`, `/part-types`, `/part-types/category/{id}` return HQ's list to everyone. `POST/PUT/DELETE` and `/seed`: HQ admins only (`requireHqCatalogAdmin`: ADMIN role or PRINCIPAL, signed in at the root), else 403 — a store's own Admin included. `PartCategoryRequest {name, description, consumable}`, `PartTypeRequest {categoryId, name, description}`; duplicate name → 400. Delete category: 400 while it has types or any item uses it (category DELETE answers 204, no body). Delete type: 400 while any item uses it | INV-07 Categories (`inventory/categories.tsx`): read for everyone; add / rename / flag / delete for HQ admins, gated `HQ ADMIN`; flipping `consumable` warns that every store's items are recounted |
| Uploads without R2 (BE-30) | `UPLOAD_STORAGE=local` (default): files on the server's disk, `putUrl` / view link point back at the server (`/uploads-local`, signed like R2's). Production sets `UPLOAD_STORAGE=r2` | No change |
| Scope grants (BE-31) | `PATCH /users/{id}/scope`: an ADMIN grants only up to their own **stored** scope (none without one), never to themself, never over someone above them (403). BE-34 adds the store's Owner | Scope picker offers only `grantableScopes()`; hidden on your own page |
| `PATCH /auth/password` (BE-32, BE-36) | `{currentPassword, newPassword}`, new 8–72 characters and different. Wrong current → **400** "Your current password is wrong" (not 401). Returns `AuthResponse` with a fresh token; every older token, the caller's own included, is refused from then on | Change password (`account/password.tsx`); `AuthContext.adoptToken()` stores the returned token |
| Switch off (BE-33) | `PATCH /users/{id}/active {active, reason}` — reason required to switch off (400). An ADMIN inside their tree, never themself or someone above. From then: login → **403** "This account is switched off"; any existing token → **401** `{"error":"This account is switched off"}`; no new notifications; not an Owner for self-approval; can't be named on a new record (400 "{name} is switched off"). `GET /users[?tenantId=&active=]` (ADMIN: tree or one store). `UserProfileResponse` + `tenantName`, `active`, `deactivatedAt`, `deactivatedByName`, `deactivationReason` | Users (`users/index.tsx`): Switched on / Switched off tabs; Switch off with reason, Switch on; login shows the 403 message; a mid-session 401 signs out and shows the server's reason |
| The store's Owner manages people (BE-34) | `POST /auth/register`, `PATCH /users/{id}/scope`, `/role`, `/active`, `/password`, `GET /users`: an ADMIN as above, or the store's OWNER+ (stored scope) for their own store's people below Owner who aren't Admins. The Owner gives SUPERVISOR or MANAGER only (403 above), any role but ADMIN; `GET /users?tenantId=` another store → 403. New people always start OPERATOR, no scope | People entry on the dashboard for Admins and Owner+; Owners and Admins read-only for a store Owner (`canManagePerson()`); Add a person (`users/add.tsx`) |
| "Low" if either rule (BE-35) | With usage data the minimum **also** applies now: low when it runs out before target days **or** stock ≤ minimum. `lowBecause` stays `RUNS_OUT_SOON` \| `BELOW_MINIMUM`. Supersedes "the minimum does not also apply" in the BE-27 row below | No change; more items show as low |
| Reset a password (BE-36) | `PATCH /users/{id}/password {newPassword}` (8–72): ADMIN inside their tree (never above them) or the store's Owner (BE-34 rule); never yourself (403). Sets `mustChangePassword`. Register sets it too. `AuthResponse` and `UserProfileResponse` + `mustChangePassword`. Any password change or reset refuses older tokens: **401** `{"error":"Your password was changed; sign in again"}`. `register.password` is now 8–72 | Reset password on a person's page; `useAuthGuard` opens Change password first while `mustChangePassword` is true (Sign out is the only other way out) |
| Maintenance gated; no token = 401 (BE-37) | Part fit/replace/condition, work orders, service events, schedules: MANAGER+ scope or TECHNICIAN role, else 403. No `Authorization` header → **401** `{"error":"Sign in first"}` (was a bodyless 403) | The app has no maintenance screens yet; nothing to gate |
| Store settings (BE-38) | `GET /tenants/{id}/settings` (inside the caller's tree) → `StoreSettingsResponse{tenantId, tenantName, customised, daysOfCoverTarget, burnRateWindowDays, burnRateMinObservationDays, burnRateMinEvents, healthThreshold, minimumHealthForOperation, maintenanceIntervalDays, partEndOfLifeWarningDays, maxWornParts, maxRefurbishedParts, maxRemovedParts, autoCreateWorkOrder}` with defaults filled in. `PATCH` same fields, each optional with ranges (target 1–365, window 7–365, min observation 1–365 and ≤ window, min events 1–1000, health 0–100, interval 1–3650, end-of-life 0–365, max parts 0–100): the store's own OWNER+ signed in there, else 403 | Store settings (`settings/store.tsx`): read-only for everyone else and for HQ; sends only changed values |
| Purchase receipt photos (BE-39, BE-40) | `CreateRealisasiRequest.receiptUploadIds` (uploads with purpose `PURCHASE_RECEIPT`, by the caller, unused); a bad one refuses the whole purchase (400). `PERSONAL_REIMBURSABLE` with none → **400** "Add a photo of the receipt: it's what you're paid back against", unless it supersedes one that has them. `RealisasiResponse.receiptUploadIds`: null unless OWNER+, Accounting or whoever logged it | PROC-04: "Paid from" is a choice (Store's account / Paid by me), Receipt photos via `PhotoPicker`, required for Paid by me; result and PROC-08 rows open the receipt |
| Accounting reads money; cashflow (BE-41) | `MoneyAccess.canSee()` = OWNER+ or ACCOUNTING: every amount (purchases, orders, limits, expenses, HQ prices, receipt photos), `GET /procurement/spending`, `GET /procurement/activity`. Accounting still approves, rejects and pays back nothing. `GET /procurement/cashflow?from=&to=&tenantId=` (inclusive dates, default this month, ≤ a year; HQ: one store or the tree) → `CashflowResponse{from, to, totalIn, totalOut, net, events[{date, direction: OUT, kind: PURCHASE\|PURCHASE_PAYBACK\|EXPENSE\|EXPENSE_PAYBACK\|ORDER_TO_HQ, amount, reference, counterparty, method, recordType, recordId, recordStatus, tenantId, tenantName}]}`, newest first. Store-paid purchases are listed waiting or rejected too, with their status (decision #34) | `canReadSpending`, `canReadActivityLog` include Accounting; budget editing stays Owner (`canSetBudget`); Cashflow (`procurement/cashflow.tsx`) by month, store picker for HQ |

## Changes since BE-25 (backend `main` 32ba932, 23 Oct 2026)

Read from source on backend `main` (`module/inventory`, `module/burnrate`, `module/part`, `module/procurement`) and the change queue's "What was done" notes for BE-26, BE-27 and BE-28. Where these contradict a section below, these win.

| Change | Status / shape | Mobile handling |
|---|---|---|
| Store on every row (BE-26) | `tenantId`, `tenantName` on `PartResponse`, stock-summary / low-stock rows, `BurnRateResponse`, `StockAdjustmentResponse`, `PurchaseRequestAuthorizationResponse`; `catalogPartId` on stock and burn-rate rows. `?tenantId=` on `GET /parts`, `/inventory/stock-summary`, `/inventory/low-stock`, `/burn-rate` (that store's subtree, inside the caller's tree; outside → 400 "Store not found") | Store names on HQ's lists; PROC-01 shows only the picked store's items; PROC-04 only the picked store's limits; INV-03 groups stores under each HQ item |
| `GET /parts/{id}/movements?limit=` (BE-26) | Newest first, default 50, max 500, tree-scoped (another root → 400). `StockMovementResponse{id, partId, partName, movementType, quantity (signed), beforeStock, afterStock, notes, referenceType, referenceId, actorId, actorName, createdAt}`. Every movement since V14 names who made it (an approval names the approver) | INV-05 history |
| Dashboard and burn rate (BE-26) | "Used today" counts `MAINTENANCE_USAGE` and `CONSUMABLE_TAKE`. Burn rate uses each item's own store's policy. `GET /inventory/dashboard` still takes no store filter and sums the caller's tree | Tiles unchanged; still hidden for HQ |
| One "low" rule (BE-27) | Stock-summary and low-stock rows + `lowBecause` (`RUNS_OUT_SOON` | `BELOW_MINIMUM` | null), and `daysOfCover`, `targetDays` when the item has usage data. `status` is OUT_OF_STOCK at ≤ 0, else LOW_STOCK by the rule. With usage data the minimum does **not** also apply (it does since BE-35). Dashboard `lowStock` and the `LOW_STOCK` alert (once, to the store's MANAGER+ and ADMINs) use the same rule | The phone no longer computes "low": `lib/stockLevel.ts` reads `status` / `lowBecause`; burn rate is only used for suggested amounts |
| HQ prices (BE-28) | `PATCH /parts/{id}/hq-flags` + `price` (> 0), HQ admins only; selling without a price → 400. `GET /catalog` + `price`, `PartResponse.hqPrice` (a store item shows its HQ item's) — both null unless OWNER+ or an HQ admin. Orders: `PurchaseOrderItemRequest.price` ignored; the server takes HQ's price on create and again on send, then freezes it. No price → 400 "HQ hasn't set a price for {name} yet" | PROC-07 no longer asks for a price; shows HQ's price and a running total to Owner+. INV-09 HQ catalog sets sold / must-buy / price and store links |

## Changes since BE-23 (backend `main` d51096e, 23 Oct 2026)

Read from source on backend `main` (`module/expense`, `module/stockadjustment`, `module/inventory`, `module/part`, `module/burnrate`) and the change queue's "What was done" notes for BE-19 and BE-25. Where these contradict a section below, these win.

| Change | Status / shape | Mobile handling |
|---|---|---|
| `POST /expenses` (BE-19) | `{description @NotBlank ≤255, amount @Positive, expenseDate? (yyyy-MM-dd, default today), category: HQ\|BRANCH_SPECIFIC, paidBy: STORE\|PERSONAL, receiptUploadIds}`. The store's MANAGER+ (403 below); `STORE` needs OWNER+ (403). Always the caller's own store. `PERSONAL` without a receipt → 400 "Add a photo of the receipt…". Receipts are BE-23 uploads with purpose `EXPENSE_RECEIPT` | PROC-10 Add expense (`expenses/create.tsx`), gated `MANAGER+`; "Store" disabled below Owner; `PhotoPicker` required for "Me" |
| `GET /expenses`, `GET /expenses/{id}` (BE-19) | Filters `category`, `paidBy`, `reimbursementStatus`, `status` (ACTIVE\|VOIDED), `from`, `to`, all server-side. Caller's tree (HQ reads every store's). `ExpenseResponse{id, tenantId, tenantName, description, amount, expenseDate, category, paidBy, status, createdById, createdByName, createdAt, receiptUploadIds, voidedByName, voidedAt, voidReason, reimbursementStatus, reimbursedByName, reimbursedAt, reimbursementMethod, reimbursementReference, reimbursementUndoReason}`. `amount` null below OWNER except the claimant's own PERSONAL one | PROC-10 list (`expenses/index.tsx`): HQ / Branch specific tabs; Owed / Paid back / Paid by store / Voided filters |
| `PATCH /expenses/{id}/void {reason}` (BE-19) | The creator or that store's OWNER+ (HQ → 403). ACTIVE only; a paid-back one must be undone first (400). Voided → `reimbursementStatus` NOT_APPLICABLE | Void with reason, gated `CREATOR·OWNER+` |
| `PATCH /expenses/reimbursements/mark-paid`, `PATCH /expenses/{id}/reimbursement/undo {reason}` (BE-19) | BE-18's `MarkReimbursedRequest` and rules exactly: the store's own OWNER+, one or several, all-or-nothing, never money owed to yourself; the claimant gets one `REIMBURSEMENT_PAID` | Mark paid back / undo on PROC-10, gated `STORE OWNER` |
| `GET /procurement/spending` (BE-19) | + `otherExpenses`, `otherExpensesHq`, `otherExpensesBranch` (ACTIVE, by `expenseDate` month). `overBudget` = spent + committed + otherExpenses > budget | `SpendingSummary`: "Other expenses" line, HQ / Branch split beside it |
| Stock shortcuts (BE-25) | `POST /inventory/adjust` and `/inventory/receive`: ADMIN role, else 403; `reason` required (400). The movement note carries "Data repair by {name}: {reason}" until BE-26 adds an actor | Not called by the app (data repair only) |
| `POST /stock-adjustments` (BE-25) | `{partId, quantity (signed: −1 removes one), reason @NotBlank}`. The store's MANAGER+ (403). The store's OWNER+ users get `STOCK_ADJUSTMENT_REQUESTED`, never the requester | INV-04 Adjust count (`inventory/adjust.tsx`), gated `MANAGER+` |
| `PATCH /stock-adjustments/{id}/approve`, `/reject {reason}` (BE-25) | The store's own OWNER+ (`findOwned`: HQ → 400 "Stock adjustment not found"). Approving your own → 403 "Another Owner must approve your own adjustment" while the store has another OWNER+ user; as its only one → approved with `selfApproved: true`. Rejecting your own just withdraws it | INV-04 Adjustments (`inventory/adjustments.tsx`): Waiting / History, gated `OWNER+`, "Self-approved" chip |
| `GET /stock-adjustments[?selfApproved=true]`, `/pending`, `/{id}/history` | Caller's tree. `StockAdjustmentResponse{id, partId, partName, quantity, reason, status: PENDING\|APPROVED\|REJECTED, requestedById, requestedByName, selfApproved, createdAt}` — no stock before/after; the app joins `GET /parts` | Waiting shows `current → after` from the parts list |
| Items (BE-25) | `POST /parts`, `PUT /parts/{id}`: the store's MANAGER+ or ADMIN; `PATCH …/retire`, `/restore`: OWNER+ or ADMIN (403). Categories and types: create/edit/delete/seed `@PreAuthorize ADMIN`; reads open (BE-29 narrows to HQ admins, one list) | INV-06 Items (`inventory/items.tsx`, `item-form.tsx`) gated `MANAGER+·ADMIN` / `OWNER+·ADMIN` |
| `PATCH /parts/{id}/catalog-link {catalogPartId}` (BE-25) | HQ admins as before (link, re-link, unlink). Otherwise the store's own MANAGER+ may only **create** a link on their own unlinked item, to an item HQ sells (400 otherwise); re-link or unlink → 403. For everyone: items counted differently → 400 "These two items are counted differently" | INV-06 edit: "Same as HQ's item" picker + Link, gated `MANAGER+`; linked items read-only |
| Notifications | New type `STOCK_ADJUSTMENT_REQUESTED`, reference type `STOCK_ADJUSTMENT`; `REIMBURSEMENT_PAID` also for expenses (reference type `EXPENSE`) | Labelled "Adjustment to approve" |

**Inventory reads the app uses (as of BE-25; BE-26 and BE-27 added fields — see the section above):**
- `GET /inventory/stock-summary` and `/inventory/low-stock` → `{partId, partName, currentStock, minimumStock, status: NORMAL|LOW_STOCK|OUT_OF_STOCK}`; status is minimum-stock only (OUT ≤ 0, LOW ≤ minimum).
- `GET /inventory/dashboard` → `{totalParts, totalStock, lowStock, outOfStock, stockReceivedToday, stockUsedToday}`; "used today" counts `MAINTENANCE_USAGE` only (BE-26 adds consumable takes).
- `GET /burn-rate`, `/burn-rate/{partId}` → `{partId, partName, currentStock, burnRateSource: COMPUTED|MANUAL_RATE|MANUAL_LEVEL|NONE, burnRate, observationDays, eventCount, daysOfCover, targetDays, suggestedQty, manualReorderPoint, belowLevel}`. `daysOfCover` is null (never 0) without usage data.
- Until BE-27 the app applied the "low" rule on the phone; it now reads `lowBecause` from the server.

**Gaps at BE-25, closed by BE-26:** inventory rows carried no store and there was no per-item stock history.

## Changes since BE-13 (backend `main` e828f9e, 22 Oct 2026)

Read from source (controllers and DTOs on backend `main`) and the change queue's "What was done" notes for BE-14…BE-23. Where these contradict a section below, these win.

| Change | Status / shape | Mobile handling |
|---|---|---|
| `POST /purchase-requests` (BE-14) | MANAGER+ scope, or ADMIN / PROCUREMENT role, else 403. Optional `tenantId` (target store): another store needs ADMIN/PROCUREMENT/OWNER+ (else 403), outside the tree → 400 "Store not found". `requestedBy`: the caller or a user of the target store | PROC-01 create gated `MANAGER+·ADMIN·PROC`; store picker for HQ, locked store for a Store Manager |
| `PurchaseRequestResponse` (BE-14) | + `tenantId`, `tenantName` | Shown on PROC-02 rows and detail |
| `GET /tenants/tree` (BE-14) | Caller's tenant first, then every descendant; never ancestors. Any signed-in user. `TenantResponse{id, name, code, active, parentId, parentName, monthlyPurchaseBudget}` | `api/tenants.ts`; store pickers, "am I at HQ" on PROC-06 |
| `PATCH /purchase-requests/{id}/cancel` (BE-15) | Body `{reason}` required. PENDING → requester (anywhere in tree) or the store's own OWNER+; APPROVED → the store's own OWNER+. `GET /{id}`, `/history`, cancel now look across the caller's tree; approve/reject stay own-store | PROC-02 cancel gated by status, reason field shared with reject |
| `PATCH /tenants/{id}/purchase-budget` (BE-16) | `{amount \| null}`; only OWNER+ signed in at that very store | Budget editor on the PROC-02 spending card |
| `GET /procurement/spending?month=yyyy-MM[&tenantId=]` (BE-16) | OWNER+ only. Rows per store: `spentFromCentre`, `spentOutside`, `spent`, `committed`, `budget`, `overBudget`, `topParts[{partId, partName, amount}]` | `SpendingSummary` on PROC-02 |
| PRA create / cancel (BE-17) | **OWNER+** (was MANAGER+, BE-13) | PROC-03 badge `OWNER+` |
| `POST /realisasi` (BE-17, BE-21) | MANAGER+ scope or PROCUREMENT role, else 403. Optional `tenantId` (HQ buying for a store: PROCUREMENT or OWNER+). New `sellerName`. A `mandatoryFromHq` item without the franchise-centre `supplierId` → 400 "This item must be bought from HQ: …" | PROC-04 create gated `MANAGER+·PROC`; "Bought from: Elsewhere (seller) / At HQ"; mandatory lines marked |
| `PATCH /realisasi/{id}/reject` (BE-17) | OWNER+, from PENDING_APPROVAL or APPROVED. Body `{reason}` `@NotBlank` (it always was — the app used to send none) | Reject with reason, gated `OWNER+` |
| `POST /realisasi/{id}/supersede` (BE-17) | The original's creator or OWNER+; original must be PENDING_APPROVAL or APPROVED | Supersede gated `CREATOR·OWNER+` |
| Reimbursement (BE-18) | `PATCH /realisasi/reimbursements/mark-paid {ids, paidAt, method: CASH\|TRANSFER, reference?}` and `PATCH /realisasi/{id}/reimbursement/undo {reason}` — the store's own OWNER+, never for money owed to yourself. `GET /realisasi?paymentMethod=&reimbursementStatus=` filtered on the server. Response + `reimbursedToName`, `reimbursedAt`, `reimbursementMethod`, `reimbursementReference`. The person owed sees `totalCost` of their own personal purchase | PROC-08 rewritten: Owed / Paid back, select several, mark paid back, undo |
| Uploads (BE-23) | `POST /uploads {purpose, contentType, sizeBytes}` → `{uploadId, putUrl, method, headers, expiresAt}`; PUT the file to `putUrl` with exactly those headers. `GET /uploads/{id}` → 5-minute view link. JPEG/PNG/WebP/PDF ≤ 5 MB. **503 until the R2 bucket is configured** | `api/uploads.ts` (resize to 1600 px, JPEG 0.7, then PUT); `PhotoPicker` |
| Purchase orders (BE-20, BE-21) | Draft: MANAGER+ or PROCUREMENT. Send: OWNER+. Cancel: DRAFT → creator or OWNER+; sent → OWNER+ with `{reason}`. + `createdById`, `createdByName`. Lines must be HQ catalog items (or the store's linked part); supplier set by the server to HQ's franchise centre, `supplierId` ignored | PROC-07 rewritten as "Order from HQ" |
| `GET /catalog` (BE-21) | HQ's sold items: `{id, name, brand, categoryName, partTypeName, consumable, mandatoryFromHq, storePartId, storeCurrentStock}` | PROC-07 item picker |
| Parts, suppliers (BE-21) | `PartResponse` + `catalogPartId`, `soldByHq`, `mandatoryFromHq`; `SupplierResponse` + `franchiseCentre`. `PATCH /parts/{id}/hq-flags`, `/catalog-link` (HQ only) | Mandatory items marked on PROC-04; HQ's supplier labelled on PROC-06 |
| Goods receipts (BE-20) | Receiver taken from the token (`receivedBy` optional, must equal the caller). Buyer = receiver on the Realisasi path needs `goodsPhotoUploadIds` (≥ 1) → `selfReceived: true`, Owner notified. Filter `selfReceived=true` | PROC-05: photo field, no `receivedBy`; list chip and filter |
| History and activity (BE-22) | `actorKind` (`USER` \| `AUTOMATIC` \| `NOT_RECORDED`), `triggeredByName`, `triggerReference` on `StatusHistoryResponse` and activity entries | `HistoryList`; PROC-09 shows "Automatic · after {name} — {what}" |
| Notifications | New types `PURCHASE_REQUEST_CANCELLED`, `REIMBURSEMENT_PAID`, `GOODS_SELF_RECEIVED` | Labelled in the inbox |

**Gaps at BE-23, since closed:** `PartResponse` and `PurchaseRequestAuthorizationResponse` carried no store (BE-26 added it), and HQ's catalog had no price, so the store typed one on an order to HQ (BE-28).

## Changes since BE-12 (backend `main` 19f5b73, 14 Oct 2026)

Read from source in the backend repo (`c:\richards stuff\demo`). Where these contradict a section below, these win.

| Change | Status / shape | Mobile handling |
|---|---|---|
| Permission denials | 403 (was 400). SoD violations stay 400 | Screens show the server message; PRA create maps 403 to a Manager+ message |
| Expired or invalid JWT | 401, **plain-text** body `Invalid JWT token` (from `JwtAuthenticationFilter`) | `api/client.ts` parses non-JSON bodies; any 401 on an authed request signs the user out |
| No token at all | 403 (401 since BE-37) | Only hit when signed out |
| Unknown path / wrong method | 404 / 405 (were 500) | Outbox fails 4xx at once, retries 5xx up to 5 times |
| `POST /auth/register` | ADMIN bearer token required; `scope` in body ignored | Unused in the app |
| `POST /auth/login` | Unknown email 400 `Invalid credentials`; wrong password 401 | Both shown as "Email or password is incorrect." |
| `POST /purchase-requests` | `requestedBy` must be in the caller's own tenant, else 400 `Requesting user not found in your branch` | App always sends the signed-in user |
| `POST /purchase-authorizations`, `PATCH …/{id}/cancel` | MANAGER scope or above, else 403 (BE-13) | PROC-03 button gated `MANAGER+` |
| PRA items | `purchasedValue`, `remainingValue` null below OWNER; `maxValue` always visible (BE-13) | Rendered masked |
| `PurchaseOrderResponse` | `totalAmount` and item `price` null below OWNER (BE-11) | PROC-07 renders by null, no client masking |
| `GET /goods-receipts` | Tree-scoped, newest `receivedDate` first. Filters `from`, `to` (inclusive `yyyy-MM-dd`), `receivedBy`, `path` (`PO`\|`REALISASI`, else 400) (BE-08) | PROC-05 list screen |
| `GET /goods-receipts/{id}` | Out-of-tree id answers like a missing one | `getGoodsReceipt()` |
| `GET /procurement/activity` | Newest-first status changes across PR, PRA, Realisasi, PO. ADMIN or PROCUREMENT role, or OWNER+ scope, else 403. Filters `from`, `to`, `tenantId`, `actorId`, `type`, `limit` (default 100, max 500) (BE-07) | PROC-09 Activity Log screen |
| `PATCH /users/{id}/role` | ADMIN only, tree-contained, never your own role | Unused in the app |
| Notifications | New types `PURCHASE_REQUEST_APPROVED`, `_REJECTED`, `_AUTHORIZED` (to the requester) and `PURCHASE_AUTHORIZATION_CREATED` (to PROCUREMENT users in the PRA's tenant). `GET /notifications` is newest first; `PATCH /{id}/read`, `PATCH /read-all`, `GET /unread-count` | Notifications screen + dashboard unread count (`api/notifications.ts`) |

---

## Global conventions

**Success envelope** — every endpoint, no exceptions:
```json
{ "success": true, "message": "string", "data": { /* per-endpoint shape below */ } }
```

**Error envelope** — a *different* shape, hand-built by `GlobalExceptionHandler`, never wrapped in the success envelope:
| Case | Status | Body |
|---|---|---|
| Bean Validation failure (`@Valid` rejects) | 400 | `{ timestamp, error: "Validation failed", details: { field: message, ... } }` |
| `BadCredentialsException` | 401 | `{ timestamp, error: "Invalid username or password" }` |
| Generic `RuntimeException` (most service-layer manual checks) | 400 | `{ timestamp, error }` — no `details` map, the message is the whole story |
| Anything else | 500 | `{ timestamp, error: "Internal server error", desc }` |
| Missing JWT (Spring Security filter chain) | 401 (BE-37; was a bodyless 403) | `{ error: "Sign in first" }` — never reaches `GlobalExceptionHandler` |
| Expired or malformed JWT (`JwtAuthenticationFilter`) | 401 | plain text `Invalid JWT token` — not JSON |
| Switched-off user, or a token from before the last password change (`JwtAuthenticationFilter`, BE-33/36) | 401 | `{ error: "This account is switched off" }` / `{ error: "Your password was changed; sign in again" }` |

The mobile app's `api/client.ts` already reads `details` and appends it to the thrown `ApiError.message`.

**Auth:** `SecurityConfig` — only `POST /auth/login` and `POST /auth/register` are `permitAll`. Every other
endpoint in this document requires a valid `Authorization: Bearer <jwt>` header.

**Tenant scoping:** `tenantId` is *always* derived server-side from JWT claims (`JwtAuthenticationFilter` →
`TenantContext`) — it is never a request field anywhere in the API. List endpoints (`GET` collections) return
records for the caller's tenant **and all descendant tenants** (`TenantHierarchyService.getEffectiveTenantIds`).
Single-record `GET .../{id}` and history endpoints scope to the caller's **own** tenant only (not descendants) —
a record belonging to a different tenant behaves like a 404 (thrown as a generic `RuntimeException`, so surfaces
as a 400, not an actual 404).

**Role vs. Scope — read this before assuming anything is gated:**
- `Role` enum: `ADMIN, TECHNICIAN, PROCUREMENT, ACCOUNTING, OPERATOR` — exists on the user profile, but **no
  endpoint in the Part or Procurement modules checks it**. No `@PreAuthorize` on any role, anywhere in these
  two modules.
- `Scope` enum (ordinal low→high): `SUPERVISOR < MANAGER < OWNER < PRINCIPAL`. This is the enforcement axis
  that actually exists, and only on a handful of endpoints — see the ⚠️ markers below. Checked via
  `ScopeContext.hasAtLeast(Scope.X)`, a manual service-layer call, not a Spring annotation.
- Everything else genuinely is "any authenticated user in the tenant hierarchy can do this." Several screens'
  own callouts already say this explicitly (e.g. PROC-01's "no role or scope gate") — that's not the screen
  under-drawing the rule, that's the actual rule.

---

## Auth module

### `POST /auth/register` — an ADMIN (their tree) or the store's OWNER+ (own store), BE-12 / BE-34
| Request (`RegisterRequest`) | Type | Required |
|---|---|---|
| `email` | String | `@NotBlank`; already registered → 400 |
| `password` | String | `@NotBlank`, 8–72 characters (BE-36) |
| `fullName` | String | `@NotBlank` |
| `tenantCode` | String | optional — defaults to the caller's own store; an Owner may name only their own |

A `scope` key is ignored: the person starts as OPERATOR with no scope and `mustChangePassword: true`.
Response `data` (`AuthResponse`): `{ token: string, mustChangePassword: boolean }` — the new person's token.

### `POST /auth/login` — public
| Request (`LoginRequest`) | Type | Required |
|---|---|---|
| `email` | String | `@NotBlank` |
| `password` | String | `@NotBlank` |

Response `data` (`AuthResponse`): `{ token: string, mustChangePassword: boolean }`. Unknown email 400, wrong password 401, switched off 403.

### `PATCH /auth/password` — authenticated, your own (BE-32)
Request: `{ currentPassword, newPassword }` (8–72, different). Response `data`: `AuthResponse` with a fresh token.

### `GET /auth/me` — authenticated
Response `data` (`UserProfileResponse`): `{ id, email, fullName, role: Role, scope: Scope | null, tenantCode, tenantName, active, deactivatedAt, deactivatedByName, deactivationReason, mustChangePassword }`

### `/users` — an ADMIN or the store's OWNER+, checked in `UserService` (BE-31…BE-36)
`GET /users[?tenantId=&active=]`; `PATCH /users/{id}/scope {scope}`, `/role {role}`, `/active {active, reason}`, `/password {newPassword}` — each answers `UserProfileResponse`. Rules in the BE-28 changes table above.

---

## Part module

Not owned by Procurement, but every create screen in Module 1 needs it for a real Part picker.

### `POST /parts` — the store's MANAGER+ or ADMIN (BE-25)
| Field | Type | Required |
|---|---|---|
| `name` | String | not annotated — service doesn't null-check either, effectively optional |
| `brand` | String | optional |
| `categoryId` | UUID | **required, service-enforced** ("Category is required" — generic 400, not a `details` validation error) |
| `partTypeId` | UUID | **required, service-enforced** ("Part Type is required", same non-`details` 400). Service also checks `partType.category.id == category.id`, throws on mismatch. |
| `expectedLifespanDays` | Integer | optional, `@Min(1)` if present |
| `minimumStock` | Integer | optional |
| `reorderQuantity` | Integer | optional |
| `manualDailyUsage` | BigDecimal | optional |
| `manualReorderPoint` | Integer | optional |
| `notes` | String | optional |

`tenantId` is never in the body — derived from JWT, same as everywhere else.

### `GET /parts` — authenticated
Returns active parts (`active=true`) for tenant + descendants. `data: PartResponse[]`

### `PUT /parts/{partId}` — authenticated, partial update
All fields optional (`UpdatePartRequest`); only non-null/non-blank fields are applied. If `categoryId` is
supplied, `partTypeId` must be too (or throws) — you can't change category without re-confirming type.
⚠️ The field names differ from create: the brand is `manufacturer` and the lifespan is `expectedLifespan`
(days). Only the caller's own store's item (`findByIdAndTenantId`). Gated since BE-25 — see the top section.

### `PATCH /parts/{partId}/retire` — OWNER+ or ADMIN (BE-25)
Request: `{ reason: string }` — `@NotBlank`. Throws if `currentStock > 0` or the part is currently installed.

### `PATCH /parts/{partId}/restore` — OWNER+ or ADMIN (BE-25)
No body. Throws if the part isn't currently retired.

### `PartResponse`
```
id: UUID
name: string
brand: string | null
category: string | null        // legacy, same value as categoryName
categoryId: UUID | null
categoryName: string | null
partTypeId: UUID | null
partTypeName: string | null
expectedLifespanDays: number | null
notes: string | null
currentStock: number
minimumStock: number | null
reorderQuantity: number | null
manualDailyUsage: number | null
manualReorderPoint: number | null
retired: boolean
retiredAt: string | null        // LocalDateTime
photoUploadId: UUID | null      // BE-44: the item's photo; view with GET /uploads/{id}
```

### Picker-backing endpoints — confirmed to exist, so `categoryId`/`partTypeId` are never raw-UUID-blind

**`PartCategoryController` (`/part-categories`)** — reads open to anyone; create/edit/delete/seed ADMIN only (BE-25):
- `POST /part-categories` — `{ name, description, consumable: boolean }`, no validation annotations
- `GET /part-categories` — `data: PartCategoryResponse[]`
- `PUT /part-categories/{id}` — ⚠️ returns the raw `PartCategoryResponse`, **not** wrapped in the `{success,message,data}` envelope — inconsistent with the rest of the API, don't assume `.data` unwrapping works here
- `DELETE /part-categories/{id}` — 204 No Content
- `POST /part-categories/seed` — seeds tenant defaults, `data: null`

`PartCategoryResponse`: `{ id: UUID, name: string, description: string | null, consumable: boolean | null }`

**`PartTypeController` (`/part-types`)** — reads open to anyone; create/edit/delete/seed ADMIN only (BE-25):
- `POST /part-types` — `{ categoryId: UUID, name: string, description: string }`, no validation annotations
- `GET /part-types` — all types for tenant
- `GET /part-types/category/{categoryId}` — filtered by category, ideal for a dependent Category → Type picker
- `PUT /part-types/{id}` / `DELETE /part-types/{id}`

`PartTypeResponse`: `{ id: UUID, categoryId: UUID, categoryName: string, name: string, description: string | null }`

---

## Procurement module

Base source: `module/procurement`. Same global envelope/auth/tenant rules as above apply throughout.

### 1. Purchase Request — `/purchase-requests`

| Endpoint | Auth beyond JWT |
|---|---|
| `POST /purchase-requests` | none |
| `GET /purchase-requests` | none |
| `GET /purchase-requests/{id}` | none |
| `PATCH /purchase-requests/{id}/approve` | ⚠️ `Scope.OWNER`+ |
| `PATCH /purchase-requests/{id}/reject` | ⚠️ `Scope.OWNER`+ |
| `PATCH /purchase-requests/{id}/cancel` | none — real asymmetry, not a drawing error |
| `GET /purchase-requests/{id}/history` | none |

**`POST` request (`CreatePurchaseRequestRequest`):**
```
requestedBy: UUID        @NotNull  — client-supplied, NOT derived from JWT
items: [                 @NotEmpty @Valid
  { partId: UUID @NotNull, quantity: number @Positive }
]
```
`approve`/`reject` require status `PENDING`. `reject` body: `{ reason: string }` `@NotBlank`. `cancel` allows
`PENDING` or `APPROVED`.

**`PurchaseRequestResponse`:**
```
id: UUID
status: 'PENDING'|'APPROVED'|'REJECTED'|'ORDERED'|'AUTHORIZED'|'CANCELLED'
requestedById: UUID | null
requestedByName: string | null
purchaseOrderId: UUID | null      // set once a PO consumes this PR
items: PurchaseRequestItemResponse[]
createdAt: string
```
`PurchaseRequestItemResponse`: `{ id, partId, partName, quantity }` — none nullable.

**Shared `StatusHistoryResponse`** (PR/PRA/Realisasi/PO history endpoints all return this):
```
previousStatus: string | null   // null on the first row
newStatus: string
changedByName: string | null    // null for system-driven transitions (PO auto-status, PRA refresh)
reason: string | null
createdAt: string
```

### 2. Purchase Request Authorization (PRA) — `/purchase-authorizations`

| Endpoint | Auth beyond JWT |
|---|---|
| `POST /purchase-authorizations` | none |
| `PATCH /purchase-authorizations/{id}/cancel` | none |
| `GET /purchase-authorizations` | none |
| `GET /purchase-authorizations/{id}` | none |
| `GET /purchase-authorizations/{id}/history` | none |

**`POST` request (`CreatePurchaseRequestAuthorizationRequest`):**
```
purchaseRequestIds: UUID[]   @NotEmpty — every id must be an APPROVED PurchaseRequest in-tenant, else 400
items: [                     @NotEmpty @Valid
  { partId: UUID @NotNull, authorizedQty: number @Positive, maxValue: number @NotNull @Positive }
]
```
`approvedBy` is derived from the JWT — **not** a request field (unlike `requestedBy` above). No approve
endpoint exists — creation *is* the authorization, matching every screen's own copy.

**`PurchaseRequestAuthorizationResponse`:**
```
id: UUID
status: 'ACTIVE'|'PARTIALLY_FULFILLED'|'FULFILLED'|'CANCELLED'
approvedById: UUID | null
approvedByName: string | null
approvedByScope: Scope | null   // ← this is what the client needs to evaluate the DL-08 exemption below
items: PurchaseRequestAuthorizationItemResponse[]
purchaseRequestIds: UUID[]
createdAt: string
```
`PurchaseRequestAuthorizationItemResponse`: `{ id, partId, partName, authorizedQty, maxValue, purchasedQty,
purchasedValue, remainingQty, remainingValue }` — `purchasedQty`/`purchasedValue` are live aggregates from
`APPROVED` Realisasi items only; `remainingQty`/`remainingValue` **can go negative** if an escalated Realisasi
is later approved past the ceiling. **No BE-06 cost redaction on this response** — `maxValue`/`purchasedValue`/
`remainingValue` are visible at every scope (only Realisasi's own response redacts cost).

### 3. Realisasi — `/realisasi`

| Endpoint | Auth beyond JWT |
|---|---|
| `POST /realisasi` | conditional — see DL-08 below |
| `PATCH /realisasi/{id}/approve` | ⚠️ `Scope.OWNER`+, escalated-only |
| `PATCH /realisasi/{id}/reject` | none |
| `POST /realisasi/{id}/supersede` | none directly (but re-runs DL-08 against the *original*'s PRA) |
| `GET /realisasi`, `/{id}`, `/{id}/history` | none |

**`POST` request (`CreateRealisasiRequest`):**
```
purchaseRequestAuthorizationId: UUID   @NotNull — PRA must exist in-tenant, not CANCELLED
externalOrderRef: string               @NotBlank — must be globally unique (not tenant-scoped check!)
channel: string                        optional
supplierId: UUID                       optional — resolved against the ROOT tenant's suppliers
paymentRef: string                     optional
paymentMethod: 'COMPANY_ACCOUNT'|'PERSONAL_REIMBURSABLE'   @NotNull
purchasedAt: string                    optional — defaults to now() server-side
subtotal: number                       @NotNull — NOT @Positive, can be 0 or negative
sellerDiscount: number                 optional — defaults 0
platformVoucher: number                optional — defaults 0
shipping: number                       optional — defaults 0
insurance: number                      optional — defaults 0
serviceFee: number                     optional — defaults 0
attachments: string                    optional — NOT required at creation (only required later, at goods receipt)
retroPurchaseFlag: boolean             optional — defaults false
items: [                               @NotEmpty @Valid
  {
    purchaseRequestAuthorizationItemId: UUID  @NotNull — must belong to the PRA above
    partId: UUID                              @NotNull
    purchaseUom: string                       @NotBlank
    conversionFactor: number                  @NotNull @Positive
    purchasedQty: number                      @Positive (not @NotNull)
    actualUnitPrice: number                   @NotNull @Positive
  }
]
```
`createdBy` derived from JWT, not a request field.

Server computes `totalCost = subtotal - sellerDiscount - platformVoucher + shipping + insurance + serviceFee`,
and per-line `allocatedLandedCost = totalCost * (lineSubtotal / headerSubtotal)` (0 if headerSubtotal ≤ 0).

**Auto-approve / escalation** — per item, cumulative approved-purchased qty/value against that PRA line is
checked; if any line's new total exceeds `authorizedQty` or `maxValue` → whole record: `status=PENDING_APPROVAL`,
`varianceStatus=ESCALATED`. Otherwise: `status=APPROVED`, `varianceStatus=WITHIN_CEILING` — **immediately, at
creation, no approval step.** This is the exact "auto-approve" behavior every screen already draws.

`reimbursementStatus` auto-set: `PENDING` if `paymentMethod=PERSONAL_REIMBURSABLE`, else `NOT_APPLICABLE`.

**DL-08 segregation-of-duties**: blocked if the current user is the same person who approved the target PRA —
**unless** that approver's *persisted* `Scope` was `OWNER` or higher. This is the one real scope-based exemption
in the whole API; every other exemption/gap you might assume exists does not.

`approve` (escalated-only, requires `PENDING_APPROVAL`, `Scope.OWNER`+) → `APPROVED`.
`reject` (`{ reason } @NotBlank`, requires `PENDING_APPROVAL` or `APPROVED`) → `FAILED` (rejected items stop
counting toward PRA fulfillment).
`supersede` (`{ reason @NotBlank, correction: CreateRealisasiRequest }`) — ⚠️ **`correction` is `@Valid` but not
`@NotNull`** — omitting it NPEs server-side (500), not a clean 400. Original flips to `SUPERSEDED`; a brand-new
Realisasi is created via the same `create()` path (full validation/escalation logic re-runs), linked by
`supersedesId`. Response is the **new** record, not the original.

**`RealisasiResponse` — BE-06 cost redaction confirmed:**
```
id: UUID
purchaseRequestAuthorizationId: UUID
status: 'PENDING_APPROVAL'|'APPROVED'|'FAILED'|'SUPERSEDED'
varianceStatus: 'WITHIN_CEILING'|'ESCALATED' | null
externalOrderRef: string
channel: string | null
supplierId: UUID | null
supplierName: string | null
paymentRef: string | null
paymentMethod: 'COMPANY_ACCOUNT'|'PERSONAL_REIMBURSABLE' | null
reimbursementStatus: 'NOT_APPLICABLE'|'PENDING'|'REIMBURSED' | null
purchasedAt: string
subtotal: number | null           // ← null below Scope.OWNER
sellerDiscount: number | null     // ← null below Scope.OWNER
platformVoucher: number | null    // ← null below Scope.OWNER
shipping: number | null           // ← null below Scope.OWNER
insurance: number | null          // ← null below Scope.OWNER
serviceFee: number | null         // ← null below Scope.OWNER
totalCost: number | null          // ← null below Scope.OWNER
attachments: string | null        // NOT redacted
retroPurchaseFlag: boolean
createdById: UUID | null
createdByName: string | null
approvedById: UUID | null
approvedByName: string | null
supersedesId: UUID | null
items: RealisasiItemResponse[]
createdAt: string
```
`RealisasiItemResponse`: `{ id, purchaseRequestAuthorizationItemId, partId, partName, purchaseUom,
conversionFactor, purchasedQty }` always visible, plus `actualUnitPrice: number | null` and
`allocatedLandedCost: number | null` — **both null below `Scope.OWNER`**, same gate as the header.

The redaction is a real `null`, not an omitted key and not a zero — render it as "restricted", never as `0`.

### 4. Goods Receipt — `/goods-receipts`

**No `GET /goods-receipts` and no `GET /goods-receipts/{id}` exist at all.** Only two list-by-parent endpoints.
This matches every screen's own "no list endpoint" callout.

| Endpoint | Auth beyond JWT |
|---|---|
| `POST /goods-receipts` | conditional — see DL-11 below |
| `GET /goods-receipts/purchase-order/{poId}` | none |
| `GET /goods-receipts/realisasi/{realisasiId}` | none |

**`POST` request (`CreateGoodsReceiptRequest`):**
```
purchaseOrderId: UUID    optional — exactly one of these two required (service-checked, not @Valid)
realisasiId: UUID        optional
receivedBy: UUID         @NotNull — client-supplied, NOT derived from JWT (⚠️ see Known gaps below)
receivedDate: string     optional
notes: string             optional
items: [                 @NotEmpty @Valid
  {
    partId: UUID          @NotNull
    realisasiItemId: UUID optional on the DTO, but service throws if missing on the Realisasi path; unused on the PO path
    quantity: number       @Positive (not @NotNull)
  }
]
```

**Two distinct server paths, real asymmetry — draw them differently, don't normalize:**
- **PO path**: PO must be `ORDERED` or `PARTIALLY_RECEIVED`. Received qty validated cumulatively against ordered
  qty per part; over-receipt throws. PO auto-transitions to `RECEIVED` or `PARTIALLY_RECEIVED`. **No receiver
  check of any kind, no attachment requirement.**
- **Realisasi path**: Realisasi must be `APPROVED`. **DL-11, unconditional, no exemption at any scope** (unlike
  DL-08's Owner+ exemption): `receivedBy` must differ from the Realisasi's `createdBy`, else throws. Realisasi
  must have non-blank `attachments`, else throws — "Cannot receive — no attachment on file" is a real server
  rule, not just a drawn callout. Received qty validated cumulatively against `purchasedQty × conversionFactor`
  (stock units) per item; over-receipt throws.

Both paths adjust part stock and, for non-consumable parts, generate `PartInstance` rows; the Realisasi path
additionally stamps a per-unit landed cost on generated instances.

**`GoodsReceiptResponse`:**
```
id: UUID
purchaseOrderId: UUID | null    // null on Realisasi-path receipts
poNumber: string | null         // same condition
realisasiId: UUID | null        // null on PO-path receipts
externalOrderRef: string | null // same condition
receivedById: UUID | null
receivedByName: string | null
receivedDate: string | null
notes: string | null
items: GoodsReceiptItemResponse[]   // no cost fields anywhere on this response — nothing to redact
```
`GoodsReceiptItemResponse`: `{ id, partId, partName, realisasiItemId: UUID | null, quantity }`.

### 5. Supplier — `/suppliers`

**No update, no delete, no `GET /{id}` — only create and list.**

| Endpoint | Auth beyond JWT |
|---|---|
| `POST /suppliers` | ⚠️ root-tenant only — real, enforced |
| `GET /suppliers` | none — readable from any tenant in the hierarchy |

**`POST` request:** `{ name: string @NotBlank, contact: string (optional) }`

Confirmed server-side: `SupplierService.create()` computes the caller's root tenant and throws *"Suppliers are
managed centrally — only the top-level tenant can create one"* if the caller's own tenant isn't that root. This
is a **tenant-identity check, not a scope check** — any authenticated user whose tenant happens to be the root
tenant can create one, regardless of their `Scope`. `GET /suppliers` always returns the **root tenant's** list
(`findByTenantIdOrderByNameAsc` against the resolved root id) — every tenant in the hierarchy sees the same
shared list, with nothing in the response indicating that's what it is.

**`SupplierResponse`:** `{ id: UUID, name: string, contact: string | null, createdAt: string }`

### 6. Purchase Order — `/purchase-orders`

| Endpoint | Auth beyond JWT |
|---|---|
| `POST /purchase-orders` | none |
| `PATCH /purchase-orders/{id}/send` | none |
| `PATCH /purchase-orders/{id}/cancel` | none |
| `GET /purchase-orders`, `/{id}`, `/{id}/history` | none |

**`POST` request (`CreatePurchaseOrderRequest`):**
```
supplierId: UUID          optional at creation — required before /send (resolved against root tenant's suppliers)
items: [                  @NotEmpty @Valid
  { partId: UUID @NotNull, quantity: number @Positive, price: number @NotNull @Positive }
]
purchaseRequestIds: UUID[]  optional — if given, every id must be an APPROVED PurchaseRequest in-tenant;
                             linked PRs transition to ORDERED
```
`poNumber` is auto-generated as `"PO-" + System.currentTimeMillis()` — **not guaranteed unique under concurrent
creates**, worth knowing if you ever see a duplicate. `orderDate` defaults to today. `status` starts `DRAFT`.
`totalAmount` is server-computed: `Σ(price × quantity)`.

`send` requires `DRAFT` status + a non-null `supplierId` + at least one item. `cancel` disallowed once
`RECEIVED` or already `CANCELLED`; cancelling reverts any linked `ORDERED` PurchaseRequest back to `APPROVED`
and unlinks it, with a history row on the PR.

**`PurchaseOrderResponse`** — the comments below describe the pre-BE-11 gap. Since 14 Oct 2026 `totalAmount` and
every item `price` are null below OWNER (see Changes since BE-12):
```
id: UUID
poNumber: string
status: 'DRAFT'|'ORDERED'|'PARTIALLY_RECEIVED'|'RECEIVED'|'CANCELLED'
supplierId: UUID | null
supplierName: string | null
orderDate: string
totalAmount: number        // ← always full value, every scope, no ScopeContext check anywhere in PurchaseOrderService.map()
items: PurchaseOrderItemResponse[]
purchaseRequestIds: UUID[]
createdAt: string
```
`PurchaseOrderItemResponse`: `{ id, partId, partName, quantity, price: number }` — `price` likewise always
visible at every scope. This is the real, currently-unpatched gap behind PROC-07's "BE-11 open" card — the
mobile app is correctly drawn to the *intended* redaction, not to what the backend actually returns today.

---

## Known gaps and footguns

1. **`receivedBy` on `POST /goods-receipts` is `@NotNull` and client-supplied — not derived from the JWT.**
   Same shape as `POST /purchase-requests`'s `requestedBy`. **Fixed in the app 14 Oct 2026:** the type requires
   it and PROC-05 sends the signed-in user.
   Related: `receivedDate` and Realisasi `purchasedAt` are `LocalDateTime`, so a bare `yyyy-MM-dd` fails to parse.
   The screens now send `yyyy-MM-ddT00:00:00` (`lib/dates.ts`).
2. **`SupersedeRealisasiRequest.correction` and several `*Item*.quantity`/`authorizedQty`/`purchasedQty` fields
   are effectively required but only `@Positive` (not `@NotNull`)** — a missing/null value NPEs the server as a
   500, not a clean validation `details` response. Client-side, treat these as required even though the
   backend's own validation wouldn't catch a clean `null`.
3. **BE-11 (Purchase Order cost redaction) — fixed server-side 14 Oct 2026.** `price`/`totalAmount` are null
   below OWNER, matching Realisasi's BE-06 pattern. PROC-07 now renders by null instead of masking by scope.
4. **`externalOrderRef` uniqueness on Realisasi is checked globally, not per-tenant** — two different tenants
   can't use the same external order reference. Probably not what a multi-tenant design intends, but that's
   what's enforced today.
5. **`PurchaseOrderItemResponse`/`GoodsReceiptItemResponse` history endpoints reuse the same `StatusHistoryResponse`
   shape as PR/PRA/Realisasi** — `changedByName` is `null` for every system-driven transition (PO auto-status
   on receipt, PRA auto-refresh on fulfillment change), not just user-driven ones. Don't render a blank name as
   an error state.
