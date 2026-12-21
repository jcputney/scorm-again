import { compareMeasure } from "./utils/compare_measure";
import { BaseCMI } from "../../common/base_cmi";
import { Activity } from "./activity";
import { Scorm2004ValidationError } from "../../../exceptions/scorm2004_exceptions";
import { scorm2004_errors } from "../../../constants/error_codes";
import { CompletionStatus, SuccessStatus } from "../../../constants/enums";
import {
  AttemptElapsedSecondsHook,
  isOutsideAvailableTimeRange,
  isTimeLimitExceeded,
} from "./time_conditions";
import {
  deferCompletion,
  deferSatisfaction,
  RuleConditionEvaluation,
  isProgressKnown,
  kleeneNot,
} from "./sequencing_rules";

/**
 * Enum for rollup action types
 */
export enum RollupActionType {
  SATISFIED = "satisfied",
  NOT_SATISFIED = "notSatisfied",
  COMPLETED = "completed",
  INCOMPLETE = "incomplete",
}

/**
 * Enum for rollup condition types
 */
export enum RollupConditionType {
  SATISFIED = "satisfied",
  OBJECTIVE_STATUS_KNOWN = "objectiveStatusKnown",
  OBJECTIVE_MEASURE_KNOWN = "objectiveMeasureKnown",
  OBJECTIVE_MEASURE_GREATER_THAN = "objectiveMeasureGreaterThan",
  OBJECTIVE_MEASURE_LESS_THAN = "objectiveMeasureLessThan",
  COMPLETED = "completed",
  PROGRESS_KNOWN = "progressKnown",
  ACTIVITY_PROGRESS_KNOWN = "activityProgressKnown",
  ATTEMPTED = "attempted",
  ATTEMPT_LIMIT_EXCEEDED = "attemptLimitExceeded",
  TIME_LIMIT_EXCEEDED = "timeLimitExceeded",
  OUTSIDE_AVAILABLE_TIME_RANGE = "outsideAvailableTimeRange",
  NOT_ATTEMPTED = "notAttempted",
  ALWAYS = "always",
}

/**
 * Enum for operators applied to individual rollup conditions
 */
export enum RollupConditionOperator {
  NO_OP = "noOp",
  NOT = "not",
}

/**
 * Enum for combining the conditions within one rollup rule
 */
export enum RollupConditionCombination {
  ALL = "all",
  ANY = "any",
}

/**
 * Enum for rollup consideration types
 */
export enum RollupConsiderationType {
  ALL = "all",
  ANY = "any",
  NONE = "none",
  AT_LEAST_COUNT = "atLeastCount",
  AT_LEAST_PERCENT = "atLeastPercent",
}

/**
 * Read a rollup rule's minimumPercent as a fraction.
 * IMS SS minimumPercent is 0.0-1.0; values above 1 are whole percents, kept for backward
 * compatibility.
 * @param {number} minimumPercent
 * @return {number}
 */
export function normalizeMinimumPercent(minimumPercent: number): number {
  return minimumPercent > 1 ? minimumPercent / 100 : minimumPercent;
}

/**
 * Class representing a rollup condition
 */
export class RollupCondition extends BaseCMI {
  private _condition: RollupConditionType = RollupConditionType.ALWAYS;
  private _parameters: Map<string, any> = new Map();
  private _operator: RollupConditionOperator = RollupConditionOperator.NO_OP;

