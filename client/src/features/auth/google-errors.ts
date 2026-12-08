// Reasons the API's Google callback sends back in /sign-in?error=...
const GOOGLE_ERRORS: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled.",
  google_failed: "Google sign-in didn't work. Please try again.",
  google_unavailable: "Google sign-in isn't available right now.",
};

export const googleErrorMessage = (code?: string | string[]) =>
  typeof code === "string" ? GOOGLE_ERRORS[code] : undefined;
