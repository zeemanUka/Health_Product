import Link from "next/link";


const launchTasks = [
  "Connect Clerk session handling",
  "Wire patient and visit APIs",
  "Add subscription gating",
  "Enable OpenRouter transforms",
  "Enable Resend delivery",
];


export default function AppPage() {
  return (
    <div className="app-page">
      <section className="app-hero">
        <div>
          <p className="eyebrow">Phase 1 scaffold</p>
          <h1>Application workspace is ready for feature wiring.</h1>
          <p className="supporting-copy">
            The route exists now so later phases can attach authentication,
            patient workflows, and note transformation without reshaping the
            app shell.
          </p>
        </div>
        <Link className="primary-action" href="/">
          Back to landing
        </Link>
      </section>

      <section className="task-panel">
        <h2>Next implementation targets</h2>
        <ul className="task-list">
          {launchTasks.map((task) => (
            <li key={task}>{task}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

