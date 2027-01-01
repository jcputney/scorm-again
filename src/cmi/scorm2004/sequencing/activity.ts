import { compareMeasure } from "./utils/compare_measure";
import { BaseCMI } from "../../common/base_cmi";
import { scorm2004_regex } from "../../../constants/regex";
import { check2004ValidFormat } from "../validation";
import { Scorm2004ValidationError } from "../../../exceptions/scorm2004_exceptions";
import { scorm2004_errors } from "../../../constants/error_codes";
import { CompletionStatus, SuccessStatus } from "../../../constants/enums";
import { SequencingControls } from "./sequencing_controls";
import { SequencingRules } from "./sequencing_rules";
import { RollupRules } from "./rollup_rules";
import { validateISO8601Duration } from "../../../utilities";
import {
  AuxiliaryResource,
  HideLmsUiItem,
  HIDE_LMS_UI_TOKENS,
} from "../../../types/sequencing_types";

export interface ObjectiveMapInfo {
  targetObjectiveID: string;
  readSatisfiedStatus?: boolean;
  readNormalizedMeasure?: boolean;
  writeSatisfiedStatus?: boolean;
  writeNormalizedMeasure?: boolean;
  readCompletionStatus?: boolean;
  writeCompletionStatus?: boolean;
  readProgressMeasure?: boolean;
  writeProgressMeasure?: boolean;
  readRawScore?: boolean;
  writeRawScore?: boolean;
  readMinScore?: boolean;
  writeMinScore?: boolean;
  readMaxScore?: boolean;
  writeMaxScore?: boolean;
  updateAttemptData?: boolean;
}

export interface SharedDataMapInfo {
  targetID: string;
  readSharedData: boolean;
  writeSharedData: boolean;
}

export interface ActivityObjectiveOptions {
  description?: string | null;
  satisfiedByMeasure?: boolean;
  minNormalizedMeasure?: number | null;
  mapInfo?: ObjectiveMapInfo[];
  isPrimary?: boolean;
}

export interface ActivityObjectiveState {
  id: string;
  satisfiedStatus: boolean;
  measureStatus: boolean;
  normalizedMeasure: number;
  rawScore: string;
  rawScoreKnown: boolean;
  minScore: string;
  minScoreKnown: boolean;
  maxScore: string;
  maxScoreKnown: boolean;
  progressMeasure: number;
  progressMeasureStatus: boolean;
  completionStatus: CompletionStatus;
  satisfiedByMeasure?: boolean;
  minNormalizedMeasure?: number | null;
  progressStatus: boolean;
  sharedSatisfactionWithdrawn?: boolean;
  mappedSatisfaction?: boolean;
  mappedMeasure?: boolean;
}

export interface ActivityObjectiveScoreState {
  rawScore?: string;
  minScore?: string;
  maxScore?: string;
}

export interface ActivityObjectiveReadState extends ActivityObjectiveScoreState {
  satisfiedStatus?: boolean;
  satisfiedStatusKnown?: boolean;
  normalizedMeasure?: number;
  normalizedMeasureKnown?: boolean;
  progressMeasure?: number;
  progressMeasureKnown?: boolean;
  completionStatus?: CompletionStatus;
}

export type ActivityObjectiveDirtyProperty =
  | "satisfiedStatus"
  | "normalizedMeasure"
  | "completionStatus"
  | "progressMeasure"
  | "rawScore"
  | "minScore"
  | "maxScore";

export type RollupConsiderationRequirement =
  "always" | "ifAttempted" | "ifNotSkipped" | "ifNotSuspended";

export interface RollupConsiderationsConfig {
  requiredForSatisfied: RollupConsiderationRequirement;
  requiredForNotSatisfied: RollupConsiderationRequirement;
  requiredForCompleted: RollupConsiderationRequirement;
  requiredForIncomplete: RollupConsiderationRequirement;
  measureSatisfactionIfActive: boolean;
}

/**
 * Snapshot of rollup status for comparison
 * Used by Overall Rollup Process (RB.1.5) to identify affected activities
 */
export interface RollupStatusSnapshot {
  measureStatus: boolean;
  normalizedMeasure: number;
  objectiveProgressStatus: boolean;
  objectiveSatisfiedStatus: boolean;
  attemptProgressStatus: boolean;
  attemptCompletionStatus: boolean;
  attemptCompletionAmount: number;
  attemptCompletionAmountStatus: boolean;
}

export class ActivityObjective {
  private _id: string;
  private _description: string | null;
  private _satisfiedByMeasure: boolean;
  private _minNormalizedMeasure: number | null;
  private _mapInfo: ObjectiveMapInfo[];
  private _isPrimary: boolean;

  private _satisfiedStatus: boolean = false;
  private _satisfiedStatusKnown: boolean = false;
  // Note: measureStatus has no dirty flag because it is not synchronized to global
  // objectives. It serves as a validity gate for other synced properties.
  private _measureStatus: boolean = false;
  private _normalizedMeasure: number = 0;
  private _rawScore: string = "";
  private _rawScoreKnown: boolean = false;
  private _minScore: string = "";
  private _minScoreKnown: boolean = false;
  private _maxScore: string = "";
  private _maxScoreKnown: boolean = false;
  private _progressMeasure: number = 0;
  private _progressMeasureStatus: boolean = false;
  private _completionStatus: CompletionStatus = CompletionStatus.UNKNOWN;
  private _progressStatus: boolean = false;

  // SN 4.2.1.7: an unknown shared value invalidates only a previous read copy.
  private _mappedSatisfaction = false;
  private _sharedSatisfactionWithdrawn = false;
  private _mappedMeasure = false;
  private _mappedProgress = false;

  // Dirty flags for tracking which properties have been modified locally
  private _satisfiedStatusDirty: boolean = false;
  private _normalizedMeasureDirty: boolean = false;
  private _completionStatusDirty: boolean = false;
  private _progressMeasureDirty: boolean = false;
  private _rawScoreDirty: boolean = false;
  private _minScoreDirty: boolean = false;
  private _maxScoreDirty: boolean = false;

  constructor(id: string, options: ActivityObjectiveOptions = {}) {
    this._id = id;
    this._description = options.description ?? null;
    this._satisfiedByMeasure = options.satisfiedByMeasure ?? false;
    this._minNormalizedMeasure = options.minNormalizedMeasure ?? null;
    this._mapInfo = options.mapInfo ? [...options.mapInfo] : [];
    this._isPrimary = options.isPrimary ?? false;
  }

  get id(): string {
    return this._id;
  }

  get description(): string | null {
    return this._description;
  }

  get satisfiedByMeasure(): boolean {
    return this._satisfiedByMeasure;
  }

  set satisfiedByMeasure(value: boolean) {
    this._satisfiedByMeasure = value;
  }

  get minNormalizedMeasure(): number | null {
    return this._minNormalizedMeasure;
  }

  set minNormalizedMeasure(value: number | null) {
    this._minNormalizedMeasure = value;
  }

  get mapInfo(): ObjectiveMapInfo[] {
    return this._mapInfo;
  }

  set mapInfo(mapInfo: ObjectiveMapInfo[]) {
    this._mapInfo = [...mapInfo];
  }

  get isPrimary(): boolean {
    return this._isPrimary;
  }

  set isPrimary(value: boolean) {
    this._isPrimary = value;
  }

  get satisfiedStatus(): boolean {
    return this._satisfiedStatus;
  }

  set satisfiedStatus(value: boolean) {
    if (this._satisfiedStatus !== value) {
      this._mappedSatisfaction = false;
      this._satisfiedStatus = value;
      this._satisfiedStatusDirty = true;
      this._satisfiedStatusKnown = true;
      this._progressStatus = true;
    }
  }

  get satisfiedStatusKnown(): boolean {
    return this._satisfiedStatusKnown;
  }

  set satisfiedStatusKnown(value: boolean) {
    if (this._satisfiedStatusKnown !== value) this._mappedSatisfaction = false;
    this._satisfiedStatusKnown = value;
  }

  // @spec SN 3.10.3 - remember which suspended values came from a read map.
  public snapshotReadMaps() {
    return {
      ...(this._mappedSatisfaction && { mappedSatisfaction: true }),
      ...(this._mappedMeasure && { mappedMeasure: true }),
      ...(this.sharedSatisfactionWithdrawn && { sharedSatisfactionWithdrawn: true }),
    };
  }

  public restoreReadMaps(state: ActivityObjectiveState): void {
    this._mappedSatisfaction = state.mappedSatisfaction ?? false;
    this._mappedMeasure = state.mappedMeasure ?? false;
    this.sharedSatisfactionWithdrawn = state.sharedSatisfactionWithdrawn ?? false;
  }

  /** Another activity set the shared status this objective was showing back to unknown. */
  get sharedSatisfactionWithdrawn(): boolean {
    return this._sharedSatisfactionWithdrawn;
  }

  set sharedSatisfactionWithdrawn(value: boolean) {
    this._sharedSatisfactionWithdrawn = value;
  }

  get measureStatus(): boolean {
    return this._measureStatus;
  }

  set measureStatus(value: boolean) {
    if (this._measureStatus !== value) this._mappedMeasure = false;
    this._measureStatus = value;
  }

  get normalizedMeasure(): number {
    return this._normalizedMeasure;
  }

  set normalizedMeasure(value: number) {
    if (this._normalizedMeasure !== value) {
      this._mappedMeasure = false;
      this._normalizedMeasure = value;
      this._normalizedMeasureDirty = true;
    }
  }

  /**
   * Return the known raw score value held for ADLSEQ objective score mapping.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw score mapInfo
   */
  get rawScore(): string {
    return this._rawScore;
  }

  /**
   * Store the RTE raw score associated with this objective.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - raw score mapInfo
   */
  set rawScore(value: string) {
    if (this._rawScore !== value) {
      this._rawScore = value;
      this._rawScoreDirty = true;
    }
    this._rawScoreKnown = value !== "";
  }

  /**
   * Return whether this objective's raw score is known.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw score known state
   */
  get rawScoreKnown(): boolean {
    return this._rawScoreKnown;
  }

  /**
   * Set whether this objective's raw score is known.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw score known state
   */
  set rawScoreKnown(value: boolean) {
    this._rawScoreKnown = value;
  }

  /**
   * Return the known minimum score value held for ADLSEQ objective score mapping.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - min score mapInfo
   */
  get minScore(): string {
    return this._minScore;
  }

  /**
   * Store the RTE minimum score associated with this objective.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - min score mapInfo
   */
  set minScore(value: string) {
    if (this._minScore !== value) {
      this._minScore = value;
      this._minScoreDirty = true;
    }
    this._minScoreKnown = value !== "";
  }

  /**
   * Return whether this objective's minimum score is known.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - min score known state
   */
  get minScoreKnown(): boolean {
    return this._minScoreKnown;
  }

  /**
   * Set whether this objective's minimum score is known.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - min score known state
   */
  set minScoreKnown(value: boolean) {
    this._minScoreKnown = value;
  }

  /**
   * Return the known maximum score value held for ADLSEQ objective score mapping.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - max score mapInfo
   */
  get maxScore(): string {
    return this._maxScore;
  }

  /**
   * Store the RTE maximum score associated with this objective.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - max score mapInfo
   */
  set maxScore(value: string) {
    if (this._maxScore !== value) {
      this._maxScore = value;
      this._maxScoreDirty = true;
    }
    this._maxScoreKnown = value !== "";
  }

  /**
   * Return whether this objective's maximum score is known.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - max score known state
   */
  get maxScoreKnown(): boolean {
    return this._maxScoreKnown;
  }

  /**
   * Set whether this objective's maximum score is known.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - max score known state
   */
  set maxScoreKnown(value: boolean) {
    this._maxScoreKnown = value;
  }

  get progressMeasure(): number {
    return this._progressMeasure;
  }

  set progressMeasure(value: number) {
    if (this._progressMeasure !== value) {
      this._mappedProgress = false;
      this._progressMeasure = value;
      this._progressMeasureDirty = true;
    }
  }

  get progressMeasureStatus(): boolean {
    return this._progressMeasureStatus;
  }

  set progressMeasureStatus(value: boolean) {
    if (this._progressMeasureStatus !== value) this._mappedProgress = false;
    this._progressMeasureStatus = value;
  }

  get completionStatus(): CompletionStatus {
    return this._completionStatus;
  }

