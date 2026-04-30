import {
  getLandlordEarnings,
  getLandlordProperties,
  getPropertyTenants,
  getTenantProperty,
  initiatePayment,
  registerLandlord,
  removeTenant,
  verifyOtp,
  withdrawLandlordEarnings
} from "./api";
import { buildPaymentInstructions, formatNaira, getKwhEquivalent } from "./payments";
import { SCREEN_IDS } from "./screens";
import { clearUssdSession, getUssdSession, setUssdSession } from "./session";
import { sendSms } from "./sms";

type UssdRequest = {
  sessionId: string;
  serviceCode: string;
  phoneNumber: string;
  text: string;
};

type LandlordProperty = {
  code: string;
  label?: string;
  flatCount?: number;
  tenantCount?: number;
};

type PropertyTenantSummary = {
  code: string;
  label?: string;
  flatCount?: number;
  occupiedCount?: number;
  tenants: Array<Record<string, unknown>>;
};

type PropertyInfo = {
  label: string;
  address: string;
  landlordName: string;
  status: string;
};

const USSD_MAX_LENGTH = 182;

const con = (message: string): string => renderResponse("CON", message);

const end = (message: string): string => renderResponse("END", message);

function renderResponse(prefix: "CON" | "END", message: string): string {
  const normalized = message
    .trim()
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n");

  const response = `${prefix} ${normalized}`;
  return response.length <= USSD_MAX_LENGTH
    ? response
    : `${prefix} ${normalized.slice(0, USSD_MAX_LENGTH - prefix.length - 1).trimEnd()}`;
}

const homeScreen = con(`Welcome to Gridee
1. Buy Tokens
2. Register as Landlord
3. Register as Tenant
4. Landlord Menu
5. My Property
6. Help`);

const landlordMenu = con(`Landlord Menu
1. My Properties
2. View Tenants
3. My Earnings
4. Withdraw
5. Remove Tenant
6. Help`);

const landlordHelp = end(`Landlord help:
1 Buy
2 Register
4 Menu
Use menu for properties, tenants, earnings, withdraw and tenant removal.`);

const tenantHelp = end(`Tenant help:
1 Buy Tokens
5 My Property
Use the prompts to complete payment and view your property details.`);

const generalHelp = end(`Gridee help:
1 Buy Tokens
2 Register as Landlord
4 Landlord Menu
5 My Property`);

const sanitizeInput = (text: string): string => {
  const parts = text
    .split("*")
    .map((value) => value.trim())
    .filter(Boolean);

  return parts[parts.length - 1] || "";
};

const isValidPhoneNumber = (value: string): boolean => /^\+?\d{10,15}$/.test(value);

const isValidOtp = (value: string): boolean => /^\d{4,8}$/.test(value);

const isValidAmount = (value: string): boolean => /^\d+$/.test(value) && Number(value) > 0;

const isValidPropertyCode = (value: string): boolean => /^GRD-[A-Z]{2,5}-\d{4}$/i.test(value);

const getInitialState = () => ({
  step: SCREEN_IDS.WELCOME_ROLE_SELECT
});

const getString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

const getNumber = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
};

const getRecord = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

const getArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const extractProperties = (data: Record<string, unknown>): LandlordProperty[] => {
  const list = getArray(data.properties || data.items || data.data);

  return list
    .map((item) => getRecord(item))
    .filter((item): item is Record<string, unknown> => Boolean(item))
    .map((item) => ({
      code: getString(item.code) || getString(item.propertyCode) || "GRD-UNK-0000",
      label: getString(item.label) || getString(item.name),
      flatCount: getNumber(item.flatCount),
      tenantCount: getNumber(item.tenantCount) || getNumber(item.activeTenantCount)
    }));
};

const extractTenantsSummary = (
  propertyCode: string,
  data: Record<string, unknown>
): PropertyTenantSummary => {
  const property = getRecord(data.property) || data;
  const tenants = getArray(data.tenants || property.tenants);

  return {
    code: getString(property.code) || propertyCode.toUpperCase(),
    label: getString(property.label) || getString(property.name),
    flatCount: getNumber(property.flatCount),
    occupiedCount:
      getNumber(property.occupiedCount) ||
      getNumber(property.tenantCount) ||
      getNumber(data.occupiedCount) ||
      tenants.length,
    tenants: tenants
      .map((tenant) => getRecord(tenant))
      .filter((tenant): tenant is Record<string, unknown> => Boolean(tenant))
  };
};

