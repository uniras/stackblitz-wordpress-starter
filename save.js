// Saves the database and uploaded files to a text file in the project, because
// StackBlitz may not keep binary files when it reloads.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';
import { contentDirs, saveFile, target } from './paths.js';

const saved = {};
for (const dir of contentDirs) {
  if (!existsSync(join(target, dir))) continue;
  for (const entry of readdirSync(join(target, dir), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const name = relative(target, path).split(sep).join(posix.sep);
    saved[name] = readFileSync(path).toString('base64');
  }
}
if (Object.keys(saved).length === 0) {
  console.error('Nothing to save. Run `npm run dev` first.');
  process.exit(1);
}
writeFileSync(saveFile, JSON.stringify(saved, null, 1));
console.log(`Saved ${Object.keys(saved).length} files to ${saveFile}`);
