import { Activity } from "../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { ChoiceRequestHandler } from "../../../../src/cmi/scorm2004/sequencing/handlers/choice_request_handler";
import {
  DeliveryRequestType,
  SequencingProcess,
  SequencingRequestType,
} from "../../../../src/cmi/scorm2004/sequencing/sequencing_process";
import {
  RuleActionType,
  RuleCondition,
  RuleConditionType,
  SequencingRule,
} from "../../../../src/cmi/scorm2004/sequencing/sequencing_rules";
import { CompletionStatus } from "../../../../src/constants/enums";

describe("SB.2.9 choice cluster descent", () => {
  it.each(["skip", "disabled", "stopForwardTraversal"] as const)(
    "passes over a descendant branch blocked by %s when selecting the cluster",
    (restriction) => {
      const root = new Activity("root");
      const chosen = new Activity("chosen");
      const blocked = new Activity("blocked");
      const blockedLeaf = new Activity("blocked-leaf");
      const alternative = new Activity("alternative");
      root.addChild(chosen);
      chosen.addChild(blocked);
      chosen.addChild(alternative);
      blocked.addChild(blockedLeaf);
      for (const activity of [root, chosen, blocked]) {
        activity.sequencingControls.flow = true;
        activity.sequencingControls.choice = true;
      }
      if (restriction === "stopForwardTraversal") {
        blocked.sequencingControls.stopForwardTraversal = true;
      } else {
        const rule = new SequencingRule(
          restriction === "skip" ? RuleActionType.SKIP : RuleActionType.DISABLED,
        );
        rule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
        blocked.sequencingRules.addPreConditionRule(rule);
      }

      const process = new SequencingProcess(new ActivityTree(root));
      expect(process.validateNavigationRequest(SequencingRequestType.CHOICE, chosen.id)).toEqual({
        valid: true,
        exception: null,
      });
      expect(blocked.wasSkipped).toBe(false);
      expect(
        process.sequencingRequestProcess(SequencingRequestType.CHOICE, chosen.id),
      ).toMatchObject({
        deliveryRequest: DeliveryRequestType.DELIVER,
        exception: null,
        targetActivity: alternative,
      });
    },
  );

  it.each([false, true])(
    "keeps descent in the active branch of a forward-only cluster with constrainChoice=%s",
    (constrainChoice) => {
      const root = new Activity("root");
      const chosen = new Activity("chosen");
      const earlierCluster = new Activity("earlier");
      const activeCluster = new Activity("active");
      const current = new Activity("current");
      root.addChild(chosen);
      chosen.addChild(earlierCluster);
      chosen.addChild(activeCluster);
      earlierCluster.addChild(new Activity("earlier-lesson"));
      activeCluster.addChild(current);
      chosen.sequencingControls.forwardOnly = true;
      chosen.sequencingControls.flow = true;
      chosen.sequencingControls.constrainChoice = constrainChoice;
      if (constrainChoice) {
        earlierCluster.completionStatus = CompletionStatus.COMPLETED;
        earlierCluster.sequencingControls.choice = false;
      }
      const tree = new ActivityTree(root);
      tree.currentActivity = current;
      current.isActive = false; // The SCO ended, while its enclosing branch remains active.
      const process = new SequencingProcess(tree);

      const result = process.sequencingRequestProcess(SequencingRequestType.CHOICE, chosen.id);
      expect(result).toMatchObject({
        deliveryRequest: DeliveryRequestType.DELIVER,
        exception: null,
      });
      expect(result.targetActivity?.id).toBe(current.id);
    },
  );

  it("uses the current time for an ancestor's Hide from Choice rule without a supplied clock", () => {
    const root = new Activity("root");
    const lesson = new Activity("lesson");
    root.addChild(lesson);
    root.beginTimeLimit = "2026-06-01T12:00:00Z";
    const rule = new SequencingRule(RuleActionType.HIDE_FROM_CHOICE);
    rule.addCondition(new RuleCondition(RuleConditionType.OUTSIDE_AVAILABLE_TIME_RANGE));
    root.sequencingRules.addPreConditionRule(rule);
    const tree = new ActivityTree(root);
    const process = new SequencingProcess(tree);
    const handler = new ChoiceRequestHandler(
      tree,
      process.getConstraintValidator(),
      process.getTraversalService(),
      process.getTreeQueries(),
    );

    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-06-01T11:59:59Z"));
      expect(handler.handleChoice(lesson.id, null)).toMatchObject({
        deliveryRequest: DeliveryRequestType.DO_NOT_DELIVER,
        exception: "SB.2.9-4",
        targetActivity: null,
      });

      vi.setSystemTime(new Date("2026-06-01T12:00:01Z"));
      const result = handler.handleChoice(lesson.id, null);
      expect(result.deliveryRequest).toBe(DeliveryRequestType.DELIVER);
      expect(result.targetActivity).toBe(lesson);
    } finally {
      vi.useRealTimers();
    }
  });
});
