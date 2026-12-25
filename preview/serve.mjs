import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files = { '/': ['index.html', 'text/html'], '/main.js': ['dist/main.js', 'text/javascript'] };
createServer(async (request, reply) => {
    const file = files[request.url];
    if (!file) return reply.writeHead(404).end();
    reply.writeHead(200, { 'Content-Type': file[1] }).end(await readFile(new URL(file[0], import.meta.url)));
}).listen(4173, '127.0.0.1', () => console.log('Open http://127.0.0.1:4173'));
