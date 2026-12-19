import { describe, expect, it, vi } from "vitest";
import { SelectionTiming } from "../../src/cmi/scorm2004/sequencing/sequencing_controls";
import Scorm2004API from "../../src/Scorm2004API";
import { ActivitySettings, SequencingRuleSettings } from "../../src/types/sequencing_types";

function activity(
  id: string,
  stop?: "always" | "incomplete",
  children?: ActivitySettings[],
): ActivitySettings {
  return {
    id,
    title: id,
    ...(children ? { children } : {}),
    sequencingControls: { flow: true, choice: true },
    sequencingRules: {
      preConditionRules: stop
        ? [
            {
              action: "stopForwardTraversal",
              conditions: [
                stop === "always"
                  ? { condition: "always" }
                  : { condition: "completed", operator: "not" },
              ],
            },
          ]
        : [],
    },
  };
}

function session(children: ActivitySettings[], rootStop?: "always", selectCount?: number) {
  const delivered: string[] = [];
  const choices: Record<string, string> = {};
  const root = activity("root", rootStop, children);
  if (selectCount) {
    root.sequencingControls = {
      ...root.sequencingControls,
      selectionTiming: SelectionTiming.ONCE,
      selectCount,
    };
  }
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: root,
      eventListeners: {
        onActivityDelivery: (item) => delivered.push(item.id),
        onNavigationValidityUpdate: ({ choice }) => Object.assign(choices, choice),
      },
    },
  });
  function start(id: string) {
    expect(api.processNavigationRequest("choice", id)).toBe(true);
    expect(api.Initialize("")).toBe("true");
    expect(delivered).toEqual([id]);
  }
  function choose(id: string, allowed: boolean) {
    const before = [...delivered];
    const tracking = structuredClone(api.adl.sequencing.activityTree);
    const key = `adl.nav.request_valid.choice.{target=${id}}`;
    const prediction = api.GetValue(key);
    expect(api.GetValue(key)).toBe(prediction);
    expect(structuredClone(api.adl.sequencing.activityTree)).toEqual(tracking);
    expect(api.SetValue("cmi.exit", "normal")).toBe("true");
    expect(api.SetValue("adl.nav.request", `{target=${id}}choice`)).toBe("true");
    expect(api.Terminate("")).toBe("true");
    expect.soft(prediction).toBe(String(allowed));
    expect(delivered).toEqual(allowed ? [...before, id] : before);
  }
  return { api, choices, delivered, start, choose };
}

