import { test, expect } from '@playwright/test';

// E2E test: Validate SEO/social tags and pixels on key pages
const pages = [
  '/',
  '/about',
  '/contact'
];

test.describe('SEO & Social Tag E2E', () => {
  for (const page of pages) {
    test(`should have all required tags on ${page}`, async ({ page: pwPage }) => {
      await pwPage.goto(`http://localhost:3000${page}`);
      // SEO/meta
      await expect(pwPage.locator('meta[name="description"]')).toHaveCount(1);
      await expect(pwPage.locator('meta[property="og:title"]')).toHaveCount(1);
      await expect(pwPage.locator('meta[property="og:description"]')).toHaveCount(1);
      await expect(pwPage.locator('meta[property="og:image"]')).toHaveCount(1);
      await expect(pwPage.locator('meta[property="og:url"]')).toHaveCount(1);
      await expect(pwPage.locator('meta[name="twitter:card"]')).toHaveCount(1);
      await expect(pwPage.locator('meta[name="twitter:title"]')).toHaveCount(1);
      await expect(pwPage.locator('meta[name="twitter:description"]')).toHaveCount(1);
      await expect(pwPage.locator('meta[name="twitter:image"]')).toHaveCount(1);
      // Structured data
      await expect(pwPage.locator('script[type="application/ld+json"]')).toHaveCount(1);
      // GA4, Facebook, LinkedIn, Twitter pixels (basic presence)
      await expect(pwPage.locator('script[src*="googletagmanager"]')).toHaveCount(1);
      await expect(pwPage.locator('script[src*="connect.facebook.net"]')).toHaveCount(1);
      await expect(pwPage.locator('script[src*="snap.licdn.com"]')).toHaveCount(1);
      await expect(pwPage.locator('script[src*="static.ads-twitter.com"]')).toHaveCount(1);
    });
  }
});
