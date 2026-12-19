import { Activity } from "../activity";
import { ActivityTree } from "../activity_tree";
import { ActivityTreeQueries } from "../utils/activity_tree_queries";
import { ChoiceConstraintValidator } from "../validators/choice_constraint_validator";
import { FlowTraversalService } from "../traversal/flow_traversal_service";
import { RuleActionType, RuleConditionType } from "../sequencing_rules";
import {
  SequencingResult,
  DeliveryRequestType,
  ChoiceTraversalResult,
} from "../rules/sequencing_request_types";

/**
 * ChoiceRequestHandler - Handles choice-based sequencing requests
 *
 * This handler manages:
 * - CHOICE: Navigate to a specific activity selected by the learner
 * - JUMP: Navigate directly to a specific activity (4th Edition)
 *
 * Choice navigation is more complex than flow navigation because it must
 * validate many constraints at each ancestor level.
 */
export class ChoiceRequestHandler {
  constructor(
    private activityTree: ActivityTree,
    private constraintValidator: ChoiceConstraintValidator,
    private traversalService: FlowTraversalService,
    private treeQueries: ActivityTreeQueries,
    private getNow?: () => () => Date,
    private getElapsedSeconds?: () => ((activity: Activity) => number) | null | undefined,
  ) {}

  /**
   * Choice Sequencing Request Process (SB.2.9)
   * Processes a choice navigation request to a specific activity
   * @param {string} targetActivityId - The target activity ID
   * @param {Activity | null} currentActivity - Current activity (may be null)
   * @return {SequencingResult}
   */
  public handleChoice(
    targetActivityId: string,
    currentActivity: Activity | null,
    predictOnly: boolean = false,
  ): SequencingResult {
    const result = new SequencingResult();

    // Find the target activity
    const targetActivity = this.activityTree.getActivity(targetActivityId);
    if (!targetActivity) {
      result.exception = "SB.2.9-1";
      return result;
    }

    // SB.2.9-6: Check if current activity is terminated
    if (currentActivity && currentActivity.isActive) {
      result.exception = "SB.2.9-6";
      return result;
    }

    // Validate choice constraints
    const validation = this.constraintValidator.validateChoice(currentActivity, targetActivity, {
      checkAvailability: true,
    });

    if (!validation.valid) {
      result.exception = validation.exception;
      return result;
    }

    // @spec SCORM 2004 SN 4th Ed. SB.2.9 / DB.2 - defer UP.3 until delivery succeeds.
    // @spec SCORM 2004 SN 4th Ed. SB.2.9 steps 3-4: the root-to-target path
    // is checked only for Hide from Choice rules. Skip rules apply to flow,
    // not to a learner explicitly choosing a descendant activity.
    for (const pathActivity of this.treeQueries.getPathToRoot(targetActivity)) {
      const evaluationActivity = this.traversalService.getActivityForEvaluation(
        pathActivity,
        targetActivity,
      );
      const hiddenByRule = pathActivity.sequencingRules.preConditionRules.some(
        (rule) =>
          rule.action === RuleActionType.HIDE_FROM_CHOICE &&
          rule.evaluate(
            evaluationActivity,
            this.getNow?.() ?? (() => new Date()),
            this.getElapsedSeconds?.() ?? null,
          ) === true,
      );
      if (hiddenByRule) {
        result.exception = "SB.2.9-4";
        return result;
      }
    }

    // Cluster previews already checked traversal with the real current activity.
    if (!predictOnly && this.stopsForwardTraversal(currentActivity, targetActivity)) {
      result.exception = "SB.2.4-1";
      return result;
    }

    // @spec SN Book: SB.2.9 / SB.2.9.1 / SB.2.9.2 - a chosen cluster enters
    // flow with Consider Children true; its own Skip does not refuse choice.
    // Candidates reached during descent still have their preconditions checked.
    if (
      !this.traversalService.checkActivityProcess(
        targetActivity,
        targetActivity.children.length > 0,
      )
    ) {
      result.exception = "SB.2.9-5";
      return result;
    }

    // If target is not a leaf, use choice flow to find a deliverable leaf
    let deliveryTarget = targetActivity;
    if (targetActivity.children.length > 0) {
      const flowResult = this.choiceFlowSubprocess(targetActivity, predictOnly);

      if (!flowResult) {
        result.exception = "SB.2.9-7";
        return result;
      }

      deliveryTarget = flowResult;
    }

    // Deliver the identified activity
    result.deliveryRequest = DeliveryRequestType.DELIVER;
    result.targetActivity = deliveryTarget;
    return result;
  }

