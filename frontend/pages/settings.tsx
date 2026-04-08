import { useAuth } from "@clerk/nextjs";
import { startTransition, useEffect, useState, type FormEvent } from "react";

import { AppShell } from "../components/AppShell";
import {
  type CurrentUser,
  type EmailSettings,
  type OperationalSettings,
  type SubscriptionResponse,
  activateSubscription,
  cancelSubscription,
  fetchCurrentUser,
  fetchEmailSettings,
  fetchOperationalSettings,
  fetchSubscription,
  updateEmailSettings,
  updateOperationalSettings,
} from "../lib/api";
import { withProtectedPage } from "../lib/auth";
import {
  buildMaskedCard,
  getDefaultBillingForm,
  type BillingFormState,
  validateBillingForm,
} from "../lib/subscription";
import { formatDateTimeLabel } from "../lib/format";

export default function SettingsPage() {
  const { getToken, isLoaded } = useAuth();
  const currentYear = new Date().getFullYear();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionResponse | null>(null);
  const [emailSettings, setEmailSettings] = useState<EmailSettings | null>(null);
  const [operationalSettings, setOperationalSettings] = useState<OperationalSettings | null>(null);
  const [billingForm, setBillingForm] = useState<BillingFormState>(getDefaultBillingForm());
  const [billingErrors, setBillingErrors] = useState<Record<string, string>>({});
  const [billingNotice, setBillingNotice] = useState<string | null>(null);
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [senderNotice, setSenderNotice] = useState<string | null>(null);
  const [transformsEnabled, setTransformsEnabled] = useState(true);
  const [patientEmailEnabled, setPatientEmailEnabled] = useState(true);
  const [operationsNotice, setOperationsNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submittingBilling, setSubmittingBilling] = useState(false);
  const [submittingSender, setSubmittingSender] = useState(false);
  const [submittingOperations, setSubmittingOperations] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    let cancelled = false;

    async function loadSettings() {
      setLoading(true);
      setError(null);

      try {
        const [user, subscriptionResponse, emailSettingsResponse, operationalResponse] =
          await Promise.all([
            fetchCurrentUser(getToken),
            fetchSubscription(getToken),
            fetchEmailSettings(getToken),
            fetchOperationalSettings(getToken),
          ]);

        if (cancelled) {
          return;
        }

        setCurrentUser(user);
        setSubscription(subscriptionResponse);
        setEmailSettings(emailSettingsResponse);
        setOperationalSettings(operationalResponse);
        setSenderName(emailSettingsResponse.sender_name || "");
        setSenderEmail(emailSettingsResponse.sender_email || "");
        setTransformsEnabled(operationalResponse.transforms_enabled);
        setPatientEmailEnabled(operationalResponse.patient_email_enabled);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load settings.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadSettings();

    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded]);

  function updateBillingField<Key extends keyof BillingFormState>(
    key: Key,
    value: BillingFormState[Key],
  ) {
    startTransition(() => {
      setBillingForm((current) => ({ ...current, [key]: value }));
      setBillingErrors((current) => {
        if (!(key in current)) {
          return current;
        }

        const next = { ...current };
        delete next[key];
        return next;
      });
    });
  }

  async function handleActivate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationErrors = validateBillingForm(billingForm);

    if (Object.keys(validationErrors).length > 0) {
      setBillingErrors(validationErrors);
      setBillingNotice(null);
      return;
    }

    setSubmittingBilling(true);
    setBillingErrors({});
    setError(null);
    setBillingNotice(null);

    try {
      const response = await activateSubscription(getToken, {
        cardholder_name: billingForm.cardholderName,
        card_number: billingForm.cardNumber,
        expiry_month: Number(billingForm.expiryMonth),
        expiry_year: Number(billingForm.expiryYear),
        cvc: billingForm.cvc,
        agreed_to_placeholder_terms: billingForm.agreedToPlaceholderTerms,
      });

      setSubscription(response);
      setCurrentUser((current) =>
        current
          ? {
              ...current,
              subscription_active: response.is_active,
              subscription_status: response.status,
              subscription_plan_name: response.plan_name,
              subscription_activated_at: response.activated_at,
            }
          : current,
      );
      setBillingForm(getDefaultBillingForm());
      setBillingNotice(
        `Placeholder access is active. Card details were validated and cleared. Masked card preview: ${buildMaskedCard(billingForm.cardNumber)}.`,
      );
    } catch (activateError) {
      setError(
        activateError instanceof Error
          ? activateError.message
          : "Unable to activate placeholder access.",
      );
    } finally {
      setSubmittingBilling(false);
    }
  }

  async function handleCancel() {
    setSubmittingBilling(true);
    setError(null);
    setBillingNotice(null);

    try {
      const response = await cancelSubscription(getToken);
      setSubscription(response);
      setCurrentUser((current) =>
        current
          ? {
              ...current,
              subscription_active: response.is_active,
              subscription_status: response.status,
              subscription_plan_name: response.plan_name,
              subscription_activated_at: response.activated_at,
            }
          : current,
      );
      setBillingNotice("Placeholder access returned to inactive status.");
    } catch (cancelError) {
      setError(
        cancelError instanceof Error
          ? cancelError.message
          : "Unable to cancel placeholder access.",
      );
    } finally {
      setSubmittingBilling(false);
    }
  }

  async function handleSenderSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmittingSender(true);
    setError(null);
    setSenderNotice(null);

    try {
      const response = await updateEmailSettings(getToken, {
        sender_name: senderName.trim() ? senderName.trim() : null,
        sender_email: senderEmail.trim() ? senderEmail.trim() : null,
      });

      setEmailSettings(response);
      setSenderName(response.sender_name || "");
      setSenderEmail(response.sender_email || "");
      setCurrentUser((current) =>
        current
          ? {
              ...current,
              email_sender_name: response.sender_name,
              email_sender_email: response.sender_email,
            }
          : current,
      );
      setSenderNotice("Sender defaults saved.");
    } catch (senderError) {
      setError(
        senderError instanceof Error
          ? senderError.message
          : "Unable to update sender defaults.",
      );
    } finally {
      setSubmittingSender(false);
    }
  }

  async function handleOperationsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmittingOperations(true);
    setError(null);
    setOperationsNotice(null);

    try {
      const response = await updateOperationalSettings(getToken, {
        transforms_enabled: transformsEnabled,
        patient_email_enabled: patientEmailEnabled,
      });

      setOperationalSettings(response);
      setCurrentUser((current) =>
        current
          ? {
              ...current,
              transforms_enabled: response.transforms_enabled,
              patient_email_enabled: response.patient_email_enabled,
            }
          : current,
      );
      setOperationsNotice("Operational toggles saved.");
    } catch (operationsError) {
      setError(
        operationsError instanceof Error
          ? operationsError.message
          : "Unable to update operational settings.",
      );
    } finally {
      setSubmittingOperations(false);
    }
  }

  const isActive = subscription?.is_active ?? false;
  const operationalReady =
    (operationalSettings?.transforms_enabled ?? transformsEnabled) &&
    (operationalSettings?.patient_email_enabled ?? patientEmailEnabled);

  return (
    <AppShell
      currentUser={currentUser}
      description="Control placeholder access, sender identity, and the operational toggles that decide whether transforms and patient delivery routes should run."
      eyebrow="Settings"
      title="Manage access, delivery, and operational controls."
    >
      <section className="settings-grid settings-grid-expanded">
        <div className="status-stack">
          <article className={`panel status-card ${isActive ? "active" : ""}`}>
            <div className="status-row">
              <p className="eyebrow">Subscription</p>
              <span className={`status-pill ${isActive ? "active" : "inactive"}`}>
                {isActive ? "Active" : "Inactive"}
              </span>
            </div>
            <h2>{isActive ? "Protected routes are unlocked." : "Activate placeholder access."}</h2>
            <p>
              {loading
                ? "Loading subscription state."
                : isActive
                  ? "Patient, visit, transform, and delivery routes can now run as long as the operational toggles stay enabled."
                  : "The authenticated workspace is available, but subscribed-only backend routes remain blocked until placeholder access is active."}
            </p>
            <dl className="status-detail-list">
              <div>
                <dt>Plan</dt>
                <dd>{subscription?.plan_name || "No plan selected"}</dd>
              </div>
              <div>
                <dt>Activated</dt>
                <dd>{formatDateTimeLabel(subscription?.activated_at || null)}</dd>
              </div>
              <div>
                <dt>Mode</dt>
                <dd>{subscription?.placeholder_mode ? "Placeholder only" : "Not available"}</dd>
              </div>
            </dl>
            {isActive ? (
              <button
                className="secondary-button"
                disabled={submittingBilling}
                onClick={() => void handleCancel()}
                type="button"
              >
                Return to inactive
              </button>
            ) : null}
          </article>

          <article className={`panel note-card ${operationalReady ? "note-card-ready" : ""}`}>
            <p className="eyebrow">Operational guardrails</p>
            <h2>{operationalReady ? "Transforms and delivery are enabled." : "One or more routes are disabled."}</h2>
            <p>
              {operationalReady
                ? "The consultation workflow can transform notes and send patient email if the visit and sender prerequisites are satisfied."
                : "The backend now respects the toggles below, so disabled routes fail fast with a settings-specific message."}
            </p>
            <div className="status-detail-list compact-detail-list">
              <div>
                <dt>Transforms</dt>
                <dd>{transformsEnabled ? "Enabled" : "Disabled"}</dd>
              </div>
              <div>
                <dt>Patient email</dt>
                <dd>{patientEmailEnabled ? "Enabled" : "Disabled"}</dd>
              </div>
            </div>
          </article>

          <article className="panel note-card">
            <p className="eyebrow">Effective sender</p>
            <h2>{emailSettings?.effective_sender_email || "Sender email still needed"}</h2>
            <p>
              {emailSettings?.can_send_email
                ? `Patient email delivery will currently send as ${emailSettings.effective_sender_name || "CareScript"}.`
                : "Add a sender email before the delivery workflow can send patient follow-ups."}
            </p>
          </article>
        </div>

        <article className="panel billing-form-card">
          <div className="form-heading">
            <p className="eyebrow">Placeholder checkout</p>
            <h2>Control the subscribed route gate.</h2>
            <p>
              The browser validates card-shaped input, the backend flips the placeholder
              subscription state, and raw card details are not persisted.
            </p>
          </div>

          {!isActive ? (
            <form className="billing-form" onSubmit={handleActivate}>
              <label className="field">
                <span>Cardholder name</span>
                <input
                  autoComplete="cc-name"
                  onChange={(event) => updateBillingField("cardholderName", event.target.value)}
                  placeholder="Dr Ada Okafor"
                  type="text"
                  value={billingForm.cardholderName}
                />
                {billingErrors.cardholderName ? <small>{billingErrors.cardholderName}</small> : null}
              </label>

              <label className="field">
                <span>Card number</span>
                <input
                  autoComplete="cc-number"
                  inputMode="numeric"
                  onChange={(event) => updateBillingField("cardNumber", event.target.value)}
                  placeholder="4242 4242 4242 4242"
                  type="text"
                  value={billingForm.cardNumber}
                />
                {billingErrors.cardNumber ? <small>{billingErrors.cardNumber}</small> : null}
              </label>

              <div className="field-row">
                <label className="field">
                  <span>Expiry month</span>
                  <input
                    autoComplete="cc-exp-month"
                    inputMode="numeric"
                    max="12"
                    min="1"
                    onChange={(event) => updateBillingField("expiryMonth", event.target.value)}
                    placeholder="12"
                    type="number"
                    value={billingForm.expiryMonth}
                  />
                  {billingErrors.expiryMonth ? <small>{billingErrors.expiryMonth}</small> : null}
                </label>

                <label className="field">
                  <span>Expiry year</span>
                  <input
                    autoComplete="cc-exp-year"
                    inputMode="numeric"
                    max="2100"
                    min={currentYear}
                    onChange={(event) => updateBillingField("expiryYear", event.target.value)}
                    placeholder="2030"
                    type="number"
                    value={billingForm.expiryYear}
                  />
                  {billingErrors.expiryYear ? <small>{billingErrors.expiryYear}</small> : null}
                </label>

                <label className="field">
                  <span>CVC</span>
                  <input
                    autoComplete="cc-csc"
                    inputMode="numeric"
                    onChange={(event) => updateBillingField("cvc", event.target.value)}
                    placeholder="123"
                    type="password"
                    value={billingForm.cvc}
                  />
                  {billingErrors.cvc ? <small>{billingErrors.cvc}</small> : null}
                </label>
              </div>

              <label className="checkbox-field">
                <input
                  checked={billingForm.agreedToPlaceholderTerms}
                  onChange={(event) =>
                    updateBillingField("agreedToPlaceholderTerms", event.target.checked)
                  }
                  type="checkbox"
                />
                <span>
                  I understand this is a placeholder subscription flow and not real payment processing.
                </span>
              </label>
              {billingErrors.agreedToPlaceholderTerms ? (
                <p className="form-error">{billingErrors.agreedToPlaceholderTerms}</p>
              ) : null}

              <div className="form-actions">
                <button className="primary-action" disabled={submittingBilling} type="submit">
                  {submittingBilling ? "Activating access" : "Activate placeholder access"}
                </button>
              </div>
            </form>
          ) : (
            <div className="stack-list">
              <article className="list-card">
                <div className="list-card-main">
                  <strong>Placeholder access is already active.</strong>
                  <p>You can now use the protected patient and consultation routes until you turn it off.</p>
                </div>
              </article>
            </div>
          )}

          <form className="billing-form sender-form" onSubmit={handleSenderSubmit}>
            <div className="form-heading compact">
              <p className="eyebrow">Sender defaults</p>
              <h2>Set the sender used for patient email delivery.</h2>
            </div>

            <label className="field">
              <span>Sender name</span>
              <input
                onChange={(event) => setSenderName(event.target.value)}
                placeholder="Dr Ada Okafor"
                type="text"
                value={senderName}
              />
            </label>

            <label className="field">
              <span>Sender email</span>
              <input
                onChange={(event) => setSenderEmail(event.target.value)}
                placeholder="care@clinic.example"
                type="email"
                value={senderEmail}
              />
            </label>

            <div className="form-actions">
              <button className="secondary-button" disabled={submittingSender} type="submit">
                {submittingSender ? "Saving sender defaults" : "Save sender defaults"}
              </button>
            </div>
          </form>

          <form className="billing-form sender-form" onSubmit={handleOperationsSubmit}>
            <div className="form-heading compact">
              <p className="eyebrow">API toggles</p>
              <h2>Control which backend routes should stay available.</h2>
              <p>
                These toggles are enforced by the backend. Turning them off blocks
                the associated transform or delivery actions across the app.
              </p>
            </div>

            <label className="toggle-card">
              <div>
                <strong>Allow consultation transforms</strong>
                <p>Keep the OpenRouter-backed transform routes available in the consultation workflow.</p>
              </div>
              <input
                checked={transformsEnabled}
                onChange={(event) => setTransformsEnabled(event.target.checked)}
                type="checkbox"
              />
            </label>

            <label className="toggle-card">
              <div>
                <strong>Allow patient email delivery</strong>
                <p>Keep the Resend-backed email send route available after draft review.</p>
              </div>
              <input
                checked={patientEmailEnabled}
                onChange={(event) => setPatientEmailEnabled(event.target.checked)}
                type="checkbox"
              />
            </label>

            <div className="form-actions">
              <button className="secondary-button" disabled={submittingOperations} type="submit">
                {submittingOperations ? "Saving API toggles" : "Save API toggles"}
              </button>
            </div>
          </form>

          {billingNotice ? <p className="form-message">{billingNotice}</p> : null}
          {senderNotice ? <p className="form-message success">{senderNotice}</p> : null}
          {operationsNotice ? <p className="form-message success">{operationsNotice}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </AppShell>
  );
}


export const getServerSideProps = withProtectedPage();
