# stackblitz-wordpress-starter

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/uniras/stackblitz-wordpress-starter)

WordPress running in your browser on StackBlitz. No PHP or MySQL installation required: PHP runs as WebAssembly with [@php-wasm/node](https://www.npmjs.com/package/@php-wasm/node), and data is stored in SQLite.

## Usage

```bash
npm install
npm run dev
```

The first start downloads WordPress into `wordpress/`. Log in at `/wp-admin/` with `admin` / `password`.

- Put your themes and plugins in `wordpress/wp-content/`. This folder is ignored by git, so keep your own work elsewhere too.
- To start over, delete `wordpress/` and run `npm run dev` again.
- To change the version or language, edit `VERSION` and `LOCALE` in `setup.js`, then start over.

## How it works

- `setup.js` downloads WordPress from the [WordPress Playground](https://github.com/WordPress/wordpress-playground) repository, because the files on wordpress.org cannot be fetched from inside StackBlitz.
- `server.js` asks the browser for the address of the preview once, and passes it to WordPress. It also keeps cookies on the server and removes `X-Frame-Options`, so that you can log in inside the preview iframe.

## Limitations

- WordPress cannot access the internet: installing themes and plugins from the admin screen, updates, and email do not work.
- Everyone who can open the preview shares the same login session.
- File locking is stubbed (`fs-ext-stub`). Do not run more than one server on the same database.
- The download depends on the file layout of the WordPress Playground repository, which may change.
- For development only, not for production.
