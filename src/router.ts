type UssdRequest = {
  sessionId: string;
  serviceCode: string;
  phoneNumber: string;
  text: string;
};

const landingScreen = `CON Welcome to Gridee
1. Buy Tokens
2. Check Balance
3. History
4. Help`;

const splitText = (text: string): string[] =>
  text
    .split("*")
    .map((value) => value.trim())
    .filter(Boolean);

const isValidAmount = (value: string): boolean => /^\d+$/.test(value) && Number(value) > 0;

const formatCurrency = (value: string): string => `NGN ${Number(value).toLocaleString("en-NG")}`;

export const routeUssdMenu = ({ text, phoneNumber }: UssdRequest): string => {
  const inputs = splitText(text);
  const [firstChoice, secondChoice, thirdChoice] = inputs;

  if (inputs.length === 0) {
    return landingScreen;
  }

  switch (firstChoice) {
    case "1":
      if (inputs.length === 1) {
        return "CON Enter amount to buy in NGN:";
      }

      if (!isValidAmount(secondChoice)) {
        return "END Invalid amount. Enter a numeric amount greater than zero.";
      }

      if (inputs.length === 2) {
        return `CON Buy ${formatCurrency(secondChoice)} worth of tokens?
1. Confirm
2. Cancel`;
      }

      if (inputs.length === 3) {
        if (thirdChoice === "1") {
          return `END Token purchase request received for ${formatCurrency(secondChoice)}.
Phone: ${phoneNumber}`;
        }

        if (thirdChoice === "2") {
          return "END Token purchase cancelled.";
        }
      }

      return "END Invalid token purchase request.";

    case "2":
      if (inputs.length === 1) {
        return `END Balance lookup is not connected yet for ${phoneNumber}.`;
      }

      return "END Invalid balance request.";

    case "3":
      if (inputs.length === 1) {
        return `END No completed token purchases found yet for ${phoneNumber}.`;
      }

      return "END Invalid history request.";

    case "4":
      if (inputs.length === 1) {
        return `END Help:
- Buy Tokens: choose 1 and enter amount
- Balance: choose 2
- History: choose 3
Support: Gridee support team`;
      }

      return "END Invalid help request.";

    default:
      return "END Invalid option selected.";
  }
};
