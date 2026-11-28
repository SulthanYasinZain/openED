"use client";

import {
  Activity01Icon,
  BookOpen01Icon,
  Building02Icon,
  DashboardSquare01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { avatarColorClass } from "@/app/(admin)/dashboard/avatar-color";
import LogoutButton from "@/components/logout-button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";

type SidebarUser = {
  name: string | null;
  email: string;
};

const NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        icon: DashboardSquare01Icon,
        match: (pathname: string) =>
          pathname === "/dashboard" || pathname.startsWith("/dashboard/class"),
      },
      {
        href: "/dashboard/users",
        label: "Users",
        icon: UserGroupIcon,
        match: (pathname: string) => pathname.startsWith("/dashboard/users"),
      },
      {
        href: "/dashboard/organizations",
        label: "Organizations",
        icon: Building02Icon,
        match: (pathname: string) =>
          pathname.startsWith("/dashboard/organizations"),
      },
    ],
  },
  {
    label: "System",
    items: [
      {
        href: "/dashboard/logs",
        label: "Activity logs",
        icon: Activity01Icon,
        match: (pathname: string) => pathname.startsWith("/dashboard/logs"),
      },
    ],
  },
] as const;

function getInitials(name: string | null, email: string): string {
  const source = name?.trim() || email.trim();
  if (!source) return "A";
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function AdminSidebar({ user }: { user?: SidebarUser }) {
  const pathname = usePathname();
  const displayName = user?.name?.trim() || "Admin";
  const displayEmail = user?.email ?? "";
  const avatarSeed = displayEmail || displayName;

  return (
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader className="border-b border-sidebar-border/60 px-2.5 py-3">
        <div className="flex items-center justify-between gap-2 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:justify-center">
          <Link
            href="/dashboard"
            className="flex min-w-0 items-center gap-2.5 rounded-lg p-1 text-left transition-colors duration-150 ease-out hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
              <HugeiconsIcon
                icon={BookOpen01Icon}
                size={16}
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
            <span className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
              <span className="truncate text-sm leading-tight font-semibold tracking-tight">
                Opened
              </span>
              <span className="text-muted-foreground truncate text-xs leading-tight">
                Admin workspace
              </span>
            </span>
          </Link>
          <SidebarTrigger
            aria-label="Toggle sidebar"
            title="Toggle sidebar (Ctrl+B)"
            className="text-muted-foreground hover:text-foreground shrink-0"
          />
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-2 py-2">
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label} className="px-2.5 py-1">
            <SidebarGroupLabel className="px-2 text-[11px] font-medium tracking-[0.04em] uppercase text-muted-foreground/80">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                  const isActive = item.match(pathname);
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={isActive}
                        tooltip={item.label}
                        className="h-9 gap-2.5 rounded-lg border border-transparent px-2.5 text-[13px] transition-[background-color,color,box-shadow] duration-150 ease-out data-active:border-sidebar-border data-active:bg-background data-active:font-medium data-active:text-foreground data-active:shadow-2xs"
                        render={
                          <Link
                            href={item.href}
                            aria-current={isActive ? "page" : undefined}
                          />
                        }
                      >
                        <HugeiconsIcon
                          icon={item.icon}
                          size={16}
                          strokeWidth={isActive ? 2 : 1.75}
                          className={
                            isActive ? "text-primary" : "text-muted-foreground"
                          }
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="gap-2 border-t border-sidebar-border px-2.5 py-3">
        <div className="flex items-center gap-2.5 px-1 py-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <span
            aria-hidden="true"
            className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarColorClass(avatarSeed)}`}
          >
            {getInitials(user?.name ?? null, displayEmail)}
          </span>
          <div className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
            <span
              title={displayName}
              className="truncate text-[13px] leading-tight font-medium text-sidebar-foreground"
            >
              {displayName}
            </span>
            {displayEmail && (
              <span
                title={displayEmail}
                className="text-muted-foreground truncate text-xs leading-tight"
              >
                {displayEmail}
              </span>
            )}
          </div>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <LogoutButton variant="sidebar" />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
