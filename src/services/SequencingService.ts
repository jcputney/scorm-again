import { Activity } from "../cmi/scorm2004/sequencing/activity";
import { Sequencing } from "../cmi/scorm2004/sequencing/sequencing";
import { RollupProcess } from "../cmi/scorm2004/sequencing/rollup_process";
import { RollupClockOptions } from "../cmi/scorm2004/sequencing/rollup/rollup_rule_evaluator";
import {
  DeliveryRequest,
  NavigationRequestType,
  OverallSequencingProcess,
  type PreparedNavigationRequest,
  type SequencingState,
} from "../cmi/scorm2004/sequencing/overall_sequencing_process";
import {
  DeliveryRequestType,
  SequencingProcess,
  SequencingResult,
  SequencingRequestType,
} from "../cmi/scorm2004/sequencing/sequencing_process";
import { IEventService, ILoggingService } from "../interfaces/services";
import { ActivityDeliveryCallbacks, ActivityDeliveryService } from "./ActivityDeliveryService";
import { CMI } from "../cmi/scorm2004/cmi";
import { CMIObjectivesObject } from "../cmi/scorm2004/objectives";
import { ADL } from "../cmi/scorm2004/adl";
import { global_constants } from "../constants/api_constants";
import { CompletionStatus, SuccessStatus } from "../constants/enums";
import { evaluateCompletionStatusFromThreshold } from "../cmi/scorm2004/completion_status_evaluation";
import { RuleActionType, RuleCondition } from "../cmi/scorm2004/sequencing/sequencing_rules";
import { clonePreviewState } from "../cmi/scorm2004/sequencing/utils/clone_preview_state";
import {
  AuxiliaryResource,
  HideLmsUiItem,
  SequencingEventListeners,
  NavigationPreview,
} from "../types/sequencing_types";

/**
 * Interface for sequencing configuration
 */
export interface SequencingConfiguration {
  autoRollupOnCMIChange?: boolean;
  autoProgressOnCompletion?: boolean;
  validateNavigationRequests?: boolean;
  enableEventSystem?: boolean;
  logLevel?: "debug" | "info" | "warn" | "error";
  // Time providers/hooks (LMS can override)
  now?: () => Date;
  getAttemptElapsedSeconds?: (activity: Activity) => number;
  getActivityElapsedSeconds?: (activity: Activity) => number;
  wasCMIElementSetByContent?: (element: string) => boolean;
}

export interface PreparedSequencingNavigation {
  request: string;
  operation: PreparedNavigationRequest;
  rollbackState: SequencingState;
}

/**
 * Comprehensive SCORM 2004 Sequencing Service
 * Handles all aspects of sequencing integration with runtime API calls
 */
export class SequencingService {
  private sequencing: Sequencing;
  private cmi: CMI;
  private adl: ADL;
  private eventService: IEventService;
  private loggingService: ILoggingService;
  private activityDeliveryService: ActivityDeliveryService;
  private rollupProcess: RollupProcess;
  private overallSequencingProcess: OverallSequencingProcess | null = null;
  private sequencingProcess: SequencingProcess | null = null;

  private eventListeners: SequencingEventListeners = {};
  private configuration: SequencingConfiguration;
  private isInitialized: boolean = false;
  private navigationPreviewConfiguration: SequencingConfiguration | null = null;
  private isSequencingActive: boolean = false;
  private deliveryNotificationsInProgress: boolean = false;
  // Set while the event after a delivery is built: cmi may still hold the previous SCO's data.
  private previewWithoutRuntimeData: boolean = false;
  private lastCMIValues: Map<string, any> = new Map();
  private lastSequencingResult: SequencingResult | null = null;

  constructor(
    sequencing: Sequencing,
    cmi: CMI,
    adl: ADL,
    eventService: IEventService,
    loggingService: ILoggingService,
    configuration: SequencingConfiguration = {},
  ) {
    this.sequencing = sequencing;
    this.cmi = cmi;
    this.adl = adl;
    this.eventService = eventService;
    this.loggingService = loggingService;

    // Default configuration
    this.configuration = {
      autoRollupOnCMIChange: false,
      autoProgressOnCompletion: false,
      validateNavigationRequests: true,
      enableEventSystem: true,
      logLevel: "info",
      now: () => new Date(),
      ...configuration,
    };

    // Create activity delivery service
    const deliveryCallbacks: ActivityDeliveryCallbacks = {
      onDeliverActivity: (activity) => this.handleActivityDelivery(activity),
      onUnloadActivity: (activity) => this.handleActivityUnload(activity),
      onSequencingComplete: (result) => this.handleSequencingComplete(result),
      onSequencingError: (error) => this.handleSequencingError(error),
    };

    this.activityDeliveryService = new ActivityDeliveryService(
      eventService,
      loggingService,
      deliveryCallbacks,
    );

    this.rollupProcess = new RollupProcess(undefined, this.rollupClock());
    // Propagate time provider to rule evaluation (time-based conditions)
    if (this.configuration.now) {
      RuleCondition.setNowProvider(this.configuration.now);
    }
    this.setupCMIChangeWatchers();

    // Create sequencing processes immediately so navigation requests work before SCO Initialize
    this.createSequencingProcesses();
  }

  /**
   * Use the replacement data models with the existing activity tree.
   * @param {CMI} cmi Replacement CMI model
   * @param {ADL} adl Replacement ADL model
   */
  public setDataModels(cmi: CMI, adl: ADL): void {
    this.cmi = cmi;
    this.adl = adl;
    this.overallSequencingProcess?.setAdlNav(adl.nav);
  }

