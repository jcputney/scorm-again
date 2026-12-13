import { expect, it } from "vitest";
import { Activity } from "../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../src/cmi/scorm2004/sequencing/activity_tree";
import {
  RuleActionType,
  RuleCondition,
  RuleConditionType,
  SequencingRule,
} from "../../../../src/cmi/scorm2004/sequencing/sequencing_rules";
import {
  RollupCondition,
  RollupConditionType,
} from "../../../../src/cmi/scorm2004/sequencing/rollup_rules";
import { RuleEvaluationEngine } from "../../../../src/cmi/scorm2004/sequencing/rules/rule_evaluation_engine";
import { DeliveryValidator } from "../../../../src/cmi/scorm2004/sequencing/validation/delivery_validator";

it.each([
  ["active", 1, true, false],
  ["suspended", 1, false, false],
  ["ended", 1, true, true],
  ["ended", null, false, false],
  ["active", 0, true, false],
  ["suspended", 0, false, false],
] as const)(
  "distinguishes manifest conditions from UP.1 for a %s attempt with limit %s",
  (state, limit, condition, blocked) => {
    const activity = new Activity("pretest", "Pre Test");
    activity.attemptLimit = limit;
    activity.attemptCount = 1;
    activity.isActive = state === "active";
    activity.isSuspended = state === "suspended";
    expect(new RuleCondition(RuleConditionType.ATTEMPT_LIMIT_EXCEEDED).evaluate(activity)).toBe(
      condition,
    );
    expect(new RollupCondition(RollupConditionType.ATTEMPT_LIMIT_EXCEEDED).evaluate(activity)).toBe(
      condition,
    );
    expect(new RuleEvaluationEngine().checkLimitConditions(activity)).toBe(blocked);
    expect(new DeliveryValidator(new ActivityTree()).checkLimitConditions(activity)).toBe(!blocked);
  },
);

it("checks the Disabled rule independently of the UP.1 continuation exemption", () => {
  const activity = new Activity("pretest", "Pre Test");
  activity.attemptCount = 1;
  activity.attemptLimit = 1;
  activity.isActive = true;
  const disabled = new SequencingRule(RuleActionType.DISABLED);
  disabled.addCondition(new RuleCondition(RuleConditionType.ATTEMPT_LIMIT_EXCEEDED));
  activity.sequencingRules.addPreConditionRule(disabled);
  const delivery = new DeliveryValidator(new ActivityTree());
  expect(delivery.checkLimitConditions(activity)).toBe(true);
  expect(delivery.checkActivity(activity)).toBe(false);
  activity.isActive = false;
  activity.isSuspended = true;
  expect(delivery.checkActivity(activity)).toBe(true);
});
