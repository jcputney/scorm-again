import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import {
  RuleActionType,
  RuleConditionOperator,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";
import type { ActivitySettings } from "../../src/types/sequencing_types";

function node(id: string, children?: ActivitySettings[]): ActivitySettings {
  return {
    id,
    title: id,
    sequencingControls: { flow: true, choice: true },
    ...(children && { children }),
  };
}

function rule(action: RuleActionType) {
  return { preConditionRules: [{ action, conditions: [{ condition: RuleConditionType.ALWAYS }] }] };
}

function play(cluster: ActivitySettings, leaveCluster: boolean) {
  const outside = node("outside");
  const activityTree = node("root", leaveCluster ? [cluster, outside] : [outside, cluster]);
  const delivered: string[] = [];
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree,
      eventListeners: { onActivityDelivery: (activity) => delivered.push(activity.id) },
    },
  });
  api.processNavigationRequest("start");
  api.Initialize("");
  if (leaveCluster) {
    expect(delivered).toEqual(["leaf"]);
    api.SetValue("cmi.completion_status", "completed");
    api.processNavigationRequest("continue");
    api.reset();
    api.Initialize("");
  }
  expect(delivered.at(-1)).toBe("outside");
  delivered.length = 0;
  return { api, delivered };
}

describe("adl.nav.request_valid.choice", () => {
  it.each([
    ["hidden ancestor", "leaf", { sequencingRules: rule(RuleActionType.HIDE_FROM_CHOICE) }, false],
    ["disabled ancestor", "leaf", { sequencingRules: rule(RuleActionType.DISABLED) }, false],
    [
      "parent disallows choice",
      "leaf",
      { sequencingControls: { flow: true, choice: false } },
      false,
    ],
    ["exhausted ancestor", "leaf", { attemptLimit: 1 }, false],
    [
      "no deliverable descendant",
      "cluster",
      { children: [{ ...node("leaf"), sequencingRules: rule(RuleActionType.SKIP) }] },
      false,
    ],
    ["return to open leaf", "outside", {}, true],
    ["available leaf", "leaf", {}, true],
    ["available cluster", "cluster", {}, true],
    [
      "explicit choice of skipped cluster",
      "cluster",
      { sequencingRules: rule(RuleActionType.SKIP) },
      true,
    ],
  ] as [string, string, Partial<ActivitySettings>, boolean][])(
    "%s",
    (_, target, settings, expected) => {
      const start = () =>
        play(
          { ...node("cluster", [node("leaf")]), ...structuredClone(settings) },
          !!settings.attemptLimit,
        );
      const prediction = start();
      const state = () =>
        prediction.api.adl
          .sequencing!.activityTree.getAllActivities()
          .map(({ id, isActive, attemptCount, wasSkipped }) => ({
            id,
            isActive,
            attemptCount,
            wasSkipped,
          }));
      const before = state();
      const value = prediction.api.GetValue(`adl.nav.request_valid.choice.{target=${target}}`);
      expect(state()).toEqual(before);
      expect(prediction.delivered).toEqual([]);
      const actual = start();
      actual.api.processNavigationRequest("choice", target);
      expect(actual.delivered.length > 0).toBe(expected);
      expect(value).toBe(String(actual.delivered.length > 0));
    },
  );

  it("answers before any activity is delivered", () => {
    const start = () => {
      const delivered: string[] = [];
      const api = new Scorm2004API({
        logLevel: 5,
        sequencing: {
          activityTree: {
            ...node("root", [node("a"), node("b")]),
            sequencingControls: { flow: false, choice: true },
          },
          eventListeners: { onActivityDelivery: (activity) => delivered.push(activity.id) },
        },
      });
      api.Initialize("");
      expect(delivered).toEqual([]);
      return { api, delivered };
    };
    const prediction = start();
    expect(prediction.api.GetValue("adl.nav.request_valid.choice.{target=b}")).toBe("true");
    const actual = start();
    actual.api.processNavigationRequest("choice", "b");
    expect(actual.delivered).toEqual(["b"]);
  });
});

