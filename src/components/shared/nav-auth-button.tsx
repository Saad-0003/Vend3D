"use client";

import { useEffect } from "react";
import Link from "next/link";

import { AccountMenu } from "@/components/auth/account-menu";
import { Button } from "@/components/ui/button";
import { User } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";

export function NavAuthButton() {
  const user = useAuthStore((s) => s.user);
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const icon = <User className="size-[18px]" strokeWidth={1.5} aria-hidden />;
  const className = "text-muted-foreground hover:text-foreground size-11 rounded-full";

  return user ? (
    <AccountMenu>
      <Button variant="ghost" size="icon" aria-label="Account menu" className={className}>
        {icon}
      </Button>
    </AccountMenu>
  ) : (
    <Button asChild variant="ghost" size="icon" className={className}>
      <Link href="/login" aria-label="Sign in">{icon}</Link>
    </Button>
  );
}
