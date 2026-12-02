import { Activity } from "./activity";
import { ActivityTree } from "./activity_tree";
import { SequencingProcess, SequencingRequestType } from "./sequencing_process";
import { RuleActionType } from "./sequencing_rules";

/**
 * Interface for navigation prediction cache entry
 */
interface NavigationPredictionCache {
  continueEnabled: boolean;
  previousEnabled: boolean;
  availableChoices: Set<string>;
  choiceEnabledMap: Map<string, boolean>;
  treeStateHash: string;
}

/**
 * Interface for navigation predictions result
 */
export interface NavigationPredictions {
  continueEnabled: boolean;
  previousEnabled: boolean;
  availableChoices: string[];
}

/**
 * NavigationLookAhead class
 * Provides look-ahead navigation prediction for SCORM 2004 sequencing.
 * This allows UI to show correct button states before user clicks.
 *
 * Performance target: <10ms for full tree prediction on 50+ activity course
 */
export class NavigationLookAhead {
  private activityTree: ActivityTree;
  private sequencingProcess: SequencingProcess;
  private cache: NavigationPredictionCache | null = null;
  private isDirty: boolean = true;
  private checkDeliveryLimits: (activity: Activity) => boolean = () => true;

  constructor(activityTree: ActivityTree, sequencingProcess: SequencingProcess) {
    this.activityTree = activityTree;
    this.sequencingProcess = sequencingProcess;
  }

  public setCheckDeliveryLimitsCallback(check: (activity: Activity) => boolean): void {
    this.checkDeliveryLimits = check;
    this.invalidateCache();
  }

  /**
   * Predict if Continue navigation would succeed from current activity
   * @return {boolean} - True if Continue would succeed, false otherwise
   */
  public predictContinueEnabled(): boolean {
    this.ensureCacheValid();
    return this.cache?.continueEnabled ?? false;
  }

  /**
   * Predict if Previous navigation would succeed from current activity
   * @return {boolean} - True if Previous would succeed, false otherwise
   */
  public predictPreviousEnabled(): boolean {
    this.ensureCacheValid();
    return this.cache?.previousEnabled ?? false;
  }

  /**
   * Predict if choice to specific activity would succeed
   * @param {string} activityId - Target activity ID
   * @return {boolean} - True if choice would succeed, false otherwise
   */
  public predictChoiceEnabled(activityId: string): boolean {
    this.ensureCacheValid();
    return this.cache?.choiceEnabledMap.get(activityId) ?? false;
  }

  /** Predict jump validity on demand because limit conditions can change over time. */
  public predictJumpEnabled(activityId: string): boolean {
    return this.sequencingProcess.validateNavigationRequest(
      SequencingRequestType.JUMP,
      activityId,
      this.activityTree.currentActivity,
    ).valid;
  }

  /**
   * Get list of all activity IDs that can be chosen
   * @return {string[]} - Array of activity IDs that can be chosen
   */
  public getAvailableChoices(): string[] {
    this.ensureCacheValid();
    return Array.from(this.cache?.availableChoices ?? []);
  }

  /**
   * Get all navigation predictions at once
   * @return {NavigationPredictions} - Navigation predictions object
   */
  public getAllPredictions(): NavigationPredictions {
    this.ensureCacheValid();
    return {
      continueEnabled: this.cache?.continueEnabled ?? false,
      previousEnabled: this.cache?.previousEnabled ?? false,
      availableChoices: Array.from(this.cache?.availableChoices ?? []),
    };
  }

  /**
   * Invalidate the cache to force recalculation on next access
   * Should be called after:
   * - Activity change
   * - Rollup process
   * - Objective changes
   * - Attempt changes
   */
  public invalidateCache(): void {
    this.isDirty = true;
  }

  /**
   * Force immediate cache update (useful for testing)
   */
  public updateCache(): void {
    this.isDirty = true;
    this.ensureCacheValid();
  }

  /**
   * Ensure cache is valid, recalculating if needed
   * @private
   */
  private ensureCacheValid(): void {
    const currentTreeHash = this.calculateTreeStateHash();

    if (this.isDirty || !this.cache || this.cache.treeStateHash !== currentTreeHash) {
      this.recalculateCache(currentTreeHash);
      this.isDirty = false;
    }
  }

  /**
   * Recalculate all navigation predictions
   * @param {string} treeStateHash - Current tree state hash
   * @private
   */
  private recalculateCache(treeStateHash: string): void {
    const currentActivity = this.activityTree.currentActivity;

    // Initialize cache
    this.cache = {
      continueEnabled: false,
      previousEnabled: false,
      availableChoices: new Set<string>(),
      choiceEnabledMap: new Map<string, boolean>(),
      treeStateHash,
    };

    // Edge case: no current activity
    if (!currentActivity) {
      // Can only choose activities from root level
      this.calculateAvailableChoicesFromRoot();
      return;
    }

    // Predict Continue
    this.cache.continueEnabled = this.predictContinueInternal(currentActivity);

    // Predict Previous
    this.cache.previousEnabled = this.predictPreviousInternal(currentActivity);

    // Calculate available choices for all activities
    this.calculateAvailableChoices();
  }

