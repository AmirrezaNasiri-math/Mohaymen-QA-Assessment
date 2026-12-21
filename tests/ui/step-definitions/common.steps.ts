import { bookingSearch } from '../data/booking';
import { Given, When } from '../fixtures/test';

Given('I am on the Booking home page', async ({ home }) => {
  await home.open();
});

When('I select the trip currency', async ({ home }) => {
  await home.currency.select(bookingSearch.currency);
});

When('I configure the travel party', async ({ home }) => {
  await home.occupancy.configure(bookingSearch.party);
});
