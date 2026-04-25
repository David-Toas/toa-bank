const axios = require("axios");

const BASE_URL = process.env.NIBSS_BASE_URL;

let nibssToken = null;
let tokenExpiry = null;

// Auto-login to NIBSS and cache the token
const getNibssToken = async () => {
  // Reuse token if still valid (with 60s buffer)
  if (nibssToken && tokenExpiry && Date.now() < tokenExpiry - 60000) {
    return nibssToken;
  }

  const res = await axios.post(`${BASE_URL}/api/auth/token`, {
    apiKey: process.env.NIBSS_API_KEY,
    apiSecret: process.env.NIBSS_API_SECRET,
  });

  nibssToken = res.data.token;
  // JWT expires in 1 hour
  tokenExpiry = Date.now() + 60 * 60 * 1000;
  return nibssToken;
};

const nibssRequest = async (method, url, data = null) => {
  const token = await getNibssToken();
  const config = {
    method,
    url: `${BASE_URL}${url}`,
    headers: { Authorization: `Bearer ${token}` },
  };
  if (data) config.data = data;
  const res = await axios(config);
  return res.data;
};

// BVN
// BVN — no auth required
exports.insertBvn = (body) =>
  axios.post(`${BASE_URL}/api/insertBvn`, body).then((r) => r.data);
exports.validateBvn = (bvn) =>
  axios.post(`${BASE_URL}/api/validateBvn`, { bvn }).then((r) => r.data);

// NIN — no auth required
exports.insertNin = (body) =>
  axios.post(`${BASE_URL}/api/insertNin`, body).then((r) => r.data);
exports.validateNin = (nin) =>
  axios.post(`${BASE_URL}/api/validateNin`, { nin }).then((r) => r.data);

// Account
exports.createNibssAccount = (body) =>
  nibssRequest("post", "/api/account/create", body);
exports.nameEnquiry = (accountNumber) =>
  nibssRequest("get", `/api/account/name-enquiry/${accountNumber}`);
exports.getBalance = (accountNumber) =>
  nibssRequest("get", `/api/account/balance/${accountNumber}`);
exports.getAllNibssAccounts = () => nibssRequest("get", "/api/accounts");

// Transfer
exports.initiateTransfer = (body) =>
  nibssRequest("post", "/api/transfer", body);
exports.getTransactionStatus = (transactionId) =>
  nibssRequest("get", `/api/transaction/${transactionId}`);
