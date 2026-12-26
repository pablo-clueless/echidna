"use client";

import { useEffect } from "react";

type Props = { error: unknown; retry: () => void };

/**
 * The last resort, for when the layout itself crashes. Nothing the layout provides can be relied on here, translations
 * and styles included, so it is plain and in English.
 */
const GlobalError = ({ error, retry }: Props) => {
  useEffect(() => console.error(error), [error]);

  return (
    <html lang="en">
      <body
        style={{ fontFamily: "system-ui, sans-serif", padding: "4rem 1.5rem", textAlign: "center" }}
      >
        <title>Something went wrong · Echidna</title>
        <h1>Something went wrong</h1>
        <p>Echidna hit an unexpected error. Try again, or reload the page.</p>
        <button type="button" onClick={retry}>
          Try again
        </button>
      </body>
    </html>
  );
};

export default GlobalError;
