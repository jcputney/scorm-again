import { Activity } from "../activity.js";
import { ActivityTree } from "../activity_tree.js";
import { GlobalObjective } from "./global_objective_synchronizer.js";
type ObjectiveProjection = (activity: Activity, target: Activity) => Activity;
export declare function createObjectiveProjection(activityTree: ActivityTree, globalObjectives: Map<string, GlobalObjective>): ObjectiveProjection;
export declare function isObjectiveProjection(callback: ObjectiveProjection): boolean;
export declare class ObjectiveEvaluationContext {
    private activityTree;
    private globalObjectives;
    private synchronizer;
    private treeQueries;
    constructor(activityTree: ActivityTree, globalObjectives: Map<string, GlobalObjective>);
    project(activity: Activity, target?: Activity): Activity;
}
export {};
//# sourceMappingURL=objective_evaluation_context.d.ts.map