const extractEarnings = (
  data: Record<string, unknown>
): { total: number; breakdown: Array<{ code: string; amount: number }> } => {
  const total = getNumber(data.total) || getNumber(data.totalEarnings) || 0;
  const list = getArray(data.breakdown || data.earnings || data.items);

  return {
    total,
    breakdown: list
      .map((item) => getRecord(item))
      .filter((item): item is Record<string, unknown> => Boolean(item))
      .map((item) => ({
        code: getString(item.code) || getString(item.propertyCode) || "GRD-UNK-0000",
        amount: getNumber(item.amount) || getNumber(item.earnings) || 0
      }))
    };
};

const extractPropertyInfo = (data: Record<string, unknown>): PropertyInfo => {
  const property = getRecord(data.property) || data;
  const landlord = getRecord(property.landlord) || getRecord(data.landlord);

  return {
    label: getString(property.label) || "Property unavailable",
    address: getString(property.address) || "Address unavailable",
    landlordName: getString(landlord?.name) || getString(data.landlordName) || "Unknown",
    status: getString(property.status) || getString(data.status) || "Unknown"
  };
};

const findTenantName = (tenants: Array<Record<string, unknown>>, phoneNumber: string): string | undefined => {
  const normalized = phoneNumber.replace(/[^\d+]/g, "");

  for (const tenant of tenants) {
    const phone = getString(tenant.phone) || getString(tenant.phoneNumber);
    const name = getString(tenant.name) || getString(tenant.fullName);

    if (phone && phone.replace(/[^\d+]/g, "") === normalized) {
      return name;
    }
  }

  return undefined;
};

const getBuyConfirmationScreen = (amountNGN: number, kwh: number): string =>
  con(`You're buying ${kwh} kWh for NGN ${formatNaira(amountNGN)}
1. Confirm
2. Cancel`);

const getWithdrawConfirmationScreen = (
  amountNGN: number,
  bankName: string,
  accountNumber: string
): string => {
  const masked = accountNumber.slice(-4).padStart(accountNumber.length, "*");
  return con(`Withdraw NGN ${formatNaira(amountNGN)} to ${bankName} ${masked}?
1. Confirm
2. Cancel`);
};

const getRemoveTenantConfirmation = (
  tenantName: string | undefined,
  propertyCode: string
): string =>
  con(`Remove ${tenantName || "this tenant"} from ${propertyCode.toUpperCase()}?
1. Confirm
2. Cancel`);

const getHelpScreen = (role?: string): string => {
  if (role === "landlord") {
    return landlordHelp;
  }

  if (role === "tenant") {
    return tenantHelp;
  }

  return generalHelp;
};

const handleHomeScreen = async (
  sessionId: string,
  phoneNumber: string,
  input: string
): Promise<string> => {
  if (!input) {
    await setUssdSession(sessionId, getInitialState());
    return homeScreen;
  }

  if (input === "1") {
    await setUssdSession(sessionId, { step: SCREEN_IDS.BUY_AMOUNT, role: "tenant" });
    return con("Enter amount in Naira (e.g. 2000):");
  }

  if (input === "2") {
    await setUssdSession(sessionId, { step: SCREEN_IDS.LANDLORD_REG_NAME, role: "landlord" });
    return con("Enter your full name:");
  }

  if (input === "3") {
    await clearUssdSession(sessionId);
    return end("Tenant registration is not available yet.");
  }

  if (input === "4") {
    await setUssdSession(sessionId, { step: SCREEN_IDS.LANDLORD_MENU, role: "landlord" });
    return landlordMenu;
  }

  if (input === "5") {
    await setUssdSession(sessionId, { step: SCREEN_IDS.MY_PROPERTY_VIEW, role: "tenant" });
    return handleTenantMyProperty(sessionId, phoneNumber);
  }

  if (input === "6") {
    await clearUssdSession(sessionId);
    return getHelpScreen();
  }

  await setUssdSession(sessionId, getInitialState());
  return end("Invalid option selected.");
};

const handleBuyAmount = async (sessionId: string, input: string): Promise<string> => {
  if (!input) {
    return con("Enter amount in Naira (e.g. 2000):");
  }

  if (!isValidAmount(input)) {
    return end("Invalid amount.");
  }

  const amountNGN = Number(input);
  const kwh = getKwhEquivalent(amountNGN);

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.BUY_CONFIRM,
    role: "tenant",
    amountNGN,
    kwh
  });

  return getBuyConfirmationScreen(amountNGN, kwh);
};

