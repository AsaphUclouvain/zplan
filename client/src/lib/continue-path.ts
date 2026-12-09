// Where to send the user after they sign in: the page they tried to open.
// Only a path on this site is kept, so ?continue= can't send anyone to
// another site (an open redirect). The API applies the same rule.

export const DEFAULT_AFTER_SIGN_IN = "/";

/** Request header, set by src/proxy.ts, that tells server components which page was asked for. */
export const REQUEST_PATH_HEADER = "x-zplan-path";

/** Pages that make no sense to return to after signing in. */
const AUTH_PAGES = ["/sign-in", "/sign-up"];

export function safeContinuePath(raw: string | string[] | null | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    AUTH_PAGES.some((page) => value === page || value.startsWith(`${page}?`) || value.startsWith(`${page}/`))
  ) {
    return DEFAULT_AFTER_SIGN_IN;
  }
  return value;
}

/** /sign-in or /sign-up, carrying the page to come back to when there is one. */
export function authPageHref(page: "/sign-in" | "/sign-up", continuePath?: string | null): string {
  const target = safeContinuePath(continuePath);
  return target === DEFAULT_AFTER_SIGN_IN
    ? page
    : `${page}?${new URLSearchParams({ continue: target })}`;
}
