import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authPageHref, REQUEST_PATH_HEADER } from "@/lib/continue-path";
import { getCurrent } from "./queries";

/**
 * The signed-in user, for a protected page. Without one, the browser goes to
 * the sign-in page, which brings the user back to this page afterwards.
 */
export async function requireUser() {
  const user = await getCurrent();
  if (!user) {
    const requested = (await headers()).get(REQUEST_PATH_HEADER);
    redirect(authPageHref("/sign-in", requested));
  }
  return user;
}
