/**
 * This file contains interfaces for all services used in the scorm-again project.
 * These interfaces are used for dependency injection to improve testability.
 */

import {
  CommitEventContext,
  CommitMetadata,
  CommitObject,
  LogLevel,
  RefValue,
  ResultObject,
  Settings,
} from "../types/api_types";
import { ErrorCode } from "../constants/error_codes";
import { LogLevelEnum } from "../constants/enums";
import { BaseCMI } from "../cmi/common/base_cmi";
import { ValidationError } from "../exceptions";
import { StringKeyMap } from "../utilities";

/**
 * Interface for HTTP service
 */
export interface IHttpService {
  /**
   * Set this to true when a custom service defers request completion until after
   * processHttpRequest returns. Deferring services must also invoke onRequestComplete exactly
   * once when each request settles. Subclasses of AsynchronousHttpService inherit this flag and
   * must forward onRequestComplete, or at minimum forward processListeners so the CommitSuccess
   * or CommitError event can provide the fallback settlement signal.
   */
  readonly reportsRequestCompletion?: boolean;

  /**
   * Send the request to the LMS
   * @param {string} url - The URL to send the request to
   * @param {CommitObject|StringKeyMap|Array} params - The parameters to include in the request
   * @param {boolean} immediate - Whether to send the request immediately
   * @param {Function} apiLog - Function to log API messages
   * @param {Function} processListeners - Function to process event listeners
   * @param {CommitMetadata} metadata - Metadata describing the captured commit
   * @param {Function} onRequestComplete - Callback invoked after an asynchronous request settles
   * @return {ResultObject} - The result of the request (synchronous)
   */
  processHttpRequest(
    url: string,
    params: CommitObject | StringKeyMap | Array<any>,
    immediate: boolean,
    apiLog: (
      functionName: string,
      message: any,
      messageLevel: LogLevelEnum,
      CMIElement?: string,
    ) => void,
    processListeners: (functionName: string, CMIElement?: string, value?: any) => void,
    metadata?: CommitMetadata,
    onRequestComplete?: () => void,
  ): ResultObject;

  /**
   * Updates the service settings
   *
   * Optional: May be called when API settings are changed during runtime
   *
   * @param {Settings} settings - The new settings
   */
  updateSettings(settings: Settings): void;
}

/**
 * Callback type for SCORM event listeners.
 * Covers all dispatch signatures used by EventService.processListeners:
 * - Sequence events: (target: string) => void
 * - CommitError: (errorCode: number | undefined, context?: CommitEventContext) => void
 * - CommitSuccess: (context?: CommitEventContext) => void
 * - Regular events: (CMIElement: string, value: any) => void
 */
export type ScormEventCallback = (...args: any[]) => void;

/**
 * Interface for Event service
 */
export interface IEventService {
  /**
   * Provides a mechanism for attaching to a specific SCORM event
   *
   * @param {string} listenerName - The name of the listener
   * @param {ScormEventCallback} callback - The callback function to execute when the event occurs
   */
  on(listenerName: string, callback: ScormEventCallback): void;

  /**
   * Provides a mechanism for detaching a specific SCORM event listener
   *
   * @param {string} listenerName - The name of the listener to remove
   * @param {ScormEventCallback} callback - The callback function to remove
   */
  off(listenerName: string, callback: ScormEventCallback): void;

  /**
   * Provides a mechanism for clearing all listeners from a specific SCORM event
   *
   * @param {string} listenerName - The name of the listener to clear
   */
  clear(listenerName: string): void;

  /**
   * Processes any 'on' listeners that have been created
   *
   * @param {string} functionName - The name of the function that triggered the event
   * @param {string} CMIElement - The CMI element that was affected
   * @param {any} value - The value that was set
   * @param {CommitEventContext} context - Optional context for commit lifecycle events
   */
  processListeners(
    functionName: string,
    CMIElement?: string,
    value?: any,
    context?: CommitEventContext,
  ): void;

  /**
   * Resets the event service by clearing all listeners
   */
  reset(): void;
}

/**
 * Interface for Serialization service
 */
export interface ISerializationService {
  /**
   * Loads data from a flattened JSON object
   *
   * @param {object} json - The flattened JSON object
   * @param {string} CMIElement - The CMI element to load data into
   * @param {Function} setCMIValue - Function to set CMI values
   * @param {Function} isNotInitialized - Function to check if not initialized
   * @param {Function} setStartingData - Function to set starting data
   */
  loadFromFlattenedJSON(
    json: object,
    CMIElement: string,
    setCMIValue: (CMIElement: string, value: any) => void,
    isNotInitialized: () => boolean,
    setStartingData: (data: StringKeyMap) => void,
    onInvalidValue?: (element: string, error: unknown) => void,
  ): void;

