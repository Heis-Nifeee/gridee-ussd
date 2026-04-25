# 🌿 GRIDEE — 1-Week MVP Roadmap
### Team Task Assignment · Web3Bridge Capstone 2025

> **Notes before we start:**
> - GitHub organisation and all repos are being created by **Ganiyat** (group lead) — Day 1 setup tasks reflect this
> - Smart contracts use **Foundry** (not Hardhat) — `forge`, `cast`, and `anvil` are the tools
> - Stand up every morning, 9am, 15 minutes max — Victor runs it
> - No one pushes directly to `main`. All work goes through pull requests
> - Agree on folder ownership early to avoid merge conflicts (see Quick Reference table at the bottom)

---

## 👥 Team

| Name | Role |
|---|---|
| **Ganiyat** | Group Lead · Full-stack |
| **Victor** | PM · Full-stack · Solidity |
| **Izzy** | Full-stack |
| **Mark David** | Frontend |
| **Nifemi** | Frontend |
| **Ag.baby** | Frontend |

---

## 📅 DAY 1 — MONDAY
### Project Setup & Foundation
> **Goal:** Every person has their environment running and the repo skeleton is in place before anyone writes a single feature line.

---

### Ganiyat — Full-stack (Group Lead)

- Create the repo structure inside the GitHub org:
  - `gridee-contracts` — Foundry smart contracts
  - `gridee-backend` — Node.js + TypeScript API
  - `gridee-bot` — WhatsApp bot
  - `gridee-ussd` — USSD handler
- Set branch protection rules on all repos: no direct pushes to `main`, PRs required
- Initialise the backend project inside `gridee-backend`:
  ```bash
  npm init -y
  npm install express typescript ts-node dotenv pg ioredis axios zod
  npm install --save-dev @types/express @types/node ts-node-dev
  npx tsc --init
  ```
- Set up the folder structure:
  ```
  src/
    routes/
    controllers/
    services/
    models/
    middleware/
    hal/
    templates/
  ```
- Write `docker-compose.yml` to spin up PostgreSQL and Redis locally — every team member runs this with one command so environments are identical:
  ```yaml
  services:
    postgres:
      image: postgres:15
      environment:
        POSTGRES_DB: gridee
        POSTGRES_USER: gridee_user
        POSTGRES_PASSWORD: gridee_pass
      ports:
        - "5432:5432"
    redis:
      image: redis:7
      ports:
        - "6379:6379"
  ```
- Write the database schema migration files (raw SQL using `node-postgres`). Tables needed:
  - `users` — id, name, phone, role (landlord/tenant), wallet\_address, created\_at
  - `properties` — id, landlord\_id, code, label, address, state, flat\_count, status, created\_at
  - `tenants` — id, user\_id, property\_id, status (CONNECTED/DISCONNECTED), created\_at
  - `transactions` — id, tenant\_id, amount\_ngn, grd\_amount, payment\_method, payment\_ref, status, created\_at
  - `notifications` — id, user\_id, channel, message, status, created\_at
- Write `src/db.ts` (PostgreSQL connection pool) and `src/redis.ts` (Redis client)
- Test that both connections boot without errors: `npx ts-node src/db.ts`

---

### Victor — PM · Full-stack · Solidity

- Initialise the Foundry project inside `gridee-contracts`:
  ```bash
  forge init gridee-contracts
  cd gridee-contracts
  forge install OpenZeppelin/openzeppelin-contracts
  ```
- Write the **GrideeToken (ERC-20)** contract at `src/GrideeToken.sol`:
  - Extends OpenZeppelin `ERC20` and `AccessControl`
  - Define `OPERATOR_ROLE = keccak256("OPERATOR_ROLE")`
  - `mint(address to, uint256 amount)` — restricted to `OPERATOR_ROLE`
  - `burn(address from, uint256 amount)` — restricted to `OPERATOR_ROLE`
  - Constructor grants `DEFAULT_ADMIN_ROLE` and `OPERATOR_ROLE` to deployer
- Write the test file at `test/GrideeToken.t.sol`:
  ```solidity
  function test_MintTokens() public { ... }
  function test_BurnTokens() public { ... }
  function test_RevertIfNotOperator() public { ... }
  ```
- Run tests with: `forge test -vv`
- Create the shared Notion or Linear board, add all tasks for the week, assign to team members
- Create `.env.example` in `gridee-backend` with all keys that will be needed:
  ```
  DATABASE_URL=
  REDIS_URL=
  JWT_SECRET=
  FLUTTERWAVE_SECRET_KEY=
  FLUTTERWAVE_WEBHOOK_HASH=
  AFRICAS_TALKING_API_KEY=
  AFRICAS_TALKING_USERNAME=
  WHATSAPP_API_TOKEN=
  WHATSAPP_PHONE_NUMBER_ID=
  CONTRACT_RPC_URL=
  GRIDEE_TOKEN_ADDRESS=
  PROPERTY_REGISTRY_ADDRESS=
  ENERGY_LEDGER_ADDRESS=
  REVENUE_DISTRIBUTOR_ADDRESS=
  WALLET_FACTORY_ADDRESS=
  PLATFORM_WALLET_ADDRESS=
  OPERATOR_PRIVATE_KEY=
  ```

---

### Izzy — Full-stack

- Initialise the WhatsApp bot project inside `gridee-bot`:
  ```bash
  npm init -y
  npm install express axios dotenv typescript
  npm install --save-dev @types/express @types/node ts-node-dev
  ```
