import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";

/** @spec SN Book UP.4 and RTE 4.2.4.1: no progress amount leaves completion unknown. */
describe("completedByMeasure SCO with completionSetByContent", () => {
  it.each([
    [true, "", undefined, "unknown"],
    [true, "", "0.5", "incomplete"],
    [true, "", "0.9", "completed"],
    [false, "", undefined, "completed"],
    [false, "suspend", undefined, "unknown"],
  ])(
    "content=%s exit=%s progress %s ends the SCO and the course as %s",
    (content, exit, measure, expected) => {
      const api = new Scorm2004API({
        logLevel: 5,
        sequencing: {
          activityTree: {
            id: "root",
            title: "root",
            sequencingControls: { flow: true },
            children: [
              {
                id: "sco",
                title: "sco",
                completionThreshold: { completedByMeasure: true, minProgressMeasure: 0.8 },
                sequencingControls: { completionSetByContent: content },
              },
            ],
          },
        },
      });
      expect(api.processNavigationRequest("start")).toBe(true);
      expect(api.Initialize("")).toBe("true");
      if (measure !== undefined) expect(api.SetValue("cmi.progress_measure", measure)).toBe("true");
      if (exit) expect(api.SetValue("cmi.exit", exit)).toBe("true");
      expect(api.Terminate("")).toBe("true");
      const { rootActivity } = api.getSequencingState();
      expect(rootActivity.children[0].completionStatus).toBe(expected);
      expect(rootActivity.completionStatus).toBe(expected);
    },
  );

  it.each([
    ["activityProgressKnown", "x"],
    ["completed", "b"],
  ])("a post-condition on not %s sees unknown progress and goes to %s", (condition, next) => {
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
            {
              id: "a",
              title: "a",
              completionThreshold: { completedByMeasure: true, minProgressMeasure: 0.8 },
              sequencingControls: { completionSetByContent: true },
              sequencingRules: {
                postConditionRules: [
                  { action: "previous", conditions: [{ condition, operator: "not" }] },
                ],
              },
            },
            { id: "b", title: "b" },
          ],
        },
        eventListeners: { onActivityDelivery: (activity) => delivered.push(activity.id) },
      },
    });
    api.processNavigationRequest("start");
    api.Initialize("");
    api.SetValue("cmi.completion_status", "completed");
    api.SetValue("adl.nav.request", "continue");
    api.Terminate("");
    api.reset();
    api.Initialize("");
    api.SetValue("adl.nav.request", "continue");
    api.Terminate("");
    expect(delivered).toEqual(["x", "a", next]);
  });

  it.each([
    ["all", "b"],
    ["any", "x"],
  ])("a %s rule with not completed and attempted goes to %s", (conditionCombination, next) => {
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
            {
              id: "a",
              title: "a",
              completionThreshold: { completedByMeasure: true, minProgressMeasure: 0.8 },
              sequencingControls: { completionSetByContent: true },
              sequencingRules: {
                postConditionRules: [
                  {
                    action: "previous",
                    conditionCombination,
                    conditions: [
                      { condition: "completed", operator: "not" },
                      { condition: "attempted" },
                    ],
                  },
                ],
              },
            },
            { id: "b", title: "b" },
          ],
        },
        eventListeners: { onActivityDelivery: (activity) => delivered.push(activity.id) },
      },
    });
    api.processNavigationRequest("start");
    api.Initialize("");
    api.SetValue("cmi.completion_status", "completed");
    api.SetValue("adl.nav.request", "continue");
    api.Terminate("");
    api.reset();
    api.Initialize("");
    api.SetValue("adl.nav.request", "continue");
    api.Terminate("");
    expect(delivered).toEqual(["x", "a", next]);
  });
});
