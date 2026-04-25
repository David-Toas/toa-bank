const errorHandler = (err, req, res, next) => {
  console.error(err);

  let statusCode = err.statusCode || 500;
  let message = err.message || "Server Error";

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    message = `${field} already exists`;
    statusCode = 400;
  }

  if (err.name === "ValidationError") {
    message = Object.values(err.errors).map((e) => e.message).join(", ");
    statusCode = 400;
  }

  if (err.name === "CastError") {
    message = `Invalid ID`;
    statusCode = 400;
  }

  // Axios/NIBSS errors
  if (err.response) {
    message = err.response.data?.message || "External API error";
    statusCode = err.response.status || 500;
  }

  res.status(statusCode).json({ success: false, message });
};

module.exports = errorHandler;
