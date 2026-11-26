const env = require('./config/env');
const db = require('./db/pool');
const { createApp } = require('./app');

const { app, bus } = createApp({ db, env });
const server = app.listen(env.port, () => console.log(`API listening on port ${env.port}`));

function shutdown() {
  server.close(async () => {
    await bus.drain();
    await db.end();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