  /** @spec SN SB.2.9 steps 7-11 and SB.2.4: only forward Choice tests stops. */
  public stopsForwardTraversal(
    current: Activity | null,
    target: Activity,
    beforeEndAttempt = false,
  ): boolean {
    if (current === target) return false;

    const stops = (activity: Activity) =>
      activity.configuredAvailable &&
      activity.sequencingRules.preConditionRules.some(
        (rule) =>
          rule.action === RuleActionType.STOP_FORWARD_TRAVERSAL &&
          // End Attempt can still change the other conditions of an active activity.
          (!beforeEndAttempt ||
            !activity.isActive ||
            rule.conditions.every(({ condition }) => condition === RuleConditionType.ALWAYS)) &&
          rule.evaluate(
            this.traversalService.getActivityForEvaluation(activity, target),
            this.getNow?.() ?? (() => new Date()),
            this.getElapsedSeconds?.() ?? null,
          ) === true,
      );

    // Siblings walk from the current activity up to, but excluding, the target.
    if (current && target.parent && current.parent === target.parent) {
      const siblings = target.parent.getAvailableChildren();
      const from = siblings.indexOf(current);
      const to = siblings.indexOf(target);
      return from >= 0 && from < to && siblings.slice(from, to).some(stops);
    }

    const common = current
      ? this.treeQueries.findCommonAncestor(current, target)
      : this.activityTree.root;
    if (!common || common === target) return false;

    if (current && current !== common) {
      const from = this.treeQueries.findChildInPath(common, current);
      const to = this.treeQueries.findChildInPath(common, target);
      if (!from || !to || common.children.indexOf(from) >= common.children.indexOf(to)) {
        return false;
      }
    }

    // First Choice starts at the root. Across branches start at the common ancestor.
    const path = this.treeQueries.getPathToRoot(target);
    return path
      .slice(1, path.indexOf(common) + 1)
      .reverse()
      .some(stops);
  }

  /**
   * Preview cluster choice using the same target checks and descent as execution.
   * @spec SN Book: SB.2.9 / SB.2.9.1 - ignore the chosen cluster's Skip set,
   * but require a deliverable descendant.
   */
  public predictClusterChoice(targetActivity: Activity): SequencingResult {
    const skippedState = this.activityTree
      .getAllActivities()
      .map((activity) => [activity, activity.wasSkipped] as const);
    try {
      // Navigation constraints for the current activity are checked by the caller.
      return this.handleChoice(targetActivity.id, null, true);
    } finally {
      for (const [activity, wasSkipped] of skippedState) {
        activity.wasSkipped = wasSkipped;
      }
    }
  }

  /**
   * Jump Sequencing Request Process (SB.2.13)
   * Processes a jump navigation request (SCORM 2004 4th Edition)
   * Jump bypasses most sequencing rules
   * @param {string} targetActivityId - The target activity ID
   * @return {SequencingResult}
   */
  public handleJump(targetActivityId: string): SequencingResult {
    const result = new SequencingResult();

    // Find the target activity
    const targetActivity = this.activityTree.getActivity(targetActivityId);
    if (!targetActivity) {
      result.exception = "SB.2.13-1";
      return result;
    }

    // Check if target is in the activity tree
    if (!this.treeQueries.isInTree(targetActivity)) {
      result.exception = "SB.2.13-2";
      return result;
    }

    // Check if target is available
    if (!targetActivity.isAvailable) {
      result.exception = "SB.2.13-3";
      return result;
    }

    // Deliver the target activity directly
    result.deliveryRequest = DeliveryRequestType.DELIVER;
    result.targetActivity = targetActivity;
    return result;
  }

  /**
   * Get all activities available for choice navigation
   * @return {Activity[]} - Array of available activities
   */
  public getAvailableChoices(): Activity[] {
    const allActivities = this.activityTree.getAllActivities();
    const currentActivity = this.activityTree.currentActivity;
    const availableActivities: Activity[] = [];

    for (const activity of allActivities) {
      // Skip if hidden, unavailable, or invisible
      if (activity.isHiddenFromChoice || !activity.isAvailable || !activity.isVisible) {
        continue;
      }

      // Check if choice is allowed by parent
      if (activity.parent && !activity.parent.sequencingControls.choice) {
        continue;
      }

      // Validate the full choice path
      const validation = this.constraintValidator.validateChoice(currentActivity, activity);
      if (validation.valid) {
        availableActivities.push(activity);
      }
    }

    return availableActivities;
  }

