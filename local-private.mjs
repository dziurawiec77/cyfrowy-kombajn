import { createServer } from 'node:http';
import { createHandler } from './private-server.mjs';
const port = Number(process.env.PORT || 5174);
createServer(createHandler()).listen(port, '127.0.0.1', () => console.log('Prywatny Kombajn: http://127.0.0.1:' + port));
