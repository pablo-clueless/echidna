import { notFound } from "next/navigation";

/** Catches every address without a page, so the localised not-found page shows instead of Next.js's own. */
const UnknownPage = () => notFound();

export default UnknownPage;
