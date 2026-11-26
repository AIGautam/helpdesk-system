const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { conflict, unauthorized } = require('../utils/errors');

// Compared against when the email is unknown, so response time does not reveal accounts
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

function createAuthService({ db, env }) {
  const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });
  const session = (user) => ({
    user: publicUser(user),
    token: jwt.sign({}, env.jwtSecret, {
      subject: String(user.id),
      expiresIn: env.jwtExpiresIn,
      algorithm: 'HS256',
    }),
  });

  return {
    async register({ name, email, password }) {
      const hash = await bcrypt.hash(password, 12);
      // Role is never taken from the request
      const { rows } = await db.query(
        `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
         ON CONFLICT (email) DO NOTHING RETURNING *`,
        [name, email, hash]
      );
      if (!rows[0]) throw conflict('Email is already registered');
      return session(rows[0]);
    },

    async login({ email, password }) {
      const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
      const ok = await bcrypt.compare(password, rows[0]?.password_hash || DUMMY_HASH);
      if (!rows[0] || !ok) throw unauthorized('Invalid email or password');
      return session(rows[0]);
    },
  };
}

module.exports = { createAuthService };
