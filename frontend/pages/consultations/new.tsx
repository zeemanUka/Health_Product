import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useState, type FormEvent } from "react";

import { AppShell } from "../../components/AppShell";
import {
  ApiError,
  type CurrentUser,
  type Patient,
  type Visit,
  createPatientVisit,
  fetchCurrentUser,
  fetchPatients,
} from "../../lib/api";
import { withProtectedPage } from "../../lib/auth";
import { formatDateTimeLabel } from "../../lib/format";


function getToday() {
  return new Date().toISOString().slice(0, 10);
}


export default function NewConsultationPage() {
  const { getToken, isLoaded } = useAuth();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [dateOfVisit, setDateOfVisit] = useState(getToday());
  const [rawNotes, setRawNotes] = useState("");
  const [createdVisit, setCreatedVisit] = useState<Visit | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    let cancelled = false;

    async function loadPage() {
      setLoading(true);
      setError(null);

      try {
        const user = await fetchCurrentUser(getToken);
        if (cancelled) {
          return;
        }

        setCurrentUser(user);

        try {
          const patientResponse = await fetchPatients(getToken, { pageSize: 100 });
          if (cancelled) {
            return;
          }

          setPatients(patientResponse.items);
          setLocked(false);
        } catch (patientError) {
          if (cancelled) {
            return;
          }

          if (patientError instanceof ApiError && patientError.statusCode === 403) {
            setLocked(true);
            setPatients([]);
          } else if (patientError instanceof Error) {
            setError(patientError.message);
          } else {
            setError("Unable to load patients for consultation drafting.");
          }
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load the page.");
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

  const selectedPatient =
    patients.find((patient) => patient.id === selectedPatientId) || patients[0] || null;

  useEffect(() => {
    if (!selectedPatientId && patients[0]) {
      setSelectedPatientId(patients[0].id);
    }
  }, [patients, selectedPatientId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!selectedPatientId) {
      setError("Select a patient before saving the consultation draft.");
      return;
    }

    if (!rawNotes.trim()) {
      setError("Add consultation notes before saving.");
      return;
    }

    setSubmitting(true);

    try {
      const visit = await createPatientVisit(getToken, selectedPatientId, {
        date_of_visit: dateOfVisit,
        raw_notes: rawNotes.trim(),
      });

      setCreatedVisit(visit);
      setNotice("Consultation draft saved. Transformation and email review arrive in the next phase.");
      setRawNotes("");
      setDateOfVisit(getToday());
    } catch (submitError) {
      if (submitError instanceof Error) {
        setError(submitError.message);
      } else {
        setError("Unable to save the consultation draft.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell
      currentUser={currentUser}
      description="This page now stages real consultation input against the protected API while leaving transformation and delivery polish for the next workflow phase."
      eyebrow="Consultation"
      title="Capture a new consultation draft."
    >
      {locked ? (
        <section className="panel empty-panel">
          <p className="eyebrow">Access required</p>
          <h2>Activate placeholder access before creating consultation drafts.</h2>
          <p>
            The route is protected by Clerk authentication, but the backend still
            requires active placeholder access before visit creation is allowed.
          </p>
          <Link className="primary-action" href="/settings">
            Open settings
          </Link>
        </section>
      ) : (
        <section className="content-grid consultation-grid">
          <article className="panel feature-panel">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Draft</p>
                <h2>Save the raw note before the transform workflow arrives.</h2>
              </div>
            </div>
            {loading ? <p className="state-copy">Loading patient roster.</p> : null}
            {!loading && patients.length === 0 ? (
              <div className="callout-card">
                <strong>No patients available yet.</strong>
                <p>Add patient records before creating a consultation draft in the UI.</p>
              </div>
            ) : null}
            {!loading && patients.length > 0 ? (
              <form className="stack-form" onSubmit={handleSubmit}>
                <label className="field">
                  <span>Patient</span>
                  <select
                    onChange={(event) => setSelectedPatientId(event.target.value)}
                    value={selectedPatientId}
                  >
                    {patients.map((patient) => (
                      <option key={patient.id} value={patient.id}>
                        {patient.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Date of visit</span>
                  <input
                    onChange={(event) => setDateOfVisit(event.target.value)}
                    type="date"
                    value={dateOfVisit}
                  />
                </label>

                <label className="field">
                  <span>Raw consultation notes</span>
                  <textarea
                    onChange={(event) => setRawNotes(event.target.value)}
                    placeholder="Document the visit, findings, guidance, and any follow-up details."
                    rows={10}
                    value={rawNotes}
                  />
                </label>

                <div className="form-actions">
                  <button className="primary-action" disabled={submitting} type="submit">
                    {submitting ? "Saving draft" : "Save consultation draft"}
                  </button>
                </div>
              </form>
            ) : null}
          </article>

          <div className="stack-column">
            <article className="panel feature-panel">
              <p className="eyebrow">Selected patient</p>
              <h2>{selectedPatient?.name || "Choose a patient"}</h2>
              <p>{selectedPatient?.email || "No patient email on file yet."}</p>
              <ul className="task-list">
                <li>Last visit: {formatDateTimeLabel(selectedPatient?.last_visit_at || null)}</li>
                <li>Tags: {selectedPatient?.tag_names.join(", ") || "No tags yet"}</li>
              </ul>
            </article>

            <article className="panel feature-panel">
              <p className="eyebrow">Next workflow layer</p>
              <h2>The next phase extends this draft into a full clinician workflow.</h2>
              <ul className="task-list">
                <li>Voice dictation and note capture states.</li>
                <li>Transform trigger wired to OpenRouter output.</li>
                <li>Patient email preview and send action.</li>
              </ul>
            </article>

            {createdVisit ? (
              <article className="panel feature-panel success-panel">
                <p className="eyebrow">Saved</p>
                <h2>Draft created for {selectedPatient?.name || "the selected patient"}.</h2>
                <p>Visit date {createdVisit.date_of_visit}</p>
              </article>
            ) : null}
          </div>
        </section>
      )}

      {notice ? <p className="form-message success">{notice}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
    </AppShell>
  );
}


export const getServerSideProps = withProtectedPage();
