const test = require('node:test');
const assert = require('node:assert');
const { createTicketService } = require('../src/services/ticketService');
const { createEventBus } = require('../src/events/eventBus');
const { EVENTS } = require('../src/utils/constants');

const owner = { id: 1, role: 'user' };
const stranger = { id: 2, role: 'user' };
const admin = { id: 3, role: 'admin' };

// Fake database: reads return `ticket`, writes return the ticket merged with new values
function setup(overrides = {}) {
  const ticket = { id: 10, user_id: 1, title: 'Printer', status: 'open', priority: 'low', ...overrides };
  const events = [];
  const db = {
    async query(sql, params) {
      if (sql.trim().startsWith('UPDATE')) return { rows: [{ ...ticket, status: params[1] }] };
      return { rows: [ticket] };
    },
  };
  const bus = { publish: (name) => events.push(name) };
  return { service: createTicketService({ db, bus }), events };
}

test('owner can read their ticket', async () => {
  assert.equal((await setup().service.getById(10, owner)).id, 10);
});

test("another user gets 404 for someone else's ticket", async () => {
  await assert.rejects(setup().service.getById(10, stranger), { status: 404 });
});

test('a normal user cannot change status', async () => {
  await assert.rejects(setup().service.manage(10, { status: 'resolved' }, owner), { status: 403 });
});

test('resolving publishes status changed and resolved events', async () => {
  const { service, events } = setup();
  await service.manage(10, { status: 'resolved' }, admin);
  assert.deepEqual(events, [EVENTS.STATUS_CHANGED, EVENTS.TICKET_RESOLVED]);
});

test('invalid status transition is rejected', async () => {
  const { service, events } = setup({ status: 'closed' });
  await assert.rejects(service.manage(10, { status: 'resolved' }, admin), { status: 409 });
  assert.equal(events.length, 0);
});

test('user cannot comment on a closed ticket', async () => {
  await assert.rejects(setup({ status: 'closed' }).service.addComment(10, 'hi', owner), { status: 409 });
});

test('a failing event handler does not throw to the publisher', async () => {
  const errors = [];
  const bus = createEventBus({ error: (m) => errors.push(m) });
  bus.subscribe('x', () => { throw new Error('boom'); });
  bus.publish('x', {});
  await bus.drain();
  assert.match(errors[0], /boom/);
});
