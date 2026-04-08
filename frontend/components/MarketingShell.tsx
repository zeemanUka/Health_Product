import type { ReactNode } from "react";
import Link from "next/link";


type MarketingShellProps = {
  children: ReactNode;
};


export function MarketingShell({ children }: MarketingShellProps) {
  return (
    <div className="site-frame">
      <header className="topbar">
        <Link className="brandmark" href="/">
          CareScript
        </Link>
        <nav className="topnav">
          <a href="#product">Product</a>
          <a href="#workflow">Workflow</a>
          <a href="#readiness">Readiness</a>
        </nav>
      </header>
      <main>{children}</main>
    </div>
  );
}

