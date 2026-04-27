import { initiatePayment, registerLandlord, verifyOtp } from "./api";
import { buildPaymentInstructions, formatNaira, getKwhEquivalent } from "./payments";
import { clearUssdSession, getUssdSession, setUssdSession } from "./session";
import { sendSms } from "./sms";

type UssdRequest = {
  sessionId: string;
  serviceCode: string;
  phoneNumber: string;
  text: string;
};

const homeScreen = `CON Welcome to Gridee
1. Buy Tokens
2. Register as Landlord
3. Register as Tenant`;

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

const getInitialState = () => ({
  step: "HOME" as const
});

const getBuyConfirmationScreen = (amountNGN: number, kwh: number): string => `CON You're buying ${kwh} kWh for ${formatNaira(amountNGN)}
1. Confirm
2. Cancel`;

const handleHomeScreen = async (sessionId: string, input: string): Promise<string> => {
  if (!input) {
    await setUssdSession(sessionId, getInitialState());
    return homeScreen;
  }

  if (input === "1") {
    await setUssdSession(sessionId, { step: "BUY_AMOUNT" });
    return "CON Enter amount in Naira (e.g. 2000):";
  }

  if (input === "2") {
    await setUssdSession(sessionId, { step: "LANDLORD_NAME" });
    return "CON Enter your full name:";
  }

  if (input === "3") {
    await clearUssdSession(sessionId);
    return "END Tenant registration is not available yet.";
  }

  await setUssdSession(sessionId, getInitialState());
  return "END Invalid option selected.";
};

const handleBuyAmount = async (sessionId: string, input: string): Promise<string> => {
  if (!input) {
    return "CON Enter amount in Naira (e.g. 2000):";
  }

  if (!isValidAmount(input)) {
    return "END Invalid amount.";
  }

  const amountNGN = Number(input);
  const kwh = getKwhEquivalent(amountNGN);

  await setUssdSession(sessionId, {
    step: "BUY_CONFIRM",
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
    return "END Session expired. Dial again to restart.";
  }

  if (!input) {
    return getBuyConfirmationScreen(amountNGN, kwh);
  }

  if (input === "1") {
    await setUssdSession(sessionId, {
      step: "BUY_PAYMENT_METHOD",
      amountNGN,
      kwh
    });
    return `CON Choose payment method:
1. Bank Transfer
2. Mobile Money
3. Cancel`;
  }

  if (input === "2") {
    await clearUssdSession(sessionId);
    return "END Token purchase cancelled.";
  }

  await clearUssdSession(sessionId);
  return "END Invalid purchase option.";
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
    return "END Session expired. Dial again to restart.";
  }

  if (!input) {
    return `CON Choose payment method:
1. Bank Transfer
2. Mobile Money
3. Cancel`;
  }

  if (input === "3") {
    await clearUssdSession(sessionId);
    return "END Token purchase cancelled.";
  }

  const method = input === "1" ? "bank_transfer" : input === "2" ? "mobile_money" : null;

  if (!method) {
    await clearUssdSession(sessionId);
    return "END Invalid payment method.";
  }

  const paymentResponse = await initiatePayment(amountNGN, method, phoneNumber);

  if (!paymentResponse.ok) {
    await clearUssdSession(sessionId);
    return "END Could not start payment. Try again.";
  }

  const paymentInstructions = buildPaymentInstructions(method, amountNGN, kwh, paymentResponse.data);

  await sendSms(phoneNumber, paymentInstructions.paymentMessage);
  await clearUssdSession(sessionId);

  return `END Payment instructions sent to your phone via SMS.
Check your messages and transfer within 15 minutes.`;
};

const handleLandlordName = async (sessionId: string, input: string): Promise<string> => {
  if (!input) {
    return "CON Enter your full name:";
  }

  await setUssdSession(sessionId, {
    step: "LANDLORD_PHONE",
    name: input
  });
  return "CON Enter your phone number:";
};

const handleLandlordPhone = async (
  sessionId: string,
  input: string,
  name?: string
): Promise<string> => {
  if (!input) {
    return "CON Enter your phone number:";
  }

  if (!isValidPhoneNumber(input)) {
    return "END Invalid phone number.";
  }

  const response = await registerLandlord(name || "", input);

  if (!response.ok) {
    return "END Could not start registration. Try again.";
  }

  await setUssdSession(sessionId, {
    step: "LANDLORD_OTP",
    name,
    phone: input
  });
  return "CON Enter the OTP sent to you:";
};

const handleLandlordOtp = async (
  sessionId: string,
  input: string,
  phone?: string
): Promise<string> => {
  if (!input) {
    return "CON Enter the OTP sent to you:";
  }

  if (!isValidOtp(input)) {
    return "END Invalid OTP.";
  }

  const response = await verifyOtp(phone || "", input);

  if (!response.ok) {
    return "END Incorrect or expired OTP.";
  }

  await clearUssdSession(sessionId);
  return "END Registration successful! Dial again to add your property.";
};

export const routeUssdMenu = async ({
  sessionId,
  phoneNumber,
  text
}: UssdRequest): Promise<string> => {
  const input = sanitizeInput(text);
  const session = (await getUssdSession(sessionId)) || getInitialState();

  if (session.step === "HOME") {
    return handleHomeScreen(sessionId, input);
  }

  if (session.step === "BUY_AMOUNT") {
    return handleBuyAmount(sessionId, input);
  }

  if (session.step === "BUY_CONFIRM") {
    return handleBuyConfirm(sessionId, input, session.amountNGN, session.kwh);
  }

  if (session.step === "BUY_PAYMENT_METHOD") {
    return handleBuyPaymentMethod(
      sessionId,
      phoneNumber,
      input,
      session.amountNGN,
      session.kwh
    );
  }

  if (session.step === "LANDLORD_NAME") {
    return handleLandlordName(sessionId, input);
  }

  if (session.step === "LANDLORD_PHONE") {
    return handleLandlordPhone(sessionId, input, session.name);
  }

  if (session.step === "LANDLORD_OTP") {
    return handleLandlordOtp(sessionId, input, session.phone);
  }

  await clearUssdSession(sessionId);
  return "END Session expired. Dial again to restart.";
};
