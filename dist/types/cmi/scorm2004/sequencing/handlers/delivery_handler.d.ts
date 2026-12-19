import { Activity } from "../activity.js";
import { ActivityTree } from "../activity_tree.js";
import { RollupProcess } from "../rollup_process.js";
import { ADLNav } from "../../adl.js";
import { AuxiliaryResource, HideLmsUiItem } from "../../../../types/sequencing_types.js";
export declare class DeliveryRequest {
    valid: boolean;
    targetActivity: Activity | null;
    exception: string | null;
    constructor(valid?: boolean, targetActivity?: Activity | null, exception?: string | null);
}
export interface ContentActivityData {
    hideLmsUi: HideLmsUiItem[];
    auxiliaryResources: AuxiliaryResource[];
    location: string;
    credit: string;
    launchData: string;
    maxTimeAllowed: string;
    completionThreshold: string;
    timeLimitAction: string;
}
export interface DeliveryHandlerOptions {
    now?: () => Date;
    defaultHideLmsUi?: HideLmsUiItem[];
    defaultAuxiliaryResources?: AuxiliaryResource[];
}
export declare class DeliveryHandler {
    private static readonly HIDE_LMS_UI_ORDER;
    private activityTree;
    private rollupProcess;
    private globalObjectiveMap;
    private adlNav;
    private eventCallback;
    private now;
    private defaultHideLmsUi;
    private defaultAuxiliaryResources;
    private _deliveryInProgress;
    private contentDelivered;
    private endAttemptCallback;
    private checkActivityCallback;
    private invalidateCacheCallback;
    private updateNavigationValidityCallback;
    private clearSuspendedActivityCallback;
    constructor(activityTree: ActivityTree, rollupProcess: RollupProcess, globalObjectiveMap: Map<string, any>, adlNav?: ADLNav | null, eventCallback?: ((eventType: string, data?: any) => void) | null, options?: DeliveryHandlerOptions);
    setAdlNav(adlNav: ADLNav | null): void;
    setEndAttemptCallback(callback: (activity: Activity) => void): void;
    private terminateDescendentAttemptsProcess;
    setCheckActivityCallback(callback: (activity: Activity, target: Activity) => boolean): void;
    setInvalidateCacheCallback(callback: () => void): void;
    setUpdateNavigationValidityCallback(callback: () => void): void;
    setClearSuspendedActivityCallback(callback: () => void): void;
    isDeliveryInProgress(): boolean;
    hasContentBeenDelivered(): boolean;
    resetContentDelivered(): void;
    setContentDelivered(value: boolean): void;
    processDeliveryRequest(activity: Activity): DeliveryRequest;
    contentDeliveryEnvironmentProcess(activity: Activity, draws?: ReadonlyMap<Activity, Activity[]>, targetId?: string | null): void;
    private hasKnownReadMappedObjective;
    private initializeForDelivery;
    private setupAttemptTracking;
    private fireDeliveryEvent;
    getEffectiveHideLmsUi(activity: Activity | null): HideLmsUiItem[];
    getEffectiveAuxiliaryResources(activity: Activity | null): AuxiliaryResource[];
    getContentActivityData(activity: Activity): ContentActivityData;
    getActivityPath(activity: Activity, includeActivity?: boolean): Activity[];
    private fireEvent;
}
//# sourceMappingURL=delivery_handler.d.ts.map