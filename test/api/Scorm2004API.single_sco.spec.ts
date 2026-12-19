import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";
import type { ActivitySettings } from "../../src/types/sequencing_types";

const sco = { id: "sco", title: "Lesson" };

function course(children: ActivitySettings[] = [sco]) {
  return new Scorm2004API({
    logLevel: LogLevelEnum.NONE,
    lmsCommitUrl: "/commit",
    renderCommonCommitFields: true,
    sequencing: {
      activityTree: {
        id: "root",
        title: "Course",
        sequencingControls: { flow: false, choice: true },
        children,
      },
    },
  });
}

/** @spec SN Book: 4.8.6.1 ADL Note - identify the lone leaf without Flow. */
describe("SCORM 2004 Start with Flow disabled", () => {
  it("delivers the only SCO on LMS Start", () => {
    const api = course();
    expect(api.processNavigationRequest("start")).toBe(true);
    expect(api.adl.sequencing.getCurrentActivity()?.id).toBe("sco");
  });

  it("delivers the only SCO on Initialize without LMS Start", () => {
    const api = course();
    expect(api.Initialize("")).toBe("true");
    expect(api.adl.sequencing.getCurrentActivity()?.id).toBe("sco");
  });

  it("includes the reported outcome in the termination commit after implicit Start", () => {
    const api = course();
    const send = vi
      .spyOn(api, "processHttpRequest")
      .mockReturnValue({ result: "true", errorCode: 0 });
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
    expect(api.Commit("")).toBe("true");
    send.mockClear();
    expect(api.Terminate("")).toBe("true");
    expect(send.mock.calls.at(-1)?.[1]).toMatchObject({
      completionStatus: "completed",
      successStatus: "passed",
    });
  });

  it.each([
    [
      "a disabled SCO",
      [
        {
          ...sco,
          sequencingRules: {
            preConditionRules: [{ action: "disabled", conditions: [{ condition: "always" }] }],
          },
        },
      ],
    ],
    ["an unavailable SCO", [{ ...sco, isAvailable: false }]],
    ["an exhausted attempt limit", [{ ...sco, attemptLimit: 0 }]],
    ["two SCOs", [sco, { id: "second", title: "Second" }]],
    ["a nested SCO", [{ id: "cluster", title: "Cluster", children: [sco] }]],
  ] as [string, ActivitySettings[]][])("refuses Start with %s", (_, children) => {
    const api = course(children);
    expect(api.processNavigationRequest("start")).toBe(false);
    expect(api.adl.sequencing.getCurrentActivity()).toBeNull();
  });
});
