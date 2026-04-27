type PaymentMethod = "bank_transfer" | "mobile_money";

type PaymentInstructions = {
  paymentMessage: string;
};

const DEFAULT_KWH_PER_NAIRA = 0.00225;

export const getKwhEquivalent = (amountNGN: number): number => {
  const rate = Number(process.env.KWH_PER_NAIRA || DEFAULT_KWH_PER_NAIRA);
  return Number((amountNGN * rate).toFixed(1));
};

export const formatNaira = (amountNGN: number): string =>
  amountNGN.toLocaleString("en-NG", { maximumFractionDigits: 0 });

const getString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value : undefined;

export const buildPaymentInstructions = (
  method: PaymentMethod,
  amountNGN: number,
  kwh: number,
  data: Record<string, unknown>
): PaymentInstructions => {
  const directMessage =
    getString(data.paymentInstructionsMessage) ||
    getString(data.paymentInstructions) ||
    getString(data.message);

  if (directMessage) {
    return { paymentMessage: directMessage };
  }

  const reference = getString(data.reference) || getString(data.txRef) || "GRD-PAY";

  if (method === "bank_transfer") {
    const accountNumber = getString(data.accountNumber) || "Account details pending";
    const bankName = getString(data.bankName) || "Gridee Bank";
    const expiry = getString(data.expiresAt) || "15 minutes";

    return {
      paymentMessage: `Gridee payment: send NGN ${formatNaira(amountNGN)} to ${accountNumber} (${bankName}). Ref: ${reference}. Energy: ${kwh} kWh. Expires in ${expiry}.`
    };
  }

  const network = getString(data.network) || "your mobile money line";

  return {
    paymentMessage: `Gridee payment: complete the mobile money charge on ${network}. Amount: NGN ${formatNaira(amountNGN)}. Ref: ${reference}. Energy: ${kwh} kWh.`
  };
};
