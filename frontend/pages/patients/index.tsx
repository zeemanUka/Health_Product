import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useDeferredValue, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/router";

import { AppShell } from "../../components/AppShell";
import {
  ApiError,
  type CurrentUser,
  type Patient,
  type Visit,
  createPatient,
  fetchCurrentUser,
  fetchPatientVisits,
  fetchPatients,
  fetchTags,
  updatePatient,
} from "../../lib/api";
import { withProtectedPage } from "../../lib/auth";
import {
  formatDateLabel,
  formatDateTimeLabel,
  formatEmailStatusLabel,
  formatTransformStatusLabel,
} from "../../lib/format";


type SortValue = "last_visit_desc" | "last_visit_asc" | "name_asc" | "name_desc";
type EditorMode = "create" | "edit";

const sortOptions: Array<{ value: SortValue; label: string }> = [
  { value: "last_visit_desc", label: "Last visit: newest first" },
  { value: "last_visit_asc", label: "Last visit: oldest first" },
  { value: "name_asc", label: "Name: A to Z" },
  { value: "name_desc", label: "Name: Z to A" },
];


function getSingleQueryValue(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0] || "";
  }

  return value || "";
}


function normalizeTagNames(value: string) {
  const seen = new Set<string>();

  return value
    .split(/[\n,]/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .filter((tag) => {
      const normalized = tag.toLowerCase();

      if (seen.has(normalized)) {
        return false;
      }

      seen.add(normalized);
      return true;
    });
}


function formatTagInput(tagNames: string[]) {
  return tagNames.join(", ");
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


export default function PatientsPage() {
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState<SortValue>("last_visit_desc");
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [editorMode, setEditorMode] = useState<EditorMode>("edit");
  const [patientName, setPatientName] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingVisits, setLoadingVisits] = useState(false);
  const [saving, setSaving] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [routeReady, setRouteReady] = useState(false);
  const [directoryVersion, setDirectoryVersion] = useState(0);
  const deferredQuery = useDeferredValue(query);

  const selectedPatient =
    patients.find((patient) => patient.id === selectedPatientId) || null;
  const tagNames = normalizeTagNames(tagInput);

  useEffect(() => {
    if (!router.isReady) {
      return;
    }

    const nextQuery = getSingleQueryValue(router.query.q);
    const nextTag = getSingleQueryValue(router.query.tag);
    const nextDateFrom = getSingleQueryValue(router.query.from);
    const nextDateTo = getSingleQueryValue(router.query.to);
    const nextSort = getSingleQueryValue(router.query.sort);
    const nextPatientId = getSingleQueryValue(router.query.patient);
    const nextMode = getSingleQueryValue(router.query.mode) === "new" ? "create" : "edit";

    setQuery((current) => (current === nextQuery ? current : nextQuery));
    setSelectedTag((current) => (current === nextTag ? current : nextTag));
    setDateFrom((current) => (current === nextDateFrom ? current : nextDateFrom));
    setDateTo((current) => (current === nextDateTo ? current : nextDateTo));
    setSort(
      nextSort === "last_visit_asc" ||
        nextSort === "name_asc" ||
        nextSort === "name_desc" ||
        nextSort === "last_visit_desc"
        ? nextSort
        : "last_visit_desc",
    );
    setSelectedPatientId((current) => (current === nextPatientId ? current : nextPatientId));
    setEditorMode((current) => (current === nextMode ? current : nextMode));
    setRouteReady(true);
  }, [
    router.isReady,
    router.query.from,
    router.query.mode,
    router.query.patient,
    router.query.q,
    router.query.sort,
    router.query.tag,
    router.query.to,
  ]);

  useEffect(() => {
    if (!routeReady || !router.isReady) {
      return;
    }

    const nextParams = new URLSearchParams();

    if (query.trim()) {
      nextParams.set("q", query.trim());
    }
    if (selectedTag) {
      nextParams.set("tag", selectedTag);
    }
    if (dateFrom) {
      nextParams.set("from", dateFrom);
    }
    if (dateTo) {
      nextParams.set("to", dateTo);
    }
    if (sort !== "last_visit_desc") {
      nextParams.set("sort", sort);
    }
    if (selectedPatientId) {
      nextParams.set("patient", selectedPatientId);
    }
    if (editorMode === "create") {
      nextParams.set("mode", "new");
    }

    const currentParams = new URLSearchParams();
    const currentQuery = {
      q: getSingleQueryValue(router.query.q),
      tag: getSingleQueryValue(router.query.tag),
      from: getSingleQueryValue(router.query.from),
      to: getSingleQueryValue(router.query.to),
      sort: getSingleQueryValue(router.query.sort),
      patient: getSingleQueryValue(router.query.patient),
      mode: getSingleQueryValue(router.query.mode),
    };

    Object.entries(currentQuery).forEach(([key, value]) => {
      if (value) {
        currentParams.set(key, value);
      }
    });

    if (currentParams.toString() === nextParams.toString()) {
      return;
    }

    void router.replace(
      `${router.pathname}${nextParams.toString() ? `?${nextParams.toString()}` : ""}`,
      undefined,
      { shallow: true },
    );
  }, [
    dateFrom,
    dateTo,
    editorMode,
    query,
    routeReady,
    router,
    selectedPatientId,
    selectedTag,
    sort,
  ]);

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
          setError(
            loadError instanceof Error ? loadError.message : "Unable to load your account.",
          );
        }
      }
    }

    void loadCurrentUser();

    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded]);

  useEffect(() => {
    if (!isLoaded || !routeReady) {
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
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
            sort,
            pageSize: 40,
          }),
          fetchTags(getToken),
        ]);

        if (cancelled) {
          return;
        }

        setPatients(patientResponse.items);
        setTags(tagResponse.items);
        setLocked(false);

        if (editorMode === "create") {
          return;
        }

        if (
          selectedPatientId &&
          patientResponse.items.some((patient) => patient.id === selectedPatientId)
        ) {
          return;
        }

        if (patientResponse.items[0]) {
          setSelectedPatientId(patientResponse.items[0].id);
        } else {
          setSelectedPatientId("");
        }
      } catch (loadError) {
        if (cancelled) {
          return;
        }

        if (loadError instanceof ApiError && loadError.statusCode === 403) {
          setLocked(true);
          setPatients([]);
          setTags([]);
          setVisits([]);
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
  }, [
    dateFrom,
    dateTo,
    deferredQuery,
    directoryVersion,
    editorMode,
    getToken,
    isLoaded,
    routeReady,
    selectedPatientId,
    selectedTag,
    sort,
  ]);

  useEffect(() => {
    if (!isLoaded || !selectedPatientId || editorMode === "create" || locked) {
      setVisits([]);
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
              : "Unable to load patient visit history.",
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
  }, [editorMode, getToken, isLoaded, locked, selectedPatientId]);

  useEffect(() => {
    if (editorMode !== "create") {
      return;
    }

    setPatientName("");
    setPatientEmail("");
    setTagInput(selectedTag ? selectedTag : "");
  }, [editorMode, selectedTag]);

  useEffect(() => {
    if (editorMode !== "edit" || !selectedPatient) {
      return;
    }

    setPatientName(selectedPatient.name);
    setPatientEmail(selectedPatient.email || "");
    setTagInput(formatTagInput(selectedPatient.tag_names));
  }, [editorMode, selectedPatient]);

  function openCreateMode() {
    setEditorMode("create");
    setSelectedPatientId("");
    setVisits([]);
    setNotice(null);
    setError(null);
  }

  function selectPatient(patientId: string) {
    setEditorMode("edit");
    setSelectedPatientId(patientId);
    setNotice(null);
    setError(null);
  }

  function clearFilters() {
    setQuery("");
    setSelectedTag("");
    setDateFrom("");
    setDateTo("");
    setSort("last_visit_desc");
  }

  function addKnownTag(tag: string) {
    const nextTags = normalizeTagNames(tagInput);

    if (!nextTags.includes(tag)) {
      setTagInput(formatTagInput([...nextTags, tag]));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    setError(null);

    if (!patientName.trim()) {
      setError("Patient name is required.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: patientName.trim(),
        email: patientEmail.trim() || null,
        tag_names: tagNames,
      };

      if (editorMode === "create") {
        const createdPatient = await createPatient(getToken, payload);
        setPatients((current) => [createdPatient, ...current]);
        setSelectedPatientId(createdPatient.id);
        setEditorMode("edit");
        setNotice("Patient record created.");
        setDirectoryVersion((current) => current + 1);
      } else if (selectedPatientId) {
        const updatedPatient = await updatePatient(getToken, selectedPatientId, payload);
        setPatients((current) =>
          current.map((patient) =>
            patient.id === updatedPatient.id ? updatedPatient : patient,
          ),
        );
        setNotice("Patient record updated.");
        setDirectoryVersion((current) => current + 1);
      }

      const refreshedTags = await fetchTags(getToken);
      setTags(refreshedTags.items);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to save the patient record.",
      );
    } finally {
      setSaving(false);
    }
  }

  const filterActive =
    Boolean(query.trim()) ||
    Boolean(selectedTag) ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    sort !== "last_visit_desc";

  const editorTitle =
    editorMode === "create"
      ? "Create a patient record."
      : selectedPatient
        ? `Edit ${selectedPatient.name}.`
        : "Select a patient.";

  return (
    <AppShell
      currentUser={currentUser}
      description="Search and filter your list, open a patient to edit details, and jump straight into a consultation when you need to."
      eyebrow="Patients"
      title="Patient directory and records."
    >
      <section className="panel filter-panel patient-filter-panel">
        <label className="field">
          <span>Search patients</span>
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by patient name"
            type="search"
            value={query}
          />
        </label>
        <label className="field">
          <span>Tag filter</span>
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
        <label className="field">
          <span>From</span>
          <input
            onChange={(event) => setDateFrom(event.target.value)}
            type="date"
            value={dateFrom}
          />
        </label>
        <label className="field">
          <span>To</span>
          <input
            onChange={(event) => setDateTo(event.target.value)}
            type="date"
            value={dateTo}
          />
        </label>
        <label className="field">
          <span>Sort</span>
          <select onChange={(event) => setSort(event.target.value as SortValue)} value={sort}>
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <div className="filter-actions">
          <button className="secondary-button" onClick={clearFilters} type="button">
            Clear filters
          </button>
          <button className="primary-action" onClick={openCreateMode} type="button">
            New patient
          </button>
        </div>
      </section>

      {locked ? (
        <section className="panel empty-panel">
          <p className="eyebrow">Access required</p>
          <h2>Patient features need active access.</h2>
          <p>
            You are signed in, but the patient directory stays closed until you activate placeholder access in
            Settings.
          </p>
          <Link className="primary-action" href="/settings">
            Open settings
          </Link>
        </section>
      ) : null}

      {!locked ? (
        <section className="content-grid patient-management-grid">
          <article className="panel feature-panel patient-list-panel">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Directory</p>
                <h2>
                  {loading
                    ? "Loading patients"
                    : `${patients.length} ${patients.length === 1 ? "patient" : "patients"} in view`}
                </h2>
              </div>
              <div className="action-cluster">
                {filterActive ? <span className="state-chip">Filters active</span> : null}
                <Link className="secondary-button" href="/consultations/new">
                  Start consultation
                </Link>
              </div>
            </div>

            {loading ? <p className="state-copy">Loading the patient directory.</p> : null}
            {!loading && patients.length === 0 ? (
              <div className="callout-card">
                <strong>No patients match the current filters.</strong>
                <p>Clear filters or create a new patient record from this page.</p>
              </div>
            ) : null}

            {!loading && patients.length > 0 ? (
              <div className="stack-list">
                {patients.map((patient) => (
                  <button
                    className={
                      editorMode === "edit" && selectedPatientId === patient.id
                        ? "patient-row active"
                        : "patient-row"
                    }
                    key={patient.id}
                    onClick={() => selectPatient(patient.id)}
                    type="button"
                  >
                    <div className="list-card-main">
                      <strong>{patient.name}</strong>
                      <p>{patient.email || "No email on file"}</p>
                    </div>
                    <div className="list-card-meta">
                      <span>{patient.tag_names.join(", ") || "No tags"}</span>
                      <span>Last visit {formatDateTimeLabel(patient.last_visit_at)}</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : null}
          </article>

          <div className="stack-column">
            <article className="panel feature-panel patient-editor-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Patient details</p>
                  <h2>{editorTitle}</h2>
                </div>
                {editorMode === "edit" && selectedPatient ? (
                  <button className="secondary-button" onClick={openCreateMode} type="button">
                    Create another
                  </button>
                ) : null}
              </div>

              {editorMode === "edit" && !selectedPatient ? (
                <div className="callout-card">
                  <strong>Select a patient to edit details.</strong>
                  <p>
                    The detail pane supports tag updates and email changes without leaving the
                    directory view.
                  </p>
                </div>
              ) : (
                <form className="stack-form" onSubmit={handleSubmit}>
                  <label className="field">
                    <span>Name</span>
                    <input
                      onChange={(event) => setPatientName(event.target.value)}
                      placeholder="Jordan Stone"
                      type="text"
                      value={patientName}
                    />
                  </label>

                  <label className="field">
                    <span>Email</span>
                    <input
                      onChange={(event) => setPatientEmail(event.target.value)}
                      placeholder="jordan@example.com"
                      type="email"
                      value={patientEmail}
                    />
                  </label>

                  <label className="field">
                    <span>Tags</span>
                    <textarea
                      onChange={(event) => setTagInput(event.target.value)}
                      placeholder="follow-up needed, hypertension"
                      rows={4}
                      value={tagInput}
                    />
                  </label>

                  <div className="chip-row">
                    {tagNames.map((tag) => (
                      <span className="tag-chip" key={tag}>
                        {tag}
                      </span>
                    ))}
                    {!tagNames.length ? <span className="state-copy">No tags parsed yet.</span> : null}
                  </div>

                  {tags.length > 0 ? (
                    <div className="chip-row">
                      {tags.map((tag) => (
                        <button
                          className="chip-button"
                          key={tag}
                          onClick={() => addKnownTag(tag)}
                          type="button"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <div className="form-actions">
                    <button className="primary-action" disabled={saving} type="submit">
                      {saving
                        ? "Saving"
                        : editorMode === "create"
                          ? "Create patient"
                          : "Save patient"}
                    </button>
                  </div>
                </form>
              )}
            </article>

            <article className="panel feature-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Recent visits</p>
                  <h2>
                    {selectedPatient ? `History for ${selectedPatient.name}` : "Visit history"}
                  </h2>
                </div>
              </div>

              {!selectedPatient || editorMode === "create" ? (
                <div className="callout-card">
                  <strong>Select a patient to inspect recent visits.</strong>
                  <p>
                    Recent visit dates help confirm that the directory sort and date filters align
                    with actual patient activity.
                  </p>
                </div>
              ) : null}

              {selectedPatient && editorMode === "edit" ? (
                <>
                  {loadingVisits ? <p className="state-copy">Loading visit history.</p> : null}
                  {!loadingVisits && visits.length === 0 ? (
                    <div className="callout-card">
                      <strong>No visits recorded yet.</strong>
                      <p>Start a consultation to create the first visit for this patient.</p>
                    </div>
                  ) : null}
                  {!loadingVisits && visits.length > 0 ? (
                    <div className="stack-list">
                      {visits.slice(0, 6).map((visit) => (
                        <article className="structured-card" key={visit.id}>
                          <strong>{formatDateLabel(visit.date_of_visit)}</strong>
                          <p>{formatTransformStatusLabel(visit.transform_status)}</p>
                          <p>{formatEmailStatusLabel(visit.email_status)}</p>
                        </article>
                      ))}
                    </div>
                  ) : null}
                </>
              ) : null}
            </article>
          </div>
        </section>
      ) : null}

      {notice ? <p className="form-message success">{notice}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
    </AppShell>
  );
}


export const getServerSideProps = withProtectedPage();
