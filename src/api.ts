const DEFAULT_API_BASE_URL = "http://127.0.0.1:3000";

const API_BASE_URL = process.env.BACKEND_API_BASE_URL || DEFAULT_API_BASE_URL;

type ApiResult = {
  ok: boolean;
  status: number;
  data: Record<string, unknown>;
};

type PaymentMethod = "bank_transfer" | "mobile_money";

const toQueryString = (query?: Record<string, string | number | undefined>): string => {
  if (!query) {
    return "";
  }

  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }

  const queryString = params.toString();
  return queryString ? `?${queryString}` : "";
};

const readJson = async (response: Response): Promise<Record<string, unknown>> =>
  (await response.json().catch(() => ({}))) as Record<string, unknown>;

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

  return {
    ok: response.ok,
    status: response.status,
    data: await readJson(response)
  };
};

const getJson = async (
  path: string,
  query?: Record<string, string | number | undefined>
): Promise<ApiResult> => {
  const response = await fetch(`${API_BASE_URL}${path}${toQueryString(query)}`);

  return {
    ok: response.ok,
    status: response.status,
    data: await readJson(response)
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

export const getLandlordProperties = async (phone: string): Promise<ApiResult> =>
  getJson("/api/landlord/properties", { phone });

export const getPropertyTenants = async (propertyCode: string, phone: string): Promise<ApiResult> =>
  getJson(`/api/landlord/properties/${encodeURIComponent(propertyCode)}/tenants`, { phone });

export const getLandlordEarnings = async (phone: string): Promise<ApiResult> =>
  getJson("/api/landlord/earnings", { phone });

export const withdrawLandlordEarnings = async (
  phone: string,
  amountNGN: number,
  accountNumber: string,
  bankName: string
): Promise<ApiResult> =>
  postJson("/api/landlord/withdraw", {
    phone,
    amountNGN,
    accountNumber,
    bankName
  });

export const removeTenant = async (
  propertyCode: string,
  tenantPhone: string,
  phone: string
): Promise<ApiResult> =>
  postJson(`/api/landlord/properties/${encodeURIComponent(propertyCode)}/remove-tenant`, {
    phone,
    tenantPhone
  });

export const getTenantProperty = async (phone: string): Promise<ApiResult> =>
  getJson("/api/tenants/property", { phone });
