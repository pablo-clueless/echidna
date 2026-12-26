import type { ComponentSpec } from "@echidna/core";

/**
 * Whether device building is on: desktops, laptops, drones, phones and wearables, assembled from modules in a
 * chassis. It is off for now, leaving circuit building on a PCB, dev boards and sensors included. Building with
 * `NEXT_PUBLIC_DEVICE_BUILDING=1` turns it back on.
 * @returns True when device parts and ready-made builds are offered.
 */
export const deviceBuilding = (): boolean => process.env.NEXT_PUBLIC_DEVICE_BUILDING === "1";

/**
 * Whether a part belongs to a device build rather than a circuit: a module checked at the device level, such as a
 * motherboard, a graphics card or a phone's battery.
 * @param spec - Part spec.
 * @returns True for device modules; false for circuit parts, sensors and dev boards.
 */
export const isDevicePart = (spec: Pick<ComponentSpec, "module">): boolean => Boolean(spec.module);

/**
 * Whether a part is offered at all, given whether device building is on.
 * @param spec - Part spec.
 * @param devices - Whether device building is on.
 * @returns True when the part can be listed and added.
 */
export const partOffered = (
  spec: Pick<ComponentSpec, "module">,
  devices: boolean = deviceBuilding(),
): boolean => devices || !isDevicePart(spec);
