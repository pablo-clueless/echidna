import { tmpdir } from "node:os";
import path from "node:path";

const port = 3101;

/** The test server that lets in only invited people, and the settings it runs with. */
export const GATED = {
  port,
  env: {
    ADMIN_EMAIL: "ops@example.com",
    APP_URL: `http://localhost:${port}`,
    BETTER_AUTH_SECRET: "only-for-tests-9f2c41d07be84a63a5e1",
    DATABASE_URL:
      process.env.E2E_DATABASE_URL ?? "postgres://echidna:echidna@127.0.0.1:5433/echidna_test",
    MAIL_DIR: path.join(tmpdir(), "echidna-e2e-mail"),
    STUDIO_ACCESS: "invited",
  },
};
