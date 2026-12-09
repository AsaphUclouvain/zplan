"use client"

import { useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { Button } from "@/components/ui/button";

// A full-page navigation, not an API call: the API redirects to Google,
// Google redirects back to /api/v1/auth/google/callback, and the API sets
// the session cookies and sends the browser back to the web app.
const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "";

export const googleSignInHref = (continueUrl = "/") =>
  `${apiBase}/api/v1/auth/google?${new URLSearchParams({ continue_url: continueUrl })}`;

interface GoogleSignInButtonProps {
  label: string;
  disabled?: boolean;
  /** The page to open once signed in. */
  continuePath?: string;
}

export function GoogleSignInButton({ label, disabled, continuePath = "/" }: GoogleSignInButtonProps) {
  const [leaving, setLeaving] = useState(false);

  return (
    <Button
      asChild
      variant="outline"
      size="lg"
      className="w-full py-7"
      aria-disabled={disabled || leaving}
    >
      <a
        href={googleSignInHref(continuePath)}
        onClick={(event) => {
          if (disabled || leaving) {
            event.preventDefault();
            return;
          }
          setLeaving(true);
        }}
        className={disabled || leaving ? "pointer-events-none opacity-60" : undefined}
      >
        <FcGoogle className="w-6 h-6" />
        {leaving ? "Opening Google…" : label}
      </a>
    </Button>
  );
}