  /**
   * The clock time-based rollup conditions (timeLimitExceeded,
   * outsideAvailableTimeRange) are evaluated with: the configured `now` and
   * `getAttemptElapsedSeconds`, the same ones the sequencing rules use.
   * Without an argument the providers are read from the current configuration
   * on every evaluation, so `updateConfiguration()` reaches the live rollup
   * process; the navigation preview passes its own snapshot.
   * @param {SequencingConfiguration} [configuration] - A fixed configuration to read
   * @return {RollupClockOptions}
   */
  private rollupClock(configuration?: SequencingConfiguration): RollupClockOptions {
    const current = (): SequencingConfiguration => configuration ?? this.configuration;
    return {
      now: () => (current().now ?? (() => new Date()))(),
      // NaN when no hook is configured: the time-limit check then falls back to
      // the activity's recorded durations, as it does without a hook.
      getAttemptElapsedSeconds: (activity) =>
        current().getAttemptElapsedSeconds?.(activity) ?? Number.NaN,
    };
  }

  /**
   * Create sequencing processes
   * Called from constructor to enable navigation before SCO Initialize
   * @spec SCORM 2004 4th Ed. SN OP.1; RTE 3.1.6 - sequencing can precede Initialize.
   */
  private createSequencingProcesses(): void {
    try {
      // Initialize sequencing components if not already done
      if (!this.sequencing.initialized) {
        this.sequencing.initialize();
      }

      this.navigationPreviewConfiguration = this.configuration;

      // Set up ADL Nav connection
      this.sequencing.adlNav = this.adl.nav;

      // Create sequencing processes if we have an activity tree
      if (this.sequencing.activityTree.root) {
        const seqOptions: {
          now?: () => Date;
          getAttemptElapsedSeconds?: (a: Activity) => number;
          getActivityElapsedSeconds?: (a: Activity) => number;
        } = {};
        if (this.configuration.now) seqOptions.now = this.configuration.now;
        if (this.configuration.getAttemptElapsedSeconds)
          seqOptions.getAttemptElapsedSeconds = this.configuration.getAttemptElapsedSeconds;
        if (this.configuration.getActivityElapsedSeconds)
          seqOptions.getActivityElapsedSeconds = this.configuration.getActivityElapsedSeconds;

        this.sequencingProcess = new SequencingProcess(
          this.sequencing.activityTree,
          this.sequencing.sequencingRules,
          this.sequencing.sequencingControls,
          this.adl.nav,
          seqOptions,
        );

        const overallOptions: {
          now?: () => Date;
          enhancedDeliveryValidation?: boolean;
          defaultHideLmsUi?: HideLmsUiItem[];
          defaultAuxiliaryResources?: AuxiliaryResource[];
          getCMIData?: () => any;
          is4thEdition?: boolean;
        } = {};
        if (this.configuration.now) overallOptions.now = this.configuration.now;
        overallOptions.defaultHideLmsUi = [...this.sequencing.hideLmsUi];
        if (this.sequencing.auxiliaryResources.length > 0) {
          overallOptions.defaultAuxiliaryResources = this.sequencing.auxiliaryResources.map(
            (resource) => ({
              resourceId: resource.resourceId,
              purpose: resource.purpose,
            }),
          );
        }

        // @spec SCORM 2004 4th Ed. RTE 3.1.6 - transfer only initialized SCO data;
        // asset delivery and an early Suspend All may have no RTE session.
        overallOptions.getCMIData = () =>
          this.cmi.initialized ? this.getCMIDataForTransfer() : null;

        this.overallSequencingProcess = new OverallSequencingProcess(
          this.sequencing.activityTree,
          this.sequencingProcess,
          this.rollupProcess,
          this.adl.nav,
          (eventType: string, data?: any) => this.handleSequencingProcessEvent(eventType, data),
          {
            ...overallOptions,
            acceptsRequests: () => this.isInitialized,
            previewChoices: (activities) => this.previewChoices(activities),
          },
        );

        // Store reference on sequencing object for access from ADL nav
        this.sequencing.overallSequencingProcess = this.overallSequencingProcess;

        // Mark as initialized so navigation requests work
        this.isInitialized = true;

        this.log("info", "Sequencing processes created and ready for navigation");
      }
    } catch (error) {
      this.log("error", `Failed to create sequencing processes: ${error}`);
    }
  }

  /**
   * Initialize the sequencing service
   * Called when SCORM API Initialize() is called
   * Note: Sequencing processes are created in constructor to enable pre-SCO navigation
   */
  public initialize(): string {
    try {
      this.log("info", "Initializing sequencing service for SCO session");

      // Ensure processes are created (should already be done in constructor)
      if (!this.isInitialized) {
        this.createSequencingProcesses();
      }

      // Start automatic sequencing if configured and not already started
      if (this.shouldAutoStartSequencing() && !this.isSequencingActive) {
        this.startSequencing();
      }

      // Initialize CMI tracking for the current activity
      this.initializeCMITracking();
      this.fireEvent("onSequencingStart", this.sequencing.getCurrentActivity());

      this.log("info", "Sequencing service initialized successfully");
      return global_constants.SCORM_TRUE;
    } catch (error) {
      const errorMsg = `Failed to initialize sequencing service: ${error}`;
      this.log("error", errorMsg);
      this.fireEvent("onSequencingError", errorMsg, "initialization");
      return global_constants.SCORM_FALSE;
    }
  }

  /**
   * Terminate the sequencing service
   * Called when SCORM API Terminate() is called
   */
  public terminate(suspended = false): string {
    try {
      this.log("info", "Terminating sequencing service");

      // Trigger final rollup for the current activity
      this.triggerFinalRollup();

      // End sequencing session
      this.endSequencing();

      // Suspend All ends delivery, but resumeAll needs the existing process and shared objectives.
      if (!suspended) {
        this.isInitialized = false;
        this.overallSequencingProcess?.updateNavigationValidity();
      }
      this.fireEvent("onSequencingEnd");

      this.log("info", "Sequencing service terminated successfully");
      return global_constants.SCORM_TRUE;
    } catch (error) {
      const errorMsg = `Failed to terminate sequencing service: ${error}`;
      this.log("error", errorMsg);
      this.fireEvent("onSequencingError", errorMsg, "termination");
      return global_constants.SCORM_FALSE;
    }
  }

