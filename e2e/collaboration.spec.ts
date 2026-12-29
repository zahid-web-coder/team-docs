import { expect, test, type Browser, type Page } from '@playwright/test';

async function signIn(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  page.on('pageerror', (error) => { throw error; });
  await page.goto('/login');
  await page.getByRole('button', { name }).click();
  await expect(page.getByRole('heading', { name: 'Your documents' })).toBeVisible();
  return page;
}
const body = (page: Page) => page.getByRole('textbox', { name: 'Document text' });
const saved = (page: Page) => expect(page.getByText('All changes saved')).toBeVisible();
async function remove(page: Page, title: string) {
  await page.goto('/');
  await page.getByRole('button', { name: `Delete ${title}` }).click();
  await page.getByRole('button', { name: 'Delete document' }).click();
  await expect(page.getByText(title)).toHaveCount(0);
}

test('two people write, share, disagree and recover text', async ({ browser }) => {
  const title = `Test plan ${Date.now()}`;
  const maya = await signIn(browser, 'Maya Chen');

  // Create, rename, format
  await maya.getByRole('button', { name: 'New document' }).click();
  await maya.getByLabel('Document title').fill(title);
  await body(maya).click();
  await maya.keyboard.type('Plan');
  await maya.getByLabel('Text style').selectOption({ label: 'Heading 1' });
  await maya.keyboard.press('Enter');
  await maya.getByRole('button', { name: 'Bold' }).click();
  await maya.keyboard.type('Important');
  await maya.keyboard.press('Enter');
  await maya.getByRole('button', { name: 'Bold' }).click();
  await maya.getByRole('button', { name: 'Bulleted list' }).click();
  await maya.keyboard.type('First point');
  await saved(maya);

  // Everything is still there after a reload
  await maya.reload();
  await expect(maya.getByLabel('Document title')).toHaveValue(title);
  await expect(body(maya).locator('h1')).toHaveText('Plan');
  await expect(body(maya).locator('strong')).toHaveText('Important');
  await expect(body(maya).locator('ul li')).toHaveText('First point');

  // Share as view-only, then as editor
  await maya.getByRole('button', { name: 'Share', exact: true }).click();
  const share = maya.getByRole('dialog');
  await share.getByLabel('Email address').fill('nobody@example.com');
  await share.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(share.getByRole('alert')).toContainText('No account uses this email');
  await share.getByLabel('Email address').fill('arjun@example.com');
  await share.getByLabel('Access', { exact: true }).selectOption('viewer');
  await share.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(share.getByLabel('Access for Arjun Rao')).toHaveValue('viewer');

  const arjun = await signIn(browser, 'Arjun Rao');
  const row = arjun.getByRole('listitem').filter({ hasText: title });
  await expect(row).toContainText('Maya Chen · View only');
  await row.getByRole('link').click();
  await expect(arjun.getByText('View only', { exact: true })).toBeVisible();
  await expect(arjun.locator('.prose')).toHaveAttribute('contenteditable', 'false');
  await expect(arjun.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0);

  await share.getByLabel('Access for Arjun Rao').selectOption('editor');
  await maya.getByRole('button', { name: 'Close' }).click();
  await expect(arjun.getByRole('toolbar')).toBeVisible(); // The open page picks up the new role by itself

  // Both edit at once: Maya loses the connection, Arjun saves, Maya comes back
  await maya.context().setOffline(true);
  await body(maya).locator('li').click();
  await maya.keyboard.press('End');
  await maya.keyboard.type(' from Maya');
  await expect(maya.getByText('Not saved, retrying…')).toBeVisible();
  await body(arjun).locator('li').click();
  await arjun.keyboard.press('End');
  await arjun.keyboard.type(' from Arjun');
  await saved(arjun);
  await maya.context().setOffline(false);
  await expect(maya.getByRole('heading', { name: 'Someone else saved first' })).toBeVisible();
  await maya.getByRole('button', { name: 'Keep my text' }).click();
  await saved(maya);

  // Arjun's text is not lost: it is in the history and can be restored
  await maya.getByRole('button', { name: 'History' }).click();
  await maya.getByRole('complementary').getByRole('button', { name: /Arjun Rao/ }).click();
  await expect(maya.locator('.paper:visible')).toContainText('First point from Arjun');
  await maya.getByRole('button', { name: 'Restore this version' }).click();
  await expect(body(maya).locator('li')).toHaveText('First point from Arjun');

  // Removing access works on a page that is already open
  await maya.getByRole('button', { name: 'Share', exact: true }).click();
  await maya.getByRole('button', { name: 'Remove Arjun Rao' }).click();
  await maya.getByRole('button', { name: 'Close' }).click();
  await expect(arjun.getByText('you no longer have access to it')).toBeVisible();

  await remove(maya, title);
});

test('files become editable documents, and wrong files are explained', async ({ browser }) => {
  const sofia = await signIn(browser, 'Sofia Alvarez');
  const input = sofia.getByLabel('File to import');
  await input.setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('x') });
  await expect(sofia.getByText('Only .txt, .md and .docx files can be imported.')).toBeVisible();

  for (const [file, heading] of [['sample.md', 'Onboarding checklist'], ['sample.docx', 'Customer interview guide']]) {
    await sofia.goto('/');
    await sofia.getByLabel('File to import').setInputFiles(`samples/${file}`);
    await expect(body(sofia).locator('h1')).toHaveText(heading);
    await expect(body(sofia).locator('ul li').first()).toBeVisible();
    await expect(sofia.getByLabel('Document title')).toHaveValue('sample');
    await sofia.goto('/');
    await sofia.getByRole('button', { name: 'Delete sample' }).first().click();
    await sofia.getByRole('button', { name: 'Delete document' }).click();
    await expect(sofia.getByRole('dialog')).toHaveCount(0);
  }
});
