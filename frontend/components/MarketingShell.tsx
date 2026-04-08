import type { ReactNode } from "react";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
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
          <a href="#how-it-works">How it works</a>
          <a href="#benefits">Benefits</a>
        </nav>
        <div className="topbar-actions">
          <SignedOut>
            <SignInButton mode="modal">
              <button className="secondary-action" type="button">
                Sign in
              </button>
            </SignInButton>
          </SignedOut>
          <SignedIn>
            <Link className="primary-action" href="/app" prefetch={false}>
              Open workspace
            </Link>
            <div className="user-button-frame">
              <UserButton afterSignOutUrl="/" />
            </div>
          </SignedIn>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
