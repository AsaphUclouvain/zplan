import { redirect } from "next/navigation";
import { SignInCard } from "@/features/auth/components/sign-in-card";
import { getCurrent } from "@/features/auth/queries";
import { googleErrorMessage } from "@/features/auth/google-errors";
import { safeContinuePath } from "@/lib/continue-path";


const SignInPage = async function({ searchParams }: { searchParams: Promise<{ error?: string | string[]; continue?: string | string[] }> }){
    const user = await getCurrent();
    const params = await searchParams;
    const continuePath = safeContinuePath(params.continue);

    // Already signed in: straight into the app, where they were heading.
    if (user) redirect(continuePath);
    const { error } = params;

    return (<SignInCard googleError={googleErrorMessage(error)} continuePath={continuePath}/>)
}

export default SignInPage;
