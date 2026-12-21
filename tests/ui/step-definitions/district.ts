import { featuredHotels } from '../data/booking';
import { Given, When, Then } from '../fixtures/test';

Given('I am viewing featured hotels in the selected district', async ({ district }) => {
  await district.open(featuredHotels.path, featuredHotels.district);
});

When('I check availability for the target featured hotel', async ({ district }) => {
  await district.checkAvailability(featuredHotels.position);
});

Then('the availability request identifies that hotel', async ({ district }) => {
  district.expectMatchingHotel();
});
