

interface AddGoalStepsLayoutProps {
    children: React.ReactNode
}

export default function AddGoalStepsLayout({ children }: AddGoalStepsLayoutProps){
    return (
        <main className="bg-neutral-100 min-h-screen">
            <div className="flex flex-col items-center justify-center pt-4 md:pt-14">
            {children}
            </div>
        </main>
    )
}