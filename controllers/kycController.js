const nibss = require("../services/nibssService");

// POST /kyc/bvn
exports.insertBvn = async (req, res, next) => {
  try {
    const result = await nibss.insertBvn(req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

// POST /kyc/nin
exports.insertNin = async (req, res, next) => {
  try {
    const result = await nibss.insertNin(req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

// POST /kyc/validate-bvn
exports.validateBvn = async (req, res, next) => {
  try {
    const { bvn } = req.body;
    const result = await nibss.validateBvn(bvn);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

// POST /kyc/validate-nin
exports.validateNin = async (req, res, next) => {
  try {
    const { nin } = req.body;
    const result = await nibss.validateNin(nin);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};
