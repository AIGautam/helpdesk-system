const { badRequest } = require('../utils/errors');

// Parses req[source] and stores the clean result in req.valid[source]
module.exports = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(badRequest('Validation failed', details));
  }
  req.valid = { ...req.valid, [source]: result.data };
  next();
};
