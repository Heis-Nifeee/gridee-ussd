import { redis } from "./redis";

const SESSION_PREFIX = "ussd:reg:";
const SESSION_TTL_SECONDS = 60 * 10;

export type UssdStep =
  | "HOME"
  | "BUY_AMOUNT"
  | "BUY_CONFIRM"
  | "BUY_PAYMENT_METHOD"
  | "LANDLORD_NAME"
  | "LANDLORD_PHONE"
  | "LANDLORD_OTP"
  | "LANDLORD_MENU"
  | "LANDLORD_PROPERTIES"
  | "LANDLORD_VIEW_TENANTS_CODE"
  | "LANDLORD_VIEW_TENANTS_RESULT"
  | "LANDLORD_EARNINGS"
  | "LANDLORD_WITHDRAW_ACCOUNT"
  | "LANDLORD_WITHDRAW_BANK"
  | "LANDLORD_WITHDRAW_CONFIRM"
  | "LANDLORD_REMOVE_TENANT_CODE"
  | "LANDLORD_REMOVE_TENANT_PHONE"
  | "LANDLORD_REMOVE_TENANT_CONFIRM"
  | "TENANT_MY_PROPERTY";

export type UssdSession = {
  step: UssdStep;
  role?: "landlord" | "tenant";
  amountNGN?: number;
  kwh?: number;
  name?: string;
  phone?: string;
  propertyCode?: string;
  bankAccountNumber?: string;
  bankName?: string;
  tenantPhone?: string;
  tenantName?: string;
};

const getSessionKey = (sessionId: string): string => `${SESSION_PREFIX}${sessionId}`;

export const getUssdSession = async (sessionId: string): Promise<UssdSession | null> => {
  const payload = await redis.get(getSessionKey(sessionId));

  if (!payload) {
    return null;
  }

  return JSON.parse(payload) as UssdSession;
};

export const setUssdSession = async (sessionId: string, session: UssdSession): Promise<void> => {
  await redis.setex(getSessionKey(sessionId), SESSION_TTL_SECONDS, JSON.stringify(session));
};

export const clearUssdSession = async (sessionId: string): Promise<void> => {
  await redis.del(getSessionKey(sessionId));
};
