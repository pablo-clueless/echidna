import { useSyncExternalStore } from "react";

import { isLocalHost } from "./studio";

const subscribe = () => () => {};

/**
 * Whether the page is open on this machine, the only place the assistant's API answers.
 * @returns False on a hosted site, and while rendering on the server.
 */
export const useLocalHost = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => isLocalHost(window.location.hostname),
    () => false,
  );