  /**
   * Process a navigation request
   * Implements the complete Overall Sequencing Process (OP.1)
   * @param {string} request - The navigation request
   * @param {string} targetActivityId - Optional target activity ID for choice/jump requests
   * @param {string} exitType - Optional cmi.exit value (logout, normal, suspend, time-out, or empty)
   */
  public processNavigationRequest(
    request: string,
    targetActivityId?: string,
    exitType?: string,
  ): boolean {
    const prepared = this.prepareNavigationRequest(request, targetActivityId, exitType);
    return prepared ? this.completeNavigationRequest(prepared) : false;
  }

  /** @spec SN UP.4 / SB.2.9: End Attempt can change sibling stops via shared objectives. */
  public previewChoiceWithStops(target: string): boolean | undefined {
    if (!this.hasStops(this.sequencing.activityTree.getAllActivities())) return undefined;

    const preview = this.previewNavigationRequest("choice", target);
    if (preview.outcome === "unknown") return undefined;
    return preview.outcome === "allowed" && preview.targetActivityId !== null;
  }

  private hasStops(activities: Activity[]): boolean {
    return activities.some((activity) =>
      activity.sequencingRules.preConditionRules.some(
        (rule) => rule.action === RuleActionType.STOP_FORWARD_TRAVERSAL,
      ),
    );
  }

  /** One isolated End Attempt per event. Never retain it across host calls. */
  private previewChoices(activities: Activity[]): Map<string, boolean> | undefined {
    if (!this.hasStops(activities)) return undefined;
    return this.withNavigationPreview((preview, process, exit) => {
      // NB.2.1 must see the active attempt, even when a post-condition will
      // replace Choice. All accepted targets request the same EXIT + CHOICE.
      const answers = new Map<string, boolean>();
      const accepted: string[] = [];
      for (const { id } of activities) {
        if (preview.validateChoiceRequest(id)) accepted.push(id);
        else answers.set(id, false);
      }
      if (!accepted.length) return answers;

      const prepared = preview.prepareNavigationRequest(
        NavigationRequestType.CHOICE,
        accepted[0]!,
        exit,
      );
      if (
        prepared.deliveryRequest ||
        prepared.navResult.sequencingRequest !== SequencingRequestType.CHOICE
      ) {
        // A replacement request ignores the Choice target. Resolve it once,
        // including successful session ends which have no deliverable target.
        const result = preview.completeNavigationRequest(prepared);
        for (const id of accepted) answers.set(id, result.valid && result.targetActivity !== null);
      } else {
        for (const id of accepted) answers.set(id, process.predictChoiceDelivery(id).valid);
      }
      return answers;
    });
  }

  /**
   * Evaluate navigation on isolated live tracking data. No runtime
   * termination, host events, persistence or delivery callbacks are performed.
   * @spec SCORM 2004 SN OP.1 / TB.2.3 / UP.4 / SB.2.2 - End Attempt and
   * objective transfer must precede checking the next activity's preconditions.
   */
  public previewNavigationRequest(
    request: "continue" | "previous" | "choice",
    target: string | null = null,
  ): NavigationPreview {
    const unknown: NavigationPreview = {
      outcome: "unknown",
      targetActivityId: null,
      endSequencingSession: false,
      exception: null,
    };
    if (request !== "continue" && request !== "previous" && !(request === "choice" && target))
      return unknown;
    return (
      this.withNavigationPreview<NavigationPreview>((preview, _process, exit, ended) => {
        const result = preview.processNavigationRequest(
          this.parseNavigationRequest(request)!,
          target,
          exit,
        );
        return {
          outcome: result.valid ? "allowed" : "blocked",
          targetActivityId: result.targetActivity?.id ?? null,
          endSequencingSession: ended(),
          exception: result.exception ?? null,
        };
      }) ?? unknown
    );
  }

  private withNavigationPreview<T>(
    evaluate: (
      preview: OverallSequencingProcess,
      process: SequencingProcess,
      exit: string,
      ended: () => boolean,
    ) => T,
  ): T | undefined {
    if (
      !this.isInitialized ||
      !this.overallSequencingProcess ||
      // The event after a delivery runs inside the guard against old content's Terminate.
      (this.previewWithoutRuntimeData
        ? this.overallSequencingProcess.isDeliveryInProgress()
        : this.isDeliveryInProgress()) ||
      !this.sequencing.activityTree.currentActivity?.isActive
    )
      return undefined;

    try {
      const configuration = this.navigationPreviewConfiguration!;
      const tree = clonePreviewState(this.sequencing.activityTree);
      // A speculative draw must not consume randomness or promise an outcome
      // that a later real draw can change. Existing deterministic order is copied.
      const pending = tree.root ? [tree.root] : [];
      while (pending.length) {
        const activity = pending.pop()!;
        const controls = activity.sequencingControls;
        if (
          (controls.randomizeChildren && controls.randomizationTiming !== "never") ||
          (controls.selectCount !== null && controls.selectionTiming !== "never")
        ) {
          return undefined;
        }
        pending.push(...activity.children);
      }
      const process = new SequencingProcess(tree, null, null, null, {
        ...(configuration.now ? { now: configuration.now } : {}),
        ...(configuration.getAttemptElapsedSeconds
          ? { getAttemptElapsedSeconds: configuration.getAttemptElapsedSeconds }
          : {}),
        ...(configuration.getActivityElapsedSeconds
          ? { getActivityElapsedSeconds: configuration.getActivityElapsedSeconds }
          : {}),
      });
      const cmiData = this.previewWithoutRuntimeData ? null : this.getCMIDataForTransfer();
      const exit = this.previewWithoutRuntimeData ? "" : this.cmi.getExitValueInternal() || "";
      let ended = false;
      const preview = new OverallSequencingProcess(
        tree,
        process,
        new RollupProcess(undefined, this.rollupClock(configuration)),
        null,
        (event) => {
          if (event === "onSequencingSessionEnd") ended = true;
        },
        {
          getCMIData: () => cmiData,
          ...(configuration.now ? { now: configuration.now } : {}),
          defaultHideLmsUi: clonePreviewState(this.sequencing.hideLmsUi),
          defaultAuxiliaryResources: clonePreviewState(this.sequencing.auxiliaryResources),
        },
      );
      // Copy the map directly, retaining field-level known/dirty metadata without
      // a persistence restore's normalization or synchronization side effects.
      preview.getGlobalObjectiveMap().clear();
      for (const [id, value] of this.overallSequencingProcess.getGlobalObjectiveMap()) {
        preview.getGlobalObjectiveMap().set(id, clonePreviewState(value));
      }
      preview.setContentDelivered(this.overallSequencingProcess.hasContentBeenDelivered());
      return evaluate(preview, process, exit, () => ended);
    } catch {
      // Unsupported/custom state must not lock the learner out or alter API errors.
      return undefined;
    }
  }

