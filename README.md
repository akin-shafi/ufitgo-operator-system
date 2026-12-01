# Operator portal

Use `npm run dev` locally and `npm run build` to validate the production bundle.

## Onboarding controls

Signed-in applicants see their email and a Sign out action instead of login
links. Signing out returns to login; save draft changes before leaving.
All onboarding dropdowns use the reusable `SearchableSelect` component with
label filtering, keyboard navigation, selection indicators and disabled states.
Typing filters options but never saves an arbitrary value. Hajj/Umrah remain
multi-select checkboxes, and unknown-country regions remain free-text fields.
Shared input and dropdown labels render trailing required-field asterisks in red.
Year Established uses a digits-only text input with a mobile numeric keyboard.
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
