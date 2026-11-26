const { notFound, conflict, forbidden } = require('../utils/errors');
const { EVENTS, TRANSITIONS } = require('../utils/constants');

const SORT_COLUMNS = {
  created_at: 't.created_at',
  updated_at: 't.updated_at',
  priority: `array_position(ARRAY['low','medium','high','urgent'], t.priority::text)`,
  status: `array_position(ARRAY['open','in_progress','resolved','closed'], t.status::text)`,
};

function createTicketService({ db, bus }) {
  // Single place for ticket access control. Other users' tickets return 404,
  // so ticket IDs cannot be probed.
  async function getAccessible(id, user) {
    const { rows } = await db.query(
      `SELECT t.*, u.name AS owner_name, u.email AS owner_email
       FROM tickets t JOIN users u ON u.id = t.user_id WHERE t.id = $1`,
      [id]
    );
    const ticket = rows[0];
    if (!ticket || (user.role !== 'admin' && ticket.user_id !== user.id)) {
      throw notFound('Ticket not found');
    }
    return ticket;
  }

  return {
    getById: getAccessible,

    async list(query, user) {
      const where = [];
      const params = [];
      const add = (clause, value) => {
        params.push(value);
        where.push(clause.replaceAll('?', `$${params.length}`));
      };
      if (user.role !== 'admin') add('t.user_id = ?', user.id);
      for (const key of ['status', 'priority', 'category']) {
        if (query[key]) add(`t.${key} = ?`, query[key]);
      }
      if (query.search) {
        // Escape LIKE wildcards so they are matched literally
        const term = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`;
        add('(t.title ILIKE ? OR t.description ILIKE ?)', term);
      }
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const column = SORT_COLUMNS[query.sortBy] || SORT_COLUMNS.created_at;
      const direction = query.order === 'asc' ? 'ASC' : 'DESC';

      const count = await db.query(`SELECT COUNT(*)::int AS total FROM tickets t ${whereSql}`, params);
      const { rows } = await db.query(
        `SELECT t.*, u.name AS owner_name FROM tickets t JOIN users u ON u.id = t.user_id
         ${whereSql} ORDER BY ${column} ${direction}, t.id ${direction}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, query.limit, (query.page - 1) * query.limit]
      );
      const total = count.rows[0].total;
      return {
        data: rows,
        pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
      };
    },

    async create(input, user) {
      if (user.role === 'admin') throw forbidden('Only users can raise tickets');
      const { rows } = await db.query(
        `INSERT INTO tickets (user_id, title, description, category, priority)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [user.id, input.title, input.description, input.category, input.priority]
      );
      bus.publish(EVENTS.TICKET_CREATED, { ticket: rows[0], actor: user });
      return rows[0];
    },

    // Owner edits the ticket content, only while it is still open
    async update(id, changes, user) {
      const ticket = await getAccessible(id, user);
      if (ticket.user_id !== user.id) throw forbidden('Only the owner can edit ticket details');
      // Keys are whitelisted here as well as by the validator
      const fields = ['title', 'description', 'category', 'priority'].filter((f) => changes[f] !== undefined);
      const sets = fields.map((f, i) => `${f} = $${i + 2}`);
      // status = 'open' in WHERE prevents a race with an admin status change
      const { rows } = await db.query(
        `UPDATE tickets SET ${sets.join(', ')}, updated_at = now()
         WHERE id = $1 AND status = 'open' RETURNING *`,
        [id, ...fields.map((f) => changes[f])]
      );
      if (!rows[0]) throw conflict('Only open tickets can be edited');
      bus.publish(EVENTS.TICKET_UPDATED, { ticket: rows[0], actor: user, details: { fields } });
      return rows[0];
    },

    // Admin changes status and/or priority
    async manage(id, changes, user) {
      if (user.role !== 'admin') throw forbidden();
      const current = await getAccessible(id, user);
      const status = changes.status || current.status;
      const priority = changes.priority || current.priority;
      const statusChanged = status !== current.status;
      const priorityChanged = priority !== current.priority;
      if (statusChanged && !TRANSITIONS[current.status].includes(status)) {
        throw conflict(`Cannot change status from ${current.status} to ${status}`);
      }
      if (!statusChanged && !priorityChanged) return current;

      // Optimistic check: fails if someone else changed the ticket meanwhile
      const { rows } = await db.query(
        `UPDATE tickets SET status = $2::varchar, priority = $3,
           resolved_at = CASE
             WHEN $2::varchar = 'resolved' THEN COALESCE(resolved_at, now())
             WHEN $2::varchar = 'closed' THEN resolved_at
             ELSE NULL END,
           updated_at = now()
         WHERE id = $1 AND status = $4 AND priority = $5 RETURNING *`,
        [id, status, priority, current.status, current.priority]
      );
      const ticket = rows[0];
      if (!ticket) throw conflict('Ticket was changed by someone else. Reload and try again');

      if (statusChanged) {
        bus.publish(EVENTS.STATUS_CHANGED, { ticket, actor: user, details: { from: current.status, to: status } });
        if (status === 'resolved') bus.publish(EVENTS.TICKET_RESOLVED, { ticket, actor: user });
      }
      if (priorityChanged) {
        bus.publish(EVENTS.PRIORITY_CHANGED, { ticket, actor: user, details: { from: current.priority, to: priority } });
      }
      return ticket;
    },

    async remove(id, user) {
      const ticket = await getAccessible(id, user);
      const openOnly = user.role === 'admin' ? '' : `AND status = 'open'`;
      const { rows } = await db.query(`DELETE FROM tickets WHERE id = $1 ${openOnly} RETURNING id`, [id]);
      if (!rows[0]) throw conflict('Only open tickets can be deleted');
      bus.publish(EVENTS.TICKET_DELETED, { ticket, actor: user });
    },

    async listComments(id, user) {
      await getAccessible(id, user);
      const { rows } = await db.query(
        `SELECT c.id, c.body, c.created_at, c.user_id, u.name AS author_name, u.role AS author_role
         FROM comments c JOIN users u ON u.id = c.user_id
         WHERE c.ticket_id = $1 ORDER BY c.created_at, c.id`,
        [id]
      );
      return rows;
    },

    async addComment(id, body, user) {
      const ticket = await getAccessible(id, user);
      if (ticket.status === 'closed' && user.role !== 'admin') {
        throw conflict('This ticket is closed');
      }
      const { rows } = await db.query(
        `INSERT INTO comments (ticket_id, user_id, body) VALUES ($1, $2, $3) RETURNING *`,
        [id, user.id, body]
      );
      bus.publish(EVENTS.COMMENT_ADDED, { ticket, actor: user, details: { commentId: rows[0].id } });
      return rows[0];
    },

    async activity(id, user) {
      await getAccessible(id, user);
      const { rows } = await db.query(
        `SELECT a.id, a.action, a.details, a.created_at, u.name AS actor_name
         FROM activity_logs a LEFT JOIN users u ON u.id = a.actor_id
         WHERE a.ticket_id = $1 ORDER BY a.created_at, a.id`,
        [id]
      );
      return rows;
    },

    async stats(user) {
      const filter = user.role === 'admin' ? '' : 'WHERE user_id = $1';
      const params = user.role === 'admin' ? [] : [user.id];
      const { rows } = await db.query(
        `SELECT status, priority, COUNT(*)::int AS count FROM tickets ${filter} GROUP BY status, priority`,
        params
      );
      const result = { total: 0, byStatus: {}, byPriority: {} };
      for (const r of rows) {
        result.total += r.count;
        result.byStatus[r.status] = (result.byStatus[r.status] || 0) + r.count;
        result.byPriority[r.priority] = (result.byPriority[r.priority] || 0) + r.count;
      }
      return result;
    },
  };
}

module.exports = { createTicketService };
