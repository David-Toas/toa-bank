const mongoose = require("mongoose");

const accountSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      unique: true, // one account per customer
    },
    accountNumber: { type: String, required: true, unique: true },
    accountName: { type: String, required: true },
    bankCode: { type: String, default: process.env.NIBSS_BANK_CODE },
    bankName: { type: String, default: process.env.NIBSS_BANK_NAME },
    balance: { type: Number, default: 15000 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Account", accountSchema);
