import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import {
  RuleActionType,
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