  /**
   * Run the navigation and termination phases without unloading or delivering a SCO.
   *
   * @spec SCORM 2004 4th Ed. SN OP.1 steps 1.1-1.3
   */
  public prepareNavigationRequest(
    request: string,
    targetActivityId?: string,
    exitType?: string,
    fromSCO = false,
  ): PreparedSequencingNavigation | null {
    if (!this.isInitialized || !this.overallSequencingProcess) {
      this.log("warn", `Navigation request '${request}' ignored - sequencing not initialized`);
      return null;
    }

    try {
      this.log(
        "info",
        `Processing navigation request: ${request}${targetActivityId ? ` (target: ${targetActivityId})` : ""}${exitType ? ` (exit: ${exitType})` : ""}`,
      );

      // Fire navigation request event
      if (!fromSCO || request !== "_none_") {
        this.fireEvent("onNavigationRequest", request, targetActivityId);
      }

      // Parse the request to NavigationRequestType
      const navRequestType = this.parseNavigationRequest(request);
      if (navRequestType === null) {
        this.log("warn", `Invalid navigation request: ${request}`);
        return null;
      }

      const rollbackState = this.overallSequencingProcess.getSequencingState();
      const operation = this.overallSequencingProcess.prepareNavigationRequest(
        navRequestType,
        targetActivityId || null,
        exitType,
        fromSCO,
      );

      return { request, operation, rollbackState };
    } catch (error) {
      const errorMsg = `Error preparing navigation request '${request}': ${error}`;
      this.log("error", errorMsg);
      this.fireEvent("onSequencingError", errorMsg, "navigation");
      return null;
    }
  }

  /**
   * Run sequencing and delivery for a previously prepared navigation request.
   *
   * @spec SCORM 2004 4th Ed. SN OP.1 steps 1.4-1.5
   */
  public completeNavigationRequest(prepared: PreparedSequencingNavigation): boolean {
    if (!this.overallSequencingProcess) {
      return false;
    }

    try {
      const deliveryRequest = this.overallSequencingProcess.completeNavigationRequest(
        prepared.operation,
      );
      return this.handleNavigationDeliveryRequest(prepared.request, deliveryRequest);
    } catch (error) {
      const errorMsg = `Error completing navigation request '${prepared.request}': ${error}`;
      this.log("error", errorMsg);
      this.fireEvent("onSequencingError", errorMsg, "navigation");
      return false;
    }
  }

  /** Restore the tracking state when the runtime termination commit fails. */
  public cancelPreparedNavigation(prepared: PreparedSequencingNavigation): void {
    this.overallSequencingProcess?.restoreSequencingState(prepared.rollbackState);
  }

  private handleNavigationDeliveryRequest(
    request: string,
    deliveryRequest: DeliveryRequest,
  ): boolean {
    const sequencingResult: SequencingResult = {
      deliveryRequest: deliveryRequest.valid
        ? DeliveryRequestType.DELIVER
        : DeliveryRequestType.DO_NOT_DELIVER,
      targetActivity: deliveryRequest.targetActivity,
      exception: deliveryRequest.exception || null,
      endSequencingSession: false,
    };

    // Store the result
    this.lastSequencingResult = sequencingResult;

    // Handle the delivery request
    if (deliveryRequest.valid && deliveryRequest.targetActivity) {
      // Old content may synchronously Terminate from unload notifications after DB.2.
      const wasInProgress = this.deliveryNotificationsInProgress;
      this.deliveryNotificationsInProgress = true;
      try {
        this.activityDeliveryService.processSequencingResult(sequencingResult);
        // The delivered SCO has reported nothing yet.
        const wasWithoutData = this.previewWithoutRuntimeData;
        this.previewWithoutRuntimeData = true;
        try {
          this.overallSequencingProcess?.updateNavigationValidity();
        } finally {
          this.previewWithoutRuntimeData = wasWithoutData;
        }
      } finally {
        this.deliveryNotificationsInProgress = wasInProgress;
      }

      this.log(
        "info",
        `Navigation request '${request}' resulted in activity delivery: ${deliveryRequest.targetActivity.id}`,
      );
      return true;
    } else {
      // No delivery requested or invalid
      // End Attempt may have changed global objectives and therefore the
      // validity of choice requests even when sequencing rejects the request
      // or has no activity to deliver. Keep the current activity pointer in
      // place, but refresh the derived navigation state for the LMS/UI.
      this.overallSequencingProcess?.updateNavigationValidity();

      if (deliveryRequest.exception) {
        this.log("warn", `Navigation request '${request}' failed: ${deliveryRequest.exception}`);
        this.fireEvent("onSequencingError", deliveryRequest.exception, "navigation");
      } else {
        this.log("info", `Navigation request '${request}' completed with no activity delivery`);
      }
      return deliveryRequest.valid;
    }
  }

