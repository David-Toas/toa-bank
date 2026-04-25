const express = require("express");
const router = express.Router();
const { insertBvn, insertNin, validateBvn, validateNin } = require("../controllers/kycController");

// No auth needed for these (as per NIBSS docs)
router.post("/bvn", insertBvn);
router.post("/nin", insertNin);
router.post("/validate-bvn", validateBvn);
router.post("/validate-nin", validateNin);

module.exports = router;
