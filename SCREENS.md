# Gridee Screen ID Reference

> **Ownership:** Mark David (templates), Izzy (WhatsApp bot flows), Nifemi (USSD flows), Ag.baby (bot commands)
>
> **Purpose:** Single source of truth for every screen ID used across the bot, USSD, and template modules. Every session `step` value in Redis, every `notificationService.send()` call, and every USSD menu screen must use the IDs defined here.
>
> **Format:** `SCREEN_ID` -> prompt shown to the user, or description of what happens

---

## Registration & Onboarding

### Shared

| Screen ID | User-facing prompt / description |
| --- | --- |
| `WELCOME_ROLE_SELECT` | "Welcome to Gridee. Are you a (1) Landlord or (2) Tenant?" |

### Landlord Registration

| Screen ID | User-facing prompt / description |
| --- | --- |
| `LANDLORD_REG_NAME` | "What is your full name?" |
| `LANDLORD_REG_PHONE` | "Enter your phone number for verification." |
| `LANDLORD_REG_OTP` | "Enter the 6-digit OTP sent to your number." |
| `LANDLORD_AUTHENTICATED` | Internal state after successful landlord verification |

### Tenant Registration

| Screen ID | User-facing prompt / description |
| --- | --- |
| `TENANT_REG_NAME` | "What is your full name?" |
| `TENANT_REG_PHONE` | "Enter your phone number for verification." |
| `TENANT_REG_OTP` | "Enter the OTP sent to your number." |
| `TENANT_REG_PROP_CODE` | "Enter the Property Code your landlord gave you (e.g. GRD-LAG-0042)." |
| `TENANT_AUTHENTICATED` | Internal state after successful tenant verification |

---

## Help

| Screen ID | User-facing prompt / description |
| --- | --- |
| `HELP_LANDLORD` | Full landlord command list |
| `HELP_TENANT` | Full tenant command list |

---

## Errors & System

| Screen ID | User-facing prompt / description |
| --- | --- |
| `ERROR_GENERIC` | Unexpected server error |
| `ERROR_INVALID_OTP` | "Incorrect OTP. Try again or type RESEND to get a new one." |
| `ERROR_OTP_EXPIRED` | "Your OTP has expired. Type RESEND to get a new one." |
| `ERROR_RESEND_OTP` | "A new OTP has been sent to your number. Valid for 5 minutes." |
| `ERROR_ALREADY_REGISTERED` | "You already have an account. Type HELP to see your options." |
| `ERROR_INVALID_PROP_CODE` | "That Property Code wasn't found. Please check with your landlord and try again." |
| `SESSION_EXPIRED` | Session timeout / restart notice |

---

## Token Purchase (BUY Flow)

| Screen ID | User-facing prompt / description |
| --- | --- |
| `BUY_AMOUNT` | "How much would you like to spend?" |
| `BUY_CONFIRM` | Confirmation screen showing amount and estimated kWh |
| `PAYMENT_METHOD_SELECT` | Payment method choice for USSD |
| `PAYMENT_INSTRUCTIONS_BANK` | Bank account number, bank name, reference, NGN amount, 15-minute expiry notice |
| `PAYMENT_INSTRUCTIONS_MOBILE_MONEY` | Mobile money network, reference, NGN amount |
| `PAYMENT_INSTRUCTIONS_CRYPTO` | USDT wallet address, USDT equivalent, reference |
| `AWAITING_PAYMENT` | Internal payment wait state |
| `PAYMENT_CONFIRMED` | Successful payment notice |
| `PAYMENT_EXPIRED` | Payment window expired notice |
| `PAYMENT_FAILED` | Payment failed notice |

---

## Tenant Commands

| Screen ID | User-facing prompt / description |
| --- | --- |
| `BALANCE_VIEW` | Tenant balance screen |
| `HISTORY_VIEW` | Tenant history screen |
| `MY_PROPERTY_VIEW` | Property label, address, landlord name, tenant connection status |

---

## Landlord Commands

### Property Management

| Screen ID | User-facing prompt / description |
| --- | --- |
| `LANDLORD_MENU` | Landlord self-service menu |
| `MY_PROPERTIES_LIST` | Numbered list of the landlord's properties with codes and flat counts |
| `ADD_PROPERTY_ADDRESS` | "Enter the property address (street, area, state):" |
| `ADD_PROPERTY_FLAT_COUNT` | "How many rentable flats/units are in this compound?" |
| `ADD_PROPERTY_LABEL` | "Give this property a short name (e.g. Surulere Block A):" |
| `PROPERTY_REGISTERED` | "Property registered! Your code is GRD-LAG-0042. Share it with your tenants." |
| `PROPERTY_DETAIL` | Code, label, address, flat count, active tenant count, solar status |
| `TENANTS_LIST` | Enter property code, then show tenant occupancy summary / list |

### Earnings & Withdrawal

| Screen ID | User-facing prompt / description |
| --- | --- |
| `EARNINGS_OVERVIEW` | "Total earnings: X across Y properties." plus per-property breakdown |
| `EARNINGS_PROPERTY` | Earnings detail for a single property |
| `WITHDRAW_BANK_INPUT` | "Enter bank account number:" |
| `WITHDRAW_BANK_NAME` | "Enter bank name:" |
| `WITHDRAW_CONFIRM` | "Withdraw X to [Bank] ****[last 4]?" |
| `WITHDRAWAL_INITIATED` | "Withdrawal initiated. Funds arrive within 2 hours." |

### Tenant Management

| Screen ID | User-facing prompt / description |
| --- | --- |
| `REMOVE_TENANT_PROPERTY` | "Enter Property Code:" |
| `REMOVE_TENANT_PHONE` | "Enter the phone number of the tenant you want to remove:" |
| `REMOVE_TENANT_CONFIRM` | "Remove [Name] from [Property]? This stops their solar access." |
| `TENANT_REMOVED_LANDLORD` | "Done. [Name] has been removed from [Property] and their solar access has stopped." |

---

## Push Notifications

| Screen ID | Trigger | Recipient | User-facing message |
| --- | --- | --- | --- |
| `ALERT_LOW_BALANCE` | Tenant balance drops below threshold | Tenant | "Low Energy Alert! Your balance is low. Type BUY [amount] to top up now." |