describe("Choice validity events", () => {
  it("matches every GetValue with an open SCO", () => {
    const root = node("root", [
      { ...node("a"), attemptLimit: 1 },
      node("cluster", [{ ...node("disabled"), sequencingRules: rule(RuleActionType.DISABLED) }]),
      { ...node("hidden"), sequencingRules: rule(RuleActionType.HIDE_FROM_CHOICE) },
      node("last"),
    ]);
    root.sequencingControls = {
      flow: true,
      choice: true,
      constrainChoice: true,
      selectCount: 4,
      selectionTiming: "once",
    };
    checkChoices(root);
  });

  it.each([
    ["applies", RuleConditionType.COMPLETED, RuleConditionOperator.NOT, "false"],
    ["applies", RuleConditionType.ALWAYS, RuleConditionOperator.NO_OP, "false"],
  ])("%s a stop on the open SCO with %s in the event", (_, condition, operator, expected) => {
    const api = new Scorm2004API({
      logLevel: 5,
      sequencing: {
        activityTree: node("root", [
          {
            ...node("a"),
            sequencingRules: {
              preConditionRules: [
                {
                  action: RuleActionType.STOP_FORWARD_TRAVERSAL,
                  conditions: [{ condition, operator }],
                },
              ],
            },
          },
          node("b"),
        ]),
        // Copies the SCO's status to the open activity, so the stop can see it.
        autoRollupOnCMIChange: true,
      },
    });
    expect(api.processNavigationRequest("start")).toBe(true);
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.completion_status", "incomplete")).toBe("true");
    expect(api.adl.sequencing.activityTree.getActivity("a")!.completionStatus).toBe("incomplete");
    const update = vi.fn();
    api.setSequencingEventListeners({ onNavigationValidityUpdate: update });
    api.adl.sequencing.overallSequencingProcess!.updateNavigationValidity();
    // GetValue counts the stop with the status the SCO will end with.
    expect(api.GetValue("adl.nav.request_valid.choice.{target=b}")).toBe("false");
    expect(update.mock.calls[0]?.[0].choice.b).toBe(expected);
  });

  function checkChoices(activityTree: ActivitySettings) {
    const api = new Scorm2004API({ logLevel: 5, sequencing: { activityTree } });
    expect(api.processNavigationRequest("start")).toBe(true);
    expect(api.Initialize("")).toBe("true");
    const { activityTree: tree, overallSequencingProcess: process } = api.adl.sequencing;
    expect(tree.currentActivity?.id).toBe("a");
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    const update = vi.fn();
    api.setSequencingEventListeners({ onNavigationValidityUpdate: update });
    const before = structuredClone(tree);
    const random = vi.spyOn(Math, "random");
    try {
      process!.updateNavigationValidity();
      expect(random).not.toHaveBeenCalled();
      expect(structuredClone(tree)).toEqual(before);
    } finally {
      random.mockRestore();
    }
    const expected = Object.fromEntries(
      tree
        .getAllActivities()
        .map(({ id }) => [id, api.GetValue(`adl.nav.request_valid.choice.{target=${id}}`)]),
    );
    expect(update.mock.calls[0]?.[0].choice).toEqual(expected);
  }
});

describe("Choice past a mandatory sibling", () => {
  it.each(["leaf", "cluster"])("respects the selection draw for a %s target", (kind) => {
    for (const drawn of [true, false]) {
      const target = node("target", kind === "cluster" ? [node("leaf")] : undefined);
      target.sequencingControls!.constrainChoice = true;
      const root = node("root", [node("branch", [node("start")]), node("middle"), target]);
      root.sequencingControls!.constrainChoice = true;
      const api = new Scorm2004API({ logLevel: 5, sequencing: { activityTree: root } });
      expect(api.processNavigationRequest("start")).toBe(true);
      expect(api.Initialize("")).toBe("true");
      const tree = api.adl.sequencing.activityTree;
      const [branch, middle, end] = tree.root!.children;
      expect(branch.isActive).toBe(true);
      (middle as any).mandatory = true;
      tree.root!.setProcessedChildren(drawn ? [branch, middle, end] : [branch, end]);

      const prediction = api.GetValue("adl.nav.request_valid.choice.{target=target}");
      api.processNavigationRequest("choice", "target");
      expect.soft(prediction).toBe(String(!drawn));
      expect(tree.currentActivity?.id).toBe(
        drawn ? "start" : kind === "cluster" ? "leaf" : "target",
      );
    }
  });
});
