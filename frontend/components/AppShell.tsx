import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/router";


type AppShellProps = {
  title: string;
  eyebrow: string;
  description: string;
  children: ReactNode;
};

const navItems = [
  { href: "/app", label: "Overview" },
  { href: "/settings", label: "Settings" },
];


export function AppShell({
  title,
  eyebrow,
  description,
  children,
}: AppShellProps) {
  const router = useRouter();

  return (
    <div className="site-frame">
      <div className="app-shell">
        <aside className="app-sidebar">
          <Link className="app-brandmark" href="/">
            CareScript
          </Link>
          <nav className="app-nav" aria-label="Application">
            {navItems.map((item) => {
              const isActive = router.pathname === item.href;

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
          <div className="app-sidebar-card">
            <p className="eyebrow">Billing mode</p>
            <strong>Placeholder gate</strong>
            <p>
              Card fields validate and unlock subscription state, but no payment
              processor or card storage exists in this flow.
            </p>
          </div>
        </aside>

        <div className="app-content">
          <header className="app-header">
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
