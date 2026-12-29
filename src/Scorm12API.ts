import BaseAPI from "./BaseAPI";
import { flatten, getTimeAsSeconds, StringKeyMap, stringMatches } from "./utilities";
import { BaseCMI } from "./cmi/common/base_cmi";
import { CMI } from "./cmi/scorm12/cmi";
import { CMIObjectivesObject } from "./cmi/scorm12/objectives";
import {
  CMIInteractionsCorrectResponsesObject,
  CMIInteractionsObject,
  CMIInteractionsObjectivesObject,
} from "./cmi/scorm12/interactions";
import { NAV } from "./cmi/scorm12/nav";
import {
  CompletionStatus,
  global_constants,
  LogLevelEnum,
  scorm12_constants,
  scorm12_errors,
  scorm12_regex,
  SuccessStatus,
} from "./constants";
import {
  CommitObject,
  CommitTrigger,
  ResetOptions,
  ResultObject,
  ScoreObject,
  Settings,
} from "./types";
import { IHttpService } from "./interfaces";

/**
 * API class for SCORM 1.2
 */
class Scorm12API extends BaseAPI {
  protected get scorm2004(): boolean {
    return false;
  }

  /**
   * Static global storage for learner preferences
   * When globalStudentPreferences is enabled, preferences persist across SCO instances
   * @private
   */
  private static _globalLearnerPrefs: {
    audio: string;
    language: string;
    speed: string;
    text: string;
  } | null = null;

  /**
   * Clear the global learner preferences storage
   * @public
   */
  public static clearGlobalPreferences(): void {
    Scorm12API._globalLearnerPrefs = null;
  }

  /**
   * Constructor for SCORM 1.2 API
   * @param {object} settings
   * @param {IHttpService} httpService - Optional HTTP service instance
   */
  constructor(settings?: Settings, httpService?: IHttpService) {
    const settingsCopy: Settings = { ...settings };
    if (settingsCopy.mastery_override === undefined) {
      settingsCopy.mastery_override = true;
    }

    super(scorm12_errors, settingsCopy, httpService);

    this.cmi = new CMI();
    this.nav = new NAV();

    // Initialize preferences from global storage if enabled
    // Only set non-empty values to avoid validation errors
    if (this.settings.globalStudentPreferences && Scorm12API._globalLearnerPrefs) {
      if (Scorm12API._globalLearnerPrefs.audio !== "") {
        this.cmi.student_preference.audio = Scorm12API._globalLearnerPrefs.audio;
      }
      if (Scorm12API._globalLearnerPrefs.language !== "") {
        this.cmi.student_preference.language = Scorm12API._globalLearnerPrefs.language;
      }
      if (Scorm12API._globalLearnerPrefs.speed !== "") {
        this.cmi.student_preference.speed = Scorm12API._globalLearnerPrefs.speed;
      }
      if (Scorm12API._globalLearnerPrefs.text !== "") {
        this.cmi.student_preference.text = Scorm12API._globalLearnerPrefs.text;
      }
    }

    // Rename functions to match 1.2 Spec and expose to modules
    this.LMSInitialize = this.lmsInitialize;
    this.LMSFinish = this.lmsFinish;
    this.LMSGetValue = this.lmsGetValue;
    this.LMSSetValue = this.lmsSetValue;
    this.LMSCommit = this.lmsCommit;
    this.LMSGetLastError = this.lmsGetLastError;
    this.LMSGetErrorString = this.lmsGetErrorString;
    this.LMSGetDiagnostic = this.lmsGetDiagnostic;
  }

  public statusSetByModule = false;

  private protectedResult?: {
    lesson_status: string;
    score: ReturnType<CMI["core"]["score"]["toJSON"]>;
    numericScore: ScoreObject;
  };

  cmi: CMI;
  nav: NAV;

  LMSInitialize: (parameter?: string) => string;
  LMSFinish: (parameter?: string) => string;
  LMSGetValue: (CMIElement: string) => string;
  LMSSetValue: (CMIElement: string, value: any) => string;
  LMSCommit: (parameter?: string) => string;
  LMSGetLastError: () => string;
  LMSGetErrorString: (CMIErrorCode: string) => string;
  LMSGetDiagnostic: (CMIErrorCode: string) => string;

  /**
   * Called when the API needs to be reset
   * @param {Settings} settings - Optional new settings to merge with existing settings
   * @param {ResetOptions} options - Behavior for this reset only
   */
  reset(settings?: Settings, options?: ResetOptions) {
    this.commonReset(settings, options);
    delete this.protectedResult;

    this.cmi?.reset();
    if (options?.clearLaunchData === true) {
      this.cmi.student_data.reset(true);
    }
    if (options?.resetTotalTime === true) {
      this.cmi.core.total_time = "00:00:00";
    }
    this.nav?.reset();
    this.statusSetByModule = false;
  }

