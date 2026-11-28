import { useQuery } from "@tanstack/react-query";
import { paths as apiPaths } from "@/config/api-paths";
import { client } from "@/lib/rpc";

interface ResponseType {
    id: string;
    name: string;
    email: string;
}

export const useCurrent = () => {
  const query = useQuery({
    queryKey: ["current"],
    queryFn: async () => {
        try {
            const { data: responseData } = await client.get<ResponseType>(
                apiPaths.auth.me.getHref(),
                {
                    withCredentials: true,
                }
            );
            return responseData;
        }catch(error){
            return null;
        }
    },
  });

  return query;
};