- Register for a **360dialog** or **Twilio WhatsApp** sandbox account — do this first, approval can take a few hours
- Build the webhook receiver — a `POST /webhook` endpoint that:
  - Verifies the WhatsApp webhook challenge (GET request with `hub.challenge`)
  - Receives incoming message payloads and logs `{ from, message, timestamp }`
- Write the **session state manager** (`src/session.ts`):
  - Uses Redis to store conversation state per phone number
  - Shape: `{ step: string, role: 'landlord' | 'tenant' | null, data: Record<string, any> }`
  - Expose: `getSession(phone)`, `setSession(phone, state)`, `clearSession(phone)`
- Write the **message dispatcher** (`src/dispatcher.ts`):
  - `handleIncoming(phone, message)` — reads session state, routes to the correct handler function
  - All handler functions are empty stubs for now (e.g. `handleRegisterLandlord`, `handleBuy`, `handleBalance`)
- Write the **WhatsApp sender** (`src/sender.ts`):
  - `sendMessage(phone, text)` — calls the WhatsApp Cloud API `POST /messages` endpoint
- **Test:** send a WhatsApp message to the sandbox number and confirm it appears in your server logs

---

### Nifemi — Frontend (USSD)

- Initialise the USSD project inside `gridee-ussd`:
  ```bash
  npm init -y
  npm install express dotenv typescript
  npm install --save-dev @types/express @types/node ts-node-dev
  ```
- Register on **Africa's Talking**, create a sandbox app, note your API key and username
- Install `ngrok` and expose your local server so Africa's Talking can reach it:
  ```bash
  ngrok http 3001
  # Copy the HTTPS URL → paste into Africa's Talking USSD callback URL field
  ```
- Build the `POST /ussd` endpoint — Africa's Talking sends these fields on every interaction:
  - `sessionId` — unique per dial session
  - `serviceCode` — your USSD short code
  - `phoneNumber` — caller's number
  - `text` — all inputs joined by `*` (e.g. `"1*2000*1"` means user selected 1, then typed 2000, then selected 1)
- Write the **USSD menu router** (`src/router.ts`):
  - Parse `text` by splitting on `*` to get an array of user inputs
  - Based on the array length and values, determine which screen to render
  - Return `CON [message]` to keep the session open, `END [message]` to terminate it
- Render the **landing screen** (when `text` is empty):
  ```
  CON Welcome to Gridee ⚡
  1. Buy Tokens
  2. Check Balance
  3. History
  4. Help
  ```
- **Test:** dial your short code in the Africa's Talking USSD simulator and confirm the landing screen appears

---

### Mark David — Frontend (Templates)

- Create the **message template module** inside `gridee-backend` at `src/templates/`:
  - These are plain TypeScript functions that return formatted WhatsApp message strings
  - Mark owns the copy, tone, and formatting — messages should feel warm and Nigerian, not robotic
- Write these Day 1 templates:
  ```typescript
  welcomeMessage(name: string, role: 'landlord' | 'tenant'): string
  helpLandlord(): string
  helpTenant(): string
  errorGeneric(): string
  sessionExpired(): string
  ```
- Write unit tests for each template (`src/templates/templates.test.ts`) — assert the output string contains expected substrings
- Create `SCREENS.md` in the shared repo: a reference document listing every screen ID and its description so Nifemi, Ag.baby, and Izzy use the same naming convention. Example:
  ```
  LANDLORD_REG_NAME     → "What is your full name?"
  LANDLORD_REG_OTP      → "Enter the OTP sent to your number"
  TENANT_REG_PROP_CODE  → "Enter the Property Code your landlord gave you"
  BUY_AMOUNT            → "How much would you like to spend? (in NGN, e.g. 2000)"
  ```

---

### Ag.baby — Frontend (SMS / OTP)

- Set up the Africa's Talking SMS module inside `gridee-backend`:
  ```bash
  npm install africastalking
  ```
- Write `src/services/smsService.ts`:
  ```typescript
  import AfricasTalking from 'africastalking'
  const AT = AfricasTalking({ apiKey: process.env.AT_API_KEY, username: process.env.AT_USERNAME })
  
  export async function sendSMS(phone: string, message: string): Promise<void>
  ```
- Write `src/services/otpService.ts`:
  ```typescript
  export async function generateOTP(): Promise<string>        // 6-digit random string
  export async function sendOTP(phone: string): Promise<void> // generates, stores in Redis (5-min TTL), sends via SMS
  export async function verifyOTP(phone: string, code: string): Promise<boolean> // checks Redis
  ```
- Redis key format: `otp:{phone}` → value: `{code, attempts: 0}`, TTL: 300 seconds
- Block after 3 failed attempts: if `attempts >= 3`, return false and delete the key
- **Test:** call `sendOTP` manually with your own number and confirm you receive the SMS in the Africa's Talking simulator

---

## 📅 DAY 2 — TUESDAY
### Core Auth & Smart Contracts
> **Goal:** Users can register (landlord + tenant), OTP works end-to-end, and two more contracts are deployed.

---

### Ganiyat — Full-stack

