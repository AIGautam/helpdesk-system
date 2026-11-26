const { EVENTS } = require('../utils/constants');

const label = (value) => value.replace('_', ' ');

// Builds the notification text for each event. Events not listed only get logged.
const MESSAGES = {
  [EVENTS.TICKET_CREATED]: ({ ticket }) => `New ticket #${ticket.id}: ${ticket.title}`,
  [EVENTS.TICKET_UPDATED]: ({ ticket }) => `Ticket #${ticket.id} was updated`,
  [EVENTS.STATUS_CHANGED]: ({ ticket, details }) =>
    // "resolved" has its own event and message, so avoid sending two
    details.to === 'resolved' ? null : `Ticket #${ticket.id} is now ${label(details.to)}`,
  [EVENTS.PRIORITY_CHANGED]: ({ ticket, details }) =>
    `Ticket #${ticket.id} priority changed to ${details.to}`,
  [EVENTS.TICKET_RESOLVED]: ({ ticket }) => `Ticket #${ticket.id} has been resolved`,
  [EVENTS.COMMENT_ADDED]: ({ ticket }) => `New comment on ticket #${ticket.id}`,
};

function registerHandlers(bus, db) {
  // Action 1: audit trail
  async function logActivity({ ticket, actor, details = {} }, event) {
    const deleted = event === EVENTS.TICKET_DELETED;
    await db.query(
      `INSERT INTO activity_logs (ticket_id, actor_id, action, details) VALUES ($1, $2, $3, $4)`,
      [deleted ? null : ticket.id, actor.id, event,
        JSON.stringify(deleted ? { ...details, ticketId: ticket.id, title: ticket.title } : details)]
    );
  }

  // Action 2: notify the other side. Admin action -> ticket owner. Owner action -> all admins.
  async function notify(payload, event) {
    const message = MESSAGES[event](payload);
    if (!message) return;
    const { ticket, actor } = payload;
    if (actor.role === 'admin') {
      if (ticket.user_id === actor.id) return;
      await db.query(
        `INSERT INTO notifications (user_id, ticket_id, message) VALUES ($1, $2, $3)`,
        [ticket.user_id, ticket.id, message]
      );
    } else {
      await db.query(
        `INSERT INTO notifications (user_id, ticket_id, message)
         SELECT id, $1::int, $2::varchar FROM users WHERE role = 'admin'`,
        [ticket.id, message]
      );
    }
  }

  Object.values(EVENTS).forEach((event) => bus.subscribe(event, logActivity));
  Object.keys(MESSAGES).forEach((event) => bus.subscribe(event, notify));
}

module.exports = { registerHandlers };
