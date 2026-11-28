import { redirect } from "next/navigation";
import { getCurrent } from "@/features/auth/queries";
import { ActionTimeLine } from "@/features/actions/components/action"


const ActionsPage = async () => {
    const user = await getCurrent();

    if (!user) redirect("/sign-in");

    return (
        <ActionTimeLine/>
    )
}

export default ActionsPage;