import { PAGE_SIZE } from "@/lib/waitlist/store";
import { Link } from "@/i18n/navigation";

type Props = { pathname: string; query?: Record<string, string>; page: number; total: number };

/** Links to the pages either side, when there are any. */
export const Pager = ({ pathname, query = {}, page, total }: Props) => {
  const more = total > page * PAGE_SIZE;
  if (page === 1 && !more) return null;
  return (
    <nav aria-label="Pages" className="flex justify-between text-sm">
      {page > 1 ? (
        <Link href={{ pathname, query: { ...query, page: page - 1 } }}>Previous</Link>
      ) : (
        <span />
      )}
      {more && <Link href={{ pathname, query: { ...query, page: page + 1 } }}>Next</Link>}
    </nav>
  );
};
