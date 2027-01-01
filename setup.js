// Downloads WordPress into ./wordpress. Delete that folder to start over.
//
// wordpress.org does not send CORS headers for the core zip, so it cannot be
// downloaded from inside StackBlitz. The builds in the WordPress Playground
// repository can be.
import { cpSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { unzipSync } from 'fflate';
import { decompress } from 'fzstd';

const VERSION = process.env.WP_VERSION ?? '7.2';
const LOCALE = process.env.WP_LOCALE ?? 'ja'; // 'en_US' for English

const builds =
  'https://raw.githubusercontent.com/WordPress/wordpress-playground/trunk/packages/playground/wordpress-builds';
const dist = 'https://downloads.wordpress.org';
const target = 'wordpress';
const temp = 'wordpress.tmp';

if (!existsSync(target)) {
  rmSync(temp, { recursive: true, force: true });

  console.log(`Downloading WordPress ${VERSION}...`);
  const [core, assets, sqlite, language] = await Promise.all([
    download(`${builds}/src/wordpress/wp-${VERSION}.tar.zst`),
    download(`${builds}/public/wp-${VERSION}/wordpress-static.zip`),
    download(`${dist}/plugin/sqlite-database-integration.zip`),
    LOCALE === 'en_US' ? null : download(`${dist}/translation/core/${VERSION}/${LOCALE}.zip`),
  ]);

  console.log('Extracting...');
  writeAll(temp, untar(decompress(core)));
  writeAll(temp, Object.entries(unzipSync(assets)));
  writeAll(`${temp}/wp-content/plugins`, Object.entries(unzipSync(sqlite)));
  if (language) writeAll(`${temp}/wp-content/languages`, Object.entries(unzipSync(language)));

  cpSync(
    `${temp}/wp-content/plugins/sqlite-database-integration/db.copy`,
    `${temp}/wp-content/db.php`
  );
  cpSync('config/wp-config.php', `${temp}/wp-config.php`);
  mkdirSync(`${temp}/wp-content/mu-plugins`, { recursive: true });
  writeFileSync(
    `${temp}/wp-content/mu-plugins/locale.php`,
    `<?php\nadd_filter('pre_option_WPLANG', fn() => '${LOCALE === 'en_US' ? '' : LOCALE}');\n`
  );
  renameSync(temp, target);
  console.log('Ready. Log in at /wp-admin/ with admin / password');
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

function writeAll(dir, entries) {
  for (const [name, data] of entries) {
    if (name.endsWith('/')) continue;
    const path = join(dir, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  }
}
