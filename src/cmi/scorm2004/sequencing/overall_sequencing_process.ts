import { createObjectiveProjection } from "./objectives/objective_evaluation_context";
import { Activity } from "./activity";
import { RuleActionType } from "./sequencing_rules";
import { ActivityTree } from "./activity_tree";
import {
  DeliveryRequestType,
  SequencingProcess,
  SequencingRequestType,
} from "./sequencing_process";
import { RollupProcess } from "./rollup_process";
import { ADLNav } from "../adl";
import { CompletionStatus, SuccessStatus } from "../../../constants/enums";
import { AuxiliaryResource, HideLmsUiItem } from "../../../types/sequencing_types";
import { NavigationLookAhead, NavigationPredictions } from "./navigation_look_ahead";

// Import extracted components
import {
  TerminationHandler,
  type TerminationResult,
  type CMIDataForTransfer,
} from "./handlers/termination_handler";
import {
  DeliveryHandler,
  DeliveryRequest,
  type ContentActivityData,
} from "./handlers/delivery_handler";
import {
  NavigationValidityService,
  NavigationRequestType,
  NavigationRequestResult,
} from "./services/navigation_validity_service";
import { GlobalObjectiveService } from "./services/global_objective_service";
import {
  SequencingStateManager,
  type SequencingState,
  type SuspensionState,
} from "./state/sequencing_state_manager";
import { DeliveryValidator } from "./validation/delivery_validator";

// Re-export types for backward compatibility
// Using 'export type' for type-only exports since esbuild strips interfaces
export { NavigationRequestType, DeliveryRequest };
export type {
  NavigationRequestResult,
  CMIDataForTransfer,
  ContentActivityData,
  SequencingState,
  SuspensionState,
};
export type { TerminationResult as TerminationRequestResult };

/**
 * Options for configuring the OverallSequencingProcess
 */
export interface OverallSequencingProcessOptions {
  now?: () => Date;
  acceptsRequests?: () => boolean;
  previewChoices?: (activities: Activity[]) => Map<string, boolean> | undefined;
  enhancedDeliveryValidation?: boolean;
  defaultHideLmsUi?: HideLmsUiItem[];
  defaultAuxiliaryResources?: AuxiliaryResource[];
  getCMIData?: () => CMIDataForTransfer;
  is4thEdition?: boolean;
}

/**
 * Navigation state after NB.2.1 and TB.2.3 have run, but before SB.2.12 may
 * unload the current SCO and deliver another one.
 */
export interface PreparedNavigationRequest {
  navigationRequest: NavigationRequestType;
  navResult: NavigationRequestResult;
  deliveryRequest: DeliveryRequest | null;
  sessionEndReason: "exit_all" | "abandon_all" | "suspend_all" | null;
}

/**
 * Overall Sequencing Process
 *
 * Coordinates the overall execution of the SCORM 2004 sequencing loop.
 * This class has been refactored to delegate to specialized handlers and services:
 *
 * - TerminationHandler: Handles termination requests (EXIT, EXIT_ALL, SUSPEND_ALL, etc.)
 * - DeliveryHandler: Handles content delivery and environment setup
 * - NavigationValidityService: Validates navigation requests
 * - GlobalObjectiveService: Manages global objectives
 * - SequencingStateManager: Handles state persistence
 * - DeliveryValidator: Validates delivery preconditions
 *
 * @spec SN Book: OP.1 (Overall Sequencing Process)
 */
export class OverallSequencingProcess {
  // Core dependencies
  private activityTree: ActivityTree;
  private sequencingProcess: SequencingProcess;
  private rollupProcess: RollupProcess;
  private eventCallback: ((eventType: string, data?: any) => void) | null = null;

