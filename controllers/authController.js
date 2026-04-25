const jwt = require("jsonwebtoken");
const Customer = require("../models/Customer");
const nibss = require("../services/nibssService");

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });

const hasOwn = (obj, key) =>
  Object.prototype.hasOwnProperty.call(obj, key);

const normalizeDate = (value) => {
  if (!value) {
    return null;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoMatch) {
      return isoMatch[1];
    }
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString().slice(0, 10);
};

const extractKycDob = (payload) => {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const dobKeys = ["dob", "dateOfBirth", "birthDate"];

  for (const key of dobKeys) {
    const normalized = normalizeDate(payload[key]);
    if (normalized) {
      return normalized;
    }
  }

  for (const value of Object.values(payload)) {
    if (value && typeof value === "object") {
      const nestedDob = extractKycDob(value);
      if (nestedDob) {
        return nestedDob;
      }
    }
  }

  return null;
};

const extractNestedValue = (payload, keys) => {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  for (const key of keys) {
    if (hasOwn(payload, key) && payload[key] !== undefined && payload[key] !== null) {
      return payload[key];
    }
  }

  for (const value of Object.values(payload)) {
    if (value && typeof value === "object") {
      const nestedValue = extractNestedValue(value, keys);
      if (nestedValue !== null) {
        return nestedValue;
      }
    }
  }

  return null;
};

// POST /auth/register
exports.register = async (req, res, next) => {
  try {
    const { firstName, lastName, email, password, phone, kycType, kycId, dob } =
      req.body;

    if (
      !firstName ||
      !lastName ||
      !email ||
      !password ||
      !phone ||
      !kycType ||
      !kycId ||
      !dob
    ) {
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" });
    }

    if (!["bvn", "nin"].includes(kycType.toLowerCase())) {
      return res
        .status(400)
        .json({ success: false, message: "kycType must be 'bvn' or 'nin'" });
    }

    // Check if email already exists
    const existing = await Customer.findOne({ email });
    if (existing) {
      return res
        .status(400)
        .json({ success: false, message: "Email already registered" });
    }

    // Check if BVN/NIN already used
    const kycExists = await Customer.findOne({ kycId });
    if (kycExists) {
      return res
        .status(400)
        .json({
          success: false,
          message: `This ${kycType.toUpperCase()} is already linked to an account`,
        });
    }

    // Validate identity with NIBSS
    let nibssValidation;
    try {
      if (kycType.toLowerCase() === "bvn") {
        nibssValidation = await nibss.validateBvn(kycId);
      } else {
        nibssValidation = await nibss.validateNin(kycId);
      }
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: `${kycType.toUpperCase()} validation failed. Make sure it exists in the NIBSS system.`,
      });
    }

    // Handle nested NIBSS response structure
    const verifiedId = extractNestedValue(nibssValidation, [kycType.toLowerCase(), "bvn", "nin"]);
    const verifiedMessage =
      typeof nibssValidation?.message === "string" ? nibssValidation.message : "";
    const isValid =
      Boolean(nibssValidation.success) ||
      Boolean(nibssValidation.valid) ||
      Boolean(verifiedId) ||
      /verified/i.test(verifiedMessage);

    if (!isValid) {
      return res
        .status(400)
        .json({ success: false, message: `Invalid ${kycType.toUpperCase()}` });
    }

    const normalizedDob = normalizeDate(dob);
    const kycDob = extractKycDob(nibssValidation);

    if (!normalizedDob) {
      return res
        .status(400)
        .json({ success: false, message: "dob must be a valid date" });
    }

    if (kycDob && normalizedDob !== kycDob) {
      return res.status(400).json({
        success: false,
        message: `${kycType.toUpperCase()} and DOB do not match`,
      });
    }

    // Create customer in MongoDB
    const customer = await Customer.create({
      firstName,
      lastName,
      email,
      password,
      phone,
      kycType: kycType.toLowerCase(),
      kycId,
      dob: normalizedDob,
      isVerified: true,
    });

    const token = generateToken(customer._id);

    res.status(201).json({
      success: true,
      message: "Registration successful",
      token,
      customer: {
        id: customer._id,
        firstName: customer.firstName,
        lastName: customer.lastName,
        email: customer.email,
        isVerified: customer.isVerified,
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Email and password are required" });
    }

    const customer = await Customer.findOne({ email });
    if (!customer || !(await customer.matchPassword(password))) {
      return res
        .status(401)
        .json({ success: false, message: "Invalid email or password" });
    }

    const token = generateToken(customer._id);

    res.json({
      success: true,
      token,
      customer: {
        id: customer._id,
        firstName: customer.firstName,
        lastName: customer.lastName,
        email: customer.email,
        isVerified: customer.isVerified,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /auth/me
exports.getMe = async (req, res) => {
  res.json({ success: true, data: req.customer });
};
