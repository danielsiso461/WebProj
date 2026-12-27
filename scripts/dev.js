import { createServer } from 'vite';
import { server } from '../server.js';
server.listen(4173, '127.0.0.1');
const vite = await createServer();
await vite.listen();
vite.printUrls();
