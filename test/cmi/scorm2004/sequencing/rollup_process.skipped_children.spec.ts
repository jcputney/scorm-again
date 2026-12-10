import { Activity } from "../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { RollupProcess } from "../../../../src/cmi/scorm2004/sequencing/rollup_process";
import {
  RollupActionType,
  RollupCondition,
  RollupConditionType,
  RollupConsiderationType,
  RollupRule,
} from "../../../../src/cmi/scorm2004/sequencing/rollup_rules";
import { RuleEvaluationEngine } from "../../../../src/cmi/scorm2004/sequencing/rules/rule_evaluation_engine";
import { FlowSubprocessMode } from "../../../../src/cmi/scorm2004/sequencing/rules/sequencing_request_types";
import {
  RuleActionType,
  RuleCondition,
  RuleConditionType,
  SequencingRule,
} from "../../../../src/cmi/scorm2004/sequencing/sequencing_rules";
import { FlowTraversalService } from "../../../../src/cmi/scorm2004/sequencing/traversal/flow_traversal_service";
import { CompletionStatus } from "../../../../src/constants/enums";

describe("RollupProcess child participation", () => {
  it("includes a child with a matching skip rule until traversal actually skips it", () => {
    const root = new Activity("course");
    const optional = new Activity("optional");
    const required = new Activity("required");
    root.addChild(optional);
    root.addChild(required);
    root.sequencingControls.flow = true;
    optional.requiredForCompleted = "ifNotSkipped";
    optional.completionStatus = CompletionStatus.INCOMPLETE;
    required.completionStatus = CompletionStatus.COMPLETED;
    const skip = new SequencingRule(RuleActionType.SKIP);
    skip.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
    optional.sequencingRules.addPreConditionRule(skip);
    const complete = new RollupRule(RollupActionType.COMPLETED, RollupConsiderationType.ALL);
    complete.addCondition(new RollupCondition(RollupConditionType.COMPLETED));
    root.rollupRules.addRule(complete);
    const rollup = new RollupProcess();

    rollup.rollupActivity(root);
    expect(optional.wasSkipped).toBe(false);
    expect(root.completionStatus).toBe(CompletionStatus.UNKNOWN);

    const flow = new FlowTraversalService(new ActivityTree(root), new RuleEvaluationEngine());
    expect(
      flow.flowActivityTraversalSubprocess(optional, true, true, FlowSubprocessMode.FORWARD),
    ).toBe(required);
    expect(optional.wasSkipped).toBe(true);
    expect(rollup.overallRollupProcess(optional)).toContain(root);
    expect(root.completionStatus).toBe(CompletionStatus.COMPLETED);
  });

  it.each([RollupConsiderationType.ALL, RollupConsiderationType.NONE])(
    "does not complete the cluster via %s when every child is excluded",
    (consideration) => {
      const root = new Activity("course");
      const child = new Activity("sco");
      root.addChild(child);
      child.sequencingControls.rollupProgressCompletion = false;
      child.completionStatus =
        consideration === RollupConsiderationType.ALL
          ? CompletionStatus.COMPLETED
          : CompletionStatus.INCOMPLETE;
      const complete = new RollupRule(RollupActionType.COMPLETED, consideration);
      complete.addCondition(new RollupCondition(RollupConditionType.COMPLETED));
      root.rollupRules.addRule(complete);
      const rollup = new RollupProcess();

      rollup.rollupActivity(root);
      expect(root.completionStatus).toBe(CompletionStatus.UNKNOWN);
      child.sequencingControls.rollupProgressCompletion = true;
      rollup.rollupActivity(root);
      expect(root.completionStatus).toBe(CompletionStatus.COMPLETED);
    },
  );

  it("preserves reported leaf completion when asked to include the leaf in rollup", () => {
    const leaf = new Activity("sco");
    leaf.completionStatus = CompletionStatus.INCOMPLETE;
    const rollup = new RollupProcess();

    expect(rollup.overallRollupProcess(leaf, undefined, true)).toEqual([leaf]);
    expect(leaf.completionStatus).toBe(CompletionStatus.INCOMPLETE);
  });
});
