import { bookingSearch } from '../data/booking';
import { When, Then } from '../fixtures/test';

Then('the header shows the selected currency', async ({ home }) => {
  await home.currency.expectCode(bookingSearch.currency.code);
});

When('I select the destination city from the suggestions', async ({ home }) => {
  await home.chooseDestination(bookingSearch.destination);
});

When('I select a flexible stay in the current month', async ({ home }) => {
  await home.dates.selectFlexibleStay(bookingSearch.flexibleDuration);
});

Then('the guest selector retains the adults and pets settings', async ({ home }) => {
  await home.occupancy.expectParty(bookingSearch.party);
});

When('I search for stays', async ({ home }) => {
  await home.search(bookingSearch.party, bookingSearch.destination.value);
});
