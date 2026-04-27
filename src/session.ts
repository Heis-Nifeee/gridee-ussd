import { redis } from "./redis";

const SESSION_PREFIX = "ussd:reg:";
const SESSION_TTL_SECONDS = 60 * 10;

export type RegistrationStep =
  | "ROLE_SELECTION"
  | "LANDLORD_NAME"
  | "LANDLORD_PHONE"
  | "LANDLORD_OTP";

export type RegistrationSession = {
  step: RegistrationStep;
  name?: string;
  phone?: string;
};

const getSessionKey = (sessionId: string): string => `${SESSION_PREFIX}${sessionId}`;

export const getRegistrationSession = async (
  sessionId: string
): Promise<RegistrationSession | null> => {
  const payload = await redis.get(getSessionKey(sessionId));

  if (!payload) {
    return null;
  }

  return JSON.parse(payload) as RegistrationSession;
};

export const setRegistrationSession = async (
  sessionId: string,
  session: RegistrationSession
): Promise<void> => {
  await redis.setEx(getSessionKey(sessionId), SESSION_TTL_SECONDS, JSON.stringify(session));
};

export const clearRegistrationSession = async (sessionId: string): Promise<void> => {
  await redis.del(getSessionKey(sessionId));
};
