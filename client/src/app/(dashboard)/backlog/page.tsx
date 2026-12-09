import { Suspense } from "react";
import { requireUser } from "@/features/auth/require-user";
import { BacklogPicking } from "@/features/schedule/components/backlog-picking"

export default async function BacklogPage(){
    await requireUser();

    return (
        <div>
            <Suspense fallback={null}>
                <BacklogPicking/>
            </Suspense>
        </div>
    );
}
