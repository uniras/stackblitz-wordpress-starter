import { createServer } from 'node:http';
import { join } from 'node:path';
import { PHP, PHPRequestHandler } from '@php-wasm/universal';
import { loadNodeRuntime, createNodeFsMountHandler } from '@php-wasm/node';
import { target } from './paths.js';

const port = Number(process.env.PORT ?? 3000);
const cwd = process.cwd();

const handler = new PHPRequestHandler({
  documentRoot: join(cwd, target),
  absoluteUrl: `http://localhost:${port}`,
  maxPhpInstances: 1,
  // Cookies are kept here, not in the browser, because the preview is a
  // cross-site iframe. Everyone who can reach this server shares one session.
  getFileNotFoundAction: () => ({ type: 'internal-redirect', uri: '/index.php' }),
  phpFactory: async () => {
    const php = new PHP(
      await loadNodeRuntime('8.4', { emscriptenOptions: { processId: 1 } })
    );
    php.mkdir(cwd);
    await php.mount(cwd, createNodeFsMountHandler(cwd));
    php.chdir(cwd);
    return php;
  },
});

// WordPress needs its own URL, but on StackBlitz the server only sees
// "localhost". Ask the browser once.
let origin;
const askOrigin = `<!doctype html><meta charset="utf-8"><title>Starting WordPress...</title>
<p>Starting WordPress... If this page does not change, press the reload button of the preview.</p>
<script>
const here = location.pathname + location.search;
location.replace('/__origin?' + new URLSearchParams({ origin: location.origin, to: here }));
</script>`;

createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);

    if (req.url.startsWith('/__origin?')) {
      const query = new URL(req.url, 'http://localhost').searchParams;
      origin = new URL(query.get('origin'));
      console.log(`Preview address: ${origin.origin}`);
      const to = query.get('to') ?? '/';
      return res.writeHead(302, { location: /^\/(?![/\\])/.test(to) ? to : '/' }).end();
    }
    if (!origin && req.method === 'GET' && !/\.\w+($|\?)/.test(req.url.replace('.php', ''))) {
      return res.writeHead(200, { 'content-type': 'text/html' }).end(askOrigin);
    }

    const headers = Object.fromEntries(
      Object.entries(req.headers).map(([k, v]) => [k, String(v)])
    );
    delete headers.cookie;
    headers['x-forwarded-host'] = origin?.host ?? `localhost:${port}`;
    headers['x-forwarded-proto'] = origin?.protocol.slice(0, -1) ?? 'http';

    const started = Date.now();
    const result = await handler.request({
      method: req.method,
      url: req.url,
      headers,
      body: new Uint8Array(body),
    });
    // The preview is an iframe, so WordPress must allow being framed.
    delete result.headers['x-frame-options'];
    delete result.headers['content-security-policy'];
    // WordPress can put Japanese text in headers. Node.js only takes it as raw bytes.
    for (const [name, values] of Object.entries(result.headers)) {
      result.headers[name] = [values].flat().map((value) => Buffer.from(value).toString('latin1'));
    }
    res.writeHead(result.httpStatusCode, result.headers);
    res.end(result.bytes);
    // Log pages but not static files, to show that PHP is working.
    if (!/\.(?!php)\w+($|\?)/.test(req.url)) {
      console.log(`${req.method} ${req.url} ${result.httpStatusCode} ${Date.now() - started}ms`);
    }
    if (result.errors) console.error(result.errors);
  } catch (e) {
    console.error(e);
    res.writeHead(500, { 'content-type': 'text/html; charset=utf-8' });
    res.end(e.response?.bytes ?? 'Internal Server Error');
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
