import { Sidebar } from "@/components/sidebar"
import { Navbar } from "@/components/navbar"
import { NotificationListener } from "@/features/notifications/components/notification-listener"

interface DashboardLayoutProps {
    children: React.ReactNode
}

/**
 * The sidebar sits on the grey canvas; each page sits on one white panel
 * beside it, inset by a few pixels on a computer and edge to edge on a phone.
 */
const DashboardLayout = ({ children }: DashboardLayoutProps) => {
    return (
    <div className="min-h-screen bg-canvas">
      <NotificationListener />
      <div className="fixed inset-y-0 left-0 hidden w-[244px] lg:block">
        <Sidebar />
      </div>
      <div className="min-h-screen lg:py-2 lg:pr-2 lg:pl-[244px]">
        <div className="flex min-h-screen flex-col bg-background lg:min-h-[calc(100vh-1rem)] lg:rounded-xl lg:shadow-panel">
          <Navbar/>
          <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col px-4 py-5 md:px-8 md:py-7">
            {children}
          </main>
        </div>
      </div>
    </div>
    )
}

export default DashboardLayout;
