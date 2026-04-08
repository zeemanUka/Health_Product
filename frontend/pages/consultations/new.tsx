import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import {
  startTransition,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { AppShell } from "../../components/AppShell";
import {
  ApiError,
  type CurrentUser,
  type EmailSettings,
  type Patient,
  type Visit,
  createPatientVisit,
  fetchCurrentUser,
  fetchEmailSettings,
  fetchPatients,
  fetchPatientVisits,
  sendVisitEmail,
  transformVisit,
  updateVisit,
} from "../../lib/api";
import { withProtectedPage } from "../../lib/auth";
import {
  formatDateLabel,
  formatDateTimeLabel,
  formatEmailStatusLabel,
  formatTransformStatusLabel,
} from "../../lib/format";


type StructuredVisitData = {
  visit_overview?: string;
  clinical_findings?: string[];
  diagnoses_or_impressions?: string[];
  medications_mentioned?: string[];
  tests_or_measurements?: string[];
  follow_up_needed?: boolean;
  follow_up_timeline?: string | null;
  cautions?: string[];
};

const structuredSections: Array<{
  key: keyof StructuredVisitData;
  title: string;
}> = [
  { key: "clinical_findings", title: "Clinical findings" },
  { key: "diagnoses_or_impressions", title: "Diagnoses and impressions" },
  { key: "medications_mentioned", title: "Medications mentioned" },
  { key: "tests_or_measurements", title: "Tests and measurements" },
  { key: "cautions", title: "Cautions" },
];


function getToday() {
  return new Date().toISOString().slice(0, 10);
}


function sortVisits(visits: Visit[]) {
  return [...visits].sort((left, right) => {
    const byDate =
      new Date(right.date_of_visit).getTime() - new Date(left.date_of_visit).getTime();

    if (byDate !== 0) {
      return byDate;
    }

    return new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime();
  });
}


function appendTranscript(currentValue: string, transcript: string) {
  const trimmedTranscript = transcript.trim();

  if (!trimmedTranscript) {
    return currentValue;
  }

  if (!currentValue.trim()) {
    return trimmedTranscript;
  }

  return `${currentValue.replace(/\s+$/, "")}\n${trimmedTranscript}`;
}


function mapDictationError(errorCode: string) {
  switch (errorCode) {
    case "no-speech":
      return "No speech was detected. Try again and speak clearly.";
    case "audio-capture":
      return "No microphone was detected for dictation.";
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission is blocked for this browser.";
    case "network":
      return "Browser speech recognition hit a network error.";
    default:
      return "Speech recognition could not continue.";
  }
}


function extractStructuredData(visit: Visit | null) {
  if (!visit?.structured_data || Array.isArray(visit.structured_data)) {
    return null;
  }

  return visit.structured_data as StructuredVisitData;
}


function parseNextSteps(value: string | null) {
  if (!value) {
    return [];
  }

  return value
    .split("\n")
    .map((line) => line.replace(/^- /, "").trim())
    .filter(Boolean);
}


function getRecognitionConstructor() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}