- Build the **landlord registration API**:
  - `POST /api/auth/landlord/register` — body: `{ name, phone }` → validates with Zod, calls `otpService.sendOTP(phone)`, stores pending registration in Redis as `reg:{phone}` with 10-min TTL
  - `POST /api/auth/verify` — body: `{ phone, code }` → calls `otpService.verifyOTP()`, on success: creates user in `users` table, calls `contractService.assignWallet(userId)`, returns signed JWT
- Build the **property registration API**:
  - `POST /api/properties` — auth-gated (JWT middleware), body: `{ address, label, flatCount, state }`
  - Generate Property Code: query the DB for the next sequence number for that state, format as `GRD-{STATE}-{sequence padded to 4 digits}` (e.g. `GRD-LAG-0042`)
  - Call `contractService.registerProperty(code, flatCount)` — store property in DB
  - Return `{ code, label, address }`
- Write Zod validation schemas for all request bodies in `src/schemas/`
- Write JWT middleware in `src/middleware/auth.ts`

---

### Victor — PM · Solidity

- Write **PropertyRegistry.sol** at `src/PropertyRegistry.sol`:
  - `registerProperty(string calldata code, uint256 flatCount)` — stores `owner → properties[]`, checks for duplicate codes, emits `PropertyRegistered(address owner, string code, uint256 flatCount)`
  - `getProperty(string calldata code)` — returns owner, flatCount, active status
  - `deactivateProperty(string calldata code)` — owner only
- Write **WalletFactory.sol** at `src/WalletFactory.sol`:
  - `mapping(uint256 => address) public wallets` — maps internal user ID to wallet address
  - `assignWallet(uint256 userId, address wallet)` — OPERATOR\_ROLE only, emits `WalletAssigned`
  - `getWallet(uint256 userId)` — view function
- Write test files for both contracts in `test/` — cover: happy path, duplicate rejection, access control revert
- Run: `forge test -vv` — all tests must pass before end of day
- Write `src/services/contractService.ts` in the backend:
  - Uses `ethers.js` to call deployed contracts
  - Expose: `mintTokens(address, amount)`, `registerProperty(code, flatCount)`, `assignWallet(userId, address)`, `getBalance(address)`

---

### Izzy — Full-stack (WhatsApp Bot)

- Wire the landlord registration flow into the WhatsApp bot end-to-end, using the APIs Ganiyat built:

  | Session Step | Bot Behaviour |
  |---|---|
  | New user sends any message | Bot replies with role selection: "Welcome to Gridee ⚡ Are you a (1) Landlord or (2) Tenant?" |
  | User sends `1` or `LANDLORD` | Set step → `LANDLORD_REG_NAME`. Reply: "What is your full name?" |
  | User sends their name | Save name to session. Set step → `LANDLORD_REG_PHONE`. Reply: "Enter your phone number for verification." |
  | User sends phone | Call `POST /api/auth/landlord/register`. Set step → `LANDLORD_REG_OTP`. Reply: "Enter the 6-digit OTP sent to your number." |
  | User sends OTP | Call `POST /api/auth/verify`. On success → set step → `LANDLORD_AUTHENTICATED`, store JWT in session. Send welcome message. |

- Handle errors:
  - Wrong OTP → "Incorrect OTP. Try again or type RESEND to get a new one."
  - Expired OTP → "Your OTP has expired. Type RESEND to get a new one."
  - Already registered → "You already have an account. Type HELP to see your options."

---

### Nifemi — Frontend (USSD)

- Build the landlord **registration flow on USSD** — USSD sessions can time out, so use `sessionId` + Redis to persist state across multiple dials:

  ```
  Dial → Role selection → Select Landlord
  → CON Enter your full namejust :
  → [user inputs name, redials]
  → CON Enter your phone number:
  → [user inputs phone]
  → OTP sent via SMS
  → CON Enter the OTP sent to you:
  → [user inputs OTP]
  → END Registration successful! Dial again to add your property.
  ```

