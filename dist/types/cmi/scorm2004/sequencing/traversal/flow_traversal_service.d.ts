import { Activity } from "../activity.js";
import { ActivityTree } from "../activity_tree.js";
import { RuleEvaluationEngine } from "../rules/rule_evaluation_engine.js";
import { FlowSubprocessResult, FlowSubprocessMode } from "../rules/sequencing_request_types.js";
export interface FlowTreeTraversalResult {
    activity: Activity | null;
    endSequencingSession: boolean;
    exception?: string;
    direction?: FlowSubprocessMode;
    forwardOnlyCluster?: Activity;
}
export declare class FlowTraversalService {
    private activityTree;
    private ruleEngine;
    private readonly pendingDraws;
    private activityEvaluationCallback;
    constructor(activityTree: ActivityTree, ruleEngine: RuleEvaluationEngine);
    setActivityEvaluationCallback(callback: (activity: Activity, target: Activity) => Activity): void;
    getActivityForEvaluation(activity: Activity, target?: Activity): Activity;
    flowSubprocess(fromActivity: Activity, direction: FlowSubprocessMode): FlowSubprocessResult;
    flowTreeTraversalSubprocess(fromActivity: Activity, direction: FlowSubprocessMode, skipChildren?: boolean, forwardTraversalBoundary?: Activity | null): FlowTreeTraversalResult;
    private flowChildren;
    private traverseForward;
    private traverseBackward;
    private isDescendantOfOrSelf;
    flowActivityTraversalSubprocess(activity: Activity, _direction: boolean, considerChildren: boolean, mode: FlowSubprocessMode, forwardTraversalBoundary?: Activity | null): Activity | null;
    private evaluateFlowActivity;
    private continueFlowActivityTraversal;
    checkSkippedRuleSet(activity: Activity, predictOnly?: boolean): boolean;
    checkActivityProcess(activity: Activity, ignoreSkip?: boolean, predictOnly?: boolean): boolean;
    ensureSelectionAndRandomization(activity: Activity): void;
    finishDraws(target?: Activity | null): Map<Activity, Activity[]>;
    private isActivityLastOverall;
    private terminateDescendentAttempts;
    findFirstDeliverableActivity(cluster: Activity): Activity | null;
    findFirstDeliverableActivityResult(cluster: Activity, boundary?: Activity | null): FlowSubprocessResult;
    canDeliver(activity: Activity): boolean;
}
//# sourceMappingURL=flow_traversal_service.d.ts.map