export default function NewConsultationPage() {
  const { getToken, isLoaded } = useAuth();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [emailSettings, setEmailSettings] = useState<EmailSettings | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [activeVisit, setActiveVisit] = useState<Visit | null>(null);
  const [dateOfVisit, setDateOfVisit] = useState(getToday());
  const [rawNotes, setRawNotes] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingVisits, setLoadingVisits] = useState(false);
  const [saving, setSaving] = useState(false);
  const [transforming, setTransforming] = useState(false);
  const [sending, setSending] = useState(false);
  const [locked, setLocked] = useState(false);
  const [dictationSupported, setDictationSupported] = useState(false);
  const [dictationState, setDictationState] = useState<"idle" | "listening" | "error">(
    "idle",
  );
  const [interimTranscript, setInterimTranscript] = useState("");
  const [dictationError, setDictationError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const manualDictationStopRef = useRef(false);

  useEffect(() => {
    setDictationSupported(Boolean(getRecognitionConstructor()));

    return () => {
      manualDictationStopRef.current = true;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    let cancelled = false;

    async function loadPage() {
      setLoading(true);
      setError(null);

      try {
        const [user, senderSettings, patientResponse] = await Promise.all([
          fetchCurrentUser(getToken),
          fetchEmailSettings(getToken),
          fetchPatients(getToken, { pageSize: 100 }),
        ]);

        if (cancelled) {
          return;
        }

        setCurrentUser(user);
        setEmailSettings(senderSettings);
        setPatients(patientResponse.items);
        setLocked(false);

        if (patientResponse.items[0]) {
          setSelectedPatientId((current) => current || patientResponse.items[0].id);
        }
      } catch (loadError) {
        if (cancelled) {
          return;
        }

        if (loadError instanceof ApiError && loadError.statusCode === 403) {
          setLocked(true);
          setPatients([]);
        } else if (loadError instanceof Error) {
          setError(loadError.message);
        } else {
          setError("Unable to load the consultation workspace.");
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

  useEffect(() => {
    if (!isLoaded || !selectedPatientId || locked) {
      return;
    }

    let cancelled = false;

    async function loadVisits() {
      setLoadingVisits(true);

      try {
        const response = await fetchPatientVisits(getToken, selectedPatientId);

        if (!cancelled) {
          setVisits(sortVisits(response.items));
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load previous consultations.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingVisits(false);
        }
      }
    }

    void loadVisits();

    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded, locked, selectedPatientId]);

  const selectedPatient =
    patients.find((patient) => patient.id === selectedPatientId) || null;
  const structuredData = extractStructuredData(activeVisit);
  const nextStepItems = parseNextSteps(activeVisit?.next_steps || null);
  const transformsEnabled = currentUser?.transforms_enabled ?? true;
  const patientEmailEnabled = currentUser?.patient_email_enabled ?? true;
  const visitIsDirty =
    dateOfVisit !== (activeVisit?.date_of_visit || getToday()) ||
    rawNotes !== (activeVisit?.raw_notes || "") ||
    emailSubject !== (activeVisit?.email_subject || "") ||
    emailBody !== (activeVisit?.email_body || "");
  const canTransform =
    transformsEnabled &&
    !transforming &&
    !sending &&
    rawNotes.trim().length > 0;
  const canSendEmail =
    patientEmailEnabled &&
    !sending &&
    !transforming &&
    Boolean(activeVisit) &&
    Boolean(selectedPatient?.email) &&
    Boolean(emailSettings?.can_send_email) &&
    emailSubject.trim().length > 0 &&
    emailBody.trim().length > 0;

  function hydrateFromVisit(visit: Visit | null) {
    setActiveVisit(visit);
    setDateOfVisit(visit?.date_of_visit || getToday());
    setRawNotes(visit?.raw_notes || "");
    setEmailSubject(visit?.email_subject || "");
    setEmailBody(visit?.email_body || "");
    setInterimTranscript("");
    setDictationError(null);
  }

  function upsertVisitState(visit: Visit) {
    setVisits((current) => sortVisits([visit, ...current.filter((item) => item.id !== visit.id)]));
    hydrateFromVisit(visit);
  }

  function openNewDraft() {
    setNotice(null);
    hydrateFromVisit(null);
  }

  function handlePatientChange(nextPatientId: string) {
    manualDictationStopRef.current = true;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setDictationState("idle");
    setSelectedPatientId(nextPatientId);
    setVisits([]);
    openNewDraft();
  }

  function validateDraftState() {
    if (!selectedPatientId) {
      return "Select a patient before saving the consultation.";
    }

    if (!rawNotes.trim()) {
      return "Add consultation notes before saving.";
    }

    if (
      (emailSubject.trim().length > 0 && emailBody.trim().length === 0) ||
      (emailBody.trim().length > 0 && emailSubject.trim().length === 0)
    ) {
      return "Email subject and body need to be filled together before saving preview edits.";
    }

    return null;
  }

  async function persistVisit(options?: { quiet?: boolean }) {
    const validationError = validateDraftState();

    if (validationError) {
      setError(validationError);
      return null;
    }

    setSaving(true);
    setError(null);

    try {
      let visit = activeVisit;

      if (visit) {
        visit = await updateVisit(getToken, visit.id, {
          date_of_visit: dateOfVisit,
          raw_notes: rawNotes.trim(),
          email_subject: emailSubject.trim() ? emailSubject.trim() : null,
          email_body: emailBody.trim() ? emailBody.trim() : null,
        });
      } else {
        visit = await createPatientVisit(getToken, selectedPatientId, {
          date_of_visit: dateOfVisit,
          raw_notes: rawNotes.trim(),
        });

        if (emailSubject.trim() || emailBody.trim()) {
          visit = await updateVisit(getToken, visit.id, {
            email_subject: emailSubject.trim() ? emailSubject.trim() : null,
            email_body: emailBody.trim() ? emailBody.trim() : null,
          });
        }
      }

      upsertVisitState(visit);
      if (!options?.quiet) {
        setNotice(activeVisit ? "Consultation changes saved." : "Consultation draft saved.");
      }
      return visit;
    } catch (persistError) {
      setError(
        persistError instanceof Error
          ? persistError.message
          : "Unable to save the consultation.",
      );
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    await persistVisit();
  }

  async function handleTransform() {
    setNotice(null);

    if (!transformsEnabled) {
      setError("Visit summaries are turned off in Settings.");
      return;
    }

    const savedVisit = await persistVisit({ quiet: true });

    if (!savedVisit) {
      return;
    }

    setTransforming(true);
    setError(null);

    try {
      const transformedVisit = await transformVisit(getToken, savedVisit.id);
      upsertVisitState(transformedVisit);
      setNotice("Visit summary and email draft are up to date.");
    } catch (transformError) {
      setError(
        transformError instanceof Error
          ? transformError.message
          : "Could not generate the visit summary. Try again.",
      );
    } finally {
      setTransforming(false);
    }
  }

  async function handleSendEmail() {
    setNotice(null);

    if (!patientEmailEnabled) {
      setError("Patient email delivery is disabled in settings.");
      return;
    }

    if (!selectedPatient?.email) {
      setError("Patient email is required before sending.");
      return;
    }

    if (!emailSettings?.can_send_email) {
      setError("Add sender defaults in settings before sending patient email.");
      return;
    }

    const savedVisit = await persistVisit({ quiet: true });

    if (!savedVisit) {
      return;
    }

    setSending(true);
    setError(null);

    try {
      const delivery = await sendVisitEmail(getToken, savedVisit.id);
      upsertVisitState(delivery.visit);
      setNotice(`Email sent to ${delivery.recipient_email} from ${delivery.sender_email}.`);
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "Unable to send the patient email.",
      );
    } finally {
      setSending(false);
    }
  }

  function handleVisitSelection(visit: Visit) {
    hydrateFromVisit(visit);
    setNotice(`Loaded consultation from ${formatDateLabel(visit.date_of_visit)}.`);
    setError(null);
  }

  function startDictation() {
    const Recognition = getRecognitionConstructor();

    if (!Recognition) {
      setDictationError("Browser speech recognition is not available here.");
      setDictationState("error");
      return;
    }

    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }

    manualDictationStopRef.current = false;
    setDictationError(null);
    setInterimTranscript("");
    setDictationState("listening");

    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let finalTranscript = "";
      let liveTranscript = "";

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript?.trim() || "";

        if (!transcript) {
          continue;
        }

        if (result.isFinal) {
          finalTranscript = `${finalTranscript} ${transcript}`.trim();
        } else {
          liveTranscript = `${liveTranscript} ${transcript}`.trim();
        }
      }

      setInterimTranscript(liveTranscript);

      if (finalTranscript) {
        startTransition(() => {
          setRawNotes((current) => appendTranscript(current, finalTranscript));
        });
      }
    };

    recognition.onerror = (event) => {
      recognitionRef.current = null;
      setInterimTranscript("");
      setDictationState("error");
      setDictationError(mapDictationError(event.error));
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setInterimTranscript("");

      if (manualDictationStopRef.current) {
        setDictationState("idle");
        manualDictationStopRef.current = false;
        return;
      }

      setDictationState((current) => (current === "error" ? "error" : "idle"));
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setDictationState("error");
      setDictationError("Speech recognition could not start.");
    }
  }

  function stopDictation() {
    manualDictationStopRef.current = true;
    recognitionRef.current?.stop();
  }

  return (
    <AppShell
      currentUser={currentUser}
      description="Capture notes, add dictation if you like, generate a visit summary, review the patient email, and send when you are ready—all on one screen."
      eyebrow="Consultation"
      title="Notes, summary, and patient follow-up."
    >
      {locked ? (
        <section className="panel empty-panel">
          <p className="eyebrow">Access required</p>
          <h2>Activate access to work on consultations.</h2>
          <p>
            You are signed in, but consultation features need active access. Turn on placeholder access in
            Settings to continue.
          </p>
          <Link className="primary-action" href="/settings">
            Open settings
          </Link>
        </section>
      ) : (
        <>
          {!transformsEnabled || !patientEmailEnabled ? (
            <section className="panel callout-strip">
              <div>
                <p className="eyebrow">Operational guardrail</p>
                <h2>Some consultation actions are disabled in settings.</h2>
                <p>
                  {[
                    !transformsEnabled ? "Visit summaries are off." : null,
                    !patientEmailEnabled ? "Patient email delivery is off." : null,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                </p>
              </div>
              <Link className="secondary-button" href="/settings">
                Review settings
              </Link>
            </section>
          ) : null}

          <section className="content-grid consultation-grid">
            <article className="panel feature-panel consultation-editor">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Editor</p>
                  <h2>{activeVisit ? "Edit the current consultation." : "Start a new consultation draft."}</h2>
                </div>
                <div className="action-cluster">
                  <button className="secondary-button" onClick={openNewDraft} type="button">
                    New draft
                  </button>
                  <button
                    className="primary-action"
                    disabled={saving || loading || patients.length === 0}
                    form="consultation-form"
                    type="submit"
                  >
                    {saving ? "Saving" : activeVisit ? "Save changes" : "Save draft"}
                  </button>
                </div>
              </div>

              {loading ? <p className="state-copy">Loading patient roster.</p> : null}
              {!loading && patients.length === 0 ? (
                <div className="callout-card">
                  <strong>No patients available yet.</strong>
                  <p>Add patient records before creating or editing consultations in the UI.</p>
                </div>
              ) : null}

              {!loading && patients.length > 0 ? (
                <form className="stack-form" id="consultation-form" onSubmit={handleSave}>
                  <div className="field-row">
                    <label className="field">
                      <span>Patient</span>
                      <select
                        onChange={(event) => handlePatientChange(event.target.value)}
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
                  </div>

                  <label className="field">
                    <span>Consultation notes</span>
                    <textarea
                      onChange={(event) => setRawNotes(event.target.value)}
                      placeholder="Document the visit, findings, decisions, cautions, and follow-up plan."
                      rows={12}
                      value={rawNotes}
                    />
                  </label>

                  <div className="dictation-bar">
                    <div>
                      <strong>Voice dictation</strong>
                      <p>
                        {dictationSupported
                          ? "Append spoken notes into the raw note field."
                          : "This browser does not expose the Web Speech API."}
                      </p>
                    </div>
                    <div className="action-cluster">
                      {dictationState === "listening" ? (
                        <button className="secondary-button" onClick={stopDictation} type="button">
                          Stop mic
                        </button>
                      ) : (
                        <button
                          className="secondary-button"
                          disabled={!dictationSupported}
                          onClick={startDictation}
                          type="button"
                        >
                          Start mic
                        </button>
                      )}
                      <span className={`status-pill ${dictationState === "listening" ? "active" : "inactive"}`}>
                        {dictationState === "listening" ? "Listening" : "Idle"}
                      </span>
                    </div>
                  </div>

                  {interimTranscript ? (
                    <div className="callout-card">
                      <strong>Live transcript</strong>
                      <p>{interimTranscript}</p>
                    </div>
                  ) : null}

                  {dictationError ? <p className="form-error">{dictationError}</p> : null}

                  <div className="action-cluster">
                    <button
                      className="secondary-button"
                      disabled={!canTransform}
                      onClick={() => void handleTransform()}
                      type="button"
                    >
                      {transforming
                        ? "Generating summary…"
                        : activeVisit
                          ? "Refresh summary"
                          : "Save and generate summary"}
                    </button>
                    {!transformsEnabled ? (
                      <span className="state-chip">Summaries off</span>
                    ) : null}
                    {visitIsDirty ? (
                      <span className="state-chip">Unsaved changes</span>
                    ) : null}
                  </div>
                </form>
              ) : null}
            </article>

            <div className="stack-column consultation-sidebar">
              <article className="panel feature-panel">
                <p className="eyebrow">Patient context</p>
                <h2>{selectedPatient?.name || "Choose a patient"}</h2>
                <p>{selectedPatient?.email || "No patient email on file yet."}</p>
                <ul className="task-list">
                  <li>Last visit: {formatDateTimeLabel(selectedPatient?.last_visit_at || null)}</li>
                  <li>Tags: {selectedPatient?.tag_names.join(", ") || "No tags yet"}</li>
                  <li>Sender: {emailSettings?.effective_sender_email || "Sender email still needed"}</li>
                  <li>Visit summaries: {transformsEnabled ? "On" : "Off in Settings"}</li>
                  <li>Email delivery: {patientEmailEnabled ? "On" : "Off in Settings"}</li>
                </ul>
              </article>

              <article className="panel feature-panel">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Recent consultations</p>
                    <h2>Load an existing consultation to edit it.</h2>
                  </div>
                </div>
                {loadingVisits ? <p className="state-copy">Loading saved consultations.</p> : null}
                {!loadingVisits && visits.length === 0 ? (
                  <div className="callout-card">
                    <strong>No saved consultations for this patient yet.</strong>
                    <p>Save a draft here and it will appear in this list for future edits.</p>
                  </div>
                ) : null}
                {!loadingVisits && visits.length > 0 ? (
                  <div className="stack-list">
                    {visits.map((visit) => (
                      <button
                        className={activeVisit?.id === visit.id ? "visit-picker active" : "visit-picker"}
                        key={visit.id}
                        onClick={() => handleVisitSelection(visit)}
                        type="button"
                      >
                        <strong>{formatDateLabel(visit.date_of_visit)}</strong>
                        <span>{formatTransformStatusLabel(visit.transform_status)}</span>
                        <span>{formatEmailStatusLabel(visit.email_status)}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </article>

              <article className="panel feature-panel">
                <p className="eyebrow">Workflow status</p>
                <h2>{activeVisit ? "The consultation is saved." : "This draft is still local."}</h2>
                <ul className="task-list">
                  <li>
                    Summary:{" "}
                    {activeVisit
                      ? formatTransformStatusLabel(activeVisit.transform_status)
                      : "Not started"}
                  </li>
                  <li>
                    Email:{" "}
                    {activeVisit ? formatEmailStatusLabel(activeVisit.email_status) : "Not started"}
                  </li>
                  <li>Summary updated: {formatDateTimeLabel(activeVisit?.transformed_at || null)}</li>
                  <li>Last sent: {formatDateTimeLabel(activeVisit?.email_sent_at || null)}</li>
                </ul>
              </article>
            </div>
          </section>

          <section className="content-grid consultation-results-grid">
            <article className="panel feature-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Visit summary</p>
                  <h2>
                    {structuredData
                      ? "Structured visit details are ready to review."
                      : "Generate a summary from your notes to fill this section."}
                  </h2>
                </div>
              </div>

              {structuredData ? (
                <div className="structured-stack">
                  <div className="callout-card">
                    <strong>Visit overview</strong>
                    <p>{structuredData.visit_overview || "No overview available."}</p>
                  </div>

                  <div className="structured-grid">
                    {structuredSections.map((section) => {
                      const value = structuredData[section.key];
                      const items = Array.isArray(value) ? value : [];

                      return (
                        <article className="structured-card" key={section.key}>
                          <strong>{section.title}</strong>
                          {items.length > 0 ? (
                            <ul className="plain-list">
                              {items.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          ) : (
                            <p>No items recorded.</p>
                          )}
                        </article>
                      );
                    })}
                  </div>

                  <div className="structured-grid compact">
                    <article className="structured-card">
                      <strong>Follow-up needed</strong>
                      <p>{structuredData.follow_up_needed ? "Yes" : "No"}</p>
                    </article>
                    <article className="structured-card">
                      <strong>Follow-up timeline</strong>
                      <p>{structuredData.follow_up_timeline || "No timeline recorded."}</p>
                    </article>
                  </div>

                  {activeVisit?.patient_summary ? (
                    <div className="callout-card">
                      <strong>Patient summary</strong>
                      <p>{activeVisit.patient_summary}</p>
                    </div>
                  ) : null}

                  {nextStepItems.length > 0 ? (
                    <div className="callout-card">
                      <strong>Next steps</strong>
                      <ul className="plain-list">
                        {nextStepItems.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="callout-card">
                  <strong>No visit summary yet.</strong>
                  <p>Save the consultation, then use “Save and generate summary” (or “Refresh summary”) to populate this section.</p>
                </div>
              )}
            </article>

            <article className="panel feature-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Patient email preview</p>
                  <h2>
                    {activeVisit?.email_subject
                      ? "Review and adjust the follow-up email before sending."
                      : "Generate a visit summary to create the first email draft."}
                  </h2>
                </div>
              </div>

              <div className="stack-form">
                <label className="field">
                  <span>Subject</span>
                  <input
                    onChange={(event) => setEmailSubject(event.target.value)}
                    placeholder="Your visit summary and next steps"
                    type="text"
                    value={emailSubject}
                  />
                </label>

                <label className="field">
                  <span>Email body</span>
                  <textarea
                    onChange={(event) => setEmailBody(event.target.value)}
                    placeholder="The patient-facing message will appear here after you generate a summary."
                    rows={14}
                    value={emailBody}
                  />
                </label>

                <div className="consultation-meta-grid">
                  <article className="structured-card">
                    <strong>Recipient</strong>
                    <p>{selectedPatient?.email || "Patient email is still required."}</p>
                  </article>
                  <article className="structured-card">
                    <strong>Sender</strong>
                    <p>{emailSettings?.effective_sender_email || "Sender defaults are still required."}</p>
                  </article>
                </div>

                <div className="action-cluster">
                  <button
                    className="secondary-button"
                    disabled={saving || !activeVisit}
                    onClick={() => void persistVisit()}
                    type="button"
                  >
                    {saving ? "Saving" : "Save preview edits"}
                  </button>
                  <button
                    className="primary-action"
                    disabled={!canSendEmail}
                    onClick={() => void handleSendEmail()}
                    type="button"
                  >
                    {sending ? "Sending" : "Send email"}
                  </button>
                </div>
              </div>
            </article>
          </section>
        </>
      )}

      {notice ? <p className="form-message success">{notice}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
    </AppShell>
  );
}


export const getServerSideProps = withProtectedPage();