  /**
   * Loads data from a JSON object
   *
   * @param {StringKeyMap|RefValue} json - The JSON object
   * @param {string} CMIElement - The CMI element to load data into
   * @param {Function} setCMIValue - Function to set CMI values
   * @param {Function} isNotInitialized - Function to check if not initialized
   * @param {Function} setStartingData - Function to set starting data
   */
  loadFromJSON(
    json: object,
    CMIElement: string,
    setCMIValue: (CMIElement: string, value: any) => void,
    isNotInitialized: () => boolean,
    setStartingData: (data: StringKeyMap) => void,
    onInvalidValue?: (element: string, error: unknown) => void,
  ): void;

  /**
   * Renders CMI data to a JSON string
   *
   * @param {BaseCMI|StringKeyMap} cmi - The CMI object
   * @param {boolean} sendFullCommit - Whether to send the full commit
   * @return {string} - The JSON string
   */
  renderCMIToJSONString(cmi: BaseCMI | StringKeyMap, sendFullCommit: boolean): string;

  /**
   * Renders CMI data to a JSON object
   *
   * @param {BaseCMI|StringKeyMap} cmi - The CMI object
   * @param {boolean} sendFullCommit - Whether to send the full commit
   * @return {object} - The JSON object
   */
  renderCMIToJSONObject(cmi: BaseCMI | StringKeyMap, sendFullCommit: boolean): StringKeyMap;

  /**
   * Gets a commit object for sending to the LMS
   *
   * @param {boolean} terminateCommit - Whether this is a termination commit
   * @param {boolean} alwaysSendTotalTime - Whether to always send total time
   * @param {Function|boolean} renderCommonCommitFields - Function to render common commit fields or boolean flag
   * @param {Function} renderCommitObject - Function to render the commit object
   * @param {Function} renderCommitCMI - Function to render the commit CMI
   * @param {LogLevel} apiLogLevel - The API log level
   * @return {CommitObject|StringKeyMap|Array<any>} - The commit object
   *
   * Note: The includeTotalTime parameter on the callback functions is optional and
   * may be omitted when always sending total time or during termination commits.
   */
  getCommitObject(
    terminateCommit: boolean,
    alwaysSendTotalTime: boolean,
    renderCommonCommitFields: boolean | ((commitObject: CommitObject) => boolean),
    renderCommitObject: (terminateCommit: boolean, includeTotalTime?: boolean) => CommitObject,
    renderCommitCMI: (
      terminateCommit: boolean,
      includeTotalTime?: boolean,
    ) => StringKeyMap | Array<any>,
    apiLogLevel: LogLevel,
  ): CommitObject | StringKeyMap | Array<any>;
}

/**
 * Interface for CMI Data service
 */
export interface ICMIDataService {
  /**
   * Updates the last error code
   *
   * @param {string} errorCode - The error code to set
   */
  updateLastErrorCode(errorCode: string): void;

  /**
   * Throws a SCORM error
   *
   * @param {string} CMIElement
   * @param {number} errorNumber - The error number
   * @param {string} message - The error message
   * @param {boolean} throwException - Whether to throw a ValidationError exception
   */
  throwSCORMError(
    CMIElement: string,
    errorNumber: number,
    message?: string,
    throwException?: boolean,
  ): void;

  /**
   * Sets a CMI value
   *
   * @param {StringKeyMap} cmi - The CMI object
   * @param {string} methodName - The method name
   * @param {boolean} scorm2004 - Whether this is SCORM 2004
   * @param {string} CMIElement - The CMI element
   * @param {any} value - The value to set
   * @param {boolean} isInitialized - Whether the API is initialized
   * @return {string} - The result of the operation
   */
  setCMIValue(
    cmi: StringKeyMap,
    methodName: string,
    scorm2004: boolean,
    CMIElement: string,
    value: any,
    isInitialized: boolean,
  ): string;

  /**
   * Gets a CMI value
   *
   * @param {StringKeyMap} cmi - The CMI object
   * @param {string} methodName - The method name
   * @param {boolean} scorm2004 - Whether this is SCORM 2004
   * @param {string} CMIElement - The CMI element
   * @return {string} - The CMI value
   */
  getCMIValue(
    cmi: StringKeyMap,
    methodName: string,
    scorm2004: boolean,
    CMIElement: string,
  ): string;
}

/**
 * Interface for Error Handling service
 */
export interface IErrorHandlingService {
  /**
   * Get the last error code
   *
   * @return {string} - The last error code
   */
  get lastErrorCode(): string;

  /**
   * Set the last error code
   *
   * @param {string} errorCode - The error code to set
   */
  set lastErrorCode(errorCode: string);

