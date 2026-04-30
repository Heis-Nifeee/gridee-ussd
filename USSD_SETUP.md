# USSD Setup

This project contains the Gridee USSD handler for Africa's Talking, built with Express and TypeScript.

## Install dependencies

```bash
npm install
```

## Environment variables

Set these values in your local `.env` file:

```env
PORT=3001
DB_HOST=localhost
DB_PORT=5433
DB_USER=gridee_user
DB_PASSWORD=gridee_pass
DB_NAME=gridee
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_URL=redis://127.0.0.1:6379
BACKEND_API_BASE_URL=http://127.0.0.1:3000
KWH_PER_NAIRA=0.00225
AT_USERNAME=sandbox
AT_API_KEY=
AT_SMS_SENDER_ID=
AT_SENDER_ID=
AT_SMS_URL=https://api.sandbox.africastalking.com/version1/messaging
```

## Start the development server

```bash
npm run dev
```

The server listens on `http://localhost:3001` by default.

## Expose the local server with ngrok

```bash
ngrok http 3001
```

Copy the HTTPS forwarding URL and set your Africa's Talking callback URL to:

```text
https://YOUR-NGROK-URL/ussd
```

## Africa's Talking request fields

Each request to `POST /ussd` contains:

- `sessionId`
- `serviceCode`
- `phoneNumber`
- `text`

The `text` field contains all user inputs joined by `*`.

Examples:

- `""` -> first screen
- `"1"` -> user selected Buy Tokens
- `"1*2000"` -> user selected Buy Tokens, then entered 2000
- `"2*Jane Doe*+2348000000000*123456"` -> landlord registration flow inputs
- `"4*2*GRD-LAG-0042"` -> landlord menu -> view tenants

## Current menu behavior

Landing screen:

```text
CON Welcome to Gridee
1. Buy Tokens
2. Register as Landlord
3. Register as Tenant
4. Landlord Menu
5. My Property
6. Help
```

## Implemented flows

### Buy flow

```text
Dial -> 1. Buy Tokens
-> CON Enter amount in Naira (e.g. 2000):
-> CON You're buying X.X kWh for NGN 2,000
   1. Confirm
   2. Cancel
-> CON Choose payment method:
   1. Bank Transfer
   2. Mobile Money
   3. Cancel
-> END Payment instructions sent to your phone via SMS.
   Check your messages and transfer within 15 minutes.
```

### Landlord registration flow

```text
Dial -> 2. Register as Landlord
-> CON Enter your full name:
-> CON Enter your phone number:
-> CON Enter the OTP sent to you:
-> END Registration successful! Dial again to add your property.
```

### Landlord self-service menu

```text
Dial -> 4. Landlord Menu
1. My Properties
2. View Tenants
3. My Earnings
4. Withdraw
5. Remove Tenant
6. Help
```

Sub-flows:

- `My Properties` -> lists up to 3 properties and shows flat / tenant counts
- `View Tenants` -> asks for property code and returns occupancy summary
- `My Earnings` -> returns total earnings and up to 2 property breakdowns
- `Withdraw` -> asks for account number and bank name, then confirms withdrawal
- `Remove Tenant` -> asks for property code and tenant phone, then confirms removal
- `Help` -> returns landlord help text

### Tenant self-service

```text
Dial -> 5. My Property
-> END [Property Label]
   [Address]
   Landlord: [Name]
   Your status: [Status]
```

### Help

```text
Dial -> 6. Help
-> END role-specific help text
```

### Tenant registration

Tenant registration is not implemented yet. Selecting option `3` returns:

```text
END Tenant registration is not available yet.
```

## Response limits

USSD responses are trimmed to a 182-character maximum before being returned to Africa's Talking.

## Redis-backed session state

USSD state is stored in Redis with a 10-minute TTL using the key pattern:

```text
ussd:reg:{sessionId}
```

Tracked state includes the current step, role, and any in-progress fields required by the buy, landlord, and tenant menu flows.

## Backend endpoints expected by the USSD service

The USSD service depends on these backend endpoints:

- `POST /api/auth/landlord/register`
- `POST /api/auth/verify`
- `POST /api/payments/initiate`
- `GET /api/landlord/properties`
- `GET /api/landlord/properties/:code/tenants`
- `GET /api/landlord/earnings`
- `POST /api/landlord/withdraw`
- `POST /api/landlord/properties/:code/remove-tenant`
- `GET /api/tenants/property`

## Local test

PowerShell:

```powershell
Invoke-WebRequest -UseBasicParsing -Method Post `
  -Uri 'http://127.0.0.1:3001/ussd' `
  -Body @{
    sessionId = 'test123'
    serviceCode = '*384#'
    phoneNumber = '+2348000000000'
    text = ''
  } | Select-Object -ExpandProperty Content
```

Expected response:

```text
CON Welcome to Gridee
1. Buy Tokens
2. Register as Landlord
3. Register as Tenant
4. Landlord Menu
5. My Property
6. Help
```

## Suggested manual test paths

Buy flow:

```text
text = ""
text = "1"
text = "1*2000"
text = "1*2000*1"
text = "1*2000*1*1"
```

Landlord registration flow:

```text
text = ""
text = "2"
text = "2*Jane Doe"
text = "2*Jane Doe*+2348000000000"
text = "2*Jane Doe*+2348000000000*123456"
```

Landlord properties:

```text
text = ""
text = "4"
text = "4*1"
```

Landlord view tenants:

```text
text = ""
text = "4"
text = "4*2"
text = "4*2*GRD-LAG-0042"
```

Landlord earnings:

```text
text = ""
text = "4"
text = "4*3"
```

Landlord withdraw:

```text
text = ""
text = "4"
text = "4*4"
text = "4*4*0123456789"
text = "4*4*0123456789*Access Bank"
text = "4*4*0123456789*Access Bank*1"
```

Landlord remove tenant:

```text
text = ""
text = "4"
text = "4*5"
text = "4*5*GRD-LAG-0042"
text = "4*5*GRD-LAG-0042*+2348000000000"
text = "4*5*GRD-LAG-0042*+2348000000000*1"
```

Tenant my property:

```text
text = ""
text = "5"
```

Help:

```text
text = ""
text = "6"
```

## Day 6-7 regression checklist

- Confirm the landing screen renders on Africa's Talking
- Confirm the buy flow works from start to SMS handoff
- Confirm landlord registration reaches OTP verification
- Confirm landlord menu paths return final screens without extra "loading" steps
- Confirm tenant `My Property` returns in one round-trip
- Confirm `Help` returns a valid response
- Confirm the production callback URL is updated before live demo testing
