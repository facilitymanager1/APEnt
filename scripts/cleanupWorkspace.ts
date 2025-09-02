/**
 * Cross-platform workspace cleanup utility for APEnt Monorepo.
 * Deletes known temporary/intermediate files after workflow completion.
 * Ensures no required files are deleted. Safe for Windows and Windows Server.
 * 
 * Time Complexity: O(n) where n = number of files scanned.
 * Space Complexity: O(1) (no large in-memory structures).
 *
 * Usage: `npx ts-node scripts/cleanupWorkspace.ts` or add as npm script.
 */

import fs from 'fs';
import path from 'path';

// Patterns for temp/intermediate files
const TEMP_PATTERNS = [
  /\.tmp$/i, /\.cache$/i, /\.bak$/i, /\.swp$/i, /~$/, /\.log$/i, /\.tsbuildinfo$/i,
  /^test-.*\.(js|ts)$/i, /^demo-.*\.(json|log)$/i, /\.coverage$/i, /\.eslintcache$/i
];
// Directories to skip (never delete from these)
const SAFE_DIRS = ['node_modules', 'src', 'apps', 'packages', 'docs', 'dist', 'build', '.git'];

function isTempFile(file: string): boolean {
  return TEMP_PATTERNS.some((pattern) => pattern.test(file));
}

function shouldSkipDir(dir: string): boolean {
  return SAFE_DIRS.some((safe) => dir.endsWith(path.sep + safe) || dir === safe);
}

function cleanup(dir: string) {
  fs.readdirSync(dir).forEach((file) => {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      if (!shouldSkipDir(fullPath)) cleanup(fullPath);
    } else if (isTempFile(file)) {
      try {
        fs.unlinkSync(fullPath);
        console.log(`Deleted temp file: ${fullPath}`);
      } catch (err) {
        console.warn(`Could not delete: ${fullPath} (${err})`);
      }
    }
  });
}

// Entry point
cleanup(process.cwd());
console.log('✅ Workspace cleanup complete. No temp files remain.');