  /**
   * Predict if Continue would succeed from the given activity
   * @param {Activity} currentActivity - Current activity
   * @return {boolean} - True if Continue would succeed
   * @private
   */
  private predictContinueInternal(currentActivity: Activity): boolean {
    // NB.2.1 only requires the current activity to be in a flow-enabled
    // cluster. Do not inspect the next activity here: ending the current
    // attempt transfers its RTE data, writes global objectives, and can change
    // the next activity's precondition result before flow traversal begins.
    //
    // The ADL Sample RTE follows the same rule and always exposes Continue for
    // an activity in a flow cluster. Trying to predict the post-termination
    // target from the pre-termination tree can otherwise deadlock content that
    // relies on its final cmi.completion_status/cmi.success_status write to
    // unlock the next SCO.
    if (!currentActivity.parent) {
      return false;
    }

    return currentActivity.parent.sequencingControls.flow;
  }

  /**
   * Predict if Previous would succeed from the given activity
   * @param {Activity} currentActivity - Current activity
   * @return {boolean} - True if Previous would succeed
   * @private
   */
  private predictPreviousInternal(currentActivity: Activity): boolean {
    // Check basic flow control requirements
    if (!currentActivity.parent) {
      return false;
    }

    // Flow must be enabled on the parent to use Previous
    if (!currentActivity.parent.sequencingControls.flow) {
      return false;
    }

    // forwardOnly blocks Previous navigation
    if (currentActivity.parent.sequencingControls.forwardOnly) {
      return false;
    }

    // Check if there's a potential previous activity
    return this.hasAvailablePreviousActivity(currentActivity);
  }

  /**
   * Check if there's an available previous activity in flow
   * @param {Activity} currentActivity - Current activity
   * @return {boolean} - True if previous activity exists
   * @private
   */
  private hasAvailablePreviousActivity(currentActivity: Activity): boolean {
    const parent = currentActivity.parent;
    if (!parent) {
      return false;
    }

    const siblings = parent.children;
    const currentIndex = siblings.indexOf(currentActivity);

    if (currentIndex === -1) {
      return false;
    }

    // Check if there's any sibling before current
    if (currentIndex > 0) {
      // Check if there's a deliverable activity before this one
      // Uses simpler check for backward navigation (reviewing previously visited content)
      for (let i = currentIndex - 1; i >= 0; i--) {
        const sibling = siblings[i];
        if (sibling) {
          const deliverable = this.isActivityPotentiallyDeliverableBackward(sibling, false, true);
          // @spec SN Book: SB.2.2 - a blocked candidate stops flow; only Skip
          // permits searching earlier candidates (ADL CM-04b).
          if (deliverable === null) return false;
          if (deliverable) return true;
        }
      }
    }

    // Check if we can go to parent's previous sibling
    if (parent.parent && parent.sequencingControls.flow && !parent.sequencingControls.forwardOnly) {
      return this.hasAvailablePreviousActivity(parent);
    }

    return false;
  }

  /**
   * Calculate available choices from root (when no current activity)
   * @private
   */
  private calculateAvailableChoicesFromRoot(): void {
    if (!this.cache || !this.activityTree.root) {
      return;
    }

    // When no current activity, no choices are available yet
    // User must start the course first
    // Do not populate any choices
  }

  /**
   * Calculate all available choices in the tree
   * @private
   */
  private calculateAvailableChoices(): void {
    if (!this.cache || !this.activityTree.root) {
      return;
    }

    const root = this.activityTree.root;
    this.recursivelyCheckChoiceAvailability(root);
  }

  /**
   * Recursively check choice availability for activity and its descendants
   * @param {Activity} activity - Activity to check
   * @private
   */
  private recursivelyCheckChoiceAvailability(activity: Activity): void {
    if (!this.cache) {
      return;
    }

    const currentActivity = this.activityTree.currentActivity;

    // Check if this activity can be chosen
    const validation = this.sequencingProcess.validateNavigationRequest(
      SequencingRequestType.CHOICE,
      activity.id,
      currentActivity,
    );

    const isChoiceEnabled = validation.valid;

    this.cache.choiceEnabledMap.set(activity.id, isChoiceEnabled);

    if (isChoiceEnabled) {
      this.cache.availableChoices.add(activity.id);
    }

    // Recursively check children
    if (activity.children) {
      for (const child of activity.children) {
        this.recursivelyCheckChoiceAvailability(child);
      }
    }
  }

