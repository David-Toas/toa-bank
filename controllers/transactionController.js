const Account = require("../models/Account");
const Transaction = require("../models/Transaction");
const nibss = require("../services/nibssService");

const firstDefined = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== "");

const extractTransactionPayload = (payload) => {
  if (!payload || typeof payload !== "object") {
    return {};
  }

  const nested = [payload.data, payload.response, payload.result, payload.transaction].find(
    (value) => value && typeof value === "object"
  );

  return nested || payload;
};

const normalizeStatus = (value) => {
  if (!value) {
    return null;
  }

  const normalized = String(value).toUpperCase();
  return ["SUCCESS", "FAILED", "PENDING"].includes(normalized) ? normalized : null;
};

const normalizeTransferResult = (payload) => {
  const transactionPayload = extractTransactionPayload(payload);

  return {
    transactionId: firstDefined(
      transactionPayload.transactionId,
      transactionPayload.transactionID,
      transactionPayload.transferId,
      transactionPayload.transferID,
      transactionPayload.reference,
      transactionPayload.referenceId,
      transactionPayload.transactionRef,
      transactionPayload.sessionId,
      transactionPayload.id,
      payload?.transactionId,
      payload?.transactionID,
      payload?.transferId,
      payload?.transferID,
      payload?.reference,
      payload?.referenceId,
      payload?.transactionRef,
      payload?.sessionId,
      payload?.id
    ),
    status:
      normalizeStatus(
        firstDefined(
          transactionPayload.status,
          transactionPayload.transactionStatus,
          transactionPayload.state,
          payload?.status,
          payload?.transactionStatus,
          payload?.state
        )
      ) || "SUCCESS",
  };
};

// POST /transactions/transfer
exports.transfer = async (req, res, next) => {
  try {
    const { to, amount, description } = req.body;

    if (!to || !amount) {
      return res.status(400).json({ success: false, message: "to and amount are required" });
    }

    if (Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: "Amount must be greater than 0" });
    }

    // Get sender's account
    const senderAccount = await Account.findOne({ customer: req.customer._id });
    if (!senderAccount) {
      return res.status(404).json({ success: false, message: "Sender account not found" });
    }

    if (senderAccount.accountNumber === to) {
      return res.status(400).json({ success: false, message: "Cannot transfer to your own account" });
    }

    // Name enquiry first (verify recipient exists)
    try {
      await nibss.nameEnquiry(to);
    } catch (err) {
      return res.status(404).json({ success: false, message: "Recipient account not found" });
    }

    // Initiate transfer via NIBSS
    let nibssResult;
    try {
      nibssResult = await nibss.initiateTransfer({
        from: senderAccount.accountNumber,
        to,
        amount: String(amount),
      });
    } catch (err) {
      const msg = err.response?.data?.message || "Transfer failed";
      return res.status(400).json({ success: false, message: msg });
    }

    const normalizedTransfer = normalizeTransferResult(nibssResult);

    try {
      const liveBalance = await nibss.getBalance(senderAccount.accountNumber);
      senderAccount.balance = Number(firstDefined(liveBalance.balance, senderAccount.balance));
    } catch (_) {
      senderAccount.balance -= Number(amount);
    }

    if (!normalizedTransfer.transactionId) {
      await senderAccount.save();
      return res.status(502).json({
        success: false,
        message: "Transfer completed on NIBSS but the response did not include a transaction ID",
      });
    }

    // Save transaction to local DB so only this customer sees it
    const transaction = await Transaction.create({
      customer: req.customer._id,
      transactionId: String(normalizedTransfer.transactionId),
      type: "DEBIT",
      amount: Number(amount),
      from: senderAccount.accountNumber,
      to,
      status: normalizedTransfer.status,
      description: description || "Fund Transfer",
    });

    await senderAccount.save();

    res.json({
      success: true,
      message: "Transfer successful",
      data: {
        transactionId: transaction.transactionId,
        amount: transaction.amount,
        from: transaction.from,
        to: transaction.to,
        status: transaction.status,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /transactions/status/:transactionId
exports.getTransactionStatus = async (req, res, next) => {
  try {
    const { transactionId } = req.params;

    // Check it belongs to this customer
    const transaction = await Transaction.findOne({
      transactionId,
      customer: req.customer._id,
    });

    if (!transaction) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }

    // Get live status from NIBSS
    const nibssStatus = await nibss.getTransactionStatus(transactionId);
    const normalizedStatus =
      normalizeTransferResult(nibssStatus).status || transaction.status;

    // Update local record if status changed
    if (normalizedStatus !== transaction.status) {
      transaction.status = normalizedStatus;
      await transaction.save();
    }

    res.json({ success: true, data: nibssStatus });
  } catch (err) {
    next(err);
  }
};

// GET /transactions/history
// Only returns this customer's transactions
exports.getHistory = async (req, res, next) => {
  try {
    const transactions = await Transaction.find({ customer: req.customer._id })
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: transactions.length,
      data: transactions,
    });
  } catch (err) {
    next(err);
  }
};
