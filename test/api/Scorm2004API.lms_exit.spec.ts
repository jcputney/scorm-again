import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";

function startCourse(exitAllOnTimeOut = true) {
  const requests: string[] = [];
  const delivered: string[] = [];
  const api = new Scorm2004API({
    logLevel: 5,
    exitAllOnTimeOut,
    sequencing: {
      activityTree: {
        id: "course",
        title: "Course",
        sequencingControls: { flow: true, choice: true },
        children: ["a", "b"].map((id) => ({ id, title: id })),
      },
      eventListeners: {
        onNavigationRequest: (request) => requests.push(request),
        onActivityDelivery: (activity) => delivered.push(activity.id),
      },
    },
  });
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  return { api, requests, delivered, leaf: api.getSequencingState().currentActivity };
}

/** @spec SCORM 2004 4th Ed. RTE 4.2.8 */
describe("LMS navigation with an open SCO", () => {
  it("suspends only a and resumes its attempt after a late Terminate", () => {
    const { api, leaf, delivered } = startCourse();
    const attemptCount = leaf.attemptCount;
    expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
    expect(api.SetValue("cmi.location", "page-2")).toBe("true");
    expect(api.SetValue("cmi.score.scaled", "0.4")).toBe("true");
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(api.Commit("")).toBe("true");
    expect(api.GetValue("adl.nav.request_valid.continue")).toBe("true");
    expect(api.previewNavigationRequest("continue").targetActivityId).toBe("b");
    expect(leaf.isSuspended).toBe(false);
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(leaf.isSuspended).toBe(true);
    expect(api.GetValue("cmi.location")).toBe("page-2");
    expect(api.Terminate("")).toBe("true");
    expect(delivered).toEqual(["a", "b"]);
    expect(api.getSequencingState().currentActivity).toMatchObject({
      id: "b",
      isActive: true,
      isSuspended: false,
    });
    api.reset();
    expect(api.Initialize("")).toBe("true");
    expect(api.processNavigationRequest("previous")).toBe(true);
    expect(api.getSequencingState().currentActivity).toMatchObject({
      id: "a",
      attemptCount,
      isSuspended: false,
      isActive: true,
    });
    expect(api.getActivityTrackingData("a")).toMatchObject({
      score: 0.4,
      completionStatus: "completed",
    });
  });

  it("keeps a late Terminate from closing b or giving it a's score", () => {
    const { api } = startCourse();
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(api.SetValue("cmi.score.scaled", "0.4")).toBe("true");
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(api.SetValue("cmi.score.scaled", "0.8")).toBe("true");
    expect(api.Commit("")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    expect(api.getSequencingState().currentActivity).toMatchObject({ id: "b", isActive: true });
    expect(api.getActivityTrackingData("b")?.score ?? null).toBeNull();
    expect(api.getActivityTrackingData("a")).toMatchObject({ score: 0.4 });
  });

  it("lets b navigate when the LMS does not call reset", () => {
    const { api, delivered } = startCourse();
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(api.Initialize("")).toBe("false");
    expect(api.SetValue("adl.nav.request", "previous")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    expect(delivered).toEqual(["a", "b", "a"]);
  });

  it("keeps the SCO open when the LMS chooses it again", () => {
    const { api, delivered } = startCourse();
    expect(api.processNavigationRequest("choice", "a")).toBe(true);
    expect(api.SetValue("cmi.score.scaled", "0.4")).toBe("true");
    expect(api.SetValue("adl.nav.request", "continue")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    expect(delivered).toEqual(["a", "a", "b"]);
    expect(api.getActivityTrackingData("a")).toMatchObject({ score: 0.4 });
  });

  it.each([
    ["missing", false],
    ["b", true],
  ])("keeps the score when a listener terminates a before choice of %s", (target, accepted) => {
    const { api, delivered } = startCourse();
    api.setSequencingEventListeners({
      onNavigationRequest: (request) => {
        if (request === "choice") expect(api.Terminate("")).toBe("true");
      },
      onActivityDelivery: (activity) => delivered.push(activity.id),
    });
    expect(api.SetValue("cmi.score.scaled", "0.7")).toBe("true");
    expect(api.processNavigationRequest("choice", target)).toBe(accepted);
    expect(api.getActivityTrackingData("a")).toMatchObject({ score: 0.7 });
    expect(delivered).toEqual(accepted ? ["a", "b"] : ["a"]);
  });

  it("ignores navigation in the commit response when a terminates during delivery", () => {
    const { api } = startCourse();
    api.settings.lmsCommitUrl = "/commit";
    const next = vi.fn();
    api.on("SequenceNext", next);
    vi.spyOn(api, "processHttpRequest").mockReturnValue({
      result: "true",
      errorCode: 0,
      navRequest: { name: "SequenceNext", data: "adl.nav.request" },
    });
    api.setSequencingEventListeners({
      onActivityDelivery: () => expect(api.Terminate("")).toBe("true"),
    });
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(next).not.toHaveBeenCalled();
    expect(api.getSequencingState().currentActivity).toMatchObject({ id: "b", isActive: true });
  });

  it.each(["logout", "time-out"])("ends the session once for %s", (exit) => {
    const { api, requests, delivered, leaf } = startCourse();
    expect(api.SetValue("cmi.session_time", "PT42S")).toBe("true");
    expect(api.SetValue("cmi.exit", exit)).toBe("true");
    expect(api.previewNavigationRequest("continue")).toMatchObject({
      targetActivityId: null,
      endSequencingSession: true,
    });
    expect(leaf.isActive).toBe(true);
    expect(requests).toEqual(["start"]);
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(delivered).toEqual(["a"]);
    expect(api.getSequencingState()).toMatchObject({ currentActivity: null, isInitialized: false });
    expect(api.Terminate("")).toBe("true");
    expect(delivered).toEqual(["a"]);
    expect(requests).toEqual(["start", "exitAll"]);
    api.reset();
    expect(api.Initialize("")).toBe("true");
    expect(api.GetValue("cmi.total_time")).toBe("PT42S");
  });

  it("ignores the terminated SCO's exit before the next Initialize", () => {
    const { api } = startCourse();
    expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
    expect(api.SetValue("adl.nav.request", "continue")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    const b = api.getSequencingState().currentActivity;
    expect(b.id).toBe("b");
    expect(api.processNavigationRequest("previous")).toBe(true);
    expect(b.isSuspended).toBe(false);
  });

  it("does not reuse a's suspend on b without reset", () => {
    const { api } = startCourse();
    expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
    expect(api.processNavigationRequest("start")).toBe(false);
    expect(api.processNavigationRequest("continue")).toBe(true);
    const b = api.getSequencingState().currentActivity;
    expect(api.previewNavigationRequest("previous").targetActivityId).toBe("a");
    expect(api.processNavigationRequest("previous")).toBe(true);
    expect(b.isSuspended).toBe(false);
    expect(api.getSequencingState().currentActivity.attemptCount).toBe(1);
  });

  it.each(["normal", "", "time-out"])("continues for '%s' with timeout override off", (exit) => {
    const { api, leaf, delivered } = startCourse(false);
    expect(api.SetValue("cmi.exit", exit)).toBe("true");
    expect(api.GetValue("adl.nav.request_valid.continue")).toBe("true");
    expect(api.previewNavigationRequest("continue").targetActivityId).toBe("b");
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(delivered).toEqual(["a", "b"]);
    expect(leaf.isSuspended).toBe(false);
  });
});

it.each(["LMS", "SCO"])("logout overrides a pending %s jump", (source) => {
  const { api, delivered } = startCourse();
  expect(api.SetValue("cmi.exit", "logout")).toBe("true");
  if (source === "SCO") {
    expect(api.SetValue("adl.nav.request", "{target=b}jump")).toBe("true");
    expect(api.Terminate("")).toBe("true");
  } else {
    expect(api.processNavigationRequest("jump", "b")).toBe(true);
  }
  expect(delivered).toEqual(["a"]);
  expect(api.getSequencingState().currentActivity).toBeNull();
});

it.each(["suspend", "logout", "time-out"])(
  "ignores navigation in the late termination commit response after %s",
  (exit) => {
    const { api } = startCourse();
    api.settings.lmsCommitUrl = "/commit";
    const next = vi.fn();
    api.on("SequenceNext", next);
    const http = vi.spyOn(api, "processHttpRequest").mockReturnValue({
      result: "true",
      errorCode: 0,
      navRequest: { name: "SequenceNext", data: "adl.nav.request" },
    });
    expect(api.SetValue("cmi.exit", exit)).toBe("true");
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(api.Terminate("")).toBe("true");
    expect(http).toHaveBeenCalledOnce();
    expect(next).not.toHaveBeenCalled();
  },
);
