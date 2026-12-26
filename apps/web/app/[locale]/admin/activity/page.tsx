import type { Metadata } from "next";

import { adminPage, readQuery, type SearchParams } from "@/components/admin/adminPage";
import { Pager } from "@/components/admin/Pager";
import { listLog } from "@/lib/waitlist/store";
import { db } from "@/lib/server/db";

export const metadata: Metadata = { title: "Activity", robots: { index: false } };

const moment = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

type Props = { searchParams: SearchParams };

/** What was done in the back office, newest first. */
const ActivityAdminPage = ({ searchParams }: Props) =>
  adminPage("activity", async () => {
    const { page } = await readQuery(searchParams);
    const { entries, total } = await listLog(db(), page);
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
        <ul className="divide-y border text-sm">
          {entries.map((l) => (
            <li key={l.id} className="flex flex-wrap gap-x-4 px-3 py-2">
              <span className="text-muted-foreground w-44 whitespace-nowrap tabular-nums">
                {moment.format(l.at)} UTC
              </span>
              <span className="break-all">
                {l.actor} {l.action} {l.email}
              </span>
            </li>
          ))}
        </ul>
        <Pager pathname="/admin/activity" page={page} total={total} />
      </>
    );
  });

export default ActivityAdminPage;
