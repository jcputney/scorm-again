import { Activity } from "../activity.js";
import { ActivityTree } from "../activity_tree.js";
import type { SequencingProcess } from "../sequencing_process.js";
import { SequencingRequestType } from "../rules/sequencing_request_types.js";
import { ADLNav } from "../../adl.js";
import { NavigationLookAhead, NavigationPredictions } from "../navigation_look_ahead.js";
import { AuxiliaryResource, HideLmsUiItem } from "../../../../types/sequencing_types.js";
export declare enum NavigationRequestType {
    START = "start",
    RESUME_ALL = "resumeAll",
    CONTINUE = "continue",
    PREVIOUS = "previous",
    CHOICE = "choice",
    JUMP = "jump",
    EXIT = "exit",
    EXIT_ALL = "exitAll",
    ABANDON = "abandon",
    ABANDON_ALL = "abandonAll",
    SUSPEND_ALL = "suspendAll",
    NOT_VALID = "_none_"
}
export declare class NavigationRequestResult {
    valid: boolean;
    terminationRequest: SequencingRequestType | null;
    sequencingRequest: SequencingRequestType | null;
    targetActivityId: string | null;
    exception: string | null;
    constructor(valid?: boolean, terminationRequest?: SequencingRequestType | null, sequencingRequest?: SequencingRequestType | null, targetActivityId?: string | null, exception?: string | null);
}
export declare class NavigationValidityService {
    private readonly previewChoices?;
    private readonly acceptsRequests?;
    private activityTree;
    private sequencingProcess;
    private adlNav;
    private eventCallback;
    private navigationLookAhead;
    private getEffectiveHideLmsUiCallback;
    private getEffectiveAuxiliaryResourcesCallback;
    constructor(activityTree: ActivityTree, sequencingProcess: SequencingProcess, adlNav?: ADLNav | null, eventCallback?: ((eventType: string, data?: any) => void) | null, previewChoices?: ((activities: Activity[]) => Map<string, boolean> | undefined) | undefined, acceptsRequests?: (() => boolean) | undefined);
    setAdlNav(adlNav: ADLNav | null): void;
    setGetEffectiveHideLmsUiCallback(callback: (activity: Activity | null) => HideLmsUiItem[]): void;
    setGetEffectiveAuxiliaryResourcesCallback(callback: (activity: Activity | null) => AuxiliaryResource[]): void;
    getNavigationLookAhead(): NavigationLookAhead;
    validateRequest(request: NavigationRequestType, targetActivityId?: string | null): NavigationRequestResult;
    private validateStartRequest;
    private validateResumeRequest;
    private validateContinueRequest;
    private validatePreviousRequest;
    private validateChoiceRequest;
    private validateJumpRequest;
    private validateExitRequest;
    private validateExitAllRequest;
    private validateAbandonRequest;
    private validateAbandonAllRequest;
    private validateSuspendAllRequest;
    validateChoicePath(currentActivity: Activity | null, targetActivity: Activity): {
        valid: boolean;
        exception: string | null;
    };
    validateForwardOnlyConstraints(currentActivity: Activity): {
        valid: boolean;
        exception: string | null;
    };
    private validateConstrainChoice;
    private validateChoiceSet;
    isActivityDisabled(activity: Activity): boolean;
    findChildContaining(parent: Activity, target: Activity): Activity | null;
    activityContains(container: Activity, target: Activity): boolean;
    findCommonAncestor(activity1: Activity, activity2: Activity): Activity | null;
    private validateAncestors;
    private evaluatePreConditionRulesForChoice;
    updateNavigationValidity(): void;
    getAllPredictions(): NavigationPredictions;
    predictContinueEnabled(): boolean;
    predictPreviousEnabled(): boolean;
    predictJumpEnabled(activityId: string): boolean;
    predictChoiceEnabled(activityId: string): boolean;
    getAvailableChoices(): string[];
    invalidateCache(): void;
    private fireEvent;
}
//# sourceMappingURL=navigation_validity_service.d.ts.map