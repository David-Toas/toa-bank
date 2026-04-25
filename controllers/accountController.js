const Account = require("../models/Account");
const nibss = require("../services/nibssService");

const firstDefined = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== "");

const isAlreadyLinkedError = (message = "") =>
  /already linked to an account/i.test(message);

const extractAccountPayload = (payload) => {
  if (!payload || typeof payload !== "object") {
    return {};
  }

  const nested = [payload.data, payload.account, payload.result].find(
    (value) => value && typeof value === "object"
  );

  return nested || payload;
};

const normalizeRemoteAccount = (payload) => {
  const accountPayload = extractAccountPayload(payload);
  const accountNumber = firstDefined(
    accountPayload.accountNumber,
    accountPayload.accountNo,
    accountPayload.account_number,
    payload?.accountNumber,
    payload?.accountNo,
    payload?.account_number
  );

  if (!accountNumber) {
    return null;
  }

  return {
    accountNumber: String(accountNumber),
    accountName:
      firstDefined(
        accountPayload.accountName,
        accountPayload.name,
        payload?.accountName,
        payload?.name
      ) || null,
    bankCode: firstDefined(
      accountPayload.bankCode,
      accountPayload.bank_code,
      payload?.bankCode,
      payload?.bank_code
    ),
    bankName: firstDefined(
      accountPayload.bankName,
      accountPayload.bank_name,
      payload?.bankName,
      payload?.bank_name
    ),
    balance: Number(
      firstDefined(
        accountPayload.balance,
        accountPayload.accountBalance,
        payload?.balance,
        payload?.accountBalance,
        15000
      )
    ),
  };
};

const findRemoteAccountForCustomer = async (customer) => {
  const allAccounts = await nibss.getAllNibssAccounts();
  const accountList = Array.isArray(allAccounts?.accounts)
    ? allAccounts.accounts
    : Array.isArray(allAccounts?.data?.accounts)
      ? allAccounts.data.accounts
      : Array.isArray(allAccounts?.data)
        ? allAccounts.data
        : Array.isArray(allAccounts)
          ? allAccounts
          : [];

  return (
    accountList.find((account) => {
      const remoteKycType = String(
        firstDefined(account.kycType, account.kyc_type, "")
      ).toLowerCase();
      const remoteKycId = String(
        firstDefined(account.kycID, account.kycId, account.kyc_id, "")
      );

      return remoteKycType === customer.kycType && remoteKycId === customer.kycId;
    }) || null
  );
};

// POST /accounts/create
exports.createAccount = async (req, res, next) => {
  try {
    const customer = req.customer;

    // One account per customer
    const existing = await Account.findOne({ customer: customer._id });
    if (existing) {
      return res.status(400).json({ success: false, message: "You already have an account" });
    }

    // Create account on NIBSS
    let nibssAccount;
    try {
      nibssAccount = await nibss.createNibssAccount({
        kycType: customer.kycType,
        kycID: customer.kycId,
        dob: customer.dob,
      });
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to create account on NIBSS";

      if (isAlreadyLinkedError(msg)) {
        try {
          const remoteAccount = await findRemoteAccountForCustomer(customer);

          if (remoteAccount) {
            nibssAccount = remoteAccount;
          } else {
            return res.status(400).json({ success: false, message: msg });
          }
        } catch (_) {
          return res.status(400).json({ success: false, message: msg });
        }
      } else {
        return res.status(400).json({ success: false, message: msg });
      }
    }

    const normalizedAccount = normalizeRemoteAccount(nibssAccount);

    if (!normalizedAccount?.accountNumber) {
      return res.status(502).json({
        success: false,
        message: "NIBSS account creation response did not include an account number",
      });
    }

    const existingByAccountNumber = await Account.findOne({
      accountNumber: normalizedAccount.accountNumber,
    });

    if (existingByAccountNumber) {
      if (String(existingByAccountNumber.customer) === String(customer._id)) {
        return res.status(200).json({
          success: true,
          message: "Account already synced",
          data: existingByAccountNumber,
        });
      }

      return res.status(400).json({
        success: false,
        message: "Account number already exists for another customer",
      });
    }

    // Save account locally
    const account = await Account.create({
      customer: customer._id,
      accountNumber: normalizedAccount.accountNumber,
      accountName:
        normalizedAccount.accountName || `${customer.firstName} ${customer.lastName}`,
      bankCode: normalizedAccount.bankCode,
      bankName: normalizedAccount.bankName,
      balance: normalizedAccount.balance,
    });

    res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: account,
    });
  } catch (err) {
    next(err);
  }
};

// GET /accounts/me
exports.getMyAccount = async (req, res, next) => {
  try {
    const account = await Account.findOne({ customer: req.customer._id });
    if (!account) {
      return res.status(404).json({ success: false, message: "No account found. Please create one." });
    }

    // Fetch live balance from NIBSS
    try {
      const nibssBalance = await nibss.getBalance(account.accountNumber);
      account.balance = nibssBalance.balance;
      await account.save();
    } catch (_) {
      // If NIBSS fails, return locally stored balance
    }

    res.json({ success: true, data: account });
  } catch (err) {
    next(err);
  }
};

// GET /accounts/balance
exports.getBalance = async (req, res, next) => {
  try {
    const account = await Account.findOne({ customer: req.customer._id });
    if (!account) {
      return res.status(404).json({ success: false, message: "Account not found" });
    }

    const nibssBalance = await nibss.getBalance(account.accountNumber);

    res.json({
      success: true,
      accountNumber: account.accountNumber,
      balance: nibssBalance.balance,
    });
  } catch (err) {
    next(err);
  }
};

// GET /accounts/name-enquiry/:accountNumber
exports.nameEnquiry = async (req, res, next) => {
  try {
    const { accountNumber } = req.params;
    const result = await nibss.nameEnquiry(accountNumber);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};