describe("Choice stopForwardTraversal (SB.2.9, SB.2.4)", () => {
  const a = activity("a");
  const b = activity("b", "always");
  const c = activity("c");

  it("ignores a stopped sibling omitted by selection", () => {
    const random = vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValue(0.9);
    try {
      const { api, delivered, choose } = session([a, b, c], undefined, 2);
      expect(api.processNavigationRequest("start")).toBe(true);
      expect(api.Initialize("")).toBe("true");
      expect(delivered).toEqual(["a"]);
      expect(
        api.adl.sequencing.activityTree.root?.getAvailableChildren().map((item) => item.id),
      ).toEqual(["a", "c"]);
      choose("c", true);
    } finally {
      random.mockRestore();
    }
  });

  it("predicts a sibling stop using satisfaction transferred at End Attempt", () => {
    const writer = activity("a");
    writer.primaryObjective = {
      objectiveID: "writer",
      mapInfo: [{ targetObjectiveID: "G", readSatisfiedStatus: false, writeSatisfiedStatus: true }],
    };
    const reader = activity("b");
    reader.primaryObjective = {
      objectiveID: "reader",
      mapInfo: [{ targetObjectiveID: "G", readSatisfiedStatus: true }],
    };
    reader.sequencingRules = {
      preConditionRules: [
        {
          action: "stopForwardTraversal",
          conditions: [{ condition: "satisfied", referencedObjective: "reader" }],
        },
      ],
    };
    const { api, start, choose } = session([writer, reader, c]);
    start("a");
    expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
    choose("c", false);
  });

  it("cannot pass a stopped sibling", () => {
    const { start, choose } = session([a, b, c]);
    start("a");
    choose("c", false);
  });

  it.each(["incomplete", "completed"])("checks the current SCO when %s", (status) => {
    const { api, start, choose } = session([activity("a", "incomplete"), activity("b"), c]);
    start("a");
    expect(api.SetValue("cmi.completion_status", status)).toBe("true");
    expect(api.Commit("")).toBe("true");
    choose("c", status === "completed");
  });

  it("can choose the stop itself and move backward", () => {
    const { api, start, choose } = session([a, b, c]);
    start("a");
    choose("b", true);
    api.reset();
    expect(api.Initialize("")).toBe("true");
    choose("a", true);
  });

  it("can move backward past a stopped sibling", () => {
    const { start, choose } = session([a, b, c]);
    start("c");
    choose("a", true);
  });

  it("blocks a cluster target beyond a stopped sibling", () => {
    const { start, choose } = session([a, b, activity("group", undefined, [c])]);
    start("a");
    choose("group", false);
  });

  it("checks an intervening sibling cluster", () => {
    const { start, choose } = session([a, activity("group", "always", [b]), c]);
    start("a");
    choose("c", false);
  });

  it("checks the branch leading to the target", () => {
    const { start, choose } = session([a, activity("group", "always", [c])]);
    start("a");
    choose("c", false);
  });

  it("excludes the outgoing branch when crossing clusters", () => {
    const { start, choose } = session([activity("group", undefined, [b]), c]);
    start("b");
    choose("c", true);
  });

  it("predicts false when a postcondition ends the session instead", () => {
    const ending = activity("a");
    ending.sequencingRules!.postConditionRules = [
      { action: "exitAll", conditions: [{ condition: "always" }] },
    ];
    const { start, choose } = session([ending, c, b]);
    start("a");
    choose("c", false);
  });

  it("ignores the rule on Continue", () => {
    const { api, delivered, start } = session([b, c]);
    start("b");
    expect(api.GetValue("adl.nav.request_valid.continue")).toBe("true");
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(delivered).toEqual(["b", "c"]);
  });

  it.each([
    { name: "a stopped sibling", children: [a, b, c], expected: "false" },
    {
      name: "a stopped cluster around the target",
      children: [a, activity("group", "always", [c])],
      expected: "false",
    },
    {
      name: "an unconditional stop on the current SCO",
      children: [activity("a", "always"), c],
      expected: "false",
    },
    { name: "a stop on the target", children: [a, activity("c", "always")], expected: "true" },
    { name: "a stop behind the current SCO", children: [b, a, c], expected: "true" },
    {
      name: "a stop that the current SCO can still open",
      children: [activity("a", "incomplete"), c],
      expected: "true",
    },
  ])("reports Choice $expected in the validity event for $name", ({ children, expected }) => {
    const { api, choices, start } = session(children);
    start("a");
    expect(choices.c).toBe(expected);
    expect(api.GetValue("adl.nav.request_valid.choice.{target=c}")).toBe(expected);
  });

  it.each(["hiddenFromChoice", "disabled"])(
    "keeps the current attempt when the target has a stop and then a %s rule",
    (action) => {
      const target = activity("c", "always");
      target.sequencingRules!.preConditionRules!.push({
        action,
        conditions: [{ condition: "always" }],
      } as SequencingRuleSettings);
      const { api, choices, delivered, start } = session([a, target]);
      start("a");
      expect(choices.c).toBe("false");
      expect(api.GetValue("adl.nav.request_valid.choice.{target=c}")).toBe("false");
      expect(api.processNavigationRequest("choice", "c")).toBe(false);
      expect(api.adl.sequencing.activityTree.currentActivity?.isActive).toBe(true);
      expect(delivered).toEqual(["a"]);
    },
  );

  it("reports the closed stop in the validity event after the SCO ends", () => {
    const { api, choices, start, choose } = session([
      activity("a", "incomplete"),
      activity("b"),
      c,
    ]);
    start("a");
    expect(api.SetValue("cmi.completion_status", "incomplete")).toBe("true");
    choose("c", false);
    expect(choices.c).toBe("false");
  });

  it("checks the root on first Choice but skips unrelated siblings", () => {
    expect(session([a, c], "always").api.processNavigationRequest("choice", "c")).toBe(false);
    session([b, c]).start("c");
  });
});