  set completionStatus(value: CompletionStatus) {
    if (this._completionStatus !== value) {
      this._completionStatus = value;
      this._completionStatusDirty = true;
    }
  }

  get progressStatus(): boolean {
    return this._progressStatus;
  }

  set progressStatus(value: boolean) {
    this._progressStatus = value;
  }

  /**
   * Report whether a local objective field has changed since the last global write.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - write maps use known local objective data
   */
  public isDirty(property: ActivityObjectiveDirtyProperty): boolean {
    switch (property) {
      case "satisfiedStatus":
        return this._satisfiedStatusDirty;
      case "normalizedMeasure":
        return this._normalizedMeasureDirty;
      case "completionStatus":
        return this._completionStatusDirty;
      case "progressMeasure":
        return this._progressMeasureDirty;
      case "rawScore":
        return this._rawScoreDirty;
      case "minScore":
        return this._minScoreDirty;
      case "maxScore":
        return this._maxScoreDirty;
    }
  }

  /**
   * Clear a local objective dirty flag after a successful global write.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - write maps update global objective state
   */
  public clearDirty(property: ActivityObjectiveDirtyProperty): void {
    switch (property) {
      case "satisfiedStatus":
        this._satisfiedStatusDirty = false;
        break;
      case "normalizedMeasure":
        this._normalizedMeasureDirty = false;
        break;
      case "completionStatus":
        this._completionStatusDirty = false;
        break;
      case "progressMeasure":
        this._progressMeasureDirty = false;
        break;
      case "rawScore":
        this._rawScoreDirty = false;
        break;
      case "minScore":
        this._minScoreDirty = false;
        break;
      case "maxScore":
        this._maxScoreDirty = false;
        break;
    }
  }

  /**
   * Clear all write-map dirty flags for this objective.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - objective mapInfo writes are field-specific
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score mapInfo writes are field-specific
   */
  public clearAllDirty(): void {
    this._satisfiedStatusDirty = false;
    this._normalizedMeasureDirty = false;
    this._completionStatusDirty = false;
    this._progressMeasureDirty = false;
    this._rawScoreDirty = false;
    this._minScoreDirty = false;
    this._maxScoreDirty = false;
  }

  /**
   * Initialize objective values from CMI data transfer
   * Mark reported values dirty so they are written to global objectives,
   * even if the values match the current defaults (e.g., satisfiedStatus = false, normalizedMeasure = 0)
   * Note: Callers must separately set satisfiedStatusKnown based on CMI data availability.
   * @param satisfiedStatus - The satisfied status from CMI
   * @param normalizedMeasure - The normalized measure from CMI
   * @param measureStatus - Whether measure is valid
   * @param wroteStatus - Whether content supplied the status or the score that determines it
   * @param wroteMeasure - Whether content supplied the score
   *
   * @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - objective satisfaction and measure transfer
   */
  public initializeFromCMI(
    satisfiedStatus: boolean,
    normalizedMeasure: number,
    measureStatus: boolean,
    wroteStatus = true,
    wroteMeasure = true,
  ): void {
    if (wroteStatus) this._mappedSatisfaction = false;
    if (wroteMeasure) this._mappedMeasure = false;
    this._satisfiedStatus = satisfiedStatus;
    if (wroteStatus) this._satisfiedStatusDirty = true;
    this._normalizedMeasure = normalizedMeasure;
    if (wroteMeasure) this._normalizedMeasureDirty = true;
    this._measureStatus = measureStatus;
  }

  // A local result can equal the last shared value.
  markLocal(
    field: "satisfiedStatus" | "normalizedMeasure" | "progressMeasure" | "completionStatus",
  ): void {
    if (field === "completionStatus") this._completionStatusDirty = true;
    if (field === "satisfiedStatus") this._mappedSatisfaction = false;
    if (field === "normalizedMeasure") this._mappedMeasure = false;
    if (field === "progressMeasure") {
      this._mappedProgress = false;
      this._progressMeasureDirty = true;
    }
  }

  /**
   * Record a content-written unknown satisfied status for objective-map transfer.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17 / SN 3.10.3 - Objective Progress
   *   Status is independent from Objective Measure Status, and a mapped unknown
   *   satisfaction value replaces a previously known value.
   */
  public initializeUnknownSatisfiedStatusFromCMI(): void {
    this._mappedSatisfaction = false;
    this._satisfiedStatus = false;
    this._satisfiedStatusKnown = false;
    this._progressStatus = false;
    this._satisfiedStatusDirty = true;
  }

  /**
   * Record a content-written unknown completion status for objective-map transfer.
   *
   * A fresh attempt's local objective is already unknown, so the normal setter
   * cannot distinguish that default from content explicitly clearing a known
   * read-mapped value exposed through the RTE.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17 / SN 3.10.3 - an explicit
   *   objective completion status of unknown replaces mapped global state.
   */
  public initializeUnknownCompletionStatusFromCMI(): void {
    this._completionStatus = CompletionStatus.UNKNOWN;
    this._completionStatusDirty = true;
  }

  /**
   * Initialize raw/min/max objective score values from RTE data transfer.
   *
   * @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - objective score transfer
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score mapInfo writes
   */
  public initializeScoreFromCMI(score: ActivityObjectiveScoreState): void {
    if (score.rawScore !== undefined && score.rawScore !== "") {
      this._rawScore = score.rawScore;
      this._rawScoreKnown = true;
      this._rawScoreDirty = true;
    }

    if (score.minScore !== undefined && score.minScore !== "") {
      this._minScore = score.minScore;
      this._minScoreKnown = true;
      this._minScoreDirty = true;
    }

    if (score.maxScore !== undefined && score.maxScore !== "") {
      this._maxScore = score.maxScore;
      this._maxScoreKnown = true;
      this._maxScoreDirty = true;
    }
  }

  /**
   * Apply read-mapped global objective state without marking the values dirty.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - read maps provide access to global objective state
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score read maps are access-only
   */
  public applyReadMappedState(state: ActivityObjectiveReadState): void {
    if (state.satisfiedStatus !== undefined) {
      this._mappedSatisfaction = true;
      this._satisfiedStatus = state.satisfiedStatus;
      this._satisfiedStatusKnown = true;
      this._progressStatus = true;
    } else if (
      this._satisfiedByMeasure
        ? state.normalizedMeasureKnown === false && this._mappedMeasure
        : state.satisfiedStatusKnown === false && this._mappedSatisfaction
    ) {
      this._sharedSatisfactionWithdrawn = !this._satisfiedByMeasure;
      this._mappedSatisfaction = false;
      this._satisfiedStatus = false;
      this._satisfiedStatusKnown = false;
      this._progressStatus = false;
    }

    if (state.normalizedMeasure !== undefined) {
      this._mappedMeasure = true;
      this._normalizedMeasure = state.normalizedMeasure;
      this._measureStatus = true;
    } else if (state.normalizedMeasureKnown === false && this._mappedMeasure) {
      this._mappedMeasure = false;
      this._normalizedMeasure = 0;
      this._measureStatus = false;
    }

    if (state.completionStatus !== undefined) {
      this._completionStatus = state.completionStatus;
    }

    if (state.progressMeasure !== undefined) {
      this._mappedProgress = true;
      this._progressMeasure = state.progressMeasure;
      this._progressMeasureStatus = true;
    } else if (state.progressMeasureKnown === false && this._mappedProgress) {
      this._mappedProgress = false;
      this._progressMeasure = 0;
      this._progressMeasureStatus = false;
    }

    if (state.rawScore !== undefined) {
      this._rawScore = state.rawScore;
      this._rawScoreKnown = true;
    }

    if (state.minScore !== undefined) {
      this._minScore = state.minScore;
      this._minScoreKnown = true;
    }

    if (state.maxScore !== undefined) {
      this._maxScore = state.maxScore;
      this._maxScoreKnown = true;
    }
  }

  /**
   * Reset local objective state for a fresh activity attempt.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10 Objective Description - unknown objective state before tracking data exists
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score map fields are unknown until transferred or read
   */
  resetState(): void {
    this._sharedSatisfactionWithdrawn = false;
    this._mappedSatisfaction = false;
    this._mappedMeasure = false;
    this._mappedProgress = false;
    this._satisfiedStatus = false;
    this._satisfiedStatusKnown = false;
    this._measureStatus = false;
    this._normalizedMeasure = 0;
    this._rawScore = "";
    this._rawScoreKnown = false;
    this._minScore = "";
    this._minScoreKnown = false;
    this._maxScore = "";
    this._maxScoreKnown = false;
    this._progressMeasure = 0;
    this._progressMeasureStatus = false;
    this._completionStatus = CompletionStatus.UNKNOWN;
    this._progressStatus = false;
    this.clearAllDirty();
  }

  /**
   * Copy primary activity objective state back into the primary objective model.
   *
   * @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - primary objective state is available to sequencing
   */
  updateFromActivity(activity: Activity): void {
    if (this._satisfiedStatus !== activity.objectiveSatisfiedStatus) {
      this._mappedSatisfaction = false;
      this._satisfiedStatus = activity.objectiveSatisfiedStatus;
      this._satisfiedStatusDirty = true;
    }
    this.satisfiedStatusKnown = activity.objectiveSatisfiedStatusKnown;
    this.measureStatus = activity.objectiveMeasureStatus;
    if (this._normalizedMeasure !== activity.objectiveNormalizedMeasure) {
      this._mappedMeasure = false;
      this._normalizedMeasure = activity.objectiveNormalizedMeasure;
      this._normalizedMeasureDirty = true;
    }
    if (this._progressMeasure !== activity.progressMeasure) {
      this._mappedProgress = false;
      this._progressMeasure = activity.progressMeasure;
      this._progressMeasureDirty = true;
    }
    this.progressMeasureStatus = activity.progressMeasureStatus;
    if (this._completionStatus !== activity.completionStatus) {
      this._completionStatus = activity.completionStatus as CompletionStatus;
      // @spec SN-4-19: the delivery placeholder is not a completion report.
      if (activity.completionStatus !== "not attempted") this._completionStatusDirty = true;
    }
  }

  /**
   * Apply primary objective state to the owning activity for sequencing rules and rollup.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10 Objective Description - primary objective contributes activity state
   */
  applyToActivity(activity: Activity): void {
    if (!this._isPrimary) {
      return;
    }

    activity.setPrimaryObjectiveState(
      this._satisfiedStatus,
      this._measureStatus,
      this._normalizedMeasure,
      this._progressMeasure,
      this._progressMeasureStatus,
      this._completionStatus,
      this._progressStatus || this._satisfiedStatusKnown,
    );
  }
}

/**
 * Class representing a single activity in the SCORM 2004 activity tree
 */
export class Activity extends BaseCMI {
  private _id: string = "";
  private _title: string = "";
  private _children: Activity[] = [];
  private _parent: Activity | null = null;
  private _isVisible: boolean = true;
  private _isActive: boolean = false;
  private _isSuspended: boolean = false;
  // Transient delivery context. This is deliberately excluded from persisted activity state.
  private _deliveryWasResumed: boolean = false;
  private _statusHeldBack: boolean = false;
  private _isCompleted: boolean = false;
  private _completionStatus: CompletionStatus = CompletionStatus.UNKNOWN;
  private _successStatus: SuccessStatus = SuccessStatus.UNKNOWN;
  private _attemptCount: number = 0;
  private _objectiveInfoAvailableInCurrentParentAttempt: boolean = true;
  private _progressInfoAvailableInCurrentParentAttempt: boolean = true;
  private _attemptCompletionAmount: number = 0;
  private _attemptAbsoluteDuration: string = "PT0H0M0S";
  private _attemptExperiencedDuration: string = "PT0H0M0S";
  private _activityAbsoluteDuration: string = "PT0H0M0S";
  private _activityExperiencedDuration: string = "PT0H0M0S";

  // Duration tracking fields (separate from limits) - actual calculated values
  private _attemptAbsoluteDurationValue: string = "PT0H0M0S";
  private _attemptExperiencedDurationValue: string = "PT0H0M0S";
  private _activityAbsoluteDurationValue: string = "PT0H0M0S";
  private _activityExperiencedDurationValue: string = "PT0H0M0S";

  // Timestamp tracking for duration calculation
  private _activityStartTimestampUtc: string | null = null;
  private _attemptStartTimestampUtc: string | null = null;
  private _activityEndedDate: Date | null = null;