const handleBuyConfirm = async (
  sessionId: string,
  input: string,
  amountNGN?: number,
  kwh?: number
): Promise<string> => {
  if (!amountNGN || !kwh) {
    await clearUssdSession(sessionId);
    return end("Session expired. Dial again to restart.");
  }

  if (!input) {
    return getBuyConfirmationScreen(amountNGN, kwh);
  }

  if (input === "1") {
    await setUssdSession(sessionId, {
      step: SCREEN_IDS.PAYMENT_METHOD_SELECT,
      role: "tenant",
      amountNGN,
      kwh
    });
    return con(`Choose payment method:
1. Bank Transfer
2. Mobile Money
3. Cancel`);
  }

  if (input === "2") {
    await clearUssdSession(sessionId);
    return end("Token purchase cancelled.");
  }

  await clearUssdSession(sessionId);
  return end("Invalid purchase option.");
};

const handleBuyPaymentMethod = async (
  sessionId: string,
  phoneNumber: string,
  input: string,
  amountNGN?: number,
  kwh?: number
): Promise<string> => {
  if (!amountNGN || !kwh) {
    await clearUssdSession(sessionId);
    return end("Session expired. Dial again to restart.");
  }

  if (!input) {
    return con(`Choose payment method:
1. Bank Transfer
2. Mobile Money
3. Cancel`);
  }

  if (input === "3") {
    await clearUssdSession(sessionId);
    return end("Token purchase cancelled.");
  }

  const method = input === "1" ? "bank_transfer" : input === "2" ? "mobile_money" : null;

  if (!method) {
    await clearUssdSession(sessionId);
    return end("Invalid payment method.");
  }

  const paymentResponse = await initiatePayment(amountNGN, method, phoneNumber);

  if (!paymentResponse.ok) {
    await clearUssdSession(sessionId);
    return end("Could not start payment. Try again.");
  }

  const paymentInstructions = buildPaymentInstructions(method, amountNGN, kwh, paymentResponse.data);

  await sendSms(phoneNumber, paymentInstructions.paymentMessage);
  await clearUssdSession(sessionId);

  return end(`Payment instructions sent to your phone via SMS.
Check your messages and transfer within 15 minutes.`);
};

const handleLandlordName = async (sessionId: string, input: string): Promise<string> => {
  if (!input) {
    return con("Enter your full name:");
  }

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.LANDLORD_REG_PHONE,
    role: "landlord",
    name: input
  });
  return con("Enter your phone number:");
};

const handleLandlordPhone = async (
  sessionId: string,
  input: string,
  name?: string
): Promise<string> => {
  if (!input) {
    return con("Enter your phone number:");
  }

  if (!isValidPhoneNumber(input)) {
    return end("Invalid phone number.");
  }

  const response = await registerLandlord(name || "", input);

  if (!response.ok) {
    return end("Could not start registration. Try again.");
  }

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.LANDLORD_REG_OTP,
    role: "landlord",
    name,
    phone: input
  });
  return con("Enter the OTP sent to you:");
};

const handleLandlordOtp = async (
  sessionId: string,
  input: string,
  phone?: string
): Promise<string> => {
  if (!input) {
    return con("Enter the OTP sent to you:");
  }

  if (!isValidOtp(input)) {
    return end("Invalid OTP.");
  }

  const response = await verifyOtp(phone || "", input);

  if (!response.ok) {
    return end("Incorrect or expired OTP.");
  }

  await clearUssdSession(sessionId);
  return end("Registration successful! Dial again to add your property.");
};

