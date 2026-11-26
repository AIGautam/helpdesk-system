const jwt = require('jsonwebtoken');
const asyncHandler = require('../utils/asyncHandler');
const { unauthorized, forbidden } = require('../utils/errors');

function authenticate({ db, env }) {
  return asyncHandler(async (req, res, next) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthorized();
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      throw unauthorized('Invalid or expired token');
    }
    // Load the user each time so deleted users or role changes apply immediately
    const { rows } = await db.query('SELECT id, name, email, role FROM users WHERE id = $1', [payload.sub]);
    if (!rows[0]) throw unauthorized();
    req.user = rows[0];
    next();
  });
}

const requireRole = (...roles) => (req, res, next) =>
  next(roles.includes(req.user.role) ? undefined : forbidden());

module.exports = { authenticate, requireRole };
