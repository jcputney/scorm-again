import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";

const sco = { id: "a", title: "a", sequencingControls: { completionSetByContent: true } };

function postRule(condition: string, referencedObjective?: string) {
  return {
    postConditionRules: [
      { action: "previous", conditions: [{ condition, operator: "not", referencedObjective }] },
    ],
  };
}

/** @spec SN Book RB.1.4.1 / UP.1 - delivery alone leaves attempt progress unknown. */
describe("SCO with completionSetByContent", () => {
  it.each([
    ["any", "completed", "not"],
    ["all", "activityProgressKnown", undefined],
  ])("%s rollup on %s requires reported progress", (consideration, condition, operator) => {
    function rollup(report?: string) {
      const api = new Scorm2004API({
        logLevel: 5,
        sequencing: {
          activityTree: {
            id: "root",
            title: "root",
            sequencingControls: { flow: true },
            rollupRules: {
              rules: [
                { action: "incomplete", consideration, conditions: [{ condition, operator }] },
              ],
            },
            children: [sco],
          },
        },
      });
      expect(api.processNavigationRequest("start")).toBe(true);
      expect(api.Initialize("")).toBe("true");
      if (report) expect(api.SetValue("cmi.completion_status", report)).toBe("true");
      expect(api.Terminate("")).toBe("true");
      return api.getSequencingState().rootActivity.completionStatus;
    }
    expect(rollup("incomplete")).toBe("incomplete");
    // A reported "not attempted" is known progress (RTE 4.2.4); only delivery's default is unknown.
    expect(rollup("not attempted")).toBe("incomplete");
    expect(rollup()).toBe("unknown");
  });

  it.each([
    ["activityProgressKnown", false, "x"],
    ["completed", false, "b"],
    ["activityProgressKnown", true, "b"],
    ["completed", true, "x"],
  ] as const)(
    "previous if not %s, reported incomplete=%s, delivers %s",
    (condition, report, next) => {
      const delivered: string[] = [];
      const api = new Scorm2004API({
        logLevel: 5,
        sequencing: {
          activityTree: {
            id: "root",
            title: "root",
            sequencingControls: { flow: true },
            children: [
              { id: "x", title: "x" },
              { ...sco, sequencingRules: postRule(condition) },
              { id: "b", title: "b" },
            ],
          },
          eventListeners: { onActivityDelivery: (activity) => delivered.push(activity.id) },
        },
      });
      expect(api.processNavigationRequest("start")).toBe(true);
      api.Initialize("");
      api.SetValue("cmi.completion_status", "completed");
      api.SetValue("adl.nav.request", "continue");
      api.Terminate("");
      api.reset();
      expect(api.Initialize("")).toBe("true");
      if (report) expect(api.SetValue("cmi.completion_status", "incomplete")).toBe("true");
      api.SetValue("adl.nav.request", "continue");
      expect(api.Terminate("")).toBe("true");
      expect(delivered).toEqual(["x", "a", next]);
    },
  );

  it.each([
    ["activityProgressKnown", "previous", undefined],
    ["activityProgressKnown", "previous", "obj"],
    ["completed", null, undefined],
    ["completed", null, "obj"],
  ] as const)(
    "not %s stays %s across delivery (reference %s)",
    (condition, expected, reference) => {
      const api = new Scorm2004API({
        logLevel: 5,
        sequencing: {
          activityTree: {
            id: "root",
            title: "root",
            sequencingControls: { flow: true },
            children: [
              {
                ...sco,
                primaryObjective: { objectiveID: "obj" },
                sequencingRules: postRule(condition, reference),
              },
            ],
          },
        },
      });
      const activity = api.adl.sequencing.activityTree.root!.children[0];
      expect(activity.completionStatus).toBe("unknown");
      expect(activity.sequencingRules.evaluatePostConditionRules(activity)).toBe(expected);
      expect(api.processNavigationRequest("start")).toBe(true);
      expect(activity.completionStatus).toBe("not attempted");
      if (reference) expect(activity.primaryObjective?.completionStatus).toBe("not attempted");
      expect(activity.sequencingRules.evaluatePostConditionRules(activity)).toBe(expected);
    },
  );
});
