import { Activity, ActivityObjective } from "../../../../src/cmi/scorm2004/sequencing/activity";
import {
  RuleCondition,
  RuleConditionType,
} from "../../../../src/cmi/scorm2004/sequencing/sequencing_rules";
import { CompletionStatus } from "../../../../src/constants/enums";

describe("sequencing rules with referenced objectives", () => {
  it("checks objective completion for activityProgressKnown even when activity progress differs", () => {
    const activity = new Activity("sco");
    const primary = new ActivityObjective("primary", { isPrimary: true });
    const review = new ActivityObjective("review");
    activity.primaryObjective = primary;
    activity.addObjective(review);
    const progressKnown = new RuleCondition(RuleConditionType.ACTIVITY_PROGRESS_KNOWN);
    progressKnown.referencedObjective = review.id;

    activity.completionStatus = CompletionStatus.COMPLETED;
    expect(progressKnown.evaluate(activity)).toBe(false);
    activity.completionStatus = CompletionStatus.UNKNOWN;
    review.completionStatus = CompletionStatus.INCOMPLETE;
    expect(progressKnown.evaluate(activity)).toBe(true);

    progressKnown.referencedObjective = "missing";
    activity.completionStatus = CompletionStatus.COMPLETED;
    expect(progressKnown.evaluate(activity)).toBe(false);
  });

  it.each([
    RuleConditionType.OBJECTIVE_STATUS_KNOWN,
    RuleConditionType.OBJECTIVE_MEASURE_KNOWN,
    RuleConditionType.OBJECTIVE_MEASURE_GREATER_THAN,
    RuleConditionType.OBJECTIVE_MEASURE_LESS_THAN,
    RuleConditionType.ACTIVITY_COMPLETED,
  ])("does not fall back to activity tracking when %s names a missing objective", (condition) => {
    const activity = new Activity("sco");
    activity.objectiveSatisfiedStatus = true;
    activity.objectiveMeasureStatus = true;
    activity.objectiveNormalizedMeasure = 0.75;
    activity.completionStatus = CompletionStatus.COMPLETED;
    const threshold = condition === RuleConditionType.OBJECTIVE_MEASURE_LESS_THAN ? 1 : 0.5;
    const rule = new RuleCondition(condition, null, new Map([["threshold", threshold]]));
    expect(rule.evaluate(activity)).toBe(true);
    rule.referencedObjective = "missing";
    expect(rule.evaluate(activity)).toBe(false);
  });

  it("uses the default clock to reevaluate availability when time advances", () => {
    vi.useFakeTimers();
    try {
      const activity = new Activity("sco");
      activity.beginTimeLimit = "2026-01-01T12:00:00Z";
      const unavailable = new RuleCondition(RuleConditionType.OUTSIDE_AVAILABLE_TIME_RANGE);
      vi.setSystemTime(new Date("2026-01-01T11:59:59Z"));
      expect(unavailable.evaluate(activity)).toBe(true);
      vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
      expect(unavailable.evaluate(activity)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses zero as the default measure threshold for a referenced objective", () => {
    const activity = new Activity("sco");
    const objective = new ActivityObjective("primary", { isPrimary: true });
    activity.primaryObjective = objective;
    const greaterThan = new RuleCondition(RuleConditionType.OBJECTIVE_MEASURE_GREATER_THAN);
    const lessThan = new RuleCondition(RuleConditionType.OBJECTIVE_MEASURE_LESS_THAN);
    greaterThan.referencedObjective = lessThan.referencedObjective = objective.id;

    expect(greaterThan.evaluate(activity)).toBe("unknown");
    expect(lessThan.evaluate(activity)).toBe("unknown");
    objective.measureStatus = true;
    objective.normalizedMeasure = 0;
    expect(greaterThan.evaluate(activity)).toBe(false);
    expect(lessThan.evaluate(activity)).toBe(false);
    objective.normalizedMeasure = -0.25;
    expect(lessThan.evaluate(activity)).toBe(true);
  });
});
