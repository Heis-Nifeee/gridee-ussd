const DEFAULT_API_BASE_URL = "http://127.0.0.1:3000";

const API_BASE_URL = process.env.BACKEND_API_BASE_URL || DEFAULT_API_BASE_URL;

type ApiResult = {
  ok: boolean;
  status: number;
  data: Record<string, unknown>;
};

type PaymentMethod = "bank_transfer" | "mobile_money";

const postJson = async (
  path: string,
  body: Record<string, unknown>
): Promise<ApiResult> => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;

  return {
    ok: response.ok,
    status: response.status,
    data
  };
};

export const registerLandlord = async (name: string, phone: string): Promise<ApiResult> =>
  postJson("/api/auth/landlord/register", { name, phone });

export const verifyOtp = async (phone: string, code: string): Promise<ApiResult> =>
  postJson("/api/auth/verify", { phone, code });

export const initiatePayment = async (
  amountNGN: number,
  method: PaymentMethod,
  phone: string
): Promise<ApiResult> => postJson("/api/payments/initiate", { amountNGN, method, phone });
