import { isDataModelElement } from "./utilities/cmi_path";
import { appendQueryParam, flatten, formatMessage, StringKeyMap, stringMatches } from "./utilities";
import { BaseCMI, BaseRootCMI } from "./cmi/common/base_cmi";
import { CMIArray } from "./cmi/common/array";
import { ValidationError } from "./exceptions";
import {
  DefaultSettings,
  defaultLogHandler,
  ErrorCode,
  global_constants,
  LogLevelEnum,
} from "./constants";
import {
  CommitEventContext,
  CommitMetadata,
  CommitObject,
  CommitTrigger,
  InternalSettings,
  LogLevel,
  ResetOptions,
  ResultObject,
  ScheduledCommit,
  Settings,
} from "./types";
import {
  IBaseAPI,
  ICMIDataService,
  IErrorHandlingService,
  IEventService,
  IHttpService,
  ILoggingService,
  IOfflineStorageService,
  ISerializationService,
  ScormEventCallback,
} from "./interfaces";
import {
  AsynchronousHttpService,
  CMIValueAccessService,
  CMIValueAccessContext,
  createErrorHandlingService,
  EventService,
  getLoggingService,
  OfflineStorageService,
  SerializationService,
  SynchronousHttpService,
} from "./services";

type CommitSettleWaiter = {
  resolve: () => void;
  timeoutId?: ReturnType<typeof setTimeout>;
};

/**
 * Base API class for SCORM 1.2 and SCORM 2004. Should be considered
 * abstract, and never initialized on its own.
 */
export default abstract class BaseAPI implements IBaseAPI {
  /** Whether this API implements SCORM 2004 (true) or SCORM 1.2 (false). */
  protected abstract get scorm2004(): boolean;

  private _timeout?: ScheduledCommit | undefined;
  protected readonly _error_codes: ErrorCode;
  private _settings: InternalSettings = { ...DefaultSettings };
  private readonly _httpService: IHttpService;
  private _eventService: IEventService;
  private _serializationService: ISerializationService;
  private readonly _errorHandlingService: IErrorHandlingService;
  private readonly _loggingService: ILoggingService;
  private readonly _offlineStorageService?: IOfflineStorageService;
  private readonly _cmiValueAccessService: CMIValueAccessService;
  private _courseId: string = "";
  private _pendingCommitCount = 0;

  /**
   * Monotonic sequence for commits captured by this API instance. It is
   * intentionally not reset by reset().
   */
  private _commitSequence = 0;

  private readonly _commitSettleWaiters: CommitSettleWaiter[] = [];

  /**
   * Canonical paths of every CMI element that has been explicitly assigned a
   * value via SetValue / loadFromJSON (both funnel through _commonSetCMIValue).
   * Used by standards that must tell "implemented but never set" apart from a
   * legitimately empty value when answering GetValue (SCORM 2004 error 403).
   * Cleared on reset so a fresh SCO attempt starts with nothing "set".
   */
  protected readonly _setCMIElements: Set<string> = new Set<string>();

  /**
   * Constructor for Base API class. Sets some shared API fields, as well as
   * sets up options for the API.
   * @param {ErrorCode} error_codes - The error codes object
   * @param {Settings} settings - Optional settings for the API
   * @param {IHttpService} httpService - Optional HTTP service instance
   * @param {IEventService} eventService - Optional Event service instance
   * @param {ISerializationService} serializationService - Optional Serialization service instance
   * @param {ICMIDataService} cmiDataService - Optional CMI Data service instance
   * @param {IErrorHandlingService} errorHandlingService - Optional Error Handling service instance
   * @param {ILoggingService} loggingService - Optional Logging service instance
   * @param {IOfflineStorageService} offlineStorageService - Optional Offline Storage service instance
   */
  protected constructor(
    error_codes: ErrorCode,
    settings?: Settings,
    httpService?: IHttpService,
    eventService?: IEventService,
    serializationService?: ISerializationService,
    cmiDataService?: ICMIDataService,
    errorHandlingService?: IErrorHandlingService,
    loggingService?: ILoggingService,
    offlineStorageService?: IOfflineStorageService,
  ) {
    if (new.target === BaseAPI) {
      throw new TypeError("Cannot construct BaseAPI instances directly");
    }
    this.currentState = global_constants.STATE_NOT_INITIALIZED;

    this._error_codes = error_codes;

    if (settings) {
      this.settings = {
        ...DefaultSettings,
        ...settings,
      } as InternalSettings;
    }

    // BACKWARDS COMPATIBILITY: Handle deprecated asyncCommit setting
    if (
      settings?.asyncCommit !== undefined &&
      settings.useAsynchronousCommits === undefined &&
      settings.throttleCommits === undefined
    ) {
      console.warn(
        "DEPRECATED: 'asyncCommit' setting is deprecated and will be removed in a future version. " +
          "Use 'useAsynchronousCommits: true' and 'throttleCommits: true' instead.",
      );
      if (settings.asyncCommit) {
        this.settings.useAsynchronousCommits = true;
        this.settings.throttleCommits = true;
      }
    }

    // VALIDATION: Enforce throttleCommits incompatibility with sync commits
    if (!this.settings.useAsynchronousCommits && this.settings.throttleCommits) {
      console.warn(
        "throttleCommits cannot be used with synchronous commits. Setting throttleCommits to false.",
      );
      this.settings.throttleCommits = false;
    }

    // Initialize and configure LoggingService
    this._loggingService = loggingService || getLoggingService();
    this._loggingService.setLogLevel(this.settings.logLevel);

    // If settings include a custom onLogMessage function, use it as the log handler
    if (this.settings.onLogMessage) {
      this._loggingService.setLogHandler(this.settings.onLogMessage);
    } else {
      this._loggingService.setLogHandler(defaultLogHandler);
    }

    // HTTP SERVICE SELECTION
    if (httpService) {
      // Constructor injection (for tests)
      this._httpService = httpService;
    } else if (this.settings.httpService) {
      // Settings injection (advanced users)
      this._httpService = this.settings.httpService;
    } else {
      // Auto-select based on useAsynchronousCommits
      if (this.settings.useAsynchronousCommits) {
        console.warn(
          "WARNING: useAsynchronousCommits=true is not SCORM compliant. " +
            "Commit failures will not be reported to the SCO, which may cause data loss. " +
            "This setting should only be used for specific legacy compatibility cases.",
        );
        this._httpService = new AsynchronousHttpService(this.settings, this._error_codes);
      } else {
        this._httpService = new SynchronousHttpService(this.settings, this._error_codes);
      }
    }

    // Initialize Event service
    this._eventService =
      eventService ||
      new EventService((functionName, message, level, element) =>
        this.apiLog(functionName, message, level, element),
      );

    // Initialize Serialization service
    this._serializationService = serializationService || new SerializationService();

    // Initialize Error Handling service
    this._errorHandlingService =
      errorHandlingService ||
      createErrorHandlingService(
        this._error_codes,
        (functionName, message, level, element) =>
          this.apiLog(functionName, message, level || LogLevelEnum.ERROR, element),
        (errorNumber, detail) => this.getLmsErrorMessageDetails(errorNumber, detail),
      );

    // Initialize Offline Storage service if enabled
    if (this.settings.enableOfflineSupport) {
      this._offlineStorageService =
        offlineStorageService ||
        new OfflineStorageService(
          this.settings,
          this._error_codes,
          (functionName, message, level, element) =>
            this.apiLog(functionName, message, level, element),
          this._httpService,
          () => this.getOfflineLearnerId(),
          (event) => this.processListeners(event),
        );

      if (this.settings.courseId) {
        this._courseId = this.settings.courseId;
      }

      // Set up offline sync on BeforeTerminate event
      if (this.settings.syncOnTerminate) {
        this._eventService.on("BeforeTerminate", () => {
          if (this._offlineStorageService?.isDeviceOnline() && this._courseId) {
            this._offlineStorageService
              .hasPendingOfflineData(this._courseId)
              .then((hasPendingData) => {
                if (hasPendingData) {
                  this.apiLog(
                    "BeforeTerminate",
                    "Syncing pending offline data before termination",
                    LogLevelEnum.INFO,
                  );
                  return this._offlineStorageService?.syncOfflineData();
                }
              })
              .catch((error) => {
                this.apiLog(
                  "BeforeTerminate",
                  `Error syncing offline data: ${error}`,
                  LogLevelEnum.ERROR,
                );
              });
          }
        });
      }
    }

    // Initialize CMI Value Access service
    const cmiValueAccessContext: CMIValueAccessContext = {
      errorCodes: this._error_codes,
      getLastErrorCode: () => this.lastErrorCode,
      setLastErrorCode: (errorCode: string) => {
        this.lastErrorCode = errorCode;
      },
      throwSCORMError: (element: string, errorCode: number, message?: string) =>
        this.throwSCORMError(element, errorCode, message),
      isInitialized: () => this.isInitialized(),
      validateCorrectResponse: (CMIElement: string, value: string) =>
        this.validateCorrectResponse(CMIElement, value),
      checkForDuplicateId: (CMIElement: string, value: string) =>
        this._checkForDuplicateId(CMIElement, value),
      getChildElement: (CMIElement: string, value: string, foundFirstIndex: boolean) =>
        this.getChildElement(CMIElement, value, foundFirstIndex),
      apiLog: (methodName: string, message: string, level: LogLevelEnum) =>
        this.apiLog(methodName, message, level),
      checkObjectHasProperty: (obj: StringKeyMap, attr: string) =>
        this._checkObjectHasProperty(obj, attr),
      getDataModel: () => this as unknown as StringKeyMap,
    };
    this._cmiValueAccessService = new CMIValueAccessService(cmiValueAccessContext);
  }

