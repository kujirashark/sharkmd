import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('首启必须明确选择隐私选项，刷新后保留「仅本地使用」', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const dialog = page.getByRole('dialog', { name: '隐私设置' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await page.locator('.modal-backdrop').click({ position: { x: 8, y: 8 } });
  await expect(dialog).toBeVisible();

  await dialog.getByRole('button', { name: '仅本地使用' }).click();
  await expect(dialog).toBeHidden();
  await page.reload({ waitUntil: 'domcontentloaded' });
  const help = page.getByRole('button', { name: '帮助', exact: true });
  await expect(help).toBeVisible();
  await expect(dialog).toBeHidden();

  await help.click();
  await page.getByRole('menu').getByRole('button', { name: '隐私设置' }).click();
  await expect(dialog.getByText('匿名统计已关闭')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
