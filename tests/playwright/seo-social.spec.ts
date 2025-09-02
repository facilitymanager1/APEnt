import { test, expect } from '@playwright/test';

const requiredTags = [
  { selector: 'meta[name="description"]' },
  { selector: 'meta[property="og:title"]' },
  { selector: 'meta[property="og:description"]' },
  { selector: 'meta[property="og:image"]' },
  { selector: 'meta[property="og:url"]' },
  { selector: 'meta[name="twitter:card"]' },
  { selector: 'meta[name="twitter:title"]' },
  { selector: 'meta[name="twitter:description"]' },
  { selector: 'meta[name="twitter:image"]' },
  { selector: 'script[type="application/ld+json"]' },
  { selector: 'script[src*="googletagmanager.com/gtag/js"]', isScript: true },
  { selector: 'meta[name="google-site-verification"]' },
  { selector: 'script[src*="connect.facebook.net/en_US/fbevents.js"]', isScript: true },
  { selector: 'script[src*="snap.licdn.com/li.lms-analytics/insight.min.js"]', isScript: true },
  { selector: 'script[src*="static.ads-twitter.com/uwt.js"]', isScript: true }
];

test.describe('SEO & Social Tag E2E', () => {
  test('Home page has all required tags/pixels', async ({ page }) => {
    await page.goto(process.env.E2E_SEO_URL || 'http://localhost:3000');
    for (const tag of requiredTags) {
      if (tag.isScript) {
        const found = await page.$(tag.selector);
        expect(found, `Missing script tag: ${tag.selector}`).not.toBeNull();
      } else {
        await expect(page.locator(tag.selector), `Missing tag: ${tag.selector}`).toHaveCount(1);
      }
    }
  });
});
