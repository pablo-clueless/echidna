import type { Metadata } from "next";

import { adminPage, readQuery, type SearchParams } from "@/components/admin/adminPage";
import { counts, list, type Status, statuses } from "@/lib/members/store";
import { AddUserForm } from "@/components/admin/AddUserForm";
import { SearchForm } from "@/components/admin/SearchForm";
import { UserTable } from "@/components/admin/UserTable";
import { Pager } from "@/components/admin/Pager";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/server/db";
import { cn } from "@/lib/utils";

// The back office is in English only: one person uses it.
export const metadata: Metadata = { title: "Users", robots: { index: false } };

const STATUS_LABEL: Record<Status, string> = { active: "Active", blocked: "Blocked" };

type Props = { searchParams: SearchParams };

/** Everyone who signed up or was added, and a way to add someone. */
const UsersAdminPage = ({ searchParams }: Props) =>
  adminPage("users", async () => {
    const { query, search, page } = await readQuery(searchParams);
    const status = statuses.find((s) => s === query.status);
    const [totals, { entries, total }] = await Promise.all([
      counts(db()),
      list(db(), { status, search, page }),
    ]);
    const href = (next: { status?: Status | undefined }) => ({
      pathname: "/admin",
      query: { ...(next.status && { status: next.status }), ...(search && { search }) },
    });

    return (
      <>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
          <Button asChild variant="outline" size="sm">
            <a href="/api/v1/admin/users" download>
              Export CSV
            </a>
          </Button>
        </header>
        <AddUserForm />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Status" className="flex flex-wrap gap-1">
            {([undefined, ...statuses] as const).map((s) => (
              <Link
                key={s ?? "all"}
                href={href({ status: s })}
                aria-current={status === s ? "page" : undefined}
                className={cn(
                  "text-muted-foreground border px-3 py-1 text-sm no-underline",
                  status === s && "border-foreground text-foreground!",
                )}
              >
                {s ? STATUS_LABEL[s] : "All"}{" "}
                <span className="tabular-nums">
                  {s ? totals[s] : statuses.reduce((sum, k) => sum + totals[k], 0)}
                </span>
              </Link>
            ))}
          </nav>
          <SearchForm search={search} hidden={status && { status }} />
        </div>
        <UserTable users={entries} />
        <Pager
          pathname="/admin"
          query={{ ...(status && { status }), ...(search && { search }) }}
          page={page}
          total={total}
        />
      </>
    );
  });

export default UsersAdminPage;
