# Operator portal

Use `npm run dev` locally and `npm run build` to validate the production bundle.

## Wallet balances and withdrawal readiness

Payments Overview reads `/operator/wallet/withdrawals/balance` and separates
credited, pending backing verification, reserved and available-to-withdraw
amounts using exact kobo strings. Pending verification describes credits
already posted, not booking jobs still queued in the User API. Reservations
include completed payouts; they are not all releasable active holds.
Adjustments and eligible-but-unavailable funds are shown separately.
Unknown/invalid balances display an explicit error or unavailable state, not
zero. The legacy payout form is removed: bank-backed reconciliation and the
new payout flow are not yet ready. Withdrawals remain disabled even when
internal credits exist. No bank balance is inferred from ledger credits.

Deploy the existing Operator API withdrawal-balance endpoint first. This UI
requires no new migration or feature switch. Its bank-backed status must not
be inferred from treasury cash snapshots. Run
`node --test test/financial-balances.test.mjs` for focused regressions.

## Browser session timeout

The portal requests a server-backed browser session when logging in or creating
an onboarding account. Deploy the operator API and its
`AddOperatorBrowserSessions1796400000000` migration before this portal version.
Existing portal logins without session metadata require signing in again.

Sessions expire after 15 minutes of inactivity, with a warning during the final
minute. Once warned, only Extend Session renews the session; mouse movement and
other incidental events do not dismiss it. Activity is reported at most once per
30 seconds; the server's deadline is authoritative, so the warning can start up
to 30 seconds earlier than the last local interaction would suggest.
Timers use persisted wall-clock deadlines, checked on focus, visibility changes
and across tabs. Refreshing or reopening does not reset them. Background API
requests do not extend a session. Logout clears local credentials immediately
and attempts server revocation; if the network is unavailable, the server
session expires at its existing deadline. All sessions have a seven-day absolute
maximum. Unsaved form edits are not auto-saved on expiry.
Onboarding field edits are instead saved as described below; an expired session
cannot write to the server.

Run `npm run test:onboarding` for timeout, cross-tab and onboarding regressions.

## Onboarding controls

Continue validates the visible required company/contact fields for the selected
partner type, country and direct/affiliate licence relationship. Licence expiry
must be a complete calendar date; past dates warn without implying approval.
Optional fields remain optional, but supplied year/phone values must be valid.
Errors are listed in a focused, accessible summary. Save draft remains available
for incomplete applications and does not advance to the next step.

After email verification, changes autosave to the account after 750 ms of
inactivity, using serialized versioned writes. An account-scoped browser recovery
copy protects edits made immediately before refresh or navigation, without
storing passwords, verification codes, identity numbers, bank details or files.
It is cleared after the matching server save. Reopening loads saved fields and
resumes at the first incomplete step. Different browser/server versions require
an explicit choice before saving, rather than silently overwriting either copy.
Storage/network failures show a warning and a Save draft retry. Cross-device
restoration requires a successful server save; browser-only recovery is limited
to the same browser and account. This change requires no new API or migration.

Document uploads use the reusable `FilePicker`: a styled, keyboard-accessible
file control with a selected filename, change-file action and format guidance.
Selection and document type are locked during requests. Successful uploads
reset the picker; failures retain the file for retry.
Files must be non-empty PDF, JPG/JPEG or PNG, no larger than 2 MiB each,
with matching filename and MIME type. The API independently checks file content,
normalizes documents and, when `ONBOARDING_ANTIVIRUS_SCAN_ENABLED` is enabled,
requires private ClamAV scans before storage. The API environment guide temporarily
sets it to false; this skips antivirus only, not type/content validation.
Enabled scanner failures return a temporary error rather than accepting files.
The Operator API now stores encrypted evidence in private Cloudflare R2,
not database blobs. Configure its `PRIVATE_OBJECT_STORAGE_*` variables and
migrate existing evidence using the Operator API README before resuming uploads
or downloads. The portal continues using authenticated API routes, not asset URLs.
Tour operators must upload their CAC/business-registration certificate before
saving bank details. Licence and other supporting uploads remain optional.

Nigerian tour operators enter a licence number and expiry date, or their licensed
partner's number and expiry date. Direct and partner dates save independently
and restore with drafts. Licence/approval uploads and partnership evidence are
optional; applicants do not need to obtain a principal's certificate. Expired
dates show a warning but do not prevent draft saving. Manual licence and
affiliation verification remains necessary before approval; this update does
not implement submission or review decisions. Deploy the operator API first.

The documents step uses plain-language upload instructions and separate
document-type checklists for direct licence holders and affiliated businesses.
It calls the settlement candidate a business bank account and explicitly states
that saved items remain draft data: submission is not yet available and bank
accounts are not approved for payouts merely by saving them.

Office address search sends the selected state/region separately from the typed
address. Suggestions may identify only a street: applicants should confirm the
house number before saving. Missing matches never prevent manual address entry.
Deploy the region-aware User API, then the operator API, then the portal.

Director First Name and Director Last Name are saved separately. Older full
names are retained and shown for confirmation rather than automatically split.
Deploy the operator API accepting these draft fields before the portal.
On wider screens, the contact step pairs director title with phone, then first
name with last name. Fields stack on mobile with consistent control heights and
grid spacing.
Phone and WhatsApp inputs reject extra digits with an inline message: Nigerian
local numbers allow up to 11 digits, Saudi local numbers 10, international
234/966 numbers 13/12 including country code, and other numbers 15. A leading
`+` allows international numbers regardless of the business country. Formatting
is removed on input; older saved values are shown without truncation. Empty or
short draft numbers remain saveable. The operator API enforces the same limits.

