import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";

function course(retry = false, attemptLimit?: number) {
  const api = new Scorm2004API({
    logLevel: 5,
    autocommit: false,
    lmsCommitUrl: "/commit",
    renderCommonCommitFields: true,
    sequencing: {
      activityTree: {
        id: "root",
        title: "Course",
        sequencingControls: { flow: true },
        children: [
          {
            id: "a",
            title: "A",
            ...(attemptLimit !== undefined ? { attemptLimit } : {}),
            sequencingRules: {
              postConditionRules: retry
                ? [{ action: "retry", conditions: [{ condition: "satisfied", operator: "not" }] }]
                : [],
            },
          },
          { id: "c", title: "C" },
        ],
      },
    },
  });
  const request = vi
    .spyOn(api, "processHttpRequest")
    .mockReturnValue({ result: "true", errorCode: 0 });
  return { api, request };
}

function start(api: Scorm2004API) {
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  return api.getSequencingState().currentActivity;
}

function finish(api: Scorm2004API, nav: string, exit = "normal") {
  expect(api.SetValue("cmi.exit", exit)).toBe("true");
  expect(api.SetValue("adl.nav.request", nav)).toBe("true");
  expect(api.Terminate("")).toBe("true");
}

describe("Jump navigation (NB.2.1 step 13)", () => {
  it("commits the same course results as Continue", () => {
    function run(nav: string) {
      const { api, request } = course();
      start(api);
      for (const score of ["0.9", "0.8"]) {
        expect(api.SetValue("cmi.score.scaled", score)).toBe("true");
        expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
        expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
        expect(api.Commit("")).toBe("true");
        finish(api, score === "0.9" ? nav : "continue");
        if (score === "0.9") {
          expect(api.getSequencingState().currentActivity.id).toBe("c");
          api.reset();
          expect(api.Initialize("")).toBe("true");
        }
      }
      const { completionStatus, successStatus, score } = request.mock.calls.at(-1)![1] as any;
      return { completionStatus, successStatus, score };
    }
    const baseline = run("continue");
    expect(baseline).toMatchObject({
      completionStatus: "completed",
      successStatus: "passed",
      score: { scaled: expect.closeTo(0.85) },
    });
    expect(run("{target=c}jump")).toEqual(baseline);
  });

  it("allows a failed SCO's retry rule to override Jump", () => {
    const { api } = course(true);
    start(api);
    expect(api.SetValue("cmi.success_status", "failed")).toBe("true");
    finish(api, "{target=c}jump");
    expect(api.getSequencingState().currentActivity).toMatchObject({ id: "a", attemptCount: 2 });
  });

  it.each(["missing", "excluded", "unavailable"])(
    "keeps the attempt active when the target is %s",
    (kind) => {
      const { api } = course();
      const current = start(api);
      const root = api.getSequencingState().rootActivity;
      if (kind === "excluded") root.setProcessedChildren([current]);
      if (kind === "unavailable") root.children[1].isAvailable = false;
      const target = kind === "missing" ? "missing" : "c";
      expect(api.GetValue(`adl.nav.request_valid.jump.{target=${target}}`)).toBe("false");
      expect(api.processNavigationRequest("jump", target)).toBe(false);
      expect(api.getSequencingState().currentActivity).toBe(current);
      expect(current).toMatchObject({ isActive: true, attemptCount: 1 });
    },
  );

  it.each([
    [1, "false"],
    [2, "true"],
  ] as const)("predicts a self jump with attempt limit %i", (limit, expected) => {
    const { api } = course(false, limit);
    const current = start(api);
    expect(api.GetValue("adl.nav.request_valid.jump.{target=a}")).toBe(expected);
    expect(current).toMatchObject({ isActive: true, attemptCount: 1 });
  });

  it("starts another attempt on a self jump", () => {
    const { api } = course();
    start(api);
    finish(api, "{target=a}jump");
    expect(api.getSequencingState().currentActivity).toMatchObject({ id: "a", attemptCount: 2 });
  });

  it("preserves a suspended attempt", () => {
    const { api } = course();
    const current = start(api);
    finish(api, "{target=c}jump", "suspend");
    expect(api.getSequencingState().currentActivity.id).toBe("c");
    expect(current).toMatchObject({ isActive: false, isSuspended: true });
  });

  it("does not exit an inactive current activity", () => {
    const { api } = course(true);
    const current = start(api);
    expect(api.SetValue("cmi.success_status", "failed")).toBe("true");
    current.isActive = false;
    expect(api.processNavigationRequest("jump", "c")).toBe(true);
    expect(api.getSequencingState().currentActivity.id).toBe("c");
    expect(current.completionStatus).toBe("not attempted");
  });

  it("allows Jump before Start", () => {
    const { api } = course();
    expect(api.getSequencingState().currentActivity).toBeNull();
    expect(api.processNavigationRequest("jump", "c")).toBe(true);
    expect(api.getSequencingState().currentActivity.id).toBe("c");
  });

  it("ends the active attempt on an LMS Jump only after prediction", () => {
    const { api } = course();
    const current = start(api);
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(api.GetValue("adl.nav.request_valid.jump.{target=c}")).toBe("true");
    expect(current.isActive).toBe(true);
    expect(api.processNavigationRequest("jump", "c")).toBe(true);
    expect(current).toMatchObject({ isActive: false, completionStatus: "completed" });
    expect(api.getSequencingState().currentActivity.id).toBe("c");
  });
});
