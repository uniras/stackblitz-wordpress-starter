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
const askOrigin = `<!doctype html><script>
fetch('/__origin', { method: 'POST', body: location.origin }).then(() => location.reload());
</script>`;

createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);

    if (req.url === '/__origin' && req.method === 'POST') {
      origin = new URL(body.toString());
      return res.writeHead(204).end();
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

    const result = await handler.request({
      method: req.method,
      url: req.url,
      headers,
      body: new Uint8Array(body),
    });
    // The preview is an iframe, so WordPress must allow being framed.
    delete result.headers['x-frame-options'];
    delete result.headers['content-security-policy'];
    res.writeHead(result.httpStatusCode, result.headers);
    res.end(result.bytes);
    if (result.errors) console.error(result.errors);
  } catch (e) {
    console.error(e);
    res.writeHead(500, { 'content-type': 'text/html; charset=utf-8' });
    res.end(e.response?.bytes ?? 'Internal Server Error');
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
