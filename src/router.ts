type UssdRequest = {
  sessionId: string;
  serviceCode: string;
  phoneNumber: string;
  text: string;
};

import { registerLandlord, verifyOtp } from "./api";
import {
  clearRegistrationSession,
  getRegistrationSession,
  setRegistrationSession
} from "./session";

const roleSelectionScreen = `CON Welcome to Gridee
1. Landlord
2. Tenant`;

const sanitizeInput = (text: string): string => {
  const parts = text
    .split("*")
    .map((value) => value.trim())
    .filter(Boolean);

  return parts[parts.length - 1] || "";
};

const isValidPhoneNumber = (value: string): boolean => /^\+?\d{10,15}$/.test(value);

const isValidOtp = (value: string): boolean => /^\d{4,8}$/.test(value);

const getInitialState = () => ({
  step: "ROLE_SELECTION" as const
});

export const routeUssdMenu = async ({ sessionId, text }: UssdRequest): Promise<string> => {
  const input = sanitizeInput(text);
  const session = (await getRegistrationSession(sessionId)) || getInitialState();

  if (!input && session.step === "ROLE_SELECTION") {
    await setRegistrationSession(sessionId, session);
    return roleSelectionScreen;
  }

  if (session.step === "ROLE_SELECTION") {
    if (input === "1") {
      await setRegistrationSession(sessionId, { step: "LANDLORD_NAME" });
      return "CON Enter your full name:";
    }

    if (input === "2") {
      await clearRegistrationSession(sessionId);
      return "END Tenant registration is not available yet.";
    }

    await setRegistrationSession(sessionId, getInitialState());
    return "END Invalid role selection.";
  }

  if (session.step === "LANDLORD_NAME") {
    if (!input) {
      await setRegistrationSession(sessionId, session);
      return "CON Enter your full name:";
    }

    await setRegistrationSession(sessionId, {
      step: "LANDLORD_PHONE",
      name: input
    });
    return "CON Enter your phone number:";
  }

  if (session.step === "LANDLORD_PHONE") {
    if (!input) {
      await setRegistrationSession(sessionId, session);
      return "CON Enter your phone number:";
    }

    if (!isValidPhoneNumber(input)) {
      await setRegistrationSession(sessionId, session);
      return "END Invalid phone number.";
    }

    const response = await registerLandlord(session.name || "", input);

    if (!response.ok) {
      await setRegistrationSession(sessionId, session);
      return "END Could not start registration. Try again.";
    }

    await setRegistrationSession(sessionId, {
      step: "LANDLORD_OTP",
      name: session.name,
      phone: input
    });
    return "CON Enter the OTP sent to you:";
  }

  if (session.step === "LANDLORD_OTP") {
    if (!input) {
      await setRegistrationSession(sessionId, session);
      return "CON Enter the OTP sent to you:";
    }

    if (!isValidOtp(input)) {
      await setRegistrationSession(sessionId, session);
      return "END Invalid OTP.";
    }

    const response = await verifyOtp(session.phone || "", input);

    if (!response.ok) {
      await setRegistrationSession(sessionId, session);
      return "END Incorrect or expired OTP.";
    }

    await clearRegistrationSession(sessionId);
    return "END Registration successful! Dial again to add your property.";
  }

  await clearRegistrationSession(sessionId);
  return "END Session expired. Dial again to restart.";
};
