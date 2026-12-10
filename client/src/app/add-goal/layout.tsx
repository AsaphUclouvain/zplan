import Link from "next/link";
import { Logo } from "@/components/logo";

interface AddGoalStepsLayoutProps {
    children: React.ReactNode
}

/** A focused page for the flow: no sidebar, one card in the middle of the canvas. */
export default function AddGoalStepsLayout({ children }: AddGoalStepsLayoutProps){
    return (
        <main className="min-h-screen bg-canvas">
            <nav className="flex h-14 items-center px-5 md:px-8">
                <Link href="/" aria-label="Z Plan home"><Logo /></Link>
            </nav>
            <div className="flex flex-col items-center px-4 pt-4 pb-16 md:pt-10">
            {children}
            </div>
        </main>
    )
}