  /**
   * Choice Flow Subprocess (SB.2.9.1)
   * Handles the flow logic specific to choice navigation requests
   * @param {Activity} targetActivity - The target activity for the choice
   * @return {Activity | null} - The activity to deliver, or null if flow fails
   */
  private choiceFlowSubprocess(
    targetActivity: Activity,
    predictOnly: boolean = false,
  ): Activity | null {
    // If target is a leaf, it's the delivery candidate
    if (targetActivity.children.length === 0) {
      return targetActivity;
    }

    // If target is a cluster, traverse to find a deliverable leaf
    return this.choiceFlowTreeTraversal(targetActivity, predictOnly);
  }

  /**
   * Choice Flow Tree Traversal (SB.2.9.2)
   * Traverses into a cluster to find a deliverable leaf
   * @param {Activity} fromActivity - The cluster to traverse from
   * @return {Activity | null} - A leaf activity for delivery, or null
   */
  private choiceFlowTreeTraversal(
    fromActivity: Activity,
    predictOnly: boolean = false,
  ): Activity | null {
    // Prediction reads the available child set without applying SR.1/SR.2.
    if (!predictOnly) this.traversalService.ensureSelectionAndRandomization(fromActivity);
    const children = fromActivity.getAvailableChildren();

    // Validate children against constraints
    const validChildren = this.constraintValidator.validateFlowConstraints(fromActivity, children);

    if (!validChildren.valid) {
      return null;
    }

    // Find the first deliverable child
    for (const child of validChildren.validChildren) {
      const traversalResult = this.enhancedChoiceTraversal(child, false, predictOnly);
      if (traversalResult.activity) {
        return traversalResult.activity;
      }
    }

    return null;
  }

  /**
   * Enhanced Choice Activity Traversal (SB.2.4)
   * Traverses with stopForwardTraversal and forwardOnly checks
   * @param {Activity} activity - The activity to traverse
   * @param {boolean} isBackwardTraversal - Whether this is backward traversal
   * @return {ChoiceTraversalResult} - Result with activity or exception
   */
  private enhancedChoiceTraversal(
    activity: Activity,
    isBackwardTraversal: boolean = false,
    predictOnly: boolean = false,
  ): ChoiceTraversalResult {
    // Cannot walk backward from root
    if (isBackwardTraversal && activity === this.activityTree.root) {
      return new ChoiceTraversalResult(null, "SB.2.4-3");
    }

    // Check availability
    if (!activity.isAvailable) {
      return new ChoiceTraversalResult(null, null);
    }

    // Check hidden from choice
    if (activity.isHiddenFromChoice) {
      return new ChoiceTraversalResult(null, null);
    }

    // Check stopForwardTraversal
    if (activity.sequencingControls && activity.sequencingControls.stopForwardTraversal) {
      return new ChoiceTraversalResult(null, "SB.2.4-1");
    }

    // Validate traversal constraints
    const traversalValidation = this.constraintValidator.validateTraversalConstraints(activity);
    if (!traversalValidation.canTraverse) {
      return new ChoiceTraversalResult(null, null);
    }

    // @spec SN Book: SB.2.9.1 / SB.2.2 - Skip bypasses an entire candidate
    // cluster, not just its leaves (ADL CM-04b/c Activity 11).
    if (
      activity.children.length > 0 &&
      (this.traversalService.checkSkippedRuleSet(activity) ||
        !this.traversalService.checkActivityProcess(activity))
    ) {
      return new ChoiceTraversalResult(null, null);
    }

    // If it's a leaf, check if it can be delivered
    if (activity.children.length === 0) {
      if (this.traversalService.checkActivityProcess(activity)) {
        return new ChoiceTraversalResult(activity, null);
      }
      return new ChoiceTraversalResult(null, null);
    }

    // Check constrainChoice for clusters
    if (
      activity.parent?.sequencingControls.constrainChoice &&
      !traversalValidation.canTraverseInto
    ) {
      return new ChoiceTraversalResult(null, "SB.2.4-2");
    }

    // Traverse into cluster
    if (traversalValidation.canTraverseInto) {
      const flowResult = this.choiceFlowTreeTraversal(activity, predictOnly);
      return new ChoiceTraversalResult(flowResult, null);
    }

    return new ChoiceTraversalResult(null, null);
  }
}
