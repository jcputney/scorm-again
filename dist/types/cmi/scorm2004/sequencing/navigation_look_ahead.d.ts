import { Activity } from "./activity.js";
import { ActivityTree } from "./activity_tree.js";
import type { SequencingProcess } from "./sequencing_process.js";
export interface NavigationPredictions {
    continueEnabled: boolean;
    previousEnabled: boolean;
    availableChoices: string[];
}
export declare class NavigationLookAhead {
    private activityTree;
    private sequencingProcess;
    private cache;
    private isDirty;
    private checkDeliveryLimits;
    constructor(activityTree: ActivityTree, sequencingProcess: SequencingProcess);
    setCheckDeliveryLimitsCallback(check: (activity: Activity) => boolean): void;
    predictContinueEnabled(): boolean;
    predictPreviousEnabled(): boolean;
    predictChoiceEnabled(activityId: string, deferActiveStops?: boolean): boolean;
    predictJumpEnabled(activityId: string): boolean;
    getAvailableChoices(): string[];
    getAllPredictions(): NavigationPredictions;
    invalidateCache(): void;
    updateCache(): void;
    private ensureCacheValid;
    private recalculateCache;
    private predictContinueInternal;
    private predictPreviousInternal;
    private hasAvailablePreviousActivity;
    private calculateAvailableChoicesFromRoot;
    private calculateAvailableChoices;
    private recursivelyCheckChoiceAvailability;
    private isActivityPotentiallyDeliverableBackward;
    private calculateTreeStateHash;
    private getActivityTreeStateSignature;
    private collectActivitySignatures;
}
//# sourceMappingURL=navigation_look_ahead.d.ts.map