  // Extracted services
  private pendingExitActivityId: string | undefined;
  private terminationHandler: TerminationHandler;
  private deliveryHandler: DeliveryHandler;
  private navigationValidityService: NavigationValidityService;
  private globalObjectiveService: GlobalObjectiveService;
  private stateManager: SequencingStateManager;
  private deliveryValidator: DeliveryValidator;
  private navigationLookAhead: NavigationLookAhead;

  // Configuration
  private enhancedDeliveryValidation: boolean;

  constructor(
    activityTree: ActivityTree,
    sequencingProcess: SequencingProcess,
    rollupProcess: RollupProcess,
    adlNav: ADLNav | null = null,
    eventCallback: ((eventType: string, data?: any) => void) | null = null,
    options?: OverallSequencingProcessOptions,
  ) {
    this.activityTree = activityTree;
    this.sequencingProcess = sequencingProcess;
    this.rollupProcess = rollupProcess;
    this.eventCallback = eventCallback;
    this.enhancedDeliveryValidation = options?.enhancedDeliveryValidation === true;

    // Initialize global objective service
    this.globalObjectiveService = new GlobalObjectiveService(eventCallback || undefined);
    this.globalObjectiveService.initialize(activityTree.root);

    // Initialize delivery validator
    // Build options object conditionally to satisfy exactOptionalPropertyTypes
    const deliveryValidatorOptions: { now?: () => Date } = {};
    if (options?.now) {
      deliveryValidatorOptions.now = options.now;
    }
    this.deliveryValidator = new DeliveryValidator(
      activityTree,
      eventCallback,
      deliveryValidatorOptions,
      () => sequencingProcess.getRuleEngine(),
    );

    // Initialize termination handler
    // Build options object conditionally to satisfy exactOptionalPropertyTypes
    const terminationOptions: { getCMIData?: () => CMIDataForTransfer; is4thEdition?: boolean } =
      {};
    if (options?.getCMIData) {
      terminationOptions.getCMIData = options.getCMIData;
    }
    if (options?.is4thEdition !== undefined) {
      terminationOptions.is4thEdition = options.is4thEdition;
    }
    this.terminationHandler = new TerminationHandler(
      activityTree,
      sequencingProcess,
      rollupProcess,
      this.globalObjectiveService.getMap(),
      eventCallback,
      terminationOptions,
    );

    // Initialize delivery handler
    // Build options object conditionally to satisfy exactOptionalPropertyTypes
    const deliveryOptions: {
      now?: () => Date;
      defaultHideLmsUi?: HideLmsUiItem[];
      defaultAuxiliaryResources?: AuxiliaryResource[];
    } = {};
    if (options?.now) {
      deliveryOptions.now = options.now;
    }
    if (options?.defaultHideLmsUi) {
      deliveryOptions.defaultHideLmsUi = options.defaultHideLmsUi;
    }
    if (options?.defaultAuxiliaryResources) {
      deliveryOptions.defaultAuxiliaryResources = options.defaultAuxiliaryResources;
    }
    this.deliveryHandler = new DeliveryHandler(
      activityTree,
      rollupProcess,
      this.globalObjectiveService.getMap(),
      adlNav,
      eventCallback,
      deliveryOptions,
    );

    // Initialize navigation validity service
    this.navigationValidityService = new NavigationValidityService(
      activityTree,
      sequencingProcess,
      adlNav,
      eventCallback,
      options?.previewChoices,
      options?.acceptsRequests,
    );

    // Initialize state manager
    this.stateManager = new SequencingStateManager(
      activityTree,
      this.globalObjectiveService,
      rollupProcess,
      adlNav,
      eventCallback,
    );

    // Use the shared navigation look-ahead from NavigationValidityService
    // This ensures cache invalidation affects the same instance used for predictions
    this.navigationLookAhead = this.navigationValidityService.getNavigationLookAhead();
    this.navigationLookAhead.setCheckDeliveryLimitsCallback((activity) =>
      this.deliveryValidator.checkLimitConditions(activity, false),
    );

    // Set up cross-component callbacks
    this.setupCallbacks();
  }