  /**
   * Trigger rollup when CMI values change
   * Called automatically when tracked CMI values are updated
   */
  public triggerRollupOnCMIChange(cmiElement: string, oldValue: any, newValue: any): void {
    if (!this.configuration.autoRollupOnCMIChange || !this.isInitialized) {
      return;
    }

    // Only trigger rollup for specific CMI elements that affect sequencing
    const rollupTriggeringElements = [
      "cmi.completion_status",
      "cmi.success_status",
      "cmi.score.scaled",
      "cmi.score.raw",
      "cmi.score.min",
      "cmi.score.max",
      "cmi.progress_measure",
      "cmi.objectives.n.success_status",
      "cmi.objectives.n.completion_status",
      "cmi.objectives.n.score.scaled",
    ];

    if (!rollupTriggeringElements.some((element) => cmiElement.startsWith(element))) {
      return;
    }

    try {
      this.log(
        "debug",
        `Triggering rollup due to CMI change: ${cmiElement} = ${newValue} (was ${oldValue})`,
      );

      // Get current activity
      const currentActivity = this.sequencing.getCurrentActivity();
      if (!currentActivity) {
        this.log("debug", "No current activity for rollup");
        return;
      }

      // Update activity status based on CMI changes
      this.updateActivityFromCMI(currentActivity);

      // Trigger rollup process
      this.rollupProcess.overallRollupProcess(
        currentActivity,
        this.overallSequencingProcess?.getGlobalObjectiveMap(),
      );

      // Synchronize global objectives after rollup (required for cross-activity preconditions)
      if (this.overallSequencingProcess) {
        this.overallSequencingProcess.synchronizeGlobalObjectives();
      }

      // Update navigation validity after rollup (preconditions may have changed)
      if (this.overallSequencingProcess) {
        this.overallSequencingProcess.updateNavigationValidity();
      }

      this.fireEvent("onRollupComplete", currentActivity);

      this.log("debug", `Rollup completed for activity: ${currentActivity.id}`);
    } catch (error) {
      const errorMsg = `Error during rollup on CMI change: ${error}`;
      this.log("error", errorMsg);
      this.fireEvent("onSequencingError", errorMsg, "rollup");
    }
  }

  /**
   * Set event listeners for sequencing events
   */
  public setEventListeners(listeners: SequencingEventListeners): void {
    this.eventListeners = { ...this.eventListeners, ...listeners };
    this.log("debug", "Sequencing event listeners updated");
  }

  /**
   * Update sequencing configuration
   */
  public updateConfiguration(config: Partial<SequencingConfiguration>): void {
    this.configuration = { ...this.configuration, ...config };
    // Keep running processes on the configured time providers, so sequencing
    // and rollup rules keep reading the same clock. The sequencing process
    // holds its own copies and the navigation preview works from a snapshot;
    // the live rollup process reads the configuration (see rollupClock).
    if (this.sequencingProcess) {
      if ("now" in config) {
        // Clearing `now` returns to the system clock, as rollup does.
        this.sequencingProcess.now = config.now ?? (() => new Date());
      }
      if ("getAttemptElapsedSeconds" in config) {
        this.sequencingProcess.getAttemptElapsedSecondsHook = config.getAttemptElapsedSeconds;
      }
    }
    if (this.navigationPreviewConfiguration) {
      this.navigationPreviewConfiguration = this.configuration;
    }
    this.log("debug", "Sequencing configuration updated");
  }

  /**
   * Get the current sequencing state
   */
  public getSequencingState(): {
    isInitialized: boolean;
    isActive: boolean;
    currentActivity: Activity | null;
    rootActivity: Activity | null;
    lastSequencingResult: SequencingResult | null;
  } {
    return {
      isInitialized: this.isInitialized,
      isActive: this.isSequencingActive,
      currentActivity: this.sequencing.getCurrentActivity(),
      rootActivity: this.sequencing.getRootActivity(),
      lastSequencingResult: this.lastSequencingResult,
    };
  }

  /**
   * Get the overall sequencing process instance
   * @return {OverallSequencingProcess | null} The overall sequencing process or null if not initialized
   */
  public getOverallSequencingProcess(): OverallSequencingProcess | null {
    return this.overallSequencingProcess;
  }

  public refreshNavigationValidity(): void {
    // Delivery already schedules a refresh that ignores the previous SCO's runtime data.
    if (!this.isDeliveryInProgress()) {
      this.overallSequencingProcess?.updateNavigationValidity();
    }
  }

  /**
   * Check if content delivery is currently in progress
   * Used to prevent re-entrant termination requests during delivery
   * @return {boolean} True if delivery is in progress
   */
  public isDeliveryInProgress(): boolean {
    return (
      this.deliveryNotificationsInProgress ||
      (this.overallSequencingProcess?.isDeliveryInProgress() ?? false)
    );
  }

  // Private helper methods

  /**
   * Set up watchers for CMI value changes
   */
  private setupCMIChangeWatchers(): void {
    // We'll hook into the setter methods to detect changes
    // This would typically be done by modifying the CMI setters
    // For now, we'll track changes when values are set
  }

  /**
   * Initialize CMI tracking by storing current values
   */
  private initializeCMITracking(): void {
    // Store initial CMI values for change detection
    this.lastCMIValues.set("cmi.completion_status", this.cmi.completion_status);
    this.lastCMIValues.set("cmi.success_status", this.cmi.success_status);
    this.lastCMIValues.set("cmi.progress_measure", this.cmi.progress_measure);

    if (this.cmi.score) {
      this.lastCMIValues.set("cmi.score.scaled", this.cmi.score.scaled);
      this.lastCMIValues.set("cmi.score.raw", this.cmi.score.raw);
    }
  }

  /**
   * Check if sequencing should auto-start
   */
  private shouldAutoStartSequencing(): boolean {
    // Auto-start if we have a root activity and no current activity
    return !!(this.sequencing.activityTree.root && !this.sequencing.getCurrentActivity());
  }