- Redis key for USSD multi-dial state: `ussd:reg:{sessionId}` → `{ step, name, phone }`, TTL: 10 minutes
- All terminal screens must start with `END` (Africa's Talking requirement)
- All continuation screens must start with `CON`

---

### Mark David — Frontend (Templates)

- Write all Day 2 templates:
  ```typescript
  otpMessage(code: string): string
  // "Your Gridee OTP is 483920. Valid for 5 minutes. Do not share this code."

  registrationSuccess(name: string, role: 'landlord' | 'tenant'): string
  invalidOTP(): string
  resendOTP(): string
  propertyRegistered(code: string, label: string): string
  // "Property registered! Your code is GRD-LAG-0042. Share it with your tenants."

  alreadyRegistered(): string
  rolePrompt(): string
  ```
- Update `SCREENS.md` with all new screen IDs introduced today

---

### Ag.baby — Frontend

- Build the **tenant registration API** in `gridee-backend`:
  - `POST /api/auth/tenant/register` — body: `{ name, phone, propertyCode }`
  - Validate property code exists and is active in DB
  - Call `otpService.sendOTP(phone)`
  - On OTP verify: create user in `users` table with role `tenant`, create record in `tenants` table linked to property, call `contractService.assignWallet(userId)` to assign custodial wallet
- Wire tenant registration into the WhatsApp bot:
  - Same flow as landlord but includes an extra step: "Enter the Property Code your landlord gave you (e.g. GRD-LAG-0042)"
  - Validate the code before sending OTP — if invalid, reply: "That Property Code wasn't found. Please check with your landlord and try again."
- After tenant registers: call `notificationService` to alert the landlord via WhatsApp: "New tenant [Name] has registered under your property [Code]."

---

## 📅 DAY 3 — WEDNESDAY
### Token Purchase & Payments
> **Goal:** A tenant can buy Gridee tokens. Money moves. Tokens are minted. Revenue is split on-chain.

---

### Ganiyat — Full-stack

- Integrate **Flutterwave** as the payment gateway:
  ```bash
  npm install flutterwave-node-v3
  ```
- Write `src/services/paymentService.ts`:
  - `initiateVirtualAccount(phone, amountNGN, reference)` — creates a Flutterwave virtual bank account for bank transfer; returns `{ accountNumber, bankName, reference, expiresAt }`
  - `initiateMobileMoney(phone, amountNGN, network)` — triggers Flutterwave mobile money charge
- Build the payment endpoints:
  - `POST /api/payments/initiate` — auth-gated, body: `{ amountNGN, method: 'bank_transfer' | 'mobile_money' | 'crypto' }`, calculates GRD equivalent at current rate (store rate in `.env` for MVP: `GRD_PRICE_PER_NGN`), calls appropriate payment method, returns payment instructions + `transactionId`
  - `POST /api/payments/webhook` — receives Flutterwave webhook:
    1. Verify `verif-hash` header against `FLUTTERWAVE_WEBHOOK_HASH` env var — reject if mismatch
    2. Check `data.status === 'successful'`
    3. Look up transaction by `data.tx_ref` in DB
    4. Call `contractService.mintTokens(tenantWallet, grdAmount)`
    5. Update transaction status to `COMPLETED` in DB
    6. Call `notificationService.sendPurchaseConfirmed(tenant, grdAmount, newBalance)`

---

### Victor — PM · Solidity

- Write **EnergyLedger.sol** at `src/EnergyLedger.sol`:
  - `mapping(address => uint256) public balance` — tracks GRD per tenant
  - `credit(address tenant, uint256 amount)` — OPERATOR\_ROLE only, increments balance, emits `Credited`
  - `deduct(address tenant, uint256 amount)` — OPERATOR\_ROLE only, decrements balance (revert if insufficient), emits `Deducted`
  - `getBalance(address tenant)` — public view
- Write **RevenueDistributor.sol** at `src/RevenueDistributor.sol`:
  - State variables: `uint256 public landlordShareBps` (basis points, e.g. 1800 = 18%), `uint256 public platformShareBps` (e.g. 900 = 9%)
  - `distribute(address landlord, address platform, uint256 totalAmount)` — OPERATOR\_ROLE only, calculates shares and transfers accordingly
  - `updateShares(uint256 newLandlordBps, uint256 newPlatformBps)` — DEFAULT\_ADMIN\_ROLE only
  - Emits `RevenueDistributed(landlord, landlordAmount, platform, platformAmount, opsAmount)`
- Write Foundry tests — simulate a ₦2,000 purchase (2,000 GRD units) and assert exact post-distribution balances
- Run: `forge test -vv`

---

### Izzy — Full-stack (WhatsApp Bot)

- Wire the `BUY` command into the WhatsApp bot:

  | Step | Behaviour |
  |---|---|
  | Tenant sends `BUY 2000` | Parse amount. Call `POST /api/payments/initiate`. Set session step → `AWAITING_PAYMENT`. |
  | Bot reply | Send payment instructions using Mark's template (account number, reference, 15-min expiry) |
  | Payment confirmed (webhook fires) | Backend calls notification service → bot pushes confirmed message to tenant's WhatsApp |
  | No webhook after 15 min | Background job detects expired pending transaction → bot sends "Your payment window expired. Type BUY [amount] to try again." |

- Handle the `BUY` command even when `BUY` is sent without an amount — reply: "How much would you like to spend? Reply with the amount in Naira (e.g. BUY 2000)."
- Handle the crypto option: when tenant selects crypto, bot sends the platform's USDT wallet address and the equivalent USDT amount

---

### Nifemi — Frontend (USSD)

- Build the USSD `BUY` flow:
  ```
  Dial → 1. Buy Tokens
  → CON Enter amount in Naira (e.g. 2000):
  → [user enters 2000]
  → CON You're buying 4.5 kWh for ₦2,000
  1. Confirm
  2. Cancel
  → [user selects 1]
  → CON Choose payment method:
  1. Bank Transfer
  2. Mobile Money
  3. Cancel
  → [user selects 1]
  → END Payment instructions sent to your phone via SMS.
  Check your messages and transfer within 15 minutes.
  ```
- Since the USSD session ends here, call `smsService.send(phone, paymentInstructionsMessage)` at the confirmation step — the tenant gets the bank account details via SMS
- When the Flutterwave webhook fires later, send an SMS confirmation: "✅ ₦2,000 received! 4.5 GRD added. New balance: X GRD."

---

### Mark David — Frontend (Templates)

- Write all payment-related templates:
  ```typescript
  paymentInstructionsBankTransfer(accountNumber: string, bankName: string, reference: string, amountNGN: number, expiryMins: number, grdAmount: number): string
  paymentInstructionsMobileMoney(network: string, reference: string, amountNGN: number): string
  paymentInstructionsCrypto(walletAddress: string, amountUSDT: number, reference: string): string
  paymentConfirmed(grdAmount: number, newBalance: number, kwhEquivalent: number): string
  paymentExpired(): string
  paymentFailed(reason: string): string
  purchaseSMSConfirmation(grdAmount: number, newBalance: number): string  // for USSD users
  ```

---

### Ag.baby — Frontend

- Build the USSD `BALANCE` screen:
  ```
  Dial → 2. Check Balance
  → [calls GET /api/tenants/balance]
  → END Your Gridee balance:
  X.X GRD (≈ Y.Y kWh)
  Last topped up: DD/MM/YYYY
  Status: Connected ✅
  ```
- Build the USSD `HISTORY` screen:
  - USSD has a **182-character hard limit** per response — format tightly
  - Show last 5 transactions only
  - Format: `1. ₦2,000 → 4.5GRD (12/04)\n2. ₦1,500 → 3.4GRD (08/04)`
- Build the corresponding WhatsApp `BALANCE` and `HISTORY` command handlers:
  - `BALANCE` → calls `GET /api/tenants/balance`, sends formatted message
  - `HISTORY` → calls `GET /api/tenants/history` (last 10), sends formatted list

---

## 📅 DAY 4 — THURSDAY
### HAL, Consumption Simulation & Landlord Features
> **Goal:** The simulation engine runs. Cut-off and restore loop works. Landlords can view earnings and withdraw.

---

### Ganiyat — Full-stack

- Build the **Hardware Abstraction Layer** (`src/hal/index.ts`) — all functions are exported TypeScript, no HTTP layer:
  ```typescript
  getMeterBalance(tenantId: number): Promise<number>
  // Reads GRD balance from EnergyLedger contract via contractService

  deductConsumption(tenantId: number, kwhUsed: number): Promise<void>
  // Calls contractService.deductTokens(tenantWallet, kwhUsed)

  cutOff(tenantId: number): Promise<void>
  // Sets tenants.status = 'DISCONNECTED' in DB, logs the event

  reconnect(tenantId: number): Promise<void>
  // Sets tenants.status = 'CONNECTED' in DB, logs the event

  getStatus(tenantId: number): Promise<'CONNECTED' | 'DISCONNECTED'>
  // Reads tenants.status from DB

  registerMeter(tenantId: number, deviceId: string): Promise<void>
  // Stores device stub in a meters table — real meters register here in production
  ```
- Add the `meters` table to the DB schema: `id, tenant_id, device_id, registered_at`
- Write a `POST /api/hal/mock-consume` endpoint (internal/dev use only — add an `IS_DEV` guard): manually triggers a consumption deduction for a given `tenantId` and `kwhAmount` — this lets the team demo alerts without waiting an hour

---

### Victor — PM · Solidity

- Morning: full audit of all four contracts so far — check for:
  - Integer overflow (Solidity 0.8+ handles this natively but verify)
  - Re-entrancy in RevenueDistributor (use Checks-Effects-Interactions pattern)
  - Access control gaps (every state-changing function must require a role)
  - Missing event emissions
- Write the complete Foundry test suite — aim for full function coverage:
  ```bash
  forge test -vv --gas-report
  ```
- Deploy all contracts to **Sepolia testnet**:
  ```bash
  forge script script/Deploy.s.sol --rpc-url $SEPOLIA_RPC_URL --broadcast --verify
  ```
- Write `script/Deploy.s.sol` — a Foundry deployment script that deploys all contracts in the correct order and links them (grant OPERATOR\_ROLE on GrideeToken and EnergyLedger to the backend's operator wallet)
- Record all deployed addresses and update `.env.example`
- Afternoon: run the team sync — check all integrations are communicating, unblock anyone stuck

---

### Izzy — Full-stack

- Build the **simulated consumption engine** (`src/jobs/consumptionEngine.ts`):
  ```bash
  npm install node-cron
  ```
  - Runs every hour via cron: `cron.schedule('0 * * * *', runConsumptionCycle)`
  - For each active tenant (`status = 'CONNECTED'`):
    1. Call `HAL.deductConsumption(tenantId, 0.5)` — 0.5 kWh/hour default, configurable via env
    2. Call `HAL.getMeterBalance(tenantId)` — read new balance
    3. If balance < 1 GRD → call `notificationService.sendLowBalanceAlert(tenant, balance)`
    4. If balance ≤ 0 → call `HAL.cutOff(tenantId)` + call `notificationService.sendCutoffNotice(tenant)`
  - Log every cycle: how many tenants processed, how many alerts sent, how many cut-offs executed
- Wire the **reconnect trigger** into the payment webhook (in `paymentService.ts`):
  - After a successful top-up where the previous balance was 0 → call `HAL.reconnect(tenantId)` + `notificationService.sendRestoredNotice(tenant, newBalance)`

---

### Nifemi — Frontend (USSD)

- Build landlord USSD flows:

  **My Properties:**
  ```
  Dial → [Landlord menu]
  1. My Properties
  → Lists property codes + flat counts (if more than 3, show first 3 + "Dial again for more")
  ```

  **View Tenants:**
  ```
  2. View Tenants
  → CON Enter Property Code:
  → END GRD-LAG-0042 | Surulere Block A
  Tenants: 8 of 12 flats occupied
  ```

  **My Earnings:**
  ```
  3. My Earnings
  → END Total earnings: ₦45,200
  GRD-LAG-0042: ₦32,100
  GRD-LAG-0087: ₦13,100
  ```

  **Withdraw:**
  ```
  4. Withdraw
  → CON Enter bank account number:
  → CON Enter bank name:
  → CON Withdraw ₦45,200 to [bank] ****[last 4]?
  1. Confirm  2. Cancel
  → END Withdrawal initiated.
  Funds arrive within 2 hours.
  ```

---

### Mark David — Frontend (Templates)

- Write all alert and landlord templates:
  ```typescript
  lowBalanceAlert(balance: number, kwhLeft: number): string
  // "⚠️ Low Energy Alert! Your balance is below 1 kWh (X GRD left). Type BUY [amount] to top up now."

  cutoffNotice(): string
  // "⚡ Your solar access has been paused — your Gridee balance is empty. Type BUY [amount] to restore power."

  restoredNotice(newBalance: number): string
  // "✅ Power restored! Your solar is back on. New balance: X GRD."

  newTenantJoined(tenantName: string, propertyCode: string): string
  earningsSummary(total: number, breakdown: Array<{code: string, amount: number}>): string
  withdrawalInitiated(amount: number, bankLast4: string): string
  withdrawalConfirmed(amount: number): string
  removedTenant(tenantName: string): string           // sent to landlord
  youHaveBeenRemoved(propertyName: string): string    // sent to evicted tenant
  ```
- Wire all templates to their corresponding `notificationService.send()` calls — confirm with Izzy that every HAL event calls the right template

---

### Ag.baby — Frontend

- Build the landlord WhatsApp command handlers:

  | Command | Handler Behaviour |
  |---|---|
  | `MY PROPERTIES` | Call `GET /api/landlord/properties` → format list with code, label, flat count, active tenant count |
  | `PROPERTY [CODE]` | Call `GET /api/landlord/properties/:code` → show address, flat count, tenant count, solar status |
  | `TENANTS [CODE]` | Call `GET /api/landlord/properties/:code/tenants` → list tenant names and status |
  | `EARNINGS` | Call `GET /api/landlord/earnings` → show total + per-property breakdown |
  | `EARNINGS [CODE]` | Call `GET /api/landlord/earnings/:code` → single property earnings |
  | `WITHDRAW` | Start withdrawal flow → ask for bank details (save on first use) → confirm → call `POST /api/landlord/withdraw` |

---

## 📅 DAY 5 — FRIDAY
### Remaining APIs, Withdrawal & Notification Polish
> **Goal:** Every API is complete. Withdrawal works. Notification system covers every event. No broken flows.

---

### Ganiyat — Full-stack

- Build all remaining landlord APIs:
  ```
  GET  /api/landlord/properties               → all properties for auth'd landlord
  GET  /api/landlord/properties/:code         → single property detail
  GET  /api/landlord/properties/:code/tenants → tenant list
  GET  /api/landlord/earnings                 → total + per-property from RevenueDistributor
  GET  /api/landlord/earnings/:code           → single property earnings
  POST /api/landlord/withdraw                 → initiate payout via Flutterwave transfer API
  POST /api/landlord/properties/:code/remove-tenant → deactivate tenant, set status DISCONNECTED
  ```
- Build all remaining tenant APIs:
  ```
  GET /api/tenants/balance   → on-chain GRD balance + NGN equivalent + estimated hours remaining
  GET /api/tenants/history   → last 10 transactions from DB
  GET /api/tenants/property  → details of the property the tenant is registered under
  ```
- Write `src/services/transferService.ts`:
  - `withdraw(landlordId, amountNGN, bankDetails)` — calls Flutterwave transfer API, records withdrawal in DB, returns transfer reference

---

### Victor — PM · Full-stack

- Morning: full end-to-end lifecycle test using the backend directly (no bot):
  1. Register landlord → create property → register tenant → buy tokens → verify revenue split → landlord earnings → withdraw
  2. Fix any contract ↔ backend integration bugs found
- Write the `HELP` command handler (shared between bot and USSD):
  - Detects user role from session/DB
  - Returns Mark's `helpLandlord()` or `helpTenant()` template
- Write `POST /api/hal/mock-consume` if Ganiyat hasn't already — needed for demo day
- Afternoon: write the **demo script** in Notion/Docs:
  - Step-by-step walkthrough of what will be shown live to judges
  - Assign who operates which device during the demo
  - Target: the live demo takes under 3 minutes

---

### Izzy — Full-stack

- Build the **notification service** as a unified module (`src/services/notificationService.ts`):
  ```typescript
  type Channel = 'whatsapp' | 'sms' | 'both'

  send(phone: string, message: string, channel: Channel): Promise<void>
  // Routes to WhatsApp sender or Africa's Talking SMS or both

  sendLowBalanceAlert(tenant: Tenant, balance: number): Promise<void>
  sendCutoffNotice(tenant: Tenant): Promise<void>
  sendRestoredNotice(tenant: Tenant, newBalance: number): Promise<void>
  sendPurchaseConfirmed(tenant: Tenant, grdAmount: number, newBalance: number): Promise<void>
  sendPaymentFailed(tenant: Tenant, reason: string): Promise<void>
  sendNewTenantAlert(landlord: User, tenantName: string, propertyCode: string): Promise<void>
  sendWithdrawalConfirmed(landlord: User, amount: number): Promise<void>
  ```
- Add a **WhatsApp fallback to SMS**: if the WhatsApp API returns a non-200 response, automatically retry via SMS — log the fallback event
- Store every notification attempt in the `notifications` table with status (`SENT`, `FAILED`, `FALLBACK_SMS`)
- Walk through all 9 notification events from the PRD and confirm every one fires correctly

---

### Nifemi — Frontend (USSD)

- Polish all USSD screens — strict 182-character limit check on every `CON` and `END` response:
  ```bash
  # Quick check — count characters in your response strings
  echo -n "CON Your message here..." | wc -c
  ```
- Add the `REMOVE TENANT` flow for landlords:
  ```
  Landlord menu → 5. Remove Tenant
  → CON Enter Property Code:
  → CON Enter tenant phone number:
  → CON Remove [Name] from [Property]?
  1. Confirm  2. Cancel
  → END Tenant removed. They no longer have solar access.
  ```
- Add the `MY PROPERTY` screen for tenants:
  ```
  Tenant menu → 4. My Property
  → END [Property Label]
  [Address]
  Landlord: [Name]
  Your status: Connected ✅
  ```
- Add the `HELP` screen (role-aware): list numbered commands available to the current user
- Full USSD regression using the Africa's Talking simulator — every flow, start to finish

---

### Mark David — Frontend (Templates)

- Final template audit: check every `notificationService.send()` call in the entire codebase — every one must have a corresponding template function
- Add missing templates if any are found:
  ```typescript
  myPropertyInfo(label: string, address: string, landlordName: string, status: string): string
  tenantRemoved(propertyName: string): string   // to the landlord confirming removal
  ```
- Add a character-count safety wrapper for WhatsApp (4,096-char limit):
  ```typescript
  export function safeMessage(msg: string): string {
    return msg.length > 4096 ? msg.slice(0, 4090) + '...' : msg
  }
  ```
- Final tone review: read every template out loud — they should sound like a helpful, friendly Nigerian product, not a banking robot

---

### Ag.baby — Frontend

- Wire the remaining landlord bot commands: `REMOVE TENANT [PHONE]`, `MY PROPERTY` (tenant side)
- Wire the `HELP` command for both roles
- Write `ADD PROPERTY` WhatsApp flow for landlords:

  | Step | Behaviour |
  |---|---|
  | Landlord sends `ADD PROPERTY` | Set step → `PROP_ADDRESS`. Reply: "Enter the property address (street, area, state):" |
  | User sends address | Save to session. Set step → `PROP_FLAT_COUNT`. Reply: "How many rentable flats/units are in this compound?" |
  | User sends flat count | Save to session. Set step → `PROP_LABEL`. Reply: "Give this property a short name (e.g. Surulere Block A):" |
  | User sends label | Call `POST /api/properties`. Reply with `propertyRegistered(code, label)` template. |

- Full WhatsApp bot regression: every command, both roles — document any broken flows as GitHub issues

---

## 📅 DAY 6 — SATURDAY
### Integration Testing & Bug Fix Day
> **Goal:** The full system works end-to-end as one connected product. Testnet is live. No broken cross-service calls.

---

### Ganiyat — Full-stack

- Fix all backend bugs surfaced during integration testing
- Add **rate limiting** to protect all endpoints:
  ```bash
  npm install express-rate-limit
  ```
  - Auth endpoints (`/api/auth/*`): max 10 requests/minute per IP
  - General endpoints: max 60 requests/minute per IP
- Add **request logging**:
  ```bash
  npm install pino pino-http
  ```
- Enforce a consistent error response format across every endpoint:
  ```json
  { "success": false, "error": { "code": "INVALID_OTP", "message": "The OTP entered is incorrect." } }
  ```
- Write a `GET /api/health` endpoint that returns DB connection status, Redis status, and RPC node reachability — useful for demo day

---

### Victor — PM · Solidity

- Full integration test as a **landlord** (run it yourself, manually):
  1. Register via WhatsApp
  2. Add 2 properties, get codes
  3. Share codes with test numbers
  4. View tenants, check earnings (should be 0 at first)
  5. After tenant top-up: verify earnings increased on-chain
  6. Withdraw earnings
- File a GitHub issue for every bug found — label: `bug`, assign to the relevant person
- Verify all contracts on **Sepolia Etherscan**:
  ```bash
  forge verify-contract $CONTRACT_ADDRESS src/GrideeToken.sol:GrideeToken \
    --chain sepolia --etherscan-api-key $ETHERSCAN_KEY
  ```
- Confirm all deployed addresses and ABIs are documented in `gridee-contracts/deployments/sepolia.json`

---

### Izzy — Full-stack

- Full integration test as a **tenant** (run it yourself, manually):
  1. Register via WhatsApp with a valid property code
  2. Check balance (should be 0)
  3. Buy tokens via bank transfer → confirm payment → check new balance
  4. Call `POST /api/hal/mock-consume` to fast-forward consumption → confirm low-balance alert fires
  5. Continue consuming until cutoff → confirm cutoff notice fires
  6. Top up again → confirm power restored notice fires
- Add **webhook idempotency**: store processed Flutterwave webhook IDs in Redis (`webhook:{txRef}`, TTL 24 hours) — if the same webhook arrives twice, skip processing and return 200 (Flutterwave retries on non-200)
- Verify the webhook signature check is working: send a request with a wrong hash and confirm it returns 401

---

### Nifemi — Frontend (USSD)

- Full USSD regression test — every flow, both roles, using the Africa's Talking simulator
- Fix all bugs found
- Test on a **real Nigerian SIM card** if live mode is available on Africa's Talking — dial the short code on MTN and Airtel and confirm screens render correctly
- Prepare USSD demo assets: screenshots or a short screen recording of the full tenant flow for the pitch

---

### Mark David — Frontend (Templates)

- Send yourself a test WhatsApp message for every single template — confirm they render correctly on Android
- Fix any formatting issues (line breaks, bold text with `*asterisks*`, emoji rendering)
- Final `SCREENS.md` update — make sure every screen in the codebase is documented

---

### Ag.baby — Frontend

- Cross-device WhatsApp test: test the bot on at least two different Android devices
- Test the full onboarding flow with a **brand new phone number** that has never contacted the bot — this is the most important UX test because it catches first-impression bugs
- Film a short screen recording of the full tenant journey: register → buy tokens → check balance → receive low-balance alert — this will be used in the pitch
- File any issues found as GitHub bugs

---

## 📅 DAY 7 — SUNDAY
### Final Polish, Demo Prep & Deployment
> **Goal:** The system is deployed to production. The demo is rehearsed. The team is ready to pitch.

---

### Ganiyat — Full-stack (Group Lead)

- Deploy the backend to **Railway** or **Render**:
  - Add all environment variables via the hosting dashboard
  - Set `NODE_ENV=production`
  - Configure the Flutterwave webhook URL to point to the live server URL
- Run a production smoke test — hit every API endpoint once, confirm 200 responses
- Set up **UptimeRobot** (free tier) on the production URL — paste the `GET /api/health` URL for monitoring
- Confirm the PostgreSQL and Redis production instances are connected and seeded

---

### Victor — PM

- Update all environment variables in the deployed backend to point to Sepolia testnet contract addresses
- Lead the **full team demo rehearsal** — run the demo script end-to-end twice:
  - First run: find anything broken and fix it
  - Second run: time it — the live demo should be under 3 minutes
- Assign roles for demo day: who talks, who operates the phone, who operates the laptop
- Write a one-paragraph **project summary** for the judges: what Gridee is, who it's for, what makes it different — keep it under 100 words

---

### Izzy — Full-stack

- Update the WhatsApp bot webhook URL in the 360dialog/Twilio dashboard to point to the production server
- Send a test message to the live WhatsApp number from a fresh account — confirm the full landlord and tenant flows work in production
- Confirm the cron consumption engine is running in production: check logs after the first hour tick
- Write a one-page **system architecture diagram** in Excalidraw showing how the 4 layers connect (interfaces → backend → blockchain → HAL) — export as PNG for the presentation

---

### Nifemi — Frontend (USSD)

- Update the Africa's Talking USSD callback URL to point to the production server
- Test the USSD flow on the live short code from a real Nigerian SIM
- Prepare USSD demo plan for pitch: either live dial or pre-recorded screen — confirm with Victor which format works best for the venue

---

### Mark David — Frontend (Templates)

- Send yourself a test for every notification in the production environment — confirm templates look correct on the live WhatsApp number
- Write the final version of the `HELP` message for both roles — it must only list commands that actually work in the final build (not planned features)
- Prepare the **WhatsApp bot demo screenshots** — clean, cropped, showing the key moments of the user journey (registration → purchase → balance → alert → restore)

---

### Ag.baby — Frontend

- Film the final screen recording of the complete tenant WhatsApp journey on the production bot
- Help Victor rehearse the demo — play the role of a tenant while Victor narrates
- Ensure the USSD screen recording from Nifemi and the WhatsApp recording are both ready for the presentation slides

---

## ⚡ Quick Reference: Who Owns What

| Domain | Primary Owner | Secondary |
|---|---|---|
| GitHub Org & Repos | Ganiyat | — |
| Smart Contracts (Foundry) | Victor | — |
| Backend APIs & DB | Ganiyat | Izzy |
| WhatsApp Bot Flows | Izzy | Ag.baby |
| USSD Flows | Nifemi | — |
| Message Templates | Mark David | — |
| HAL + Cron Engine | Izzy | Ganiyat |
| Payment Integration | Ganiyat | — |
| SMS / OTP Service | Ag.baby | — |
| Notification Service | Izzy | — |
| PM / Coordination | Victor | — |
| Testnet Deployment | Victor | — |
| Production Deployment | Ganiyat | Izzy |
| Demo Recording | Ag.baby | Nifemi |

---

## 🛠️ Foundry Cheat Sheet

```bash
# Initialise project
forge init gridee-contracts

# Install OpenZeppelin
forge install OpenZeppelin/openzeppelin-contracts

# Compile contracts
forge build

# Run tests (verbose)
forge test -vv

# Run tests with gas report
forge test --gas-report

# Deploy to Sepolia
forge script script/Deploy.s.sol \
  --rpc-url $SEPOLIA_RPC_URL \
  --broadcast \
  --verify

# Verify a contract on Etherscan
forge verify-contract $ADDRESS src/GrideeToken.sol:GrideeToken \
  --chain sepolia \
  --etherscan-api-key $ETHERSCAN_KEY

# Start local node (replaces Hardhat node)
anvil

# Send a transaction from CLI
cast send $CONTRACT_ADDRESS "mint(address,uint256)" \
  $RECIPIENT 1000000000000000000 \
  --private-key $PK \
  --rpc-url http://localhost:8545
```

---

> *Built by the Gridee team · Web3Bridge Capstone 2026*
> *"Power the home. Own the future."*
