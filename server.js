require("dotenv").config();
const express = require("express");
const connectDB = require("./config/db");
const errorHandler = require("./middleware/errorHandler");

const authRoutes = require("./routes/authRoutes");
const accountRoutes = require("./routes/accountRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const kycRoutes = require("./routes/kycRoutes");

connectDB();

const app = express();
app.use(express.json());

// Health check
app.get("/", (req, res) => {
  res.json({
    message: "TOA Bank API is running 🏦",
    bank: process.env.NIBSS_BANK_NAME,
    bankCode: process.env.NIBSS_BANK_CODE,
  });
});

// Routes
app.use("/auth", authRoutes);
app.use("/accounts", accountRoutes);
app.use("/transactions", transactionRoutes);
app.use("/kyc", kycRoutes);

// 404
app.use((req, res) => {
  res
    .status(404)
    .json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// Error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5050;
app.listen(PORT, () => console.log(`TOA Bank API running on port ${PORT} 🏦`));

module.exports = app;
