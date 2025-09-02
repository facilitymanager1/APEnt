import { test, expect } from '@playwright/test';

const pages = [
  '/',
  '/about',
  '/contact',
  '/products',
  '/services',
  // Add more routes as needed
];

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

test.describe('SEO & Social Tag E2E (Multi-page)', () => {
  for (const route of pages) {
    test(`Page ${route} has all required tags/pixels`, async ({ page }) => {
      await page.goto((process.env.E2E_SEO_URL || 'http://localhost:3000') + route);
      for (const tag of requiredTags) {
        if (tag.isScript) {
          const found = await page.$(tag.selector);
          expect(found, `Missing script tag: ${tag.selector} on ${route}`).not.toBeNull();
        } else {
          await expect(page.locator(tag.selector), `Missing tag: ${tag.selector} on ${route}`).toHaveCount(1);
        }
      }
    });
  }
});