  private _objectiveSatisfiedStatus: boolean = false;
  private _objectiveSatisfiedStatusKnown: boolean = false;
  private _objectiveMeasureStatus: boolean = false;
  private _objectiveNormalizedMeasure: number = 0;
  private _scaledPassingScore: number = 1.0; // SCORM default minimum normalized measure

  // Dirty flags for tracking which activity-level objective properties have been modified locally
  private _objectiveSatisfiedStatusDirty: boolean = false;
  private _objectiveNormalizedMeasureDirty: boolean = false;
  private _objectiveMeasureStatusDirty: boolean = false;
  private _progressMeasure: number = 0;
  private _progressMeasureStatus: boolean = false;
  private _location: string = "";
  private _attemptAbsoluteStartTime: string = "";
  private _learnerPrefs: any = null;
  private _activityAttemptActive: boolean = false;
  private _isHiddenFromChoice: boolean = false;
  private _isAvailable: boolean = true;
  // The LMS settings, kept apart from the flags that selection changes.
  public configuredAvailable = true;
  public configuredHidden = false;
  private _hideLmsUi: HideLmsUiItem[] = [];
  private _auxiliaryResources: AuxiliaryResource[] = [];
  private _sharedDataMaps: SharedDataMapInfo[] = [];
  private _attemptLimit: number | null = null;
  private _attemptAbsoluteDurationLimit: string | null = null;
  private _activityAbsoluteDurationLimit: string | null = null;
  private _timeLimitAction: string | null = null;
  private _timeLimitDuration: string | null = null;
  private _beginTimeLimit: string | null = null;
  private _endTimeLimit: string | null = null;
  private _launchData: string = "";
  private _credit: string = "credit";
  private _maxTimeAllowed: string = "";
  private _completionThreshold: string = "";
  private _sequencingControls: SequencingControls;
  private _sequencingRules: SequencingRules;
  private _rollupRules: RollupRules;
  private _processedChildren: Activity[] | null = null;
  private _isNewAttempt: boolean = false;
  private _primaryObjective: ActivityObjective | null = null;
  private _objectives: ActivityObjective[] = [];
  private _rollupConsiderations: RollupConsiderationsConfig = {
    requiredForSatisfied: "always",
    requiredForNotSatisfied: "always",
    requiredForCompleted: "always",
    requiredForIncomplete: "always",
    measureSatisfactionIfActive: true,
  };
  private _wasSkipped: boolean = false;
  private _attemptProgressStatus: boolean = false;
  private _wasAutoCompleted: boolean = false;
  private _wasAutoSatisfied: boolean = false;
  private _completedByMeasure: boolean = false;
  private _minProgressMeasure: number = 1.0;
  private _progressWeight: number = 1.0;
  private _attemptCompletionAmountStatus: boolean = false;

  /**
   * Constructor for Activity
   * @param {string} id - The unique identifier for this activity
   * @param {string} title - The title of this activity
   */
  constructor(id: string = "", title: string = "") {
    super("activity");
    this._id = id;
    this._title = title;
    this._sequencingControls = new SequencingControls();
    this._sequencingRules = new SequencingRules();
    this._rollupRules = new RollupRules();
    this._primaryObjective = null;
    this._objectives = [];
  }

  /**
   * Called when the API has been initialized after the CMI has been created
   */
  override initialize() {
    super.initialize();
    // Initialize children
    for (const child of this._children) {
      child.initialize();
    }
  }

  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this._isActive = false;
    this._isSuspended = false;
    this._deliveryWasResumed = false;
    this._statusHeldBack = false;
    this._isCompleted = false;
    this._completionStatus = CompletionStatus.UNKNOWN;
    this._successStatus = SuccessStatus.UNKNOWN;
    this._attemptCount = 0;
    this._objectiveInfoAvailableInCurrentParentAttempt = true;
    this._progressInfoAvailableInCurrentParentAttempt = true;
    this._attemptCompletionAmount = 0;
    this._attemptAbsoluteDuration = "PT0H0M0S";
    this._attemptExperiencedDuration = "PT0H0M0S";
    this._activityAbsoluteDuration = "PT0H0M0S";
    this._activityExperiencedDuration = "PT0H0M0S";
    this._attemptAbsoluteDurationValue = "PT0H0M0S";
    this._attemptExperiencedDurationValue = "PT0H0M0S";
    this._activityAbsoluteDurationValue = "PT0H0M0S";
    this._activityExperiencedDurationValue = "PT0H0M0S";
    this._activityStartTimestampUtc = null;
    this._attemptStartTimestampUtc = null;
    this._activityEndedDate = null;
    this._objectiveSatisfiedStatus = false;
    this._objectiveSatisfiedStatusKnown = false;
    this._objectiveMeasureStatus = false;
    this._objectiveNormalizedMeasure = 0;
    this._progressMeasure = 0;
    this._progressMeasureStatus = false;
    this._location = "";
    this._attemptAbsoluteStartTime = "";
    this._learnerPrefs = null;
    this._activityAttemptActive = false;

    if (this._primaryObjective) {
      this._primaryObjective.resetState();
      this._primaryObjective.updateFromActivity(this);
    }

    for (const objective of this._objectives) {
      objective.resetState();
    }

    // Reset children
    for (const child of this._children) {
      child.reset();
    }

