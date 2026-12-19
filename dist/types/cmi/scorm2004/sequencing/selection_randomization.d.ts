import { Activity } from "./activity.js";
export declare class SelectionRandomization {
    static selectChildrenProcess(activity: Activity, required?: Activity): Activity[];
    static randomizeChildrenProcess(activity: Activity): Activity[];
    static applySelectionAndRandomization(activity: Activity, isNewAttempt?: boolean, required?: Activity): Activity[];
    static isSelectionNeeded(activity: Activity): boolean;
    static isRandomizationNeeded(activity: Activity): boolean;
}
//# sourceMappingURL=selection_randomization.d.ts.map