  /**
   * Start automatic sequencing
   */
  private startSequencing(): void {
    if (!this.overallSequencingProcess) {
      return;
    }

    try {
      // Process a "start" navigation request to begin sequencing
      const startResult = this.processNavigationRequest("start");
      if (startResult) {
        this.isSequencingActive = true;
        this.log("info", "Automatic sequencing started");
      }
    } catch (error) {
      this.log("error", `Failed to start automatic sequencing: ${error}`);
    }
  }

  /**
   * End sequencing session
   */
  private endSequencing(): void {
    this.isSequencingActive = false;
    this.activityDeliveryService.reset();
  }

  /**
   * Trigger final rollup on termination
   */
  private triggerFinalRollup(): void {
    try {
      const currentActivity = this.sequencing.getCurrentActivity();
      if (currentActivity) {
        // Update activity with final CMI values
        this.updateActivityFromCMI(currentActivity);

        // Trigger rollup
        this.rollupProcess.overallRollupProcess(
          currentActivity,
          this.overallSequencingProcess?.getGlobalObjectiveMap(),
        );

        // Synchronize global objectives after final rollup
        if (this.overallSequencingProcess) {
          this.overallSequencingProcess.synchronizeGlobalObjectives();
        }

        this.log("info", "Final rollup completed");
      }
    } catch (error) {
      this.log("error", `Error during final rollup: ${error}`);
    }
  }

  /**
   * Update activity properties from current CMI values
   *
   * @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - current CMI values update activity objective state
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max scores are available to objective write maps
   */
  private updateActivityFromCMI(activity: Activity): void {
    // Update progress measure
    let hasProgressMeasure = false;
    if (this.cmi.progress_measure !== "") {
      const progressMeasure = parseFloat(this.cmi.progress_measure);
      if (!isNaN(progressMeasure)) {
        hasProgressMeasure = true;
        activity.progressMeasure = progressMeasure;
        activity.progressMeasureStatus = true;
        activity.attemptCompletionAmount = progressMeasure;
        activity.attemptCompletionAmountStatus = true;
      }
    }

    if (!hasProgressMeasure) {
      activity.attemptCompletionAmountStatus = false;
    }

    // Update completion status
    if (activity.completedByMeasure) {
      const completionStatus = evaluateCompletionStatusFromThreshold({
        completionThreshold: activity.minProgressMeasure,
        progressMeasure: this.cmi.progress_measure,
        storedCompletionStatus: CompletionStatus.UNKNOWN,
      });

      activity.completionStatus = completionStatus as
        "completed" | "incomplete" | "not attempted" | "unknown";
      activity.attemptProgressStatus = completionStatus !== CompletionStatus.UNKNOWN;
    } else if (this.cmi.completion_status !== "unknown") {
      activity.completionStatus = this.cmi.completion_status as
        "completed" | "incomplete" | "not attempted" | "unknown";
      // Mark that content has set completion status
      activity.attemptProgressStatus = true;
    }

    const satisfiedByMeasure = activity.primaryObjective?.satisfiedByMeasure === true;

    // Update success status. A measure-controlled objective ignores direct success status.
    if (!satisfiedByMeasure && this.cmi.success_status !== "unknown") {
      activity.successStatus = this.cmi.success_status as "passed" | "failed" | "unknown";
      activity.objectiveSatisfiedStatus = this.cmi.success_status === "passed";
      // Mark that content has set objective satisfaction status. Objective
      // Measure Status remains independent unless score data is present.
      if (activity.primaryObjective) {
        activity.primaryObjective.progressStatus = true;
      }
    }

    // Update score information
    // @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - scaled score updates
    // the objective normalized measure for sequencing.
    if (this.cmi.score && this.cmi.score.scaled !== "") {
      const scaledScore = parseFloat(this.cmi.score.scaled);
      if (!isNaN(scaledScore)) {
        activity.objectiveNormalizedMeasure = scaledScore;
        activity.objectiveMeasureStatus = true;
        if (satisfiedByMeasure) {
          // @spec SCORM 2004 4th Ed. SN 3.10 Objective Description - the
          // default minimum normalized measure is 1.0 when none is declared.
          const threshold = activity.primaryObjective?.minNormalizedMeasure ?? 1.0;
          activity.objectiveSatisfiedStatus = scaledScore >= threshold;
          activity.objectiveSatisfiedStatusKnown = true;
          activity.successStatus =
            scaledScore >= threshold ? SuccessStatus.PASSED : SuccessStatus.FAILED;
        }
        // @spec SCORM 2004 4th Ed. SN 3.10 Objective Description - Objective
        // Measure Status and Objective Progress Status are independent unless
        // satisfaction is explicitly determined by measure.
      }
    }

    if (activity.primaryObjective && this.cmi.score) {
      // @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max
      // score maps use their own field-level known state.
      if (this.cmi.score.raw !== "") {
        activity.primaryObjective.rawScore = this.cmi.score.raw;
      }
      if (this.cmi.score.min !== "") {
        activity.primaryObjective.minScore = this.cmi.score.min;
      }
      if (this.cmi.score.max !== "") {
        activity.primaryObjective.maxScore = this.cmi.score.max;
      }
    }

    // Sync primary objective with activity state for global objective mapping
    if (activity.primaryObjective) {
      activity.primaryObjective.updateFromActivity(activity);
    }
  }

