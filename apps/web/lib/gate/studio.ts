/** Hostnames that only resolve to this machine. */
const LOOPBACK: ReadonlySet<string> = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/**
 * Whether a request's hostname is this machine.
 * @param hostname - Such as `localhost` or `echidna.app`.
 * @returns True for loopback addresses and `*.localhost`.
 */
export const isLocalHost = (hostname: string) =>
  LOOPBACK.has(hostname) || hostname.endsWith(".localhost");

/**
 * The hostname in a `Host` header, without its port.
 * @param host - Such as `localhost:3000`, `[::1]:3000` or `echidna.app`.
 * @returns Such as `localhost`, `[::1]` or `echidna.app`.
 */
export const hostnameOf = (host: string) =>
  host.startsWith("[") ? host.slice(0, host.indexOf("]") + 1) : (host.split(":")[0] ?? host);
