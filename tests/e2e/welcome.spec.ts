import { expect, test } from '@playwright/test';

test('首页在最小桌面窗口和窄屏中完整显示，无多余滚动条', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const welcome = page.locator('.welcome');
  await expect(welcome).toBeVisible();
  const logos = page.locator('.brand img');
  await expect(logos).toHaveCount(2);
  await logos.evaluateAll((images) => Promise.all(images.map((image) => (image as HTMLImageElement).decode())));
  for (const [width, height] of [[1200, 700], [900, 700], [768, 600]]) {
    await page.setViewportSize({ width, height });
    expect(await welcome.evaluate((el) => ({
      x: el.scrollWidth - el.clientWidth,
      y: el.scrollHeight - el.clientHeight,
    })), `${width}×${height}`).toEqual({ x: 0, y: 0 });
    await expect(welcome.locator('.drop-hint')).toBeInViewport({ ratio: 1 });
  }
});
