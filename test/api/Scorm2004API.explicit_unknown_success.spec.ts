import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";

function start(shared = false, completionSetByContent = true) {
  const api = new Scorm2004API({
    logLevel: LogLevelEnum.NONE,
    sequencing: {
      activityTree: {
        id: "root",
        title: "root",
        sequencingControls: { flow: true, choice: true },
        children: ["a", "b", "end"].map((id) => ({
          id,
          title: id,
          deliveryControls: { objectiveSetByContent: true, completionSetByContent },
          primaryObjective: shared
            ? {
                objectiveID: id,
                mapInfo: [
                  {
                    targetObjectiveID: "shared",
                    readSatisfiedStatus: id === "b",
                    writeSatisfiedStatus: true,
                    writeCompletionStatus: id === "a",
                    readCompletionStatus: false,
                  },
                ],
              }
            : undefined,
        })),
      },
    },
  });
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  return api;
}

function navigate(api: Scorm2004API, target: string, lms = false) {
  if (lms) {
    expect(api.processNavigationRequest("choice", target)).toBe(true);
  } else {
    expect(api.SetValue("adl.nav.request", `{target=${target}}choice`)).toBe("true");
    expect(api.Terminate("")).toBe("true");
  }
  api.reset();
  expect(api.Initialize("")).toBe("true");
  expect(api.getSequencingState().currentActivity.id).toBe(target);
}

describe("explicit unknown cmi.success_status", () => {
  it.each(["LMS", "SCO"])("clears a resumed pass when the %s navigates", (actor) => {
    const api = start();
    const a = api.adl.sequencing.activityTree.getActivity("a")!;
    expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
    expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
    navigate(api, "b", actor === "LMS");
    navigate(api, "a", actor === "LMS");
    expect(a.objectiveSatisfiedStatusKnown).toBe(true);
    expect(a.successStatus).toBe("passed");

    expect(api.SetValue("cmi.success_status", "unknown")).toBe("true");
    navigate(api, "end", actor === "LMS");
    expect(a.attemptCount).toBe(1);
    expect(a.objectiveSatisfiedStatusKnown).toBe(false);
    expect(a.successStatus).toBe("unknown");
  });

  it.each(["unknown", "unset"])("transfers a read-mapped pass with status %s", (status) => {
    const api = start(true);
    expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
    navigate(api, "b");
    const b = api.adl.sequencing.activityTree.getActivity("b")!;
    const shared = () =>
      api.adl.sequencing.overallSequencingProcess!.getGlobalObjectiveMap().get("shared");
    expect(shared()).toMatchObject({ satisfiedStatusKnown: true, satisfiedStatus: true });
    expect(b.objectiveSatisfiedStatusKnown).toBe(true);
    expect(b.objectiveSatisfiedStatus).toBe(true);

    if (status === "unknown") expect(api.SetValue("cmi.success_status", status)).toBe("true");
    navigate(api, "end");
    expect(b.objectiveSatisfiedStatusKnown).toBe(status === "unset");
    expect(b.successStatus).toBe(status === "unset" ? "passed" : "unknown");
    expect(shared()).toMatchObject({
      satisfiedStatusKnown: status === "unset",
      satisfiedStatus: status === "unset",
    });
  });
});

describe("resumed cmi.completion_status", () => {
  it.each([
    { suspend: false, content: true, report: "unknown", expected: "unknown" },
    { suspend: false, content: false, report: "unknown", expected: "completed" },
    { suspend: true, content: false, report: "unknown", expected: "unknown" },
    { suspend: true, content: true, report: "unknown", expected: "unknown" },
    { suspend: false, content: true, report: "unset", expected: "completed" },
  ])(
    "ends $expected with completionSetByContent=$content, report=$report, suspend=$suspend",
    ({ suspend, content, report, expected }) => {
      const api = start(true, content);
      const a = api.adl.sequencing.activityTree.getActivity("a")!;
      const shared = () =>
        api.adl.sequencing.overallSequencingProcess!.getGlobalObjectiveMap().get("shared");
      expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
      expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
      navigate(api, "b");
      navigate(api, "a");
      expect(a.completionStatus).toBe("completed");
      expect(a.attemptProgressStatus).toBe(true);
      expect(shared()).toMatchObject({
        completionStatusKnown: true,
        completionStatus: "completed",
      });

      if (report === "unknown") expect(api.SetValue("cmi.completion_status", report)).toBe("true");
      if (suspend) expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
      navigate(api, "end");
      expect(a.attemptCount).toBe(1);
      expect.soft(a.completionStatus).toBe(expected);
      expect.soft(a.attemptProgressStatus).toBe(expected === "completed");
      if (!content) expect(a.wasAutoCompleted).toBe(!suspend);
      expect(shared()).toMatchObject({
        completionStatusKnown: expected === "completed",
        completionStatus: expected,
      });
    },
  );
});
