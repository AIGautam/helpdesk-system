const { notFound } = require('../utils/errors');

function createNotificationService({ db }) {
  return {
    async list(user) {
      const { rows } = await db.query(
        `SELECT id, ticket_id, message, is_read, created_at FROM notifications
         WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 50`,
        [user.id]
      );
      return rows;
    },
    async markRead(id, user) {
      const { rows } = await db.query(
        `UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2 RETURNING id, is_read`,
        [id, user.id]
      );
      if (!rows[0]) throw notFound('Notification not found');
      return rows[0];
    },
  };
}

module.exports = { createNotificationService };
