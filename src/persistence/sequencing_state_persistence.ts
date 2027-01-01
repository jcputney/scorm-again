import { SequencingStateMetadata, Settings } from "../types/api_types";
import { CMIObjectivesObject } from "../cmi/scorm2004/objectives";
import { ADL } from "../cmi/scorm2004/adl";
import { Sequencing } from "../cmi/scorm2004/sequencing/sequencing";
import type { Activity } from "../cmi/scorm2004/sequencing/activity";
import { GlobalObjectiveManager } from "../objectives/global_objective_manager";
import { SequencingService } from "../services/SequencingService";
import { LogLevelEnum } from "../constants/enums";

/**
 * Logging function type
 */
export type ApiLogFn = (method: string, message: string, level: number) => void;

/**
 * Check that a saved activity tree node is a complete snapshot of `activity`:
 * the same id, the tracking fields that Activity.getSuspensionState() has
 * written for every activity since suspension snapshots were added in 3.0.0,
 * and a complete snapshot of each of the activity's children in any order.
 * Selection hides children without removing them and randomization only
 * reorders them, so a real snapshot of the same course always matches.
 */
function isCompleteSuspensionSnapshot(saved: unknown, activity: Activity): boolean {
  if (typeof saved !== "object" || saved === null) return false;
  const node = saved as Record<string, unknown>;
  if (
    node.id !== activity.id ||
    typeof node.isActive !== "boolean" ||
    typeof node.isSuspended !== "boolean" ||
    typeof node.completionStatus !== "string" ||
    typeof node.successStatus !== "string" ||
    typeof node.attemptCount !== "number" ||
    !Array.isArray(node.children) ||
    node.children.length !== activity.children.length
  ) {
    return false;
  }
  const savedChildren = node.children as unknown[];
  return activity.children.every((child) =>
    isCompleteSuspensionSnapshot(
      savedChildren.find(
        (savedChild) =>
          typeof savedChild === "object" &&
          savedChild !== null &&
          (savedChild as Record<string, unknown>).id === child.id,
      ),
      child,
    ),
  );
}

/**
 * Context interface for persistence operations
 */
export interface PersistenceContext {
  getSettings: () => Settings;
  apiLog: ApiLogFn;
  adl: ADL;
  sequencing: Sequencing;
  sequencingService: SequencingService | null;
  learnerId: string;
  /** The activity whose SCO is initialized, if any. */
  getRunningActivity?: () => Activity | null;
}

/**
 * Handles persistence of SCORM 2004 sequencing state
 *
 * This class is responsible for:
 * - Saving sequencing state to persistent storage
 * - Loading sequencing state from persistent storage
 * - Serializing sequencing state to JSON
 * - Deserializing sequencing state from JSON
 * - Compressing and decompressing state data
 */
export class SequencingStatePersistence {
  private context: PersistenceContext;
  private globalObjectiveManager: GlobalObjectiveManager;
  private readonly inFlightLoads = new Map<string, Promise<boolean>>();

  constructor(context: PersistenceContext, globalObjectiveManager: GlobalObjectiveManager) {
    this.context = context;
    this.globalObjectiveManager = globalObjectiveManager;
  }

  /**
   * Save current sequencing state to persistent storage
   * @param {Partial<SequencingStateMetadata>} metadata - Optional metadata override
   * @return {Promise<boolean>} Promise resolving to success status
   */
  async saveSequencingState(metadata?: Partial<SequencingStateMetadata>): Promise<boolean> {
    const settings = this.context.getSettings();
    if (!settings.sequencingStatePersistence) {
      this.context.apiLog(
        "saveSequencingState",
        "No persistence configuration provided",
        LogLevelEnum.WARN,
      );
      return false;
    }

    try {
      const stateData = this.serializeSequencingState();
      const fullMetadata: SequencingStateMetadata = {
        learnerId: this.context.learnerId || "unknown",
        courseId: settings.courseId || "unknown",
        attemptNumber: 1,
        lastUpdated: new Date().toISOString(),
        version: settings.sequencingStatePersistence.stateVersion || "1.0",
        ...metadata,
      };

      const config = settings.sequencingStatePersistence;
      let dataToSave = stateData;

      // Compress if enabled (using simple base64 encoding for now)
      if (config.compress !== false) {
        dataToSave = this.compressStateData(stateData);
      }

      // Check size limits
      if (config.maxStateSize && dataToSave.length > config.maxStateSize) {
        throw new Error(`State size ${dataToSave.length} exceeds limit ${config.maxStateSize}`);
      }

      const success = await config.persistence.saveState(dataToSave, fullMetadata);

      if (config.debugPersistence) {
        this.context.apiLog(
          "saveSequencingState",
          `State save ${success ? "succeeded" : "failed"}: size=${dataToSave.length}`,
          success ? LogLevelEnum.INFO : LogLevelEnum.WARN,
        );
      }

      return success;
    } catch (error) {
      this.context.apiLog(
        "saveSequencingState",
        `Error saving sequencing state: ${error instanceof Error ? error.message : String(error)}`,
        LogLevelEnum.ERROR,
      );
      return false;
    }
  }

