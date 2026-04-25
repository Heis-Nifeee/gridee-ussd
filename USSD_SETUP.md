# USSD Setup

This project contains a minimal Express + TypeScript USSD handler for Africa's Talking.

## Install dependencies

```bash
npm install
```

## Start the development server

```bash
npm run dev
```

The server listens on `http://localhost:3001` by default.

## Expose the local server with ngrok

```bashe =e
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

## Current menu behavior

Landing screen:

```text
CON Welcome to Gridee
1. Buy Tokens
2. Check Balance
3. History
4. Help
```

Current interactive paths:

- `1` -> prompt for purchase amount
- `1*2000` -> purchase confirmation screen
- `1*2000*1` -> confirms the purchase request
- `1*2000*2` -> cancels the purchase request
- `2` -> balance placeholder response
- `3` -> history placeholder response
- `4` -> help response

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
2. Check Balance
3. History
4. Help
```
