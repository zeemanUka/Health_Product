import Link from "next/link";

import { MarketingShell } from "../components/MarketingShell";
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
  "Next.js Pages Router with TypeScript",
  "FastAPI service boundary with environment-based config",
  "Placeholder subscription gate available",
  "OpenRouter planned for note transformation",
  "Resend planned for server-side email delivery",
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
            <Link className="primary-action" href="/app">
              Open app scaffold
            </Link>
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
            <strong>Subscription gate ready</strong>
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
          <h2>Phase 1 focuses on shape, not placeholders that get thrown away.</h2>
        </div>
        <div className="band-card">
          <p>
            The backend now includes scoped patient APIs and a placeholder
            subscription gate, while the frontend exposes the flat-color settings
            experience for activating that gated state.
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
