import { useUser, useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";

import { AppShell } from "../components/AppShell";
import { type CurrentUser, fetchCurrentUser } from "../lib/api";
import { withProtectedPage } from "../lib/auth";
import { formatDateTimeLabel } from "../lib/format";


export default function ProfilePage() {
  const { getToken, isLoaded } = useAuth();
  const { user } = useUser();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    let cancelled = false;

    async function loadProfile() {
      try {
        const userProfile = await fetchCurrentUser(getToken);
        if (!cancelled) {
          setCurrentUser(userProfile);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load profile data.");
        }
      }
    }

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded]);

  return (
    <AppShell
      currentUser={currentUser}
      description="This profile view combines Clerk identity details with the backend user record that scopes the API."
      eyebrow="Profile"
      title="Inspect the authenticated clinician identity."
    >
      <section className="content-grid">
        <article className="panel feature-panel">
          <p className="eyebrow">Clerk account</p>
          <h2>{user?.fullName || currentUser?.display_name || "Authenticated clinician"}</h2>
          <ul className="task-list">
            <li>Email: {user?.primaryEmailAddress?.emailAddress || currentUser?.email || "Not available"}</li>
            <li>User ID: {user?.id || currentUser?.clerk_user_id || "Not available"}</li>
            <li>Last sign-in: {formatDateTimeLabel(user?.lastSignInAt ? new Date(user.lastSignInAt).toISOString() : null)}</li>
          </ul>
        </article>

        <article className="panel feature-panel">
          <p className="eyebrow">Backend account</p>
          <h2>The API record is synchronized from the auth session.</h2>
          <ul className="task-list">
            <li>Display name: {currentUser?.display_name || "Not available"}</li>
            <li>Sender email: {currentUser?.email_sender_email || "Not configured"}</li>
            <li>Subscription: {currentUser?.subscription_active ? "Active placeholder access" : "Inactive"}</li>
            <li>Activated: {formatDateTimeLabel(currentUser?.subscription_activated_at || null)}</li>
          </ul>
        </article>
      </section>

      {error ? <p className="form-error">{error}</p> : null}
    </AppShell>
  );
}


export const getServerSideProps = withProtectedPage();
