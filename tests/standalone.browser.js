// Run against preview.py. Never allow external requests or submit real data.
async preview => {
  const assert = require('node:assert/strict');
  const { origin, hostname } = new URL(preview.url());
  if (!['localhost', '127.0.0.1'].includes(hostname)) throw Error('Local preview required');
  const page = await preview.context().browser().newPage({locale: 'he-IL', reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  await page.route('**/*', route => {
    const request = route.request();
    if (request.method() === 'GET' && new URL(request.url()).origin === origin) return route.continue();
    errors.push(request.url());
    return route.abort();
  });
  try {
    await page.goto(origin + '/?staff=2#plans');
    await page.waitForURL(origin + '/bookeasy/?staff=2#plans');
    await page.locator('#plus .apply').click();
    const url = new URL(page.url());
    assert.equal(url.pathname, '/bookeasy/join/');
    assert.equal(url.searchParams.get('plan'), 'plus');
    assert.equal(url.searchParams.get('staff'), '2');
    const form = page.locator('#studio-contact[data-preview]');
    await form.locator('#business-name').fill('עסק לבדיקה');
    await form.locator('#contact-name').fill('בדיקה מקומית');
    await form.locator('#contact-email').fill('preview@example.com');
    await form.locator('button[type=submit]').click();
    await form.getByText(/לא נשלחו ולא נשמרו/).waitFor({timeout: 4000});
    assert.deepEqual(errors, []);
    return 'Root forwarding, plan, staff count and local signup passed with no external requests.';
  } finally {
    await page.close();
  }
}
