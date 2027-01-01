// Puts WordPress into ./wordpress. Files that are already there are kept, and
// only missing ones are added, so nothing is downloaded when all are present.
//
// wordpress.org does not send CORS headers for the core zip, so it cannot be
// downloaded from inside StackBlitz. The builds in the WordPress Playground
// repository can be.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { unzipSync } from 'fflate';
import { decompress } from 'fzstd';
import { saveFile, target, temp } from './paths.js';

const VERSION = process.env.WP_VERSION ?? '7.2';
const LOCALE = process.env.WP_LOCALE ?? 'ja'; // 'en_US' for English

const builds =
  'https://raw.githubusercontent.com/WordPress/wordpress-playground/trunk/packages/playground/wordpress-builds';
const dist = 'https://downloads.wordpress.org';

// Lists every file this script has installed, to find out later what is missing.
const listFile = `${target}/.installed.json`;
const edition = `${VERSION} ${LOCALE}`;

const missing = findMissing();
if (missing === null || missing.length > 0) {
  console.log(
    missing === null
      ? `Downloading WordPress ${VERSION}...`
      : `${missing.length} files are missing (e.g. ${missing[0]}). Downloading WordPress ${VERSION} again...`
  );
  const [core, assets, sqlite, language] = await Promise.all([
    download(`${builds}/src/wordpress/wp-${VERSION}.tar.zst`),
    download(`${builds}/public/wp-${VERSION}/wordpress-static.zip`),
    download(`${dist}/plugin/sqlite-database-integration.zip`),
    LOCALE === 'en_US' ? null : download(`${dist}/translation/core/${VERSION}/${LOCALE}.zip`),
  ]);

  console.log('Extracting...');
  const files = new Map();
  add('', untar(decompress(core)));
  add('', Object.entries(unzipSync(assets)));
  add('wp-content/plugins/', Object.entries(unzipSync(sqlite)));
  if (language) add('wp-content/languages/', Object.entries(unzipSync(language)));
  // Over the 10 MB limit of StackBlitz. config/offline.php turns off its feature.
  for (const name of files.keys()) {
    if (name.startsWith('wp-includes/js/dist/script-modules/vips/')) files.delete(name);
  }
  files.set('wp-content/db.php', files.get('wp-content/plugins/sqlite-database-integration/db.copy'));
  files.set('wp-config.php', readFileSync('config/wp-config.php'));
  files.set('wp-content/mu-plugins/offline.php', readFileSync('config/offline.php'));
  files.set(
    'wp-content/mu-plugins/locale.php',
    Buffer.from(`<?php\nadd_filter('pre_option_WPLANG', fn() => '${LOCALE === 'en_US' ? '' : LOCALE}');\n`)
  );

  // A database that is still there wins over the saved one.
  const isDatabase = (name) => name.startsWith('wp-content/database/');
  const hasDatabase = [...files.keys()].some((name) => name.endsWith('/.ht.sqlite') && isPresent(name));
  if (existsSync(saveFile)) {
    console.log(`Restoring ${saveFile}...`);
    const saved = JSON.parse(readFileSync(saveFile, 'utf8'));
    for (const name of files.keys()) if (isDatabase(name)) files.delete(name);
    for (const [name, data] of Object.entries(saved)) files.set(name, Buffer.from(data, 'base64'));
  }

  // Extract to node_modules first, so that an interrupted start leaves nothing half-written.
  rmSync(temp, { recursive: true, force: true });
  const wanted = [...files].filter(([name]) => !(hasDatabase && isDatabase(name)) && !isPresent(name));
  for (const [name, data] of wanted) write(join(temp, name), data);
  for (const [name] of wanted) {
    mkdirSync(dirname(join(target, name)), { recursive: true });
    renameSync(join(temp, name), join(target, name));
  }
  rmSync(temp, { recursive: true, force: true });

  const list = Object.fromEntries(
    [...files].filter(([name]) => !isDatabase(name) || name.endsWith('/.ht.sqlite')).map(([name, data]) => [name, data.length])
  );
  write(listFile, JSON.stringify({ edition, list }, null, 1));
  console.log('Ready. Log in at /wp-admin/ with admin / password');

  function add(prefix, entries) {
    for (const [name, data] of entries) if (!name.endsWith('/')) files.set(prefix + name, data);
  }
} else {
  console.log('WordPress is already installed.');
}

// Returns null if nothing usable is installed.
function findMissing() {
  if (!existsSync(listFile)) return null;
  const installed = JSON.parse(readFileSync(listFile, 'utf8'));
  if (installed.edition !== edition) {
    throw new Error(
      `${target}/ contains WordPress ${installed.edition}, not ${edition}. ` +
        'Run `npm run save`, delete that folder and start again.'
    );
  }
  return Object.entries(installed.list)
    .filter(([name, size]) => size > 0 && !isPresent(name))
    .map(([name]) => name);
}

// An empty file counts as missing, in case saving it has failed.
function isPresent(name) {
  return (statSync(join(target, name), { throwIfNoEntry: false })?.size ?? 0) > 0;
}

function write(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return new Uint8Array(await res.arrayBuffer());
}

// Yields [path, data] for each regular file of a ustar archive.
function* untar(tar) {
  const text = (start, length) =>
    new TextDecoder().decode(tar.subarray(start, start + length)).replace(/\0.*$/s, '');
  for (let at = 0; at + 512 <= tar.length && tar[at] !== 0; ) {
    const size = parseInt(text(at + 124, 12), 8);
    const prefix = text(at + 345, 155);
    const name = (prefix ? `${prefix}/` : '') + text(at, 100);
    const type = text(at + 156, 1);
    if (type === '' || type === '0') yield [name, tar.subarray(at + 512, at + 512 + size)];
    at += 512 + Math.ceil(size / 512) * 512;
  }
}
