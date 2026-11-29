import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrent } from "@/features/auth/queries";
import { BacklogPicking } from "@/features/schedule/components/backlog-picking"

export default async function BacklogPage(){
    const user = await getCurrent();

    if (!user) redirect("/sign-in");

    return (
        <div>
            <Suspense fallback={null}>
                <BacklogPicking/>
            </Suspense>
        </div>
    );
}
