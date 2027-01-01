import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import type { ActivitySettings, RuleActionType } from "../../src/types/sequencing_types";

const rule = (action: `${RuleActionType}`) => ({
  action: action as RuleActionType,
  conditions: [{ condition: "always" as const }],
});

function setup(first: Partial<ActivitySettings>, root: Partial<ActivitySettings> = {}) {
  const delivered: string[] = [];
  const ended = vi.fn();
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: {
        id: "course",
        title: "Course",
        sequencingControls: { flow: true, choice: true },
        children: [
          { id: "one", title: "One", ...first },
          { id: "two", title: "Two" },
        ],
        ...root,
      },
      eventListeners: {
        onActivityDelivery: (activity) => delivered.push(activity.id),
        onSequencingSessionEnd: ended,
      },
    },
  });
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  return { api, delivered, ended };
}

const exitParent = { sequencingRules: { postConditionRules: [rule("exitParent")] } };

/** @spec SCORM 2004 4th Ed. SN TB.2.3 step 3.3.5.1 and SB.2.11 step 3 */
describe("Exit Parent on a top-level SCO", () => {
  it.each(["continue", "{target=two}choice", "exit"])(
    "ends the session once when the SCO asks for %s",
    (request) => {
      const { api, delivered, ended } = setup(exitParent);
      expect(api.SetValue("adl.nav.request", request)).toBe("true");
      expect(api.Terminate("")).toBe("true");
      expect(delivered).toEqual(["one"]);
      expect(ended).toHaveBeenCalledTimes(1);
      expect(api.getSequencingState().currentActivity).toBeNull();
      expect(api.getSequencingState().rootActivity?.isActive).toBe(false);
    },
  );

  it("waits without running Exit Parent for _none_", () => {
    const { api, delivered, ended } = setup(exitParent);
    expect(api.SetValue("adl.nav.request", "_none_")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    expect(delivered).toEqual(["one"]);
    expect(ended).not.toHaveBeenCalled();
    expect(api.getSequencingState().currentActivity).toMatchObject({ id: "one", isActive: false });
  });

  it.each(["continue", "exit"])("ends the session when the LMS asks for %s", (request) => {
    const { api, delivered, ended } = setup(exitParent);
    expect(api.processNavigationRequest(request)).toBe(true);
    expect(delivered).toEqual(["one"]);
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it("lets the learner start the course again", () => {
    const { api, delivered } = setup(exitParent);
    expect(api.SetValue("adl.nav.request", "exit")).toBe("true");
    api.Terminate("");
    api.reset();
    expect(api.processNavigationRequest("start")).toBe(true);
    expect(delivered).toEqual(["one", "one"]);
    expect(api.getSequencingState().rootActivity?.attemptCount).toBe(2);
  });

  it("ends the session when an exit rule on the course fires", () => {
    const { api, delivered, ended } = setup(
      {},
      { sequencingRules: { exitConditionRules: [rule("exit")] } },
    );
    api.SetValue("adl.nav.request", "continue");
    api.Terminate("");
    expect(delivered).toEqual(["one"]);
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it("still obeys a Retry rule on the course", () => {
    const { api, delivered, ended } = setup(exitParent, {
      sequencingRules: { postConditionRules: [rule("retry")] },
    });
    expect(api.SetValue("adl.nav.request", "exit")).toBe("true");
    api.Terminate("");
    expect(delivered).toEqual(["one", "one"]);
    expect(ended).not.toHaveBeenCalled();
  });

  it("continues after the cluster when the SCO is one level down", () => {
    const { api, delivered, ended } = setup({
      sequencingControls: { flow: true },
      children: [{ id: "inner", title: "Inner", ...exitParent }],
    });
    api.SetValue("adl.nav.request", "continue");
    api.Terminate("");
    expect(delivered).toEqual(["inner", "two"]);
    expect(ended).not.toHaveBeenCalled();
  });
});