const handleLandlordMenu = async (
  sessionId: string,
  phoneNumber: string,
  input: string
): Promise<string> => {
  if (!input) {
    return landlordMenu;
  }

  if (input === "1") {
    await setUssdSession(sessionId, {
      step: SCREEN_IDS.MY_PROPERTIES_LIST,
      role: "landlord"
    });
    return handleLandlordProperties(sessionId, phoneNumber);
  }

  if (input === "2") {
    await setUssdSession(sessionId, {
      step: SCREEN_IDS.TENANTS_LIST,
      role: "landlord"
    });
    return con("Enter Property Code:");
  }

  if (input === "3") {
    await setUssdSession(sessionId, {
      step: SCREEN_IDS.EARNINGS_OVERVIEW,
      role: "landlord"
    });
    return handleLandlordEarnings(sessionId, phoneNumber);
  }

  if (input === "4") {
    await setUssdSession(sessionId, {
      step: SCREEN_IDS.WITHDRAW_BANK_INPUT,
      role: "landlord"
    });
    return con("Enter bank account number:");
  }

  if (input === "5") {
    await setUssdSession(sessionId, {
      step: SCREEN_IDS.REMOVE_TENANT_PROPERTY,
      role: "landlord"
    });
    return con("Enter Property Code:");
  }

  if (input === "6") {
    await clearUssdSession(sessionId);
    return getHelpScreen("landlord");
  }

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.LANDLORD_MENU,
    role: "landlord"
  });
  return end("Invalid landlord menu option.");
};

const handleLandlordProperties = async (
  sessionId: string,
  phoneNumber: string
): Promise<string> => {
  const response = await getLandlordProperties(phoneNumber);

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.LANDLORD_MENU,
    role: "landlord"
  });

  if (!response.ok) {
    return end("Could not load your properties.");
  }

  const properties = extractProperties(response.data);

  if (!properties.length) {
    return end("No properties found yet.");
  }

  const lines = properties.slice(0, 3).map((property, index) => {
    const flats = property.flatCount ?? 0;
    const tenants = property.tenantCount ?? 0;
    return `${index + 1}. ${property.code} ${flats} flats ${tenants} tenants`;
  });

  if (properties.length > 3) {
    lines.push("Dial again for more.");
  }

  return end(lines.join("\n"));
};

const handleLandlordViewTenantsCode = async (
  sessionId: string,
  phoneNumber: string,
  input: string
): Promise<string> => {
  if (!input) {
    return con("Enter Property Code:");
  }

  if (!isValidPropertyCode(input)) {
    return end("Invalid property code.");
  }

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.PROPERTY_DETAIL,
    role: "landlord",
    propertyCode: input.toUpperCase()
  });

  return handleLandlordViewTenantsResult(sessionId, phoneNumber, input.toUpperCase());
};

const handleLandlordViewTenantsResult = async (
  sessionId: string,
  phoneNumber: string,
  propertyCode?: string
): Promise<string> => {
  if (!propertyCode) {
    await clearUssdSession(sessionId);
    return end("Session expired. Dial again to restart.");
  }

  const response = await getPropertyTenants(propertyCode, phoneNumber);

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.LANDLORD_MENU,
    role: "landlord"
  });

  if (!response.ok) {
    return end("Could not load tenants for that property.");
  }

  const summary = extractTenantsSummary(propertyCode, response.data);
  const occupied = summary.occupiedCount ?? summary.tenants.length;
  const flats = summary.flatCount ?? 0;
  const label = summary.label ? ` | ${summary.label}` : "";

  return end(`${summary.code}${label}
Tenants: ${occupied} of ${flats} flats occupied`);
};

const handleLandlordEarnings = async (
  sessionId: string,
  phoneNumber: string
): Promise<string> => {
  const response = await getLandlordEarnings(phoneNumber);

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.LANDLORD_MENU,
    role: "landlord"
  });

  if (!response.ok) {
    return end("Could not load earnings.");
  }

  const { total, breakdown } = extractEarnings(response.data);
  const lines = [`Total earnings: NGN ${formatNaira(total)}`];

  for (const item of breakdown.slice(0, 2)) {
    lines.push(`${item.code}: NGN ${formatNaira(item.amount)}`);
  }

  return end(lines.join("\n"));
};

const handleLandlordWithdrawAccount = async (
  sessionId: string,
  input: string
): Promise<string> => {
  if (!input) {
    return con("Enter bank account number:");
  }

  if (!/^\d{10,16}$/.test(input)) {
    return end("Invalid account number.");
  }

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.WITHDRAW_BANK_NAME,
    role: "landlord",
    bankAccountNumber: input
  });

  return con("Enter bank name:");
};

