import axios, { AxiosInstance, InternalAxiosRequestConfig } from "axios";
 
// ─────────────────────────────────────────────────────────────
// 1. Main client — used by the app, carries the interceptor
// ─────────────────────────────────────────────────────────────
// On the Next.js server (inside Docker) "localhost" is the client
// container itself, so server-side calls use the internal address.
const apiBase =
  typeof window === "undefined"
    ? (process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL)
    : process.env.NEXT_PUBLIC_API_URL;

export const client = axios.create({
  baseURL: `${apiBase}/api/v1`,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// ─────────────────────────────────────────────────────────────
// 2. Bare instance — used ONLY for the refresh call.
//    No interceptors attached, so it structurally cannot
//    recurse back into itself on a 401. This is the loop guard.
// ─────────────────────────────────────────────────────────────
const refreshClient: AxiosInstance = axios.create({
  baseURL: client.defaults.baseURL,
  withCredentials: true,
});

// ─────────────────────────────────────────────────────────────
// Queue machinery — same shape as the Bearer version, but the
// "token" is gone. Queued requests don't need a value passed
// back, they just need to know refresh succeeded or failed.
// ─────────────────────────────────────────────────────────────
let isRefreshing = false;
let failedQueue: Array<{
  resolve: () => void;
  reject: (error: unknown) => void;
}> = [];

const processQueue = (error: unknown) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });
  failedQueue = [];
};

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    if (error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      // A refresh is already in flight — wait for it instead of
      // firing a second /auth/refresh call.
      return new Promise<void>((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then(() => client(originalRequest));
      // no header patch needed: the browser already re-sent
      // the fresh cookie by the time this retry fires
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      // refreshClient has zero interceptors → cannot trigger this
      // handler again, even if /auth/refresh itself returns 401.
      await refreshClient.post("/auth/refresh");

      processQueue(null);
      return client(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError);

      // Refresh token is dead — clear client state / redirect.
      // window.location.href = "/login";

      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);