  /**
   * LMSInitialize - Begins a communication session with the LMS
   *
   * Per SCORM 1.2 RTE Section 3.4.3.1:
   * - Parameter must be empty string ("")
   * - Returns "true" on success, "false" on failure
   * - Sets error 101 if already initialized
   * - Sets error 101 if already terminated
   *
   * @param {string} parameter - Must be an empty string per SCORM 1.2 specification
   * @return {string} "true" or "false"
   */
  lmsInitialize(parameter: string = ""): string {
    // SCORM 1.2 RTE 3.4.3.1: Parameter must be an empty string
    if (parameter !== "") {
      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
      return global_constants.SCORM_FALSE;
    }

    this.restoreOfflineData();
    if (this.isNotInitialized()) {
      const { credit, lesson_status, score } = this.cmi.core;
      if (
        credit === "no-credit" &&
        ["passed", "failed", "completed", "browsed"].includes(lesson_status)
      ) {
        this.protectedResult = {
          lesson_status,
          score: score.toJSON(),
          numericScore: score.getScoreObject(),
        };
      }
    }
    this.cmi.initialize();
    return this.initialize(
      "LMSInitialize",
      "LMS was already initialized!",
      "LMS is already finished!",
    );
  }

  /**
   * LMSFinish - Ends the communication session and persists data
   *
   * Per SCORM 1.2 RTE Section 3.4.3.2:
   * - Parameter must be empty string ("")
   * - Returns "true" on success, "false" on failure
   * - Commits all data to persistent storage
   * - Sets error 301 if not initialized
   * - Sets error 101 if already terminated
   * - Processes navigation events (continue/previous) if nav.event is set
   *
   * @param {string} parameter - Must be an empty string per SCORM 1.2 specification
   * @return {string} "true" or "false"
   */
  lmsFinish(parameter: string = ""): string {
    // SCORM 1.2 RTE 3.4.3.2: Parameter must be an empty string
    if (parameter !== "") {
      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
      return global_constants.SCORM_FALSE;
    }

    const result = this.terminate("LMSFinish", true);

    if (result === global_constants.SCORM_TRUE) {
      const event = this.nav.event;
      if (
        event === "continue" ||
        event === "_continue" ||
        (event === "" && this.settings.autoProgress)
      ) {
        this.processListeners("SequenceNext");
      } else if (event === "previous" || event === "_previous") {
        this.processListeners("SequencePrevious");
      } else if (event !== "" && event !== "_none_") {
        this.apiLog("lmsFinish", `Ignoring unsupported nav.event "${event}"`, LogLevelEnum.WARN);
      }
    }

    return result;
  }

  /**
   * LMSGetValue - Retrieves a value from the CMI data model
   *
   * Per SCORM 1.2 RTE Section 3.4.3.3:
   * - Returns the value of the specified CMI element
   * - Returns empty string if element has no value
   * - Sets error 101 if not initialized
   * - Sets error 301 if element is not implemented (invalid element)
   * - Sets error 201 if element is write-only
   * - Sets error 202 if element is not initialized
   *
   * @param {string} CMIElement - The CMI element path (e.g., "cmi.core.score.raw")
   * @return {string} The value of the element, or empty string
   */
  lmsGetValue(CMIElement: string): string {
    return this.getValue("LMSGetValue", false, CMIElement);
  }

  /**
   * LMSSetValue - Sets a value in the CMI data model
   *
   * Per SCORM 1.2 RTE Section 3.4.3.4:
   * - Sets the value of the specified CMI element
   * - Returns "true" on success, "false" on failure
   * - Sets error 101 if not initialized
   * - Sets error 301 if element is not implemented (invalid element)
   * - Sets error 351 if element exceeds maximum length
   * - Sets error 201 if element is read-only
   * - Sets error 405 if incorrect data type
   * - Triggers autocommit if enabled
   *
   * @param {string} CMIElement - The CMI element path (e.g., "cmi.core.lesson_status")
   * @param {any} value - The value to set
   * @return {string} "true" or "false"
   */
  lmsSetValue(CMIElement: string, value: any): string {
    const result = this.setValue("LMSSetValue", "LMSCommit", false, CMIElement, value);
    if (CMIElement === "cmi.core.lesson_status" && result === global_constants.SCORM_TRUE) {
      this.statusSetByModule = true;
    }
    return result;
  }