  /**
   * Constructor for RollupCondition
   * @param {RollupConditionType} condition - The condition type
   * @param {Map<string, any>} parameters - Additional parameters for the condition
   * @param {RollupConditionOperator} operator - The operator applied to the condition result
   */
  constructor(
    condition: RollupConditionType = RollupConditionType.ALWAYS,
    parameters: Map<string, any> = new Map(),
    operator: RollupConditionOperator = RollupConditionOperator.NO_OP,
  ) {
    super("rollupCondition");
    this._condition = condition;
    this._parameters = parameters;
    this._operator = operator;
  }

  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
  }

  /**
   * Getter for condition
   * @return {RollupConditionType}
   */
  get condition(): RollupConditionType {
    return this._condition;
  }

  /**
   * Setter for condition
   * @param {RollupConditionType} condition
   */
  set condition(condition: RollupConditionType) {
    this._condition = condition;
  }

  /**
   * Getter for parameters
   * @return {Map<string, any>}
   */
  get parameters(): Map<string, any> {
    return this._parameters;
  }

  /**
   * Setter for parameters
   * @param {Map<string, any>} parameters
   */
  set parameters(parameters: Map<string, any>) {
    this._parameters = parameters;
  }

  /**
   * Getter for the condition operator
   * @return {RollupConditionOperator}
   */
  get operator(): RollupConditionOperator {
    return this._operator;
  }

  /**
   * Setter for the condition operator
   * @param {RollupConditionOperator} operator
   */
  set operator(operator: RollupConditionOperator) {
    this._operator = operator;
  }

  /**
   * Evaluate the condition for an activity
   * @param {Activity} activity - The activity to evaluate the condition for
   * @param {() => Date} [now] - The clock of the evaluating process (time-based conditions)
   * @param {AttemptElapsedSecondsHook | null} [getElapsedSeconds] - Elapsed-time hook (timeLimitExceeded)
   * @return {boolean} - True if the condition is met, false otherwise
   */
  evaluate(
    activity: Activity,
    now: () => Date = () => new Date(),
    getElapsedSeconds: AttemptElapsedSecondsHook | null = null,
  ): boolean {
    return this.evaluateThreeValued(activity, now, getElapsedSeconds) === true;
  }

  /**
   * Evaluate without collapsing unknown tracking information to false.
   * @spec SCORM 2004 4th Ed. SN RB.1.4.1
   */
  evaluateThreeValued(
    activity: Activity,
    now: () => Date = () => new Date(),
    getElapsedSeconds: AttemptElapsedSecondsHook | null = null,
  ): RuleConditionEvaluation {
    // Current-attempt controls make prior tracking data unknown to the parent without removing the
    // child from the rollup rule's population.
    // @spec SCORM 2004 SN 4th Ed. SM.1 useCurrentAttemptObjectiveInfo and
    // useCurrentAttemptProgressInfo
    const objectiveInfoAvailable = activity.objectiveInfoAvailableInCurrentParentAttempt !== false;
    const progressInfoAvailable = activity.progressInfoAvailableInCurrentParentAttempt !== false;

    let result: RuleConditionEvaluation;

    switch (this._condition) {
      case RollupConditionType.SATISFIED:
        // Per SCORM 2004 SN Book RB.1.4.1, the "satisfied" condition checks the
        // objective satisfaction status from the activity's tracked objective.
        // This is populated via global objective mapping (readSatisfiedStatus).
        // successStatus is a fallback only for activities without a primary objective, matching the
        // sequencing-rule condition; otherwise a stale successStatus could mask an unknown status.
        if (!objectiveInfoAvailable || deferSatisfaction(activity)) {
          result = "unknown";
        } else if (activity.objectiveSatisfiedStatusKnown) {
          result = activity.objectiveSatisfiedStatus === true;
        } else if (!activity.primaryObjective && activity.successStatus !== SuccessStatus.UNKNOWN) {
          result = activity.successStatus === SuccessStatus.PASSED;
        } else {
          result = "unknown";
        }
        break;
      case RollupConditionType.OBJECTIVE_STATUS_KNOWN:
        // Per SCORM 2004 SN Book RB.1.4.1, objectiveStatusKnown checks if
        // the objective's satisfaction status has been explicitly determined
        result =
          objectiveInfoAvailable &&
          !deferSatisfaction(activity) &&
          activity.objectiveSatisfiedStatusKnown;
        break;
      case RollupConditionType.OBJECTIVE_MEASURE_KNOWN:
        // Per SCORM 2004 SN Book RB.1.4.1, objectiveMeasureKnown checks if
        // the objective has a valid measure value
        result = objectiveInfoAvailable && activity.objectiveMeasureStatus;
        break;
      case RollupConditionType.OBJECTIVE_MEASURE_GREATER_THAN: {
        const greaterThanValue = this._parameters.get("threshold") || 0;
        result =
          objectiveInfoAvailable && activity.objectiveMeasureStatus
            ? compareMeasure(activity.objectiveNormalizedMeasure, greaterThanValue) > 0
            : "unknown";
        break;
      }
      case RollupConditionType.OBJECTIVE_MEASURE_LESS_THAN: {
        const lessThanValue = this._parameters.get("threshold") || 0;
        result =
          objectiveInfoAvailable && activity.objectiveMeasureStatus
            ? compareMeasure(activity.objectiveNormalizedMeasure, lessThanValue) < 0
            : "unknown";
        break;
      }
      case RollupConditionType.COMPLETED:
        result =
          progressInfoAvailable &&
          !deferCompletion(activity) &&
          isProgressKnown(activity.completionStatus)
            ? activity.isCompleted
            : "unknown";
        break;
      case RollupConditionType.PROGRESS_KNOWN:
      case RollupConditionType.ACTIVITY_PROGRESS_KNOWN:
        result =
          progressInfoAvailable &&
          !deferCompletion(activity) &&
          isProgressKnown(activity.completionStatus);
        break;
      case RollupConditionType.ATTEMPTED:
        result = progressInfoAvailable && activity.attemptCount > 0;
        break;
      case RollupConditionType.ATTEMPT_LIMIT_EXCEEDED:
        result = activity.hasAttemptLimitExceeded();
        break;
      case RollupConditionType.TIME_LIMIT_EXCEEDED:
        result = isTimeLimitExceeded(activity, now, getElapsedSeconds);
        break;
      case RollupConditionType.OUTSIDE_AVAILABLE_TIME_RANGE:
        result = isOutsideAvailableTimeRange(activity, now);
        break;
      case RollupConditionType.NOT_ATTEMPTED:
        result = !progressInfoAvailable || activity.attemptCount === 0;
        break;
      case RollupConditionType.ALWAYS:
        result = true;
        break;
      default:
        result = false;
    }

    return this._operator === RollupConditionOperator.NOT ? kleeneNot(result) : result;
  }

  /**
   * toJSON for RollupCondition
   * @return {object}
   */
  toJSON(): object {
    this.jsonString = true;
    const result = {
      condition: this._condition,
      operator: this._operator,
      parameters: Object.fromEntries(this._parameters),
    };
    this.jsonString = false;
    return result;
  }
}