  public abstract cmi: BaseCMI;
  public startingData?: StringKeyMap;

  public currentState: number;

  /**
   * Get the last error code
   * @return {string}
   */
  get lastErrorCode(): string {
    return this._errorHandlingService?.lastErrorCode ?? "0";
  }

  /**
   * Set the last error code
   * @param {string} errorCode
   */
  set lastErrorCode(errorCode: string) {
    if (this._errorHandlingService) {
      this._errorHandlingService.lastErrorCode = errorCode;
    }
  }

  /**
   * Protected getter for eventService
   * @return {IEventService}
   */
  protected get eventService(): IEventService {
    return this._eventService;
  }

  /**
   * Protected getter for loggingService
   * @return {ILoggingService}
   */
  protected get loggingService(): ILoggingService {
    return this._loggingService;
  }

  /**
   * Reset the API to its initial state.
   * This method clears all current data and resets the API to an uninitialized state.
   * It can optionally accept new settings to configure the API after reset.
   *
   * @param {Settings} settings - Optional new settings to apply after reset
   * @param {ResetOptions} options - Behavior for this reset only
   */
  abstract reset(settings?: Settings, options?: ResetOptions): void;

  /**
   * Common reset method for all APIs. New settings are merged with the existing settings.
   * @param {Settings} settings
   * @param {ResetOptions} options
   * @protected
   */
  commonReset(settings?: Settings, options?: ResetOptions): void {
    this.apiLog("reset", "Called", LogLevelEnum.INFO);

    this.settings = { ...this.settings, ...settings };

    this.clearScheduledCommit();
    this.currentState = global_constants.STATE_NOT_INITIALIZED;
    this.lastErrorCode = "0";
    if (options?.preserveListeners !== true) {
      this._eventService.reset();
    }
    this.startingData = {};
    this._setCMIElements.clear();

    // Update offline storage service with new settings if it exists
    if (this._offlineStorageService) {
      this._offlineStorageService.updateSettings(this.settings);

      if (settings?.courseId) {
        this._courseId = settings.courseId;
      }
    }
  }

  protected getOfflineLearnerId(): string {
    return this.getCMIValue("core" in this.cmi ? "cmi.core.student_id" : "cmi.learner_id") || "";
  }

  protected captureOfflineSharedData?(): Record<string, string>;

  protected restoreOfflineExtensions?(runtime: StringKeyMap, shared: unknown): void;

  /** Restores one value of an offline snapshot. */
  protected restoreOfflineValue(element: string, value: any): void {
    this.setCMIValue(element, value);
  }

  protected restoreOfflineData(): void {
    if (!this.settings.enableOfflineSupport || !this._courseId || !this.isNotInitialized()) {
      return;
    }
    try {
      const pending =
        this._offlineStorageService?.getPendingOfflineData?.(
          this._courseId,
          this.getOfflineLearnerId(),
        ) ?? [];
      // Enforce the CMI setters' SCO write restrictions during offline restore.
      if (pending.length) this.cmi.initialize();
      const restoreValue = (element: string, value: any) => {
        // Existing LMS comment children do not inherit the array's initialized flag.
        if (
          !/^cmi\.(core\.)?(session_time|exit)$/.test(element) &&
          !/^cmi\.comments_from_lms(\.|$)/.test(element)
        ) {
          try {
            this.restoreOfflineValue(element, value);
          } catch {
            // Read-only or invalid values must not prevent other values from restoring.
          }
        }
      };
      for (const data of pending) {
        try {
          const runtimeData = (Array.isArray(data) ? data : (data.runtimeData ?? data)) as
            StringKeyMap | any[];
          if (Array.isArray(runtimeData)) {
            this.apiLog("Initialize", "Skipping restore of params payload", LogLevelEnum.WARN);
          } else if (runtimeData.cmi) {
            this._serializationService.loadFromFlattenedJSON(
              flatten({ cmi: runtimeData.cmi }),
              "",
              restoreValue,
              () => true,
              () => {},
            );
          } else {
            const cmiData = Object.fromEntries(
              Object.entries(runtimeData).filter(([key]) => key.startsWith("cmi.")),
            );
            this._serializationService.loadFromFlattenedJSON(
              cmiData,
              "",
              restoreValue,
              () => true,
              () => {},
            );
          }
          if (!Array.isArray(runtimeData) && !Array.isArray(data)) {
            this.restoreOfflineExtensions?.(runtimeData, data.sharedData);
          }
        } catch (error) {
          this.apiLog("Initialize", `Error restoring offline data: ${error}`, LogLevelEnum.ERROR);
        }
      }
    } catch (error) {
      this.apiLog("Initialize", `Error restoring offline data: ${error}`, LogLevelEnum.ERROR);
    }
  }

  /**
   * Initialize the API
   * @param {string} callbackName
   * @param {string} initializeMessage
   * @param {string} terminationMessage
   * @return {string}
   */
  initialize(
    callbackName: string,
    initializeMessage?: string,
    terminationMessage?: string,
  ): string {
    let returnValue = global_constants.SCORM_FALSE;

    if (this.isInitialized()) {
      this.throwSCORMError("api", this._error_codes.INITIALIZED, initializeMessage);
    } else if (this.isTerminated()) {
      this.throwSCORMError("api", this._error_codes.TERMINATED, terminationMessage);
    } else {
      if (this.settings.selfReportSessionTime) {
        (this.cmi as BaseRootCMI).setStartTime();
      }

      this.currentState = global_constants.STATE_INITIALIZED;
      this.lastErrorCode = "0";
      returnValue = global_constants.SCORM_TRUE;
      this.processListeners(callbackName);

      // If enabled, attempt to sync offline data on initialization
      if (
        this.settings.enableOfflineSupport &&
        this._offlineStorageService &&
        this._courseId &&
        this.settings.syncOnInitialize &&
        this._offlineStorageService.isDeviceOnline()
      ) {
        void this._offlineStorageService
          .hasPendingOfflineData(this._courseId)
          .then((hasPendingData) => {
            if (hasPendingData) {
              this.apiLog(
                callbackName,
                "Syncing pending offline data on initialization",
                LogLevelEnum.INFO,
              );
              void this._offlineStorageService?.syncOfflineData().then((syncSuccess) => {
                if (syncSuccess) {
                  this.apiLog(callbackName, "Successfully synced offline data", LogLevelEnum.INFO);
                }
              });
            }
          });
      }
    }

    this.apiLog(callbackName, "returned: " + returnValue, LogLevelEnum.INFO);
    this.clearSCORMError(returnValue);

    return returnValue;
  }

  /**
   * Initialize the LMS API - Begins a communication session
   *
   * SCORM 1.2 per RTE Section 3.4.3.1 (LMSInitialize):
   * - Parameter must be empty string ("")
   * - Returns "true" on success, "false" on failure
   * - Sets error 101 if already initialized
   * - Sets error 101 if already terminated
   *
   * SCORM 2004 per RTE Section 3.1.2.1 (Initialize):
   * - Parameter must be empty string ("")
   * - Returns "true" on success, "false" on failure
   * - Sets error 103 if already initialized
   * - Sets error 104 if already terminated
   *
   * @param {string} parameter - Must be an empty string per SCORM specification
   * @return {string} "true" if successful, "false" otherwise
   */
  abstract lmsInitialize(parameter?: string): string;

  /**
   * Finish the current LMS API session - Ends a communication session
   *
   * SCORM 1.2 per RTE Section 3.4.3.2 (LMSFinish):
   * - Parameter must be empty string ("")
   * - Returns "true" on success, "false" on failure
   * - Commits all data to persistent storage
   * - Sets error 101 if not initialized
   * - Sets error 101 if already terminated
   *
   * SCORM 2004 per RTE Section 3.1.2.2 (Terminate):
   * - Parameter must be empty string ("")
   * - Returns "true" on success, "false" on failure
   * - Commits all data to persistent storage
   * - Sets error 112 if not initialized
   * - Sets error 113 if already terminated
   *
   * @param {string} parameter - Must be an empty string per SCORM specification
   * @return {string} "true" if successful, "false" otherwise
   */
  abstract lmsFinish(parameter?: string): string;

