import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
});

// jsdom doesn't implement `Blob.prototype.arrayBuffer` (jsdom/jsdom#2555),
// which `analyzeExport` (§4.1) calls on every `File` it's given. jsdom does
// implement `FileReader`, so that's the polyfill's route to the same bytes —
// needed by any component test that drives a real file-input change event.
if (typeof File !== "undefined" && !File.prototype.arrayBuffer) {
  File.prototype.arrayBuffer = function (this: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(this);
    });
  };
}
