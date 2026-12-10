"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authPageHref } from "@/lib/continue-path";

/** Top-right link of the auth pages: to sign up from sign in, to sign in from sign up. */
export function AuthNavLink() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const continuePath = searchParams.get("continue");
  const onSignUp = pathname === "/sign-up";

  return (
    <Button variant="ghost" asChild>
      <Link href={authPageHref(onSignUp ? "/sign-in" : "/sign-up", continuePath)}>
        {onSignUp ? "Sign in" : "Create account"}
      </Link>
    </Button>
  );
}