  /**
   * LMSCommit - Requests immediate persistence of data to the LMS
   *
   * Per SCORM 1.2 RTE Section 3.4.4.1:
   * - Parameter must be empty string ("")
   * - Requests persistence of all data set since last successful commit
   * - Returns "true" on success, "false" on failure
   * - Sets error 301 if not initialized
   * - Sets error 391 if commit failed
   * - Does not terminate the communication session
   *
   * @param {string} parameter - Must be an empty string per SCORM 1.2 specification
   * @return {string} "true" or "false"
   */
  lmsCommit(parameter: string = ""): string {
    // SCORM 1.2 RTE 3.4.4.1: Parameter must be an empty string
    if (parameter !== "") {
      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
      return global_constants.SCORM_FALSE;
    }

    // Preserve the required false/301 state result even when commits are throttled.
    if (this.isNotInitialized()) {
      return this.commit("LMSCommit", false);
    }

    if (this.settings.throttleCommits) {
      this.scheduleCommit(500, "LMSCommit");
      return global_constants.SCORM_TRUE;
    } else {
      return this.commit("LMSCommit", false);
    }
  }

  /**
   * LMSGetLastError - Returns the error code from the last API call
   *
   * Per SCORM 1.2 RTE Section 3.4.4.2:
   * - Returns the error code that resulted from the last API call
   * - Returns "0" if no error occurred
   * - Can be called at any time (even before LMSInitialize)
   * - Does not change the current error state
   * - Should be called after each API call to check for errors
   *
   * @return {string} Error code as a string (e.g., "0", "101", "301")
   */
  lmsGetLastError(): string {
    return this.getLastError("LMSGetLastError");
  }

  /**
   * LMSGetErrorString - Returns a short description for an error code
   *
   * Per SCORM 1.2 RTE Section 3.4.4.3:
   * - Returns a textual description for the specified error code
   * - Returns empty string if error code is not recognized
   * - Can be called at any time (even before LMSInitialize)
   * - Does not change the current error state
   * - Used to provide user-friendly error messages
   *
   * @param {string} CMIErrorCode - The error code to get the description for
   * @return {string} Short error description
   */
  lmsGetErrorString(CMIErrorCode: string): string {
    return this.getErrorString("LMSGetErrorString", CMIErrorCode);
  }

  /**
   * LMSGetDiagnostic - Returns detailed diagnostic information for an error
   *
   * Per SCORM 1.2 RTE Section 3.4.4.4:
   * - Returns detailed diagnostic information for the specified error code
   * - Implementation-specific; can include additional context or debugging info
   * - Returns empty string if no diagnostic information is available
   * - Can be called at any time (even before LMSInitialize)
   * - Does not change the current error state
   * - Used for debugging and troubleshooting
   *
   * @param {string} CMIErrorCode - The error code to get diagnostic information for
   * @return {string} Detailed diagnostic information
   */
  lmsGetDiagnostic(CMIErrorCode: string): string {
    return this.getDiagnostic("LMSGetDiagnostic", CMIErrorCode);
  }

  /** The snapshot holds the combined comments: replace them instead of appending again. */
  protected override restoreOfflineValue(element: string, value: any): void {
    if (element === "cmi.comments") {
      this.cmi.replaceComments(value);
    } else {
      super.restoreOfflineValue(element, value);
    }
  }

  /**
   * Sets a value on the CMI Object
   *
   * @param {string} CMIElement
   * @param {*} value
   * @return {string}
   */
  override setCMIValue(CMIElement: string, value: any): string {
    const result = this._commonSetCMIValue("LMSSetValue", false, CMIElement, value);

    // Update global learner preferences if enabled and the set succeeded
    if (result === global_constants.SCORM_TRUE && this.settings.globalStudentPreferences) {
      if (CMIElement === "cmi.student_preference.audio") {
        this._updateGlobalPreference("audio", value);
      } else if (CMIElement === "cmi.student_preference.language") {
        this._updateGlobalPreference("language", value);
      } else if (CMIElement === "cmi.student_preference.speed") {
        this._updateGlobalPreference("speed", value);
      } else if (CMIElement === "cmi.student_preference.text") {
        this._updateGlobalPreference("text", value);
      }
    }

    return result;
  }

  /**
   * Updates a specific field in the global learner preferences storage
   * @param {string} field - The preference field to update
   * @param {string} value - The value to set
   * @private
   */
  private _updateGlobalPreference(
    field: "audio" | "language" | "speed" | "text",
    value: string,
  ): void {
    if (!Scorm12API._globalLearnerPrefs) {
      Scorm12API._globalLearnerPrefs = { audio: "", language: "", speed: "", text: "" };
    }
    Scorm12API._globalLearnerPrefs[field] = value;
  }

