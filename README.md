# 🏦 TOA Bank — Digital Banking API

A backend banking system built with Node.js, Express, and MongoDB, integrated with the NibssByPhoenix simulated NIBSS API.

---

## Tech Stack
- Node.js + Express.js
- MongoDB + Mongoose
- JWT Authentication (bcryptjs)
- Axios (NIBSS API integration)

---

## Setup

```bash
git clone <your-repo-url>
cd toa-bank
npm install
cp .env.example .env   # fill in your values
node server.js
```

### .env Variables
```
PORT=3000
MONGO_URI=mongodb://localhost:27017/toa-bank
JWT_SECRET=e211c0e49c82c987a2df626be6913129695855c0f62f1aefeba929c5e28fac80616c59d9c34ec303f67acd34225af62383b220d7fa
0d10473714619a503ed11f

NIBSS_BASE_URL=https://nibssbyphoenix.onrender.com
NIBSS_API_KEY=06585a12c0c750bab3e9c58cc202ee5c
NIBSS_API_SECRET=c9839ae82f49bee1fa404bcc19beb000ad3081ab5e886730dce5eabbecc48a4e
NIBSS_BANK_CODE=170
NIBSS_BANK_NAME=TOA Bank
```

---

## Complete API Flow

### Step 1 — Create a BVN record (test data)
```
POST /kyc/bvn
{
  "bvn": "12345678901",
  "firstName": "John",
  "lastName": "Doe",
  "dob": "2000-01-01",
  "phone": "08012345678"
}
```

### Step 2 — Register a customer (validates BVN/NIN automatically)
```
POST /auth/register
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "password": "password123",
  "phone": "08012345678",
  "kycType": "bvn",
  "kycId": "12345678901",
  "dob": "2000-01-01"
}
```
→ Returns a JWT token. Use it as `Bearer <token>` for all protected routes.

### Step 3 — Create bank account
```
POST /accounts/create
Authorization: Bearer <token>
(no body needed)
```

### Step 4 — Check balance
```
GET /accounts/balance
Authorization: Bearer <token>
```

### Step 5 — Name enquiry (before transfer)
```
GET /accounts/name-enquiry/:accountNumber
Authorization: Bearer <token>
```

### Step 6 — Transfer funds
```
POST /transactions/transfer
Authorization: Bearer <token>
{
  "to": "recipient_account_number",
  "amount": 5000,
  "description": "Payment for services"
}
```

### Step 7 — Check transaction status
```
GET /transactions/status/:transactionId
Authorization: Bearer <token>
```

### Step 8 — View transaction history
```
GET /transactions/history
Authorization: Bearer <token>
```

---

## All Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | No | Register & verify customer |
| POST | `/auth/login` | No | Login, get JWT |
| GET | `/auth/me` | Yes | Get current customer |
| POST | `/accounts/create` | Yes | Create bank account |
| GET | `/accounts/me` | Yes | Get my account details |
| GET | `/accounts/balance` | Yes | Check live balance |
| GET | `/accounts/name-enquiry/:accountNo` | Yes | Name enquiry |
| POST | `/transactions/transfer` | Yes | Send funds |
| GET | `/transactions/history` | Yes | My transactions only |
| GET | `/transactions/status/:id` | Yes | Check transaction status |
| POST | `/kyc/bvn` | No | Insert BVN test record |
| POST | `/kyc/nin` | No | Insert NIN test record |
| POST | `/kyc/validate-bvn` | No | Validate a BVN |
| POST | `/kyc/validate-nin` | No | Validate a NIN |

---

## Security & Data Privacy
- All customer routes are protected with JWT
- Transaction history is **strictly scoped** — customers can only see their own transactions
- Passwords are hashed with bcryptjs
- `.env` and `node_modules` excluded from git