  /**
   * Set the navigation model for the current activity tree.
   * @param {ADLNav | null} adlNav Replacement navigation model
   */
  public setAdlNav(adlNav: ADLNav | null): void {
    this.deliveryHandler.setAdlNav(adlNav);
    this.navigationValidityService.setAdlNav(adlNav);
    this.stateManager.setAdlNav(adlNav);
    this.updateNavigationValidity();
  }

  /**
   * Set up callbacks between components
   */
  private setupCallbacks(): void {
    // Set up termination handler callbacks
    this.terminationHandler.setInvalidateCacheCallback(() => {
      this.navigationLookAhead.invalidateCache();
    });

    // @spec SCORM 2004 SN 4th Ed. SB.2.2 / SB.2.9 / DB.1.1 / SM.7 - project mapped objectives until delivery is accepted.
    const project = createObjectiveProjection(
      this.activityTree,
      this.globalObjectiveService.getMap(),
    );
    this.sequencingProcess?.setActivityEvaluationCallback(project);

    // Set up delivery handler callbacks
    // @spec SCORM 2004 SN 4th Ed. DB.2 / UP.3 / UP.4 - commit old branch attempts once delivery succeeds.
    this.deliveryHandler.setEndAttemptCallback((activity) =>
      this.terminationHandler.endAttempt(activity),
    );
    this.deliveryHandler.setCheckActivityCallback((activity, target) =>
      this.deliveryValidator.checkActivity(project(activity, target)),
    );
    this.deliveryHandler.setUpdateNavigationValidityCallback(() => {
      this.navigationValidityService.updateNavigationValidity();
    });
    this.deliveryHandler.setClearSuspendedActivityCallback(() => {
      this.terminationHandler.clearSuspendedActivity();
    });

    // Set up delivery validator callbacks
    this.deliveryValidator.setContentDeliveredGetter(() =>
      this.deliveryHandler.hasContentBeenDelivered(),
    );

    // Set up navigation validity service callbacks
    this.navigationValidityService.setGetEffectiveHideLmsUiCallback((activity) =>
      this.deliveryHandler.getEffectiveHideLmsUi(activity),
    );
    this.navigationValidityService.setGetEffectiveAuxiliaryResourcesCallback((activity) =>
      this.deliveryHandler.getEffectiveAuxiliaryResources(activity),
    );

    // Set up state manager callbacks
    this.stateManager.setGetEffectiveHideLmsUiCallback((activity) =>
      this.deliveryHandler.getEffectiveHideLmsUi(activity),
    );
    this.stateManager.setGetEffectiveAuxiliaryResourcesCallback((activity) =>
      this.deliveryHandler.getEffectiveAuxiliaryResources(activity),
    );
    this.stateManager.setContentDeliveredAccessors(
      () => this.deliveryHandler.hasContentBeenDelivered(),
      (value) => this.deliveryHandler.setContentDelivered(value),
    );
  }

  /** NB.2.1 only, before a shared preview ends the active attempt. */
  public validateChoiceRequest(id: string): boolean {
    return this.navigationValidityService.validateRequest(NavigationRequestType.CHOICE, id).valid;
  }

  /**
   * Overall Sequencing Process
   * Main entry point for processing navigation requests
   * @spec SN Book: OP.1 (Overall Sequencing Process)
   * @param {NavigationRequestType} navigationRequest - The navigation request
   * @param {string | null} targetActivityId - Target activity for choice/jump requests
   * @param {string} exitType - The cmi.exit value (logout, normal, suspend, time-out, or empty)
   * @return {DeliveryRequest} - The delivery request result
   */
  public processNavigationRequest(
    navigationRequest: NavigationRequestType,
    targetActivityId: string | null = null,
    exitType?: string,
  ): DeliveryRequest {
    return this.completeNavigationRequest(
      this.prepareNavigationRequest(navigationRequest, targetActivityId, exitType),
    );
  }

