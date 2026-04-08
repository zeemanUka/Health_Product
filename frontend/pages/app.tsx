import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";

import { AppShell } from "../components/AppShell";
import {
  ApiError,
  type CurrentUser,
  type EmailSettings,
  type Patient,
  fetchCurrentUser,
  fetchEmailSettings,
  fetchPatients,
} from "../lib/api";
import { withProtectedPage } from "../lib/auth";


export default function AppPage() {
  const { getToken, isLoaded } = useAuth();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [emailSettings, setEmailSettings] = useState<EmailSettings | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [patientAccessLocked, setPatientAccessLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    let cancelled = false;

    async function loadPage() {
      setLoading(true);
      setError(null);

      try {
        const [user, settings] = await Promise.all([
          fetchCurrentUser(getToken),
          fetchEmailSettings(getToken),
        ]);

        if (cancelled) {
          return;
        }

        setCurrentUser(user);
        setEmailSettings(settings);

        try {
          const patientResponse = await fetchPatients(getToken, { pageSize: 4 });
          if (cancelled) {
            return;
          }

          setPatients(patientResponse.items);
          setPatientAccessLocked(false);
        } catch (patientError) {
          if (cancelled) {
            return;
          }

          if (patientError instanceof ApiError && patientError.statusCode === 403) {
            setPatientAccessLocked(true);
            setPatients([]);
          } else if (patientError instanceof Error) {
            setError(patientError.message);
          } else {
            setError("Unable to load patient preview.");
          }
        }
      } catch (loadError) {
        if (cancelled) {
          return;
        }

        if (loadError instanceof Error) {
          setError(loadError.message);
        } else {
          setError("Unable to load the workspace.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadPage();

    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded]);

  return (
    <AppShell
      currentUser={currentUser}
      description="Your dashboard for patients, consultations, profile, and delivery settings—everything stays tied to your signed-in account."
      eyebrow="Overview"
      title="Welcome to your workspace."
    >
      <section className="stats-grid">
        <article className="panel stat-card">
          <p className="eyebrow">Auth scope</p>
          <strong>{currentUser?.email || "Loading session"}</strong>
          <span>Signed-in sessions keep your data scoped to your account.</span>
        </article>
        <article className="panel stat-card">
          <p className="eyebrow">Subscription</p>
          <strong>
            {currentUser?.subscription_active ? "Active placeholder access" : "Activation required"}
          </strong>
          <span>
            {currentUser?.subscription_active
              ? currentUser.subscription_plan_name || "Placeholder access is unlocked."
              : "Turn on placeholder access in settings to use patient and consultation routes."}
          </span>
        </article>
        <article className="panel stat-card">
          <p className="eyebrow">Sender defaults</p>
          <strong>
            {emailSettings?.effective_sender_email || "Sender email still needed"}
          </strong>
          <span>
            {emailSettings?.can_send_email
              ? "Email settings are ready for the delivery workflow."
              : "Add sender defaults in settings before sending patient emails."}
          </span>
        </article>
        <article className="panel stat-card">
          <p className="eyebrow">Operations</p>
          <strong>
            {currentUser?.transforms_enabled === false || currentUser?.patient_email_enabled === false
              ? "Review workflow settings"
              : "All set"}
          </strong>
          <span>
            {currentUser?.transforms_enabled === false || currentUser?.patient_email_enabled === false
              ? "One or more consultation actions are disabled in settings."
              : "Visit summaries and patient email are available when visit details and sender settings are complete."}
          </span>
        </article>
      </section>

      <section className="content-grid">
        <article className="panel feature-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Patient preview</p>
              <h2>Recent patients</h2>
            </div>
            <Link className="secondary-button" href="/patients">
              Open directory
            </Link>
          </div>
          {loading ? <p className="state-copy">Loading patient preview.</p> : null}
          {!loading && patientAccessLocked ? (
            <div className="callout-card warning">
              <strong>Patient routes are still gated.</strong>
              <p>Activate placeholder access in settings before opening patient records.</p>
            </div>
          ) : null}
          {!loading && !patientAccessLocked && patients.length === 0 ? (
            <div className="callout-card">
              <strong>No patients yet.</strong>
              <p>The protected directory is ready, but the workspace does not have patient records yet.</p>
            </div>
          ) : null}
          {!loading && patients.length > 0 ? (
            <div className="stack-list">
              {patients.map((patient) => (
                <article className="list-card" key={patient.id}>
                  <div>
                    <strong>{patient.name}</strong>
                    <p>{patient.email || "No patient email on file"}</p>
                  </div>
                  <span>{patient.tag_names.join(", ") || "No tags yet"}</span>
                </article>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel feature-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Where to go next</p>
              <h2>Pick up where you left off.</h2>
            </div>
          </div>
          <ul className="task-list">
            <li>Patients: search, filter, and update records in one directory.</li>
            <li>Consultation: notes, visit summary, email preview, and send.</li>
            <li>Profile and settings: your name, sender details, and workflow options.</li>
          </ul>
        </article>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
    </AppShell>
  );
}


export const getServerSideProps = withProtectedPage();
