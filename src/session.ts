import { redis } from "./redis";
import type { ScreenId } from "./screens";

const SESSION_PREFIX = "ussd:reg:";
const SESSION_TTL_SECONDS = 60 * 10;

export type UssdStep = ScreenId;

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