  /**
   * Run navigation validation and termination without starting the sequencing
   * request that may unload or deliver content.
   *
   * @spec SCORM 2004 4th Ed. SN OP.1 steps 1.1-1.3 - termination precedes
   *   sequencing and delivery.
   */
  public prepareNavigationRequest(
    navigationRequest: NavigationRequestType,
    targetActivityId: string | null = null,
    exitType?: string,
    fromSCO = false,
  ): PreparedNavigationRequest {
    const current = this.activityTree.currentActivity;
    // @spec SN 5.6.6, UP.4 - without navigation, end the attempt and wait.
    if (fromSCO && navigationRequest === NavigationRequestType.NOT_VALID) {
      if (current?.isActive) {
        if (exitType === "suspend") current.isSuspended = true;
        this.pendingExitActivityId = current.id;
        this.terminationHandler.endAttempt(current);
      }
      return {
        navigationRequest,
        navResult: new NavigationRequestResult(true),
        deliveryRequest: null,
        sessionEndReason: null,
      };
    }

    // Step 1: Navigation Request Process (NB.2.1)
    const navResult = this.navigationValidityService.validateRequest(
      navigationRequest,
      targetActivityId,
      fromSCO,
    );

    if (!navResult.valid) {
      return {
        navigationRequest,
        navResult,
        deliveryRequest: new DeliveryRequest(false, null, navResult.exception),
        sessionEndReason: null,
      };
    }

    // NB.2.1 omits Exit for an inactive SCO. Only consume the pending
    // rules after validation, before a rule can trigger another navigation.
    const deferred =
      current &&
      !current.isActive &&
      this.pendingExitActivityId === current.id &&
      (navResult.sequencingRequest || navResult.terminationRequest === SequencingRequestType.EXIT)
        ? current
        : null;
    this.pendingExitActivityId = undefined;
    if (deferred) navResult.terminationRequest = SequencingRequestType.EXIT;

    // Step 2: Termination Request Process (TB.2.3) if needed
    if (navResult.terminationRequest) {
      const hadSequencingRequest = !!navResult.sequencingRequest;
      const termResult = deferred
        ? this.terminationHandler.applyExitRules(deferred)
        : this.terminationHandler.processTerminationRequest(
            navResult.terminationRequest,
            hadSequencingRequest,
            exitType,
          );

      if (!termResult.valid) {
        return {
          navigationRequest,
          navResult,
          deliveryRequest: new DeliveryRequest(false, null, termResult.exception || "TB.2.3-1"),
          sessionEndReason: null,
        };
      }

      // A root Exit already ended the whole tree. Only a retry restarts it.
      if (
        fromSCO &&
        navigationRequest === NavigationRequestType.EXIT &&
        current &&
        current === this.activityTree.root &&
        !current.children.length &&
        exitType !== "suspend" &&
        !current.isSuspended
      ) {
        const action = this.sequencingProcess.getRuleEngine().evaluatePostConditionAction(current);
        if (action === RuleActionType.RETRY || action === RuleActionType.RETRY_ALL) {
          termResult.sequencingRequest = SequencingRequestType.RETRY_ALL;
        }
      }

      // Per TB.2.3 Step 3.6/4.5: Post-condition sequencing request overrides navigation request
      if (termResult.sequencingRequest !== null) {
        if (hadSequencingRequest || termResult.sequencingRequest !== SequencingRequestType.EXIT) {
          navResult.sequencingRequest = termResult.sequencingRequest;
        }
      }

      // EXIT_ALL reached through an exit/post-condition cascade returns the EXIT
      // sequencing request after it has already ended every activity attempt and
      // cleared the current activity. Treat that pair as a terminal sequencing
      // session instead of trying to process EXIT again without a current activity.
      // An exit that reaches the root without a Retry ends the session as well.
      // @spec SCORM 2004 4th Ed. SN TB.2.3 step 3.3.5.1 and SB.2.11 step 3
      if (
        (termResult.terminationRequest === SequencingRequestType.EXIT_ALL ||
          termResult.terminationRequest === SequencingRequestType.EXIT) &&
        termResult.sequencingRequest === SequencingRequestType.EXIT
      ) {
        this.activityTree.setCurrentActivityWithoutActivation(null);
        navResult.sequencingRequest = null;
        return {
          navigationRequest,
          navResult,
          deliveryRequest: null,
          sessionEndReason: "exit_all",
        };
      }

      // If this is a termination-only request (no sequencing request), return success
      if (!navResult.sequencingRequest) {
        const sessionEndReason =
          navResult.terminationRequest === SequencingRequestType.EXIT_ALL
            ? "exit_all"
            : navResult.terminationRequest === SequencingRequestType.ABANDON_ALL
              ? "abandon_all"
              : navResult.terminationRequest === SequencingRequestType.SUSPEND_ALL
                ? "suspend_all"
                : null;
        return {
          navigationRequest,
          navResult,
          deliveryRequest: null,
          sessionEndReason,
        };
      }
    }

    return {
      navigationRequest,
      navResult,
      deliveryRequest: null,
      sessionEndReason: null,
    };
  }

