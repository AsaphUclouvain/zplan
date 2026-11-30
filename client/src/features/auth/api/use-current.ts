import { useQuery } from "@tanstack/react-query";
import { paths as apiPaths } from "@/config/api-paths";
import { client } from "@/lib/rpc";
import { currentUserKey, type CurrentUser } from "../types";

/** GET /auth/me. Resolves to null when nobody is signed in. */
export const useCurrent = () => {
  return useQuery<CurrentUser | null>({
    queryKey: currentUserKey,
    queryFn: async () => {
      try {
        const { data } = await client.get<CurrentUser>(apiPaths.auth.me.getHref());
        return data;
      } catch {
        return null;
      }
    },
  });
};
