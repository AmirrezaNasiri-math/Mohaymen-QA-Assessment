import { expect, type Page } from '@playwright/test';

// Register immediately before Search. Set BOOKING_TEXT_SEARCH=false to reproduce the unmodified request.
export async function prepareSearch(page: Page, city: RegExp) {
  if (process.env.BOOKING_TEXT_SEARCH === 'false') {
    console.log('Booking search: original city request');
    return (sent: URL) => expect(sent.searchParams.get('dest_type')).toBe('city');
  }

  console.log('Booking search: text search enabled');
  const origin = new URL(page.url()).origin;
  let original: URL | undefined;
  await page.route(url =>
    url.origin === origin && /^\/searchresults(?:\.[a-z-]+)?\.html$/i.test(url.pathname)
    && city.test(url.searchParams.get('ss') ?? ''), async route => {
    const request = route.request();
    if (!request.isNavigationRequest() || request.frame() !== page.mainFrame()) return route.continue();
    original = new URL(request.url());
    const target = new URL(original);
    target.searchParams.delete('dest_id');
    target.searchParams.delete('dest_type');
    await route.continue({ url: target.href });
  }, { times: 1 });

  return (sent: URL) => {
    expect(original?.searchParams.get('dest_type')).toBe('city');
    expect(original?.searchParams.has('dest_id')).toBe(true);
    expect(sent.searchParams.has('dest_type')).toBe(false);
    expect(sent.searchParams.has('dest_id')).toBe(false);
    console.log('Text search: removed dest_id and dest_type from the city request');
  };
}
