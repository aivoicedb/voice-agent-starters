import { createServer, readConfig } from './server.mjs';

let config;
try {
  config = readConfig();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const port = Number(process.env.PORT) || 8080;
const server = createServer(config).listen(port, () => {
  console.log(`Listening on port ${port}. Point your Twilio number's voice webhook at ${config.publicOrigin}/voice (HTTP POST).`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close();
    server.endCalls();
    setTimeout(() => process.exit(0), 3000).unref();
  });
}