  /**
   * Load sequencing state from persistent storage
   * @param {Partial<SequencingStateMetadata>} metadata - Optional metadata override
   * @return {Promise<boolean>} Promise resolving to success status
   */
  loadSequencingState(metadata?: Partial<SequencingStateMetadata>): Promise<boolean> {
    const settings = this.context.getSettings();
    if (!settings.sequencingStatePersistence) {
      this.context.apiLog(
        "loadSequencingState",
        "No persistence configuration provided",
        LogLevelEnum.WARN,
      );
      return Promise.resolve(false);
    }
    const config = settings.sequencingStatePersistence;

    const fullMetadata: SequencingStateMetadata = {
      learnerId: this.context.learnerId || "unknown",
      courseId: settings.courseId || "unknown",
      attemptNumber: 1,
      version: config.stateVersion || "1.0",
      ...metadata,
    };
    const loadKey = JSON.stringify({
      learnerId: fullMetadata.learnerId,
      courseId: fullMetadata.courseId,
      attemptNumber: fullMetadata.attemptNumber,
      version: fullMetadata.version,
    });
    const existingLoad = this.inFlightLoads.get(loadKey);
    if (existingLoad) {
      // @spec SCORM 2004 4th Ed. SN 4.2 Tracking Model Persistence - one
      // persisted snapshot must be applied atomically. Equivalent concurrent
      // loads share the same operation so a late stale load cannot overwrite
      // runtime tracking changes made after an earlier load completed.
      return existingLoad;
    }

    const loadOperation = (async (): Promise<boolean> => {
      try {
        const stateData = await config.persistence.loadState(fullMetadata);

        if (!stateData) {
          if (config.debugPersistence) {
            this.context.apiLog(
              "loadSequencingState",
              "No sequencing state found to load",
              LogLevelEnum.INFO,
            );
          }
          return false;
        }

        // Decompress if needed
        let dataToLoad = stateData;
        if (config.compress !== false) {
          dataToLoad = this.decompressStateData(stateData);
        }

        const success = this.deserializeSequencingState(dataToLoad);

        if (config.debugPersistence) {
          this.context.apiLog(
            "loadSequencingState",
            `State load ${success ? "succeeded" : "failed"}: size=${stateData.length}`,
            success ? LogLevelEnum.INFO : LogLevelEnum.WARN,
          );
        }

        return success;
      } catch (error) {
        this.context.apiLog(
          "loadSequencingState",
          `Error loading sequencing state: ${error instanceof Error ? error.message : String(error)}`,
          LogLevelEnum.ERROR,
        );
        return false;
      }
    })();

    this.inFlightLoads.set(loadKey, loadOperation);
    void loadOperation.finally(() => {
      if (this.inFlightLoads.get(loadKey) === loadOperation) {
        this.inFlightLoads.delete(loadKey);
      }
    });
    return loadOperation;
  }

  /**
   * Serialize current sequencing state to JSON string
   * @return {string} Serialized state
   */
  serializeSequencingState(): string {
    const settings = this.context.getSettings();
    const state: any = {
      version: settings.sequencingStatePersistence?.stateVersion || "1.0",
      timestamp: new Date().toISOString(),
      sequencing: null,
      currentActivityId: null,
      globalObjectives: this.globalObjectiveManager.globalObjectives.map((obj) => obj.toJSON()),
      globalObjectiveMap: {},
      adlNavState: {
        request: this.context.adl.nav.request,
        request_valid: this.context.adl.nav.request_valid,
      },
      sharedData:
        typeof this.context.adl.captureSharedDataSnapshot === "function"
          ? this.context.adl.captureSharedDataSnapshot()
          : {},
      contentDelivered: false,
    };

    // Get sequencing state from overall sequencing process if available
    if (this.context.sequencingService) {
      const overallProcess = this.context.sequencingService.getOverallSequencingProcess();
      if (overallProcess) {
        // Use the getSequencingState method from overall_sequencing_process
        const sequencingState = overallProcess.getSequencingState();
        state.sequencing = sequencingState;
        if (typeof overallProcess.getSuspensionState === "function") {
          state.suspensionState = overallProcess.getSuspensionState();
        }
        state.contentDelivered = overallProcess.hasContentBeenDelivered();
        state.globalObjectiveMap =
          this.globalObjectiveManager.captureGlobalObjectiveSnapshot(overallProcess);
      }

      // Get current activity
      const currentActivity = this.context.sequencing.getCurrentActivity();
      if (currentActivity) {
        state.currentActivityId = currentActivity.id;
      }
    }

    if (!state.globalObjectiveMap || Object.keys(state.globalObjectiveMap).length === 0) {
      state.globalObjectiveMap = this.globalObjectiveManager.captureGlobalObjectiveSnapshot();
    }

    return JSON.stringify(state);
  }

