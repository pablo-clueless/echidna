import { requireAdmin } from "@/lib/server/admin";
import { list, log } from "@/lib/members/store";
import { membersCsv } from "@/lib/members/csv";
import { db } from "@/lib/server/db";

/** Every user as a CSV file, for the admin. */
export const GET = async () => {
  const actor = await requireAdmin().catch(() => null);
  if (!actor) return new Response(null, { status: 404 });
  const { entries } = await list(db(), {});
  await log(db(), actor, "exported the users");
  return new Response(membersCsv(entries), {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition": 'attachment; filename="echidna-users.csv"',
      "Content-Type": "text/csv; charset=utf-8",
    },
  });
};
