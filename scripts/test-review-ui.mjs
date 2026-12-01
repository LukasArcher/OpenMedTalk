import assert from 'node:assert/strict';
import process from 'node:process';
import { URL } from 'node:url';
import { resolve } from 'node:path';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium, expect } from '@playwright/test';
const directory = 'artifacts/portal-review-fixture';
mkdirSync(directory, { recursive: true });
await build({
  entryPoints: ['apps/portal/tests/fixtures/review.tsx'],
  outfile: `${directory}/review.js`,
  bundle: true,
  jsx: 'automatic',
  minify: false,
  alias: { 'next/navigation': resolve('apps/portal/tests/fixtures/navigation.ts') },
});
const tokens = JSON.parse(readFileSync('assets/brand/tokens.json', 'utf8')).light;
const variables = Object.entries(tokens)
  .map(([key, value]) => `--${key}:${value}`)
  .join(';');
const server = createServer((request, response) => {
  const path = request.url?.split('?')[0];
  if (path === '/review.js' || path === '/review.css') {
    response.writeHead(200, {
      'Content-Type': path.endsWith('.js') ? 'text/javascript' : 'text/css',
    });
    response.end(readFileSync(`${directory}${path}`));
    return;
  }
  if (path === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end(
      `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{${variables}}</style><link rel="stylesheet" href="/review.css"></head><body><div id="root"></div><script src="/review.js"></script></body></html>`,
    );
    return;
  }
  response.writeHead(404);
  response.end();
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge' });
const next = {
  item_id: 'synthetic_002',
  locale: 'ar',
  source_hash: 'a'.repeat(64),
  revision_hash: 'c'.repeat(64),
  source: {
    item: {
      source: { en: { text: 'Synthetic next source' }, da: { text: 'Syntetisk næste kilde' } },
    },
    response: { kind: 'info', recordsAnswer: false },
    nonanswers: [],
  },
  translation: {
    text: 'Synthetic next target',
    response: { kind: 'info', recordsAnswer: false },
    nonanswers: [],
  },
  direct: false,
  can_approve: true,
  is_approved: false,
  objections: [],
};
try {
  for (const width of [1440,390]) {
    const page=await browser.newPage({viewport:{width,height:900}});
    const posted=[];let loads=0;
    await page.route('**/api/source-comprehension',route=>route.fulfill({json:{saved:true}}));
    await page.route('**/api/reviews**',async route=>{
      if(route.request().method()==='POST') {posted.push(route.request().postDataJSON());await route.fulfill({json:{saved:true}});}
      else {loads++;await route.fulfill({json:{task:{...next,item_id:`synthetic_next_${loads}`}}});}
    });
    await page.goto(`${origin}/?modern`);
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(page.getByText('Target A',{exact:true})).toHaveCount(0);
    await expect(page.getByText('Revision history',{exact:true})).toHaveCount(0);
    await page.keyboard.press('2');
    await expect(page.getByRole('textbox')).toHaveCount(1);
    await page.getByRole('textbox').fill('1234 synthetic edit');
    await page.keyboard.press('1');
    assert.equal(posted.length,0);
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    await page.getByRole('combobox',{name:'Source language',exact:true}).selectOption('da');
    await expect(page.getByRole('button',{name:'Approve',exact:true})).toBeDisabled();
    await page.getByRole('checkbox',{name:'I understand Danish',exact:true}).click();
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await page.getByRole('heading',{name:'Questions',exact:true}).focus();
    await page.keyboard.press('1');
    await expect(page.getByText('Synthetic next target',{exact:true})).toBeVisible();
    assert.equal(posted[0].sourceLanguage,'da');
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await page.keyboard.press('3');
    await expect(page.getByRole('textbox')).toHaveCount(1);
    await page.getByRole('textbox').fill('Synthetic objection');
    await page.getByRole('button',{name:'Submit objection',exact:true}).click();
    await expect.poll(()=>posted.length).toBe(2);
    await expect(page.getByRole('heading',{name:/synthetic_next_/})).toBeFocused();
    await page.keyboard.press('4');
    await expect.poll(()=>loads).toBe(3);
    await page.screenshot({path:`artifacts/portal-review-v2-${width}.png`,fullPage:true});
    assert.equal(await page.evaluate(()=>globalThis.document.documentElement.scrollWidth<=globalThis.innerWidth),true);
    await page.close();
  }
  const answersPage=await browser.newPage();
  await answersPage.goto(`${origin}/?answers&remembered`);
  await answersPage.getByRole('combobox',{name:'Source language',exact:true}).selectOption('da');
  await expect(answersPage.getByRole('checkbox')).toHaveCount(0);
  await expect(answersPage.getByText('Syntetisk A',{exact:true})).toBeVisible();
  await expect(answersPage.getByText('Synthetic source',{exact:true})).toHaveCount(0);
  await answersPage.getByRole('heading',{name:'Answer labels',exact:true}).focus();
  await answersPage.keyboard.press('2');
  await expect(answersPage.getByRole('textbox')).toHaveCount(2);
  await answersPage.screenshot({path:'artifacts/portal-review-answers.png',fullPage:true});
  await answersPage.close();
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const attempts = [];
    await page.route('**/api/reviews**', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({ json: { task: next } });
        return;
      }
      attempts.push(route.request().postDataJSON());
      await route.fulfill(
        attempts.length === 1
          ? { status: 503, json: { error: 'service_unavailable' } }
          : { json: { saved: true, status: 'in_review' } },
      );
    });
    await page.goto(origin);
    await expect(
      page.getByRole('heading', { name: 'synthetic_001', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Suggest change', exact: true }).click();
    await page
      .getByRole('textbox', { name: 'Synthetic source', exact: true })
      .fill('Changed synthetic target');
    await page.getByRole('button', { name: 'Submit proposal', exact: true }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(
      page.getByRole('textbox', { name: 'Synthetic source', exact: true }),
    ).toHaveValue('Changed synthetic target');
    if (width === 390)
      await page.screenshot({
        path: 'artifacts/portal-review-editor-mobile.png',
        fullPage: true,
      });
    await page.getByRole('button', { name: 'Submit proposal', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'synthetic_002', exact: true }),
    ).toBeFocused();
    assert.equal(attempts.length, 2);
    assert.equal(attempts[0].requestId, attempts[1].requestId);
    assert.equal(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth,
      ),
      true,
    );
    await page.close();
  }
  const missing = await browser.newPage({ viewport: { width: 390, height: 844 } });
  let submitted;
  await missing.route('**/api/reviews**', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: { task: null } });
      return;
    }
    submitted = route.request().postDataJSON();
    await route.fulfill({ json: { saved: true, status: 'in_review' } });
  });
  await missing.goto(`${origin}/?missing`);
  await missing.getByRole('button', { name: 'New translation', exact: true }).click();
  const fields = await missing.getByRole('textbox').all();
  assert.equal(fields.length, 4);
  for (let index = 0; index < fields.length; index++) {
    await expect(fields[index]).toHaveValue('');
    await fields[index].fill(`Synthetic translated field ${index}`);
  }
  await missing.getByRole('button', { name: 'Submit proposal', exact: true }).click();
  await expect(missing.getByRole('status')).toHaveText('No translations in your review queue.');
  assert.equal(submitted.expectedHash, null);
  assert.equal(submitted.locale, 'kl');
  await missing.close();
  const delayed = await browser.newPage();
  let held;
  await delayed.route('**/api/reviews**', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ json: { task: next } });
      return;
    }
    held = route;
  });
  await delayed.goto(origin);
  await delayed.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect.poll(() => Boolean(held)).toBe(true);
  await expect(
    delayed.getByRole('heading', { name: 'synthetic_001', exact: true }),
  ).toBeVisible();
  await held.fulfill({ json: { saved: true, status: 'in_review' } });
  await expect(
    delayed.getByRole('heading', { name: 'synthetic_002', exact: true }),
  ).toBeFocused();
  await delayed.close();
  const reviewer = await browser.newPage({ viewport: { width: 390, height: 844 } });
  let queueRequest;
  await reviewer.route('**/api/reviews**', async (route) => {
    queueRequest = new URL(route.request().url());
    await route.fulfill({ json: { task: null, history: [] } });
  });
  await reviewer.goto(`${origin}/?reviewer=1`);
  await reviewer.getByText('Previous revision', { exact: true }).click();
  await expect(
    reviewer.getByText('Previous synthetic target', { exact: true }).first(),
  ).toBeVisible();
  await reviewer.getByText('Revision history', { exact: true }).click();
  await expect(reviewer.getByText('Previous synthetic target', { exact: true })).toHaveCount(2);
  await expect(reviewer.getByRole('button', { name: 'Approve', exact: true })).toBeDisabled();
  assert.equal(
    await reviewer.evaluate('document.documentElement.scrollWidth<=innerWidth'),
    true,
  );
  await reviewer.screenshot({
    path: 'artifacts/portal-review-history-mobile.png',
    fullPage: true,
  });
  await reviewer.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(reviewer.getByRole('status')).toHaveText(
    'No translations in your review queue.',
  );
  assert.equal(queueRequest.searchParams.get('queue'), 'control');
  assert.equal(queueRequest.searchParams.get('after'), 'synthetic_001');
  await expect(reviewer.getByText('Revision history', { exact: true })).toHaveCount(0);
  await reviewer.close();
  for (const mode of ['proposals', 'objections']) {
    const queuePage = await browser.newPage();
    let advanced;
    await queuePage.route('**/api/reviews**', async (route) => {
      if (route.request().method() === 'GET') {
        advanced = new URL(route.request().url());
        await route.fulfill({ json: { task: null, history: [] } });
      } else await route.fulfill({ json: { saved: true, status: 'disputed' } });
    });
    await queuePage.goto(`${origin}/?reviewer=1&queue=${mode}`);
    await queuePage.getByRole('button', { name: 'Objection', exact: true }).click();
    await queuePage.getByRole('textbox').fill('Synthetic queue objection');
    await queuePage.getByRole('button', { name: 'Submit objection', exact: true }).click();
    await expect(queuePage.getByRole('status')).toHaveText(
      'No translations in your review queue.',
    );
    assert.equal(advanced.searchParams.get('queue'), mode);
    assert.equal(advanced.searchParams.get('after'), 'synthetic_001');
    await queuePage.close();
  }
  const releasePage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const requests = [];
  const publicBatch = {
    id: '11111111-1111-4111-8111-111111111111',
    format: 'openmedtalk.editorial-batch.v1',
    entries: [
      { itemId: 'synthetic_001', locale: 'ar', payload: { text: 'Synthetic public target' } },
    ],
  };
  await releasePage.route('**/api/admin/releases', async (route) => {
    const body = route.request().postDataJSON();
    requests.push(body);
    if (requests.length === 1) {
      await route.fulfill({ status: 503, json: { error: 'service_unavailable' } });
      return;
    }
    await route.fulfill({
      json:
        body.action === 'prepare'
          ? {
              id: publicBatch.id,
              manifest: publicBatch,
              digest: 'a'.repeat(64),
              status: 'prepared',
            }
          : { status: 'open' },
    });
  });
  await releasePage.goto(`${origin}/?release=1`);
  await releasePage.getByRole('checkbox', { name: 'Include in batch', exact: true }).check();
  await releasePage.getByRole('button', { name: 'Prepare batch', exact: true }).click();
  await expect(releasePage.getByRole('alert')).toBeVisible();
  await expect(
    releasePage.getByRole('checkbox', { name: 'Include in batch', exact: true }),
  ).toBeChecked();
  await releasePage.getByRole('button', { name: 'Prepare batch', exact: true }).click();
  await expect(
    releasePage.getByRole('heading', { name: 'Public content', exact: true }),
  ).toBeVisible();
  assert.equal(requests[0].requestId, requests[1].requestId);
  assert.equal(requests[1].revisions[0], 'b'.repeat(64));
  assert.equal(
    await releasePage.evaluate('document.documentElement.scrollWidth<=innerWidth'),
    true,
  );
  await releasePage
    .getByRole('button', { name: 'Create public pull request', exact: true })
    .click();
  await expect(
    releasePage.getByRole('heading', { name: 'Public content', exact: true }),
  ).toHaveCount(0);
  assert.deepEqual(requests[2], { action: 'publish', batchId: publicBatch.id });
  await releasePage.close();
  process.stdout.write(
    'PASS: desktop/mobile review editor, draft retention, retry identity, missing Greenlandic fields, confirmed-save advance and focus\n',
  );
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
