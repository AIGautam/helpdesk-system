const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const s = require('../validators/schemas');
const validate = require('../middleware/validate');
const h = require('../utils/asyncHandler');
const { authenticate, requireRole } = require('../middleware/auth');

function createRoutes({ db, env, authService, ticketService, notificationService }) {
  const api = Router();
  const auth = authenticate({ db, env });
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 50,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { message: 'Too many attempts. Try again later' } },
  });
  const id = validate(s.idParam, 'params');

  api.get('/health', (req, res) => res.json({ status: 'ok' }));

  api.post('/auth/register', limiter, validate(s.register), h(async (req, res) =>
    res.status(201).json(await authService.register(req.valid.body))));
  api.post('/auth/login', limiter, validate(s.login), h(async (req, res) =>
    res.json(await authService.login(req.valid.body))));
  api.get('/auth/me', auth, (req, res) => res.json({ user: req.user }));

  const tickets = Router();
  tickets.use(auth);
  tickets.get('/', validate(s.listTickets, 'query'), h(async (req, res) =>
    res.json(await ticketService.list(req.valid.query, req.user))));
  tickets.post('/', requireRole('user'), validate(s.createTicket), h(async (req, res) =>
    res.status(201).json({ data: await ticketService.create(req.valid.body, req.user) })));
  tickets.get('/stats', h(async (req, res) =>
    res.json({ data: await ticketService.stats(req.user) })));
  tickets.get('/:id', id, h(async (req, res) =>
    res.json({ data: await ticketService.getById(req.valid.params.id, req.user) })));
  tickets.patch('/:id', requireRole('user'), id, validate(s.updateTicket), h(async (req, res) =>
    res.json({ data: await ticketService.update(req.valid.params.id, req.valid.body, req.user) })));
  tickets.patch('/:id/manage', requireRole('admin'), id, validate(s.adminUpdate), h(async (req, res) =>
    res.json({ data: await ticketService.manage(req.valid.params.id, req.valid.body, req.user) })));
  tickets.delete('/:id', id, h(async (req, res) => {
    await ticketService.remove(req.valid.params.id, req.user);
    res.status(204).end();
  }));
  tickets.get('/:id/comments', id, h(async (req, res) =>
    res.json({ data: await ticketService.listComments(req.valid.params.id, req.user) })));
  tickets.post('/:id/comments', id, validate(s.comment), h(async (req, res) =>
    res.status(201).json({ data: await ticketService.addComment(req.valid.params.id, req.valid.body.body, req.user) })));
  tickets.get('/:id/activity', id, h(async (req, res) =>
    res.json({ data: await ticketService.activity(req.valid.params.id, req.user) })));
  api.use('/tickets', tickets);

  api.get('/notifications', auth, h(async (req, res) =>
    res.json({ data: await notificationService.list(req.user) })));
  api.patch('/notifications/:id/read', auth, id, h(async (req, res) =>
    res.json({ data: await notificationService.markRead(req.valid.params.id, req.user) })));

  return api;
}

module.exports = { createRoutes };
