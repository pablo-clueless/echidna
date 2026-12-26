"use client";

import { usePanelRef } from "react-resizable-panels";
import { useState } from "react";

import { ResizableHandle, ResizablePanel } from "@/components/ui/resizable";
import { useSimulation } from "@/lib/simulation/useSimulation";
import { PersistedPanelGroup } from "./PersistedPanelGroup";
import { CodeOutputPanel } from "./CodeOutputPanel";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { InspectorPanel } from "./InspectorPanel";
import { SchematicPanel } from "./SchematicPanel";
import { MobileStudio } from "./MobileStudio";
import { ViewportPane } from "./ViewportPane";
import { BuzzerSound } from "./BuzzerSound";
import { ProjectSync } from "./ProjectSync";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

const CLAMP = { minSize: "20%", maxSize: "80%" } as const;

type Props = {
  /** The signed-in person's account, which the project is saved to; none when signing in is skipped. */
  userId?: string;
};

const DesktopStudio = ({ signedIn }: { signedIn: boolean }) => {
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
          <PersistedPanelGroup id="workspace" orientation="horizontal">
            <ResizablePanel id="viewport" defaultSize="70%" minSize="50%" maxSize="80%">
              <ViewportPane />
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
        </ResizablePanel>
      </PersistedPanelGroup>
    </div>
  );
};

/**
 * Studio layout: resizable panels on wider screens, a full-screen viewport with bottom sheets on phones.
 */
export const StudioShell = ({ userId }: Props) => {
  useSimulation();
  const wide = useMediaQuery("(min-width: 48rem)", true);
  return (
    <>
      <BuzzerSound />
      {userId && <ProjectSync userId={userId} />}
      {wide ? <DesktopStudio signedIn={!!userId} /> : <MobileStudio signedIn={!!userId} />}
    </>
  );
};
