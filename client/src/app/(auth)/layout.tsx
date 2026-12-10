import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { AuthNavLink } from "@/features/auth/components/auth-nav-link";

interface AuthLayoutProps {
    children: React.ReactNode
}

const week = ["Mon", "Tue", "Wed", "Thu", "Fri"];
// A made-up week, drawn in CSS: what a planned week looks like in Z Plan.
const blocks = [
    { day: 0, top: 8, h: 22, goal: 1, label: "Arrays & hashing" },
    { day: 0, top: 52, h: 18, goal: 3, label: "OS report" },
    { day: 1, top: 20, h: 26, goal: 2, label: "Calendar polish" },
    { day: 2, top: 8, h: 16, goal: 1, label: "Two pointers" },
    { day: 2, top: 40, h: 24, goal: 4, label: "Read ch. 4" },
    { day: 3, top: 28, h: 30, goal: 2, label: "Progress page" },
    { day: 4, top: 12, h: 20, goal: 1, label: "Trees" },
    { day: 4, top: 58, h: 16, goal: 3, label: "Interview prep" },
];

function WeekPreview() {
    return (
        <div className="w-full max-w-[460px] rounded-2xl border bg-white p-4 shadow-[0_24px_60px_-24px_oklch(0.3_0.05_196/0.35)]">
            <div className="mb-3 flex items-center justify-between">
                <p className="text-[13px] font-semibold">This week</p>
                <p className="tabular text-xs text-muted-foreground">11 h 30 booked</p>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
                {week.map((d, i) => (
                    <div key={d}>
                        <p className="mb-1.5 text-center text-[11px] text-muted-foreground">{d}</p>
                        <div className="relative h-56 rounded-lg bg-[repeating-linear-gradient(to_bottom,var(--muted)_0,var(--muted)_1px,transparent_1px,transparent_28px)]">
                            {blocks.filter((b) => b.day === i).map((b) => (
                                <div
                                    key={b.label}
                                    className="goal-soft absolute inset-x-0.5 overflow-hidden rounded-md px-1.5 py-1 text-[10px] leading-tight font-medium"
                                    style={{ top: `${b.top}%`, height: `${b.h}%`, ["--g" as string]: `var(--goal-${b.goal})` }}
                                >
                                    {b.label}
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

const AuthLayout = ({ children }: AuthLayoutProps) => {
    return (
        <main className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <div className="flex min-h-screen flex-col">
                <nav className="flex h-16 items-center justify-between px-5 md:px-8">
                    <Link href="/" aria-label="Z Plan"><Logo /></Link>
                    <Suspense
                        fallback={
                            <Button variant="ghost" asChild>
                                <Link href="/sign-up">Create account</Link>
                            </Button>
                        }
                    >
                        <AuthNavLink />
                    </Suspense>
                </nav>
                <div className="flex flex-1 items-center justify-center px-5 pt-6 pb-16">
                    <div className="w-full max-w-[380px]">{children}</div>
                </div>
            </div>
            <aside className="relative hidden overflow-hidden border-l bg-canvas lg:flex lg:flex-col lg:items-center lg:justify-center lg:gap-8 lg:p-12">
                <div className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--primary)_14%,transparent),transparent)]" />
                <div className="relative max-w-[460px]">
                    <p className="text-2xl leading-snug font-semibold tracking-tight">
                        A plan that fits the hours you really have.
                    </p>
                    <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                        Turn a goal into sessions, book them on your week, and count only the time you confirm.
                        Missed a day? Z Plan helps you recover without piling it all on tomorrow.
                    </p>
                </div>
                <div className="relative w-full max-w-[460px]"><WeekPreview /></div>
            </aside>
        </main>
    );
}

export default AuthLayout;
