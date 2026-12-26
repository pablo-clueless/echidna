import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  search: string;
  /** Other filters to keep. */
  hidden?: Record<string, string> | undefined;
};

/** Finds people by part of their address. */
export const SearchForm = ({ search, hidden = {} }: Props) => (
  <form className="flex gap-2">
    {Object.entries(hidden).map(([name, value]) => (
      <input key={name} type="hidden" name={name} value={value} />
    ))}
    <Input
      type="search"
      name="search"
      aria-label="Search by email"
      placeholder="Search by email"
      defaultValue={search}
    />
    <Button type="submit" variant="outline">
      Search
    </Button>
  </form>
);
