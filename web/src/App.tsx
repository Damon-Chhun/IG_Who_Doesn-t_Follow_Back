import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell } from "./ui/AppShell";
import { Idle } from "./ui/Idle";
import { Working } from "./ui/Working";
import { Results } from "./ui/Results";
import { Refusal } from "./ui/Refusal";
import { analyzeExport, type Analysis } from "./parse/analyze";
import styles from "./App.module.css";

type AppState =
  | { status: "idle" }
  | { status: "working" }
  | { status: "results"; analysis: Analysis }
  | { status: "refusal"; message: string };

const IDLE: AppState = { status: "idle" };

/**
 * The tracer bullet (#11): the four mutually exclusive states of §7.2, wired
 * to `analyzeExport`. Nothing here reads or writes storage, and the parse
 * runs entirely in this tab, so §7.2's "reload starts over" and §9.4's
 * "zero network requests" both hold without extra code.
 */
export function App() {
  const [state, setState] = useState<AppState>(IDLE);

  const handleFile = useCallback((file: File) => {
    setState({ status: "working" });
    analyzeExport(file).then(
      (analysis) => setState({ status: "results", analysis }),
      (error: unknown) =>
        setState({
          status: "refusal",
          message:
            error instanceof Error
              ? error.message
              : "Something went wrong reading that file.",
        }),
    );
  }, []);

  const reset = useCallback(() => setState(IDLE), []);

  // Drag-and-drop is active over the whole document (§7.2), not just the
  // drop card, so a file dropped anywhere on the page is picked up.
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);

  useEffect(() => {
    function hasFiles(event: DragEvent) {
      return event.dataTransfer?.types.includes("Files") ?? false;
    }
    function onDragEnter(event: DragEvent) {
      if (!hasFiles(event)) return;
      event.preventDefault();
      dragDepth.current += 1;
      setDragging(true);
    }
    function onDragOver(event: DragEvent) {
      if (!hasFiles(event)) return;
      event.preventDefault();
    }
    function onDragLeave(event: DragEvent) {
      if (!hasFiles(event)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragging(false);
    }
    function onDrop(event: DragEvent) {
      if (!hasFiles(event)) return;
      event.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      const file = event.dataTransfer?.files[0];
      if (file) handleFile(file);
    }
    document.addEventListener("dragenter", onDragEnter);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("dragleave", onDragLeave);
    document.addEventListener("drop", onDrop);
    return () => {
      document.removeEventListener("dragenter", onDragEnter);
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("dragleave", onDragLeave);
      document.removeEventListener("drop", onDrop);
    };
  }, [handleFile]);

  return (
    <AppShell>
      {dragging && state.status === "idle" && (
        <div className={styles.dropOverlay} aria-hidden="true">
          Drop your export .zip
        </div>
      )}
      {state.status === "idle" && <Idle onFileSelected={handleFile} />}
      {state.status === "working" && <Working />}
      {state.status === "results" && (
        <Results analysis={state.analysis} onReset={reset} />
      )}
      {state.status === "refusal" && (
        <Refusal message={state.message} onReset={reset} />
      )}
    </AppShell>
  );
}
