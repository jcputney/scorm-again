import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import {
  RuleActionType,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";
import type { ActivitySettings } from "../../src/types/sequencing_types";

const flow = { flow: true };
const a = { id: "a", title: "A" };
const c = { id: "c", title: "C" };

function withRule(action: RuleActionType): ActivitySettings {
  return {
    id: "b",
    title: "B",
    sequencingRules: {
      postConditionRules: [{ action, conditions: [{ condition: RuleConditionType.ALWAYS }] }],
    },
  };
}

function createApi(children: ActivitySettings[]) {
  return new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: { id: "root", title: "Root", sequencingControls: flow, children },
    },
  });
}

function start(children: ActivitySettings[]) {
  const api = createApi(children);
  expect(api.processNavigationRequest("start")).toBe(true);
  return api;
}

function leave(api: Scorm2004API, request: string, suspend = false) {
  expect(api.Initialize("")).toBe("true");
  if (suspend) expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
  expect(api.SetValue("adl.nav.request", request)).toBe("true");
  expect(api.Commit("")).toBe("true");
  expect(api.Terminate("")).toBe("true");
  api.reset();
}

function reachB(action: RuleActionType) {
  const api = start([a, withRule(action), c]);
  leave(api, "continue");
  expect(api.getSequencingState().currentActivity.id).toBe("b");
  return api;
}

/** @spec SN TB.2.2 step 1 */
describe("Postconditions on suspended activities", () => {
  it("honors previous and resumes the same attempt when returning to b", () => {
    const api = reachB(RuleActionType.CONTINUE);
    const b = api.getSequencingState().currentActivity;
    const attemptCount = b.attemptCount;
    leave(api, "previous", true);
    expect(api.getSequencingState().currentActivity.id).toBe("a");
    expect(b.isSuspended).toBe(true);
    expect(api.Initialize("")).toBe("true");
    expect(api.GetValue("adl.nav.request_valid.continue")).toBe("true");
    expect(b.isSuspended).toBe(true);
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(api.getSequencingState().currentActivity).toMatchObject({
      id: "b",
      attemptCount,
      isSuspended: false,
      isActive: true,
    });
  });

  it("lets the continue rule override previous when b ends normally", () => {
    const api = reachB(RuleActionType.CONTINUE);
    leave(api, "previous");
    expect(api.getSequencingState().currentActivity.id).toBe("c");
  });

  it("suspends the course despite an exitAll rule", () => {
    const api = reachB(RuleActionType.EXIT_ALL);
    leave(api, "suspendAll");
    expect(api.getSequencingState().currentActivity).toBeNull();
    const restored = createApi([a, withRule(RuleActionType.EXIT_ALL), c]);
    expect(restored.deserializeSequencingState(api.serializeSequencingState())).toBe(true);
    expect(restored.processNavigationRequest("resumeAll")).toBe(true);
    expect(restored.getSequencingState().currentActivity.id).toBe("b");
  });

  it("honors continue despite a previous rule", () => {
    const api = reachB(RuleActionType.PREVIOUS);
    leave(api, "continue", true);
    expect(api.getSequencingState().currentActivity.id).toBe("c");
  });

  /** @spec SN TB.2.3 step 3.3.4 and UP.4 step 2.1 */
  it("skips the parent's exitAll rule after Exit Parent when a sibling is suspended", () => {
    const api = start([
      {
        ...withRule(RuleActionType.EXIT_ALL),
        id: "module",
        title: "Module",
        sequencingControls: flow,
        children: [a, withRule(RuleActionType.EXIT_PARENT), { id: "x", title: "X" }],
      },
      c,
    ]);
    leave(api, "continue", true);
    expect(api.getSequencingState().currentActivity.id).toBe("b");
    leave(api, "continue");
    expect(api.getSequencingState().currentActivity?.id).toBe("c");
  });
});
