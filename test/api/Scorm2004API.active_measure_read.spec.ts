import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import {
  RuleCondition,
  RuleActionType,
  RuleConditionOperator,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";
import {
  RollupCondition,
  RollupConditionType,
} from "../../src/cmi/scorm2004/sequencing/rollup_rules";

function start(condition: RuleConditionType, ifActive: boolean, excludeZ = false) {
  const score =
    condition === RuleConditionType.SATISFIED ||
    condition === RuleConditionType.OBJECTIVE_STATUS_KNOWN;
  const delivered: string[] = [];
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: {
        id: "R",
        title: "R",
        sequencingControls: { flow: true, choice: true },
        children: [
          {
            id: "C",
            title: "C",
            sequencingControls: { flow: true, choice: true },
            rollupConsiderations: { measureSatisfactionIfActive: ifActive },
            sequencingRules: {
              exitConditionRules: [
                {
                  action: RuleActionType.EXIT,
                  conditions: [{ condition, operator: RuleConditionOperator.NO_OP }],
                },
              ],
            },
            ...(score
              ? {
                  primaryObjective: {
                    objectiveID: "PC",
                    satisfiedByMeasure: true,
                    minNormalizedMeasure: 0.5,
                  },
                }
              : { completionThreshold: { completedByMeasure: true, minProgressMeasure: 0.5 } }),
            children: ["c1", "c2", "c3"].map((id) => ({ id, title: id })),
          },
          { id: "z", title: "z", sequencingControls: { rollupProgressCompletion: !excludeZ } },
        ],
      },
      eventListeners: { onActivityDelivery: (a) => delivered.push(a.id) },
    },
  });
  expect(api.processNavigationRequest("start")).toBe(true);
  function advance() {
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue(score ? "cmi.score.scaled" : "cmi.progress_measure", "1")).toBe("true");
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(api.SetValue("adl.nav.request", "continue")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    api.reset();
  }
  const tree = api.adl.sequencing!.activityTree;
  return { delivered, advance, cluster: tree.getActivity("C")!, root: tree.getActivity("R")! };
}

/** @spec SN 3.9.1 and 4.2.1.7 items 5-6 */
describe("sequencing reads of active measure-based clusters", () => {
  it.each<[RuleConditionType, boolean, string[]]>([
    [RuleConditionType.COMPLETED, false, ["c1", "c2", "c3", "z"]],
    [RuleConditionType.COMPLETED, true, ["c1", "c2", "z"]],
    [RuleConditionType.SATISFIED, false, ["c1", "c2", "c3", "z"]],
    [RuleConditionType.SATISFIED, true, ["c1", "c2", "z"]],
    [RuleConditionType.ACTIVITY_PROGRESS_KNOWN, false, ["c1", "c2", "c3", "z"]],
    [RuleConditionType.OBJECTIVE_STATUS_KNOWN, false, ["c1", "c2", "c3", "z"]],
  ])("exit on %s with ifActive=%s delivers %j", (condition, ifActive, expected) => {
    const { delivered, advance } = start(condition, ifActive);
    for (let i = 0; i < 3 && delivered[i]?.startsWith("c"); i++) advance();
    expect(delivered).toEqual(expected);
  });

  it("retains progress and exposes completion to the root when C ends", () => {
    const { advance, cluster, root } = start(RuleConditionType.COMPLETED, false, true);
    advance();
    advance();
    const completed = new RollupCondition(RollupConditionType.COMPLETED);
    expect(cluster.isActive).toBe(true);
    expect(completed.evaluateThreeValued(cluster)).toBe("unknown");
    expect(cluster.completionStatus).toBe("completed");
    expect(cluster.attemptCompletionAmount).toBeCloseTo(2 / 3);
    expect(root.completionStatus).toBe("unknown");
    advance();
    expect(cluster.isActive).toBe(false);
    expect(completed.evaluateThreeValued(cluster)).toBe(true);
    expect(root.completionStatus).toBe("completed");
  });

  it("masks even a previously known primary satisfaction while active", () => {
    const { cluster } = start(RuleConditionType.SATISFIED, false);
    cluster.objectiveSatisfiedStatus = true;
    expect(new RuleCondition(RuleConditionType.SATISFIED).evaluate(cluster)).toBe("unknown");
    expect(new RuleCondition(RuleConditionType.OBJECTIVE_STATUS_KNOWN).evaluate(cluster)).toBe(
      false,
    );
    expect(new RollupCondition(RollupConditionType.SATISFIED).evaluateThreeValued(cluster)).toBe(
      "unknown",
    );
    expect(cluster.objectiveSatisfiedStatusKnown).toBe(true);
  });
});