  /**
   * Finish a prepared navigation request with sequencing and delivery.
   *
   * @spec SCORM 2004 4th Ed. SN OP.1 steps 1.4-1.5 - sequencing and delivery
   *   follow successful termination processing.
   */
  public completeNavigationRequest(prepared: PreparedNavigationRequest): DeliveryRequest {
    try {
      return this.sequenceAndDeliver(prepared);
    } finally {
      this.sequencingProcess.getTraversalService().finishDraws();
    }
  }

  private sequenceAndDeliver(prepared: PreparedNavigationRequest): DeliveryRequest {
    const { navigationRequest, navResult } = prepared;

    if (prepared.deliveryRequest) {
      return prepared.deliveryRequest;
    }

    if (prepared.sessionEndReason) {
      if (prepared.sessionEndReason === "suspend_all") {
        // SUSPEND_ALL ends the current session while retaining the suspended
        // activity path for RESUME_ALL in the next session. The root pointer
        // installed by TB.2.3 is only an intermediate sequencing state and
        // would make RESUME_ALL fail its currentActivity == null precondition.
        this.activityTree.setCurrentActivityWithoutActivation(null);
      }
      this.fireEvent("onSequencingSessionEnd", {
        reason: prepared.sessionEndReason,
        navigationRequest,
      });
      return new DeliveryRequest(true, null);
    }

    if (!navResult.sequencingRequest) {
      return new DeliveryRequest(true, null);
    }

    // Step 3: Sequencing Request Process (SB.2.12)
    const seqResult = this.sequencingProcess.sequencingRequestProcess(
      navResult.sequencingRequest,
      navResult.targetActivityId,
    );

    // OP.1 step 1.4.3: Check if sequencing session should end
    if (seqResult.endSequencingSession) {
      this.fireEvent("onSequencingSessionEnd", {
        reason: "end_of_content",
        exception: seqResult.exception,
        navigationRequest: navigationRequest,
      });

      // Reaching the end of forward flow successfully ends the sequencing session. The
      // lower-level flow result may retain SB.2.7-2 to describe why no next activity was
      // identified, but that diagnostic must not turn the successful session end into a
      // learner-visible navigation failure.
      return new DeliveryRequest(true, null);
    }

    if (seqResult.exception) {
      return new DeliveryRequest(false, null, seqResult.exception);
    }

    if (seqResult.deliveryRequest === DeliveryRequestType.DELIVER && seqResult.targetActivity) {
      // INTEGRATION: Validate rollup state consistency before delivery
      if (this.activityTree.root) {
        const isConsistent = this.rollupProcess.validateRollupStateConsistency(
          this.activityTree.root,
        );
        if (!isConsistent) {
          this.fireEvent("onSequencingDebug", {
            message: "Rollup state inconsistency detected before delivery",
            activityId: this.activityTree.root.id,
          });
        }
      }

      // @spec SCORM 2004 SN 4th Ed. DB.1.1 / DB.2 - keep live objective mapping inside accepted delivery.
      // Step 4: Delivery Request Process (DB.1.1)
      return this.processDelivery(seqResult.targetActivity, navResult.targetActivityId);
    }

    return new DeliveryRequest(false, null, "OP.1-1");
  }

