export const bookingSearch = {
  currency: { name: 'Turkish Lira', code: 'TRY' },
  destination: {
    city: 'London',
    option: /^London,? Greater London, United Kingdom$/i,
    value: /^London(?:, Greater London, United Kingdom)?$/i,
  },
  flexibleDuration: 'A month',
  party: { adults: 8, pets: true },
  propertyPosition: 3,
} as const;

export const featuredHotels = {
  path: '/district/gb/london/london-centre.en-gb.html',
  district: 'Central London',
  position: 3,
} as const;
