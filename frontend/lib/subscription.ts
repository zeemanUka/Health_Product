export const PLACEHOLDER_PLAN_NAME = "CareScript Placeholder Access";

export type BillingFormState = {
  cardholderName: string;
  cardNumber: string;
  expiryMonth: string;
  expiryYear: string;
  cvc: string;
  agreedToPlaceholderTerms: boolean;
};

export type BillingPreviewState = {
  status: "inactive" | "active";
  planName: string | null;
  activatedAt: string | null;
  maskedCard: string | null;
};

export function getDefaultBillingForm(): BillingFormState {
  return {
    cardholderName: "",
    cardNumber: "",
    expiryMonth: "",
    expiryYear: "",
    cvc: "",
    agreedToPlaceholderTerms: false,
  };
}

export function normalizeDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function buildMaskedCard(value: string): string {
  const digits = normalizeDigits(value);
  const lastFour = digits.slice(-4);
  return lastFour ? `•••• •••• •••• ${lastFour}` : "••••";
}

export function validateBillingForm(
  form: BillingFormState,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const cardNumber = normalizeDigits(form.cardNumber);
  const cvc = normalizeDigits(form.cvc);
  const month = Number(form.expiryMonth);
  const year = Number(form.expiryYear);
  const now = new Date();

  if (form.cardholderName.trim().length < 2) {
    errors.cardholderName = "Enter the clinician name shown on the card.";
  }

  if (cardNumber.length < 12 || cardNumber.length > 19) {
    errors.cardNumber = "Use a card number with 12 to 19 digits.";
  }

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    errors.expiryMonth = "Use a month from 1 to 12.";
  }

  if (!Number.isInteger(year) || year < now.getFullYear() || year > 2100) {
    errors.expiryYear = "Use a valid four-digit year.";
  } else if (month >= 1 && month <= 12) {
    const monthIndex = month - 1;
    if (
      year === now.getFullYear() &&
      monthIndex < now.getMonth()
    ) {
      errors.expiryYear = "Expiry date cannot be in the past.";
    }
  }

  if (cvc.length < 3 || cvc.length > 4) {
    errors.cvc = "Use a 3 or 4 digit CVC.";
  }

  if (!form.agreedToPlaceholderTerms) {
    errors.agreedToPlaceholderTerms =
      "You need to confirm the placeholder billing terms.";
  }

  return errors;
}