  /**
   * Gets a value from the CMI Object
   *
   * @param {string} CMIElement
   * @return {*}
   */
  override getCMIValue(CMIElement: string): any {
    return this._commonGetCMIValue("getCMIValue", false, CMIElement);
  }

  /**
   * Gets or builds a new child element to add to the array.
   *
   * @param {string} CMIElement
   * @param {*} _value
   * @param {boolean} foundFirstIndex
   * @return {BaseCMI|null}
   */
  getChildElement(CMIElement: string, _value: any, foundFirstIndex: boolean): BaseCMI | null {
    if (stringMatches(CMIElement, "cmi\\.objectives\\.\\d+")) {
      return new CMIObjectivesObject();
    } else if (
      foundFirstIndex &&
      stringMatches(CMIElement, "cmi\\.interactions\\.\\d+\\.correct_responses\\.\\d+")
    ) {
      return new CMIInteractionsCorrectResponsesObject();
    } else if (
      foundFirstIndex &&
      stringMatches(CMIElement, "cmi\\.interactions\\.\\d+\\.objectives\\.\\d+")
    ) {
      return new CMIInteractionsObjectivesObject();
    } else if (!foundFirstIndex && stringMatches(CMIElement, "cmi\\.interactions\\.\\d+")) {
      return new CMIInteractionsObject();
    }

    return null;
  }

  /**
   * Validates Correct Response values
   *
   * @param {string} _CMIElement
   * @param {*} _value
   */
  validateCorrectResponse(_CMIElement: string, _value: any) {
    // do nothing
  }

  /**
   * Returns the message that corresponds to errorNumber.
   *
   * @param {number|string} errorNumber
   * @param {boolean} detail
   * @return {string}
   */
  override getLmsErrorMessageDetails(errorNumber: number | string, detail: boolean): string {
    let basicMessage = "No Error";
    let detailMessage = "No Error";

    // Set error number to string since inconsistent from modules if string or number
    errorNumber = String(errorNumber);
    if (scorm12_constants.error_descriptions[errorNumber]) {
      basicMessage =
        scorm12_constants.error_descriptions[errorNumber]?.basicMessage || basicMessage;
      detailMessage =
        scorm12_constants.error_descriptions[errorNumber]?.detailMessage || detailMessage;
    }

    return detail ? detailMessage : basicMessage;
  }

  /**
   * Replace the whole API with another
   *
   * @param {Scorm12API} newAPI
   */
  replaceWithAnotherScormAPI(newAPI: Scorm12API) {
    if (newAPI === this) return;
    // Data Model
    this.cmi = newAPI.cmi;
    delete this.protectedResult;
    if (newAPI.protectedResult) this.protectedResult = newAPI.protectedResult;
  }

  /**
   * Returns a flattened JSON object representing the current CMI data.
   *
   * CMICore.toJSON leaves out total_time because commits add it only when it is
   * due. Cross-frame readers need the stored value that LMSGetValue returns.
   */
  override getFlattenedCMI(): StringKeyMap {
    return { ...super.getFlattenedCMI(), "cmi.core.total_time": this.cmi.core.total_time };
  }

  /**
   * Render the cmi object to the proper format for LMS commit
   *
   * @param {boolean} terminateCommit - Whether this is a termination commit
   * @param {boolean} includeTotalTime - Whether to include total time in the commit data
   * @return {object|Array}
   */
  renderCommitCMI(
    terminateCommit: boolean,
    includeTotalTime: boolean = false,
  ): StringKeyMap | Array<string> {
    const cmiExport: StringKeyMap = this.renderCMIToJSONObject();

    const core = (cmiExport.cmi as StringKeyMap).core as StringKeyMap;
    if (this.protectedResult) {
      core.lesson_status = this.protectedResult.lesson_status;
      core.score = { ...this.protectedResult.score };
    }
    if (terminateCommit || includeTotalTime) {
      core.total_time = this.cmi.getCurrentTotalTime();
    }

    const flattened: StringKeyMap = flatten(cmiExport);
    switch (this.settings.dataCommitFormat) {
      case "flattened":
        return flattened;
      case "params":
        return Object.entries(flattened).map(([item, value]) => `${item}=${value}`);
      case "json":
      default:
        return cmiExport;
    }
  }