  /**
   * Process delivery of an activity
   * @param {Activity} targetActivity - The activity to deliver
   * @return {DeliveryRequest} - The delivery result
   */
  private processDelivery(targetActivity: Activity, targetId: string | null): DeliveryRequest {
    // Enhanced delivery validation if enabled
    if (this.enhancedDeliveryValidation) {
      const stateCheck = this.deliveryValidator.validateTreeConsistency(targetActivity);
      if (!stateCheck.consistent) {
        return new DeliveryRequest(false, null, stateCheck.exception);
      }

      const resourceCheck = this.deliveryValidator.validateResources(targetActivity);
      if (!resourceCheck.available) {
        return new DeliveryRequest(false, null, resourceCheck.exception);
      }

      const concurrentCheck = this.deliveryValidator.validateConcurrentDelivery(targetActivity);
      if (!concurrentCheck.allowed) {
        return new DeliveryRequest(false, null, concurrentCheck.exception);
      }

      const dependencyCheck = this.deliveryValidator.validateDependencies(targetActivity);
      if (!dependencyCheck.satisfied) {
        return new DeliveryRequest(false, null, dependencyCheck.exception);
      }
    }

    // Standard delivery request process
    const deliveryResult = this.deliveryHandler.processDeliveryRequest(targetActivity);

    if (deliveryResult.valid) {
      this.pendingExitActivityId = undefined;
      // Step 5: Content Delivery Environment Process (DB.2)
      const draws = this.sequencingProcess
        .getTraversalService()
        .finishDraws(deliveryResult.targetActivity!);
      this.deliveryHandler.contentDeliveryEnvironmentProcess(
        deliveryResult.targetActivity!,
        draws,
        targetId,
      );

      // Invalidate navigation predictions after activity change
      this.navigationLookAhead.invalidateCache();

      // INTEGRATION: Validate rollup state consistency after delivery
      if (this.activityTree.root) {
        this.rollupProcess.validateRollupStateConsistency(this.activityTree.root);
      }
    }

    return deliveryResult;
  }

  // ========== Public API Methods ==========

  /**
   * Check if content has been delivered
   */
  public hasContentBeenDelivered(): boolean {
    return this.deliveryHandler.hasContentBeenDelivered();
  }

  /**
   * Check if content delivery is currently in progress
   */
  public isDeliveryInProgress(): boolean {
    return this.deliveryHandler.isDeliveryInProgress();
  }

  /**
   * Reset content delivered flag
   */
  public resetContentDelivered(): void {
    this.deliveryHandler.resetContentDelivered();
  }

  /**
   * Set content delivered flag
   * @param {boolean} value - The value to set
   */
  public setContentDelivered(value: boolean): void {
    this.deliveryHandler.setContentDelivered(value);
  }

  /**
   * Update navigation validity in ADL nav
   */
  public updateNavigationValidity(): void {
    this.navigationValidityService.updateNavigationValidity();
  }

  /**
   * Synchronize global objectives from activity states
   */
  public synchronizeGlobalObjectives(): void {
    this.globalObjectiveService.synchronize(this.activityTree.root, this.rollupProcess);
  }

  /**
   * Get the global objective map
   * @return {Map<string, any>} - Current global objective map
   */
  public getGlobalObjectiveMap(): Map<string, any> {
    return this.globalObjectiveService.getMap();
  }

