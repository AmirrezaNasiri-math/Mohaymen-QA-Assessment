# Difference between manual and automated Booking searches

The current E2E scenario selects London city by its full autocomplete label
and checks the original city selection before removing `dest_id` and
`dest_type` from the search request by default. Run it with
`npm test -- --grep @e2e`. No sign-in or reservation is required.

## Historical behavior before the city selection fix (19 December 2026)

1. Choose TRY and type London. Select suggestion zero. In the observed runs
   this was Central London, Greater London, United Kingdom.
2. Select I'm flexible, A month, the current month and Select dates.
3. Choose 8 adults and enable pets. Submit in list view.

Expected: search results retain the chosen party and dates, with an
availability link on the third result.

Observed: the navigation request to /searchresults.en-gb.html contained
ac_position=0, group_adults=8, travelling_with_pets=1 and a flexible
date value for December 2026. HTTP 301 led to
/district/gb/london/london-centre.en-gb.html. The form there displayed
two adults and empty dates. Reapplying the party and month once also led
to the district page. An exploratory exact-date search for London city
redirected to a generic city page as well. The cause is unconfirmed.

The manual run reached the results list. Clicking See availability opened a
new tab while the results stayed open. In five earlier automated traces, the
search request and the HTTP 301 redirect shared the same page ID. The test
stopped before the availability click. This discrepancy is still under
investigation and does not establish a Booking defect.

The test now submits the search once. It checks for property cards in the
original tab, waits for a popup from the third card, then compares the new
tab's heading with the selected hotel and checks the original results again.
The E2E scenario fails if the filtered list is unavailable. The district
scenario exercises the third featured hotel's Check availability link
separately. Featured inventory cannot prove that the original filters held.
Keep screenshots and trace archives local. The trace viewer can inspect
the navigation chain and the page snapshots.

## Recheck on 20 December 2026

The headed Chrome trace showed HTTP 301 for /searchresults.en-gb.html
followed by a request for /district/gb/london/london-centre.en-gb.html.
The Search click timed out waiting for navigation to finish. In headless
Chrome the same search redirected to /city/gb/london.en-gb.html and the
third property card did not appear. Neither run reached the property popup.
The test leaves the submitted URL intact.

## London city selection recheck

The old trace placed Central London first and London city second. The new
selector matches the full city label without depending on rank. In Chrome,
the en-GB request submitted London, Greater London, United Kingdom with
dest_type=city, dest_id=-2601889 and ac_position=1. Both en-GB and en-US
runs passed the submitted-city checks, then returned HTTP 301 to the London
city page (/city/gb/london.en-gb.html and /city/gb/london.html respectively).
Neither showed the third result. The cause of the redirect remains open.
The separate district test deliberately starts on the Central London page.

## Default text-search workaround

With text search enabled, the en-GB search
returned HTTP 200 and showed 201 London properties with pets enabled in one
run. The visible See availability text was inside a link whose accessible
name described the hotel. Matching the visible text within the third card
allowed the test to verify the new hotel tab and the original results tab.
This workaround changes the request. To exercise Booking's unmodified
city selection and investigate the 301 redirect, run
`BOOKING_TEXT_SEARCH=false npm test -- --grep @e2e`.
