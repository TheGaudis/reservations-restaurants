import "vitest-browser-react";
import { beforeEach } from "vitest";

// The test files of a run share one origin, so its storage.
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
