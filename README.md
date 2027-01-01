# stackblitz-wordpress-starter

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/uniras/stackblitz-wordpress-starter)

WordPress running in your browser on StackBlitz. No PHP or MySQL installation required: PHP runs as WebAssembly with [@php-wasm/node](https://www.npmjs.com/package/@php-wasm/node), and data is stored in SQLite.

## Usage

```bash
npm install
npm run dev
```

The first start downloads WordPress into `wordpress/`. Later starts reuse the files that are still there and download again only if some are missing. Log in at `/wp-admin/` with `admin` / `password`.

### Saving your content

StackBlitz may not keep the database and images when it reloads. Save them as text:

```bash
npm run save
```

This writes the database and uploaded files to `saved-content.json`. Save the project in StackBlitz afterwards. If the database is gone at the next start, it is restored from this file. Themes and plugins are not included.

`saved-content.json` contains user accounts and password hashes. Do not publish it if you have changed the password.

### Starting over

Delete `saved-content.json` and `wordpress/`, then run `npm run dev` again. To change the version or language, edit `VERSION` and `LOCALE` in `setup.js` and do the same.

## How it works

- `setup.js` downloads WordPress from the [WordPress Playground](https://github.com/WordPress/wordpress-playground) repository, because the files on wordpress.org cannot be fetched from inside StackBlitz.
- `server.js` asks the browser for the address of the preview once, and passes it to WordPress. It also keeps cookies on the server and removes `X-Frame-Options`, so that you can log in inside the preview iframe.

## Limitations

- WordPress cannot access the internet: installing themes and plugins from the admin screen, updates, and email do not work.
- Everyone who can open the preview shares the same login session.
- File locking is stubbed (`fs-ext-stub`). Do not run more than one server on the same database.
- `wordpress/` is not in `.gitignore`, because StackBlitz may not keep ignored files. Do not commit it by accident.
- Image processing in the browser is turned off, because its 14 MB script cannot be saved on StackBlitz.
- Files larger than 10 MB cannot be saved on StackBlitz, so keep uploads small.
- The download depends on the file layout of the WordPress Playground repository, which may change.
- For development only, not for production.
