// Scan all HTML files in a directory for required SEO/social tags
// Usage: node scripts/seoTagCheckAll.js <dir>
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

function checkFile(file) {
  const html = fs.readFileSync(file, 'utf8');
  let missing = [];
  for (const tag of requiredTags) {
    if (!html.includes(tag)) missing.push(tag);
  }
  if (missing.length === 0) {
    console.log(`✅ ${file}: All required tags found.`);
    return true;
  } else {
    console.error(`❌ ${file}: Missing tags:`, missing);
    return false;
  }
}

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: node scripts/seoTagCheckAll.js <dir>');
  process.exit(1);
}

let allPassed = true;
function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const full = path.join(d, f);
    if (fs.statSync(full).isDirectory()) walk(full);
    else if (f.endsWith('.html')) {
      if (!checkFile(full)) allPassed = false;
    }
  }
}
walk(path.resolve(dir));
if (!allPassed) process.exit(2);
console.log('All HTML files passed SEO/social tag check.');
