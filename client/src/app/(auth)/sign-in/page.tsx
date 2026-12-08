import { redirect } from "next/navigation";
import { SignInCard } from "@/features/auth/components/sign-in-card";
import { getCurrent } from "@/features/auth/queries";
import { googleErrorMessage } from "@/features/auth/google-errors";


const SignInPage = async function({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }){
    const user = await getCurrent();

    if (user) redirect("/");
    const { error } = await searchParams;

    return (<SignInCard googleError={googleErrorMessage(error)}/>)
}

export default SignInPage;