  /**
   * Check if activity is potentially deliverable for backward navigation (Previous)
   * @param {Activity} activity - Activity to check
   * @return {boolean | null} - True if deliverable, false to continue past Skip, null if blocked
   * @spec SN Book: UP.2 (Sequencing Rules Check Process) - evaluates preconditions to exclude skipped and disabled backward flow candidates.
   * @spec SN Book: SB.2.2 (Flow Activity Traversal Subprocess) - stopForwardTraversal does not block backward traversal.
   * @private
   */
  private isActivityPotentiallyDeliverableBackward(
    activity: Activity,
    forward: boolean,
    fromPreviousSibling: boolean = false,
  ): boolean | null {
    // @spec SN Book: SB.2.2-1 - Flow=false on the candidate's parent
    // blocks traversal, including when the candidate is inside another cluster.
    if (activity.parent && !activity.parent.sequencingControls.flow) {
      return null;
    }
    // Visibility and hidden-from-choice only affect choice presentation. Flow
    // navigation can still deliver the activity.
    if (!activity.isAvailable) {
      return false;
    }

    // SB.2.1 descends forward from a forwardOnly cluster. Only entry from
    // a previous sibling goes straight to the child without evaluating the cluster.
    const children = activity.getAvailableChildren();
    const reversesDirection =
      !forward && activity.sequencingControls.forwardOnly && children.length > 0;
    const entersAtChild = fromPreviousSibling && reversesDirection;

    // Previous targets have settled state, so their preconditions can be checked.
    // Continue is predicted before End Attempt, which can change its next target's state.
    const matches = (action: RuleActionType) =>
      activity.sequencingRules.preConditionRules.some(
        (rule) =>
          rule.action === action &&
          rule.evaluate(
            activity,
            this.sequencingProcess.now,
            this.sequencingProcess.getAttemptElapsedSecondsHook,
          ),
      );
    // UP.2 is applied separately to each action's rule set (SB.2.2).
    if (!entersAtChild) {
      if (matches(RuleActionType.SKIP)) return false;
      if (forward && activity.sequencingControls.stopForwardTraversal) return null;
      if (matches(RuleActionType.DISABLED)) return null;
    }

    if (activity.children.length === 0) {
      return true;
    }

    const childForward = forward || reversesDirection;
    // Flow traverses the children left after selection and randomization (SR.1/SR.2).
    for (
      let i = childForward ? 0 : children.length - 1;
      childForward ? i < children.length : i >= 0;
      i += childForward ? 1 : -1
    ) {
      const child = children[i];
      if (!child) continue;
      const fromPreviousSibling = !childForward && i < children.length - 1;
      const deliverable = this.isActivityPotentiallyDeliverableBackward(
        child,
        childForward,
        fromPreviousSibling,
      );
      if (deliverable === null) return null;
      if (deliverable) {
        // DB.1.1 checks the ancestor even if backward flow entered at its child.
        if (
          entersAtChild &&
          (matches(RuleActionType.DISABLED) || !this.checkDeliveryLimits(activity))
        ) {
          return null;
        }
        return true;
      }
    }

    return false;
  }

  /**
   * Calculate a hash of the tree state for cache invalidation
   * @return {string} - Hash representing current tree state
   * @private
   */
  private calculateTreeStateHash(): string {
    const currentActivity = this.activityTree.currentActivity;
    const suspendedActivity = this.activityTree.suspendedActivity;

    // Create a simple hash from key state elements
    const parts: string[] = [
      currentActivity?.id ?? "none",
      suspendedActivity?.id ?? "none",
      this.getActivityTreeStateSignature(),
    ];

    return parts.join("|");
  }

  /**
   * Get a signature of the activity tree state
   * @return {string} - Signature of tree state
   * @private
   */
  private getActivityTreeStateSignature(): string {
    if (!this.activityTree.root) {
      return "empty";
    }

    // Create a signature based on important activity states
    const signatures: string[] = [];
    this.collectActivitySignatures(this.activityTree.root, signatures);

    return signatures.join(":");
  }

  /**
   * Recursively collect activity signatures
   * @param {Activity} activity - Activity to process
   * @param {string[]} signatures - Array to collect signatures
   * @private
   */
  private collectActivitySignatures(activity: Activity, signatures: string[]): void {
    // Include key state elements that affect navigation
    const sig = [
      activity.id,
      activity.isActive ? "A" : "-",
      activity.isSuspended ? "S" : "-",
      activity.completionStatus,
      activity.successStatus,
      activity.attemptCount.toString(),
    ].join("");

    signatures.push(sig);

    // Process children
    if (activity.children) {
      for (const child of activity.children) {
        this.collectActivitySignatures(child, signatures);
      }
    }
  }
}
