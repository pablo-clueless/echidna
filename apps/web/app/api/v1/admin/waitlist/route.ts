import { requireAdmin } from "@/lib/server/admin";
import { list, log } from "@/lib/waitlist/store";
import { waitlistCsv } from "@/lib/waitlist/csv";
import { db } from "@/lib/server/db";

/** The whole waitlist as a CSV file, for the admin. */
export const GET = async () => {
  const actor = await requireAdmin().catch(() => null);
  if (!actor) return new Response(null, { status: 404 });
  const { entries } = await list(db(), {});
  await log(db(), actor, "exported the waitlist");
  return new Response(waitlistCsv(entries), {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition": 'attachment; filename="echidna-waitlist.csv"',
      "Content-Type": "text/csv; charset=utf-8",
    },
  });
};
