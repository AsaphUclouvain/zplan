import { redirect } from "next/navigation"
import { SignUpCard } from "@/features/auth/components/sign-up-card"
import { getCurrent } from "@/features/auth/queries";
import { googleErrorMessage } from "@/features/auth/google-errors";

const SignUpPage = async function({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }){
    const user = await getCurrent();

    if (user) redirect("/");
    const { error } = await searchParams;
    
    return (
        <SignUpCard googleError={googleErrorMessage(error)}/>
    );
}

export default SignUpPage;