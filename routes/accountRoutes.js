const express = require("express");
const router = express.Router();
const { createAccount, getMyAccount, getBalance, nameEnquiry } = require("../controllers/accountController");
const { protect } = require("../middleware/auth");

router.post("/create", protect, createAccount);
router.get("/me", protect, getMyAccount);
router.get("/balance", protect, getBalance);
router.get("/name-enquiry/:accountNumber", protect, nameEnquiry);

module.exports = router;
