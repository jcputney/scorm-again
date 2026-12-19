import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import {
  RuleActionType,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";

const scores = [0.4, 1, 0.7, 0.3];

function rollUp(values = scores, mark = 0.6, condition?: RuleConditionType) {
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: {
        id: "course",
        title: "Course",
        sequencingControls: { flow: true },
        primaryObjective: {
          objectiveID: "primary",
          satisfiedByMeasure: true,
          minNormalizedMeasure: mark,
        },
        completionThreshold: { completedByMeasure: true, minProgressMeasure: mark },
        sequencingRules: {
          postConditionRules: condition
            ? [
                {
                  action: RuleActionType.RETRY,
                  conditions: [{ condition, parameters: { threshold: mark } }],
                },
              ]
            : [],
        },
        children: values.map((_, i) => ({ id: "sco" + i, title: "SCO " + i })),
      },
    },
  });
  expect(api.processNavigationRequest("start")).toBe(true);
  for (const [i, value] of values.entries()) {
    if (i) api.reset();
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.score.scaled", String(value))).toBe("true");
    expect(api.SetValue("cmi.progress_measure", String(value))).toBe("true");
    expect(api.Commit("")).toBe("true");
    expect(api.SetValue("adl.nav.request", "continue")).toBe("true");
    expect(api.SetValue("cmi.exit", "normal")).toBe("true");
    expect(api.Terminate("")).toBe("true");
  }
  return api.adl.sequencing.activityTree.root!;
}

describe("rolled-up measures at the pass mark", () => {
  it("satisfies the objective without rounding the stored score", () => {
    const root = rollUp();
    expect(root.objectiveNormalizedMeasure).toBe(0.5999999999999999);
    expect(root.objectiveSatisfiedStatus).toBe(true);
  });

  it("completes the course without rounding the stored progress", () => {
    const root = rollUp();
    expect(root.attemptCompletionAmount).toBe(0.5999999999999999);
    expect(root.completionStatus).toBe("completed");
  });

  it.each([
    [RuleConditionType.OBJECTIVE_MEASURE_LESS_THAN, scores, 0.6],
    [RuleConditionType.OBJECTIVE_MEASURE_GREATER_THAN, [0.1, 0.2, 0.3, 0.6], 0.3],
  ] as const)("does not match %s at equality", (condition, values, mark) => {
    const root = rollUp([...values], mark, condition);
    expect(root.sequencingRules.postConditionRules[0]!.evaluate(root)).toBe(false);
  });

  it("fails a real shortfall", () => {
    expect(rollUp([0.5999999]).objectiveSatisfiedStatus).toBe(false);
  });

  it("fails when the mark is just above the average", () => {
    expect(rollUp(scores, 0.6000001).objectiveSatisfiedStatus).toBe(false);
  });
});