  /**
   * Get the value of a CMI element from the LMS
   *
   * SCORM 1.2 per RTE Section 3.4.3.3 (LMSGetValue):
   * - Returns the value of the specified CMI data model element
   * - Returns empty string if element has no value
   * - Sets error 101 if not initialized
   * - Sets error 301 if invalid element specified
   * - Sets error 201 if element is write-only
   *
   * SCORM 2004 per RTE Section 3.1.2.3 (GetValue):
   * - Returns the value of the specified CMI data model element
   * - Returns empty string if element has no value
   * - Sets error 122 if not initialized
   * - Sets error 123 if terminated
   * - Sets error 401 if invalid element specified
   * - Sets error 405 if element is write-only
   *
   * @param {string} CMIElement - The CMI element to get the value of
   * @return {string} The value of the CMI element
   */
  abstract lmsGetValue(CMIElement: string): string;

  /**
   * Set the value of a CMI element in the LMS
   *
   * SCORM 1.2 per RTE Section 3.4.3.4 (LMSSetValue):
   * - Sets the value of the specified CMI data model element
   * - Returns "true" on success, "false" on failure
   * - Sets error 101 if not initialized
   * - Sets error 301 if invalid element specified
   * - Sets error 351 if element exceeds maximum length
   * - Sets error 201 if element is read-only
   * - Sets error 405 if incorrect data type
   *
   * SCORM 2004 per RTE Section 3.1.2.4 (SetValue):
   * - Sets the value of the specified CMI data model element
   * - Returns "true" on success, "false" on failure
   * - Sets error 132 if not initialized
   * - Sets error 133 if terminated
   * - Sets error 401 if invalid element specified
   * - Sets error 403 if element is read-only
   * - Sets error 406 if incorrect data type
   *
   * @param {string} CMIElement - The CMI element to set the value of
   * @param {any} value - The value to set
   * @return {string} "true" if successful, "false" otherwise
   */
  abstract lmsSetValue(CMIElement: string, value: any): string;

  /**
   * Commit the current data to the LMS - Persists data to storage
   *
   * SCORM 1.2 per RTE Section 3.4.4.1 (LMSCommit):
   * - Parameter must be empty string ("")
   * - Requests immediate persistence of all data since last commit
   * - Returns "true" on success, "false" on failure
   * - Sets error 101 if not initialized
   * - Sets error 391 if commit failed
   *
   * SCORM 2004 per RTE Section 3.1.2.5 (Commit):
   * - Parameter must be empty string ("")
   * - Requests immediate persistence of all data since last commit
   * - Returns "true" on success, "false" on failure
   * - Sets error 142 if not initialized
   * - Sets error 143 if terminated
   * - Sets error 391 if commit failed
   *
   * @param {string} parameter - Must be an empty string per SCORM specification
   * @return {string} "true" if successful, "false" otherwise
   */
  abstract lmsCommit(parameter?: string): string;

  /**
   * Get the last error code from the LMS
   *
   * SCORM 1.2 per RTE Section 3.4.4.2 (LMSGetLastError):
   * - Returns the error code from the last API call
   * - Returns "0" if no error occurred
   * - Can be called at any time (even before initialization)
   * - Does not change the current error state
   *
   * SCORM 2004 per RTE Section 3.1.2.6 (GetLastError):
   * - Returns the error code from the last API call
   * - Returns "0" if no error occurred
   * - Can be called at any time (even before initialization)
   * - Does not change the current error state
   *
   * @return {string} The last error code
   */
  abstract lmsGetLastError(): string;

  /**
   * Get the error string for a specific error code
   *
   * SCORM 1.2 per RTE Section 3.4.4.3 (LMSGetErrorString):
   * - Returns a short textual description for the specified error code
   * - Returns empty string if error code is not recognized
   * - Can be called at any time (even before initialization)
   * - Does not change the current error state
   *
   * SCORM 2004 per RTE Section 3.1.2.7 (GetErrorString):
   * - Returns a short textual description for the specified error code
   * - Returns empty string if error code is not recognized
   * - Can be called at any time (even before initialization)
   * - Does not change the current error state
   *
   * @param {string|number} CMIErrorCode - The error code to get the string for
   * @return {string} The error string
   */
  abstract lmsGetErrorString(CMIErrorCode: string | number): string;

  /**
   * Get diagnostic information for a specific error code
   *
   * SCORM 1.2 per RTE Section 3.4.4.4 (LMSGetDiagnostic):
   * - Returns detailed diagnostic information for the specified error code
   * - Implementation-specific; can include additional context or debugging info
   * - Returns empty string if no diagnostic information is available
   * - Can be called at any time (even before initialization)
   * - Does not change the current error state
   *
   * SCORM 2004 per RTE Section 3.1.2.8 (GetDiagnostic):
   * - Returns detailed diagnostic information for the specified error code
   * - Implementation-specific; can include additional context or debugging info
   * - Returns empty string if no diagnostic information is available
   * - Can be called at any time (even before initialization)
   * - Does not change the current error state
   *
   * @param {string|number} CMIErrorCode - The error code to get diagnostic information for
   * @return {string} The diagnostic information
   */
  abstract lmsGetDiagnostic(CMIErrorCode: string | number): string;

  /**
   * Abstract method for validating that a response is correct.
   * This method is used to validate the format and content of a response
   * before it is set in the CMI data model.
   *
   * @param {string} _CMIElement - The CMI element path to validate
   * @param {any} _value - The value to validate
   * @throws {Error} If the response format is invalid
   */
  abstract validateCorrectResponse(_CMIElement: string, _value: any): void;

  /**
   * Gets or builds a new child element to add to the array.
   * APIs that inherit BaseAPI should override this method.
   *
   * @param {string} _CMIElement - unused
   * @param {*} _value - unused
   * @param {boolean} _foundFirstIndex - unused
   * @return {BaseCMI|null}
   * @abstract
   */
  abstract getChildElement(
    _CMIElement: string,
    _value: any,
    _foundFirstIndex: boolean,
    _shapeOnly?: boolean,
  ): BaseCMI | null;

  /**
   * Attempts to store the data to the LMS, logs data if no LMS configured
   * APIs that inherit BaseAPI should override this function
   *
   * @param {boolean} _calculateTotalTime
   * @param {CommitTrigger} [_trigger] - What initiated the commit
   * @return {ResultObject}
   * @abstract
   */
  abstract storeData(_calculateTotalTime: boolean, _trigger?: CommitTrigger): ResultObject;

  /**
   * Render the cmi object to the proper format for LMS commit
   *
   * @param {boolean} _terminateCommit - Whether this commit is part of the termination process
   * @param {boolean} [_includeTotalTime] - Whether to include total time in the commit data
   * @return {StringKeyMap|Array}
   * @abstract
   */
  abstract renderCommitCMI(
    _terminateCommit: boolean,
    _includeTotalTime?: boolean,
  ): StringKeyMap | Array<string>;

  /**
   * Render the commit object to the shortened format for LMS commit.
   * This method transforms the CMI data into a format suitable for sending to the LMS.
   * It is called during the commit process to prepare the data for transmission.
   *
   * @param {boolean} _terminateCommit - Whether this commit is part of the termination process
   * @param {boolean} [_includeTotalTime] - Whether to include total time in the commit data
   * @return {CommitObject} A formatted object containing the data to be sent to the LMS
   * @example
   * // Example of a commit object structure
   * {
   *   method: "POST",
   *   params: {
   *     cmi: { ... },
   *     finishState: "COMPLETED"
   *   }
   * }
   */
  abstract renderCommitObject(_terminateCommit: boolean, _includeTotalTime?: boolean): CommitObject;

  /**
   * Logging for all SCORM actions
   *
   * @param {string} functionName
   * @param {string} logMessage
   * @param {number} messageLevel
   * @param {string} CMIElement
   */
  apiLog(functionName: string, logMessage: string, messageLevel: LogLevel, CMIElement?: string) {
    logMessage = formatMessage(functionName, logMessage, CMIElement);

    // Delegate to LoggingService which handles log level comparison properly
    this._loggingService.log(messageLevel, logMessage);
  }

  /**
   * Getter for _settings
   * @return {InternalSettings}
   */
  get settings(): InternalSettings {
    return this._settings;
  }

