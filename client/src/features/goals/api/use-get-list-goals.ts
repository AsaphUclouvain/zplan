import { client } from "@/lib/rpc"
import { paths as apiPaths } from "@/config/api-paths"
import { useInfiniteQuery } from "@tanstack/react-query"

interface GoalItemType {
    goal_description?: string | null;
    id: string;
    description: string;
    start_date: string;
    deadline: string;
    status: "active" | "future";
    success_rate: number;
}

interface GoalDataType {
    page: number,
    limit: number,
    total: number,
    data: GoalItemType[];
};

interface GoalDataParamType {
    initialPage: number;
    limit: number;
}

export const useGetListGoal = (
    params: GoalDataParamType
) => {
    const query = useInfiniteQuery({
        queryKey: ["items", "goals", params.initialPage, params.limit],
        queryFn: async ({ pageParam }) => {
            const { data } = await client.get<GoalDataType>(
                apiPaths.goal.list.getHref(pageParam, params.limit)
            );

            return data;
        },
        initialPageParam: params.initialPage,
        getNextPageParam: ({ page, limit, total }) => {
            return page * limit >= total ? undefined : page + 1;
        }
    });

    return query;
}