    this._wasSkipped = false;
    this._attemptProgressStatus = false;
    this._wasAutoCompleted = false;
    this._wasAutoSatisfied = false;
    this._completedByMeasure = false;
    this._minProgressMeasure = 1.0;
    this._progressWeight = 1.0;
    this._attemptCompletionAmountStatus = false;
    this.clearAllObjectiveDirty();
  }

  /**
   * Getter for id
   * @return {string}
   */
  get id(): string {
    return this._id;
  }

  /**
   * Setter for id
   * @param {string} id
   */
  set id(id: string) {
    if (check2004ValidFormat(this._cmi_element + ".id", id, scorm2004_regex.CMILongIdentifier)) {
      this._id = id;
    }
  }

  /**
   * Getter for title
   * @return {string}
   */
  get title(): string {
    return this._title;
  }

  /**
   * Setter for title
   * @param {string} title
   */
  set title(title: string) {
    if (
      check2004ValidFormat(this._cmi_element + ".title", title, scorm2004_regex.CMILangString250)
    ) {
      this._title = title;
    }
  }

  /**
   * Getter for children
   * @return {Activity[]}
   */
  get children(): Activity[] {
    return this._children;
  }

  /**
   * Add a child activity to this activity
   * @param {Activity} child - The child activity to add
   */
  addChild(child: Activity): void {
    // noinspection SuspiciousTypeOfGuard
    if (!(child instanceof Activity)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".children",
        scorm2004_errors.TYPE_MISMATCH as number,
      );
    }
    child._parent = this;
    this._children.push(child);
  }

  /**
   * Reorder child activities based on provided identifier order
   * @param {string[]} order - Ordered list of child activity IDs
   */
  setChildOrder(order: string[]): void {
    if (order.length === 0) {
      return;
    }

    const childMap = new Map(this._children.map((child) => [child.id, child] as const));
    const reordered: Activity[] = [];

    for (const id of order) {
      const child = childMap.get(id);
      if (child) {
        reordered.push(child);
        childMap.delete(id);
      }
    }

    if (childMap.size > 0) {
      for (const child of this._children) {
        if (childMap.has(child.id)) {
          reordered.push(child);
          childMap.delete(child.id);
        }
      }
    }

    if (reordered.length === this._children.length) {
      this._children.splice(0, this._children.length, ...reordered);
    }
  }

  /**
   * Remove a child activity from this activity
   * @param {Activity} child - The child activity to remove
   * @return {boolean} - True if the child was removed, false otherwise
   */
  removeChild(child: Activity): boolean {
    const index = this._children.indexOf(child);
    if (index !== -1) {
      this._children.splice(index, 1);
      child._parent = null;
      return true;
    }
    return false;
  }

  /**
   * Getter for parent
   * @return {Activity | null}
   */
  get parent(): Activity | null {
    return this._parent;
  }

  /**
   * Getter for isVisible
   * @return {boolean}
   */
  get isVisible(): boolean {
    return this._isVisible;
  }

  /**
   * Setter for isVisible
   * @param {boolean} isVisible
   */
  set isVisible(isVisible: boolean) {
    this._isVisible = isVisible;
  }

  /**
   * Getter for isActive
   * @return {boolean}
   */
  get isActive(): boolean {
    return this._isActive;
  }

  /**
   * Setter for isActive
   * @param {boolean} isActive
   */
  set isActive(isActive: boolean) {
    this._isActive = isActive;
  }

  /**
   * Getter for isSuspended
   * @return {boolean}
   */
  get isSuspended(): boolean {
    return this._isSuspended;
  }

  /**
   * Setter for isSuspended
   * @param {boolean} isSuspended
   */
  set isSuspended(isSuspended: boolean) {
    this._isSuspended = isSuspended;
  }

  /** Whether the current delivery resumed this activity's suspended attempt. */
  get deliveryWasResumed(): boolean {
    return this._deliveryWasResumed;
  }

  set deliveryWasResumed(deliveryWasResumed: boolean) {
    this._deliveryWasResumed = deliveryWasResumed;
  }

  /** Whether Suspend All left a status that depends on the score unpublished until the attempt ends. */
  get statusHeldBack(): boolean {
    return this._statusHeldBack;
  }

  set statusHeldBack(statusHeldBack: boolean) {
    this._statusHeldBack = statusHeldBack;
  }

  /**
   * Getter for isCompleted
   * @return {boolean}
   */
  get isCompleted(): boolean {
    return this._isCompleted;
  }

  /**
   * Setter for isCompleted
   * @param {boolean} isCompleted
   */
  set isCompleted(isCompleted: boolean) {
    this._isCompleted = isCompleted;
    // Update completion status based on boolean value
    if (isCompleted) {
      this._completionStatus = CompletionStatus.COMPLETED;
    } else {
      this._completionStatus = CompletionStatus.INCOMPLETE;
    }
  }

  /**
   * Getter for completionStatus
   * @return {CompletionStatus}
   */
  get completionStatus(): CompletionStatus {
    return this._completionStatus;
  }

  /**
   * Setter for completionStatus
   * @param {CompletionStatus} completionStatus
   */
  set completionStatus(completionStatus: CompletionStatus) {
    this._completionStatus = completionStatus;
    this._isCompleted = completionStatus === CompletionStatus.COMPLETED;
    this.updatePrimaryObjectiveFromActivity();
  }

  /**
   * Getter for successStatus
   * @return {SuccessStatus}
   */
  get successStatus(): SuccessStatus {
    return this._successStatus;
  }

  /**
   * Setter for successStatus
   * @param {SuccessStatus} successStatus
   */
  set successStatus(successStatus: SuccessStatus) {
    this._successStatus = successStatus;
  }

  /**
   * Getter for attemptCount
   * @return {number}
   */
  get attemptCount(): number {
    return this._attemptCount;
  }

  /**
   * Setter for attemptCount
   * @param {number} value
   */
  set attemptCount(value: number) {
    this._attemptCount = value;
  }

  /**
   * Whether this activity's objective tracking belongs to its parent's current attempt.
   *
   * @spec SCORM 2004 SN 4th Ed. SM.1 useCurrentAttemptObjectiveInfo
   */
  get objectiveInfoAvailableInCurrentParentAttempt(): boolean {
    return this._objectiveInfoAvailableInCurrentParentAttempt;
  }

  set objectiveInfoAvailableInCurrentParentAttempt(value: boolean) {
    this._objectiveInfoAvailableInCurrentParentAttempt = value;
  }

  /**
   * Whether this activity's progress tracking belongs to its parent's current attempt.
   *
   * @spec SCORM 2004 SN 4th Ed. SM.1 useCurrentAttemptProgressInfo
   */
  get progressInfoAvailableInCurrentParentAttempt(): boolean {
    return this._progressInfoAvailableInCurrentParentAttempt;
  }

  set progressInfoAvailableInCurrentParentAttempt(value: boolean) {
    this._progressInfoAvailableInCurrentParentAttempt = value;
  }

  /**
   * Getter for attemptCompletionAmount
   * @return {number}
   */
  get attemptCompletionAmount(): number {
    return this._attemptCompletionAmount;
  }

  /**
   * Setter for attemptCompletionAmount
   * @param {number} value
   */
  set attemptCompletionAmount(value: number) {
    this._attemptCompletionAmount = value;
  }

  /**
   * Increment the attempt count
   */
  incrementAttemptCount(): void {
    this._attemptCount++;
    this._isNewAttempt = true;
    // Reset processed children on new attempt if needed
    const controls = this._sequencingControls;
    if (
      controls.selectionTiming === "onEachNewAttempt" ||
      controls.randomizationTiming === "onEachNewAttempt"
    ) {
      this._processedChildren = null;
    }
  }

  /**
   * Initialize the objective progress information for a new activity attempt.
   * Activity progress information, such as the cumulative attempt count, is retained.
   *
   * @spec SCORM 2004 SN 4th Ed. DB.2 step 5.1.1.2.2
   * @spec SCORM 2004 SN 4th Ed. TM.1.1
   */
  initializeObjectiveProgressForNewAttempt(): void {
    this._objectiveSatisfiedStatus = false;
    this._objectiveSatisfiedStatusKnown = false;
    this._objectiveMeasureStatus = false;
    this._objectiveNormalizedMeasure = 0;
    this._successStatus = SuccessStatus.UNKNOWN;

    this._primaryObjective?.resetState();
    for (const objective of this._objectives) {
      objective.resetState();
    }

    this.clearAllObjectiveDirty();
  }

  /**
   * Initialize the attempt progress information for a new activity attempt.
   * Definition-model controls and cumulative activity duration remain unchanged.
   *
   * @spec SCORM 2004 SN 4th Ed. DB.2 step 5.1.1.2.2
   * @spec SCORM 2004 SN 4th Ed. TM.1.2.2
   */
  initializeAttemptProgressForNewAttempt(): void {
    this._isCompleted = false;
    this._completionStatus = CompletionStatus.UNKNOWN;
    this._attemptCompletionAmount = 0;
    this._attemptCompletionAmountStatus = false;
    this._attemptProgressStatus = false;
    this._progressMeasure = 0;
    this._progressMeasureStatus = false;
    this._attemptAbsoluteDurationValue = "PT0H0M0S";
    this._attemptExperiencedDurationValue = "PT0H0M0S";
    this._attemptStartTimestampUtc = null;
    this._attemptAbsoluteStartTime = "";
    this._location = "";
    this._activityAttemptActive = false;
    this._wasSkipped = false;
    this._wasAutoCompleted = false;
    this._wasAutoSatisfied = false;
  }

  /**
   * Initialize all tracking information scoped to a new activity attempt.
   *
   * @spec SCORM 2004 SN 4th Ed. DB.2 step 5.1.1.2.2
   */
  initializeTrackingForNewAttempt(): void {
    this.initializeObjectiveProgressForNewAttempt();
    this.initializeAttemptProgressForNewAttempt();
  }

  /**
   * Getter for objectiveSatisfiedStatus
   * @return {boolean}
   */
  get objectiveSatisfiedStatus(): boolean {
    return this._objectiveSatisfiedStatus;
  }

  /**
   * Setter for objectiveSatisfiedStatus
   * @param {boolean} objectiveSatisfiedStatus
   */
  set objectiveSatisfiedStatus(objectiveSatisfiedStatus: boolean) {
    if (this._objectiveSatisfiedStatus !== objectiveSatisfiedStatus) {
      this._objectiveSatisfiedStatus = objectiveSatisfiedStatus;
      this._objectiveSatisfiedStatusDirty = true;
    }
    this._objectiveSatisfiedStatusKnown = true; // Mark as known when explicitly set
    // Update success status based on objective satisfaction
    if (objectiveSatisfiedStatus) {
      this._successStatus = SuccessStatus.PASSED;
    } else {
      this._successStatus = SuccessStatus.FAILED;
    }
    this.updatePrimaryObjectiveFromActivity();
  }

  /**
   * Getter for objectiveSatisfiedStatusKnown
   * Indicates whether the objective satisfied status has been explicitly set
   * @return {boolean}
   */
  get objectiveSatisfiedStatusKnown(): boolean {
    return this._objectiveSatisfiedStatusKnown;
  }

  /**
   * Setter for objectiveSatisfiedStatusKnown
   * @param {boolean} value
   */
  set objectiveSatisfiedStatusKnown(value: boolean) {
    this._objectiveSatisfiedStatusKnown = value;
  }

  /**
   * Getter for objectiveMeasureStatus
   * @return {boolean}
   */
  get objectiveMeasureStatus(): boolean {
    return this._objectiveMeasureStatus;
  }

  /**
   * Setter for objectiveMeasureStatus
   * @param {boolean} objectiveMeasureStatus
   */
  set objectiveMeasureStatus(objectiveMeasureStatus: boolean) {
    if (this._objectiveMeasureStatus !== objectiveMeasureStatus) {
      this._objectiveMeasureStatus = objectiveMeasureStatus;
      this._objectiveMeasureStatusDirty = true;
    }
    this.updatePrimaryObjectiveFromActivity();
  }

  /**
   * Getter for objectiveNormalizedMeasure
   * @return {number}
   */
  get objectiveNormalizedMeasure(): number {
    return this._objectiveNormalizedMeasure;
  }

  /**
   * Setter for objectiveNormalizedMeasure
   * @param {number} objectiveNormalizedMeasure
   */
  set objectiveNormalizedMeasure(objectiveNormalizedMeasure: number) {
    if (this._objectiveNormalizedMeasure !== objectiveNormalizedMeasure) {
      this._objectiveNormalizedMeasure = objectiveNormalizedMeasure;
      this._objectiveNormalizedMeasureDirty = true;
    }
    this.updatePrimaryObjectiveFromActivity();
  }

  /**
   * Getter for scaledPassingScore
   * @return {number}
   */
  get scaledPassingScore(): number {
    return this._scaledPassingScore;
  }

  /**
   * Setter for scaledPassingScore
   * @param {number} scaledPassingScore
   */
  set scaledPassingScore(scaledPassingScore: number) {
    if (scaledPassingScore >= -1 && scaledPassingScore <= 1) {
      this._scaledPassingScore = scaledPassingScore;
    }
  }

  /**
   * Getter for progressMeasure
   * @return {number}
   */
  get progressMeasure(): number {
    return this._progressMeasure;
  }

  /**
   * Setter for progressMeasure
   * @param {number} progressMeasure
   */
  set progressMeasure(progressMeasure: number) {
    this._progressMeasure = progressMeasure;
    this.updatePrimaryObjectiveFromActivity();
  }

  /**
   * Getter for progressMeasureStatus
   * @return {boolean}
   */
  get progressMeasureStatus(): boolean {
    return this._progressMeasureStatus;
  }

  /**
   * Setter for progressMeasureStatus
   * @param {boolean} progressMeasureStatus
   */
  set progressMeasureStatus(progressMeasureStatus: boolean) {
    this._progressMeasureStatus = progressMeasureStatus;
    this.updatePrimaryObjectiveFromActivity();
  }

  /**
   * Getter for location
   * @return {string}
   */
  get location(): string {
    return this._location;
  }

  /**
   * Setter for location
   * @param {string} location
   */
  set location(location: string) {
    this._location = location;
  }

  /**
   * Getter for attemptAbsoluteStartTime
   * @return {string}
   */
  get attemptAbsoluteStartTime(): string {
    return this._attemptAbsoluteStartTime;
  }

  /**
   * Setter for attemptAbsoluteStartTime
   * @param {string} attemptAbsoluteStartTime
   */
  set attemptAbsoluteStartTime(attemptAbsoluteStartTime: string) {
    this._attemptAbsoluteStartTime = attemptAbsoluteStartTime;
  }

  /**
   * Getter for learnerPrefs
   * @return {any}
   */
  get learnerPrefs(): any {
    return this._learnerPrefs;
  }

  /**
   * Setter for learnerPrefs
   * @param {any} learnerPrefs
   */
  set learnerPrefs(learnerPrefs: any) {
    this._learnerPrefs = learnerPrefs;
  }

  /**
   * Getter for activityAttemptActive
   * @return {boolean}
   */
  get activityAttemptActive(): boolean {
    return this._activityAttemptActive;
  }

  /**
   * Setter for activityAttemptActive
   * @param {boolean} activityAttemptActive
   */
  set activityAttemptActive(activityAttemptActive: boolean) {
    this._activityAttemptActive = activityAttemptActive;
  }

  /**
   * Getter for isHiddenFromChoice
   * @return {boolean}
   */
  get isHiddenFromChoice(): boolean {
    return this._isHiddenFromChoice;
  }

  /**
   * Setter for isHiddenFromChoice
   * @param {boolean} isHiddenFromChoice
   */
  set isHiddenFromChoice(isHiddenFromChoice: boolean) {
    this._isHiddenFromChoice = isHiddenFromChoice;
  }

  /** True if the LMS switched off this activity or a cluster around it. */
  get isSwitchedOff(): boolean {
    return !this.configuredAvailable || (this.parent?.isSwitchedOff ?? false);
  }

  /**
   * Getter for isAvailable
   * @return {boolean}
   */
  get isAvailable(): boolean {
    return this._isAvailable;
  }

  /**
   * Setter for isAvailable
   * @param {boolean} isAvailable
   */
  set isAvailable(isAvailable: boolean) {
    this._isAvailable = isAvailable;
  }

  /**
   * Getter for attemptLimit
   * @return {number | null}
   */
  get attemptLimit(): number | null {
    return this._attemptLimit;
  }

  /**
   * Setter for attemptLimit
   * @param {number | null} attemptLimit
   */
  set attemptLimit(attemptLimit: number | null) {
    this._attemptLimit = attemptLimit;
  }

  /**
   * Check if attempt limit has been exceeded
   *
   * A suspended activity has an attempt in progress. Resuming it (SB.2.6 Resume All, DB.2)
   * continues that attempt rather than beginning a new one, so the attempt already counted
   * against the limit is the one being resumed and the limit is not exceeded by it.
   *
   * @spec SCORM 2004 4th Ed. SN UP.1 step 1 (Limit Conditions Check Process): a suspended
   * activity is not checked because only activities that will begin a new attempt are subject
   * to limit conditions
   * @spec SCORM 2004 4th Ed. SN DB.2 step 5 (Content Delivery Environment Process): a
   * suspended activity's attempt count is not incremented when it is delivered again
   * @return {boolean}
   */
  hasAttemptLimitExceeded(): boolean {
    if (this._attemptLimit === null) {
      return false;
    }
    if (this._isSuspended) {
      return false;
    }
    return this._attemptCount >= this._attemptLimit;
  }

  /**
   * Getter for timeLimitDuration
   * @return {string | null}
   */
  get timeLimitDuration(): string | null {
    return this._timeLimitDuration;
  }

  /**
   * Setter for timeLimitDuration
   * @param {string | null} timeLimitDuration
   */
  set timeLimitDuration(timeLimitDuration: string | null) {
    this._timeLimitDuration = timeLimitDuration;
  }

  /**
   * Getter for timeLimitAction
   * @return {string | null}
   */
  get timeLimitAction(): string | null {
    return this._timeLimitAction;
  }

  /**
   * Setter for timeLimitAction
   * @param {string | null} timeLimitAction
   */
  set timeLimitAction(timeLimitAction: string | null) {
    this._timeLimitAction = timeLimitAction;
  }

  /**
   * Getter for beginTimeLimit
   * @return {string | null}
   */
  get beginTimeLimit(): string | null {
    return this._beginTimeLimit;
  }

  /**
   * Setter for beginTimeLimit
   * @param {string | null} beginTimeLimit
   */
  set beginTimeLimit(beginTimeLimit: string | null) {
    this._beginTimeLimit = beginTimeLimit;
  }

  /**
   * Getter for endTimeLimit
   * @return {string | null}
   */
  get endTimeLimit(): string | null {
    return this._endTimeLimit;
  }

  /**
   * Setter for endTimeLimit
   * @param {string | null} endTimeLimit
   */
  set endTimeLimit(endTimeLimit: string | null) {
    this._endTimeLimit = endTimeLimit;
  }

  /**
   * Getter for attemptAbsoluteDurationLimit
   * @return {string | null}
   */
  get attemptAbsoluteDurationLimit(): string | null {
    return this._attemptAbsoluteDurationLimit;
  }

  /**
   * Setter for attemptAbsoluteDurationLimit
   * @param {string | null} attemptAbsoluteDurationLimit
   */
  set attemptAbsoluteDurationLimit(attemptAbsoluteDurationLimit: string | null) {
    if (attemptAbsoluteDurationLimit !== null) {
      if (!validateISO8601Duration(attemptAbsoluteDurationLimit, scorm2004_regex.CMITimespan)) {
        throw new Scorm2004ValidationError(
          this._cmi_element + ".attemptAbsoluteDurationLimit",
          scorm2004_errors.TYPE_MISMATCH as number,
        );
      }
    }
    this._attemptAbsoluteDurationLimit = attemptAbsoluteDurationLimit;
  }

  /**
   * Getter for attemptExperiencedDuration
   * @return {string}
   */
  get attemptExperiencedDuration(): string {
    return this._attemptExperiencedDuration;
  }

  /**
   * Setter for attemptExperiencedDuration
   * @param {string} attemptExperiencedDuration
   */
  set attemptExperiencedDuration(attemptExperiencedDuration: string) {
    if (!validateISO8601Duration(attemptExperiencedDuration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".attemptExperiencedDuration",
        scorm2004_errors.TYPE_MISMATCH as number,
      );
    }
    this._attemptExperiencedDuration = attemptExperiencedDuration;
  }

  /**
   * Getter for activityAbsoluteDurationLimit
   * @return {string | null}
   */
  get activityAbsoluteDurationLimit(): string | null {
    return this._activityAbsoluteDurationLimit;
  }

  /**
   * Setter for activityAbsoluteDurationLimit
   * @param {string | null} activityAbsoluteDurationLimit
   */
  set activityAbsoluteDurationLimit(activityAbsoluteDurationLimit: string | null) {
    if (activityAbsoluteDurationLimit !== null) {
      if (!validateISO8601Duration(activityAbsoluteDurationLimit, scorm2004_regex.CMITimespan)) {
        throw new Scorm2004ValidationError(
          this._cmi_element + ".activityAbsoluteDurationLimit",
          scorm2004_errors.TYPE_MISMATCH as number,
        );
      }
    }
    this._activityAbsoluteDurationLimit = activityAbsoluteDurationLimit;
  }

  /**
   * Getter for activityExperiencedDuration
   * @return {string}
   */
  get activityExperiencedDuration(): string {
    return this._activityExperiencedDuration;
  }

  /**
   * Setter for activityExperiencedDuration
   * @param {string} activityExperiencedDuration
   */
  set activityExperiencedDuration(activityExperiencedDuration: string) {
    if (!validateISO8601Duration(activityExperiencedDuration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".activityExperiencedDuration",
        scorm2004_errors.TYPE_MISMATCH as number,
      );
    }
    this._activityExperiencedDuration = activityExperiencedDuration;
  }

  /**
   * Getter for attemptAbsoluteDuration (alias for actual calculated duration)
   * @return {string}
   */
  get attemptAbsoluteDuration(): string {
    return this._attemptAbsoluteDurationValue;
  }

  /**
   * Setter for attemptAbsoluteDuration (actual calculated duration)
   * @param {string} duration
   */
  set attemptAbsoluteDuration(duration: string) {
    this.attemptAbsoluteDurationValue = duration;
  }

  /**
   * Getter for activityAbsoluteDuration (alias for actual calculated duration)
   * @return {string}
   */
  get activityAbsoluteDuration(): string {
    return this._activityAbsoluteDurationValue;
  }

  /**
   * Setter for activityAbsoluteDuration (actual calculated duration)
   * @param {string} duration
   */
  set activityAbsoluteDuration(duration: string) {
    this.activityAbsoluteDurationValue = duration;
  }

  /**
   * Getter for attemptAbsoluteDurationValue (actual calculated duration)
   * @return {string}
   */
  get attemptAbsoluteDurationValue(): string {
    return this._attemptAbsoluteDurationValue;
  }

  /**
   * Setter for attemptAbsoluteDurationValue
   * @param {string} duration
   */
  set attemptAbsoluteDurationValue(duration: string) {
    if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".attemptAbsoluteDurationValue",
        scorm2004_errors.TYPE_MISMATCH as number,
      );
    }
    this._attemptAbsoluteDurationValue = duration;
  }

  /**
   * Getter for attemptExperiencedDurationValue (actual calculated duration)
   * @return {string}
   */
  get attemptExperiencedDurationValue(): string {
    return this._attemptExperiencedDurationValue;
  }

  /**
   * Setter for attemptExperiencedDurationValue
   * @param {string} duration
   */
  set attemptExperiencedDurationValue(duration: string) {
    if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".attemptExperiencedDurationValue",
        scorm2004_errors.TYPE_MISMATCH as number,
      );
    }
    this._attemptExperiencedDurationValue = duration;
  }

  /**
   * Getter for activityAbsoluteDurationValue (actual calculated duration)
   * @return {string}
   */
  get activityAbsoluteDurationValue(): string {
    return this._activityAbsoluteDurationValue;
  }

  /**
   * Setter for activityAbsoluteDurationValue
   * @param {string} duration
   */
  set activityAbsoluteDurationValue(duration: string) {
    if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".activityAbsoluteDurationValue",
        scorm2004_errors.TYPE_MISMATCH as number,
      );
    }
    this._activityAbsoluteDurationValue = duration;
  }

  /**
   * Getter for activityExperiencedDurationValue (actual calculated duration)
   * @return {string}
   */
  get activityExperiencedDurationValue(): string {
    return this._activityExperiencedDurationValue;
  }

  /**
   * Setter for activityExperiencedDurationValue
   * @param {string} duration
   */
  set activityExperiencedDurationValue(duration: string) {
    if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".activityExperiencedDurationValue",
        scorm2004_errors.TYPE_MISMATCH as number,
      );
    }
    this._activityExperiencedDurationValue = duration;
  }

  /**
   * Getter for activityStartTimestampUtc
   * @return {string | null}
   */
  get activityStartTimestampUtc(): string | null {
    return this._activityStartTimestampUtc;
  }

  /**
   * Setter for activityStartTimestampUtc
   * @param {string | null} timestamp
   */
  set activityStartTimestampUtc(timestamp: string | null) {
    this._activityStartTimestampUtc = timestamp;
  }

  /**
   * Getter for attemptStartTimestampUtc
   * @return {string | null}
   */
  get attemptStartTimestampUtc(): string | null {
    return this._attemptStartTimestampUtc;
  }

  /**
   * Setter for attemptStartTimestampUtc
   * @param {string | null} timestamp
   */
  set attemptStartTimestampUtc(timestamp: string | null) {
    this._attemptStartTimestampUtc = timestamp;
  }

  /**
   * Getter for activityEndedDate
   * @return {Date | null}
   */
  get activityEndedDate(): Date | null {
    return this._activityEndedDate;
  }

  /**
   * Setter for activityEndedDate
   * @param {Date | null} date
   */
  set activityEndedDate(date: Date | null) {
    this._activityEndedDate = date;
  }

  /**
   * Getter for sequencingControls
   * @return {SequencingControls}
   */
  get sequencingControls(): SequencingControls {
    return this._sequencingControls;
  }

  /**
   * Setter for sequencingControls
   * @param {SequencingControls} sequencingControls
   */
  set sequencingControls(sequencingControls: SequencingControls) {
    this._sequencingControls = sequencingControls;
  }

  /**
   * Getter for sequencingRules
   * @return {SequencingRules}
   */
  get sequencingRules(): SequencingRules {
    return this._sequencingRules;
  }

  /**
   * Setter for sequencingRules
   * @param {SequencingRules} sequencingRules
   */
  set sequencingRules(sequencingRules: SequencingRules) {
    this._sequencingRules = sequencingRules;
  }

  /**
   * Getter for rollupRules
   * @return {RollupRules}
   */
  get rollupRules(): RollupRules {
    return this._rollupRules;
  }

  /**
   * Setter for rollupRules
   * @param {RollupRules} rollupRules
   */
  set rollupRules(rollupRules: RollupRules) {
    this._rollupRules = rollupRules;
  }

  get rollupConsiderations(): RollupConsiderationsConfig {
    return { ...this._rollupConsiderations };
  }

  set rollupConsiderations(config: RollupConsiderationsConfig) {
    this._rollupConsiderations = { ...config };
  }

  applyRollupConsiderations(settings: Partial<RollupConsiderationsConfig>): void {
    this._rollupConsiderations = {
      ...this._rollupConsiderations,
      ...settings,
    };
  }

  /**
   * Individual rollup consideration getters/setters (RB.1.4.2)
   * These control when THIS activity is included in parent rollup
   */
  get requiredForSatisfied(): RollupConsiderationRequirement {
    return this._rollupConsiderations.requiredForSatisfied;
  }

  set requiredForSatisfied(value: RollupConsiderationRequirement) {
    this._rollupConsiderations.requiredForSatisfied = value;
  }

  get requiredForNotSatisfied(): RollupConsiderationRequirement {
    return this._rollupConsiderations.requiredForNotSatisfied;
  }

  set requiredForNotSatisfied(value: RollupConsiderationRequirement) {
    this._rollupConsiderations.requiredForNotSatisfied = value;
  }

  get requiredForCompleted(): RollupConsiderationRequirement {
    return this._rollupConsiderations.requiredForCompleted;
  }

  set requiredForCompleted(value: RollupConsiderationRequirement) {
    this._rollupConsiderations.requiredForCompleted = value;
  }

  get requiredForIncomplete(): RollupConsiderationRequirement {
    return this._rollupConsiderations.requiredForIncomplete;
  }

  set requiredForIncomplete(value: RollupConsiderationRequirement) {
    this._rollupConsiderations.requiredForIncomplete = value;
  }

  get wasSkipped(): boolean {
    return this._wasSkipped;
  }

  set wasSkipped(value: boolean) {
    this._wasSkipped = value;
  }

  get attemptProgressStatus(): boolean {
    return this._attemptProgressStatus;
  }

  set attemptProgressStatus(value: boolean) {
    this._attemptProgressStatus = value;
  }

  get wasAutoCompleted(): boolean {
    return this._wasAutoCompleted;
  }

  set wasAutoCompleted(value: boolean) {
    this._wasAutoCompleted = value;
  }

  get wasAutoSatisfied(): boolean {
    return this._wasAutoSatisfied;
  }

  set wasAutoSatisfied(value: boolean) {
    this._wasAutoSatisfied = value;
  }

  get completedByMeasure(): boolean {
    return this._completedByMeasure;
  }

  set completedByMeasure(value: boolean) {
    this._completedByMeasure = value;
  }

  get minProgressMeasure(): number {
    return this._minProgressMeasure;
  }

  set minProgressMeasure(value: number) {
    if (value < 0.0 || value > 1.0) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".minProgressMeasure",
        scorm2004_errors.TYPE_MISMATCH as number,
      );
    }
    this._minProgressMeasure = value;
  }

  get progressWeight(): number {
    return this._progressWeight;
  }

  set progressWeight(value: number) {
    if (value < 0.0) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".progressWeight",
        scorm2004_errors.TYPE_MISMATCH as number,
      );
    }
    this._progressWeight = value;
  }

  get attemptCompletionAmountStatus(): boolean {
    return this._attemptCompletionAmountStatus;
  }

  set attemptCompletionAmountStatus(value: boolean) {
    this._attemptCompletionAmountStatus = value;
  }

  /**
   * Getter for primary objective
   * @return {ActivityObjective | null}
   */
  get primaryObjective(): ActivityObjective | null {
    return this._primaryObjective;
  }

  /**
   * Setter for primary objective
   * @param {ActivityObjective | null} objective
   */
  set primaryObjective(objective: ActivityObjective | null) {
    this._primaryObjective = objective;
    if (this._primaryObjective) {
      this._primaryObjective.isPrimary = true;
      if (this._primaryObjective.minNormalizedMeasure !== null) {
        this._scaledPassingScore =
          this._primaryObjective.minNormalizedMeasure ?? this._scaledPassingScore;
      }
      this._primaryObjective.updateFromActivity(this);
    }
    this.syncPrimaryObjectiveCollection();
  }

  /**
   * Get additional objectives (excludes primary objective)
   * @return {ActivityObjective[]}
   */
  get objectives(): ActivityObjective[] {
    return this._objectives.filter((obj) => obj.id !== this._primaryObjective?.id);
  }

  /**
   * Replace objectives collection
   * @param {ActivityObjective[]} objectives
   */
  set objectives(objectives: ActivityObjective[]) {
    this._objectives = [...objectives];
    this.syncPrimaryObjectiveCollection();
  }

  /**
   * Add an objective
   * @param {ActivityObjective} objective
   */
  addObjective(objective: ActivityObjective): void {
    if (!this._objectives.find((obj) => obj.id === objective.id)) {
      this._objectives.push(objective);
    }
  }

  /**
   * Ensure the primary objective is represented within the objectives collection.
   */
  private syncPrimaryObjectiveCollection(): void {
    if (!this._primaryObjective) {
      this._objectives = this._objectives.filter((objective) => !objective.isPrimary);
      return;
    }

    const existingIndex = this._objectives.findIndex(
      (objective) => objective.id === this._primaryObjective?.id,
    );

    if (existingIndex >= 0) {
      this._objectives[existingIndex] = this._primaryObjective;
      return;
    }

    this._objectives = [this._primaryObjective, ...this._objectives];
  }

  /**
   * Get objective by ID
   * @param {string} objectiveId
   * @return {{ objective: ActivityObjective, isPrimary: boolean } | null}
   */
  getObjectiveById(objectiveId: string): {
    objective: ActivityObjective;
    isPrimary: boolean;
  } | null {
    if (this._primaryObjective?.id === objectiveId) {
      return { objective: this._primaryObjective, isPrimary: true };
    }
    const additional = this._objectives.find((obj) => obj.id === objectiveId);
    if (additional) {
      return { objective: additional, isPrimary: false };
    }
    return null;
  }

  /**
   * Get all objectives including primary
   * @return {ActivityObjective[]}
   */
  getAllObjectives(): ActivityObjective[] {
    const objectives: ActivityObjective[] = [];
    if (this._primaryObjective) {
      objectives.push(this._primaryObjective);
    }
    // Filter out the primary objective from _objectives to avoid duplicates
    // since syncPrimaryObjectiveCollection() adds it to _objectives
    const additionalObjectives = this._objectives.filter(
      (obj) => obj !== this._primaryObjective && obj.id !== this._primaryObjective?.id,
    );
    return objectives.concat(additionalObjectives);
  }

  /**
   * Copy only the state that objective read maps can change during rule evaluation.
   * Tree links and rule definitions remain shared and read-only in this view.
   * @spec SCORM 2004 SN 4th Ed. SB.2.2 / SB.2.9 / SM.7 - speculative reads must not change live tracking or dirty flags.
   */
  public createObjectiveEvaluationView(): Activity {
    const view: Activity = Object.assign(Object.create(Activity.prototype), this);
    const copyObjective = (objective: ActivityObjective): ActivityObjective =>
      Object.assign(Object.create(ActivityObjective.prototype), objective);
    view._primaryObjective = this._primaryObjective ? copyObjective(this._primaryObjective) : null;
    view._objectives = this._objectives.map((objective) =>
      objective === this._primaryObjective ? view._primaryObjective! : copyObjective(objective),
    );
    return view;
  }

  private updatePrimaryObjectiveFromActivity(): void {
    if (this._primaryObjective) {
      this._primaryObjective.updateFromActivity(this);
    }
  }

  public isObjectiveDirty(
    property: "satisfiedStatus" | "normalizedMeasure" | "measureStatus",
  ): boolean {
    switch (property) {
      case "satisfiedStatus":
        return this._objectiveSatisfiedStatusDirty;
      case "normalizedMeasure":
        return this._objectiveNormalizedMeasureDirty;
      case "measureStatus":
        return this._objectiveMeasureStatusDirty;
    }
  }

  public clearObjectiveDirty(
    property: "satisfiedStatus" | "normalizedMeasure" | "measureStatus",
  ): void {
    switch (property) {
      case "satisfiedStatus":
        this._objectiveSatisfiedStatusDirty = false;
        break;
      case "normalizedMeasure":
        this._objectiveNormalizedMeasureDirty = false;
        break;
      case "measureStatus":
        this._objectiveMeasureStatusDirty = false;
        break;
    }
  }

  public clearAllObjectiveDirty(): void {
    this._objectiveSatisfiedStatusDirty = false;
    this._objectiveNormalizedMeasureDirty = false;
    this._objectiveMeasureStatusDirty = false;
  }

  public setPrimaryObjectiveState(
    satisfiedStatus: boolean,
    measureStatus: boolean,
    normalizedMeasure: number,
    progressMeasure: number,
    progressMeasureStatus: boolean,
    completionStatus: CompletionStatus,
    objectiveProgressStatus: boolean = true,
  ): void {
    if (this._objectiveSatisfiedStatus !== satisfiedStatus) {
      this._objectiveSatisfiedStatus = satisfiedStatus;
      this._objectiveSatisfiedStatusDirty = true;
    }
    this._objectiveSatisfiedStatusKnown = objectiveProgressStatus;
    if (objectiveProgressStatus) {
      this._successStatus = satisfiedStatus ? SuccessStatus.PASSED : SuccessStatus.FAILED;
    }
    if (this._objectiveMeasureStatus !== measureStatus) {
      this._objectiveMeasureStatus = measureStatus;
      this._objectiveMeasureStatusDirty = true;
    }
    if (this._objectiveNormalizedMeasure !== normalizedMeasure) {
      this._objectiveNormalizedMeasure = normalizedMeasure;
      this._objectiveNormalizedMeasureDirty = true;
    }
    this._progressMeasure = progressMeasure;
    this._progressMeasureStatus = progressMeasureStatus;
    // @spec SCORM 2004 4th Ed. SN 3.14, 4.2.1.4 and RB.1.3.a - Completed By Measure
    // determines activity attempt completion, including unknown without a measure.
    // SN 3.10.3 read maps retain the independent objective completion value.
    // @spec SN UP.4 - without a known measure, an ended attempt keeps its final
    // completion through later objective-map reads. This deliberately preserves
    // CO-04c auto-completion (see test/conformance/adl/README.md).
    const retainEndedCompletion = !this.isActive && this.attemptCount > 0;
    this._completionStatus = this.completedByMeasure
      ? progressMeasureStatus
        ? compareMeasure(progressMeasure, this.minProgressMeasure) >= 0
          ? CompletionStatus.COMPLETED
          : CompletionStatus.INCOMPLETE
        : retainEndedCompletion
          ? this._completionStatus
          : CompletionStatus.UNKNOWN
      : completionStatus;
    // @spec SCORM 2004 4th Ed. SN RB.1.4 - rollup tests attempt completion.
    this._isCompleted = this._completionStatus === CompletionStatus.COMPLETED;

    if (this._primaryObjective) {
      this._primaryObjective.satisfiedStatus = satisfiedStatus;
      this._primaryObjective.measureStatus = measureStatus;
      this._primaryObjective.normalizedMeasure = normalizedMeasure;
      this._primaryObjective.progressMeasure = progressMeasure;
      this._primaryObjective.progressMeasureStatus = progressMeasureStatus;
      this._primaryObjective.completionStatus = completionStatus;
      this._primaryObjective.satisfiedStatusKnown = objectiveProgressStatus;
      this._primaryObjective.progressStatus = objectiveProgressStatus;
    }
  }

  /**
   * Snapshot objective state for sequencing persistence.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10 Objective Description - objective state persists across attempts
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score-map state persists with objective state
   */
  public getObjectiveStateSnapshot(): {
    primary: ActivityObjectiveState | null;
    objectives: ActivityObjectiveState[];
    activityCompletionStatus?: CompletionStatus;
  } {
    const primarySnapshot: ActivityObjectiveState | null = this._primaryObjective
      ? {
          id: this._primaryObjective.id,
          satisfiedStatus: this.objectiveSatisfiedStatus,
          ...this._primaryObjective.snapshotReadMaps(),
          measureStatus: this.objectiveMeasureStatus,
          normalizedMeasure: this.objectiveNormalizedMeasure,
          rawScore: this._primaryObjective.rawScore,
          rawScoreKnown: this._primaryObjective.rawScoreKnown,
          minScore: this._primaryObjective.minScore,
          minScoreKnown: this._primaryObjective.minScoreKnown,
          maxScore: this._primaryObjective.maxScore,
          maxScoreKnown: this._primaryObjective.maxScoreKnown,
          progressMeasure: this.progressMeasure ?? 0,
          progressMeasureStatus: this.progressMeasureStatus,
          progressStatus: this._primaryObjective.progressStatus,
          completionStatus: this._primaryObjective.completionStatus,
          satisfiedByMeasure: this._primaryObjective.satisfiedByMeasure,
          minNormalizedMeasure: this._primaryObjective.minNormalizedMeasure,
        }
      : null;

    const additionalSnapshots: ActivityObjectiveState[] = this._objectives.map((objective) => ({
      id: objective.id,
      satisfiedStatus: objective.satisfiedStatus,
      ...objective.snapshotReadMaps(),
      measureStatus: objective.measureStatus,
      normalizedMeasure: objective.normalizedMeasure,
      rawScore: objective.rawScore,
      rawScoreKnown: objective.rawScoreKnown,
      minScore: objective.minScore,
      minScoreKnown: objective.minScoreKnown,
      maxScore: objective.maxScore,
      maxScoreKnown: objective.maxScoreKnown,
      progressMeasure: objective.progressMeasure,
      progressMeasureStatus: objective.progressMeasureStatus,
      progressStatus: objective.progressStatus,
      completionStatus: objective.completionStatus as CompletionStatus,
      satisfiedByMeasure: objective.satisfiedByMeasure,
      minNormalizedMeasure: objective.minNormalizedMeasure,
    }));

    return {
      primary: primarySnapshot,
      objectives: additionalSnapshots,
      activityCompletionStatus: this.completionStatus,
    };
  }

  /**
   * Restore objective state from a sequencing persistence snapshot.
   *
   * Restored values are cleared of their write-map dirty flags. The snapshot is state that was
   * already written out, and it is persisted alongside the global objective map that those same
   * writes produced, so re-flagging it as locally modified is wrong: the write pass of
   * processGlobalObjectiveMapping walks every activity in the tree, and dirty restored values from
   * an earlier attempt would be written back over the global objectives just restored from the same
   * snapshot, silently rolling shared objectives back a generation.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - write mapInfo transfers only local objective data the
   *   content has modified during the current attempt
   * @spec SCORM 2004 4th Ed. SN 3.10 Objective Description - persisted objective state restores sequencing state
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - persisted score-map state restores objective score fields
   */
  public applyObjectiveStateSnapshot(snapshot: {
    primary: ActivityObjectiveState | null;
    objectives: ActivityObjectiveState[];
    activityCompletionStatus?: CompletionStatus;
  }): void {
    if (snapshot.primary) {
      const primary = this.getObjectiveById(snapshot.primary.id);
      if (primary && primary.isPrimary) {
        const state = snapshot.primary;
        primary.objective.satisfiedByMeasure =
          state.satisfiedByMeasure ?? primary.objective.satisfiedByMeasure;
        primary.objective.minNormalizedMeasure =
          state.minNormalizedMeasure !== undefined
            ? state.minNormalizedMeasure
            : primary.objective.minNormalizedMeasure;
        this.setPrimaryObjectiveState(
          state.satisfiedStatus,
          state.measureStatus,
          state.normalizedMeasure,
          state.progressMeasure,
          state.progressMeasureStatus,
          state.completionStatus,
          state.progressStatus,
        );
        // Older snapshots used the activity's completion for both values.
        // Restore the independent activity result when the snapshot includes it.
        if (snapshot.activityCompletionStatus !== undefined) {
          this._completionStatus = snapshot.activityCompletionStatus;
          this._isCompleted = this._completionStatus === CompletionStatus.COMPLETED;
        }
        this.applyObjectiveScoreSnapshot(primary.objective, state);
        primary.objective.restoreReadMaps(state);
        primary.objective.clearAllDirty();
      }
    }

    for (const state of snapshot.objectives) {
      const match = this.getObjectiveById(state.id);
      if (match && !match.isPrimary) {
        const objective = match.objective;
        objective.satisfiedStatus = state.satisfiedStatus;
        objective.measureStatus = state.measureStatus;
        objective.normalizedMeasure = state.normalizedMeasure;
        objective.progressMeasure = state.progressMeasure;
        objective.progressMeasureStatus = state.progressMeasureStatus;
        objective.completionStatus = state.completionStatus;
        this.applyObjectiveScoreSnapshot(objective, state);
        objective.satisfiedByMeasure = state.satisfiedByMeasure ?? objective.satisfiedByMeasure;
        objective.minNormalizedMeasure =
          state.minNormalizedMeasure !== undefined
            ? state.minNormalizedMeasure
            : objective.minNormalizedMeasure;
        objective.restoreReadMaps(state);
        objective.clearAllDirty();
      }
    }
  }

  /**
   * Restore known raw/min/max score fields from an objective state snapshot.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score known flags restore independently
   */
  private applyObjectiveScoreSnapshot(
    objective: ActivityObjective,
    state: ActivityObjectiveState,
  ): void {
    const scoreState: ActivityObjectiveReadState = {};

    if (state.rawScoreKnown) {
      scoreState.rawScore = state.rawScore;
    }
    if (state.minScoreKnown) {
      scoreState.minScore = state.minScore;
    }
    if (state.maxScoreKnown) {
      scoreState.maxScore = state.maxScore;
    }

    objective.applyReadMappedState(scoreState);
  }

  /**
   * Get available children with selection and randomization applied
   * @return {Activity[]}
   */
  getAvailableChildren(): Activity[] {
    // If no children, return empty array
    if (this._children.length === 0) {
      return [];
    }

    // If processed children already exist and no new attempt, return them
    if (this._processedChildren !== null) {
      return this._processedChildren;
    }

    // If no processing has been done yet, return all children
    // The sequencing process will call applySelectionAndRandomization when needed
    return this._children;
  }

  /**
   * Set the processed children (called by SelectionRandomization)
   * @param {Activity[]} processedChildren
   */
  setProcessedChildren(processedChildren: Activity[]): void {
    this._processedChildren = processedChildren;
  }

  /**
   * Reset processed children (used when configuration changes)
   */
  resetProcessedChildren(): void {
    this._processedChildren = null;
  }

  /**
   * Get whether this is a new attempt
   * @return {boolean}
   */
  get isNewAttempt(): boolean {
    return this._isNewAttempt;
  }

  /**
   * Set whether this is a new attempt
   * @param {boolean} isNewAttempt
   */
  set isNewAttempt(isNewAttempt: boolean) {
    this._isNewAttempt = isNewAttempt;
  }

  /**
   * Getter for launchData
   * @return {string}
   */
  get launchData(): string {
    return this._launchData;
  }

  /**
   * Setter for launchData
   * @param {string} launchData
   */
  set launchData(launchData: string) {
    this._launchData = launchData;
  }

  /**
   * Getter for credit
   * @return {string}
   */
  get credit(): string {
    return this._credit;
  }

  /**
   * Setter for credit
   * @param {string} credit
   */
  set credit(credit: string) {
    this._credit = credit;
  }

  /**
   * Getter for maxTimeAllowed
   * @return {string}
   */
  get maxTimeAllowed(): string {
    return this._maxTimeAllowed;
  }

  /**
   * Setter for maxTimeAllowed
   * @param {string} maxTimeAllowed
   */
  set maxTimeAllowed(maxTimeAllowed: string) {
    this._maxTimeAllowed = maxTimeAllowed;
  }

  /**
   * Getter for completionThreshold
   * @return {string}
   */
  get completionThreshold(): string {
    return this._completionThreshold;
  }

  /**
   * Setter for completionThreshold
   * @param {string} completionThreshold
   */
  set completionThreshold(completionThreshold: string) {
    this._completionThreshold = completionThreshold;
  }

  /**
   * Get suspension state for this activity and its descendants
   * Captures all state needed to restore activity tree after suspend/resume
   * @return {object} - Complete suspension state
   */
  getSuspensionState(): object {
    return {
      id: this._id,
      title: this._title,
      isVisible: this._isVisible,
      isActive: this._isActive,
      isSuspended: this._isSuspended,
      isCompleted: this._isCompleted,
      completionStatus: this._completionStatus,
      successStatus: this._successStatus,
      attemptCount: this._attemptCount,
      objectiveInfoAvailableInCurrentParentAttempt:
        this._objectiveInfoAvailableInCurrentParentAttempt,
      progressInfoAvailableInCurrentParentAttempt:
        this._progressInfoAvailableInCurrentParentAttempt,
      attemptCompletionAmount: this._attemptCompletionAmount,
      attemptAbsoluteDuration: this._attemptAbsoluteDuration,
      attemptExperiencedDuration: this._attemptExperiencedDuration,
      activityAbsoluteDuration: this._activityAbsoluteDuration,
      activityExperiencedDuration: this._activityExperiencedDuration,
      attemptAbsoluteDurationValue: this._attemptAbsoluteDurationValue,
      attemptExperiencedDurationValue: this._attemptExperiencedDurationValue,
      activityAbsoluteDurationValue: this._activityAbsoluteDurationValue,
      activityExperiencedDurationValue: this._activityExperiencedDurationValue,
      activityStartTimestampUtc: this._activityStartTimestampUtc,
      attemptStartTimestampUtc: this._attemptStartTimestampUtc,
      objectiveSatisfiedStatus: this._objectiveSatisfiedStatus,
      objectiveSatisfiedStatusKnown: this._objectiveSatisfiedStatusKnown,
      objectiveMeasureStatus: this._objectiveMeasureStatus,
      objectiveNormalizedMeasure: this._objectiveNormalizedMeasure,
      scaledPassingScore: this._scaledPassingScore,
      progressMeasure: this._progressMeasure,
      progressMeasureStatus: this._progressMeasureStatus,
      location: this._location,
      attemptAbsoluteStartTime: this._attemptAbsoluteStartTime,
      activityAttemptActive: this._activityAttemptActive,
      isHiddenFromChoice: this._isHiddenFromChoice,
      isAvailable: this._isAvailable,
      sharedDataMaps: this.sharedDataMaps,
      rollupConsiderations: { ...this._rollupConsiderations },
      wasSkipped: this._wasSkipped,
      attemptProgressStatus: this._attemptProgressStatus,
      wasAutoCompleted: this._wasAutoCompleted,
      wasAutoSatisfied: this._wasAutoSatisfied,
      completedByMeasure: this._completedByMeasure,
      minProgressMeasure: this._minProgressMeasure,
      progressWeight: this._progressWeight,
      attemptCompletionAmountStatus: this._attemptCompletionAmountStatus,
      // Selection/randomization state preservation
      processedChildren: this._processedChildren ? this._processedChildren.map((c) => c.id) : null,
      isNewAttempt: this._isNewAttempt,
      selectionCountStatus: this._sequencingControls.selectionCountStatus,
      reorderChildren: this._sequencingControls.reorderChildren,
      // Objective state preservation
      primaryObjective: this._primaryObjective
        ? {
            id: this._primaryObjective.id,
            satisfiedStatus: this._primaryObjective.satisfiedStatus,
            satisfiedStatusKnown: this._primaryObjective.satisfiedStatusKnown,
            ...this._primaryObjective.snapshotReadMaps(),
            measureStatus: this._primaryObjective.measureStatus,
            normalizedMeasure: this._primaryObjective.normalizedMeasure,
            rawScore: this._primaryObjective.rawScore,
            rawScoreKnown: this._primaryObjective.rawScoreKnown,
            minScore: this._primaryObjective.minScore,
            minScoreKnown: this._primaryObjective.minScoreKnown,
            maxScore: this._primaryObjective.maxScore,
            maxScoreKnown: this._primaryObjective.maxScoreKnown,
            progressMeasure: this._primaryObjective.progressMeasure,
            progressMeasureStatus: this._primaryObjective.progressMeasureStatus,
            completionStatus: this._primaryObjective.completionStatus,
            satisfiedByMeasure: this._primaryObjective.satisfiedByMeasure,
            minNormalizedMeasure: this._primaryObjective.minNormalizedMeasure,
            progressStatus: this._primaryObjective.progressStatus,
            mapInfo: this._primaryObjective.mapInfo,
          }
        : null,
      objectives: this._objectives.map((obj) => ({
        id: obj.id,
        satisfiedStatus: obj.satisfiedStatus,
        satisfiedStatusKnown: obj.satisfiedStatusKnown,
        ...obj.snapshotReadMaps(),
        measureStatus: obj.measureStatus,
        normalizedMeasure: obj.normalizedMeasure,
        rawScore: obj.rawScore,
        rawScoreKnown: obj.rawScoreKnown,
        minScore: obj.minScore,
        minScoreKnown: obj.minScoreKnown,
        maxScore: obj.maxScore,
        maxScoreKnown: obj.maxScoreKnown,
        progressMeasure: obj.progressMeasure,
        progressMeasureStatus: obj.progressMeasureStatus,
        completionStatus: obj.completionStatus,
        satisfiedByMeasure: obj.satisfiedByMeasure,
        minNormalizedMeasure: obj.minNormalizedMeasure,
        progressStatus: obj.progressStatus,
        mapInfo: obj.mapInfo,
      })),
      // Recursively save children state
      children: this._children.map((child) => child.getSuspensionState()),
    };
  }

  /**
   * Restore suspension state for this activity and its descendants
   * Restores all state needed to resume from suspended state
   * @param {any} state - Suspension state to restore
   */
  restoreSuspensionState(state: any): void {
    if (!state) return;

    // Restore basic activity state
    this._isVisible = state.isVisible ?? this._isVisible;
    this._isActive = state.isActive ?? this._isActive;
    this._isSuspended = state.isSuspended ?? this._isSuspended;
    this._isCompleted = state.isCompleted ?? this._isCompleted;
    this._completionStatus = state.completionStatus ?? this._completionStatus;
    this._successStatus = state.successStatus ?? this._successStatus;
    this._attemptCount = state.attemptCount ?? this._attemptCount;
    this._objectiveInfoAvailableInCurrentParentAttempt =
      state.objectiveInfoAvailableInCurrentParentAttempt ??
      this._objectiveInfoAvailableInCurrentParentAttempt;
    this._progressInfoAvailableInCurrentParentAttempt =
      state.progressInfoAvailableInCurrentParentAttempt ??
      this._progressInfoAvailableInCurrentParentAttempt;
    this._attemptCompletionAmount = state.attemptCompletionAmount ?? this._attemptCompletionAmount;
    this._attemptAbsoluteDuration = state.attemptAbsoluteDuration ?? this._attemptAbsoluteDuration;
    this._attemptExperiencedDuration =
      state.attemptExperiencedDuration ?? this._attemptExperiencedDuration;
    this._activityAbsoluteDuration =
      state.activityAbsoluteDuration ?? this._activityAbsoluteDuration;
    this._activityExperiencedDuration =
      state.activityExperiencedDuration ?? this._activityExperiencedDuration;
    this._attemptAbsoluteDurationValue =
      state.attemptAbsoluteDurationValue ?? this._attemptAbsoluteDurationValue;
    this._attemptExperiencedDurationValue =
      state.attemptExperiencedDurationValue ?? this._attemptExperiencedDurationValue;
    this._activityAbsoluteDurationValue =
      state.activityAbsoluteDurationValue ?? this._activityAbsoluteDurationValue;
    this._activityExperiencedDurationValue =
      state.activityExperiencedDurationValue ?? this._activityExperiencedDurationValue;
    this._activityStartTimestampUtc =
      state.activityStartTimestampUtc ?? this._activityStartTimestampUtc;
    this._attemptStartTimestampUtc =
      state.attemptStartTimestampUtc ?? this._attemptStartTimestampUtc;

    // Restore tracking data
    this._objectiveSatisfiedStatus =
      state.objectiveSatisfiedStatus ?? this._objectiveSatisfiedStatus;
    this._objectiveSatisfiedStatusKnown =
      state.objectiveSatisfiedStatusKnown ?? this._objectiveSatisfiedStatusKnown;
    this._objectiveMeasureStatus = state.objectiveMeasureStatus ?? this._objectiveMeasureStatus;
    this._objectiveNormalizedMeasure =
      state.objectiveNormalizedMeasure ?? this._objectiveNormalizedMeasure;
    this._scaledPassingScore = state.scaledPassingScore ?? this._scaledPassingScore;
    this._progressMeasure = state.progressMeasure ?? this._progressMeasure;
    this._progressMeasureStatus = state.progressMeasureStatus ?? this._progressMeasureStatus;
    this._location = state.location ?? this._location;
    this._attemptAbsoluteStartTime =
      state.attemptAbsoluteStartTime ?? this._attemptAbsoluteStartTime;
    this._activityAttemptActive = state.activityAttemptActive ?? this._activityAttemptActive;
    this._isHiddenFromChoice = state.isHiddenFromChoice ?? this._isHiddenFromChoice;
    this._isAvailable = state.isAvailable ?? this._isAvailable;

    // Restore rollup considerations
    if (state.rollupConsiderations) {
      this._rollupConsiderations = { ...state.rollupConsiderations };
    }

    // Restore other tracking state
    this._wasSkipped = state.wasSkipped ?? this._wasSkipped;
    this._attemptProgressStatus = state.attemptProgressStatus ?? this._attemptProgressStatus;
    this._wasAutoCompleted = state.wasAutoCompleted ?? this._wasAutoCompleted;
    this._wasAutoSatisfied = state.wasAutoSatisfied ?? this._wasAutoSatisfied;
    this._completedByMeasure = state.completedByMeasure ?? this._completedByMeasure;
    this._minProgressMeasure = state.minProgressMeasure ?? this._minProgressMeasure;
    this._progressWeight = state.progressWeight ?? this._progressWeight;
    this._attemptCompletionAmountStatus =
      state.attemptCompletionAmountStatus ?? this._attemptCompletionAmountStatus;

    // Restore selection/randomization state
    this._isNewAttempt = state.isNewAttempt ?? this._isNewAttempt;
    if (state.selectionCountStatus !== undefined) {
      this._sequencingControls.selectionCountStatus = state.selectionCountStatus;
    }
    if (state.reorderChildren !== undefined) {
      this._sequencingControls.reorderChildren = state.reorderChildren;
    }

    // Restore processedChildren - map IDs back to actual children
    if (state.processedChildren) {
      const childMap = new Map(this._children.map((c) => [c.id, c]));
      this._processedChildren = state.processedChildren
        .map((id: string) => childMap.get(id))
        .filter((c: Activity | undefined) => c !== undefined) as Activity[];
    } else {
      this._processedChildren = null;
    }

    // Restore objective state
    if (state.primaryObjective && this._primaryObjective) {
      const objective = this._primaryObjective;
      const objectiveState = state.primaryObjective;
      objective.satisfiedStatus = objectiveState.satisfiedStatus ?? objective.satisfiedStatus;
      objective.satisfiedStatusKnown =
        objectiveState.satisfiedStatusKnown ?? objective.satisfiedStatusKnown;
      objective.measureStatus = objectiveState.measureStatus ?? objective.measureStatus;
      objective.normalizedMeasure = objectiveState.normalizedMeasure ?? objective.normalizedMeasure;
      objective.progressMeasure = objectiveState.progressMeasure ?? objective.progressMeasure;
      objective.progressMeasureStatus =
        objectiveState.progressMeasureStatus ?? objective.progressMeasureStatus;
      objective.completionStatus = objectiveState.completionStatus ?? objective.completionStatus;
      objective.progressStatus = objectiveState.progressStatus ?? objective.progressStatus;
      if (objectiveState.rawScore !== undefined) {
        objective.rawScore = objectiveState.rawScore;
        objective.rawScoreKnown = objectiveState.rawScoreKnown ?? objectiveState.rawScore !== "";
      }
      if (objectiveState.minScore !== undefined) {
        objective.minScore = objectiveState.minScore;
        objective.minScoreKnown = objectiveState.minScoreKnown ?? objectiveState.minScore !== "";
      }
      if (objectiveState.maxScore !== undefined) {
        objective.maxScore = objectiveState.maxScore;
        objective.maxScoreKnown = objectiveState.maxScoreKnown ?? objectiveState.maxScore !== "";
      }
      objective.restoreReadMaps(objectiveState);
      objective.clearAllDirty();
    }

    if (state.objectives) {
      for (const objState of state.objectives) {
        const objective = this._objectives.find((o) => o.id === objState.id);
        if (objective) {
          objective.satisfiedStatus = objState.satisfiedStatus ?? objective.satisfiedStatus;
          objective.satisfiedStatusKnown =
            objState.satisfiedStatusKnown ?? objective.satisfiedStatusKnown;
          objective.measureStatus = objState.measureStatus ?? objective.measureStatus;
          objective.normalizedMeasure = objState.normalizedMeasure ?? objective.normalizedMeasure;
          objective.progressMeasure = objState.progressMeasure ?? objective.progressMeasure;
          objective.progressMeasureStatus =
            objState.progressMeasureStatus ?? objective.progressMeasureStatus;
          objective.completionStatus = objState.completionStatus ?? objective.completionStatus;
          objective.progressStatus = objState.progressStatus ?? objective.progressStatus;
          if (objState.rawScore !== undefined) {
            objective.rawScore = objState.rawScore;
            objective.rawScoreKnown = objState.rawScoreKnown ?? objState.rawScore !== "";
          }
          if (objState.minScore !== undefined) {
            objective.minScore = objState.minScore;
            objective.minScoreKnown = objState.minScoreKnown ?? objState.minScore !== "";
          }
          if (objState.maxScore !== undefined) {
            objective.maxScore = objState.maxScore;
            objective.maxScoreKnown = objState.maxScoreKnown ?? objState.maxScore !== "";
          }
          objective.restoreReadMaps(objState);
          objective.clearAllDirty();
        }
      }
    }

    // Recursively restore children state
    if (state.children && Array.isArray(state.children)) {
      this.setChildOrder(state.children.map((childState: any) => childState.id));
      for (let i = 0; i < state.children.length && i < this._children.length; i++) {
        const childState = state.children[i];
        const child = this._children.find((c) => c.id === childState.id);
        if (child) {
          child.restoreSuspensionState(childState);
        }
      }
    }
  }

  /**
   * toJSON for Activity
   * @return {object}
   */
  toJSON(): object {
    this.jsonString = true;
    const result = {
      id: this._id,
      title: this._title,
      isVisible: this._isVisible,
      isActive: this._isActive,
      isSuspended: this._isSuspended,
      isCompleted: this._isCompleted,
      completionStatus: this._completionStatus,
      successStatus: this._successStatus,
      attemptCount: this._attemptCount,
      objectiveInfoAvailableInCurrentParentAttempt:
        this._objectiveInfoAvailableInCurrentParentAttempt,
      progressInfoAvailableInCurrentParentAttempt:
        this._progressInfoAvailableInCurrentParentAttempt,
      attemptCompletionAmount: this._attemptCompletionAmount,
      attemptAbsoluteDuration: this._attemptAbsoluteDuration,
      attemptExperiencedDuration: this._attemptExperiencedDuration,
      activityAbsoluteDuration: this._activityAbsoluteDuration,
      activityExperiencedDuration: this._activityExperiencedDuration,
      objectiveSatisfiedStatus: this._objectiveSatisfiedStatus,
      objectiveSatisfiedStatusKnown: this._objectiveSatisfiedStatusKnown,
      objectiveMeasureStatus: this._objectiveMeasureStatus,
      objectiveNormalizedMeasure: this._objectiveNormalizedMeasure,
      rollupConsiderations: { ...this._rollupConsiderations },
      wasSkipped: this._wasSkipped,
      completedByMeasure: this._completedByMeasure,
      minProgressMeasure: this._minProgressMeasure,
      progressWeight: this._progressWeight,
      attemptCompletionAmountStatus: this._attemptCompletionAmountStatus,
      hideLmsUi: [...this._hideLmsUi],
      auxiliaryResources: this._auxiliaryResources.map((resource) => ({ ...resource })),
      sharedDataMaps: this.sharedDataMaps,
      children: this._children.map((child) => child.toJSON()),
    };
    this.jsonString = false;
    return result;
  }

  get auxiliaryResources(): AuxiliaryResource[] {
    return this._auxiliaryResources.map((resource) => ({ ...resource }));
  }

  /** SCORM 2004 shared-data bucket mappings for this activity. */
  get sharedDataMaps(): SharedDataMapInfo[] {
    return this._sharedDataMaps.map((map) => ({ ...map }));
  }

  set sharedDataMaps(maps: SharedDataMapInfo[]) {
    this._sharedDataMaps = (maps || [])
      .filter((map) => map && typeof map.targetID === "string" && map.targetID.length > 0)
      .map((map) => ({
        targetID: map.targetID,
        readSharedData: map.readSharedData,
        writeSharedData: map.writeSharedData,
      }));
  }

  set auxiliaryResources(resources: AuxiliaryResource[]) {
    const sanitized: AuxiliaryResource[] = [];
    const seen = new Set<string>();
    for (const resource of resources || []) {
      if (!resource) continue;
      const resourceId = typeof resource.resourceId === "string" ? resource.resourceId.trim() : "";
      const purpose = typeof resource.purpose === "string" ? resource.purpose.trim() : "";
      if (!resourceId || seen.has(resourceId)) {
        continue;
      }
      seen.add(resourceId);
      sanitized.push({ resourceId, purpose });
    }
    this._auxiliaryResources = sanitized;
  }

  addAuxiliaryResource(resource: AuxiliaryResource): void {
    this.auxiliaryResources = [...this._auxiliaryResources, resource];
  }

  /**
   * Capture current rollup status for comparison
   * Used by Overall Rollup Process (RB.1.5) to identify affected activities
   * @return {RollupStatusSnapshot} - Snapshot of current rollup-relevant status
   */
  captureRollupStatus(): RollupStatusSnapshot {
    return {
      measureStatus: this._objectiveMeasureStatus,
      normalizedMeasure: this._objectiveNormalizedMeasure,
      objectiveProgressStatus: this._objectiveSatisfiedStatusKnown,
      objectiveSatisfiedStatus: this._objectiveSatisfiedStatus,
      attemptProgressStatus: this._completionStatus !== CompletionStatus.UNKNOWN,
      attemptCompletionStatus: this._completionStatus === CompletionStatus.COMPLETED,
      attemptCompletionAmount: this._attemptCompletionAmount,
      attemptCompletionAmountStatus: this._attemptCompletionAmountStatus,
    };
  }

  /**
   * Compare two rollup status snapshots for equality
   * Uses epsilon comparison for floating point normalizedMeasure
   * @param {RollupStatusSnapshot} prior - Previous status snapshot
   * @param {RollupStatusSnapshot} current - Current status snapshot
   * @return {boolean} - True if statuses are equal (no change), false if different
   */
  static compareRollupStatus(prior: RollupStatusSnapshot, current: RollupStatusSnapshot): boolean {
    const EPSILON = 0.0001; // Floating point comparison tolerance

    return (
      prior.measureStatus === current.measureStatus &&
      Math.abs(prior.normalizedMeasure - current.normalizedMeasure) < EPSILON &&
      prior.objectiveProgressStatus === current.objectiveProgressStatus &&
      prior.objectiveSatisfiedStatus === current.objectiveSatisfiedStatus &&
      prior.attemptProgressStatus === current.attemptProgressStatus &&
      prior.attemptCompletionStatus === current.attemptCompletionStatus &&
      prior.attemptCompletionAmount === current.attemptCompletionAmount &&
      prior.attemptCompletionAmountStatus === current.attemptCompletionAmountStatus
    );
  }

  /**
   * Getter for hideLmsUi directives
   * @return {HideLmsUiItem[]}
   */
  get hideLmsUi(): HideLmsUiItem[] {
    return [...this._hideLmsUi];
  }

  /**
   * Setter for hideLmsUi directives
   * @param {HideLmsUiItem[]} hideLmsUi
   */
  set hideLmsUi(hideLmsUi: HideLmsUiItem[]) {
    const valid = new Set(HIDE_LMS_UI_TOKENS);
    const seen = new Set<HideLmsUiItem>();
    const sanitized: HideLmsUiItem[] = [];
    for (const directive of hideLmsUi) {
      if (valid.has(directive) && !seen.has(directive)) {
        seen.add(directive);
        sanitized.push(directive);
      }
    }
    this._hideLmsUi = sanitized;
  }
}