  /**
   * Get a snapshot of the global objective map
   * @return {Record<string, any>} - Plain-object snapshot
   */
  public getGlobalObjectiveMapSnapshot(): Record<string, any> {
    return this.globalObjectiveService.getSnapshot();
  }

  /**
   * Restore global objective map from snapshot
   * @param {Record<string, any>} snapshot - Snapshot to restore
   */
  public restoreGlobalObjectiveMapSnapshot(snapshot: Record<string, any>): void {
    this.globalObjectiveService.restoreSnapshot(snapshot);
  }

  /**
   * Update a specific global objective
   * @param {string} objectiveId - Objective ID
   * @param {any} objectiveData - New objective data
   */
  public updateGlobalObjective(objectiveId: string, objectiveData: any): void {
    this.globalObjectiveService.updateObjective(objectiveId, objectiveData);
  }

  /**
   * Get Sequencing State for Persistence
   * @return {SequencingState} - Serializable sequencing state
   */
  public getSequencingState(): SequencingState {
    const state = this.stateManager.getState();
    if (this.pendingExitActivityId) state.pendingExitActivityId = this.pendingExitActivityId;
    return state;
  }

  /**
   * Restore Sequencing State from Persistence
   * @param {SequencingState} state - State to restore
   * @return {boolean} - True if successful
   */
  public restoreSequencingState(state: SequencingState): boolean {
    if (!this.stateManager.restoreState(state)) return false;
    this.pendingExitActivityId = state.pendingExitActivityId;
    return true;
  }

  /**
   * Get complete suspension state
   * @return {SuspensionState} - Complete suspension state
   */
  public getSuspensionState(): SuspensionState {
    return this.stateManager.getSuspensionState();
  }

  /**
   * Restore complete suspension state
   * @param {SuspensionState} state - Suspension state to restore
   */
  public restoreSuspensionState(state: SuspensionState): void {
    this.stateManager.restoreSuspensionState(state);
  }

  /**
   * Get navigation look-ahead predictions
   * @return {NavigationPredictions} - Current navigation predictions
   */
  public getNavigationLookAhead(): NavigationPredictions {
    return this.navigationValidityService.getAllPredictions();
  }

  /**
   * Predict if Continue navigation would succeed
   * @return {boolean} - True if Continue would succeed
   */
  public predictContinueEnabled(): boolean {
    return this.navigationValidityService.predictContinueEnabled();
  }

  /**
   * Predict if Previous navigation would succeed
   * @return {boolean} - True if Previous would succeed
   */
  public predictPreviousEnabled(): boolean {
    return this.navigationValidityService.predictPreviousEnabled();
  }

  /** Predict if jump to the target leaf would succeed. */
  public predictJumpEnabled(activityId: string): boolean {
    return this.navigationValidityService.predictJumpEnabled(activityId);
  }

  /**
   * Predict if choice to specific activity would succeed
   * @param {string} activityId - Target activity ID
   * @return {boolean} - True if choice would succeed
   */
  public predictChoiceEnabled(activityId: string): boolean {
    return this.navigationValidityService.predictChoiceEnabled(activityId);
  }

  /**
   * Get list of all activities that can be chosen
   * @return {string[]} - Array of activity IDs available for choice
   */
  public getAvailableChoices(): string[] {
    return this.navigationValidityService.getAvailableChoices();
  }

  /**
   * Invalidate navigation prediction cache
   */
  public invalidateNavigationCache(): void {
    this.navigationValidityService.invalidateCache();
  }

