import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { paths as apiPaths } from "@/config/api-paths";

// On the Next.js server (inside Docker) "localhost" is the client
// container itself, so server-side calls use the internal address.
// An empty NEXT_PUBLIC_API_URL means this site itself: next.config.ts
// forwards /api/v1 to the API (the hosted preview).
const apiBase =
  typeof window === "undefined"
    ? (process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "")
    : (process.env.NEXT_PUBLIC_API_URL ?? "");

/** Main client used by the app. Carries the refresh interceptor below. */
export const client = axios.create({
  baseURL: `${apiBase}/api/v1`,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

// Used only for the refresh call. It has no interceptor, so a 401 from
// /auth/refresh can never re-enter the handler: this is the loop guard.
const refreshClient = axios.create({
  baseURL: client.defaults.baseURL,
  withCredentials: true,
});

// A 401 from these means bad credentials, not an expired session:
// refreshing would only replace the real error with the refresh error.
const NO_REFRESH_URLS: readonly string[] = [
  apiPaths.auth.login.getHref(),
  apiPaths.auth.register.getHref(),
  apiPaths.auth.refresh.getHref(),
];

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

// One refresh at a time: requests that fail while it runs wait on it.
// The token lives in an httpOnly cookie, so nothing is passed back:
// the retry simply re-sends the fresh cookie.
let refreshInFlight: Promise<void> | null = null;

const refreshSession = () => {
  refreshInFlight ??= refreshClient
    .post(apiPaths.auth.refresh.getHref())
    .then(() => undefined)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
};

const shouldRefresh = (error: AxiosError): error is AxiosError & { config: RetriableConfig } => {
  const config = error.config as RetriableConfig | undefined;
  return (
    error.response?.status === 401 &&
    config !== undefined &&
    !config._retry &&
    !NO_REFRESH_URLS.includes(config.url ?? "")
  );
};

client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (!shouldRefresh(error)) throw error;

    const originalRequest = error.config;
    originalRequest._retry = true;

    // If the refresh fails, its error propagates to the caller.
    await refreshSession();
    return client(originalRequest);
  },
);
