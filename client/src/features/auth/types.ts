import type { z } from "zod";
import type { loginSchema, registerSchema } from "./schemas";

/** Backend schema UserPublic. */
export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  auth_provider: "direct" | "google";
}

/** Backend schema AuthResponse (login, register, refresh). */
export interface AuthResponse {
  access_token: string;
  redirect_url: string | null;
  user: CurrentUser;
}

/** Login and register bodies also carry the page to return to (backend continue_url). */
export type LoginData = z.infer<typeof loginSchema> & { continue_url?: string };
export type RegisterData = z.infer<typeof registerSchema> & { continue_url?: string };

export const currentUserKey = ["current"] as const;
