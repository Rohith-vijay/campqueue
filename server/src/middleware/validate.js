const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

// Runs after a chain of express-validator rules and turns failures into one 400.
function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = result.array().map((e) => ({ field: e.path, message: e.msg }));
  return next(ApiError.badRequest('Validation failed', details));
}

module.exports = validate;
