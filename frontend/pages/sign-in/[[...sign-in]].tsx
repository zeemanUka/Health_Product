import { SignIn } from "@clerk/nextjs";

import { withClerkPublicProps } from "../../lib/auth";


export default function SignInPage() {
  return (
    <div className="auth-page">
      <div className="auth-panel">
        <div className="auth-copy">
          <p className="eyebrow">Sign in</p>
          <h1>Access the clinician workspace.</h1>
          <p>
            Use your Clerk account to open the protected app routes and connect
            your session to the FastAPI backend.
          </p>
        </div>
        <div className="auth-card">
          <SignIn />
        </div>
      </div>
    </div>
  );
}


export const getServerSideProps = withClerkPublicProps();
