const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { createRoutes } = require('./routes');
const { createAuthService } = require('./services/authService');
const { createTicketService } = require('./services/ticketService');
const { createNotificationService } = require('./services/notificationService');
const { createEventBus } = require('./events/eventBus');
const { registerHandlers } = require('./events/handlers');
const errorHandler = require('./middleware/errorHandler');

function createApp({ db, env }) {
  const bus = createEventBus();
  registerHandlers(bus, db);

  const app = express();
  app.set('trust proxy', 1); // correct client IP behind a hosting proxy
  app.use(helmet());
  app.use(cors({ origin: env.corsOrigin.split(',') }));
  app.use(express.json({ limit: '50kb' }));

  app.use('/api', createRoutes({
    db,
    env,
    authService: createAuthService({ db, env }),
    ticketService: createTicketService({ db, bus }),
    notificationService: createNotificationService({ db }),
  }));
  app.use('/api', (req, res) => res.status(404).json({ error: { message: 'Route not found' } }));

  // In production the built React app is served by the same server
  const dist = path.join(__dirname, '../../frontend/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return { app, bus };
}

module.exports = { createApp };
