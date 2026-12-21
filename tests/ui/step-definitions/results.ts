import { bookingSearch } from '../data/booking';
import { When, Then } from '../fixtures/test';

Then('the results include the target position and retain the destination and currency', async ({ results }) => {
  const { propertyPosition, destination, currency } = bookingSearch;
  await results.expectProperties(propertyPosition, destination.value, currency.code);
});

When('I open availability for the target property', async ({ results }) => {
  await results.openAvailability(bookingSearch.propertyPosition);
});

Then('the selected property opens in a new tab and the results remain in the original tab', async ({ results }) => {
  await results.expectSelectedProperty();
});