const handleLandlordWithdrawBank = async (
  sessionId: string,
  phoneNumber: string,
  input: string,
  bankAccountNumber?: string
): Promise<string> => {
  if (!input) {
    return con("Enter bank name:");
  }

  if (!bankAccountNumber) {
    await clearUssdSession(sessionId);
    return end("Session expired. Dial again to restart.");
  }

  const earningsResponse = await getLandlordEarnings(phoneNumber);

  if (!earningsResponse.ok) {
    await setUssdSession(sessionId, {
      step: SCREEN_IDS.LANDLORD_MENU,
      role: "landlord"
    });
    return end("Could not load withdrawable balance.");
  }

  const { total } = extractEarnings(earningsResponse.data);

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.WITHDRAW_CONFIRM,
    role: "landlord",
    amountNGN: total,
    bankAccountNumber,
    bankName: input
  });

  return getWithdrawConfirmationScreen(total, input, bankAccountNumber);
};

const handleLandlordWithdrawConfirm = async (
  sessionId: string,
  phoneNumber: string,
  input: string,
  amountNGN?: number,
  bankAccountNumber?: string,
  bankName?: string
): Promise<string> => {
  if (!amountNGN || !bankAccountNumber || !bankName) {
    await clearUssdSession(sessionId);
    return end("Session expired. Dial again to restart.");
  }

  if (!input) {
    return getWithdrawConfirmationScreen(amountNGN, bankName, bankAccountNumber);
  }

  if (input === "2") {
    await setUssdSession(sessionId, {
      step: SCREEN_IDS.LANDLORD_MENU,
      role: "landlord"
    });
    return end("Withdrawal cancelled.");
  }

  if (input !== "1") {
    await setUssdSession(sessionId, {
      step: SCREEN_IDS.LANDLORD_MENU,
      role: "landlord"
    });
    return end("Invalid withdrawal option.");
  }

  const response = await withdrawLandlordEarnings(
    phoneNumber,
    amountNGN,
    bankAccountNumber,
    bankName
  );

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.LANDLORD_MENU,
    role: "landlord"
  });

  if (!response.ok) {
    return end("Withdrawal could not be started.");
  }

  return end("Withdrawal initiated. Funds arrive within 2 hours.");
};

const handleLandlordRemoveTenantCode = async (
  sessionId: string,
  input: string
): Promise<string> => {
  if (!input) {
    return con("Enter Property Code:");
  }

  if (!isValidPropertyCode(input)) {
    return end("Invalid property code.");
  }

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.REMOVE_TENANT_PHONE,
    role: "landlord",
    propertyCode: input.toUpperCase()
  });

  return con("Enter tenant phone number:");
};

const handleLandlordRemoveTenantPhone = async (
  sessionId: string,
  phoneNumber: string,
  input: string,
  propertyCode?: string
): Promise<string> => {
  if (!input) {
    return con("Enter tenant phone number:");
  }

  if (!isValidPhoneNumber(input)) {
    return end("Invalid phone number.");
  }

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.REMOVE_TENANT_CONFIRM,
    role: "landlord",
    propertyCode,
    tenantPhone: input
  });

  return handleLandlordRemoveTenantConfirm(sessionId, phoneNumber, "", propertyCode, input);
};

const handleLandlordRemoveTenantConfirm = async (
  sessionId: string,
  phoneNumber: string,
  input: string,
  propertyCode?: string,
  tenantPhone?: string,
  tenantName?: string
): Promise<string> => {
  if (!propertyCode || !tenantPhone) {
    await clearUssdSession(sessionId);
    return end("Session expired. Dial again to restart.");
  }

  if (!input) {
    const tenantsResponse = await getPropertyTenants(propertyCode, phoneNumber);
    const resolvedName = tenantsResponse.ok
      ? findTenantName(
          extractTenantsSummary(propertyCode, tenantsResponse.data).tenants,
          tenantPhone
        )
      : undefined;

    await setUssdSession(sessionId, {
      step: SCREEN_IDS.REMOVE_TENANT_CONFIRM,
      role: "landlord",
      propertyCode,
      tenantPhone,
      tenantName: resolvedName
    });

    return getRemoveTenantConfirmation(resolvedName || tenantName, propertyCode);
  }

  if (input === "2") {
    await setUssdSession(sessionId, {
      step: SCREEN_IDS.LANDLORD_MENU,
      role: "landlord"
    });
    return end("Tenant removal cancelled.");
  }

  if (input !== "1") {
    await setUssdSession(sessionId, {
      step: SCREEN_IDS.LANDLORD_MENU,
      role: "landlord"
    });
    return end("Invalid remove option.");
  }

  const response = await removeTenant(propertyCode, tenantPhone, phoneNumber);

  await setUssdSession(sessionId, {
    step: SCREEN_IDS.LANDLORD_MENU,
    role: "landlord"
  });

  if (!response.ok) {
    return end("Could not remove tenant.");
  }

  return end("Tenant removed. They no longer have solar access.");
};

