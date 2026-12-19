import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";

function startCourse(exitAllOnTimeOut?: boolean) {
  const delivered: string[] = [];
  const api = new Scorm2004API({
    logLevel: 5,
    ...(exitAllOnTimeOut === undefined ? {} : { exitAllOnTimeOut }),
    sequencing: {
      activityTree: {
        id: "course",
        title: "Course",
        sequencingControls: { flow: true, choice: true },
        children: ["first", "second", "third"].map((id) => ({ id, title: id })),
      },
      eventListeners: { onActivityDelivery: (activity) => delivered.push(activity.id) },
    },
  });
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  return { api, delivered, leaf: api.getSequencingState().currentActivity };
}

function finish(api: Scorm2004API, request: string, exit = "time-out") {
  if (request) expect(api.SetValue("adl.nav.request", request)).toBe("true");
  expect(api.SetValue("cmi.exit", exit)).toBe("true");
  expect(api.Terminate("")).toBe("true");
  expect(api.adl.nav.request).toBe("_none_");
}

/** @spec SCORM 2004 4th Ed. RTE 4.2.8 */
describe("SCORM 2004 time-out on Terminate", () => {
  for (const [request, next] of [
    ["", ""],
    ["continue", "second"],
    ["{target=third}choice", "third"],
    ["suspendAll", ""],
  ] as const) {
    const label = request || "no request";

    it(`ends the session with ${label} when enabled`, () => {
      const { api, delivered, leaf } = startCourse(true);
      finish(api, request);
      expect(delivered).toEqual(["first"]);
      expect(api.getSequencingState()).toMatchObject({
        isInitialized: false,
        currentActivity: null,
      });
      expect(leaf.isSuspended).toBe(false);
    });

    it.each([undefined, false])(
      `keeps existing behavior with ${label} when set to %s`,
      (setting) => {
        const { api, delivered, leaf } = startCourse(setting);
        expect(api.settings.exitAllOnTimeOut).toBe(false);
        finish(api, request);
        expect(delivered).toEqual(next ? ["first", next] : ["first"]);
        expect(api.getSequencingState().isInitialized).toBe(request !== "suspendAll");
        expect(leaf.isSuspended).toBe(request === "suspendAll");
      },
    );

    it(`only signals Exit All without a tree with ${label}`, () => {
      const api = new Scorm2004API({ logLevel: 5, exitAllOnTimeOut: true, autoProgress: true });
      const events: string[] = [];
      for (const event of [
        "SequenceNext",
        "SequenceChoice",
        "SequenceSuspendAll",
        "SequenceExitAll",
      ]) {
        api.on(event, () => events.push(event));
      }
      expect(api.Initialize("")).toBe("true");
      finish(api, request);
      expect(events).toEqual(["SequenceExitAll"]);
    });
  }

  it.each(["normal", "", "suspend", "logout"])(
    "preserves continue behavior for exit '%s'",
    (exit) => {
      const { api, delivered } = startCourse(true);
      finish(api, "continue", exit);
      expect(delivered).toEqual(exit === "logout" ? ["first"] : ["first", "second"]);
    },
  );

  for (const [request, navRequest] of [
    ["continue", "continue"],
    ["", { name: "SequenceNext", data: "adl.nav.request" }],
  ] as const) {
    const unchanged = request ? ["SequenceNext", "SequenceNext"] : ["SequenceNext"];
    it.each([
      [true, "time-out", ["SequenceExitAll"]],
      [false, "time-out", unchanged],
      [true, "normal", unchanged],
    ] as const)(
      `handles ${typeof navRequest} LMS navigation with exitAllOnTimeOut=%s and exit=%s`,
      (exitAllOnTimeOut, exit, expected) => {
        const api = new Scorm2004API({ logLevel: 5, exitAllOnTimeOut, lmsCommitUrl: "/commit" });
        const events: string[] = [];
        api.on("SequenceNext", () => events.push("SequenceNext"));
        api.on("SequenceExitAll", () => events.push("SequenceExitAll"));
        const http = vi.spyOn(api, "processHttpRequest").mockReturnValue({
          result: "true",
          errorCode: 0,
          navRequest,
        });
        expect(api.Initialize("")).toBe("true");
        if (request) expect(api.SetValue("adl.nav.request", request)).toBe("true");
        expect(api.SetValue("cmi.exit", exit)).toBe("true");
        expect(api.Commit("")).toBe("true");
        expect(events).toEqual(["SequenceNext"]);
        events.length = 0;
        expect(api.Terminate("")).toBe("true");
        expect(http.mock.calls.at(-1)?.[1]).not.toHaveProperty("adl.nav.request");
        expect(events).toEqual(expected);
      },
    );
  }

  it("commits the timed-out SCO's score and status", () => {
    const { api } = startCourse(true);
    api.settings.lmsCommitUrl = "/commit";
    const http = vi
      .spyOn(api, "processHttpRequest")
      .mockReturnValue({ result: "true", errorCode: 0 });
    expect(api.SetValue("cmi.score.scaled", "0.75")).toBe("true");
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
    expect(api.Commit("")).toBe("true");
    finish(api, "continue");
    expect(http.mock.calls.at(-1)?.[1]).toMatchObject({
      cmi: {
        score: { scaled: "0.75" },
        completion_status: "completed",
        success_status: "passed",
        exit: "time-out",
      },
    });
  });
});