The contact step includes an optional Contact Person Name, separate Contact
Person Phone, the existing Contact Person WhatsApp, and a Same as director
toggle. Draft JSON preserves optional `contactPersonPhone` as a string and
`contactSameAsDirector` as a boolean; both fields are stored in JSONB and need
no migration. Legacy drafts missing these fields remain valid. The portal
preserves custom contact names and infers same-as only when the saved contact
and director names match and any saved contact phone/WhatsApp agrees with the
director phone. Deploy the operator API accepting these fields before this
portal update. This alignment changes neither browser-session policy nor
submission/review availability; onboarding remains a draft-only flow.
The read-only login email is omitted from the contact step and remains visible
in the signed-in header.

The contact step does not ask for a free-text service description. Descriptions
already saved in older drafts are preserved when continuing onboarding.

Nigerian tour operators choose Direct licence holder or Affiliated agent /
business in a dedicated licence section. Direct holders enter their own licence;
affiliates enter the principal's legal name and licence separately from their
own CAC registration. Switching paths preserves draft edits without treating a
principal's licence as the applicant's. Old drafts are not assumed to be direct
holders. The evidence step explains which licence and authorisation documents
to upload, including covered services and validity dates. Authorisation uses the
existing Other document category; documents remain pending review. These draft
fields do not grant approval or publishing rights. Deploy the updated operator
API before the portal; no new migration is needed for these JSON draft fields.

Signed-in applicants see their email and a Sign out action instead of login
links. Signing out returns to login; save draft changes before leaving.
All onboarding dropdowns use the reusable `SearchableSelect` component with
label filtering, keyboard navigation, selection indicators and disabled states.
Typing filters options but never saves an arbitrary value. Hajj/Umrah remain
multi-select checkboxes, and unknown-country regions remain free-text fields.
Saved selections stay visible when a dropdown receives focus; typing starts
filtering without changing the saved value until an option is selected.
Shared input and dropdown labels render trailing required-field asterisks in red.
Year Established uses a digits-only text input with a mobile numeric keyboard.
Nigerian business applicants select a Business Type and enter only the numeric
part of their CAC registration number (no RC/BN prefix). Leading zeros are kept.
Business Type is saved in the resumable draft, with no default inferred for old
drafts. Unchanged legacy prefixed numbers remain saveable; editing the number
uses the new digits-only format. Saudi and other-country registration inputs
retain their previous behavior. Deploy the updated operator API before the
portal; this draft-field addition requires no database migration.
Run `npm run test:onboarding` for DOM-based control and signed-in header tests.

## Package selling-season classification

The real create/edit package form separates package type, service level and
selling season. Ramadan is an explicit Umrah season, never inferred from a name.
New Hajj/Ramadan packages require an integer selling year from 2000 through 2200..
Departure dates can remain unknown while the selling season is confirmed.

Legacy seasonal packages without a year display a warning and allow unrelated
edits. Unchanged classification fields are omitted from update payloads; changing
type/season/year requires valid classification. Switching back to ordinary Umrah
explicitly sends `season: null` and `seasonYear: null`.

The installed AI client is the description/itinerary suggestion action
(`packagesService.suggest`), not a document extractor/importer. Suggestions never
set type, season or year; the form prompts human review and requires a missing
selling year before submitting AI-assisted seasonal content. There is no package
document-import surface in this portal to wire!

Run focused classification/adapter tests:

```sh
node --test src/utils/packageMapper.test.js
```

## Package templates and details

Admins maintain the Standard and Premium description/itinerary templates and
optional payment defaults from the admin package form. Neutral starter wording
can be edited by admins. Applying a template requires review and confirmation
before replacing existing text or configured payment defaults; it neither
uses AI nor publishes the package. Operators should enter only confirmed
inclusions and journey details. Child-specific checkout pricing is not currently
supported; the displayed package price applies per person.

Before activation, complete the customer-facing details and select a published
operator cancellation/refund policy. Existing active packages remain active, but
the checklist applies if they are deactivated and reactivated. Unconfirmed
details must be clearly labelled as such. Price, dates, duration and capacity
can be left unset in a draft; price, duration and capacity are required for
activation unless the admin marks the price as on request.

The package form offers a review of the entered journey, disclosures, hotel
details and payment settings. Operators can save a draft or save and submit it
for admin review. Submitted packages are locked until approved or returned with
a reason; approval publishes the reviewed package. Changes to approved packages
require deactivation and a new submission. Previously active or inactive legacy
packages retain their previous publication behavior... Operators can see review
status and requested changes in the package list.

The payment form offers 50/50, 60/40, 70/30 and 30/70 splits.
Selecting one fills both package installments and updates them when the price
changes; the registration fee is not included. Existing custom splits remain
unchanged until their payment configuration is changed. When a split is
explicitly selected, its percentage also applies to tier prices; legacy plans
without a recorded percentage retain their previous fixed tier deposit.
Registration fees can be set per booking or per traveller, including infants,
and must be paid in full. Existing packages retain the per-traveller basis.

Optional structured hotel details can include city, confirmation status, nights,
room sharing and substitution terms. Supply a hotel name when confirmed; keep
uncertain hotels unconfirmed. Existing accommodation text is retained.
An expected hotel standard and a two-date expected departure range can be
entered when details are still uncertain. These are labelled as expected to
travellers and do not replace the confirmed departure date.

For the cancellation timeline template, replace all bracketed placeholders but
keep the refund-summary markers. Review the marked summary against the entire
policy before approval. The mobile app shows it only when the approved text
contains a valid completed summary, otherwise it links to the full policy.
