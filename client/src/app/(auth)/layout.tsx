import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AuthNavLink } from "@/features/auth/components/auth-nav-link";

interface AuthLayoutProps {
    children: React.ReactNode
}

const AuthLayout = ({ children }: AuthLayoutProps) => {
    return (
        <main className="bg-neutral-100 min-h-screen">
            <nav className="mx-auto max-w-screen-2xl p-4 flex justify-between items-center">
                <Image src="/logo.svg" height={56} width={152} alt="logo"/>
                <Suspense
                    fallback={
                        <Button variant="secondary" asChild>
                            <Link href="/sign-up">Sign Up</Link>
                        </Button>
                    }
                >
                    <AuthNavLink />
                </Suspense>
            </nav>
            <div className="flex flex-col items-center justify-center pt-4 md:pt-14">
            {children}
            </div>
        </main>
    );
}

export default AuthLayout;
