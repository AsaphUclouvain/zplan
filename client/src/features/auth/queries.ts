import { cache } from "react";
import { cookies } from "next/headers";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";

export const getCurrent = cache(async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  if (!token) {
    return null;
  }

  try {
    const res = await client.get(apiPaths.auth.me.getHref(), {
      headers: {
        Cookie: cookieStore.toString(),
      },
    });
    return res.data;
  } catch {
    return null;
  }
});