  /**
   * Deserialize sequencing state from JSON string
   * @param {string} stateData - Serialized state data
   * @return {boolean} Success status
   */
  deserializeSequencingState(stateData: string): boolean {
    try {
      const state = JSON.parse(stateData);
      const settings = this.context.getSettings();

      // Version compatibility check
      const expectedVersion = settings.sequencingStatePersistence?.stateVersion || "1.0";
      if (state.version !== expectedVersion) {
        this.context.apiLog(
          "deserializeSequencingState",
          `State version mismatch: ${state.version} vs expected ${expectedVersion}`,
          LogLevelEnum.WARN,
        );
      }

      // If persistence stored the global objective map separately, ensure it is available to the sequencing state
      if (state.globalObjectiveMap && state.sequencing && !state.sequencing.globalObjectiveMap) {
        state.sequencing.globalObjectiveMap = state.globalObjectiveMap;
      }

      // A shared value can be withdrawn between sessions. The CMI overlay
      // below only copies known values, so clear stale flags before read maps run.
      for (const id of Object.keys(state.globalObjectiveMap || {})) {
        const entry = state.globalObjectiveMap[id];
        for (const map of [
          state.sequencing?.globalObjectiveMap,
          state.suspensionState?.globalObjectives,
        ]) {
          if (!map || !Object.prototype.hasOwnProperty.call(map, id) || !map[id]) continue;
          if (entry?.satisfiedStatusKnown === false) map[id].satisfiedStatusKnown = false;
          if (entry?.normalizedMeasureKnown === false) map[id].normalizedMeasureKnown = false;
        }
      }

      // Restore sequencing state
      let sequencingRestoreFailed = false;
      let suspensionStateApplied = false;
      const runningActivityId = this.context.getRunningActivity?.()?.id;
      if (this.context.sequencingService) {
        const overallProcess = this.context.sequencingService.getOverallSequencingProcess();
        if (overallProcess) {
          if (
            state.sequencing &&
            overallProcess.restoreSequencingState(state.sequencing) === false
          ) {
            sequencingRestoreFailed = true;
            this.context.apiLog(
              "deserializeSequencingState",
              "Failed to restore sequencing state",
              LogLevelEnum.WARN,
            );
          }

          // Complete suspension snapshots were added after the original 1.0
          // persistence envelope. Keep restoring the flattened state for old
          // snapshots, then apply the richer snapshot when it is present.
          if (
            state.suspensionState !== undefined &&
            typeof overallProcess.restoreSuspensionState === "function"
          ) {
            overallProcess.restoreSuspensionState(state.suspensionState);
            // Only a complete snapshot of this course's activity tree can stand
            // in for a rejected nested sequencing state. An empty, partial or
            // foreign tree does not count as a fallback.
            if (sequencingRestoreFailed) {
              const root = this.context.sequencing.activityTree.root;
              suspensionStateApplied =
                root !== null &&
                isCompleteSuspensionSnapshot(state.suspensionState?.activityTree, root);
            }
          }

          // The running SCO has already used its marker. Do not let older state bring it back.
          if (runningActivityId) {
            this.context.sequencing.activityTree
              .getActivity(runningActivityId)
              ?.getAllObjectives()
              .forEach((objective) => (objective.sharedSatisfactionWithdrawn = false));
          }

          // Restore content delivered flag
          if (state.sequencing && state.contentDelivered) {
            overallProcess.setContentDelivered(true);
          }
        }
      }

      // Restore global objectives.
      //
      // The sequencing global objective map wins wherever the two persisted representations
      // disagree. It is the store that mapInfo write maps update, so it always reflects the most
      // recent attempt. The _globalObjectives CMI array is only refreshed when content writes a
      // global objective id directly through SetValue, so for a package that shares objectives via
      // mapInfo it lags a generation behind. Applying the array on top would push those stale values
      // back into the map through updateGlobalObjectiveFromCMI below, silently undoing every write
      // the previous attempt made. The array still contributes any id the map does not hold.
      const restoredObjectives = new Map<string, CMIObjectivesObject>();

      if (state.globalObjectiveMap && typeof state.globalObjectiveMap === "object") {
        const objectivesFromMap = this.globalObjectiveManager.buildCMIObjectivesFromMap(
          state.globalObjectiveMap,
        );
        for (const objective of objectivesFromMap) {
          if (objective.id) {
            restoredObjectives.set(objective.id, objective);
          }
        }
      }

      if (Array.isArray(state.globalObjectives)) {
        for (const objData of state.globalObjectives) {
          const objective = this.globalObjectiveManager.buildCMIObjectiveFromJSON(objData);
          if (!objective.id) {
            continue;
          }

          const fromMap = restoredObjectives.get(objective.id);
          if (!fromMap) {
            restoredObjectives.set(objective.id, objective);
            continue;
          }

          // The map entry wins on every field it models, but it does not model description: the
          // global objective map only carries sequencing state. Carry that one field across so
          // preferring the map does not blank out a description the array still holds.
          if (!fromMap.description && objective.description) {
            fromMap.description = objective.description;
          }
        }
      }

      if (restoredObjectives.size > 0) {
        this.globalObjectiveManager.globalObjectives = Array.from(restoredObjectives.values());
        this.globalObjectiveManager.globalObjectives.forEach((objective) => {
          if (objective.id) {
            this.globalObjectiveManager.updateGlobalObjectiveFromCMI(objective.id, objective);
          }
        });
      }

      // Restore ADL nav state
      if (
        state.sharedData &&
        typeof state.sharedData === "object" &&
        typeof this.context.adl.restoreSharedDataSnapshot === "function"
      ) {
        this.context.adl.restoreSharedDataSnapshot(state.sharedData);
      }

      // Restoring the sequencing tree changes the activity whose ADL data view
      // is exposed. Rebind it before the host can initialize the restored SCO;
      // configureSharedDataMaps also preserves the initialized-vs-missing bit
      // from the restored backing snapshot.
      const restoredActivity = this.context.sequencing.getCurrentActivity();
      if (restoredActivity && typeof this.context.adl.configureSharedDataMaps === "function") {
        this.context.adl.configureSharedDataMaps(restoredActivity.sharedDataMaps);
      }

      if (state.adlNavState) {
        // @spec SCORM 2004 4th Ed. SN 5.6.6 - requests never persist across sessions.
        // Ignore the saved request so a new one written during auto-load survives.
        const requestValid = this.context.adl.nav.request_valid;
        const wasInitialized = requestValid.initialized;
        const savedValidity = state.adlNavState.request_valid || {};

        // Preserve the live object, its choice/jump helpers, and their sequencing links.
        // Initialize-time auto-loads must also restore read-only validity values.
        requestValid.reset();
        try {
          for (const key of [
            "continue",
            "previous",
            "exit",
            "exitAll",
            "abandon",
            "abandonAll",
            "suspendAll",
          ] as const) {
            requestValid[key] = savedValidity[key] ?? "unknown";
          }
          requestValid.choice = savedValidity.choice ?? {};
          requestValid.jump = savedValidity.jump ?? {};
        } finally {
          if (wasInitialized) requestValid.initialize();
        }
      }

      return !sequencingRestoreFailed || suspensionStateApplied;
    } catch (error) {
      this.context.apiLog(
        "deserializeSequencingState",
        `Error deserializing sequencing state: ${error instanceof Error ? error.message : String(error)}`,
        LogLevelEnum.ERROR,
      );
      return false;
    }
  }

  /**
   * Simple compression using base64 encoding
   * @param {string} data - Data to compress
   * @return {string} Compressed data
   */
  compressStateData(data: string): string {
    // For now, just use base64 encoding
    // In a real implementation, you might use a library like lz-string
    if (typeof btoa !== "undefined") {
      return btoa(encodeURIComponent(data));
    }
    return data;
  }

  /**
   * Simple decompression from base64
   * @param {string} data - Data to decompress
   * @return {string} Decompressed data
   */
  decompressStateData(data: string): string {
    // For now, just use base64 decoding
    // In a real implementation, you might use a library like lz-string
    if (typeof atob !== "undefined") {
      try {
        return decodeURIComponent(atob(data));
      } catch {
        return data;
      }
    }
    return data;
  }
}
