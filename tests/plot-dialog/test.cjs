const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function test() {
  const { createServer } = await import('vite');
  const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch();
    const page = await browser.newPage();
    await page.route('https://api.weatherapi.com/**', route => {
      const zip = new URL(route.request().url()).searchParams.get('q');
      return route.fulfill({ json: {
        current: { temp_c: zip === '16801' ? 20 : 25, humidity: 60 },
        location: { name: zip, region: 'PA', lat: 40, lon: -77 },
      } });
    });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const saves = [];
    await page.route('**/test-save', async route => {
      saves.push(route.request().postDataJSON());
      await gate;
      await route.fulfill({ status: saves.length === 1 ? 503 : 200 });
    });
    await page.goto(server.resolvedUrls.local[0] + 'tests/plot-dialog/');
    for (const [id, value] of Object.entries({ name: 'East Field', size: '5', sunlight: '8', ph: '6.5', rainfall: '150' })) {
      await page.locator('#' + id).fill(value);
    }
    const zip = page.locator('#zipcode');
    const fetchWeather = page.getByRole('button', { name: 'Fetch Data' });
    const submit = page.getByRole('button', { name: 'Create Plot' });
    await zip.fill('16801');
    await fetchWeather.click();
    await page.getByText('16801, PA', { exact: true }).waitFor();
    await zip.fill('19103');
    assert.equal(await page.locator('#temperature').inputValue(), '');
    await page.locator('#humidity').fill('60');
    await submit.click();
    assert.equal(saves.length, 0);
    await fetchWeather.click();
    await page.getByText('19103, PA', { exact: true }).waitFor();
    await submit.click();
    await page.getByRole('button', { name: 'Saving…' }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').isVisible(), true);
    release();
    await submit.waitFor();
    assert.equal(await page.locator('#name').inputValue(), 'East Field');
    assert.equal(await zip.inputValue(), '19103');
    assert.equal(await page.locator('#temperature').inputValue(), '25');
    await submit.click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    assert.equal(saves.length, 2);
    assert.deepEqual(saves[1], saves[0]);
    assert.equal(saves[1].location, '19103, PA');
    await page.getByRole('button', { name: 'Open form' }).click();
    assert.equal(await page.locator('#name').inputValue(), '');
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}

test().catch(error => { console.error(error); process.exitCode = 1; });
