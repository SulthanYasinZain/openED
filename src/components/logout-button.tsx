"use client";

import { Logout01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useFormStatus } from "react-dom";
import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { SidebarMenuButton } from "@/components/ui/sidebar";

function LogoutSubmitButton({ variant }: { variant: "default" | "sidebar" }) {
  const { pending } = useFormStatus();
  const label = pending ? "Signing out…" : "Sign out";

  if (variant === "sidebar") {
    return (
      <SidebarMenuButton
        type="submit"
        disabled={pending}
        tooltip="Sign out"
        className="h-9 gap-2.5 rounded-lg px-2.5 text-[13px] text-sidebar-foreground/80 transition-[background-color,color] duration-150 ease-out hover:bg-destructive/10 hover:text-destructive active:bg-destructive/15"
      >
        <HugeiconsIcon
          icon={Logout01Icon}
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span>{label}</span>
      </SidebarMenuButton>
    );
  }

  return (
    <Button type="submit" variant="outline" size="sm" disabled={pending}>
      <HugeiconsIcon
        icon={Logout01Icon}
        size={14}
        strokeWidth={1.75}
        data-icon="inline-start"
        aria-hidden="true"
      />
      {label}
    </Button>
  );
}

export default function LogoutButton({
  variant = "default",
}: {
  variant?: "default" | "sidebar";
}) {
  return (
    <form action={logoutAction}>
      <LogoutSubmitButton variant={variant} />
    </form>
  );
}
