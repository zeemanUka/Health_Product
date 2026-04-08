import { ClerkProvider } from "@clerk/nextjs";
import type { AppProps } from "next/app";

import "../styles/globals.css";


export default function App({ Component, pageProps }: AppProps) {
  return (
    <ClerkProvider
      {...pageProps}
      afterSignOutUrl="/"
      signInUrl="/sign-in"
      appearance={{
        variables: {
          colorPrimary: "#cb5b37",
          colorBackground: "#fff9f2",
          colorText: "#18201d",
          colorTextSecondary: "#3d4542",
          colorNeutral: "#d5c8b6",
          borderRadius: "1rem",
        },
      }}
    >
      <Component {...pageProps} />
    </ClerkProvider>
  );
}
