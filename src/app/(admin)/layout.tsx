import { cookies } from "next/headers";
import AdminSidebar from "@/components/admin-sidebar";
import AiChatSheet from "@/components/ai-chat-sheet";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { prisma } from "@/lib/prisma";
import { checkSession } from "@/lib/session";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await checkSession("ADMIN");
  const [cookieStore, user] = await Promise.all([
    cookies(),
    prisma.user.findUnique({
      where: { id: session.userId },
      select: { name: true, email: true },
    }),
  ]);
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <TooltipProvider delay={300}>
      <SidebarProvider defaultOpen={defaultOpen}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md focus:ring-2 focus:ring-ring"
        >
          Skip to content
        </a>
        <AdminSidebar
          user={{
            name: user?.name ?? null,
            email: user?.email ?? "",
          }}
        />
        <SidebarInset>
          <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-border bg-background/95 px-4 backdrop-blur-xs md:hidden">
            <SidebarTrigger aria-label="Open navigation menu" />
            <span className="text-sm font-semibold tracking-tight">Opened</span>
          </header>
          <div
            id="main-content"
            tabIndex={-1}
            className="min-w-0 flex-1 outline-none"
          >
            {children}
          </div>
        </SidebarInset>
        <AiChatSheet />
      </SidebarProvider>
    </TooltipProvider>
  );
}
