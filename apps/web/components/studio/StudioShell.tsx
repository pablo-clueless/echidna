"use client";

import { usePanelRef } from "react-resizable-panels";
import { useState } from "react";

import { ResizableHandle, ResizablePanel } from "@/components/ui/resizable";
import { useSimulation } from "@/lib/simulation/useSimulation";
import { ValidatorDrawer } from "./validator/ValidatorDrawer";
import { PersistedPanelGroup } from "./PersistedPanelGroup";
import { CodeOutputPanel } from "./CodeOutputPanel";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { InspectorPanel } from "./InspectorPanel";
import { SchematicPanel } from "./SchematicPanel";
import { MobileStudio } from "./MobileStudio";
import { BuzzerSound } from "./BuzzerSound";
import { Viewport } from "./Viewport";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

const CLAMP = { minSize: "20%", maxSize: "80%" } as const;

type Props = {
  /** Whether someone is signed in, and so can sign out. */
  signedIn?: boolean | undefined;
};

const DesktopStudio = ({ signedIn }: Props) => {
  const libraryRef = usePanelRef();
  const [libraryOpen, setLibraryOpen] = useState(true);

  const toggleLibrary = () => {
    const panel = libraryRef.current;
    if (!panel) return;
    if (panel.isCollapsed()) panel.expand();
    else panel.collapse();
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <TopBar signedIn={signedIn} libraryOpen={libraryOpen} onToggleLibrary={toggleLibrary} />
      <PersistedPanelGroup id="studio" orientation="horizontal" className="min-h-0 flex-1">
        <ResizablePanel
          id="library"
          panelRef={libraryRef}
          defaultSize="18%"
          minSize="12rem"
          maxSize="30%"
          collapsible
          collapsedSize="0%"
          onResize={(size) => setLibraryOpen(size.inPixels > 0)}
        >
          <Sidebar />
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="workspace" minSize="50%">
          <div className="flex h-full flex-col">
            <PersistedPanelGroup id="workspace" orientation="horizontal" className="min-h-0 flex-1">
              <ResizablePanel id="viewport" defaultSize="70%" {...CLAMP}>
                <Viewport />
              </ResizablePanel>
              <ResizableHandle withHandle />
              <ResizablePanel id="right" defaultSize="30%" {...CLAMP}>
                <PersistedPanelGroup id="right-column" orientation="vertical">
                  <ResizablePanel id="schematic" defaultSize="40%" {...CLAMP}>
                    <SchematicPanel />
                  </ResizablePanel>
                  <ResizableHandle withHandle />
                  <ResizablePanel id="inspector" defaultSize="30%" {...CLAMP}>
                    <InspectorPanel />
                  </ResizablePanel>
                  <ResizableHandle withHandle />
                  <ResizablePanel id="output" defaultSize="30%" minSize="10%" maxSize="80%">
                    <CodeOutputPanel />
                  </ResizablePanel>
                </PersistedPanelGroup>
              </ResizablePanel>
            </PersistedPanelGroup>
            <ValidatorDrawer />
          </div>
        </ResizablePanel>
      </PersistedPanelGroup>
    </div>
  );
};

/**
 * Studio layout: resizable panels on wider screens, a full-screen viewport with bottom sheets on phones.
 */
export const StudioShell = ({ signedIn }: Props) => {
  useSimulation();
  const wide = useMediaQuery("(min-width: 48rem)", true);
  return (
    <>
      <BuzzerSound />
      {wide ? <DesktopStudio signedIn={signedIn} /> : <MobileStudio signedIn={signedIn} />}
    </>
  );
};