const handleTenantMyProperty = async (
  sessionId: string,
  phoneNumber: string
): Promise<string> => {
  const response = await getTenantProperty(phoneNumber);

  await clearUssdSession(sessionId);

  if (!response.ok) {
    return end("Could not load your property.");
  }

  const property = extractPropertyInfo(response.data);

  return end(`${property.label}
${property.address}
Landlord: ${property.landlordName}
Your status: ${property.status}`);
};

export const routeUssdMenu = async ({
  sessionId,
  phoneNumber,
  text
}: UssdRequest): Promise<string> => {
  const input = sanitizeInput(text);
  const session = (await getUssdSession(sessionId)) || getInitialState();

  if (session.step === SCREEN_IDS.WELCOME_ROLE_SELECT) {
    return handleHomeScreen(sessionId, phoneNumber, input);
  }

  if (session.step === SCREEN_IDS.BUY_AMOUNT) {
    return handleBuyAmount(sessionId, input);
  }

  if (session.step === SCREEN_IDS.BUY_CONFIRM) {
    return handleBuyConfirm(sessionId, input, session.amountNGN, session.kwh);
  }

  if (session.step === SCREEN_IDS.PAYMENT_METHOD_SELECT) {
    return handleBuyPaymentMethod(
      sessionId,
      phoneNumber,
      input,
      session.amountNGN,
      session.kwh
    );
  }

  if (session.step === SCREEN_IDS.LANDLORD_REG_NAME) {
    return handleLandlordName(sessionId, input);
  }

  if (session.step === SCREEN_IDS.LANDLORD_REG_PHONE) {
    return handleLandlordPhone(sessionId, input, session.name);
  }

  if (session.step === SCREEN_IDS.LANDLORD_REG_OTP) {
    return handleLandlordOtp(sessionId, input, session.phone);
  }

  if (session.step === SCREEN_IDS.LANDLORD_MENU) {
    return handleLandlordMenu(sessionId, phoneNumber, input);
  }

  if (session.step === SCREEN_IDS.MY_PROPERTIES_LIST) {
    return handleLandlordProperties(sessionId, phoneNumber);
  }

  if (session.step === SCREEN_IDS.TENANTS_LIST) {
    return handleLandlordViewTenantsCode(sessionId, phoneNumber, input);
  }

  if (session.step === SCREEN_IDS.PROPERTY_DETAIL) {
    return handleLandlordViewTenantsResult(sessionId, phoneNumber, session.propertyCode);
  }

  if (session.step === SCREEN_IDS.EARNINGS_OVERVIEW) {
    return handleLandlordEarnings(sessionId, phoneNumber);
  }

  if (session.step === SCREEN_IDS.WITHDRAW_BANK_INPUT) {
    return handleLandlordWithdrawAccount(sessionId, input);
  }

  if (session.step === SCREEN_IDS.WITHDRAW_BANK_NAME) {
    return handleLandlordWithdrawBank(
      sessionId,
      phoneNumber,
      input,
      session.bankAccountNumber
    );
  }

  if (session.step === SCREEN_IDS.WITHDRAW_CONFIRM) {
    return handleLandlordWithdrawConfirm(
      sessionId,
      phoneNumber,
      input,
      session.amountNGN,
      session.bankAccountNumber,
      session.bankName
    );
  }

  if (session.step === SCREEN_IDS.REMOVE_TENANT_PROPERTY) {
    return handleLandlordRemoveTenantCode(sessionId, input);
  }

  if (session.step === SCREEN_IDS.REMOVE_TENANT_PHONE) {
    return handleLandlordRemoveTenantPhone(sessionId, phoneNumber, input, session.propertyCode);
  }

  if (session.step === SCREEN_IDS.REMOVE_TENANT_CONFIRM) {
    return handleLandlordRemoveTenantConfirm(
      sessionId,
      phoneNumber,
      input,
      session.propertyCode,
      session.tenantPhone,
      session.tenantName
    );
  }

  if (session.step === SCREEN_IDS.MY_PROPERTY_VIEW) {
    return handleTenantMyProperty(sessionId, phoneNumber);
  }

  await clearUssdSession(sessionId);
  return end("Session expired. Dial again to restart.");
};
