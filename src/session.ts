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
  | "LANDLORD_OTP";

export type UssdSession = {
  step: UssdStep;
  amountNGN?: number;
  kwh?: number;
  name?: string;
  phone?: string;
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
