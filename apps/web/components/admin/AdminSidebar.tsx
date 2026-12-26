import { ArrowUpRight, History, ListOrdered, Users } from "lucide-react";

import { ThemeToggle } from "@/components/app/ThemeToggle";
import { LogoMark } from "@/components/home/SiteHeader";
import { SignOut } from "@/components/account/SignOut";
import type { Status } from "@/lib/waitlist/store";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type Section = "waitlist" | "users" | "activity";

type Props = { section: Section; email: string; totals: Record<Status, number> };

/** The back office's sections: beside the page on a wide screen, across the top on a narrow one. */
export const AdminSidebar = ({ section, email, totals }: Props) => {
  const items = [
    { id: "waitlist", href: "/admin", label: "Waitlist", icon: ListOrdered, count: totals.waiting },
    { id: "users", href: "/admin/users", label: "Users", icon: Users, count: totals.approved },
    { id: "activity", href: "/admin/activity", label: "Activity", icon: History, count: null },
  ] as const;

  return (
    <aside className="bg-sidebar flex shrink-0 flex-col border-b md:sticky md:top-0 md:h-dvh md:w-56 md:border-r md:border-b-0">
      <div className="flex h-14 items-center justify-between border-b pr-3">
        <Link
          href="/"
          className="bg-signal text-signal-foreground! flex h-full items-center gap-2 px-4 text-sm font-semibold tracking-tight no-underline"
        >
          <LogoMark className="size-4" />
          Echidna
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <SignOut />
        </div>
      </div>
      <nav aria-label="Back office" className="flex gap-1 overflow-x-auto p-2 md:flex-col">
        {items.map(({ id, href, label, icon: Icon, count }) => (
          <Link
            key={id}
            href={href}
            aria-label={label}
            aria-current={section === id ? "page" : undefined}
            className={cn(
              "text-muted-foreground! hover:text-foreground! flex items-center gap-2 px-3 py-2 text-sm no-underline",
              section === id && "bg-accent text-foreground! font-medium",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {label}
            {count !== null && <span className="ml-auto pl-1 text-xs tabular-nums">{count}</span>}
          </Link>
        ))}
      </nav>
      <div className="mt-auto hidden gap-2 border-t p-4 text-xs md:grid">
        <Link href="/studio" className="flex items-center gap-1">
          Open the studio
          <ArrowUpRight className="size-3" />
        </Link>
        <span className="text-muted-foreground truncate" title={email}>
          {email}
        </span>
      </div>
    </aside>
  );
};
