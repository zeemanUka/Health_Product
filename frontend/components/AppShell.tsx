import type { ReactNode } from "react";
import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/router";

import type { CurrentUser } from "../lib/api";


type AppShellProps = {
  title: string;
  eyebrow: string;
  description: string;
  currentUser: CurrentUser | null;
  children: ReactNode;
};

const navItems = [
  { href: "/app", label: "Overview" },
  { href: "/patients", label: "Patients" },
  { href: "/consultations/new", label: "Consultation" },
  { href: "/profile", label: "Profile" },
  { href: "/settings", label: "Settings" },
];


export function AppShell({
  title,
  eyebrow,
  description,
  currentUser,
  children,
}: AppShellProps) {
  const router = useRouter();
  const displayName =
    currentUser?.display_name ||
    [currentUser?.first_name, currentUser?.last_name].filter(Boolean).join(" ") ||
    currentUser?.email ||
    "Clinician";
  const profileLabel = [currentUser?.clinician_title, currentUser?.practice_name]
    .filter(Boolean)
    .join(" · ");
  const subscriptionLabel = currentUser
    ? currentUser.subscription_active
      ? currentUser.subscription_plan_name || "Placeholder access active"
      : "Activation required"
    : "Loading access state";
  const subscriptionTone = currentUser?.subscription_active ? "active" : "inactive";
  const senderLabel =
    currentUser?.email_sender_email || currentUser?.email || "Sender not configured";
  const operationsLabel = !currentUser
    ? "Loading operational state"
    : currentUser.transforms_enabled === false || currentUser.patient_email_enabled === false
      ? "Some actions disabled in settings"
      : "Transforms and delivery enabled";

  return (
    <div className="site-frame site-frame-app">
      <div className="app-layout">
        <aside className="app-sidebar panel">
          <Link className="app-brandmark" href="/">
            CareScript
          </Link>
          <div className="app-identity">
            <p className="eyebrow">Clinician</p>
            <strong>{displayName}</strong>
            <span>{profileLabel || currentUser?.email || "Authenticated session ready"}</span>
          </div>
          <nav className="app-nav" aria-label="Application">
            {navItems.map((item) => {
              const isActive =
                item.href === "/consultations/new"
                  ? router.pathname.startsWith("/consultations")
                  : item.href === "/patients"
                    ? router.pathname.startsWith("/patients")
                    : router.pathname === item.href;

              return (
                <Link
                  aria-current={isActive ? "page" : undefined}
                  className={isActive ? "app-nav-link active" : "app-nav-link"}
                  href={item.href}
                  key={item.href}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className={`app-sidebar-card ${subscriptionTone}`}>
            <div className="status-row">
              <p className="eyebrow">Access state</p>
              <span className={`status-pill ${subscriptionTone}`}>
                {currentUser?.subscription_active ? "Active" : "Needs setup"}
              </span>
            </div>
            <strong>{subscriptionLabel}</strong>
            <p>{senderLabel}</p>
            <p>{operationsLabel}</p>
          </div>
          <div className="user-button-bar">
            <UserButton afterSignOutUrl="/" />
          </div>
        </aside>

        <div className="app-content">
          <header className="app-header panel">
            <div>
              <p className="eyebrow">{eyebrow}</p>
              <h1>{title}</h1>
            </div>
            <p className="app-header-copy">{description}</p>
          </header>
          {children}
        </div>
      </div>
    </div>
  );
}
