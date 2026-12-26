/** What the data functions need from a database: a pool in the app, an in-memory Postgres in the tests. */
export type Db = {
  query: <Row>(sql: string, params?: unknown[]) => Promise<{ rows: Row[] }>;
};
