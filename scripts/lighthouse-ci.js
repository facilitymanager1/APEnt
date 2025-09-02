// Run Lighthouse CI on a list of URLs and fail if SEO score < 90
// Usage: node scripts/lighthouse-ci.js <base-url>
const { execSync } = require('child_process');
const pages = ['/', '/about', '/contact', '/products', '/services']; // Add more as needed
const base = process.argv[2] || 'http://localhost:3000';
let failed = false;
for (const page of pages) {
  const url = base + page;
  console.log(`\nRunning Lighthouse for ${url}...`);
  try {
    const result = execSync(`npx lighthouse ${url} --output=json --output-path=stdout --quiet --chrome-flags=\"--headless\"`);
    const json = JSON.parse(result.toString().split('\n').find(l=>l.trim().startsWith('{')));
    const seo = json.categories.seo.score * 100;
    console.log(`SEO score: ${seo}`);
    if (seo < 90) {
      console.error(`❌ SEO score below threshold on ${url}`);
      failed = true;
    }
  } catch (e) {
    console.error(`❌ Lighthouse failed on ${url}:`, e.message);
    failed = true;
  }
}
if (failed) process.exit(2);
console.log('All pages passed Lighthouse SEO check.');