  /**
   * Setter for _settings
   * @param {Settings} settings
   */
  set settings(settings: Settings) {
    const previousSettings = this._settings;
    // Merge the incoming settings with the existing settings
    this._settings = { ...this._settings, ...settings } as InternalSettings;

    // Update HTTP service settings
    this._httpService?.updateSettings(this._settings);

    // The following properties are duplicated as class properties for easier access
    // and need to be manually updated to stay in sync with the settings object

    // Update log level if it changed
    if (settings.logLevel !== undefined && settings.logLevel !== previousSettings.logLevel) {
      this._loggingService?.setLogLevel(settings.logLevel);
    }

    // Update log handler if onLogMessage changed
    if (
      settings.onLogMessage !== undefined &&
      settings.onLogMessage !== previousSettings.onLogMessage
    ) {
      this._loggingService?.setLogHandler(settings.onLogMessage);
    }
  }

  /**
   * Gets the number of captured commit requests that have not yet settled.
   *
   * @return {number} The number of in-flight commits
   */
  get pendingCommitCount(): number {
    return this._pendingCommitCount;
  }

  /**
   * Resolves when all currently in-flight commits have settled. A timeout is
   * best-effort: the promise resolves when it elapses even if commits remain,
   * and callers can inspect pendingCommitCount afterward to detect that case.
   *
   * @param {Object} [options] - Settle options
   * @param {number} [options.timeoutMs] - Maximum time to wait in milliseconds
   * @return {Promise<void>} A promise that resolves after the drain or timeout
   */
  whenCommitsSettled(options?: { timeoutMs?: number }): Promise<void> {
    if (this._pendingCommitCount === 0) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      const waiter: CommitSettleWaiter = { resolve };

      if (options?.timeoutMs !== undefined) {
        waiter.timeoutId = setTimeout(() => {
          const waiterIndex = this._commitSettleWaiters.indexOf(waiter);
          if (waiterIndex === -1) {
            return;
          }

          this._commitSettleWaiters.splice(waiterIndex, 1);
          resolve();
        }, options.timeoutMs);
      }

      this._commitSettleWaiters.push(waiter);
    });
  }

  /** Resolve and clear every waiter after the pending count reaches zero. */
  private _flushCommitSettleWaiters(): void {
    const waiters = this._commitSettleWaiters.splice(0);
    for (const waiter of waiters) {
      if (waiter.timeoutId !== undefined) {
        clearTimeout(waiter.timeoutId);
      }
      waiter.resolve();
    }
  }

  /**
   * Terminates the current run of the API
   * @param {string} callbackName
   * @param {boolean} checkTerminated
   * @return {string}
   */
  terminate(callbackName: string, checkTerminated: boolean): string {
    // Per SCORM 2004 3rd Edition RTE Section 3.1.3.2:
    // Return "false" for all error conditions (112, 113, 111, 201)
    let returnValue = global_constants.SCORM_TRUE;
    let stateCheckPassed = false;

    // Check if not initialized first
    if (this.isNotInitialized()) {
      const errorCode = this._error_codes.TERMINATION_BEFORE_INIT ?? 0;
      this.throwSCORMError("api", errorCode);
      // Terminating before initializing always fails, under every standard we
      // implement: SCORM 2004 3rd Ed RTE 3.1.3.2 (error 112) and SCORM 1.2 per
      // ADL CTS sco03.htm (error 301) both require "false". Unlike the branch
      // below for a repeated termination, no error table treats this as a
      // successful call, so the result does not depend on the code.
      returnValue = global_constants.SCORM_FALSE;
    } else if (checkTerminated && this.isTerminated()) {
      const errorCode = this._error_codes.MULTIPLE_TERMINATION ?? 0;
      this.throwSCORMError("api", errorCode);
      // Per SCORM 2004 3rd Ed RTE 3.1.3.2: return "false" for error 113
      // SCORM 1.2 (error 101) returns "true" for error conditions
      if (errorCode === 113) returnValue = global_constants.SCORM_FALSE;
    } else {
      stateCheckPassed = true;

      // Fire BeforeTerminate event for offline sync
      this.processListeners("BeforeTerminate");

      const result: ResultObject = this.storeData(true, "terminate");
      if ((result.errorCode ?? 0) > 0) {
        // Log detailed error information before throwing SCORM error
        if (result.errorMessage) {
          this.apiLog(
            "terminate",
            `Terminate failed with error: ${result.errorMessage}`,
            LogLevelEnum.ERROR,
          );
        }
        if (result.errorDetails) {
          this.apiLog(
            "terminate",
            `Error details: ${JSON.stringify(result.errorDetails)}`,
            LogLevelEnum.DEBUG,
          );
        }
        // Per SCORM spec: on error 111, state remains "Running" and return "false"
        this.throwSCORMError("api", result.errorCode ?? 0);
        returnValue = global_constants.SCORM_FALSE;
      } else {
        // Only transition to Terminated state after successful storeData
        // Per SCORM 2004 3rd Edition RTE Section 3.1.3.2
        this.currentState = global_constants.STATE_TERMINATED;
        // Only clear error if there was no error
        if (checkTerminated) this.lastErrorCode = "0";
        const resultValue = result?.result ?? global_constants.SCORM_TRUE;
        returnValue = typeof resultValue === "boolean" ? String(resultValue) : resultValue;
      }

      this.processListeners(callbackName);
    }

    this.apiLog(callbackName, "returned: " + returnValue, LogLevelEnum.INFO);

    // Only clear error if state check passed
    if (stateCheckPassed) {
      this.clearSCORMError(returnValue);
    }

    return returnValue;
  }

  /**
   * Public Get/Set calls may name only SCORM data model elements. Host loading uses
   * getCMIValue and setCMIValue directly, so it is not affected. A missing or empty
   * name keeps its own error code. Any other value must be a primitive string.
   */
  private checkElementAccess(method: string, element: unknown): boolean {
    if (element === undefined || element === null || element === "") return true;
    if (typeof element === "string" && isDataModelElement(element, this.scorm2004)) return true;
    const name = typeof element === "string" ? element : typeof element;
    this.throwSCORMError(
      name,
      this._error_codes.UNDEFINED_DATA_MODEL ?? 401,
      `The data model element passed to ${method} (${name}) is not a valid SCORM data model element.`,
    );
    return false;
  }

  /**
   * Get the value of the CMIElement.
   *
   * @param {string} callbackName
   * @param {boolean} checkTerminated
   * @param {string} CMIElement
   * @return {string}
   */
  getValue(callbackName: string, checkTerminated: boolean, CMIElement: string): string {
    let returnValue: string = "";

    if (
      this.checkState(
        checkTerminated,
        this._error_codes.RETRIEVE_BEFORE_INIT ?? 0,
        this._error_codes.RETRIEVE_AFTER_TERM ?? 0,
      )
    ) {
      // Only reset the error code if there's no error and checkTerminated is true
      // This is a no-op if lastErrorCode is already "0"
      try {
        if (this.checkElementAccess(callbackName, CMIElement)) {
          returnValue = this.getCMIValue(CMIElement);
          if (returnValue !== null && typeof returnValue === "object") {
            this.throwSCORMError(CMIElement, this._error_codes.UNDEFINED_DATA_MODEL ?? 401);
            returnValue = "";
          }
        }
      } catch (e) {
        returnValue = this.handleValueAccessException(CMIElement, e, returnValue);
      }
      // Standards that must report 403 (value not initialized) for an
      // implemented, no-default element read before being set hook in here,
      // but only after an otherwise-successful resolution. Gating at this public
      // boundary (never in the getters) keeps serialization/commit/rollup, which
      // read the getters directly, unaffected.
      if (this.lastErrorCode === "0") {
        this.checkUninitializedGet(CMIElement, returnValue);
      }
      this.processListeners(callbackName, CMIElement);
    }

    this.apiLog(callbackName, ": returned: " + returnValue, LogLevelEnum.INFO, CMIElement);

    if (returnValue === undefined) {
      return "";
    }

    // Only clear the error code if there's no error
    if (this.lastErrorCode === "0") {
      this.clearSCORMError(returnValue);
    }

    // Per IEEE 1484.11.2, GetValue must return a characterstring. Coerce numeric/
    // boolean data-model values (e.g. *._count) so the public API is string-safe.
    const rawReturn: unknown = returnValue;
    if (typeof rawReturn === "number" || typeof rawReturn === "boolean") {
      return String(rawReturn);
    }

    return returnValue;
  }

  /**
   * Sets the value of the CMIElement.
   *
   * @param {string} callbackName
   * @param {string} commitCallback
   * @param {boolean} checkTerminated
   * @param {string} CMIElement
   * @param {*} value
   * @return {string}
   */
  setValue(
    callbackName: string,
    commitCallback: string,
    checkTerminated: boolean,
    CMIElement: string,
    value: any,
  ): string {
    if (value !== undefined) {
      value = String(value);
    }
    let returnValue: string = global_constants.SCORM_FALSE;

    if (
      this.checkState(
        checkTerminated,
        this._error_codes.STORE_BEFORE_INIT ?? 0,
        this._error_codes.STORE_AFTER_TERM ?? 0,
      )
    ) {
      // Only reset the error code if there's no error and checkTerminated is true
      // This is a no-op if lastErrorCode is already "0"
      try {
        if (this.checkElementAccess(callbackName, CMIElement)) {
          if (this.isContainerElement(CMIElement)) {
            this.throwSCORMError(CMIElement, this._error_codes.UNDEFINED_DATA_MODEL ?? 401);
          } else {
            returnValue = this.setCMIValue(CMIElement, value);
          }
        }
      } catch (e) {
        returnValue = this.handleValueAccessException(CMIElement, e, returnValue);
      }
      this.processListeners(callbackName, CMIElement, value);
    }

    if (returnValue === undefined) {
      returnValue = global_constants.SCORM_FALSE;
    }

    // If we didn't have any errors while setting the data, go ahead and
    // schedule a commit, if autocommit is turned on
    if (String(this.lastErrorCode) === "0") {
      if (this.settings.autocommit) {
        this.scheduleCommit(this.settings.autocommitSeconds * 1000, commitCallback);
      }
    }

    this.apiLog(
      callbackName,
      ": " + value + ": result: " + returnValue,
      LogLevelEnum.INFO,
      CMIElement,
    );

    // Only clear the error code if there's no error
    if (this.lastErrorCode === "0") {
      this.clearSCORMError(returnValue);
    }

    return returnValue;
  }

  /**
   * Inspect stored model objects without invoking leaf getters (which may be
   * write-only). This public SetValue guard must not affect LMS loading or the
   * internal value-access service. Missing rows are inspected using detached children.
   */
  private isContainerElement(element: string): boolean {
    let target: unknown = this;
    let foundFirstIndex = false;
    for (const attribute of element.split(".")) {
      if (target === null || typeof target !== "object") return false;
      if (target instanceof CMIArray) {
        // Mirror handleSetArrayAccess, including its lenient index spellings.
        const index = parseInt(attribute || "0", 10);
        if (!isNaN(index)) {
          if (index > target.childArray.length) return false;
          target =
            target.childArray[index] ?? this.getChildElement(element, "", foundFirstIndex, true);
          foundFirstIndex = true;
          continue;
        }
      }
      const descriptor = Object.getOwnPropertyDescriptor(target, attribute);
      if (!descriptor || !("value" in descriptor)) return false;
      target = descriptor.value;
    }
    return target !== null && typeof target === "object";
  }

  /**
   * Orders LMS to store all content parameters
   * @param {string} callbackName
   * @param {boolean} checkTerminated
   * @param {CommitTrigger} trigger - What initiated the commit
   * @return {string}
   */
  commit(
    callbackName: string,
    checkTerminated: boolean = false,
    trigger: CommitTrigger = "manual",
  ): string {
    this.clearScheduledCommit();

    // Per SCORM 2004 3rd Edition RTE Section 3.1.4.3:
    // Return "false" for all error conditions (142, 143, 391, 201)
    let returnValue = global_constants.SCORM_TRUE;

    // Check if not initialized first
    if (this.isNotInitialized()) {
      const errorCode = this._error_codes.COMMIT_BEFORE_INIT ?? 0;
      this.throwSCORMError("api", errorCode);
      // Committing before initializing always fails, under every standard we
      // implement: SCORM 2004 3rd Ed RTE 3.1.4.3 (error 142) and SCORM 1.2 per
      // ADL CTS sco03.htm (error 301) both require "false". Unlike the branch
      // below for a commit after terminate, no error table treats this as a
      // successful call, so the result does not depend on the code.
      returnValue = global_constants.SCORM_FALSE;
    } else if (checkTerminated && this.isTerminated()) {
      const errorCode = this._error_codes.COMMIT_AFTER_TERM ?? 0;
      this.throwSCORMError("api", errorCode);
      // Per SCORM 2004 3rd Ed RTE 3.1.4.3: return "false" for error 143
      if (errorCode === 143) returnValue = global_constants.SCORM_FALSE;
    } else {
      const result = this.storeData(false, trigger);
      const errorCode = result.errorCode ?? 0;
      if (errorCode > 0) {
        // Log detailed error information before throwing SCORM error
        if (result.errorMessage) {
          this.apiLog(
            "commit",
            `Commit failed with error: ${result.errorMessage}`,
            LogLevelEnum.ERROR,
          );
        }
        if (result.errorDetails) {
          this.apiLog(
            "commit",
            `Error details: ${JSON.stringify(result.errorDetails)}`,
            LogLevelEnum.DEBUG,
          );
        }
        this.throwSCORMError("api", errorCode);
      }
      const resultValue = result?.result ?? global_constants.SCORM_FALSE;
      returnValue = typeof resultValue === "boolean" ? String(resultValue) : resultValue;

      this.apiLog(callbackName, " Result: " + returnValue, LogLevelEnum.DEBUG, "HttpRequest");

      if (checkTerminated && errorCode === 0) this.lastErrorCode = "0";

      this.processListeners(callbackName);

      // Fire async offline sync in background if needed
      if (
        this.settings.enableOfflineSupport &&
        this._offlineStorageService &&
        this._offlineStorageService.isDeviceOnline() &&
        this._courseId
      ) {
        void this._offlineStorageService
          .hasPendingOfflineData(this._courseId)
          .then((hasPendingData) => {
            if (hasPendingData) {
              this.apiLog(callbackName, "Syncing pending offline data", LogLevelEnum.INFO);
              void this._offlineStorageService?.syncOfflineData().then((syncSuccess) => {
                if (syncSuccess) {
                  this.apiLog(callbackName, "Successfully synced offline data", LogLevelEnum.INFO);
                } else {
                  this.apiLog(callbackName, "Failed to sync some offline data", LogLevelEnum.WARN);
                }
              });
            }
          });
      }
    }

    this.apiLog(callbackName, "returned: " + returnValue, LogLevelEnum.INFO);

    // Only clear error if we actually performed a commit (not a state error)
    if (!this.isNotInitialized() && !(checkTerminated && this.isTerminated())) {
      this.clearSCORMError(returnValue);
    }

    return returnValue;
  }

  /**
   * Returns last error code
   * @param {string} callbackName
   * @return {string}
   */
  getLastError(callbackName: string): string {
    const returnValue = String(this.lastErrorCode);

    this.processListeners(callbackName);

    this.apiLog(callbackName, "returned: " + returnValue, LogLevelEnum.INFO);

    return returnValue;
  }

  /**
   * Returns the errorNumber error description
   *
   * @param {string} callbackName
   * @param {(string|number)} CMIErrorCode
   * @return {string} - Error description string (max 255 chars per spec)
   */
  getErrorString(callbackName: string, CMIErrorCode: string | number): string {
    let returnValue = "";

    if (CMIErrorCode !== null && CMIErrorCode !== "") {
      returnValue = this.getLmsErrorMessageDetails(CMIErrorCode);
      this.processListeners(callbackName);
    }

    // Per SCORM spec: GetErrorString return value max length is 255 characters
    if (returnValue.length > 255) {
      returnValue = returnValue.substring(0, 255);
    }

    this.apiLog(callbackName, "returned: " + returnValue, LogLevelEnum.INFO);

    return returnValue;
  }

  /**
   * Returns a comprehensive description of the errorNumber error.
   *
   * @param {string} callbackName
   * @param {(string|number)} CMIErrorCode
   * @return {string}
   */
  getDiagnostic(callbackName: string, CMIErrorCode: string | number): string {
    let returnValue = "";

    // Per SCORM spec: empty string requests diagnostic for the last error
    const errorCode = CMIErrorCode === "" ? String(this.lastErrorCode) : CMIErrorCode;

    if (errorCode !== null && errorCode !== "") {
      // Check for custom diagnostic message first (set by throwSCORMError)
      // Only use custom diagnostic if requesting info about the last error
      const customDiagnostic = this._errorHandlingService.lastDiagnostic;
      if (customDiagnostic && String(errorCode) === String(this.lastErrorCode)) {
        returnValue = customDiagnostic;
      } else {
        returnValue = this.getLmsErrorMessageDetails(errorCode, true);
      }
      this.processListeners(callbackName);
    }

    // Per SCORM spec: GetDiagnostic return value max length is 255 characters
    if (returnValue.length > 255) {
      returnValue = returnValue.substring(0, 255);
    }

    this.apiLog(callbackName, "returned: " + returnValue, LogLevelEnum.INFO);

    return returnValue;
  }

  /**
   * Checks the LMS state and ensures it has been initialized.
   *
   * @param {boolean} checkTerminated
   * @param {number} beforeInitError
   * @param {number} afterTermError
   * @return {boolean}
   */
  checkState(checkTerminated: boolean, beforeInitError: number, afterTermError: number): boolean {
    if (this.isNotInitialized()) {
      this.throwSCORMError("api", beforeInitError);
      return false;
    } else if (checkTerminated && this.isTerminated()) {
      this.throwSCORMError("api", afterTermError);
      return false;
    }

    return true;
  }

  /**
   * Checks ID uniqueness in the objectives and interaction-objectives collections.
   * SCORM 2004 RTE 4.2.9 permits repeated interaction IDs for journaling; only
   * the objective IDs within each interaction must be unique. RTE 4.2.17 also
   * requires unique IDs in the top-level objectives collection.
   *
   * @param {string} CMIElement - The element path (e.g., "cmi.objectives.0.id")
   * @param {string} value - The ID value being set
   * @return {boolean} - True if a duplicate would be created, false otherwise
   * @protected
   */
  protected _checkForDuplicateId(CMIElement: string, value: string): boolean {
    /**
     * Helper to safely get a CMIArray property from an object
     * @param obj - Object to check
     * @param prop - Property name to get
     * @returns The CMIArray if it exists, undefined otherwise
     */
    const getCMIArrayProperty = (obj: unknown, prop: string): CMIArray | undefined => {
      if (obj && typeof obj === "object" && prop in obj) {
        const value = (obj as Record<string, unknown>)[prop];
        return value instanceof CMIArray ? value : undefined;
      }
      return undefined;
    };

    /**
     * Helper to check for duplicate ID in a CMIArray
     * @param array - The CMIArray to check
     * @param currentIndex - Index to skip (the current item being set)
     * @param idValue - The ID value to check for duplicates
     * @returns True if a duplicate is found, false otherwise
     */
    const hasDuplicateId = (array: CMIArray, currentIndex: number, idValue: string): boolean => {
      for (let i = 0; i < array.childArray.length; i++) {
        if (i !== currentIndex) {
          const child = array.childArray[i];
          if (child && typeof child === "object" && "id" in child && child.id === idValue) {
            return true;
          }
        }
      }
      return false;
    };

    // Match objectives: cmi.objectives.n.id
    const objectivesMatch = CMIElement.match(/^cmi\.objectives\.(\d+)\.id$/);
    if (objectivesMatch && objectivesMatch[1]) {
      const currentIndex = parseInt(objectivesMatch[1], 10);
      const objectives = getCMIArrayProperty(this.cmi, "objectives");
      if (objectives) {
        return hasDuplicateId(objectives, currentIndex, value);
      }
      return false;
    }

    // Match interaction objectives: cmi.interactions.n.objectives.m.id
    const interactionObjectivesMatch = CMIElement.match(
      /^cmi\.interactions\.(\d+)\.objectives\.(\d+)\.id$/,
    );
    if (
      interactionObjectivesMatch &&
      interactionObjectivesMatch[1] &&
      interactionObjectivesMatch[2]
    ) {
      const interactionIndex = parseInt(interactionObjectivesMatch[1], 10);
      const currentObjIndex = parseInt(interactionObjectivesMatch[2], 10);
      const interactions = getCMIArrayProperty(this.cmi, "interactions");
      if (interactions) {
        const interaction = interactions.childArray[interactionIndex];
        if (interaction) {
          const objectives = getCMIArrayProperty(interaction, "objectives");
          if (objectives) {
            return hasDuplicateId(objectives, currentObjIndex, value);
          }
        }
      }
      return false;
    }

    return false;
  }

  /**
   * Returns the message that corresponds to errorNumber
   * APIs that inherit BaseAPI should override this function
   *
   * @param {(string|number)} _errorNumber
   * @param {boolean} _detail
   * @return {string}
   * @abstract
   */
  getLmsErrorMessageDetails(_errorNumber: string | number, _detail: boolean = false): string {
    throw new Error("The getLmsErrorMessageDetails method has not been implemented");
  }

  /**
   * Gets the value for the specific element.
   * APIs that inherit BaseAPI should override this function
   *
   * @param {string} _CMIElement
   * @return {string}
   * @abstract
   */
  getCMIValue(_CMIElement: string): string {
    throw new Error("The getCMIValue method has not been implemented");
  }

  /**
   * Sets the value for the specific element.
   * APIs that inherit BaseAPI should override this function
   *
   * @param {string} _CMIElement
   * @param {any} _value
   * @return {string}
   * @abstract
   */
  setCMIValue(_CMIElement: string, _value: any): string {
    throw new Error("The setCMIValue method has not been implemented");
  }

  /**
   * Shared API method to set a value for a given element.
   * Delegates to CMIValueAccessService for the complex traversal logic.
   *
   * @param {string} methodName
   * @param {boolean} scorm2004
   * @param {string} CMIElement
   * @param {any} value
   * @return {string}
   */
  _commonSetCMIValue(
    methodName: string,
    scorm2004: boolean,
    CMIElement: string,
    value: any,
  ): string {
    const result = this._cmiValueAccessService.setCMIValue(
      methodName,
      scorm2004,
      CMIElement,
      value,
    );
    // Record a successful write so GetValue can distinguish "never set" from an
    // explicit empty value (e.g. SetValue(x, "")). Tracking here covers both the
    // public SetValue path and loadFromJSON, which also routes through here.
    if (result === global_constants.SCORM_TRUE) {
      this._setCMIElements.add(CMIElement);
    }
    return result;
  }

  /**
   * Gets a value from the CMI Object.
   * Delegates to CMIValueAccessService for the complex traversal logic.
   *
   * @param {string} methodName
   * @param {boolean} scorm2004
   * @param {string} CMIElement
   * @return {any}
   */
  _commonGetCMIValue(methodName: string, scorm2004: boolean, CMIElement: string): any {
    return this._cmiValueAccessService.getCMIValue(methodName, scorm2004, CMIElement);
  }

  /**
   * Hook invoked by getValue after a successful resolution. Standards that must
   * distinguish "implemented but never set, no default value" from a
   * legitimately empty value override this to raise VALUE_NOT_INITIALIZED.
   * Default is a no-op, so SCORM 1.2 / AICC keep returning "" with code 0.
   *
   * @param {string} _CMIElement - the element that was read
   * @param {any} _returnValue - the value getCMIValue resolved
   * @protected
   */
  protected checkUninitializedGet(_CMIElement: string, _returnValue: any): void {
    // No-op by default; see Scorm2004API for the 403 (value not initialized) gate.
  }

  /**
   * Returns true if the API's current state is STATE_INITIALIZED
   *
   * @return {boolean}
   */
  isInitialized(): boolean {
    return this.currentState === global_constants.STATE_INITIALIZED;
  }

  /**
   * Returns true if the API's current state is STATE_NOT_INITIALIZED
   *
   * @return {boolean}
   */
  isNotInitialized(): boolean {
    return this.currentState === global_constants.STATE_NOT_INITIALIZED;
  }

  /**
   * Returns true if the API's current state is STATE_TERMINATED
   *
   * @return {boolean}
   */
  isTerminated(): boolean {
    return this.currentState === global_constants.STATE_TERMINATED;
  }

  /**
   * Provides a mechanism for attaching to a specific SCORM event.
   * This method allows you to register a callback function that will be executed
   * when the specified event occurs.
   *
   * @param {string} listenerName - The name of the event to listen for (e.g., "Initialize", "Terminate", "GetValue", "SetValue", "Commit")
   * @param {function} callback - The function to execute when the event occurs. The callback will receive relevant event data.
   * @example
   * // Listen for Initialize events
   * api.on("Initialize", function() {
   *   console.log("API has been initialized");
   * });
   *
   * // Listen for SetValue events
   * api.on("SetValue", function(element, value) {
   *   console.log("Setting " + element + " to " + value);
   * });
   */
  on(listenerName: string, callback: ScormEventCallback) {
    this._eventService.on(listenerName, callback);
  }

  /**
   * Provides a mechanism for detaching a specific SCORM event listener.
   * This method removes a previously registered callback for an event.
   * Both the event name and the callback reference must match what was used in the 'on' method.
   *
   * @param {string} listenerName - The name of the event to stop listening for
   * @param {function} callback - The callback function to remove
   * @example
   * // Remove a specific listener
   * const myCallback = function() { console.log("API initialized"); };
   * api.on("Initialize", myCallback);
   * // Later, when you want to remove it:
   * api.off("Initialize", myCallback);
   */
  off(listenerName: string, callback: ScormEventCallback) {
    this._eventService.off(listenerName, callback);
  }

  /**
   * Provides a mechanism for clearing all listeners from a specific SCORM event.
   * This method removes all callbacks registered for the specified event.
   *
   * @param {string} listenerName - The name of the event to clear all listeners for
   * @example
   * // Remove all listeners for the Initialize event
   * api.clear("Initialize");
   */
  clear(listenerName: string) {
    this._eventService.clear(listenerName);
  }

  /**
   * Processes any 'on' listeners that have been created for a specific event.
   * This method is called internally when SCORM events occur to notify all registered listeners.
   * It triggers all callback functions registered for the specified event.
   *
   * @param {string} functionName - The name of the function/event that occurred
   * @param {string} CMIElement - Optional CMI element involved in the event
   * @param {any} value - Optional value associated with the event
   * @param {CommitEventContext} context - Optional context for commit lifecycle events
   */
  processListeners(
    functionName: string,
    CMIElement?: string,
    value?: any,
    context?: CommitEventContext,
  ) {
    if (context !== undefined) {
      this._eventService.processListeners(functionName, CMIElement, value, context);
    } else {
      this._eventService.processListeners(functionName, CMIElement, value);
    }
  }

  /**
   * Throws a SCORM error with the specified error number and optional message.
   * This method sets the last error code and can be used to indicate that an operation failed.
   * The error number should correspond to one of the standard SCORM error codes.
   *
   * @param {string} CMIElement
   * @param {number} errorNumber - The SCORM error code to set
   * @param {string} message - Optional custom error message to provide additional context
   * @example
   * // Throw a "not initialized" error
   * this.throwSCORMError(301, "The API must be initialized before calling GetValue");
   */
  throwSCORMError(
    CMIElement: string | undefined,
    errorNumber: number | undefined,
    message?: string,
    messageLevel?: LogLevel,
  ) {
    this._errorHandlingService.throwSCORMError(CMIElement, errorNumber ?? 0, message, messageLevel);
  }

  /**
   * Clears the last SCORM error code when an operation succeeds.
   * This method is typically called after successful API operations to reset the error state.
   * It only clears the error if the success parameter is "true".
   *
   * @param {string} success - A string indicating whether the operation succeeded ("true" or "false")
   * @example
   * // Clear error after successful operation
   * this.clearSCORMError("true");
   */
  clearSCORMError(success: string) {
    this._errorHandlingService.clearSCORMError(success);
  }

  /**
   * Sets one value during loadFromJSON / loadFromFlattenedJSON. Throws when the
   * value is rejected so the loader can skip it, and leaves lastErrorCode as it
   * was before the call either way.
   */
  private loadCMIValue(CMIElement: string, value: any): void {
    const previousErrorCode = this.lastErrorCode;
    this.lastErrorCode = "0";
    try {
      this.setCMIValue(CMIElement, value);
      if (this.lastErrorCode !== "0") {
        throw new Error(`SCORM error ${this.lastErrorCode}`);
      }
    } finally {
      this.lastErrorCode = previousErrorCode;
    }
  }

  /**
   * Load the CMI from a flattened JSON object.
   * This method populates the CMI data model from a flattened JSON structure
   * where keys represent CMI element paths (e.g., "cmi.core.student_id").
   *
   * @param {StringKeyMap} json - The flattened JSON object containing CMI data
   * @param {string} CMIElement - Optional base CMI element path to prepend to all keys
   * @example
   * // Load data from a flattened JSON structure
   * api.loadFromFlattenedJSON({
   *   "cmi.core.student_id": "12345",
   *   "cmi.core.student_name": "John Doe",
   *   "cmi.core.lesson_status": "incomplete"
   * });
   */
  loadFromFlattenedJSON(json: StringKeyMap, CMIElement?: string) {
    if (!CMIElement) {
      // by default, we start from a blank string because we're expecting each element to start with `cmi`
      CMIElement = "";
    }

    this._serializationService.loadFromFlattenedJSON(
      json,
      CMIElement,
      (CMIElement, value) => this.loadCMIValue(CMIElement, value),
      () => this.isNotInitialized(),
      (data: StringKeyMap) => {
        this.startingData = data;
      },
      (element, error) => {
        this.apiLog(
          "loadFromJSON",
          `Skipped invalid value for ${element}: ${String(error)}`,
          LogLevelEnum.WARN,
        );
      },
    );
  }

  /**
   * Returns a flattened JSON object representing the current CMI data.
   */
  getFlattenedCMI(): StringKeyMap {
    const snapshot = flatten(this.renderCMIToJSONObject());
    // toJSON leaves out the keyword elements. Cross-frame readers need them too,
    // including zero counts, without issuing stateful GetValue calls.
    const addKeywords = (model: BaseCMI & { toJSON?(): object }, path: string) => {
      for (const keyword of ["_version", "_children", "_count"]) {
        if (keyword in model) {
          snapshot[`${path}.${keyword}`] = String((model as unknown as StringKeyMap)[keyword]);
        }
      }
      for (const [name, child] of Object.entries(model.toJSON?.() ?? {})) {
        if (child instanceof BaseCMI) addKeywords(child, `${path}.${name}`);
      }
    };
    addKeywords(this.cmi, "cmi");
    return snapshot;
  }

  /**
   * Loads CMI data from a hierarchical JSON object.
   * This method populates the CMI data model from a nested JSON structure
   * that mirrors the CMI object hierarchy.
   *
   * @param {StringKeyMap} json - The hierarchical JSON object containing CMI data
   * @param {string} CMIElement - Optional base CMI element path to prepend to all keys
   * @example
   * // Load data from a hierarchical JSON structure
   * api.loadFromJSON({
   *   core: {
   *     student_id: "12345",
   *     student_name: "John Doe",
   *     lesson_status: "incomplete"
   *   },
   *   objectives: [
   *     { id: "obj1", score: { raw: 85 } }
   *   ]
   * });
   */
  loadFromJSON(json: StringKeyMap, CMIElement: string = "") {
    if (
      (!CMIElement || CMIElement === "") &&
      !Object.hasOwnProperty.call(json, "cmi") &&
      !Object.hasOwnProperty.call(json, "adl")
    ) {
      // providing a backward compatibility for the old v1 API
      CMIElement = "cmi";
    }
    this._serializationService.loadFromJSON(
      json,
      CMIElement,
      (CMIElement, value) => this.loadCMIValue(CMIElement, value),
      () => this.isNotInitialized(),
      (data: StringKeyMap) => {
        this.startingData = data;
      },
      (element, error) => {
        this.apiLog(
          "loadFromJSON",
          `Skipped invalid value for ${element}: ${String(error)}`,
          LogLevelEnum.WARN,
        );
      },
    );
  }

  /**
   * Render the CMI object to a JSON string for sending to an LMS.
   * This method serializes the current CMI data model to a JSON string.
   * The output format is controlled by the sendFullCommit setting.
   *
   * @return {string} A JSON string representation of the CMI data
   * @example
   * // Get the current CMI data as a JSON string
   * const jsonString = api.renderCMIToJSONString();
   * console.log(jsonString); // '{"core":{"student_id":"12345",...}}'
   */
  renderCMIToJSONString(): string {
    return this._serializationService.renderCMIToJSONString(this.cmi, this.settings.sendFullCommit);
  }

  /**
   * Returns a JavaScript object representing the current CMI data.
   * This method creates a plain JavaScript object that mirrors the
   * structure of the CMI data model, suitable for further processing.
   *
   * @return {StringKeyMap} A JavaScript object representing the CMI data
   * @example
   * // Get the current CMI data as a JavaScript object
   * const cmiObject = api.renderCMIToJSONObject();
   * console.log(cmiObject.core.student_id); // "12345"
   */
  renderCMIToJSONObject(): StringKeyMap {
    return this._serializationService.renderCMIToJSONObject(this.cmi, this.settings.sendFullCommit);
  }

  /**
   * Process an HTTP request
   *
   * @param {string} url - The URL to send the request to
   * @param {CommitObject | StringKeyMap | Array<any>} params - The parameters to send
   * @param {boolean} immediate - Whether to send the request immediately without waiting
   * @param {CommitTrigger} [trigger] - What initiated the commit
   * @returns {ResultObject} - The result of the request
   */
  processHttpRequest(
    url: string,
    params: CommitObject | StringKeyMap | Array<any>,
    immediate: boolean = false,
    trigger?: CommitTrigger,
  ): ResultObject {
    const sequence = ++this._commitSequence;
    this._pendingCommitCount += 1;

    let settled = false;
    let completionDeferred = false;
    const settle = (): void => {
      if (settled) {
        return;
      }

      settled = true;
      this._pendingCommitCount -= 1;
      if (this._pendingCommitCount === 0) {
        this._flushCommitSettleWaiters();
      }
    };

    try {
      const resolvedTrigger: CommitTrigger = trigger ?? (immediate ? "terminate" : "manual");
      let finalParams: CommitObject | StringKeyMap | Array<any> = params;

      if (immediate && this.settings.terminateCommitPayloadField) {
        const field = this.settings.terminateCommitPayloadField;
        if (Array.isArray(finalParams)) {
          finalParams = [...finalParams, `${encodeURIComponent(field)}=true`];
        } else if (finalParams && typeof finalParams === "object") {
          finalParams = { ...finalParams, [field]: true };
        }
      }

      if (this.settings.includeCommitSequence === true) {
        if (Array.isArray(finalParams)) {
          finalParams = [...finalParams, `commitSequence=${sequence}`];
        } else if (finalParams && typeof finalParams === "object") {
          finalParams = { ...finalParams, commitSequence: sequence };
        }
      }

      const finalUrl =
        immediate && this.settings.terminateCommitParam
          ? appendQueryParam(url, this.settings.terminateCommitParam, "true")
          : url;
      const metadata: CommitMetadata = {
        isTerminateCommit: immediate,
        trigger: resolvedTrigger,
        sequence,
      };
      const context: CommitEventContext = {
        url: finalUrl,
        trigger: resolvedTrigger,
        isTerminateCommit: immediate,
        sequence,
      };

      // If offline support is enabled and device is offline, store data locally instead of sending
      if (
        this.settings.enableOfflineSupport &&
        this._offlineStorageService &&
        !this._offlineStorageService.isDeviceOnline() &&
        this._courseId
      ) {
        this.apiLog(
          "processHttpRequest",
          "Device is offline, storing data locally",
          LogLevelEnum.INFO,
        );

        return this._offlineStorageService.storeOffline(this._courseId, finalParams, {
          learnerId: this.getOfflineLearnerId(),
          ...(this.captureOfflineSharedData && {
            writableSharedData: this.captureOfflineSharedData(),
          }),
          isTerminateCommit: immediate,
          sequence,
        });
      }

      // Otherwise, proceed with HTTP request (synchronous or async based on service)
      const apiLog = (functionName: string, message: any, level: LogLevelEnum, element?: string) =>
        this.apiLog(functionName, message, level, element);
      const processListeners = (functionName: string, CMIElement?: string, value?: any) => {
        if (functionName === "CommitSuccess" || functionName === "CommitError") {
          if (functionName === "CommitError" && typeof value === "number") {
            context.errorCode = value;
          }
          settle();
          this.processListeners(functionName, CMIElement, value, context);
        } else {
          this.processListeners(functionName, CMIElement, value);
        }
      };
      const result = this._httpService.processHttpRequest(
        finalUrl,
        finalParams,
        immediate,
        apiLog,
        processListeners,
        metadata,
        settle,
      );
      completionDeferred = this._httpService.reportsRequestCompletion === true;
      return result;
    } finally {
      if (!completionDeferred) {
        settle();
      }
    }
  }

  /**
   * Schedules a commit operation to occur after a specified delay.
   * This method is used to implement auto-commit functionality, where data
   * is periodically sent to the LMS without requiring explicit commit calls.
   *
   * @param {number} when - The number of milliseconds to wait before committing
   * @param {string} callback - The name of the commit event callback
   * @example
   * // Schedule a commit to happen in 60 seconds
   * api.scheduleCommit(60000, "commit");
   */
  scheduleCommit(when: number, callback: string) {
    if (!this._timeout) {
      this._timeout = new ScheduledCommit(this, when, callback);
      this.apiLog("scheduleCommit", "scheduled", LogLevelEnum.DEBUG, "");
    }
  }

  /**
   * Clears and cancels any currently scheduled commits.
   * This method is typically called when an explicit commit is performed
   * or when the API is terminated, to prevent redundant commits.
   *
   * @example
   * // Cancel any pending scheduled commits
   * api.clearScheduledCommit();
   */
  clearScheduledCommit() {
    if (this._timeout) {
      this._timeout.cancel();
      this._timeout = undefined;
      this.apiLog("clearScheduledCommit", "cleared", LogLevelEnum.DEBUG, "");
    }
  }

  /**
   * Checks if an object has a specific property, using multiple detection methods.
   * This method performs a thorough check for property existence by:
   * 1. Checking if it's an own property using Object.hasOwnProperty
   * 2. Checking if it's defined in the prototype with a property descriptor
   * 3. Checking if it's accessible via the 'in' operator (includes inherited properties)
   *
   * @param {StringKeyMap} StringKeyMap - The object to check for the property
   * @param {string} attribute - The property name to look for
   * @return {boolean} True if the property exists on the object or its prototype chain
   * @private
   *
   * @example
   * // Check for an own property
   * const obj = { name: "John" };
   * this._checkObjectHasProperty(obj, "name"); // Returns true
   *
   * @example
   * // Check for an inherited property
   * class Parent { get type() { return "parent"; } }
   * const child = Object.create(new Parent());
   * this._checkObjectHasProperty(child, "type"); // Returns true
   *
   * @example
   * // Check for a non-existent property
   * const obj = { name: "John" };
   * this._checkObjectHasProperty(obj, "age"); // Returns false
   */
  private _checkObjectHasProperty(obj: StringKeyMap, attribute: string): boolean {
    // Handle primitives - they don't have custom properties and 'in' operator throws on them
    if (obj === null || obj === undefined || typeof obj !== "object") {
      return false;
    }
    return (
      Object.hasOwnProperty.call(obj, attribute) ||
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(obj), attribute) != null ||
      attribute in obj
    );
  }

  /**
   * Handles exceptions that occur when accessing CMI values.
   * This method delegates to the ErrorHandlingService to process exceptions
   * that occur during CMI data operations, ensuring consistent error handling
   * throughout the API.
   *
   * @param {string} CMIElement
   * @param {any} e - The exception that was thrown
   * @param {string} returnValue - The default return value to use if an error occurs
   * @return {string} Either the original returnValue or SCORM_FALSE if an error occurred
   * @private
   *
   * @example
   * // Handle a validation error when getting a CMI value
   * try {
   *   return this.getCMIValue("cmi.core.score.raw");
   * } catch (e) {
   *   return this.handleValueAccessException(e, "");
   * }
   *
   * @example
   * // Handle a general error when setting a CMI value
   * try {
   *   this.setCMIValue("cmi.core.lesson_status", "completed");
   *   return "true";
   * } catch (e) {
   *   return this.handleValueAccessException(e, "false");
   * }
   */
  private handleValueAccessException(CMIElement: string, e: any, returnValue: string): string {
    if (e instanceof ValidationError) {
      this.lastErrorCode = String(e.errorCode);
      // Per SCORM spec: GetValue returns "" on error, SetValue returns "false"
      // The caller passes the appropriate default, so we preserve it
      // Only override to "false" if returnValue wasn't already set to ""
      if (returnValue !== "") {
        returnValue = global_constants.SCORM_FALSE;
      }
      this.throwSCORMError(CMIElement, e.errorCode, e.errorMessage);
    } else {
      if (e instanceof Error && e.message) {
        this.throwSCORMError(CMIElement, this._error_codes.GENERAL, e.message);
      } else {
        this.throwSCORMError(CMIElement, this._error_codes.GENERAL, "Unknown error");
      }
    }
    return returnValue;
  }

  /**
   * Builds the commit object to be sent to the LMS.
   * This method delegates to the SerializationService to create a properly
   * formatted object containing the CMI data that needs to be sent to the LMS.
   * The format and content of the commit object depend on whether this is a
   * regular commit or a termination commit.
   *
   * @param {boolean} terminateCommit - Whether this is a termination commit
   * @return {CommitObject|StringKeyMap|Array} The formatted commit object
   * @protected
   *
   * @example
   * // Create a regular commit object
   * const regularCommit = this.getCommitObject(false);
   * // Result might be: { cmi: { core: { lesson_status: "incomplete" } } }
   *
   * @example
   * // Create a termination commit object (includes total_time)
   * const terminationCommit = this.getCommitObject(true);
   * // Result might be: { cmi: { core: { lesson_status: "completed", total_time: "PT1H30M" } } }
   */
  protected getCommitObject(terminateCommit: boolean): CommitObject | StringKeyMap | Array<any> {
    return this._serializationService.getCommitObject(
      terminateCommit,
      this.settings.alwaysSendTotalTime,
      this.settings.renderCommonCommitFields,
      (terminateCommit: boolean, includeTotalTime?: boolean) =>
        this.renderCommitObject(terminateCommit, includeTotalTime),
      (terminateCommit: boolean, includeTotalTime?: boolean) =>
        this.renderCommitCMI(terminateCommit, includeTotalTime),
      this.settings.logLevel,
    );
  }
}
