import { SignedIn, SignedOut } from "@clerk/nextjs";
import Link from "next/link";

import { MarketingShell } from "../components/MarketingShell";
import { withClerkPublicProps } from "../lib/auth";
import { apiUrl } from "../lib/env";


const productSignals = [
  {
    title: "Cleaner handoff",
    body: "Turn dense consultation notes into patient-ready language without moving clinical reasoning into the browser.",
  },
  {
    title: "One workflow",
    body: "Capture notes, transform them, review the outbound summary, and send the follow-up from one place.",
  },
  {
    title: "Built for traceability",
    body: "The stack is organized for auth scoping, SQLite persistence, and server-side integrations from the start.",
  },
];

const readinessItems = [
  "Next.js Pages Router with Clerk-authenticated protected pages",
  "FastAPI service boundary with environment-based config",
  "Placeholder subscription gate available in backend and frontend",
  "OpenRouter note transformation endpoints already live",
  "Resend-backed delivery endpoints ready for workflow UI",
];


export default function HomePage() {
  return (
    <MarketingShell>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Doctor-facing workflow</p>
          <h1>Consultation notes in. Patient-ready summaries out.</h1>
          <p className="supporting-copy">
            CareScript is being assembled as a monorepo for clinicians who want
            clear patient follow-up without stitching together notes, summaries,
            and email delivery by hand.
          </p>
          <div className="hero-actions">
            <SignedOut>
              <Link className="primary-action" href="/sign-in" prefetch={false}>
                Sign in to continue
              </Link>
            </SignedOut>
            <SignedIn>
              <Link className="primary-action" href="/app" prefetch={false}>
                Open workspace
              </Link>
            </SignedIn>
            <a className="secondary-action" href="#product">
              Review scope
            </a>
          </div>
        </div>
        <div className="hero-panel">
          <div className="hero-stat">
            <span>Backend</span>
            <strong>{apiUrl}</strong>
          </div>
          <div className="hero-stat accent-panel">
            <span>Current state</span>
            <strong>Protected workspace ready</strong>
          </div>
        </div>
      </section>

      <section className="feature-grid" id="product">
        {productSignals.map((item) => (
          <article className="feature-card" key={item.title}>
            <h2>{item.title}</h2>
            <p>{item.body}</p>
          </article>
        ))}
      </section>

      <section className="workflow-band" id="workflow">
        <div className="band-copy">
          <p className="eyebrow">Workflow direction</p>
          <h2>The frontend now authenticates first and talks to the backend with session tokens.</h2>
        </div>
        <div className="band-card">
          <p>
            The app now has a protected shell, a backend-aware settings surface,
            and scaffolded pages for the clinician workflow without shipping
            fake browser-side integrations.
          </p>
        </div>
      </section>

      <section className="readiness-grid" id="readiness">
        <div className="readiness-copy">
          <p className="eyebrow">Readiness</p>
          <h2>Locked implementation defaults</h2>
        </div>
        <ul className="readiness-list">
          {readinessItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </MarketingShell>
  );
}


export const getServerSideProps = withClerkPublicProps();