/**
 * Class representing a rollup rule
 */
export class RollupRule extends BaseCMI {
  private _conditions: RollupCondition[] = [];
  private _action: RollupActionType = RollupActionType.SATISFIED;
  private _consideration: RollupConsiderationType = RollupConsiderationType.ALL;
  private _minimumCount: number = 0;
  private _minimumPercent: number = 0;
  public conditionCombination?: RollupConditionCombination = RollupConditionCombination.ANY;

  /**
   * Constructor for RollupRule
   * @param {RollupActionType} action - The action to take when the rule conditions are met
   * @param {RollupConsiderationType} consideration - How to consider child activities
   * @param {number} minimumCount - The minimum count for AT_LEAST_COUNT consideration
   * @param {number} minimumPercent - The minimum percent for AT_LEAST_PERCENT consideration
   * @param {RollupConditionCombination} conditionCombination - How this rule's conditions combine
   */
  constructor(
    action: RollupActionType = RollupActionType.SATISFIED,
    consideration: RollupConsiderationType = RollupConsiderationType.ALL,
    minimumCount: number = 0,
    minimumPercent: number = 0,
    conditionCombination: RollupConditionCombination = RollupConditionCombination.ANY,
  ) {
    super("rollupRule");
    this._action = action;
    this._consideration = consideration;
    this._minimumCount = minimumCount;
    this._minimumPercent = minimumPercent;
    this.conditionCombination = conditionCombination;
  }

  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this._conditions = [];
  }

  /**
   * Getter for conditions
   * @return {RollupCondition[]}
   */
  get conditions(): RollupCondition[] {
    return this._conditions;
  }

  /**
   * Add a condition to the rule
   * @param {RollupCondition} condition - The condition to add
   */
  addCondition(condition: RollupCondition): void {
    // noinspection SuspiciousTypeOfGuard
    if (!(condition instanceof RollupCondition)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".conditions",
        scorm2004_errors.TYPE_MISMATCH as number,
      );
    }
    this._conditions.push(condition);
  }

  /**
   * Remove a condition from the rule
   * @param {RollupCondition} condition - The condition to remove
   * @return {boolean} - True if the condition was removed, false otherwise
   */
  removeCondition(condition: RollupCondition): boolean {
    const index = this._conditions.indexOf(condition);
    if (index !== -1) {
      this._conditions.splice(index, 1);
      return true;
    }
    return false;
  }

  /**
   * Getter for action
   * @return {RollupActionType}
   */
  get action(): RollupActionType {
    return this._action;
  }

  /**
   * Setter for action
   * @param {RollupActionType} action
   */
  set action(action: RollupActionType) {
    this._action = action;
  }

  /**
   * Getter for consideration
   * @return {RollupConsiderationType}
   */
  get consideration(): RollupConsiderationType {
    return this._consideration;
  }

  /**
   * Setter for consideration
   * @param {RollupConsiderationType} consideration
   */
  set consideration(consideration: RollupConsiderationType) {
    this._consideration = consideration;
  }

  /**
   * Getter for minimumCount
   * @return {number}
   */
  get minimumCount(): number {
    return this._minimumCount;
  }

  /**
   * Setter for minimumCount
   * @param {number} minimumCount
   */
  set minimumCount(minimumCount: number) {
    if (minimumCount >= 0) {
      this._minimumCount = minimumCount;
    }
  }

  /**
   * Getter for minimumPercent
   * @return {number}
   */
  get minimumPercent(): number {
    return this._minimumPercent;
  }

  /**
   * Setter for minimumPercent
   * @param {number} minimumPercent
   */
  set minimumPercent(minimumPercent: number) {
    if (minimumPercent >= 0 && minimumPercent <= 100) {
      this._minimumPercent = minimumPercent;
    }
  }

  /**
   * Evaluate the rule for a set of child activities
   * @param {Activity[]} children - The child activities to evaluate the rule for
   * @param {() => Date} [now] - The clock of the evaluating process (time-based conditions)
   * @param {AttemptElapsedSecondsHook | null} [getElapsedSeconds] - Elapsed-time hook (timeLimitExceeded)
   * @return {boolean} - True if the rule conditions are met, false otherwise
   */
  evaluate(
    children: Activity[],
    now?: () => Date,
    getElapsedSeconds?: AttemptElapsedSecondsHook | null,
  ): boolean {
    if (children.length === 0) {
      return false;
    }

    // Filter children that meet all conditions
    const matchingChildren = children.filter((child) => {
      if (this._conditions.length === 0) {
        return true;
      }
      return this.conditionCombination === RollupConditionCombination.ALL
        ? this._conditions.every((condition) => condition.evaluate(child, now, getElapsedSeconds))
        : this._conditions.some((condition) => condition.evaluate(child, now, getElapsedSeconds));
    });

    // Apply consideration
    switch (this._consideration) {
      case RollupConsiderationType.ALL:
        return matchingChildren.length === children.length;
      case RollupConsiderationType.ANY:
        return matchingChildren.length > 0;
      case RollupConsiderationType.NONE:
        return matchingChildren.length === 0;
      case RollupConsiderationType.AT_LEAST_COUNT:
        return matchingChildren.length >= this._minimumCount;
      case RollupConsiderationType.AT_LEAST_PERCENT: {
        const fraction = matchingChildren.length / children.length;
        return fraction >= normalizeMinimumPercent(this._minimumPercent);
      }
      default:
        return false;
    }
  }

  /**
   * toJSON for RollupRule
   * @return {object}
   */
  toJSON(): object {
    this.jsonString = true;
    const result = {
      conditions: this._conditions,
      action: this._action,
      consideration: this._consideration,
      minimumCount: this._minimumCount,
      minimumPercent: this._minimumPercent,
      conditionCombination: this.conditionCombination,
    };
    this.jsonString = false;
    return result;
  }
}

