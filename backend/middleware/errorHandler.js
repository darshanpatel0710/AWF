/**
 * Global error handler registered last in Express pipeline.
 * Maps Mongoose ValidationError, duplicate key (11000), and CastError to structured JSON
 * without exposing raw Mongoose objects or stack traces.
 */
const errorHandler = (err, req, res, _next) => {
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages.join('; '),
      errors: messages,
    });
  }

  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || err.keyValue || {})[0];
    const message =
      duplicateField === 'email'
        ? 'Email is already registered.'
        : duplicateField
          ? `Duplicate value for ${duplicateField}.`
          : 'Duplicate key error.';
    return res.status(409).json({
      success: false,
      message,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid ${err.path || 'identifier'} format.`,
    });
  }

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal server error.',
  });
};

module.exports = errorHandler;
