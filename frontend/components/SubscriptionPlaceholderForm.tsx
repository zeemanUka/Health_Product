import { useState, type FormEvent } from "react";

import {
  PLACEHOLDER_PLAN_NAME,
  buildMaskedCard,
  getDefaultBillingForm,
  type BillingFormState,
  type BillingPreviewState,
  validateBillingForm,
} from "../lib/subscription";


const initialPreviewState: BillingPreviewState = {
  status: "inactive",
  planName: null,
  activatedAt: null,
  maskedCard: null,
};


export function SubscriptionPlaceholderForm() {
  const [form, setForm] = useState<BillingFormState>(getDefaultBillingForm());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<BillingPreviewState>(initialPreviewState);
  const [message, setMessage] = useState<string | null>(null);

  function updateField<Key extends keyof BillingFormState>(
    key: Key,
    value: BillingFormState[Key],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!(key in current)) {
        return current;
      }

      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationErrors = validateBillingForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setMessage(null);
      return;
    }

    setErrors({});
    setPreview({
      status: "active",
      planName: PLACEHOLDER_PLAN_NAME,
      activatedAt: new Date().toISOString(),
      maskedCard: buildMaskedCard(form.cardNumber),
    });
    setForm(getDefaultBillingForm());
    setMessage(
      "Placeholder access is now active. Card details were validated and then cleared from the form.",
    );
  }

  function handleCancel() {
    setPreview(initialPreviewState);
    setForm(getDefaultBillingForm());
    setErrors({});
    setMessage("Placeholder access returned to inactive status.");
  }

  const isActive = preview.status === "active";
  const activatedAtLabel = preview.activatedAt
    ? new Date(preview.activatedAt).toLocaleString()
    : "Not activated yet";

  return (
    <section className="settings-grid">
      <div className="status-stack">
        <article className={isActive ? "status-card active" : "status-card"}>
          <div className="status-row">
            <p className="eyebrow">Subscription</p>
            <span className={isActive ? "status-pill active" : "status-pill"}>
              {isActive ? "Active" : "Inactive"}
            </span>
          </div>
          <h2>{isActive ? "CareScript access is unlocked." : "Access is still gated."}</h2>
          <p>
            {isActive
              ? "This placeholder plan now mirrors the subscribed state the backend expects before app data routes can be used."
              : "Complete the card-form placeholder flow to unlock subscribed-only routes and settings access."}
          </p>
          <dl className="status-detail-list">
            <div>
              <dt>Plan</dt>
              <dd>{preview.planName ?? "No plan selected"}</dd>
            </div>
            <div>
              <dt>Activated</dt>
              <dd>{activatedAtLabel}</dd>
            </div>
            <div>
              <dt>Card preview</dt>
              <dd>{preview.maskedCard ?? "No masked card available"}</dd>
            </div>
          </dl>
          {isActive ? (
            <button className="secondary-button" onClick={handleCancel} type="button">
              Return to inactive
            </button>
          ) : null}
        </article>

        <article className="note-card">
          <p className="eyebrow">Current rule</p>
          <h2>No real charging</h2>
          <p>
            This placeholder screen validates card-shaped data and flips subscription
            status, but it does not charge, tokenize, or persist raw card details.
          </p>
        </article>
      </div>

      <article className="billing-form-card">
        <div className="form-heading">
          <p className="eyebrow">Placeholder checkout</p>
          <h2>Enter card details to unlock the subscription gate.</h2>
          <p>
            The form clears sensitive values after a successful activation and keeps
            only the access state plus a masked preview.
          </p>
        </div>

        <form className="billing-form" onSubmit={handleSubmit}>
          <label className="field">
            <span>Cardholder name</span>
            <input
              autoComplete="cc-name"
              name="cardholderName"
              onChange={(event) => updateField("cardholderName", event.target.value)}
              placeholder="Dr Ada Okafor"
              type="text"
              value={form.cardholderName}
            />
            {errors.cardholderName ? <small>{errors.cardholderName}</small> : null}
          </label>

          <label className="field">
            <span>Card number</span>
            <input
              autoComplete="cc-number"
              inputMode="numeric"
              name="cardNumber"
              onChange={(event) => updateField("cardNumber", event.target.value)}
              placeholder="4242 4242 4242 4242"
              type="text"
              value={form.cardNumber}
            />
            {errors.cardNumber ? <small>{errors.cardNumber}</small> : null}
          </label>

          <div className="field-row">
            <label className="field">
              <span>Expiry month</span>
              <input
                autoComplete="cc-exp-month"
                inputMode="numeric"
                max="12"
                min="1"
                name="expiryMonth"
                onChange={(event) => updateField("expiryMonth", event.target.value)}
                placeholder="12"
                type="number"
                value={form.expiryMonth}
              />
              {errors.expiryMonth ? <small>{errors.expiryMonth}</small> : null}
            </label>

            <label className="field">
              <span>Expiry year</span>
              <input
                autoComplete="cc-exp-year"
                inputMode="numeric"
                max="2100"
                min="2026"
                name="expiryYear"
                onChange={(event) => updateField("expiryYear", event.target.value)}
                placeholder="2030"
                type="number"
                value={form.expiryYear}
              />
              {errors.expiryYear ? <small>{errors.expiryYear}</small> : null}
            </label>

            <label className="field">
              <span>CVC</span>
              <input
                autoComplete="cc-csc"
                inputMode="numeric"
                name="cvc"
                onChange={(event) => updateField("cvc", event.target.value)}
                placeholder="123"
                type="password"
                value={form.cvc}
              />
              {errors.cvc ? <small>{errors.cvc}</small> : null}
            </label>
          </div>

          <label className="checkbox-field">
            <input
              checked={form.agreedToPlaceholderTerms}
              name="agreedToPlaceholderTerms"
              onChange={(event) =>
                updateField("agreedToPlaceholderTerms", event.target.checked)
              }
              type="checkbox"
            />
            <span>
              I understand this is a placeholder subscription flow and not real
              payment processing.
            </span>
          </label>
          {errors.agreedToPlaceholderTerms ? (
            <p className="form-error">{errors.agreedToPlaceholderTerms}</p>
          ) : null}

          <div className="form-actions">
            <button className="primary-action" type="submit">
              Activate placeholder access
            </button>
          </div>
        </form>

        {message ? <p className="form-message">{message}</p> : null}
      </article>
    </section>
  );
}
