"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogIn, LogOut, Map as MapIcon, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/lib/auth/client";
import { useAuth } from "@/lib/auth/use-auth";
import { AuthCard } from "./auth-card";

/** Header control: "Sign in" (opens the phone + PIN dialog) or the signed-in account menu. */
export function AccountButton() {
  const { status, user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  if (status === "loading") {
    return <span className="size-9 rounded-full skeleton-shimmer" aria-hidden />;
  }

  if (user) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="rounded-full" aria-label={`Account ${user.phone}`}>
            <span className="tabular grid size-8 place-items-center rounded-full bg-gradient-to-br from-teal via-sky-400 to-violet-500 text-xs font-bold text-navy shadow-md shadow-sky-500/30">
              {user.tag}
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52">
          <DropdownMenuLabel className="tabular">{user.phone}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/trips">
              <MapIcon /> My trips
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              void signOut();
              toast("Signed out");
              router.push("/");
            }}
          >
            <LogOut /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <>
      <Button variant="ghost" className="rounded-full" onClick={() => setOpen(true)}>
        <span className="hidden sm:inline-flex sm:items-center sm:gap-1.5">
          <LogIn className="size-4" /> Sign in
        </span>
        <UserRound className="size-5 sm:hidden" aria-label="Sign in" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-1.5rem)] border-0 bg-transparent p-0 shadow-none ring-0 sm:max-w-md" showCloseButton={false}>
          <DialogTitle className="sr-only">Sign in to YatraAI</DialogTitle>
          <DialogDescription className="sr-only">Sign in or create an account with your mobile number and a 4-digit PIN.</DialogDescription>
          <AuthCard className="glass-solid max-w-none text-foreground" onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
