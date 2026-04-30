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
REDIS_URL=redis://127.0.0.1:6379
BACKEND_API_BASE_URL=http://127.0.0.1:3000
KWH_PER_NAIRA=0.00225
AT_USERNAME=sandbox
AT_API_KEY=
AT_SMS_SENDER_ID=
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

## Current menu behavior

Landing screen:

```text
CON Welcome to Gridee
1. Buy Tokens
2. Register as Landlord
3. Register as Tenant
```

## Implemented flows

### Buy flow

```text
Dial -> 1. Buy Tokens
-> CON Enter amount in Naira (e.g. 2000):
-> CON You're buying X.X kWh for N2,000
   1. Confirm
   2. Cancel
-> CON Choose payment method:
   1. Bank Transfer
   2. Mobile Money
   3. Cancel
-> END Payment instructions sent to your phone via SMS.
   Check your messages and transfer within 15 minutes.
```

At the final step, the USSD service calls the backend payment initiation endpoint and sends the returned payment instructions by SMS through Africa's Talking.

### Landlord registration flow

```text
Dial -> 2. Register as Landlord
-> CON Enter your full name:
-> CON Enter your phone number:
-> CON Enter the OTP sent to you:
-> END Registration successful! Dial again to add your property.
```

At the phone step, the USSD service calls the backend landlord registration endpoint, which is expected to trigger OTP delivery. At the OTP step, the service calls the backend verify endpoint.

### Tenant registration

Tenant registration is not implemented yet. Selecting option `3` returns:

```text
END Tenant registration is not available yet.
```

## Redis-backed session state

USSD state is stored in Redis with a 10-minute TTL using the key pattern:

```text
ussd:reg:{sessionId}
```

Tracked state includes the current step and any in-progress fields required by the buy and landlord registration flows.

## Backend endpoints expected by the USSD service

The USSD service depends on these backend endpoints:

- `POST /api/auth/landlord/register`
- `POST /api/auth/verify`
- `POST /api/payments/initiate`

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
