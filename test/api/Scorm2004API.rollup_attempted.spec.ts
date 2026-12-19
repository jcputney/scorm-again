import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import type { AdlRollupConsiderationRequirement } from "../../src/types/sequencing_types";

const course = (required: AdlRollupConsiderationRequirement, inCluster = false) => {
  const rollupConsiderations = {
    requiredForSatisfied: required,
    requiredForNotSatisfied: required,
    requiredForCompleted: required,
    requiredForIncomplete: required,
  };
  const leaf = (id: string) => ({
    id,
    title: id,
    rollupConsiderations,
    // The SCO reports its own status, so silence leaves the status unknown.
    sequencingControls: { completionSetByContent: true, objectiveSetByContent: true },
  });
  const cluster = (child: ReturnType<typeof leaf>) => ({
    id: "cluster",
    title: "cluster",
    rollupConsiderations,
    sequencingControls: { flow: true, choice: true },
    children: [child],
  });
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: {
        id: "root",
        title: "Course",
        sequencingControls: { flow: true, choice: true },
        children: [inCluster ? cluster(leaf("a")) : leaf("a"), leaf("b")],
      },
    },
  });
  api.processNavigationRequest("start");
  return api;
};

const leave = (api: Scorm2004API, values: Record<string, string>) => {
  api.Initialize("");
  for (const [element, value] of Object.entries(values)) api.SetValue(element, value);
  api.Terminate("");
  api.reset();
};

const status = (api: Scorm2004API) => {
  const root = api.adl.sequencing.activityTree.root!;
  const success = root.objectiveSatisfiedStatus ? "passed" : "failed";
  return [root.completionStatus, root.objectiveSatisfiedStatusKnown ? success : "unknown"];
};

const passed = { "cmi.completion_status": "completed", "cmi.success_status": "passed" };

// @spec SN 4.2.1.3 / RB.1.4.2 - an activity counts as attempted once its first attempt begins.
describe("SCOs that count only when attempted", () => {
  it.each([
    ["ifAttempted", "suspend"],
    ["ifAttempted", ""],
    ["ifNotSuspended", ""],
  ] as const)("%s counts a SCO that reported nothing (exit '%s')", (required, exit) => {
    const api = course(required);
    leave(api, { "cmi.exit": exit, "adl.nav.request": "continue" });
    leave(api, passed);
    expect(status(api)).toEqual(["unknown", "unknown"]);
  });

  it("counts a cluster whose SCO reported nothing", () => {
    const api = course("ifAttempted", true);
    leave(api, { "adl.nav.request": "continue" });
    leave(api, passed);
    expect(status(api)).toEqual(["unknown", "unknown"]);
  });

  it("counts a SCO that failed but reported no completion status", () => {
    const api = course("ifAttempted");
    leave(api, { "cmi.success_status": "failed", "adl.nav.request": "continue" });
    leave(api, passed);
    expect(status(api)).toEqual(["unknown", "failed"]);
  });

  it("ifNotSuspended leaves out a suspended SCO that reported nothing", () => {
    const api = course("ifNotSuspended");
    leave(api, { "cmi.exit": "suspend", "adl.nav.request": "continue" });
    leave(api, passed);
    expect(status(api)).toEqual(["completed", "passed"]);
  });

  it.each(["ifAttempted", "ifNotSuspended"] as const)("%s leaves out a new SCO", (required) => {
    const api = course(required);
    leave(api, passed);
    expect(status(api)).toEqual(["completed", "passed"]);
  });

  // @spec SN 4.6.1 - a known status stays until a rule changes it.
  it("keeps the status of the course when a later SCO reports nothing", () => {
    const api = course("ifAttempted");
    leave(api, { ...passed, "adl.nav.request": "continue" });
    leave(api, {});
    expect(status(api)).toEqual(["completed", "passed"]);
  });
});
