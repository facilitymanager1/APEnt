// Simple Node.js script to check for required SEO/social tags in built HTML
// Usage: node scripts/seoTagCheck.js <path-to-html>
const fs = require('fs');
const path = require('path');

const requiredTags = [
  '<meta name="description"',
  '<meta property="og:title"',
  '<meta property="og:description"',
  '<meta property="og:image"',
  '<meta property="og:url"',
  '<meta name="twitter:card"',
  '<meta name="twitter:title"',
  '<meta name="twitter:description"',
  '<meta name="twitter:image"',
  '<script type="application/ld+json"',
  '<script async src="https://www.googletagmanager.com/gtag/js',
  '<meta name="google-site-verification"',
  'https://connect.facebook.net/en_US/fbevents.js',
  'https://snap.licdn.com/li.lms-analytics/insight.min.js',
  'static.ads-twitter.com/uwt.js'
];

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/seoTagCheck.js <path-to-html>');
  process.exit(1);
}

const html = fs.readFileSync(path.resolve(file), 'utf8');
let missing = [];
for (const tag of requiredTags) {
  if (!html.includes(tag)) missing.push(tag);
}
if (missing.length === 0) {
  console.log('✅ All required SEO/social tags found.');
  process.exit(0);
} else {
  console.error('❌ Missing tags:', missing);
  process.exit(2);
}
