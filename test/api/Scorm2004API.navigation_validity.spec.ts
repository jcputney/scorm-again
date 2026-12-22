import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import {
  RuleActionType,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";
import type { NavigationValidityUpdate } from "../../src/types/sequencing_types";

function setup() {
  const events: NavigationValidityUpdate[] = [];
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: {
        id: "root",
        title: "Course",
        sequencingControls: { flow: true, choice: true },
        children: [
          { id: "a", title: "A" },
          { id: "b", title: "B" },
          {
            id: "hidden",
            title: "Hidden",
            sequencingRules: {
              preConditionRules: [
                {
                  action: RuleActionType.HIDE_FROM_CHOICE,
                  conditions: [{ condition: RuleConditionType.ALWAYS }],
                },
              ],
            },
          },
        ],
      },
      eventListeners: { onNavigationValidityUpdate: (data) => events.push(data) },
    },
  });
  return { api, events };
}

function checkValidity(event: NavigationValidityUpdate, fresh: () => Scorm2004API) {
  expect(event).toMatchObject({
    continue: false,
    previous: false,
    choice: { a: "true", hidden: "false" },
    hideLmsUi: [],
    auxiliaryResources: [],
  });
  for (const request of ["choice", "jump"] as const) {
    for (const id of ["root", "a", "b", "hidden"]) {
      expect(event[request][id], request + " " + id).toBe(
        String(fresh().processNavigationRequest(request, id)),
      );
    }
  }
}

function startSession() {
  const session = setup();
  expect(session.api.processNavigationRequest("start")).toBe(true);
  expect(session.api.Initialize("")).toBe("true");
  return session;
}

function expectClosed(event: NavigationValidityUpdate) {
  const targets = { root: "false", a: "false", b: "false", hidden: "false" };
  expect(event.continue).toBe(false);
  expect(event.previous).toBe(false);
  expect(event.choice).toEqual(targets);
  expect(event.jump).toEqual(targets);
}

describe("navigation validity without a current SCO", () => {
  it("stays silent through construction and reset until a late listener requests a refresh", () => {
    const { api, events } = setup();
    expect(events).toHaveLength(0);
    api.reset();
    expect(events).toHaveLength(0);
    const late: NavigationValidityUpdate[] = [];
    api.setSequencingEventListeners({ onNavigationValidityUpdate: (data) => late.push(data) });
    expect(late).toHaveLength(0);
    api.refreshNavigationValidity();
    expect(late).toHaveLength(1);
    checkValidity(late[0]!, () => {
      const other = setup().api;
      other.reset();
      return other;
    });
  });

  it("reports a refused Continue before Start", () => {
    const { api, events } = setup();
    expect(api.processNavigationRequest("continue")).toBe(false);
    expect(events).toHaveLength(1);
    expect(events[0]!.continue).toBe(false);
  });

  it.each(["exitAll", "suspendAll"])("refreshes after %s and stays silent on reset", (end) => {
    function ended() {
      const { api, events } = setup();
      expect(api.processNavigationRequest("start")).toBe(true);
      expect(events).toHaveLength(2);
      expect(api.processNavigationRequest("continue")).toBe(true);
      expect(events).toHaveLength(4);
      expect(api.processNavigationRequest(end)).toBe(true);
      return { api, events };
    }
    const { api, events } = ended();
    expect(events).toHaveLength(5);
    checkValidity(events[4]!, () => ended().api);
    expect(api.adl.nav.request_valid.continue).toBe("false");
    expect(api.adl.nav.request_valid.previous).toBe("false");
    api.reset();
    expect(events).toHaveLength(5);
  });

  it.each(["exitAll", "abandonAll"])(
    "reports all requests invalid after Terminate with %s",
    (end) => {
      const { api, events } = startSession();
      expect(api.SetValue("adl.nav.request", end)).toBe("true");
      expect(api.Terminate("")).toBe("true");
      expectClosed(events.at(-1)!);
      expect(api.processNavigationRequest("choice", "b")).toBe(false);
      expect(api.processNavigationRequest("jump", "a")).toBe(false);
    },
  );

  it("reports all requests invalid after logout during Continue", () => {
    const { api, events } = startSession();
    expect(api.SetValue("cmi.exit", "logout")).toBe("true");
    expect(api.processNavigationRequest("continue")).toBe(true);
    expectClosed(events.at(-1)!);
    expect(api.processNavigationRequest("choice", "b")).toBe(false);
  });

  it("refreshes once with all requests invalid after Terminate with exitAll", () => {
    const { api, events } = startSession();
    expect(api.SetValue("adl.nav.request", "exitAll")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    const before = events.length;
    api.refreshNavigationValidity();
    expect(events).toHaveLength(before + 1);
    expectClosed(events.at(-1)!);
  });

  it("sends one event and keeps Choice available on Terminate with suspendAll", () => {
    const { api, events } = startSession();
    expect(api.SetValue("adl.nav.request", "suspendAll")).toBe("true");
    const before = events.length;
    expect(api.Terminate("")).toBe("true");
    expect(events).toHaveLength(before + 1);
    expect(events.at(-1)!.choice.b).toBe("true");
    expect(api.processNavigationRequest("choice", "b")).toBe(true);
  });

  it("uses the scheduled post-delivery update for a refresh during delivery", () => {
    const { api, events } = setup();
    let refreshed = false;
    api.setSequencingEventListeners({
      onActivityDelivery: () => {
        api.refreshNavigationValidity();
        refreshed = true;
      },
      onNavigationValidityUpdate: (data) => events.push(data),
    });
    api.processNavigationRequest("start");
    expect(refreshed).toBe(true);
    expect(events).toHaveLength(2);
  });

  it("does nothing without sequencing", () => {
    new Scorm2004API().refreshNavigationValidity();
  });
});