  /**
   * Get the last custom diagnostic message
   *
   * @return {string} - The last custom diagnostic message, or empty string if none
   */
  get lastDiagnostic(): string;

  /**
   * Throws a SCORM error
   *
   * @param {string} CMIElement
   * @param {number} errorNumber - The error number
   * @param {string} message - The error message
   */
  throwSCORMError(
    CMIElement: string | undefined,
    errorNumber: number,
    message?: string,
    messageLevel?: LogLevel,
  ): void;

  /**
   * Clears the last SCORM error code on success.
   *
   * @param {string} success - Whether the operation was successful
   */
  clearSCORMError(success: string): void;

  /**
   * Handles the error that occurs when trying to access a value
   *
   * @param {string} CMIElement
   * @param {ValidationError|Error|unknown} e - The exception that was thrown
   * @param {string} returnValue - The default return value
   * @return {string} - The return value after handling the exception
   */
  handleValueAccessException(CMIElement: string, e: unknown, returnValue: string): string;

  /**
   * Get the error codes object
   *
   * @return {ErrorCode} - The error codes object
   */
  get errorCodes(): ErrorCode;
}

/**
 * Interface for Logging service
 */
export interface ILoggingService {
  /**
   * Sets the log level
   *
   * @param {LogLevel} level - The log level to set
   */
  setLogLevel(level: LogLevel): void;

  /**
   * Gets the current log level
   *
   * @returns {LogLevel} The current log level
   */
  getLogLevel(): LogLevel;

  /**
   * Sets the log handler function
   *
   * @param {Function} handler - The function to handle log messages
   */
  setLogHandler(handler: (messageLevel: LogLevel, logMessage: string) => void): void;

  /**
   * Logs a message if the message level is greater than or equal to the current log level
   *
   * @param {LogLevel} messageLevel - The level of the message
   * @param {string} logMessage - The message to log
   */
  log(messageLevel: LogLevel, logMessage: string): void;

  /**
   * Log a message at ERROR level
   *
   * @param {string} logMessage - The message to log
   */
  error(logMessage: string): void;

  /**
   * Log a message at WARN level
   *
   * @param {string} logMessage - The message to log
   */
  warn(logMessage: string): void;

  /**
   * Log a message at INFO level
   *
   * @param {string} logMessage - The message to log
   */
  info(logMessage: string): void;

  /**
   * Log a message at DEBUG level
   *
   * @param {string} logMessage - The message to log
   */
  debug(logMessage: string): void;
}

/**
 * Interface for a service that manages offline storage and synchronization
 */
export interface IOfflineStorageService {
  /**
   * Store data offline when LMS is not available
   * @param {string} courseId - Identifier for the course
   * @param {CommitObject} commitData - The data to store offline
   * @param {Object} metadata - Optional terminate and sequence metadata captured with the commit
   * @returns {ResultObject} - Result of the storage operation (synchronous - uses localStorage)
   */
  storeOffline(
    courseId: string,
    commitData: CommitObject | StringKeyMap | Array<any>,
    metadata?: {
      learnerId?: string;
      writableSharedData?: Record<string, string>;
      isTerminateCommit?: boolean;
      sequence?: number;
    },
  ): ResultObject;

  /**
   * Read the data of every queued commit for the course and learner synchronously, oldest
   * first. Restoring applies each payload in turn, so a later partial commit only overrides
   * the values it contains. Returns an empty array when nothing is queued.
   */
  getPendingOfflineData?(
    courseId: string,
    learnerId: string,
  ): (CommitObject | StringKeyMap | Array<any>)[];

  /**
   * Get stored offline data for a course
   * @param {string} courseId - Identifier for the course
   * @returns {Promise<CommitObject|null>} - The stored data or null if not found
   */
  getOfflineData(courseId: string): Promise<CommitObject | StringKeyMap | Array<any> | null>;

  /**
   * Synchronize offline data with the LMS when connection is available
   *
   * Syncs only the current course and learner, including legacy items for this course.
   *
   * @returns {Promise<boolean>} - Success status of synchronization
   */
  syncOfflineData(): Promise<boolean>;

  /**
   * Check if there is pending offline data for a course
   * @param {string} courseId - Identifier for the course
   * @returns {Promise<boolean>} - Whether there is pending data
   */
  hasPendingOfflineData(courseId: string): Promise<boolean>;

  /**
   * Check if the device is currently online
   * @returns {boolean} - Online status
   */
  isDeviceOnline(): boolean;

  /**
   * Update the service settings
   *
   * Optional: May be called during API reset or settings changes
   *
   * @param {Settings} settings - The new settings
   */
  updateSettings(settings: Settings): void;
}
