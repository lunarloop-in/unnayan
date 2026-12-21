"use client";

import Link from "next/link";
import { Lock, ExternalLink } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { UserRole } from "@/lib/types";

interface StaffShellProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  activeRole: UserRole;
  userName?: string;
  onLock?: () => void;
  lockLabel?: string;
  headerActions?: React.ReactNode;
}

export function StaffShell({
  children,
  title,
  subtitle,
  activeRole,
  userName,
  onLock,
  lockLabel = "Lock",
  headerActions,
}: StaffShellProps) {
  const isOwner = activeRole === "owner";

  return (
    <div className="min-h-screen flex flex-col bg-mist">
      {/* Dark editorial top command strip — strictly isolated per role */}
      <header className="sticky top-0 z-40 bg-obsidian text-white border-b border-white/10 no-print">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8 gap-4">
          <div className="flex items-center gap-5 min-w-0">
            <Link href="/" className="shrink-0">
              <BrandMark variant="light" />
            </Link>
            <span className="hidden sm:block h-6 w-px bg-white/15" />
            <Badge
              variant={isOwner ? "brass" : "mist"}
              className={
                isOwner
                  ? "bg-brass/15 text-brass border-brass/50"
                  : "bg-white/10 text-white border-white/25"
              }
            >
              {isOwner ? "Owner Admin · Full Control" : "Caretaker Front Desk · Limited"}
            </Badge>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 font-display text-[10px] uppercase tracking-[0.13em] text-white/70 hover:text-white transition-colors"
            >
              <span>Public Site</span>
              <ExternalLink className="h-3 w-3" />
            </Link>

            {userName && (
              <span className="hidden md:inline text-xs text-white/75 pl-3 border-l border-white/15">
                {userName}
              </span>
            )}

            {onLock && (
              <Button
                variant="outlineLight"
                size="sm"
                onClick={onLock}
                className="h-8 px-3 border-white/30"
              >
                <Lock className="h-3 w-3" />
                <span>{lockLabel}</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Page Title Band */}
      <div className="bg-canvas border-b border-hairline no-print">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="h-px w-6 bg-brass" />
              <span className="font-display text-[10px] uppercase tracking-[0.18em] text-brass-dark font-medium">
                Unnayan Homes · {isOwner ? "Owner Console" : "Front Desk Shift View"}
              </span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-light uppercase tracking-[0.14em] text-obsidian">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-muted-ink max-w-2xl leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
          {headerActions && (
            <div className="flex flex-wrap items-center gap-2.5">{headerActions}</div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 py-7">
        {children}
      </main>
    </div>
  );
}