  /**
   * Render the cmi object to the proper format for LMS commit
   * @param {boolean} terminateCommit - Whether this is a termination commit
   * @param {boolean} includeTotalTime - Whether to include total time in the commit data
   * @return {CommitObject}
   */
  renderCommitObject(terminateCommit: boolean, includeTotalTime: boolean = false): CommitObject {
    const cmiExport = this.renderCommitCMI(terminateCommit, includeTotalTime);
    const calculateTotalTime = terminateCommit || includeTotalTime;
    const totalTimeHHMMSS = calculateTotalTime ? this.cmi.getCurrentTotalTime() : "";
    const totalTimeSeconds = getTimeAsSeconds(totalTimeHHMMSS, scorm12_regex.CMITimespan);
    const lessonStatus = this.protectedResult?.lesson_status ?? this.cmi.core.lesson_status;
    let completionStatus = CompletionStatus.UNKNOWN;
    let successStatus = SuccessStatus.UNKNOWN;
    if (lessonStatus) {
      completionStatus =
        lessonStatus === "completed" || lessonStatus === "passed"
          ? CompletionStatus.COMPLETED
          : CompletionStatus.INCOMPLETE;
      if (lessonStatus === "passed") {
        successStatus = SuccessStatus.PASSED;
      } else if (lessonStatus === "failed") {
        successStatus = SuccessStatus.FAILED;
      }
    }

    const scoreObject: ScoreObject = this.protectedResult
      ? { ...this.protectedResult.numericScore }
      : this.cmi?.core?.score?.getScoreObject() || {};
    const commitObject: CommitObject = {
      successStatus: successStatus,
      completionStatus: completionStatus,
      runtimeData: cmiExport as StringKeyMap,
      totalTimeSeconds: totalTimeSeconds,
    };
    if (scoreObject) {
      commitObject.score = scoreObject;
    }

    // Populate metadata if enabled
    if (this.settings.autoPopulateCommitMetadata) {
      if (this.settings.courseId) {
        commitObject.courseId = this.settings.courseId;
      }
      if (this.settings.scoId) {
        commitObject.scoId = this.settings.scoId;
      }
      if (this.cmi.core.student_id) {
        commitObject.learnerId = this.cmi.core.student_id;
      }
      if (this.cmi.core.student_name) {
        commitObject.learnerName = this.cmi.core.student_name;
      }
    }

    return commitObject;
  }

  /**
   * Attempts to store the data to the LMS
   *
   * @param {boolean} terminateCommit
   * @param {CommitTrigger} [trigger] - What initiated the commit
   * @return {ResultObject}
   */
  storeData(terminateCommit: boolean, trigger?: CommitTrigger): ResultObject {
    if (terminateCommit) {
      const core = this.cmi.core;
      if (core.lesson_mode === "browse") {
        const startingStatus =
          ((this.startingData?.cmi as StringKeyMap)?.core as StringKeyMap)?.lesson_status || "";
        if (startingStatus === "" && core.lesson_status === "not attempted") {
          core.lesson_status = "browsed";
        }
        return this.processCommitData(terminateCommit, trigger);
      }

      const unreported = !this.statusSetByModule && core.lesson_status === "not attempted";
      if (unreported && core.credit !== "no-credit") {
        core.lesson_status = this.settings.autoCompleteLessonStatus ? "completed" : "incomplete";
      }

      if (
        core.lesson_mode === "normal" &&
        core.credit === "credit" &&
        (unreported || this.settings.mastery_override || this.settings.score_overrides_status) &&
        this.cmi.student_data.mastery_score !== "" &&
        core.score.raw !== ""
      ) {
        const rawScore = parseFloat(core.score.raw);
        const masteryScore = parseFloat(this.cmi.student_data.mastery_score);
        if (!isNaN(rawScore) && !isNaN(masteryScore)) {
          core.lesson_status = rawScore >= masteryScore ? "passed" : "failed";
        }
      }
    }

    return this.processCommitData(terminateCommit, trigger);
  }

  private processCommitData(terminateCommit: boolean, trigger?: CommitTrigger): ResultObject {
    const commitObject = this.getCommitObject(terminateCommit);
    const result: ResultObject =
      typeof this.settings.lmsCommitUrl === "string"
        ? this.processHttpRequest(
            this.settings.lmsCommitUrl,
            commitObject,
            terminateCommit,
            trigger,
          )
        : { result: global_constants.SCORM_TRUE, errorCode: 0 };

    // A failed finish leaves the SCO running with its own values.
    if (
      terminateCommit &&
      this.protectedResult &&
      !result.errorCode &&
      String(result.result) === global_constants.SCORM_TRUE
    ) {
      this.cmi.core.lesson_status = this.protectedResult.lesson_status;
      Object.assign(this.cmi.core.score, this.protectedResult.score);
    }
    return result;
  }
}

export default Scorm12API;