  /**
   * Get CMI data for RTE data transfer to activity state
   * This method provides all CMI data to the sequencing process for transfer
   * @return {Object} - CMI data formatted for transfer
   */
  private getCMIDataForTransfer(): any {
    const reportedScoreFields = ["scaled", "raw", "min", "max"].filter(
      (field) => this.configuration.wasCMIElementSetByContent?.(`cmi.score.${field}`) === true,
    );
    const cmiData: any = {
      completion_status: this.cmi.completion_status,
      completion_status_was_set:
        this.configuration.wasCMIElementSetByContent?.("cmi.completion_status") === true,
      success_status: this.cmi.success_status,
      // @spec SCORM 2004 4th Ed. SN 3.13.3 - auto-satisfaction applies only
      // when content did not communicate primary-objective success information.
      success_status_was_set:
        this.configuration.wasCMIElementSetByContent?.("cmi.success_status") === true,
      // @spec SCORM 2004 4th Ed. TR OB-03b / SN UP.4 - a SCO-provided
      // primary score is objective information for the End Attempt process.
      score_was_set: reportedScoreFields.length > 0,
      reportedScoreFields,
      progress_measure: this.cmi.progress_measure,
      progress_measure_was_set:
        this.configuration.wasCMIElementSetByContent?.("cmi.progress_measure") === true,
      score: {
        scaled: this.cmi.score?.scaled || "",
        raw: this.cmi.score?.raw || "",
        min: this.cmi.score?.min || "",
        max: this.cmi.score?.max || "",
      },
      objectives: [],
    };

    // Transfer all CMI objectives
    if (this.cmi.objectives && this.cmi.objectives.childArray) {
      for (const [objectiveIndex, baseCmiObj] of this.cmi.objectives.childArray.entries()) {
        const cmiObjective = baseCmiObj as CMIObjectivesObject;
        if (cmiObjective.id) {
          cmiData.objectives.push({
            id: cmiObjective.id,
            success_status: cmiObjective.success_status,
            // @spec SCORM 2004 4th Ed. RTE 4.2.17 - distinguish launch-time
            // unknown from a SCO explicitly replacing objective satisfaction with unknown.
            success_status_was_set:
              this.configuration.wasCMIElementSetByContent?.(
                `cmi.objectives.${objectiveIndex}.success_status`,
              ) === true,
            score_was_set: ["scaled", "raw", "min", "max"].some(
              (field) =>
                this.configuration.wasCMIElementSetByContent?.(
                  `cmi.objectives.${objectiveIndex}.score.${field}`,
                ) === true,
            ),
            completion_status: cmiObjective.completion_status,
            // @spec SCORM 2004 4th Ed. RTE 4.2.17 - distinguish launch-time
            // initialization from a SCO's explicit objective status write.
            completion_status_was_set:
              this.configuration.wasCMIElementSetByContent?.(
                `cmi.objectives.${objectiveIndex}.completion_status`,
              ) === true,
            progress_measure: cmiObjective.progress_measure,
            progress_measure_was_set:
              this.configuration.wasCMIElementSetByContent?.(
                `cmi.objectives.${objectiveIndex}.progress_measure`,
              ) === true,
            score: {
              scaled: cmiObjective.score?.scaled || "",
              raw: cmiObjective.score?.raw || "",
              min: cmiObjective.score?.min || "",
              max: cmiObjective.score?.max || "",
            },
          });
        }
      }
    }

    return cmiData;
  }

  /**
   * Parse navigation request string to NavigationRequestType
   */
  private parseNavigationRequest(request: string): NavigationRequestType | null {
    // Normalize SCORM nav request tokens (e.g., _continue, _previous)
    let normalizedRequest = request;
    if (normalizedRequest.startsWith("_") && normalizedRequest !== "_none_") {
      normalizedRequest = normalizedRequest.substring(1);
    }

    // Handle choice and jump with targets
    if (request.includes("choice")) {
      return NavigationRequestType.CHOICE;
    }
    if (request.includes("jump")) {
      return NavigationRequestType.JUMP;
    }

    // Handle standard navigation requests
    switch (normalizedRequest) {
      case "start":
        return NavigationRequestType.START;
      case "resumeAll":
        return NavigationRequestType.RESUME_ALL;
      case "continue":
        return NavigationRequestType.CONTINUE;
      case "previous":
        return NavigationRequestType.PREVIOUS;
      case "exit":
        return NavigationRequestType.EXIT;
      case "exitAll":
        return NavigationRequestType.EXIT_ALL;
      case "abandon":
        return NavigationRequestType.ABANDON;
      case "abandonAll":
        return NavigationRequestType.ABANDON_ALL;
      case "suspendAll":
        return NavigationRequestType.SUSPEND_ALL;
      case "_none_":
        return NavigationRequestType.NOT_VALID;
      default:
        return null;
    }
  }

  /**
   * Handle activity delivery event
   */
  private handleActivityDelivery(activity: Activity): void {
    this.log("info", `Activity delivered: ${activity.id} - ${activity.title}`);
    this.fireEvent("onActivityDelivery", activity);
  }

  /**
   * Handle activity unload event
   */
  private handleActivityUnload(activity: Activity): void {
    this.log("info", `Activity unloaded: ${activity.id} - ${activity.title}`);
    this.fireEvent("onActivityUnload", activity);
  }

  /**
   * Handle sequencing completion event
   */
  private handleSequencingComplete(result: SequencingResult): void {
    this.log("debug", "Sequencing completed", result);
  }

  /**
   * Handle sequencing error event
   */
  private handleSequencingError(error: string): void {
    this.log("error", `Sequencing error: ${error}`);
    this.fireEvent("onSequencingError", error, "sequencing");
  }

