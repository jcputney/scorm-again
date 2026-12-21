import { Activity } from "../activity.js";
export declare function isAvailableForRollup(child: Activity): boolean;
export type RollupType = "objective" | "progress";
export type RollupAction = "satisfied" | "notSatisfied" | "completed" | "incomplete";
export declare class RollupChildFilter {
    checkChildForRollupSubprocess(child: Activity, rollupType: RollupType, rollupAction?: RollupAction): boolean;
    filterChildrenForRequirement(children: Activity[], rollupType: "objective" | "progress", mode: RollupAction): Activity[];
    shouldIncludeChildForRollup(child: Activity, rollupType: "objective" | "progress", mode: RollupAction): boolean;
    isChildSatisfiedForRollup(child: Activity): boolean;
    isChildObjectiveStatusKnownForRollup(child: Activity): boolean;
    isChildCompletedForRollup(child: Activity): boolean;
    isChildCompletionStatusKnownForRollup(child: Activity): boolean;
    getTrackableChildren(activity: Activity): Activity[];
}
//# sourceMappingURL=rollup_child_filter.d.ts.map