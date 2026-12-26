import { createJSONStorage, persist } from "zustand/middleware";
import type { Layout } from "react-resizable-panels";
import { create } from "zustand";

export const LAYOUT_STORAGE_KEY = "echidna-layout";

/** Solder-mask colours offered for the 3D board. */
export const maskColours = ["black", "green", "blue", "red"] as const;
export type MaskColour = (typeof maskColours)[number];

/** Simulation overlays the 3D board can show: current flowing in the copper, and part heat. */
export const overlays = ["current", "heat"] as const;
export type Overlay = (typeof overlays)[number];

type LayoutState = {
  layouts: Record<string, Layout>;
  /** Library categories the user has collapsed. */
  collapsedCategories: string[];
  /** Solder-mask colour of the 3D board. A look only; it does not change the simulation. */
  maskColour: MaskColour;
  /** Overlays switched on in the 3D view. */
  overlays: Overlay[];
  saveLayout: (groupId: string, layout: Layout) => void;
  setCategoryOpen: (category: string, open: boolean) => void;
  setMaskColour: (colour: MaskColour) => void;
  setOverlays: (overlays: Overlay[]) => void;
};

/**
 * Studio panel sizes (per resizable group, as percentages keyed by panel id), collapsed library
 * categories, the board's mask colour and the 3D overlays, persisted per user.
 * @returns The layout store.
 */
export const useLayoutStore = create<LayoutState>()(
  persist(
    (set) => ({
      layouts: {},
      collapsedCategories: [],
      maskColour: "black",
      overlays: [],
      saveLayout: (groupId, layout) =>
        set((s) => ({ layouts: { ...s.layouts, [groupId]: layout } })),
      setCategoryOpen: (category, open) =>
        set((s) => ({
          collapsedCategories: open
            ? s.collapsedCategories.filter((c) => c !== category)
            : [...new Set([...s.collapsedCategories, category])],
        })),
      setMaskColour: (maskColour) => set({ maskColour }),
      setOverlays: (next) => set({ overlays: overlays.filter((o) => next.includes(o)) }),
    }),
    {
      name: LAYOUT_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ layouts, collapsedCategories, maskColour, overlays }) => ({
        layouts,
        collapsedCategories,
        maskColour,
        overlays,
      }),
      skipHydration: true,
    },
  ),
);
