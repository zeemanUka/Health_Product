import Link from "next/link";

import { AppShell } from "../components/AppShell";

const progressCards = [
  {
    title: "Subscription gate",
    body: "Backend app routes can now be protected behind an active placeholder subscription state.",
  },
  {
    title: "Current unlock path",
    body: "Use the settings screen to move from inactive to active without storing raw card details.",
  },
  {
    title: "Next backend focus",
    body: "OpenRouter note transformation and Resend delivery can now assume a subscribed-only app path.",
  },
];

const rolloutSteps = [
  "Phase 1 scaffold complete",
  "Phase 2 backend foundation complete",
  "Phase 3 patient and visit API complete",
  "Phase 4 placeholder billing gate complete",
];


export default function AppPage() {
  return (
    <AppShell
      description="The app now has a visible billing gate and a backend subscription state that can protect subscribed-only routes."
      eyebrow="Application"
      title="The workspace now includes subscription gating."
    >
      <section className="overview-grid">
        {progressCards.map((card) => (
          <article className="app-card" key={card.title}>
            <h2>{card.title}</h2>
            <p>{card.body}</p>
          </article>
        ))}
      </section>

      <section className="overview-band">
        <div className="overview-band-copy">
          <p className="eyebrow">Status</p>
          <h2>Move to settings to activate placeholder access.</h2>
          <p>
            The settings screen includes the current card-entry experience, an
            active or inactive status panel, and the plan-state messaging that
            mirrors backend gating.
          </p>
        </div>
        <Link className="primary-action" href="/settings">
          Open settings
        </Link>
      </section>

      <section className="task-panel">
        <h2>Completed rollout steps</h2>
        <ul className="task-list">
          {rolloutSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>
      </section>
    </AppShell>
  );
}
