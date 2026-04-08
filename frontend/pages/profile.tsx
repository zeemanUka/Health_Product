import { useAuth, useUser } from "@clerk/nextjs";
import { useEffect, useState, type FormEvent } from "react";

import { AppShell } from "../components/AppShell";
import {
  type CurrentUser,
  fetchCurrentUser,
  updateProfileSettings,
} from "../lib/api";
import { withProtectedPage } from "../lib/auth";
import { formatDateTimeLabel } from "../lib/format";


function trimToNull(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}


export default function ProfilePage() {
  const { getToken, isLoaded } = useAuth();
  const { user } = useUser();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [clinicianTitle, setClinicianTitle] = useState("");
  const [practiceName, setPracticeName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    let cancelled = false;

    async function loadProfile() {
      setLoading(true);
      setError(null);

      try {
        const userProfile = await fetchCurrentUser(getToken);

        if (cancelled) {
          return;
        }

        setCurrentUser(userProfile);
        setDisplayName(userProfile.display_name || "");
        setClinicianTitle(userProfile.clinician_title || "");
        setPracticeName(userProfile.practice_name || "");
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load profile data.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const response = await updateProfileSettings(getToken, {
        display_name: trimToNull(displayName),
        clinician_title: trimToNull(clinicianTitle),
        practice_name: trimToNull(practiceName),
      });

      setCurrentUser((current) =>
        current
          ? {
              ...current,
              display_name: response.display_name,
              clinician_title: response.clinician_title,
              practice_name: response.practice_name,
            }
          : current,
      );
      setDisplayName(response.display_name || "");
      setClinicianTitle(response.clinician_title || "");
      setPracticeName(response.practice_name || "");
      setNotice("Clinician profile updated.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save profile settings.");
    } finally {
      setSaving(false);
    }
  }

  const profileHeading =
    currentUser?.display_name || user?.fullName || currentUser?.email || "Authenticated clinician";
  const lastSignInIso =
    user?.lastSignInAt ? new Date(user.lastSignInAt).toISOString() : null;

  return (
    <AppShell
      currentUser={currentUser}
      description="Review Clerk identity details, shape the clinician-facing profile, and confirm the integration settings that drive transforms and patient email delivery."
      eyebrow="Profile"
      title="Manage the clinician identity used across the app."
    >
      <section className="content-grid profile-grid">
        <article className="panel feature-panel">
          <p className="eyebrow">Clerk account</p>
          <h2>{profileHeading}</h2>
          <div className="status-detail-list profile-detail-list">
            <div>
              <dt>Email</dt>
              <dd>{user?.primaryEmailAddress?.emailAddress || currentUser?.email || "Not available"}</dd>
            </div>
            <div>
              <dt>User ID</dt>
              <dd>{user?.id || currentUser?.clerk_user_id || "Not available"}</dd>
            </div>
            <div>
              <dt>Last sign-in</dt>
              <dd>{formatDateTimeLabel(lastSignInIso)}</dd>
            </div>
            <div>
              <dt>Placeholder access</dt>
              <dd>{currentUser?.subscription_active ? "Active" : "Inactive"}</dd>
            </div>
          </div>
        </article>

        <article className="panel feature-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Clinician profile</p>
              <h2>Set the name and practice details shown in the workspace.</h2>
            </div>
            {currentUser?.subscription_active ? (
              <span className="status-pill active">Ready</span>
            ) : (
              <span className="status-pill inactive">Needs setup</span>
            )}
          </div>

          {loading ? <p className="state-copy">Loading clinician profile.</p> : null}

          {!loading ? (
            <form className="stack-form" onSubmit={handleSubmit}>
              <label className="field">
                <span>Display name</span>
                <input
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Dr Ada Okafor"
                  type="text"
                  value={displayName}
                />
              </label>

              <div className="field-row profile-field-row">
                <label className="field">
                  <span>Clinician title</span>
                  <input
                    onChange={(event) => setClinicianTitle(event.target.value)}
                    placeholder="Consultant Physician"
                    type="text"
                    value={clinicianTitle}
                  />
                </label>

                <label className="field">
                  <span>Practice name</span>
                  <input
                    onChange={(event) => setPracticeName(event.target.value)}
                    placeholder="Lakeside Clinic"
                    type="text"
                    value={practiceName}
                  />
                </label>
              </div>

              <div className="profile-preview-card">
                <strong>{displayName.trim() || "Display name not set"}</strong>
                <p>
                  {[clinicianTitle.trim(), practiceName.trim()]
                    .filter(Boolean)
                    .join(" · ") || "Add optional fields to make the clinician identity more descriptive."}
                </p>
              </div>

              <div className="form-actions">
                <button className="primary-action" disabled={saving} type="submit">
                  {saving ? "Saving profile" : "Save profile"}
                </button>
              </div>
            </form>
          ) : null}
        </article>
      </section>

      <section className="stats-grid stats-grid-operations">
        <article className="panel stat-card">
          <p className="eyebrow">Transforms</p>
          <strong>{currentUser?.transforms_enabled ? "Enabled" : "Disabled"}</strong>
          <span>The consultation transform route follows the operational setting stored in the backend.</span>
        </article>
        <article className="panel stat-card">
          <p className="eyebrow">Patient email</p>
          <strong>{currentUser?.patient_email_enabled ? "Enabled" : "Disabled"}</strong>
          <span>Patient delivery can be disabled without changing sender defaults or subscription state.</span>
        </article>
        <article className="panel stat-card">
          <p className="eyebrow">Sender identity</p>
          <strong>{currentUser?.email_sender_email || currentUser?.email || "Still needed"}</strong>
          <span>The effective sender can still fall back to the account email when defaults are missing.</span>
        </article>
      </section>

      {notice ? <p className="form-message success">{notice}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
    </AppShell>
  );
}


export const getServerSideProps = withProtectedPage();
