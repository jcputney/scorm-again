import { afterEach, describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import type { ResultObject, Settings } from "../../src/types/api_types";

const ok = { result: "true", errorCode: 0 };
const choice = { name: "SequenceChoice", data: "lesson_2" };

function setup(settings: Settings = {}, restored = false) {
  const api = new Scorm2004API({ logLevel: 5, lmsCommitUrl: "/commit", ...settings });
  if (restored) api.loadFromJSON({ adl: { nav: { request: "continue" } } });
  if (settings.sequencing) expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  const events: [string, unknown][] = [];
  for (const event of [
    "SequenceNext",
    "SequencePrevious",
    "SequenceChoice",
    "SequenceJump",
    "SequenceExitAll",
    "CommitError",
  ]) {
    api.on(event, (target) => events.push([event, target]));
  }
  const request = (value: string) => expect(api.SetValue("adl.nav.request", value)).toBe("true");
  const finish = () => expect(api.Terminate("")).toBe("true");
  return { api, events, request, finish };
}

function respond(api: Scorm2004API, ...answers: ResultObject[]) {
  const http = vi.spyOn(api, "processHttpRequest").mockReturnValue(ok);
  for (const answer of answers) http.mockReturnValueOnce(answer);
  return http;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("LMS navigation in SCORM 2004 commit answers", () => {
  it.each([
    ["continue", "SequenceNext", null],
    [choice, "SequenceChoice", "lesson_2"],
    ["{target=lesson_2}choice", "SequenceChoice", "lesson_2"],
    ["jump.lesson_2", "SequenceJump", "lesson_2"],
    ["{target=a/b}jump", "SequenceJump", "a/b"],
    [{ name: "SequenceJump", data: "two" }, "SequenceJump", "two"],
    [{ name: "SequencePrevious", data: "ignored" }, "SequencePrevious", null],
  ] as const)(
    "passes %j through the default XHR handler immediately",
    (navRequest, event, target) => {
      vi.stubGlobal(
        "XMLHttpRequest",
        class {
          status = 200;
          responseText = JSON.stringify({ result: true, navRequest });
          open = vi.fn();
          send = vi.fn();
          setRequestHeader = vi.fn();
        },
      );
      const { api, events } = setup();
      expect(api.Commit("")).toBe("true");
      expect(events).toEqual([[event, target]]);
    },
  );

  it("passes the object target from a custom handler", () => {
    const { api, events } = setup();
    respond(api, { ...ok, navRequest: choice });
    api.Commit("");
    expect(events).toEqual([["SequenceChoice", "lesson_2"]]);
  });

  it.each(["choice.lesson_2", "{target=lesson_2}choice", choice])(
    "defers echo %j and fires once",
    (navRequest) => {
      const { api, events, request, finish } = setup();
      request("{target=lesson_2}choice");
      respond(api, { ...ok, navRequest });
      api.Commit("");
      expect(events).toEqual([]);
      finish();
      expect(events).toEqual([["SequenceChoice", "lesson_2"]]);
    },
  );

  it.each([true, false])("replaces a pending request (restored=%s)", (restored) => {
    const { api, events, request, finish } = setup({}, restored);
    if (!restored) request("continue");
    respond(api, { ...ok, navRequest: choice });
    api.Commit("");
    expect(events).toEqual([]);
    finish();
    expect(events).toEqual([["SequenceChoice", "lesson_2"]]);
  });

  it.each([true, false])(
    "prefers the final answer over SCO or autoProgress (pending=%s)",
    (pending) => {
      const { api, events, request, finish } = setup({ autoProgress: true });
      if (pending) request("continue");
      respond(api, { ...ok, navRequest: "previous" });
      finish();
      expect(events).toEqual([["SequencePrevious", null]]);
    },
  );

  it("falls back to autoProgress", () => {
    const { api, events, finish } = setup({ autoProgress: true });
    respond(api);
    finish();
    expect(events).toEqual([["SequenceNext", "next"]]);
  });

  it.each(["change", "clear", "replace", "time-out"])("handles %s after an answer", (action) => {
    const { api, events, request, finish } = setup({ exitAllOnTimeOut: true });
    request("continue");
    respond(
      api,
      { ...ok, navRequest: choice },
      action === "replace" ? { ...ok, navRequest: "previous" } : ok,
    );
    api.Commit("");
    if (action === "change") request("previous");
    if (action === "time-out") expect(api.SetValue("cmi.exit", "time-out")).toBe("true");
    if (action === "clear" || action === "replace") api.Commit("");
    finish();
    const event =
      action === "time-out"
        ? "SequenceExitAll"
        : action === "clear"
          ? "SequenceNext"
          : "SequencePrevious";
    expect(events.map(([name]) => name)).toEqual([event]);
  });

  it.each([
    { name: "CommitError" },
    { name: "SequenceChoice" },
    { name: "SequenceChoice", data: "" },
    "choice",
    "choice.bad target",
  ])("warns and ignores %j", (navRequest) => {
    const { api, events, request, finish } = setup();
    const log = vi.spyOn(api, "apiLog");
    respond(api, { ...ok, navRequest }, { ...ok, navRequest });
    api.Commit("");
    expect(events).toEqual([]);
    expect(
      log.mock.calls.some(
        ([source, message]) =>
          source === "storeData" && String(message).includes("Invalid navigation request"),
      ),
    ).toBe(true);
    request("continue");
    finish();
    expect(events).toEqual([["SequenceNext", ""]]);
  });

  it.each(["", "_none_"])("keeps the SCO request for %j", (navRequest) => {
    const { api, events, request, finish } = setup();
    request("continue");
    respond(api, { ...ok, navRequest });
    finish();
    expect(events).toEqual([["SequenceNext", ""]]);
  });

  it.each([false, "false"])("ignores a failed answer (%j)", (result) => {
    const { api, events, request, finish } = setup();
    request("continue");
    respond(api, { result, errorCode: 101, navRequest: "previous" });
    api.Commit("");
    finish();
    expect(events.filter(([event]) => event !== "CommitError")).toEqual([["SequenceNext", ""]]);
  });

  it("does not navigate on failed Terminate or reuse its request on retry", () => {
    const { api, events, request, finish } = setup();
    request("continue");
    respond(api, { ...ok, navRequest: "previous", errorCode: 111 });
    expect(api.Terminate("")).toBe("false");
    expect(events).toEqual([]);
    finish();
    expect(events).toEqual([["SequenceNext", ""]]);
  });

  it.each(["Initialize", "Terminate"] as const)(
    "keeps the LMS request after a failed %s",
    (method) => {
      const { api, events, request, finish } = setup();
      request("continue");
      respond(api, { ...ok, navRequest: "previous" }, { result: "false", errorCode: 391 });
      api.Commit("");
      expect(api[method]("")).toBe("false");
      if (method === "Initialize") api.Commit("");
      expect(events.filter(([event]) => event !== "CommitError")).toEqual([]);
      finish();
      expect(events.at(-1)).toEqual(["SequencePrevious", null]);
    },
  );

  it.each([
    ["the SCO the host has left", "logout", []],
    ["a stopped sequencing service", "", [["SequenceChoice", "lesson_2"]]],
  ] as const)("with a tree, treats a Commit from %s like Terminate", (_, exit, expected) => {
    const { api, events, finish } = setup({
      sequencing: {
        activityTree: {
          id: "root",
          title: "Course",
          sequencingControls: { flow: true },
          children: [
            { id: "one", title: "One" },
            { id: "two", title: "Two" },
          ],
        },
      },
    });
    respond(api, { ...ok, navRequest: choice });
    if (exit) {
      api.SetValue("cmi.exit", exit);
      expect(api.processNavigationRequest("continue")).toBe(true);
    } else {
      api.getSequencingService()?.terminate();
    }
    expect(api.Commit("")).toBe("true");
    finish();
    expect(events).toEqual(expected);
  });

  it("ignores autocommit", () => {
    vi.useFakeTimers();
    const { api, events, request, finish } = setup({ autocommit: true, autocommitSeconds: 1 });
    const http = respond(api, { ...ok, navRequest: "previous" });
    request("continue");
    vi.advanceTimersByTime(1000);
    expect(http.mock.calls[0]?.[3]).toBe("autocommit");
    finish();
    expect(events).toEqual([["SequenceNext", ""]]);
  });

  it("warns once and ignores LMS navigation with an active tree", () => {
    const { api, events, finish } = setup({
      sequencing: {
        activityTree: { id: "root", title: "Course", children: [{ id: "one", title: "One" }] },
      },
    });
    const log = vi.spyOn(api, "apiLog");
    respond(api, { ...ok, navRequest: choice });
    api.Commit("");
    finish();
    expect(events).toEqual([]);
    expect(
      log.mock.calls.filter(
        ([source, message]) =>
          source === "storeData" && String(message).includes("processNavigationRequest"),
      ),
    ).toHaveLength(1);
  });
});
