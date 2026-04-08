import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useDeferredValue, useEffect, useState } from "react";

import { AppShell } from "../../components/AppShell";
import {
  ApiError,
  type CurrentUser,
  type Patient,
  fetchCurrentUser,
  fetchPatients,
  fetchTags,
} from "../../lib/api";
import { withProtectedPage } from "../../lib/auth";
import { formatDateTimeLabel } from "../../lib/format";


export default function PatientsPage() {
  const { getToken, isLoaded } = useAuth();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    let cancelled = false;

    async function loadCurrentUser() {
      try {
        const user = await fetchCurrentUser(getToken);
        if (!cancelled) {
          setCurrentUser(user);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load your account.");
        }
      }
    }

    void loadCurrentUser();

    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded]);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    let cancelled = false;

    async function loadDirectory() {
      setLoading(true);
      setError(null);

      try {
        const [patientResponse, tagResponse] = await Promise.all([
          fetchPatients(getToken, {
            q: deferredQuery || undefined,
            tag: selectedTag || undefined,
            pageSize: 24,
          }),
          fetchTags(getToken),
        ]);

        if (cancelled) {
          return;
        }

        setPatients(patientResponse.items);
        setTags(tagResponse.items);
        setLocked(false);
      } catch (loadError) {
        if (cancelled) {
          return;
        }

        if (loadError instanceof ApiError && loadError.statusCode === 403) {
          setLocked(true);
          setPatients([]);
          setTags([]);
          setError(null);
        } else if (loadError instanceof Error) {
          setError(loadError.message);
        } else {
          setError("Unable to load patient records.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadDirectory();

    return () => {
      cancelled = true;
    };
  }, [deferredQuery, getToken, isLoaded, selectedTag]);

  return (
    <AppShell
      currentUser={currentUser}
      description="The patient directory now uses the backend search surface through the Clerk-authenticated API client."
      eyebrow="Patients"
      title="Review the current patient directory."
    >
      <section className="panel filter-panel">
        <label className="field">
          <span>Search patients</span>
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name or email"
            type="search"
            value={query}
          />
        </label>
        <label className="field">
          <span>Filter by tag</span>
          <select
            onChange={(event) => setSelectedTag(event.target.value)}
            value={selectedTag}
          >
            <option value="">All tags</option>
            {tags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </label>
      </section>

      {locked ? (
        <section className="panel empty-panel">
          <p className="eyebrow">Access required</p>
          <h2>Patient routes are locked until placeholder access is active.</h2>
          <p>
            The auth integration is working, but the backend still requires an
            active placeholder subscription before it returns patient data.
          </p>
          <Link className="primary-action" href="/settings">
            Open settings
          </Link>
        </section>
      ) : null}

      {!locked ? (
        <section className="content-grid">
          <article className="panel feature-panel">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Directory</p>
                <h2>{loading ? "Loading patients" : `${patients.length} records available`}</h2>
              </div>
              <Link className="secondary-button" href="/consultations/new">
                Start consultation
              </Link>
            </div>
            {loading ? <p className="state-copy">Loading the patient directory.</p> : null}
            {!loading && patients.length === 0 ? (
              <div className="callout-card">
                <strong>No patients match the current filters.</strong>
                <p>The directory will populate here once patient records exist in the backend.</p>
              </div>
            ) : null}
            {!loading && patients.length > 0 ? (
              <div className="stack-list">
                {patients.map((patient) => (
                  <article className="list-card" key={patient.id}>
                    <div className="list-card-main">
                      <strong>{patient.name}</strong>
                      <p>{patient.email || "No email on file"}</p>
                    </div>
                    <div className="list-card-meta">
                      <span>{patient.tag_names.join(", ") || "No tags"}</span>
                      <span>Last visit {formatDateTimeLabel(patient.last_visit_at)}</span>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </article>

          <article className="panel feature-panel">
            <p className="eyebrow">Scope</p>
            <h2>This is the protected foundation, not the finished management UI.</h2>
            <ul className="task-list">
              <li>Search and tag filters are now backed by the API client.</li>
              <li>Ownership scoping comes from the same Clerk token the backend verifies.</li>
              <li>Create, edit, and richer patient workflows land in the next page phase.</li>
            </ul>
          </article>
        </section>
      ) : null}

      {error ? <p className="form-error">{error}</p> : null}
    </AppShell>
  );
}


export const getServerSideProps = withProtectedPage();
