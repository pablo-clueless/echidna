"use client";

import { useState } from "react";

import { ValidatorBar } from "./validator/ValidatorBar";
import { Viewport } from "./Viewport";

/**
 * The 3D board with the validator under it. The validator's sheet opens over the board, inside this pane, so it is as
 * wide as the board and moves nothing.
 */
export const ViewportPane = () => {
  const [pane, setPane] = useState<HTMLElement | null>(null);
  return (
    <div ref={setPane} className="relative flex h-full flex-col overflow-hidden">
      <div className="min-h-0 flex-1">
        <Viewport />
      </div>
      <ValidatorBar pane={pane} />
    </div>
  );
};
