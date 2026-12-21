import { test, expect, type Page } from '@playwright/test';
import { bookingSearch } from '../data/booking';
import { OccupancyDialog } from '../pages/components/occupancy';
import { registerOverlays } from '../pages/components/overlays';

test.use({ channel: process.env.BROWSER_CHANNEL || 'chrome' });

async function mountPanel(page: Page, initial: number, overlays = false) {
  await registerOverlays(page);
  await page.setContent(`
    <button data-testid="occupancy-config" id="guests">${initial} adults</button>
    <section hidden id="panel">
      <div>
        <button aria-hidden="true" id="minus">−</button>
        <input type="range" min="1" max="30" aria-label="Adults" id="adults"
               value="${initial}" aria-valuenow="${initial}">
        <button aria-hidden="true" id="plus">+</button>
      </div>
      <input type="checkbox" role="switch" id="pets">
      <label for="pets">Travelling with pets</label>
      <button id="done">Done</button>
    </section>
    <output id="clicks"></output>
    <button hidden id="onetrust-reject-all-handler">Decline</button>
    <button hidden id="signin" aria-label="Dismiss sign-in info">Close</button>
    <script>
      const decline = document.getElementById('onetrust-reject-all-handler');
      guests.onclick = () => { panel.hidden = false; };
      function setCount(value) {
        adults.value = value;
        adults.setAttribute('aria-valuenow', adults.value);
      }
      function change(delta) {
        clicks.textContent += delta > 0 ? '+' : '-';
        setCount(Number(adults.value) + delta);
        if (${overlays} && decline.isConnected) decline.hidden = false;
      }
      plus.onclick = () => change(1);
      minus.onclick = () => change(-1);
      decline.onclick = () => {
        decline.remove();
        panel.hidden = true;
        setCount(${initial});
      };
      done.onclick = () => {
        guests.textContent = adults.value + ' adults · 0 children · 1 room';
        panel.hidden = true;
        if (${overlays} && document.getElementById('signin')) {
          guests.addEventListener('click', () => { signin.hidden = false; }, { once: true });
        }
      };
      signin.onclick = () => {
        signin.remove();
        panel.hidden = true;
      };
    </script>
  `);
  return new OccupancyDialog(page);
}

test('recover when dismissing overlays closes the guest panel during setup and verification', async ({ page }) => {
  const dialog = await mountPanel(page, 2, true);
  await dialog.configure(bookingSearch.party);
  await expect(page.locator('#onetrust-reject-all-handler')).toHaveCount(0);
  await dialog.expectParty(bookingSearch.party);
  await expect(page.locator('#signin')).toHaveCount(0);
});

const party = { adults: 8, pets: true };
for (const [initial, clicks] of [[2, '++++++'], [8, ''], [9, '-'], [18, '-'.repeat(10)], [28, '-'.repeat(20)]] as const) {
  test(`set ${initial} adults to 8 using only the necessary clicks`, async ({ page }) => {
    const dialog = await mountPanel(page, initial);
    await dialog.configure(party);
    await dialog.expectParty(party);
    await expect(page.locator('#clicks')).toHaveText(clicks);
  });
}

for (const wrong of [18, 28]) {
  test(`reject a summary showing ${wrong} adults when the control has 8`, async ({ page }) => {
    const dialog = await mountPanel(page, 8);
    await page.locator('#done').evaluate((button, count) => {
      button.addEventListener('click', () => {
        document.querySelector('#guests')!.textContent = count + ' adults';
      });
    }, wrong);
    await expect(dialog.configure(party)).rejects.toThrow(/toContainText/);
    await expect(page.locator('#guests')).toHaveText(wrong + ' adults');
  });
}
