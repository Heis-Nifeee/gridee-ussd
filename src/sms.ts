const DEFAULT_AT_SMS_URL = "https://api.sandbox.africastalking.com/version1/messaging";

const AT_SMS_URL = process.env.AT_SMS_URL || DEFAULT_AT_SMS_URL;

const requireEnv = (value: string | undefined, name: string): string => {
  if (!value) {
    throw new Error(`${name} is not configured.`);
  }

  return value;
};

export const sendSms = async (phone: string, message: string): Promise<void> => {
  const username = requireEnv(process.env.AT_USERNAME, "AT_USERNAME");
  const apiKey = requireEnv(process.env.AT_API_KEY, "AT_API_KEY");

  const body = new URLSearchParams({
    username,
    to: phone,
    message
  });

  const from = process.env.AT_SENDER_ID || process.env.AT_SMS_SENDER_ID;

  if (from) {
    body.set("from", from);
  }

  const response = await fetch(AT_SMS_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      apiKey,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
      throw new Error(`SMS send failed with status ${response.status}: ${errorBody}`);
  }
};
