# Bug reports: Merchant KYB Service

See also: [README](../README.md) to run the suites, [test strategy](test-strategy.md) for scope and
priorities.

13 defects, all reproducible from a freshly started container.

Every one has a test. `TAGS='@known_bug' npm run test:tag` runs them, and a red result is the
correct one: each test checks what the service is supposed to do, so it turns green only once the
defect is fixed.

Severity is read as impact on the merchant: **Critical** stops the flow completely, **High** breaks
a documented rule or exposes data while the flow still runs, **Medium** is wrong behaviour the user
can work around, **Low** is a wrong response with no practical effect. Nothing here is Critical: a
merchant can still get from registration to a decision.

| ID | Title | Severity | Spec | Test |
| --- | --- | --- | --- | --- |
| [BUG-01](#bug-01-any-merchant-can-read-another-merchants-record) | Any merchant can read another merchant's record | High | 1 | `@api_reg_21` |
| [BUG-02](#bug-02-reviewer-list-returns-unmasked-nik) | Reviewer list returns unmasked NIK | High | 5 | `@api_reg_22`, `@web_reg_08` |
| [BUG-03](#bug-03-submit-accepts-two-document-types-instead-of-three) | Submit accepts two document types instead of three | High | 3, 4 | `@api_reg_19` |
| [BUG-04](#bug-04-approve-and-reject-allowed-from-submitted-skipping-in_review) | Approve and reject allowed from SUBMITTED, skipping IN_REVIEW | High | 4 | `@api_reg_14` |
| [BUG-05](#bug-05-approved-is-not-final-an-approved-merchant-can-be-resubmitted) | APPROVED is not final: an approved merchant can be resubmitted | High | 4 | `@api_reg_15` |
| [BUG-06](#bug-06-duplicate-nib-returns-200-with-a-legacy-error-body) | Duplicate NIB returns 200 with a legacy `{error}` body | High | 2, 6 | `@api_reg_12`, `@web_reg_04` |
| [BUG-07](#bug-07-08-and-628-are-treated-as-different-numbers) | `08...` and `+628...` are treated as different numbers | High | 2 | `@api_reg_13` |
| [BUG-08](#bug-08-merchant-page-rejects-the-628-phone-format-the-api-accepts) | Merchant page rejects the `+628...` phone format the API accepts | Medium | 7 | `@web_reg_07` |
| [BUG-09](#bug-09-a-whitespace-only-rejection-reason-is-accepted) | A whitespace-only rejection reason is accepted | Low | 4 | `@api_reg_20` |
| [BUG-10](#bug-10-upload-size-limit-is-about-4-mb-not-2-mb) | Upload size limit is about 4 MB, not 2 MB | Medium | 3, 6 | `@api_reg_17` |
| [BUG-11](#bug-11-nik-accepts-15-digits-and-then-masks-it-malformed) | `nik` accepts 15 digits and then masks it malformed | Medium | 2, 5 | `@api_reg_18`, `@web_reg_03` |
| [BUG-12](#bug-12-npwp-accepts-any-length-from-15-digits-upward) | `npwp` accepts any length from 15 digits upward | Medium | 2 | `@api_reg_18`, `@web_reg_03` |
| [BUG-13](#bug-13-role-is-checked-after-status-leaking-status-to-the-wrong-role) | Role is checked after status, leaking status to the wrong role | Low | 1, 6 | `@api_auth_04`, `@api_reg_16` |

---

## BUG-01 Any merchant can read another merchant's record

**Severity** High (data exposure across tenants)

**Spec** Section 1: "A merchant can only create, see, change and submit their own merchants."

**Steps**

1. Log in as `merchant1`, register a merchant, note its id.
2. Log in as `merchant2`.
3. `GET /merchants/{id}` with merchant2's token.

**Expected** `403` with code `FORBIDDEN`.

**Actual** `200` with the full record of merchant1's merchant, including business name, NIB, NPWP, phone and address.

**Evidence**

```
GET /merchants/1  (as merchant2)
-> 200 {"id":1,"owner":"merchant1","businessName":"Warung Makan Sederhana",
        "nib":"4637281858601","npwp":"9204389130638010","nik":"3201********0001",
        "phone":"080211338374","address":"Jl. Sudirman No. 1, Jakarta Pusat", ...}
```

**Notes** The other owner-scoped routes are fine: submit and upload both return `403` for a
non-owner, and `GET /merchants` lists only the caller's own. Only the single-record read misses the
check, so this is one missing guard, not a broken model. Ids are sequential, so the whole dataset can
be walked.

---

## BUG-02 Reviewer list returns unmasked NIK

**Severity** High (PII exposure)

**Spec** Section 5: "The owner's NIK is always masked in every API response (including reviewer endpoints) and in the UI: first 4 and last 4 digits visible."

**Steps**

1. Log in as `reviewer1`.
2. `GET /admin/merchants`.
3. Open `/admin.html` as `reviewer1` and read the NIK column.

**Expected** Every `nik` masked, for example `3201********0001`.

**Actual** Every `nik` returned in full, and the reviewer page renders those raw values.

**Evidence**

```
GET /admin/merchants  (as reviewer1)
-> 200 [{"id":1,"nik":"3201588265250001"},{"id":2,"nik":"3201961291900001"}, ...]

GET /merchants/1      (as reviewer1)   <- control, correct
-> 200 {"nik":"3201********0001"}
```

**Notes** Masking is applied on the single-record read, including for a reviewer, so only the
collection endpoint is affected. The UI bug is a direct consequence: the page renders whatever the
API returns.

---

## BUG-03 Submit accepts two document types instead of three

**Severity** High

**Spec** Section 3: "All three are required before submitting." Section 4: submit is allowed "(all 3 documents present)".

**Steps**

1. Register a merchant.
2. Upload only `KTP` and `STORE_PHOTO`.
3. `POST /merchants/{id}/submit`.

**Expected** `409` with code `MISSING_DOCUMENTS`.

**Actual** `200`, status becomes `SUBMITTED`.

**Evidence**

```
KTP only             (1 type ) -> submit 409  MISSING_DOCUMENTS
KTP + STORE_PHOTO    (2 types) -> submit 200  status=SUBMITTED
KTP + NPWP           (2 types) -> submit 200  status=SUBMITTED
all three            (3 types) -> submit 200  status=SUBMITTED
```

**Notes** The guard rejects one document but accepts two, so it appears to check for "more than one"
rather than "all three". A merchant can reach approval without ever supplying a tax card.

---

## BUG-04 Approve and reject allowed from SUBMITTED, skipping IN_REVIEW

**Severity** High

**Spec** Section 4: Approve and Reject are allowed from `IN_REVIEW` only; `Start review` is the transition from `SUBMITTED`.

**Steps**

1. Drive a merchant to `SUBMITTED`.
2. As `reviewer1`, `POST /admin/merchants/{id}/decision` with `{"decision":"APPROVED"}` without calling `/review` first.

**Expected** `409` with code `INVALID_STATUS`.

**Actual** `200`, status becomes `APPROVED`. The same applies to `REJECTED`.

**Evidence**

```
from DRAFT      -> 409 INVALID_STATUS  (status DRAFT, unchanged)
from SUBMITTED  -> 200                 (status SUBMITTED -> APPROVED)
from IN_REVIEW  -> 200                 (status IN_REVIEW -> APPROVED)
from REJECTED   -> 409 INVALID_STATUS  (unchanged)
from APPROVED   -> 409 INVALID_STATUS  (unchanged)
```

**Notes** The guard admits both `SUBMITTED` and `IN_REVIEW`. The `IN_REVIEW` state, and the audit
trail of who picked the case up, can be bypassed entirely.

---

## BUG-05 APPROVED is not final: an approved merchant can be resubmitted

**Severity** High

**Spec** Section 4: `APPROVED (final: no more submits, uploads or decisions)`.

**Steps**

1. Drive a merchant through the full flow to `APPROVED`.
2. As the owner, `POST /merchants/{id}/submit`.

**Expected** `409` with code `INVALID_STATUS`.

**Actual** `200`, status returns to `SUBMITTED`.

**Evidence**

```
approve via IN_REVIEW        -> 200 {"status":"APPROVED"}
submit again after APPROVED  -> 200 {"status":"SUBMITTED"}
reject that merchant         -> 200 {"status":"REJECTED","rejectReason":"changed my mind"}
```

**Notes** Uploads and a direct decision on an `APPROVED` merchant are both refused, so finality is
half enforced. Submit is the way back in: once the merchant is `SUBMITTED` again every later
transition reopens, and an approved business can end up rejected.

---

## BUG-06 Duplicate NIB returns 200 with a legacy `{error}` body

**Severity** High

**Spec** Section 2: `nib` is unique. Section 6: a conflict is `409` with `{code, message}`, and
"A successful response never contains an error field."

**Steps**

1. Register a merchant with a given `nib`.
2. Register another merchant with the same `nib`.

**Expected** `409` with `{"code":"DUPLICATE_NIB","message":...}`.

**Actual** `200` with `{"error":"NIB already registered"}`.

**Evidence**

```
first create                -> 201 {"id":3,"nib":"6960367939671"}
second create, same nib     -> 200 {"error":"NIB already registered"}
```

**Notes** Three rules broken at once: status code, error envelope, and "a successful response has
no error field". A client that only checks the status treats the rejected registration as a success.
`DUPLICATE_PHONE` on the same endpoint is correct, so this looks like one route left on the old error
format.

---

## BUG-07 `08...` and `+628...` are treated as different numbers

**Severity** High

**Spec** Section 2: "phone ... Unique: `08123…` and `+628123…` are the same number."

**Steps**

1. Register a merchant with phone `081515536940`.
2. Register another merchant with phone `+6281515536940`.

**Expected** `409` with code `DUPLICATE_PHONE`.

**Actual** `201`, both merchants exist with the same real phone number.

**Evidence**

```
create with 081515536940          -> 201 {"id":4,"phone":"081515536940"}
create with 081515536940 again    -> 409 DUPLICATE_PHONE      <- control, correct
create with +6281515536940        -> 201 {"id":5,"phone":"+6281515536940"}
```

**Notes** The uniqueness check compares the string as entered instead of a normalised number. Both
formats are accepted at registration, so the duplicate is easy to create unintentionally.

---

## BUG-08 Merchant page rejects the `+628...` phone format the API accepts

**Severity** Medium

**Spec** Section 7 states the rule for the page itself: the merchant page lets the user
"register (inline field errors; both phone formats accepted)". Section 2 defines the two formats:
"08 or +628 followed by 7-11 digits".

**Steps**

1. Log in on `/` as `merchant1`.
2. Fill the registration form with valid values and a phone in international format,
   for example `+6280522612497`.
3. Click **Register**.

**Expected** The merchant is registered and appears in **My merchants** with status `DRAFT`, as the
same value does over the API.

**Actual** An inline error on `phone`, "Please enter a valid phone number starting with 08". The
request is never sent, so the merchant is never created.

**Evidence**

```
API, international format:
  POST /merchants  phone="+6280522612497"  -> 201, body phone="+6280522612497"

Merchant page, the same number written both documented ways:
  08052261249  -> row added, status DRAFT
  +6280522612497 -> no row added, nothing reaches the server
                    phone="Please enter a valid phone number starting with 08"

The merchant page therefore rejects, before sending, a value the API stores.
```

**Notes** The API accepts `+628...`, so the rejection happens on the page before the request goes
out. Half of the documented phone formats is unusable on the merchant page.

---

## BUG-09 A whitespace-only rejection reason is accepted

**Severity** Low

**Spec** Section 4: "Rejecting needs a reason that isn't empty or blank (max 500 characters)."

**Steps**

1. Drive a merchant to `IN_REVIEW`.
2. `POST /admin/merchants/{id}/decision` with `{"decision":"REJECTED","reason":"   "}`.

**Expected** `400` with code `VALIDATION_ERROR`.

**Actual** `200`, the merchant is rejected with a blank reason shown to them.

**Evidence**

```
reason='   '  -> 200  status=REJECTED
reason=''     -> 400  {"code":"VALIDATION_ERROR","fields":{"reason":"Required when rejecting"}}
```

**Notes** The empty string is handled, so the check tests for presence but not for blankness. The
merchant is told their application failed and is given no reason.

---

## BUG-10 Upload size limit is about 4 MB, not 2 MB

**Severity** Medium

**Spec** Section 3: "max 2 MB each". Section 6: `413 FILE_TOO_LARGE`.

**Steps** Upload valid PNGs of increasing size as a document.

**Expected** Anything above 2 MB rejected with `413`.

**Actual** Files up to about 4 MB are accepted; the limit engages between 4 MB and 5 MB.

**Evidence**

```
2 MB (2097222 bytes) -> 201
3 MB (3145798 bytes) -> 201
4 MB (4194374 bytes) -> 201
5 MB (5242950 bytes) -> 413 FILE_TOO_LARGE
6 MB (6291526 bytes) -> 413 FILE_TOO_LARGE
```

**Notes** The limit exists and returns the right code, it is simply set too high, which suggests a
units or constant error rather than a missing check.

---

## BUG-11 `nik` accepts 15 digits and then masks it malformed

**Severity** Medium

**Spec** Section 2: `nik` is exactly 16 digits. Section 5: masked as first 4 and last 4 visible.

**Steps** Register a merchant with a 15-digit `nik`.

**Expected** `400` with a field error on `nik`.

**Actual** `201`. The stored value is then masked as 4 + 7 + 4, which does not match the documented
format.

**Evidence**

```
nik with 10 digits -> 400 VALIDATION_ERROR
nik with 14 digits -> 400 VALIDATION_ERROR
nik with 15 digits -> 201  0534*******2961     <- 7 stars, not 8
nik with 16 digits -> 201  1865********0656
nik with 17 digits -> 400 VALIDATION_ERROR
```

**Notes** The accepted range is 15 to 16 digits, which is the `npwp` rule applied to `nik`. Any client
that parses the mask by fixed offsets will read the wrong digits.

---

## BUG-12 `npwp` accepts any length from 15 digits upward

**Severity** Medium

**Spec** Section 2: `npwp` is 15 or 16 digits.

**Steps** Register merchants with `npwp` of 14, 15, 16, 17, 20 and 30 digits.

**Expected** Only 15 and 16 accepted.

**Actual** 14 is rejected; everything from 15 digits up is accepted, with no upper bound.

**Evidence**

```
npwp with 14 digits -> 400 VALIDATION_ERROR
npwp with 15 digits -> 201
npwp with 16 digits -> 201
npwp with 17 digits -> 201  39239195560103394
npwp with 20 digits -> 201  44407683930660940834
npwp with 30 digits -> 201  475962121626057079943687885820
```

**Notes** Only the minimum length is enforced.

---

## BUG-13 Role is checked after status, leaking status to the wrong role

**Severity** Low

**Spec** Section 1: a reviewer "is the only role that can start a review, approve or reject". Section 6: `403 FORBIDDEN` for the wrong role.

**Steps** As `merchant1`, `POST /admin/merchants/{id}/decision` on a merchant in `DRAFT`.

**Expected** `403` with code `FORBIDDEN`.

**Actual** `409` with `{"code":"INVALID_STATUS","message":"Cannot decide when status is DRAFT"}`.

**Evidence**

```
merchant calls admin decision on DRAFT -> 409 {"code":"INVALID_STATUS","message":"Cannot decide when status is DRAFT"}
```

**Notes** The call is still refused, so this is not privilege escalation, but the wrong status code is
returned and the response discloses the record's state to a caller who has no right to the endpoint.
`POST /admin/merchants/{id}/review` returns `403` correctly, so the two admin routes disagree.
