const express = require("express");
const router = express.Router();
const { transfer, getTransactionStatus, getHistory } = require("../controllers/transactionController");
const { protect } = require("../middleware/auth");

router.post("/transfer", protect, transfer);
router.get("/history", protect, getHistory);
router.get("/status/:transactionId", protect, getTransactionStatus);

module.exports = router;