/**
 * Class representing a collection of rollup rules
 */
export class RollupRules extends BaseCMI {
  private _rules: RollupRule[] = [];

  /**
   * Constructor for RollupRules
   */
  constructor() {
    super("rollupRules");
  }

  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this._rules = [];
  }

  /**
   * Getter for rules
   * @return {RollupRule[]}
   */
  get rules(): RollupRule[] {
    return this._rules;
  }

  /**
   * Add a rule
   * @param {RollupRule} rule - The rule to add
   */
  addRule(rule: RollupRule): void {
    // noinspection SuspiciousTypeOfGuard
    if (!(rule instanceof RollupRule)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".rules",
        scorm2004_errors.TYPE_MISMATCH as number,
      );
    }
    this._rules.push(rule);
  }

  /**
   * Remove a rule
   * @param {RollupRule} rule - The rule to remove
   * @return {boolean} - True if the rule was removed, false otherwise
   */
  removeRule(rule: RollupRule): boolean {
    const index = this._rules.indexOf(rule);
    if (index !== -1) {
      this._rules.splice(index, 1);
      return true;
    }
    return false;
  }

  /**
   * Process rollup for an activity
   * @param {Activity} activity - The activity to process rollup for
   */
  processRollup(activity: Activity): void {
    if (!activity || activity.children.length === 0) {
      return;
    }

    const children = activity.getAvailableChildren();
    let completionRollup = false;
    let successRollup = false;

    // First, check if we should use measure rollup (RB.1.2.a)
    if (activity.sequencingControls.rollupObjectiveSatisfied) {
      const measureRollupResult = this._objectiveRollupUsingMeasure(activity, children);
      if (measureRollupResult !== null) {
        successRollup = true;
        // Skip rule-based rollup if measure rollup was successful
      }
    }

    // Process each rule (RB.1.2.b)
    if (!successRollup) {
      for (const rule of this._rules) {
        if (rule.evaluate(children)) {
          switch (rule.action) {
            case RollupActionType.SATISFIED:
              activity.successStatus = SuccessStatus.PASSED;
              successRollup = true;
              break;
            case RollupActionType.NOT_SATISFIED:
              activity.successStatus = SuccessStatus.FAILED;
              successRollup = true;
              break;
            case RollupActionType.COMPLETED:
              activity.completionStatus = CompletionStatus.COMPLETED;
              activity.isCompleted = true;
              completionRollup = true;
              break;
            case RollupActionType.INCOMPLETE:
              activity.completionStatus = CompletionStatus.INCOMPLETE;
              activity.isCompleted = false;
              completionRollup = true;
              break;
          }
        }
      }
    }

    // If no rules applied for completion, use default rollup
    if (!completionRollup) {
      this._defaultCompletionRollup(activity, children);
    }

    // If no rules applied for success, use default rollup (RB.1.2.c)
    if (!successRollup) {
      this._defaultSuccessRollup(activity, children);
    }
  }

  /**
   * Default completion rollup
   * @param {Activity} activity - The activity to process rollup for
   * @param {Activity[]} children - The child activities
   * @private
   */
  private _defaultCompletionRollup(activity: Activity, children: Activity[]): void {
    // If all children are completed, mark the parent as completed
    const allCompleted = children.every((child) => !deferCompletion(child) && child.isCompleted);
    if (allCompleted) {
      activity.completionStatus = CompletionStatus.COMPLETED;
      activity.isCompleted = true;
    } else {
      // If any child is incomplete, mark the parent as incomplete
      const anyIncomplete = children.some(
        (child) =>
          !deferCompletion(child) && child.completionStatus === CompletionStatus.INCOMPLETE,
      );
      if (anyIncomplete) {
        activity.completionStatus = CompletionStatus.INCOMPLETE;
        activity.isCompleted = false;
      }
    }
  }

  /**
   * Objective Rollup Using Measure Process (RB.1.2.a)
   * @param {Activity} activity - The activity to process rollup for
   * @param {Activity[]} children - The child activities
   * @return {boolean | null} - True if satisfied, false if not satisfied, null if measure rollup not applicable
   * @private
   */
  private _objectiveRollupUsingMeasure(activity: Activity, children: Activity[]): boolean | null {
    if (!activity.primaryObjective?.satisfiedByMeasure || activity.scaledPassingScore === null) {
      return null;
    }

    // Check if objective measure weight is properly configured
    const objectiveMeasureWeight = activity.sequencingControls.objectiveMeasureWeight;
    if (objectiveMeasureWeight <= 0) {
      return null; // Measure rollup not applicable
    }

    // Calculate weighted average of child objective measures
    let totalWeight = 0;
    let weightedSum = 0;
    let hasValidMeasures = false;

    for (const child of children) {
      // Only include children that should contribute to rollup
      if (!child.sequencingControls.rollupObjectiveSatisfied) {
        continue;
      }

      // Check if child has a valid objective measure
      if (child.objectiveMeasureStatus && child.objectiveMeasureStatus === true) {
        const childWeight = child.sequencingControls.objectiveMeasureWeight;
        if (childWeight > 0) {
          weightedSum += child.objectiveNormalizedMeasure * childWeight;
          totalWeight += childWeight;
          hasValidMeasures = true;
        }
      }
    }

    // If no valid measures found, measure rollup is not applicable
    if (!hasValidMeasures || totalWeight === 0) {
      return null;
    }

    // Calculate the normalized measure for the parent activity
    const normalizedMeasure = weightedSum / totalWeight;
    activity.objectiveNormalizedMeasure = normalizedMeasure;
    activity.objectiveMeasureStatus = true;

    // Determine satisfaction based on scaled passing score
    if (compareMeasure(normalizedMeasure, activity.scaledPassingScore) >= 0) {
      activity.successStatus = SuccessStatus.PASSED;
      activity.objectiveSatisfiedStatus = true;
      return true;
    } else {
      activity.successStatus = SuccessStatus.FAILED;
      activity.objectiveSatisfiedStatus = false;
      return false;
    }
  }

  /**
   * Default success rollup
   * @param {Activity} activity - The activity to process rollup for
   * @param {Activity[]} children - The child activities
   * @private
   */
  private _defaultSuccessRollup(activity: Activity, children: Activity[]): void {
    // If all children are satisfied, mark the parent as satisfied
    const allSatisfied = children.every(
      (child) => !deferSatisfaction(child) && child.successStatus === SuccessStatus.PASSED,
    );
    if (allSatisfied) {
      activity.successStatus = SuccessStatus.PASSED;
    } else {
      // If any child is not satisfied, mark the parent as not satisfied
      const anyNotSatisfied = children.some(
        (child) => !deferSatisfaction(child) && child.successStatus === SuccessStatus.FAILED,
      );
      if (anyNotSatisfied) {
        activity.successStatus = SuccessStatus.FAILED;
      }
    }
  }

  /**
   * toJSON for RollupRules
   * @return {object}
   */
  toJSON(): object {
    this.jsonString = true;
    const result = {
      rules: this._rules,
    };
    this.jsonString = false;
    return result;
  }
}