  /**
   * Fire an event to registered listeners with enhanced error handling
   */
  private fireEvent(eventType: keyof SequencingEventListeners, ...args: any[]): void {
    if (!this.configuration.enableEventSystem) {
      return;
    }

    // Only fire debug event for non-debug events to prevent recursion
    if (eventType !== "onSequencingDebug") {
      this.fireDebugEvent(`${eventType} fired`, { eventType, argsLength: args.length });
    }

    try {
      // Fire to internal listeners first
      const listener = this.eventListeners[eventType];
      if (listener && typeof listener === "function") {
        try {
          (listener as any)(...args);
          this.log("debug", `Internal listener for ${eventType} executed successfully`);
        } catch (listenerError) {
          this.log("error", `Internal listener for ${eventType} failed: ${listenerError}`);
          // Don't let listener errors stop event propagation
        }
      }

      // Fire through the event service for broader integration
      try {
        this.eventService.processListeners(`Sequencing.${eventType}`, args[0], ...args.slice(1));
        this.log("debug", `Event service listeners for ${eventType} processed`);
      } catch (eventServiceError) {
        // Event service might not be properly initialized in test contexts
        // This is not a critical error for sequencing functionality
        this.log("warn", `Event service failed for ${eventType}: ${eventServiceError}`);
      }

      // Fire to external global listeners if available
      try {
        if (typeof window !== "undefined" && (window as any).scormSequencingEvents) {
          const globalListeners = (window as any).scormSequencingEvents;
          if (globalListeners[eventType] && typeof globalListeners[eventType] === "function") {
            globalListeners[eventType](...args);
            this.log("debug", `Global listener for ${eventType} executed`);
          }
        }
      } catch (globalError) {
        this.log("warn", `Global listener for ${eventType} failed: ${globalError}`);
      }
    } catch (error) {
      this.log("error", `Critical error firing event ${eventType}: ${error}`);
    }
  }

  /**
   * Fire a debug event with detailed information
   */
  private fireDebugEvent(event: string, data?: any): void {
    try {
      // Direct execution to avoid recursion through fireEvent
      const listener = this.eventListeners["onSequencingDebug"];
      if (listener && typeof listener === "function") {
        listener(event, {
          timestamp: new Date().toISOString(),
          ...data,
        });
      }

      // Also fire through event service directly
      try {
        this.eventService.processListeners("Sequencing.onSequencingDebug", event, {
          timestamp: new Date().toISOString(),
          ...data,
        });
      } catch (eventServiceError) {
        // Silent fail for event service debug events
      }
    } catch (error) {
      // Silent fail for debug events to avoid recursion
      console.debug(`Debug event failed: ${error}`);
    }
  }

  /**
   * Fire activity attempt start event
   */
  public fireActivityAttemptStart(activity: Activity): void {
    this.fireEvent("onActivityAttemptStart", activity);
    this.fireDebugEvent("Activity attempt started", {
      activityId: activity.id,
      title: activity.title,
      attemptCount: activity.attemptCount,
    });
  }

  /**
   * Fire activity attempt end event
   */
  public fireActivityAttemptEnd(activity: Activity): void {
    this.fireEvent("onActivityAttemptEnd", activity);
    this.fireDebugEvent("Activity attempt ended", {
      activityId: activity.id,
      title: activity.title,
      completionStatus: activity.completionStatus,
      successStatus: activity.successStatus,
    });
  }

  /**
   * Fire limit condition check event
   */
  public fireLimitConditionCheck(activity: Activity, result: boolean): void {
    this.fireEvent("onLimitConditionCheck", activity, result);
    this.fireDebugEvent("Limit condition check", {
      activityId: activity.id,
      result,
      attemptCount: activity.attemptCount,
      attemptLimit: activity.attemptLimit,
    });
  }

  /**
   * Fire navigation validity update event
   */
  public fireNavigationValidityUpdate(validity: any): void {
    this.fireEvent("onNavigationValidityUpdate", validity);
    this.fireDebugEvent("Navigation validity updated", { validity });
  }

  /**
   * Fire sequencing state change event
   */
  public fireSequencingStateChange(state: any): void {
    this.fireEvent("onSequencingStateChange", state);
    this.fireDebugEvent("Sequencing state changed", { stateKeys: Object.keys(state) });
  }

  /**
   * Handle events from the sequencing process
   */
  private handleSequencingProcessEvent(eventType: string, data?: any): void {
    try {
      switch (eventType) {
        case "onActivityDelivery":
          // DeliveryHandler reports the selection while OP.1 is still running. Host-facing
          // delivery is emitted later by ActivityDeliveryService, after it unloads the prior SCO.
          // @spec SCORM 2004 4th Ed. SN DB.2 - the content delivery environment unloads the
          //   current activity before delivering the selected activity, with one delivery event.
          this.fireDebugEvent("Sequencing process selected activity for delivery", data);
          break;
        case "onLimitConditionCheck":
          this.fireLimitConditionCheck(data.activity, data.result);
          break;
        case "onActivityAttemptStart":
          this.fireActivityAttemptStart(data);
          break;
        case "onActivityAttemptEnd":
          this.fireActivityAttemptEnd(data);
          break;
        case "onNavigationValidityUpdate":
          this.fireNavigationValidityUpdate(data);
          break;
        case "onSequencingSessionEnd":
          this.fireEvent("onSequencingSessionEnd", data);
          break;
        default:
          // Pass through unknown events as debug events
          this.fireDebugEvent(`Sequencing process event: ${eventType}`, data);
      }
    } catch (error) {
      this.log("error", `Error handling sequencing process event ${eventType}: ${error}`);
    }
  }

  /**
   * Log message with appropriate level
   */
  private log(level: "debug" | "info" | "warn" | "error", message: string, data?: any): void {
    const logLevels = ["debug", "info", "warn", "error"];
    const configLevel = this.configuration.logLevel || "info";

    if (logLevels.indexOf(level) >= logLevels.indexOf(configLevel)) {
      switch (level) {
        case "debug":
          this.loggingService.debug(
            `[Sequencing] ${message}${data ? ` - ${JSON.stringify(data)}` : ""}`,
          );
          break;
        case "info":
          this.loggingService.info(
            `[Sequencing] ${message}${data ? ` - ${JSON.stringify(data)}` : ""}`,
          );
          break;
        case "warn":
          this.loggingService.warn(
            `[Sequencing] ${message}${data ? ` - ${JSON.stringify(data)}` : ""}`,
          );
          break;
        case "error":
          this.loggingService.error(
            `[Sequencing] ${message}${data ? ` - ${JSON.stringify(data)}` : ""}`,
          );
          break;
      }
    }
  }
}
