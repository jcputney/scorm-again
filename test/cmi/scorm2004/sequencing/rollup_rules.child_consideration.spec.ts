import { Activity } from "../../../../src/cmi/scorm2004/sequencing/activity";
import {
  RollupActionType,
  RollupCondition,
  RollupConditionCombination,
  RollupConditionType,
  RollupConsiderationType,
  RollupRule,
} from "../../../../src/cmi/scorm2004/sequencing/rollup_rules";
import { CompletionStatus, SuccessStatus } from "../../../../src/constants/enums";

describe("rollup rule child consideration", () => {
  it.each([RollupConsiderationType.ALL, RollupConsiderationType.NONE])(
    "does not match %s over an empty child set",
    (consideration) => {
      const rule = new RollupRule(RollupActionType.SATISFIED, consideration);
      rule.addCondition(new RollupCondition(RollupConditionType.ATTEMPTED));
      const child = new Activity("sco");
      child.attemptCount = consideration === RollupConsiderationType.ALL ? 1 : 0;

      expect(rule.evaluate([child])).toBe(true);
      expect(rule.evaluate([])).toBe(false);
    },
  );

  it("uses the default clock for an availability condition", () => {
    vi.useFakeTimers();
    try {
      const activity = new Activity("sco");
      activity.endTimeLimit = "2026-01-01T12:00:00Z";
      const unavailable = new RollupCondition(RollupConditionType.OUTSIDE_AVAILABLE_TIME_RANGE);
      vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
      expect(unavailable.evaluateThreeValued(activity)).toBe(false);
      vi.setSystemTime(new Date("2026-01-01T12:00:01Z"));
      expect(unavailable.evaluate(activity)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("requires at least one eligible child even for an unconditional rule", () => {
    const rule = new RollupRule();
    expect(rule.evaluate([])).toBe(false);
    expect(rule.evaluate([new Activity("sco")])).toBe(true);
  });

  it("requires all conditions to match the same child before setting negative rollup statuses", () => {
    const parent = new Activity("course");
    const first = new Activity("first");
    const second = new Activity("second");
    parent.addChild(first);
    parent.addChild(second);
    first.attemptCount = 1;
    second.objectiveMeasureStatus = true;
    second.objectiveNormalizedMeasure = 0.3;
    first.completionStatus = second.completionStatus = CompletionStatus.COMPLETED;
    first.isCompleted = second.isCompleted = true;
    first.successStatus = second.successStatus = SuccessStatus.PASSED;

    const lowMeasure = new RollupCondition();
    lowMeasure.condition = RollupConditionType.OBJECTIVE_MEASURE_LESS_THAN;
    lowMeasure.parameters = new Map([["threshold", 0.5]]);
    for (const action of [RollupActionType.NOT_SATISFIED, RollupActionType.INCOMPLETE]) {
      const rule = new RollupRule(
        action,
        RollupConsiderationType.ANY,
        0,
        0,
        RollupConditionCombination.ALL,
      );
      rule.addCondition(new RollupCondition(RollupConditionType.ATTEMPTED));
      rule.addCondition(lowMeasure);
      parent.rollupRules.addRule(rule);
    }

    parent.rollupRules.processRollup(parent);
    expect(parent.completionStatus).toBe(CompletionStatus.COMPLETED);
    expect(parent.successStatus).toBe(SuccessStatus.PASSED);

    second.attemptCount = 1;
    parent.rollupRules.processRollup(parent);
    expect(parent.completionStatus).toBe(CompletionStatus.INCOMPLETE);
    expect(parent.isCompleted).toBe(false);
    expect(parent.successStatus).toBe(SuccessStatus.FAILED);
  });
});