  /**
   * Apply delivery controls for auto-completion and auto-satisfaction
   * @param {Activity} activity - The activity to apply delivery controls to
   */
  public applyDeliveryControls(activity: Activity): void {
    // Auto-completion when completionSetByContent is false
    if (!activity.sequencingControls.completionSetByContent) {
      if (activity.completionStatus === CompletionStatus.UNKNOWN) {
        activity.completionStatus = CompletionStatus.COMPLETED;
        activity.wasAutoCompleted = true;
      }
    }

    // Auto-satisfaction when objectiveSetByContent is false
    if (!activity.sequencingControls.objectiveSetByContent) {
      if (activity.successStatus === SuccessStatus.UNKNOWN) {
        activity.successStatus = SuccessStatus.PASSED;
        activity.wasAutoSatisfied = true;
      }
    }
  }

  /**
   * Get effective hideLmsUi for an activity
   * @param {Activity | null} activity - The activity
   * @return {HideLmsUiItem[]} - Ordered list of hideLmsUi directives
   */
  public getEffectiveHideLmsUi(activity: Activity | null): HideLmsUiItem[] {
    return this.deliveryHandler.getEffectiveHideLmsUi(activity);
  }

  /**
   * Get effective auxiliary resources for an activity
   * @param {Activity | null} activity - The activity
   * @return {AuxiliaryResource[]} - Merged auxiliary resources
   */
  public getEffectiveAuxiliaryResources(activity: Activity | null): AuxiliaryResource[] {
    return this.deliveryHandler.getEffectiveAuxiliaryResources(activity);
  }

  /**
   * Get content activity data for a delivered activity
   * @param {Activity} activity - The activity
   * @return {ContentActivityData} - Content activity data
   */
  public getContentActivityData(activity: Activity): ContentActivityData {
    return this.deliveryHandler.getContentActivityData(activity);
  }

  // ========== Backward Compatibility Delegations ==========
  // These methods delegate to the extracted handlers for backward compatibility

  /**
   * Termination Request Process
   * Delegates to TerminationHandler for backward compatibility
   * @spec SN Book: TB.2.3 (Termination Request Process)
   * @param {SequencingRequestType} request - The termination request
   * @param {boolean} hasSequencingRequest - Whether a sequencing request follows
   * @param {string} exitType - The cmi.exit value
   * @return {TerminationResult} - Termination result with sequencing request
   */
  public terminationRequestProcess(
    request: SequencingRequestType,
    hasSequencingRequest: boolean,
    exitType?: string,
  ): TerminationResult {
    return this.terminationHandler.processTerminationRequest(
      request,
      hasSequencingRequest,
      exitType,
    );
  }

  /**
   * Content Delivery Environment Process
   * Delegates to DeliveryHandler for backward compatibility
   * @spec SN Book: DB.2 (Content Delivery Environment Process)
   * @param {Activity} activity - The activity to initialize for delivery
   */
  public contentDeliveryEnvironmentProcess(activity: Activity): void {
    this.deliveryHandler.contentDeliveryEnvironmentProcess(activity);
  }

  /**
   * End Attempt Process
   * Delegates to TerminationHandler for backward compatibility
   * @spec SN Book: UP.4 (End Attempt Process)
   * @param {Activity} activity - The activity whose attempt is ending
   */
  public endAttemptProcess(activity: Activity): void {
    this.terminationHandler.endAttempt(activity);
  }

  /**
   * Handle EXIT Termination
   * Delegates to TerminationHandler for backward compatibility
   * @param {Activity} currentActivity - The activity being terminated
   * @param {boolean} hasSequencingRequest - Whether a sequencing request follows
   * @return {TerminationResult} - The termination result
   */
  public handleExitTermination(
    currentActivity: Activity,
    hasSequencingRequest: boolean,
  ): TerminationResult {
    return this.terminationHandler.handleExitTermination(currentActivity, hasSequencingRequest);
  }

  /**
   * Fire a sequencing event
   * @param {string} eventType - The type of event
   * @param {any} data - Event data
   */
  private fireEvent(eventType: string, data?: any): void {
    try {
      if (this.eventCallback) {
        this.eventCallback(eventType, data);
      }
    } catch (error) {
      console.warn(`Failed to fire sequencing event ${eventType}: ${error}`);
    }
  }
}
