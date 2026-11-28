import Image from "next/image";
import { Button } from "@/components/ui/button";

interface AuthLayoutProps {
    children: React.ReactNode
}

const AuthLayout = ({ children }: AuthLayoutProps) => {
    return (
        <main className="bg-neutral-100 min-h-screen">
            <nav className="mx-auto max-w-screen-2xl p-4 flex justify-between items-center">
                <Image src="/logo.svg" height={56} width={152} alt="logo"/>
                <Button variant="secondary">Sign Up</Button>
            </nav>
            <div className="flex flex-col items-center justify-center pt-4 md:pt-14">
            {children}
            </div>
        </main>
    );
}

export default AuthLayout;