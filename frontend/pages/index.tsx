import { SignedIn, SignedOut } from "@clerk/nextjs";
import Link from "next/link";

import { MarketingShell } from "../components/MarketingShell";
import { withClerkPublicProps } from "../lib/auth";


const productSignals = [
  {
    title: "Clear patient follow-up",
    body: "Turn your visit notes into plain-language summaries patients can understand—without retyping or pasting between tools.",
  },
  {
    title: "One calm workflow",
    body: "Capture notes, generate a structured visit summary, review the email, and send from a single workspace.",
  },
  {
    title: "Built for real practices",
    body: "Signed-in access, scoped data, and delivery settings you control—so the product stays aligned with how you work.",
  },
];

const howItWorks = [
  "Sign in securely and open your workspace.",
  "Record or type consultation notes for each visit.",
  "Generate a visit summary and patient email draft when you are ready.",
  "Review, edit, and send the follow-up from the same screen.",
];

const benefits = [
  "Less time reformatting notes into patient-friendly language.",
  "Consistent structure for visit summaries and next steps.",
  "Email preview before anything is sent to the patient.",
  "Patients, visits, and settings organized in one place.",
];


export default function HomePage() {
  return (
    <MarketingShell>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">For clinicians</p>
          <h1>From consultation notes to patient-ready follow-up.</h1>
          <p className="supporting-copy">
            CareScript helps you move from raw visit documentation to a reviewed summary and email—so
            handoffs stay accurate and patients leave with clarity.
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
              See what it does
            </a>
          </div>
        </div>
        <div className="hero-panel">
          <div className="hero-stat">
            <span>Designed around visits</span>
            <strong>Notes, summary, and email in one flow</strong>
          </div>
          <div className="hero-stat accent-panel">
            <span>Your workspace</span>
            <strong>Private, sign-in protected access</strong>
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

      <section className="workflow-band" id="how-it-works">
        <div className="band-copy">
          <p className="eyebrow">How it works</p>
          <h2>A straightforward path from documentation to follow-up.</h2>
        </div>
        <div className="band-card">
          <ul className="readiness-list">
            {howItWorks.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="readiness-grid" id="benefits">
        <div className="readiness-copy">
          <p className="eyebrow">Why teams use it</p>
          <h2>Less friction between the visit and the message.</h2>
        </div>
        <ul className="readiness-list">
          {benefits.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </MarketingShell>
  );
}


export const getServerSideProps = withClerkPublicProps();
