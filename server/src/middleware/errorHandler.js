const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Single place that turns any thrown error into a consistent JSON shape:
 *   { success: false, error: { message, details? } }
 * Known error types are mapped to proper status codes; anything unexpected
 * becomes a 500 and its internals are hidden from the client.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let error = err;

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    error = ApiError.badRequest('Validation failed', details);
  } else if (err instanceof mongoose.Error.CastError) {
    error = ApiError.badRequest(`Invalid value for ${err.path}`);
  } else if (err && err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    error = ApiError.conflict(`A record with this ${field} already exists`);
  } else if (err && err.type === 'entity.parse.failed') {
    error = ApiError.badRequest('Request body is not valid JSON');
  }

  const statusCode = error instanceof ApiError ? error.statusCode : 500;
  if (statusCode >= 500 && env.nodeEnv !== 'test') {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message: statusCode >= 500 ? 'Something went wrong on our side' : error.message,
      ...(error.details && { details: error.details }),
    },
  });
}

module.exports = { notFound, errorHandler };
