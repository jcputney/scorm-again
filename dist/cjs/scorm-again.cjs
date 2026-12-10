'use strict';

const SECONDS_PER_SECOND = 1;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;
const CORS_SAFELISTED_CONTENT_TYPES = [
  "text/plain",
  "application/x-www-form-urlencoded",
  "multipart/form-data"
];
function isCorsSafelistedContentType(contentType) {
  const essence = ((contentType || "").split(";")[0] ?? "").trim().toLowerCase();
  return CORS_SAFELISTED_CONTENT_TYPES.includes(essence);
}
function isCrossOriginUrl(url) {
  if (typeof location === "undefined" || !location || !location.origin) return false;
  try {
    return new URL(url, location.href).origin !== location.origin;
  } catch {
    return false;
  }
}
const designations = {
  D: SECONDS_PER_DAY,
  H: SECONDS_PER_HOUR,
  M: SECONDS_PER_MINUTE,
  S: SECONDS_PER_SECOND
};
const getSecondsAsHHMMSS = (totalSeconds) => {
  if (!totalSeconds || totalSeconds <= 0) {
    return "00:00:00";
  }
  const hours = Math.floor(totalSeconds / SECONDS_PER_HOUR);
  const dateObj = new Date(totalSeconds * 1e3);
  const minutes = dateObj.getUTCMinutes();
  const seconds = dateObj.getSeconds();
  const ms = totalSeconds % 1;
  let msStr = "";
  if (countDecimals(ms) > 0) {
    if (countDecimals(ms) > 2) {
      msStr = ms.toFixed(2);
    } else {
      msStr = String(ms);
    }
    msStr = "." + msStr.split(".")[1];
  }
  return (hours + ":" + minutes + ":" + seconds).replace(/\b\d\b/g, "0$&") + msStr;
};
const getSecondsAsISODuration = (seconds) => {
  if (!seconds || seconds <= 0) {
    return "PT0S";
  }
  let duration = "P";
  let remainder = seconds;
  const designationEntries = Object.entries(designations);
  designationEntries.forEach(([designationsKey, current_seconds]) => {
    let value = Math.floor(remainder / current_seconds);
    remainder = remainder % current_seconds;
    if (countDecimals(remainder) > 2) {
      remainder = Number(Number(remainder).toFixed(2));
    }
    if (designationsKey === "S" && remainder > 0) {
      value = Number((value + remainder).toFixed(2));
    }
    if (value) {
      const needsTimeSeparator = (duration.indexOf("D") > 0 || ["H", "M", "S"].includes(designationsKey)) && duration.indexOf("T") === -1;
      if (needsTimeSeparator) {
        duration += "T";
      }
      duration += `${value}${designationsKey}`;
    }
  });
  return duration;
};
const getTimeAsSeconds = memoize(
  (timeString, timeRegex) => {
    if (typeof timeString === "number" || typeof timeString === "boolean") {
      timeString = String(timeString);
    }
    if (typeof timeRegex === "string") {
      timeRegex = new RegExp(timeRegex);
    }
    if (!timeString) {
      return 0;
    }
    if (!timeString.match(timeRegex)) {
      if (/^\d+(?:\.\d+)?$/.test(timeString)) {
        return Number(timeString);
      }
      return 0;
    }
    const parts = timeString.split(":");
    const hours = Number(parts[0]);
    const minutes = Number(parts[1]);
    const seconds = Number(parts[2]);
    return hours * 3600 + minutes * 60 + seconds;
  },
  // Custom key function to handle RegExp objects which can't be stringified
  (timeString, timeRegex) => {
    const timeStr = typeof timeString === "string" ? timeString : String(timeString ?? "");
    const regexStr = typeof timeRegex === "string" ? timeRegex : timeRegex?.toString() ?? "";
    return `${timeStr}:${regexStr}`;
  }
);
const getDurationAsSeconds = memoize(
  (duration, durationRegex) => {
    if (typeof durationRegex === "string") {
      durationRegex = new RegExp(durationRegex);
    }
    if (!duration || !duration?.match?.(durationRegex)) {
      return 0;
    }
    const [, years, months, weeks, days, hours, minutes, seconds] = new RegExp(durationRegex).exec?.(duration) ?? [];
    let result = 0;
    result += Number(seconds) || 0;
    result += Number(minutes) * 60 || 0;
    result += Number(hours) * 3600 || 0;
    result += Number(days) * (60 * 60 * 24) || 0;
    result += Number(weeks) * (60 * 60 * 24 * 7) || 0;
    result += Number(months) * (60 * 60 * 24 * 30) || 0;
    result += Number(years) * (60 * 60 * 24 * 365) || 0;
    return result;
  },
  // Custom key function to handle RegExp objects which can't be stringified
  (duration, durationRegex) => {
    const durationStr = duration ?? "";
    const regexStr = typeof durationRegex === "string" ? durationRegex : durationRegex?.toString() ?? "";
    return `${durationStr}:${regexStr}`;
  }
);
const validateISO8601Duration = memoize(
  (duration, durationRegex) => {
    if (typeof durationRegex === "string") {
      durationRegex = new RegExp(durationRegex);
    }
    return !(!duration || !duration?.match?.(durationRegex));
  }
);
function addTwoDurations(first, second, durationRegex) {
  const regex = new RegExp(durationRegex) ;
  return getSecondsAsISODuration(
    getDurationAsSeconds(first, regex) + getDurationAsSeconds(second, regex)
  );
}
function addHHMMSSTimeStrings(first, second, timeRegex) {
  if (typeof timeRegex === "string") {
    timeRegex = new RegExp(timeRegex);
  }
  return getSecondsAsHHMMSS(
    getTimeAsSeconds(first, timeRegex) + getTimeAsSeconds(second, timeRegex)
  );
}
function flatten(data) {
  const result = {};
  function recurse(cur, prop) {
    if (Object(cur) !== cur) {
      result[prop] = cur;
    } else if (Array.isArray(cur)) {
      cur.forEach((item, i) => {
        recurse(item, `${prop}[${i}]`);
      });
      if (cur.length === 0) result[prop] = [];
    } else {
      const keys = Object.keys(cur).filter((p) => Object.prototype.hasOwnProperty.call(cur, p));
      const isEmpty = keys.length === 0;
      keys.forEach((p) => {
        recurse(cur[p], prop ? `${prop}.${p}` : p);
      });
      if (isEmpty && prop) result[prop] = {};
    }
  }
  recurse(data, "");
  return result;
}
function unflatten(data) {
  if (Object(data) !== data || Array.isArray(data)) return data;
  const result = {};
  const pattern = /\.?([^.[\]]+)|\[(\d+)]/g;
  Object.keys(data).filter((p) => Object.prototype.hasOwnProperty.call(data, p)).forEach((p) => {
    let cur = result;
    let prop = "";
    const regex = new RegExp(pattern);
    Array.from(
      { length: p.match(new RegExp(pattern, "g"))?.length ?? 0 },
      () => regex.exec(p)
    ).forEach((m) => {
      if (m) {
        cur = cur[prop] ?? (cur[prop] = m[2] ? [] : {});
        prop = m[2] || m[1] || "";
      }
    });
    cur[prop] = data[p];
  });
  return result[""] ?? result;
}
function countDecimals(num) {
  if (Math.floor(num) === num || String(num)?.indexOf?.(".") < 0) return 0;
  const parts = num.toString().split(".")?.[1];
  return parts?.length ?? 0;
}
function formatMessage(functionName, message, CMIElement) {
  const baseLength = 20;
  let messageString = functionName ? `${String(functionName).padEnd(baseLength)}: ` : "";
  if (CMIElement) {
    const CMIElementBaseLength = 70;
    messageString += CMIElement;
    messageString = messageString.padEnd(CMIElementBaseLength);
  }
  messageString += message ?? "";
  return messageString;
}
function stringMatches(str, tester) {
  if (typeof str !== "string") {
    return false;
  }
  return new RegExp(tester).test(str);
}
function memoize(fn, keyFn, options) {
  const cache = /* @__PURE__ */ new Map();
  return ((...args) => {
    const key = keyFn ? keyFn(...args) : JSON.stringify(args);
    if (options?.maxKeyLength !== void 0 && key.length > options.maxKeyLength) {
      return fn(...args);
    }
    return cache.has(key) ? cache.get(key) : (() => {
      const result = fn(...args);
      if (options?.maxEntries !== void 0 && cache.size >= options.maxEntries) {
        cache.delete(cache.keys().next().value);
      }
      cache.set(key, result);
      return result;
    })();
  });
}
function parseNavigationRequest(navRequest) {
  const validCommands = /* @__PURE__ */ new Set([
    "start",
    "resumeAll",
    "continue",
    "previous",
    "choice",
    "jump",
    "exit",
    "exitAll",
    "abandon",
    "abandonAll",
    "suspendAll",
    "_none_"
  ]);
  const trimmed = navRequest.trim();
  if (!trimmed) {
    return {
      command: "_none_",
      targetActivityId: null,
      valid: false,
      error: "Empty navigation request"
    };
  }
  if (validCommands.has(trimmed)) {
    return {
      command: trimmed,
      targetActivityId: null,
      valid: true
    };
  }
  const dotIndex = trimmed.indexOf(".");
  if (dotIndex > 0) {
    const command = trimmed.substring(0, dotIndex);
    const targetActivityId = trimmed.substring(dotIndex + 1);
    if ((command === "choice" || command === "jump") && targetActivityId) {
      if (/^[a-zA-Z0-9._-]+$/.test(targetActivityId)) {
        return {
          command,
          targetActivityId,
          valid: true
        };
      } else {
        return {
          command: "_none_",
          targetActivityId: null,
          valid: false,
          error: `Invalid target activity ID: contains disallowed characters`
        };
      }
    }
  }
  return {
    command: "_none_",
    targetActivityId: null,
    valid: false,
    error: `Unrecognized navigation command: "${trimmed}"`
  };
}

const appendQueryParam = (url, name, value) => {
  const fragmentIndex = url.indexOf("#");
  const baseUrl = fragmentIndex === -1 ? url : url.slice(0, fragmentIndex);
  const fragment = fragmentIndex === -1 ? "" : url.slice(fragmentIndex);
  const separator = baseUrl.includes("?") ? baseUrl.endsWith("?") || baseUrl.endsWith("&") ? "" : "&" : "?";
  const queryParam = `${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`;
  return `${baseUrl}${separator}${queryParam}${fragment}`;
};

class BaseCMI {
  /**
   * Flag used during JSON serialization to allow getter access without initialization checks.
   * When true, getters can be accessed before the API is initialized, which is necessary
   * for serializing the CMI data structure to JSON format.
   */
  jsonString = false;
  _cmi_element;
  _initialized = false;
  /**
   * Constructor for BaseCMI
   * @param {string} cmi_element
   */
  constructor(cmi_element) {
    this._cmi_element = cmi_element;
  }
  /**
   * Getter for _initialized
   * @return {boolean}
   */
  get initialized() {
    return this._initialized;
  }
  /**
   * Called when the API has been initialized after the CMI has been created
   */
  initialize() {
    this._initialized = true;
  }
}
class BaseRootCMI extends BaseCMI {
  _start_time;
  /**
   * Start time of the session
   * @type {number | undefined}
   * @protected
   */
  get start_time() {
    return this._start_time;
  }
  /**
   * Setter for start_time. Can only be called once.
   */
  setStartTime() {
    if (this._start_time === void 0) {
      this._start_time = (/* @__PURE__ */ new Date()).getTime();
    } else {
      throw new Error("Start time has already been set.");
    }
  }
}

class BaseScormValidationError extends Error {
  constructor(CMIElement, errorCode) {
    super(`${CMIElement} : ${errorCode.toString()}`);
    this._errorCode = errorCode;
    Object.setPrototypeOf(this, BaseScormValidationError.prototype);
  }
  _errorCode;
  /**
   * Getter for _errorCode
   * @return {number}
   */
  get errorCode() {
    return this._errorCode;
  }
}
class ValidationError extends BaseScormValidationError {
  /**
   * Constructor to take in an error message and code
   * @param {string} CMIElement
   * @param {number} errorCode
   * @param {string} errorMessage
   * @param {string} detailedMessage
   */
  constructor(CMIElement, errorCode, errorMessage, detailedMessage) {
    super(CMIElement, errorCode);
    this.message = `${CMIElement} : ${errorMessage}`;
    this._errorMessage = errorMessage;
    if (detailedMessage) {
      this._detailedMessage = detailedMessage;
    }
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
  _errorMessage;
  _detailedMessage = "";
  /**
   * Getter for _errorMessage
   * @return {string}
   */
  get errorMessage() {
    return this._errorMessage;
  }
  /**
   * Getter for _detailedMessage
   * @return {string}
   */
  get detailedMessage() {
    return this._detailedMessage;
  }
}

const global_constants = {
  SCORM_TRUE: "true",
  SCORM_FALSE: "false",
  STATE_NOT_INITIALIZED: 0,
  STATE_INITIALIZED: 1,
  STATE_TERMINATED: 2
};
const scorm12_constants = {
  // Children lists
  cmi_children: "core,suspend_data,launch_data,comments,objectives,student_data,student_preference,interactions",
  core_children: "student_id,student_name,lesson_location,credit,lesson_status,entry,score,total_time,lesson_mode,exit,session_time",
  score_children: "raw,min,max",
  objectives_children: "id,score,status",
  correct_responses_children: "pattern",
  student_data_children: "mastery_score,max_time_allowed,time_limit_action",
  student_preference_children: "audio,language,speed,text",
  interactions_children: "id,objectives,time,type,correct_responses,weighting,student_response,result,latency",
  error_descriptions: {
    "0": {
      basicMessage: "No Error",
      detailMessage: "No error occurred, the previous API call was successful."
    },
    "101": {
      basicMessage: "General Exception",
      detailMessage: "No specific error code exists to describe the error."
    },
    "201": {
      basicMessage: "Invalid argument error",
      detailMessage: "Indicates that an argument represents an invalid data model element or is otherwise incorrect."
    },
    "202": {
      basicMessage: "Element cannot have children",
      detailMessage: 'Indicates that LMSGetValue was called with a data model element name that ends in "_children" for a data model element that does not support the "_children" suffix.'
    },
    "203": {
      basicMessage: "Element not an array - cannot have count",
      detailMessage: 'Indicates that LMSGetValue was called with a data model element name that ends in "_count" for a data model element that does not support the "_count" suffix.'
    },
    "301": {
      basicMessage: "Not initialized",
      detailMessage: "Indicates that an API call was made before the call to lmsInitialize."
    },
    "401": {
      basicMessage: "Not implemented error",
      detailMessage: "The data model element indicated in a call to LMSGetValue or LMSSetValue is valid, but was not implemented by this LMS. SCORM 1.2 defines a set of data model elements as being optional for an LMS to implement."
    },
    "402": {
      basicMessage: "Invalid set value, element is a keyword",
      detailMessage: 'Indicates that LMSSetValue was called on a data model element that represents a keyword (elements that end in "_children" and "_count").'
    },
    "403": {
      basicMessage: "Element is read only",
      detailMessage: "LMSSetValue was called with a data model element that can only be read."
    },
    "404": {
      basicMessage: "Element is write only",
      detailMessage: "LMSGetValue was called on a data model element that can only be written to."
    },
    "405": {
      basicMessage: "Incorrect Data Type",
      detailMessage: "LMSSetValue was called with a value that is not consistent with the data format of the supplied data model element."
    },
    "407": {
      basicMessage: "Element Value Out Of Range",
      detailMessage: "The numeric value supplied to a LMSSetValue call is outside of the numeric range allowed for the supplied data model element."
    },
    "408": {
      basicMessage: "Data Model Dependency Not Established",
      detailMessage: "Some data model elements cannot be set until another data model element was set. This error condition indicates that the prerequisite element was not set before the dependent element."
    }
  }
};
const scorm2004_constants = {
  // Children lists
  cmi_children: "_version,comments_from_learner,comments_from_lms,completion_status,completion_threshold,credit,entry,exit,interactions,launch_data,learner_id,learner_name,learner_preference,location,max_time_allowed,mode,objectives,progress_measure,scaled_passing_score,score,session_time,success_status,suspend_data,time_limit_action,total_time",
  comments_children: "comment,timestamp,location",
  score_children: "max,raw,scaled,min",
  objectives_children: "progress_measure,completion_status,success_status,description,score,id",
  correct_responses_children: "pattern",
  student_preference_children: "audio_level,audio_captioning,delivery_speed,language",
  interactions_children: "id,type,objectives,timestamp,correct_responses,weighting,learner_response,result,latency,description",
  adl_data_children: "id,store",
  error_descriptions: {
    "0": {
      basicMessage: "No Error",
      detailMessage: "No error occurred, the previous API call was successful."
    },
    "101": {
      basicMessage: "General Exception",
      detailMessage: "No specific error code exists to describe the error."
    },
    "102": {
      basicMessage: "General Initialization Failure",
      detailMessage: "Call to Initialize failed for an unknown reason."
    },
    "103": {
      basicMessage: "Already Initialized",
      detailMessage: "Call to Initialize failed because Initialize was already called."
    },
    "104": {
      basicMessage: "Content Instance Terminated",
      detailMessage: "Call to Initialize failed because Terminate was already called."
    },
    "111": {
      basicMessage: "General Termination Failure",
      detailMessage: "Call to Terminate failed for an unknown reason."
    },
    "112": {
      basicMessage: "Termination Before Initialization",
      detailMessage: "Call to Terminate failed because it was made before the call to Initialize."
    },
    "113": {
      basicMessage: "Termination After Termination",
      detailMessage: "Call to Terminate failed because Terminate was already called."
    },
    "122": {
      basicMessage: "Retrieve Data Before Initialization",
      detailMessage: "Call to GetValue failed because it was made before the call to Initialize."
    },
    "123": {
      basicMessage: "Retrieve Data After Termination",
      detailMessage: "Call to GetValue failed because it was made after the call to Terminate."
    },
    "132": {
      basicMessage: "Store Data Before Initialization",
      detailMessage: "Call to SetValue failed because it was made before the call to Initialize."
    },
    "133": {
      basicMessage: "Store Data After Termination",
      detailMessage: "Call to SetValue failed because it was made after the call to Terminate."
    },
    "142": {
      basicMessage: "Commit Before Initialization",
      detailMessage: "Call to Commit failed because it was made before the call to Initialize."
    },
    "143": {
      basicMessage: "Commit After Termination",
      detailMessage: "Call to Commit failed because it was made after the call to Terminate."
    },
    "201": {
      basicMessage: "General Argument Error",
      detailMessage: "An invalid argument was passed to an API method (usually indicates that Initialize, Commit or Terminate did not receive the expected empty string argument."
    },
    "301": {
      basicMessage: "General Get Failure",
      detailMessage: "Indicates a failed GetValue call where no other specific error code is applicable. Use GetDiagnostic for more information."
    },
    "351": {
      basicMessage: "General Set Failure",
      detailMessage: "Indicates a failed SetValue call where no other specific error code is applicable. Use GetDiagnostic for more information."
    },
    "391": {
      basicMessage: "General Commit Failure",
      detailMessage: "Indicates a failed Commit call where no other specific error code is applicable. Use GetDiagnostic for more information."
    },
    "401": {
      basicMessage: "Undefined Data Model Element",
      detailMessage: "The data model element name passed to GetValue or SetValue is not a valid SCORM data model element."
    },
    "402": {
      basicMessage: "Unimplemented Data Model Element",
      detailMessage: "The data model element indicated in a call to GetValue or SetValue is valid, but was not implemented by this LMS. In SCORM 2004, this error would indicate an LMS that is not fully SCORM conformant."
    },
    "403": {
      basicMessage: "Data Model Element Value Not Initialized",
      detailMessage: "Attempt to read a data model element that has not been initialized by the LMS or through a SetValue call. This error condition is often reached during normal execution of a SCO."
    },
    "404": {
      basicMessage: "Data Model Element Is Read Only",
      detailMessage: "SetValue was called with a data model element that can only be read."
    },
    "405": {
      basicMessage: "Data Model Element Is Write Only",
      detailMessage: "GetValue was called on a data model element that can only be written to."
    },
    "406": {
      basicMessage: "Data Model Element Type Mismatch",
      detailMessage: "SetValue was called with a value that is not consistent with the data format of the supplied data model element."
    },
    "407": {
      basicMessage: "Data Model Element Value Out Of Range",
      detailMessage: "The numeric value supplied to a SetValue call is outside of the numeric range allowed for the supplied data model element."
    },
    "408": {
      basicMessage: "Data Model Dependency Not Established",
      detailMessage: "Some data model elements cannot be set until another data model element was set. This error condition indicates that the prerequisite element was not set before the dependent element."
    }
  }
};

const scorm12_errors$1 = scorm12_constants.error_descriptions;
class Scorm12ValidationError extends ValidationError {
  /**
   * Constructor to take in an error code
   * @param {string} CMIElement
   * @param {number} errorCode
   */
  constructor(CMIElement, errorCode) {
    if ({}.hasOwnProperty.call(scorm12_errors$1, String(errorCode))) {
      super(
        CMIElement,
        errorCode,
        scorm12_errors$1[String(errorCode)]?.basicMessage || "Unknown error",
        scorm12_errors$1[String(errorCode)]?.detailMessage
      );
    } else {
      super(
        CMIElement,
        101,
        scorm12_errors$1["101"]?.basicMessage,
        scorm12_errors$1["101"]?.detailMessage
      );
    }
    Object.setPrototypeOf(this, Scorm12ValidationError.prototype);
  }
}

const scorm2004_errors$1 = scorm2004_constants.error_descriptions;
class Scorm2004ValidationError extends ValidationError {
  /**
   * Constructor to take in an error code
   * @param {string} CMIElement
   * @param {number} errorCode
   */
  constructor(CMIElement, errorCode) {
    if ({}.hasOwnProperty.call(scorm2004_errors$1, String(errorCode))) {
      super(
        CMIElement,
        errorCode,
        scorm2004_errors$1[String(errorCode)]?.basicMessage || "Unknown error",
        scorm2004_errors$1[String(errorCode)]?.detailMessage
      );
    } else {
      super(
        CMIElement,
        101,
        scorm2004_errors$1["101"]?.basicMessage,
        scorm2004_errors$1["101"]?.detailMessage
      );
    }
    Object.setPrototypeOf(this, Scorm2004ValidationError.prototype);
  }
}

const global_errors = {
  GENERAL: 101,
  INITIALIZATION_FAILED: 101,
  INITIALIZED: 101,
  TERMINATED: 101,
  TERMINATION_FAILURE: 101,
  TERMINATION_BEFORE_INIT: 101,
  MULTIPLE_TERMINATION: 101,
  RETRIEVE_BEFORE_INIT: 101,
  RETRIEVE_AFTER_TERM: 101,
  STORE_BEFORE_INIT: 101,
  STORE_AFTER_TERM: 101,
  COMMIT_BEFORE_INIT: 101,
  COMMIT_AFTER_TERM: 101,
  ARGUMENT_ERROR: 101,
  CHILDREN_ERROR: 101,
  COUNT_ERROR: 101,
  GENERAL_GET_FAILURE: 101,
  GENERAL_SET_FAILURE: 101,
  GENERAL_COMMIT_FAILURE: 101,
  UNDEFINED_DATA_MODEL: 101,
  UNIMPLEMENTED_ELEMENT: 101,
  VALUE_NOT_INITIALIZED: 101,
  INVALID_SET_VALUE: 101,
  READ_ONLY_ELEMENT: 101,
  WRITE_ONLY_ELEMENT: 101,
  TYPE_MISMATCH: 101,
  VALUE_OUT_OF_RANGE: 101,
  DEPENDENCY_NOT_ESTABLISHED: 101
};
const scorm12_errors = {
  ...global_errors,
  TERMINATION_BEFORE_INIT: 301,
  RETRIEVE_BEFORE_INIT: 301,
  STORE_BEFORE_INIT: 301,
  COMMIT_BEFORE_INIT: 301,
  ARGUMENT_ERROR: 201,
  CHILDREN_ERROR: 202,
  COUNT_ERROR: 203,
  UNDEFINED_DATA_MODEL: 401,
  UNIMPLEMENTED_ELEMENT: 401,
  VALUE_NOT_INITIALIZED: 301,
  INVALID_SET_VALUE: 402,
  READ_ONLY_ELEMENT: 403,
  WRITE_ONLY_ELEMENT: 404,
  TYPE_MISMATCH: 405,
  // SCORM 1.2 has no out-of-range error code; an out-of-range value is reported
  // as 405 (incorrect data type), per the SCORM 1.2 RTE error table and the ADL
  // 1.2 CTS (DataModelValidator.checkScoreDecimal failure -> CMICategory 405).
  VALUE_OUT_OF_RANGE: 405,
  DEPENDENCY_NOT_ESTABLISHED: 408
};
const scorm2004_errors = {
  ...global_errors,
  INITIALIZATION_FAILED: 102,
  INITIALIZED: 103,
  TERMINATED: 104,
  TERMINATION_FAILURE: 111,
  TERMINATION_BEFORE_INIT: 112,
  MULTIPLE_TERMINATION: 113,
  MULTIPLE_TERMINATIONS: 113,
  RETRIEVE_BEFORE_INIT: 122,
  RETRIEVE_AFTER_TERM: 123,
  STORE_BEFORE_INIT: 132,
  STORE_AFTER_TERM: 133,
  COMMIT_BEFORE_INIT: 142,
  COMMIT_AFTER_TERM: 143,
  ARGUMENT_ERROR: 201,
  GENERAL_GET_FAILURE: 301,
  GENERAL_SET_FAILURE: 351,
  GENERAL_COMMIT_FAILURE: 391,
  UNDEFINED_DATA_MODEL: 401,
  UNIMPLEMENTED_ELEMENT: 402,
  VALUE_NOT_INITIALIZED: 403,
  READ_ONLY_ELEMENT: 404,
  WRITE_ONLY_ELEMENT: 405,
  TYPE_MISMATCH: 406,
  VALUE_OUT_OF_RANGE: 407,
  DEPENDENCY_NOT_ESTABLISHED: 408
};

class CMIArray extends BaseCMI {
  _errorCode;
  _errorClass;
  __children;
  childArray;
  /**
   * Constructor cmi *.n arrays
   * @param {object} params
   */
  constructor(params) {
    super(params.CMIElement);
    this.__children = params.children;
    this._errorCode = params.errorCode ?? scorm12_errors.GENERAL;
    this._errorClass = params.errorClass || BaseScormValidationError;
    this.childArray = [];
  }
  /**
   * Called when the API has been reset
   */
  reset(wipe = false) {
    this._initialized = false;
    if (wipe) {
      this.childArray = [];
    } else {
      for (let i = 0; i < this.childArray.length; i++) {
        this.childArray[i]?.reset();
      }
    }
  }
  /**
   * Getter for _children
   * @return {string}
   */
  get _children() {
    return this.__children;
  }
  /**
   * Setter for _children. Just throws an error.
   * @param {string} _children
   */
  set _children(_children) {
    throw new this._errorClass(this._cmi_element + "._children", this._errorCode);
  }
  /**
   * Getter for _count
   * @return {number}
   */
  get _count() {
    return this.childArray.length;
  }
  /**
   * Setter for _count. Just throws an error.
   * @param {number} _count
   */
  set _count(_count) {
    throw new this._errorClass(this._cmi_element + "._count", this._errorCode);
  }
  /**
   * toJSON for *.n arrays
   * @return {object}
   */
  toJSON() {
    this.jsonString = true;
    const result = {};
    for (let i = 0; i < this.childArray.length; i++) {
      result[i + ""] = this.childArray[i];
    }
    this.jsonString = false;
    return result;
  }
}

const NAVBoolean = {
  UNKNOWN: "unknown",
  TRUE: "true",
  FALSE: "false"
};
const SuccessStatus = {
  PASSED: "passed",
  FAILED: "failed",
  UNKNOWN: "unknown"
};
const CompletionStatus = {
  COMPLETED: "completed",
  INCOMPLETE: "incomplete",
  UNKNOWN: "unknown"
};
const LogLevelEnum = {
  _: 0,
  DEBUG: 1,
  INFO: 2,
  WARN: 3,
  ERROR: 4,
  NONE: 5
};

const DefaultSettings = {
  autocommit: false,
  autocommitSeconds: 10,
  throttleCommits: false,
  useAsynchronousCommits: false,
  sendFullCommit: true,
  lmsCommitUrl: false,
  dataCommitFormat: "json",
  commitRequestDataType: "application/json;charset=UTF-8",
  terminationCommitContentType: "text/plain;charset=UTF-8",
  autoProgress: false,
  logLevel: LogLevelEnum.ERROR,
  uninitializedGetLogLevel: LogLevelEnum.WARN,
  selfReportSessionTime: false,
  alwaysSendTotalTime: false,
  accumulateSessionTimeOnTerminate: false,
  renderCommonCommitFields: false,
  autoCompleteLessonStatus: false,
  strict_errors: true,
  xhrHeaders: {},
  xhrWithCredentials: false,
  fetchMode: "cors",
  asyncModeBeaconBehavior: "never",
  includeCommitSequence: false,
  responseHandler: async function(response) {
    if (typeof response !== "undefined") {
      let httpResult = null;
      try {
        if (typeof response.json === "function") {
          httpResult = await response.json();
        } else if (typeof response.text === "function") {
          const responseText = await response.text();
          if (responseText) {
            httpResult = JSON.parse(responseText);
          }
        }
      } catch (e) {
      }
      if (httpResult === null || !{}.hasOwnProperty.call(httpResult, "result")) {
        if (response.status === 200) {
          return {
            result: global_constants.SCORM_TRUE,
            errorCode: 0
          };
        } else {
          return {
            result: global_constants.SCORM_FALSE,
            errorCode: 101
          };
        }
      } else {
        return {
          result: httpResult.result,
          errorCode: typeof httpResult.errorCode === "number" ? httpResult.errorCode : httpResult.result === true || httpResult.result === global_constants.SCORM_TRUE ? 0 : 101
        };
      }
    }
    return {
      result: global_constants.SCORM_FALSE,
      errorCode: 101
    };
  },
  xhrResponseHandler: function(xhr) {
    if (typeof xhr !== "undefined") {
      let httpResult = null;
      if (xhr.status >= 200 && xhr.status <= 299) {
        try {
          httpResult = JSON.parse(xhr.responseText);
        } catch (e) {
        }
        if (httpResult === null || !{}.hasOwnProperty.call(httpResult, "result")) {
          return { result: global_constants.SCORM_TRUE, errorCode: 0 };
        }
        return {
          result: httpResult.result,
          errorCode: typeof httpResult.errorCode === "number" ? httpResult.errorCode : httpResult.result === true || httpResult.result === global_constants.SCORM_TRUE ? 0 : 101
        };
      } else {
        return { result: global_constants.SCORM_FALSE, errorCode: 101 };
      }
    }
    return { result: global_constants.SCORM_FALSE, errorCode: 101 };
  },
  requestHandler: function(commitObject) {
    return commitObject;
  },
  onLogMessage: defaultLogHandler,
  mastery_override: false,
  score_overrides_status: false,
  completion_status_on_failed: "completed",
  scoItemIds: [],
  scoItemIdValidator: false,
  globalObjectiveIds: [],
  // Offline support settings
  enableOfflineSupport: false,
  courseId: "",
  syncOnInitialize: true,
  syncOnTerminate: true,
  maxSyncAttempts: 5,
  // Multi-SCO support settings
  scoId: "",
  autoPopulateCommitMetadata: false,
  // HTTP service settings
  httpService: null,
  // Global learner preferences settings
  globalStudentPreferences: false
};
function defaultLogHandler(messageLevel, logMessage) {
  switch (messageLevel) {
    case "4":
    case 4:
    case "ERROR":
    case LogLevelEnum.ERROR:
      console.error(logMessage);
      break;
    case "3":
    case 3:
    case "WARN":
    case LogLevelEnum.WARN:
      console.warn(logMessage);
      break;
    case "2":
    case 2:
    case "INFO":
    case LogLevelEnum.INFO:
      console.info(logMessage);
      break;
    case "1":
    case 1:
    case "DEBUG":
    case LogLevelEnum.DEBUG:
      if (console.debug) {
        console.debug(logMessage);
      } else {
        console.log(logMessage);
      }
      break;
  }
}

const scorm12_regex = {
  /** CMIString256 - Character string, max 255 chars (RTE A.1) */
  CMIString256: "^[\\s\\S]{0,255}$",
  /** CMIString4096 - Character string, max 4096 chars (RTE A.1) */
  CMIString4096: "^[\\s\\S]{0,4096}$",
  /**
   * CMIString64000 - Extended character string, max 64000 chars
   *
   * SPEC COMPLIANCE NOTE:
   * The SCORM 1.2 specification defines cmi.suspend_data as CMIString4096 (max 4096 chars).
   * This implementation intentionally increases the limit to 64000 chars (matching SCORM 2004)
   * for the following reasons:
   *
   * 1. Modern content frequently exceeds 4096 chars due to JSON state serialization,
   *    base64 encoding, complex bookmark data, and rich interaction tracking
   * 2. The 4096 limit was set in 2001 when content was simpler; modern authoring tools
   *    routinely generate larger suspend_data
   * 3. Most LMS systems can handle larger values - the API shouldn't be the bottleneck
   * 4. Content that gets rejected has no recovery path, causing data loss
   * 5. Aligns with SCORM 2004's more practical 64000 char limit
   *
   * Used by: cmi.suspend_data (SCORM 1.2)
   *
   * Strict spec pattern would be: ^[\s\S]{0,4096}$
   */
  CMIString64000: "^[\\s\\S]{0,64000}$",
  /**
   * CMITime - Clock time in HH:MM:SS.SS format (RTE A.2)
   * Optional centiseconds (1-2 decimal digits) per spec.
   */
  CMITime: "^(?:[01]\\d|2[0123]):(?:[012345]\\d):(?:[012345]\\d)(\\.\\d{1,2})?$",
  /**
   * CMITimespan - Time interval in HHHH:MM:SS.SS format (RTE A.3)
   * We allow more digits for the hour to support values generated
   * by getSecondsAsHHMMSS which can produce larger hour values
   * (e.g., 17496:00:00 for very long durations).
   * Changed from minimum 2 digits to 1+ digits with no upper limit.
   */
  CMITimespan: "^([0-9]+):([0-9]{2}):([0-9]{2})(\\.\\d{1,2})?$",
  /**
   * CMIInteger - Non-negative integer (RTE A.4)
   *
   * SPEC COMPLIANCE NOTE:
   * The SCORM 1.2 specification defines CMIInteger as 0-65536 range.
   * This implementation intentionally omits range validation to support
   * legacy content that may exceed this limit in _count fields or other
   * integer values. Real-world content often violates the spec by storing
   * larger values, and strict enforcement would break compatibility.
   *
   * Affected elements:
   * - cmi.objectives._count
   * - cmi.interactions._count
   * - cmi.interactions.n.objectives._count
   * - cmi.interactions.n.correct_responses._count
   */
  CMIInteger: "^\\d+$",
  /** CMISInteger - Signed integer (RTE A.5) */
  CMISInteger: "^-?([0-9]+)$",
  /**
   * CMIDecimal - Signed decimal (RTE A.6)
   * We set practical limits on decimals to prevent abuse while maintaining
   * broad compatibility with legacy content.
   * Increased from 3 to 10 digits before decimal to match SCORM 2004 behavior.
   */
  CMIDecimal: "^-?(?=\\.?[0-9])([0-9]{0,10})(\\.[0-9]*)?$",
  /**
   * CMIIdentifier - Printable ASCII characters, max 255 chars (RTE A.7)
   *
   * SPEC COMPLIANCE NOTE:
   * The SCORM 1.2 specification defines CMIIdentifier as alphanumeric only:
   * letters (a-z, A-Z), numbers (0-9), hyphens (-), and underscores (_).
   * Spaces and periods are explicitly NOT allowed per spec.
   *
   * This implementation intentionally relaxes validation to accept all
   * printable ASCII characters (0x21-0x7E) plus whitespace to support
   * legacy content. Many real-world LMS systems and content packages use
   * identifiers that violate the strict spec (e.g., student IDs with spaces,
   * objective IDs with periods or special characters).
   *
   * Strict spec pattern would be: ^[A-Za-z0-9_-]{0,255}$
   *
   * Affected elements:
   * - cmi.core.student_id
   * - cmi.objectives.n.id
   * - cmi.interactions.n.id
   * - cmi.interactions.n.objectives.n.id
   */
  CMIIdentifier: "^[\\u0021-\\u007E\\s]{0,255}$",
  /** CMICredit - Vocabulary: credit or no-credit (RTE 3.4.2.1.3) */
  CMICredit: "^(credit|no-credit)$",
  /** CMIEntry - Vocabulary: ab-initio, resume, or empty (RTE 3.4.2.1.4) */
  CMIEntry: "^(ab-initio|resume|)$",
  /** CMILessonMode - Vocabulary: normal, browse, or review (RTE 3.4.2.1.10) */
  CMILessonMode: "^(normal|browse|review)$",
  /** CMITimeLimitAction - Vocabulary: action combinations (RTE 3.4.2.1.11) */
  CMITimeLimitAction: "^(exit,message|exit,no message|continue,message|continue,no message)$",
  /**
   * CMIFeedback - Relaxed for compatibility (normally CMIString255)
   *
   * SPEC COMPLIANCE NOTE:
   * The SCORM 1.2 specification defines CMIFeedback as CMIString255 (max 255 chars)
   * with format varying by interaction type (see RTE 3.4.2.7.5, 3.4.2.7.7).
   *
   * This implementation intentionally relaxes validation for two reasons:
   *
   * 1. LENGTH: Many legacy content packages store responses exceeding 255 chars,
   *    especially for fill-in and performance interaction types. Strict enforcement
   *    would break existing content with no user-facing benefit.
   *
   * 2. FORMAT: The spec requires type-specific formats (e.g., true-false accepts
   *    only "0"/"1"/"t"/"f", choice accepts comma-separated single chars). However:
   *    - Format validation requires knowing interaction type at validation time
   *    - Legacy content often uses non-standard formats
   *    - The SCO is responsible for response evaluation, not the API
   *    - Strict format validation provides minimal benefit vs. compatibility cost
   *
   * Affected elements:
   * - cmi.interactions.n.student_response
   * - cmi.interactions.n.correct_responses.n.pattern
   *
   * Strict spec pattern would be: ^[\s\S]{0,255}$ with type-specific subpatterns
   */
  CMIFeedback: "^[\\s\\S]*$",
  /** CMIIndex - Pattern for array index extraction */
  CMIIndex: "[._](\\d+).",
  /** CMIStatus - Lesson status vocabulary (RTE 3.4.2.2.3) */
  CMIStatus: "^(passed|completed|failed|incomplete|browsed)$",
  /** CMIStatus2 - Extended status vocabulary with "not attempted" (RTE 3.4.2.6.2) */
  CMIStatus2: "^(passed|completed|failed|incomplete|browsed|not attempted)$",
  /** CMIExit - Exit vocabulary (RTE 3.4.2.1.5) */
  CMIExit: "^(time-out|suspend|logout|)$",
  /** CMIType - Interaction type vocabulary (RTE 3.4.2.7.2) */
  CMIType: "^(true-false|choice|fill-in|matching|performance|sequencing|likert|numeric)$",
  /** CMIResult - Interaction result vocabulary (RTE 3.4.2.7.6) */
  CMIResult: "^(correct|wrong|unanticipated|neutral|-?(?=\\.?[0-9])[0-9]{0,10}(?:\\.[0-9]*)?)$",
  /** NAVEvent - Navigation event vocabulary (SCORM 1.2 extension) */
  NAVEvent: "^(_?(previous|continue|start|resumeAll|exit|exitAll|abandon|abandonAll|suspendAll|retry|retryAll)|choice|jump|_none_)$",
  /** score_range - Valid score range 0-100 (RTE 3.4.2.2.2) */
  score_range: "0#100",
  /** audio_range - Audio level range -1 to 100 (RTE 3.4.2.3.1) */
  audio_range: "-1#100",
  /** speed_range - Playback speed range -100 to 100 (RTE 3.4.2.3.2) */
  speed_range: "-100#100",
  /**
   * weighting_range - No longer used: SCORM 1.2 sets no range for
   * cmi.interactions.n.weighting. Kept because scorm12_regex is public API.
   * @deprecated
   */
  weighting_range: "-100#100",
  /** text_range - Text display preference -1 to 1 (RTE 3.4.2.3.3) */
  text_range: "-1#1"
};
const scorm2004_regex = {
  /** CMIString200 - Character string, max 200 chars (RTE C.1.1) */
  CMIString200: "^[\\u0000-\\uFFFF]{0,200}$",
  /** CMIString250 - Character string, max 250 chars (RTE C.1.1) */
  CMIString250: "^[\\u0000-\\uFFFF]{0,250}$",
  /** CMIString1000 - Character string, max 1000 chars (RTE C.1.1) */
  CMIString1000: "^[\\u0000-\\uFFFF]{0,1000}$",
  /** CMIString4000 - Character string, max 4000 chars (RTE C.1.1) */
  CMIString4000: "^[\\u0000-\\uFFFF]{0,4000}$",
  /** CMIString64000 - Character string, max 64000 chars (RTE C.1.1) */
  CMIString64000: "^[\\u0000-\\uFFFF]{0,64000}$",
  /**
   * CMILang - Language code per RFC 1766/RFC 3066 (RTE C.1.2)
   * Primary tag: 1-8 characters (ISO 639-1: 2, ISO 639-2: 3, or i/x for IANA/private)
   * Subtag: 1-8 alphanumeric characters
   */
  CMILang: "^([a-zA-Z]{1,8}|i|x)(-[a-zA-Z0-9]{1,8})*$|^$",
  /** CMILangString250 - String with optional language tag, max 250 chars (RTE C.1.3) */
  CMILangString250: "^({lang=([a-zA-Z]{1,8}|i|x)(-[a-zA-Z0-9]{1,8})*})?((?!\\{lang=)[\\s\\S]{0,250}$)?$",
  /** CMILangString - Optional language tag, no length cap; RTE C.1.3 SPM is a floor and is deliberately not enforced */
  CMILangString: "^({lang=([a-zA-Z]{1,8}|i|x)(-[a-zA-Z0-9]{1,8})*})?((?!\\{lang=)[\\s\\S]*$)?$",
  /** CMILangcr - Language tag pattern with content */
  CMILangcr: "^(({lang=([a-zA-Z]{1,8}|i|x)?(-[a-zA-Z0-9]{1,8})*}))([\\s\\S]*?)$",
  /** CMILangString250cr - String with optional language tag (carriage return variant) */
  CMILangString250cr: "^(({lang=([a-zA-Z]{1,8}|i|x)?(-[a-zA-Z0-9]{1,8})*})?([\\s\\S]{0,250})?)?$",
  /** CMILangString4000 - String with optional language tag, max 4000 chars (RTE C.1.3) */
  CMILangString4000: "^({lang=([a-zA-Z]{1,8}|i|x)(-[a-zA-Z0-9]{1,8})*})?((?!\\{lang=)[\\s\\S]{0,4000}$)?$",
  /**
   * CMITime - ISO 8601 timestamp format (RTE C.1.4)
   * Year range expanded from 1970-2038 to 1970-9999 to support future dates
   */
  CMITime: "^(19[7-9][0-9]|[2-9][0-9]{3})(?:-(0[1-9]|1[0-2])(?:-(0[1-9]|[1-2][0-9]|3[0-1])(?:T([0-1][0-9]|2[0-3])(?::[0-5][0-9](?::[0-5][0-9](?:\\.[0-9]{1,6})?)?(?:Z|[+-]([0-1][0-9]|2[0-3])(?::[0-5][0-9])?)?)?)?)?)?$",
  /** CMITimespan - ISO 8601 duration format (RTE C.1.5) */
  CMITimespan: "^P(?:([.,\\d]+)Y)?(?:([.,\\d]+)M)?(?:([.,\\d]+)W)?(?:([.,\\d]+)D)?(?:T?(?:([.,\\d]+)H)?(?:([.,\\d]+)M)?(?:(\\d+(?:\\.\\d{1,2})?)S)?)?$",
  /** CMIInteger - Non-negative integer (RTE C.1.6) */
  CMIInteger: "^\\d+$",
  /** CMISInteger - Signed integer (RTE C.1.7) */
  CMISInteger: "^-?([0-9]+)$",
  /**
   * CMIDecimal - Signed decimal (RTE C.1.8)
   * Spec allows unlimited digits, but we set practical limits to prevent abuse
   * while maintaining broad compatibility:
   * - Up to 10 digits before decimal (supports values up to 10 billion)
   * - Up to 18 digits after decimal (maintains precision for scientific use)
   */
  CMIDecimal: "^-?([0-9]{1,10})(\\.[0-9]{1,18})?$",
  /**
   * CMIIdentifier - Identifier with alphanumeric ending, max 250 chars (RTE C.1.9)
   * Must contain at least one word character (\w) and only allow: letters,
   * numbers, - ( ) + . : = @ ; $ _ ! * ' % / #
   * URN format is validated separately if string starts with "urn:"
   */
  CMIIdentifier: "^(?=.*\\w)[\\w\\-\\(\\)\\+\\.\\:\\=\\@\\;\\$\\_\\!\\*\\'\\%\\/\\#]{1,250}$",
  /** CMIShortIdentifier - Short identifier conforming to URI syntax, max 250 chars (RTE C.1.10) */
  CMIShortIdentifier: "^(?=.*\\w)[\\w\\-\\(\\)\\+\\.\\:\\=\\@\\;\\$\\_\\!\\*\\'\\%\\/\\#]{1,250}$",
  /** CMILongIdentifier - Long identifier supporting URN format, max 4000 chars (RTE C.1.11) */
  CMILongIdentifier: "^(?:(?!urn:)\\S{1,4000}|urn:[A-Za-z0-9-]{1,31}:\\S{1,4000}|.{1,4000})$",
  /** CMIFeedback - Unrestricted feedback text (RTE C.1.12) */
  CMIFeedback: "^[\\s\\S]*$",
  /** CMIIndex - Pattern for array index extraction */
  CMIIndex: "[._](\\d+).",
  /** CMIIndexStore - Pattern for stored index notation */
  CMIIndexStore: ".N(\\d+).",
  /** CMICStatus - Completion status vocabulary (RTE 4.1.4) */
  CMICStatus: "^(completed|incomplete|not attempted|unknown)$",
  /** CMISStatus - Success status vocabulary (RTE 4.1.11) */
  CMISStatus: "^(passed|failed|unknown)$",
  /** CMIExit - Exit vocabulary (RTE 4.1.3) */
  CMIExit: "^(time-out|suspend|logout|normal)$",
  /** CMIType - Interaction type vocabulary (RTE 4.1.6.2) */
  CMIType: "^(true-false|choice|fill-in|long-fill-in|matching|performance|sequencing|likert|numeric|other)$",
  /** CMIResult - Interaction result vocabulary (RTE 4.1.6.8) */
  CMIResult: "^(correct|incorrect|unanticipated|neutral|-?([0-9]{1,10})(\\.[0-9]{1,18})?)$",
  /** NAVEvent - Navigation event vocabulary (SN Book Table 4.4.2) */
  NAVEvent: "^(_?(start|resumeAll|previous|continue|exit|exitAll|abandon|abandonAll|suspendAll|retry|retryAll)|_none_|(\\{target=(?<choice_target>[^{}\\s]+)})?choice|(\\{target=(?<jump_target>[^{}\\s]+)})?jump)$",
  /** NAVBoolean - Navigation boolean vocabulary (SN Book) */
  NAVBoolean: "^(unknown|true|false)$",
  /** NAVTarget - Navigation target pattern (SN Book) */
  NAVTarget: "^{target=[^{}\\s]+}$",
  /** scaled_range - Scaled score range -1 to 1 (RTE 4.1.10.1) */
  scaled_range: "-1#1",
  /** audio_range - Audio level range 0 to unbounded (RTE 4.1.7.1) */
  audio_range: "0#*",
  /** speed_range - Playback speed range 0 to unbounded (RTE 4.1.7.4) */
  speed_range: "0#*",
  /** text_range - Text display preference -1 to 1 (RTE 4.1.7.5) */
  text_range: "-1#1",
  /** progress_range - Progress measure range 0 to 1 (RTE 4.1.8) */
  progress_range: "0#1"
};

const PERFORMANCE_STEP_NAME = "^$|" + scorm2004_regex.CMIShortIdentifier;
const PERFORMANCE_CHARACTERSTRING = "(?![\\s\\S]*(?:\\[,\\]|\\[\\.\\]|\\[:\\]))[\\s\\S]{1,250}";
const PERFORMANCE_NUMERIC_RANGE = "(?:-?\\d+(?:\\.\\d+)?)?\\[:\\](?:-?\\d+(?:\\.\\d+)?)?";
const CR_PERFORMANCE_STEP_ANSWER = "^(?:|" + PERFORMANCE_NUMERIC_RANGE + "|" + PERFORMANCE_CHARACTERSTRING + ")$";
const LR_PERFORMANCE_STEP_ANSWER = "^(?:|" + PERFORMANCE_CHARACTERSTRING + ")$";
const LearnerResponses = {
  "true-false": {
    format: "^true$|^false$",
    max: 1,
    delimiter: "",
    unique: false
  },
  choice: {
    format: scorm2004_regex.CMILongIdentifier,
    max: 36,
    delimiter: "[,]",
    unique: true
  },
  "fill-in": {
    // No 250-char cap: the RTE SPM is a floor, and a learner's free-text
    // answer may contain literal commas, so it is one item, not several.
    format: scorm2004_regex.CMILangString,
    max: 10,
    delimiter: "[,]",
    unique: false
  },
  "long-fill-in": {
    format: scorm2004_regex.CMILangString4000,
    max: 1,
    delimiter: "",
    unique: false
  },
  matching: {
    format: scorm2004_regex.CMIShortIdentifier,
    format2: scorm2004_regex.CMIShortIdentifier,
    max: 36,
    delimiter: "[,]",
    delimiter2: "[.]",
    unique: false
  },
  performance: {
    format: PERFORMANCE_STEP_NAME,
    format2: LR_PERFORMANCE_STEP_ANSWER,
    max: 250,
    delimiter: "[,]",
    delimiter2: "[.]",
    unique: false
  },
  sequencing: {
    format: scorm2004_regex.CMIShortIdentifier,
    max: 36,
    delimiter: "[,]",
    unique: false
  },
  likert: {
    format: scorm2004_regex.CMIShortIdentifier,
    max: 1,
    delimiter: "",
    unique: false
  },
  numeric: {
    format: scorm2004_regex.CMIDecimal,
    max: 1,
    delimiter: "",
    unique: false
  },
  other: {
    format: scorm2004_regex.CMIString4000,
    max: 1,
    delimiter: "",
    unique: false
  }
};
const CorrectResponses = {
  "true-false": {
    max: 1,
    delimiter: "",
    unique: false,
    duplicate: false,
    format: "^true$|^false$",
    limit: 1
  },
  choice: {
    max: 36,
    delimiter: "[,]",
    unique: true,
    duplicate: false,
    format: scorm2004_regex.CMILongIdentifier
  },
  "fill-in": {
    max: 10,
    delimiter: "[,]",
    unique: false,
    duplicate: false,
    // SPM is a minimum supported size, not a maximum on localized text.
    format: scorm2004_regex.CMILangString
  },
  "long-fill-in": {
    max: 1,
    delimiter: "",
    unique: false,
    duplicate: true,
    // Property-looking text after {lang=...} is part of the response.
    format: scorm2004_regex.CMILangString
  },
  matching: {
    max: 36,
    delimiter: "[,]",
    delimiter2: "[.]",
    unique: false,
    duplicate: false,
    format: scorm2004_regex.CMIShortIdentifier,
    format2: scorm2004_regex.CMIShortIdentifier
  },
  performance: {
    max: 250,
    delimiter: "[,]",
    delimiter2: "[.]",
    unique: false,
    duplicate: false,
    // step_name: optional short_identifier_type
    format: PERFORMANCE_STEP_NAME,
    // step_answer: optional characterstring (spaces allowed) or numeric range
    format2: CR_PERFORMANCE_STEP_ANSWER
  },
  sequencing: {
    max: 36,
    delimiter: "[,]",
    unique: false,
    duplicate: false,
    format: scorm2004_regex.CMIShortIdentifier
  },
  likert: {
    max: 1,
    delimiter: "",
    unique: false,
    duplicate: false,
    format: scorm2004_regex.CMIShortIdentifier,
    limit: 1
  },
  numeric: {
    max: 2,
    delimiter: "[:]",
    unique: false,
    duplicate: false,
    format: scorm2004_regex.CMIDecimal,
    limit: 1
  },
  other: {
    max: 1,
    delimiter: "",
    unique: false,
    duplicate: false,
    format: scorm2004_regex.CMIString4000,
    limit: 1
  }
};

class ScheduledCommit {
  _API;
  _cancelled = false;
  _timeout;
  _callback;
  /**
   * Constructor for ScheduledCommit
   * @param {BaseAPI} API
   * @param {number} when
   * @param {string} callback
   */
  constructor(API, when, callback) {
    this._API = API;
    this._timeout = setTimeout(this.wrapper.bind(this), when);
    this._callback = callback;
  }
  /**
   * Cancel any currently scheduled commit
   */
  cancel() {
    this._cancelled = true;
    if (this._timeout) {
      clearTimeout(this._timeout);
    }
  }
  /**
   * Wrap the API commit call to check if the call has already been canceled
   */
  wrapper() {
    if (!this._cancelled) {
      if (this._API.isInitialized()) {
        this._API.commit(this._callback, false, "autocommit");
      }
    }
  }
}

const HIDE_LMS_UI_TOKENS = [
  "continue",
  "previous",
  "exit",
  "exitAll",
  "abandon",
  "abandonAll",
  "suspendAll"
];

const deliveryGenerations = /* @__PURE__ */ new WeakMap();
function getDeliveryGeneration(activity) {
  return deliveryGenerations.get(activity) ?? 0;
}
function advanceDeliveryGeneration(activity) {
  deliveryGenerations.set(activity, getDeliveryGeneration(activity) + 1);
}

function isTimeLimitExceeded(activity, now, getElapsedSeconds) {
  let limit = activity.timeLimitDuration;
  if (!limit && activity.attemptAbsoluteDurationLimit) {
    limit = activity.attemptAbsoluteDurationLimit;
  }
  if (!limit) {
    return false;
  }
  const limitSeconds = getDurationAsSeconds(limit, scorm2004_regex.CMITimespan);
  if (limitSeconds <= 0) {
    return false;
  }
  let elapsedSeconds = 0;
  let hasHookValue = false;
  if (getElapsedSeconds) {
    try {
      const hookResult = getElapsedSeconds(activity);
      if (typeof hookResult === "number" && !Number.isNaN(hookResult) && hookResult >= 0) {
        elapsedSeconds = hookResult;
        hasHookValue = true;
      }
    } catch {
      elapsedSeconds = 0;
    }
  }
  if (!hasHookValue && elapsedSeconds === 0 && activity.attemptExperiencedDuration) {
    const attemptDurationSeconds = getDurationAsSeconds(
      activity.attemptExperiencedDuration,
      scorm2004_regex.CMITimespan
    );
    if (attemptDurationSeconds > 0) {
      elapsedSeconds = attemptDurationSeconds;
    }
  }
  if (!hasHookValue && elapsedSeconds === 0 && activity.attemptAbsoluteStartTime) {
    try {
      const start = new Date(activity.attemptAbsoluteStartTime).getTime();
      const nowMs = now().getTime();
      if (!Number.isNaN(start) && !Number.isNaN(nowMs) && nowMs >= start) {
        elapsedSeconds = (nowMs - start) / 1e3;
      }
    } catch {
      elapsedSeconds = 0;
    }
  }
  return elapsedSeconds > limitSeconds;
}
function isOutsideAvailableTimeRange(activity, clock) {
  const beginTime = activity.beginTimeLimit;
  const endTime = activity.endTimeLimit;
  if (!beginTime && !endTime) {
    return false;
  }
  const now = clock();
  if (beginTime) {
    const beginDate = new Date(beginTime);
    if (now < beginDate) {
      return true;
    }
  }
  if (endTime) {
    const endDate = new Date(endTime);
    if (now > endDate) {
      return true;
    }
  }
  return false;
}

var RuleActionType = /* @__PURE__ */ ((RuleActionType2) => {
  RuleActionType2["SKIP"] = "skip";
  RuleActionType2["DISABLED"] = "disabled";
  RuleActionType2["HIDE_FROM_CHOICE"] = "hiddenFromChoice";
  RuleActionType2["STOP_FORWARD_TRAVERSAL"] = "stopForwardTraversal";
  RuleActionType2["EXIT_PARENT"] = "exitParent";
  RuleActionType2["EXIT_ALL"] = "exitAll";
  RuleActionType2["RETRY"] = "retry";
  RuleActionType2["RETRY_ALL"] = "retryAll";
  RuleActionType2["CONTINUE"] = "continue";
  RuleActionType2["PREVIOUS"] = "previous";
  RuleActionType2["EXIT"] = "exit";
  return RuleActionType2;
})(RuleActionType || {});
const TRACKING_CONDITIONS = /* @__PURE__ */ new Set([
  "satisfied" /* SATISFIED */,
  "objectiveSatisfied" /* OBJECTIVE_SATISFIED */,
  "objectiveStatusKnown" /* OBJECTIVE_STATUS_KNOWN */,
  "objectiveMeasureKnown" /* OBJECTIVE_MEASURE_KNOWN */,
  "objectiveMeasureGreaterThan" /* OBJECTIVE_MEASURE_GREATER_THAN */,
  "objectiveMeasureLessThan" /* OBJECTIVE_MEASURE_LESS_THAN */,
  "completed" /* COMPLETED */,
  "activityCompleted" /* ACTIVITY_COMPLETED */,
  "progressKnown" /* PROGRESS_KNOWN */,
  "activityProgressKnown" /* ACTIVITY_PROGRESS_KNOWN */
]);
function kleeneNot(value) {
  if (value === "unknown") {
    return "unknown";
  }
  return !value;
}
function kleeneAnd(values) {
  let hasUnknown = false;
  for (const value of values) {
    if (value === false) {
      return false;
    }
    if (value === "unknown") {
      hasUnknown = true;
    }
  }
  return hasUnknown ? "unknown" : true;
}
function kleeneOr(values) {
  let hasUnknown = false;
  for (const value of values) {
    if (value === true) {
      return true;
    }
    if (value === "unknown") {
      hasUnknown = true;
    }
  }
  return hasUnknown ? "unknown" : false;
}
function combineRuleConditionResults(values, conditionCombination) {
  if (values.length === 0) {
    return false;
  }
  if (conditionCombination === "all" || conditionCombination === "and" /* AND */) {
    return kleeneAnd(values);
  }
  if (conditionCombination === "any" || conditionCombination === "or" /* OR */) {
    return kleeneOr(values);
  }
  return false;
}
class RuleCondition extends BaseCMI {
  _condition = "always" /* ALWAYS */;
  _operator = null;
  _parameters = /* @__PURE__ */ new Map();
  _referencedObjective = null;
  // Optional, overridable provider for current time (LMS may set via SequencingService)
  static _now = () => /* @__PURE__ */ new Date();
  // Optional, overridable hook for getting elapsed seconds
  static _getElapsedSecondsHook = void 0;
  /**
   * Constructor for RuleCondition
   * @param {RuleConditionType} condition - The condition type
   * @param {RuleConditionOperator | null} operator - The operator (null for no operator)
   * @param {Map<string, any>} parameters - Additional parameters for the condition
   */
  constructor(condition = "always" /* ALWAYS */, operator = null, parameters = /* @__PURE__ */ new Map()) {
    super("ruleCondition");
    this._condition = condition;
    this._operator = operator;
    this._parameters = parameters;
  }
  /**
   * Allow integrators to override the clock used for time-based rules.
   */
  static setNowProvider(now) {
    if (typeof now === "function") {
      RuleCondition._now = now;
    }
  }
  /**
   * Allow integrators to set an elapsed seconds hook for time limit calculations
   */
  static setElapsedSecondsHook(hook) {
    RuleCondition._getElapsedSecondsHook = hook;
  }
  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this._condition = "always" /* ALWAYS */;
    this._operator = null;
    this._parameters = /* @__PURE__ */ new Map();
  }
  /**
   * Getter for condition
   * @return {RuleConditionType}
   */
  get condition() {
    return this._condition;
  }
  /**
   * Setter for condition
   * @param {RuleConditionType} condition
   */
  set condition(condition) {
    this._condition = condition;
  }
  /**
   * Getter for operator
   * @return {RuleConditionOperator | null}
   */
  get operator() {
    return this._operator;
  }
  /**
   * Setter for operator
   * @param {RuleConditionOperator | null} operator
   */
  set operator(operator) {
    this._operator = operator;
  }
  /**
   * Getter for parameters
   * @return {Map<string, any>}
   */
  get parameters() {
    return this._parameters;
  }
  /**
   * Setter for parameters
   * @param {Map<string, any>} parameters
   */
  set parameters(parameters) {
    this._parameters = parameters;
  }
  get referencedObjective() {
    return this._referencedObjective;
  }
  set referencedObjective(objectiveId) {
    this._referencedObjective = objectiveId;
  }
  resolveReferencedObjective(activity) {
    if (!this._referencedObjective) {
      return null;
    }
    if (activity.primaryObjective?.id === this._referencedObjective) {
      return activity.primaryObjective;
    }
    const objectives = activity.objectives || [];
    return objectives.find((obj) => obj.id === this._referencedObjective) || null;
  }
  /**
   * Evaluate the condition for an activity
   * @param {Activity} activity - The activity to evaluate the condition for
   * @return {RuleConditionEvaluation} - True, false, or unknown per SCORM 2004 4th Ed.
   */
  // Explicit null suppresses the legacy static hook for per-process evaluation.
  evaluate(activity, now = RuleCondition._now, getElapsedSeconds = RuleCondition._getElapsedSecondsHook) {
    let result;
    const hasReferencedObjective = this._referencedObjective !== null;
    const referencedObjective = this.resolveReferencedObjective(activity);
    if (activity.sequencingControls?.tracked === false && TRACKING_CONDITIONS.has(this._condition)) {
      result = "unknown";
    } else
      switch (this._condition) {
        case "satisfied" /* SATISFIED */:
        case "objectiveSatisfied" /* OBJECTIVE_SATISFIED */:
          if (hasReferencedObjective && !referencedObjective) {
            result = false;
          } else if (referencedObjective) {
            result = referencedObjective.satisfiedStatusKnown || referencedObjective.progressStatus ? referencedObjective.satisfiedStatus === true : "unknown";
          } else if (activity.objectiveSatisfiedStatusKnown) {
            result = activity.objectiveSatisfiedStatus === true;
          } else if (!activity.primaryObjective && activity.successStatus !== SuccessStatus.UNKNOWN) {
            result = activity.successStatus === SuccessStatus.PASSED;
          } else {
            result = "unknown";
          }
          break;
        case "objectiveStatusKnown" /* OBJECTIVE_STATUS_KNOWN */:
          result = hasReferencedObjective && !referencedObjective ? false : referencedObjective ? !!referencedObjective.satisfiedStatusKnown : !!activity.objectiveSatisfiedStatusKnown;
          break;
        case "objectiveMeasureKnown" /* OBJECTIVE_MEASURE_KNOWN */:
          result = hasReferencedObjective && !referencedObjective ? false : referencedObjective ? !!referencedObjective.measureStatus : !!activity.objectiveMeasureStatus;
          break;
        case "objectiveMeasureGreaterThan" /* OBJECTIVE_MEASURE_GREATER_THAN */: {
          if (hasReferencedObjective && !referencedObjective) {
            result = false;
            break;
          }
          const greaterThanValue = this._parameters.get("threshold") || 0;
          const measureStatus = referencedObjective ? referencedObjective.measureStatus : activity.objectiveMeasureStatus;
          const measureValue = referencedObjective ? referencedObjective.normalizedMeasure : activity.objectiveNormalizedMeasure;
          result = measureStatus ? measureValue > greaterThanValue : "unknown";
          break;
        }
        case "objectiveMeasureLessThan" /* OBJECTIVE_MEASURE_LESS_THAN */: {
          if (hasReferencedObjective && !referencedObjective) {
            result = false;
            break;
          }
          const lessThanValue = this._parameters.get("threshold") || 0;
          const measureStatus = referencedObjective ? referencedObjective.measureStatus : activity.objectiveMeasureStatus;
          const measureValue = referencedObjective ? referencedObjective.normalizedMeasure : activity.objectiveNormalizedMeasure;
          result = measureStatus ? measureValue < lessThanValue : "unknown";
          break;
        }
        case "completed" /* COMPLETED */:
        case "activityCompleted" /* ACTIVITY_COMPLETED */:
          if (hasReferencedObjective && !referencedObjective) {
            result = false;
          } else if (referencedObjective) {
            result = referencedObjective.completionStatus === CompletionStatus.UNKNOWN ? "unknown" : referencedObjective.completionStatus === CompletionStatus.COMPLETED;
          } else if (activity.completionStatus === CompletionStatus.UNKNOWN) {
            result = "unknown";
          } else {
            result = activity.completionStatus === CompletionStatus.COMPLETED;
          }
          break;
        case "progressKnown" /* PROGRESS_KNOWN */:
        case "activityProgressKnown" /* ACTIVITY_PROGRESS_KNOWN */:
          if (hasReferencedObjective && !referencedObjective) {
            result = false;
          } else if (referencedObjective) {
            result = referencedObjective.completionStatus !== CompletionStatus.UNKNOWN;
          } else {
            result = activity.completionStatus !== "unknown";
          }
          break;
        case "attempted" /* ATTEMPTED */:
          result = activity.attemptCount > 0;
          break;
        case "attemptLimitExceeded" /* ATTEMPT_LIMIT_EXCEEDED */:
          result = activity.hasAttemptLimitExceeded();
          break;
        case "timeLimitExceeded" /* TIME_LIMIT_EXCEEDED */:
          result = isTimeLimitExceeded(activity, now, getElapsedSeconds);
          break;
        case "outsideAvailableTimeRange" /* OUTSIDE_AVAILABLE_TIME_RANGE */:
          result = isOutsideAvailableTimeRange(activity, now);
          break;
        case "always" /* ALWAYS */:
          result = true;
          break;
        case "never" /* NEVER */:
          result = false;
          break;
        default:
          result = false;
          break;
      }
    if (this._operator === "not" /* NOT */) {
      result = kleeneNot(result);
    }
    return result;
  }
  /**
   * Parse ISO 8601 duration to milliseconds
   * Uses the standard getDurationAsSeconds utility which supports full ISO 8601 format
   * including date components (years, months, weeks, days) and time components (hours, minutes, seconds).
   * @param {string} duration - ISO 8601 duration string (e.g., "PT1H30M", "P1D", "P1Y2M3DT4H5M6S")
   * @return {number} - Duration in milliseconds
   * @private
   */
  parseISO8601Duration(duration) {
    const seconds = getDurationAsSeconds(duration, scorm2004_regex.CMITimespan);
    return seconds * 1e3;
  }
  /**
   * toJSON for RuleCondition
   * @return {object}
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      condition: this._condition,
      operator: this._operator,
      parameters: Object.fromEntries(this._parameters)
    };
    this.jsonString = false;
    return result;
  }
}
class SequencingRule extends BaseCMI {
  _conditions = [];
  _action = "skip" /* SKIP */;
  _conditionCombination = "and" /* AND */;
  /**
   * Constructor for SequencingRule
   * @param {RuleActionType} action - The action to take when the rule conditions are met
   * @param {string | RuleConditionOperator} conditionCombination - How to combine multiple conditions ("all"/"and" or "any"/"or")
   */
  constructor(action = "skip" /* SKIP */, conditionCombination = "and" /* AND */) {
    super("sequencingRule");
    this._action = action;
    this._conditionCombination = conditionCombination;
  }
  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this._conditions = [];
    this._action = "skip" /* SKIP */;
    this._conditionCombination = "and" /* AND */;
  }
  /**
   * Getter for conditions
   * @return {RuleCondition[]}
   */
  get conditions() {
    return this._conditions;
  }
  /**
   * Add a condition to the rule
   * @param {RuleCondition} condition - The condition to add
   */
  addCondition(condition) {
    if (!(condition instanceof RuleCondition)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".conditions",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    if (!this._conditions.includes(condition)) {
      this._conditions.push(condition);
    }
  }
  /**
   * Remove a condition from the rule
   * @param {RuleCondition} condition - The condition to remove
   * @return {boolean} - True if the condition was removed, false otherwise
   */
  removeCondition(condition) {
    if (!(condition instanceof RuleCondition)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".conditions",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    const index = this._conditions.indexOf(condition);
    if (index !== -1) {
      this._conditions.splice(index, 1);
      return true;
    }
    return false;
  }
  /**
   * Getter for action
   * @return {RuleActionType}
   */
  get action() {
    return this._action;
  }
  /**
   * Setter for action
   * @param {RuleActionType} action
   */
  set action(action) {
    this._action = action;
  }
  /**
   * Getter for conditionCombination
   * @return {string | RuleConditionOperator}
   */
  get conditionCombination() {
    return this._conditionCombination;
  }
  /**
   * Setter for conditionCombination
   * @param {string | RuleConditionOperator} conditionCombination
   */
  set conditionCombination(conditionCombination) {
    this._conditionCombination = conditionCombination;
  }
  /**
   * Evaluate the rule for an activity
   * @param {Activity} activity - The activity to evaluate the rule for
   * @return {boolean} - True if the rule conditions are met, false otherwise
   */
  evaluate(activity, now, getElapsedSeconds) {
    return combineRuleConditionResults(
      this._conditions.map((condition) => condition.evaluate(activity, now, getElapsedSeconds)),
      this._conditionCombination
    ) === true;
  }
  /**
   * toJSON for SequencingRule
   * @return {object}
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      conditions: this._conditions,
      action: this._action,
      conditionCombination: this._conditionCombination
    };
    this.jsonString = false;
    return result;
  }
}
class SequencingRules extends BaseCMI {
  _preConditionRules = [];
  _exitConditionRules = [];
  _postConditionRules = [];
  /**
   * Constructor for SequencingRules
   */
  constructor() {
    super("sequencingRules");
  }
  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this._preConditionRules = [];
    this._exitConditionRules = [];
    this._postConditionRules = [];
  }
  /**
   * Getter for preConditionRules
   * @return {SequencingRule[]}
   */
  get preConditionRules() {
    return this._preConditionRules;
  }
  /**
   * Add a pre-condition rule
   * @param {SequencingRule} rule - The rule to add
   */
  addPreConditionRule(rule) {
    if (!(rule instanceof SequencingRule)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".preConditionRules",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._preConditionRules.push(rule);
  }
  /**
   * Getter for exitConditionRules
   * @return {SequencingRule[]}
   */
  get exitConditionRules() {
    return this._exitConditionRules;
  }
  /**
   * Add an exit condition rule
   * @param {SequencingRule} rule - The rule to add
   */
  addExitConditionRule(rule) {
    if (!(rule instanceof SequencingRule)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".exitConditionRules",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._exitConditionRules.push(rule);
  }
  /**
   * Getter for postConditionRules
   * @return {SequencingRule[]}
   */
  get postConditionRules() {
    return this._postConditionRules;
  }
  /**
   * Add a post-condition rule
   * @param {SequencingRule} rule - The rule to add
   */
  addPostConditionRule(rule) {
    if (!(rule instanceof SequencingRule)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".postConditionRules",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._postConditionRules.push(rule);
  }
  /**
   * Evaluate pre-condition rules for an activity
   * @param {Activity} activity - The activity to evaluate the rules for
   * @return {RuleActionType | null} - The action to take, or null if no rules are met
   */
  evaluatePreConditionRules(activity, now, getElapsedSeconds) {
    for (const rule of this._preConditionRules) {
      if (rule.evaluate(activity, now, getElapsedSeconds)) {
        return rule.action;
      }
    }
    return null;
  }
  /**
   * Evaluate exit condition rules for an activity
   * @param {Activity} activity - The activity to evaluate the rules for
   * @return {RuleActionType | null} - The action to take, or null if no rules are met
   */
  evaluateExitConditionRules(activity, now, getElapsedSeconds) {
    for (const rule of this._exitConditionRules) {
      if (rule.evaluate(activity, now, getElapsedSeconds)) {
        return rule.action;
      }
    }
    return null;
  }
  /**
   * Evaluate post-condition rules for an activity
   * @param {Activity} activity - The activity to evaluate the rules for
   * @return {RuleActionType | null} - The action to take, or null if no rules are met
   */
  evaluatePostConditionRules(activity, now, getElapsedSeconds) {
    for (const rule of this._postConditionRules) {
      if (rule.evaluate(activity, now, getElapsedSeconds)) {
        return rule.action;
      }
    }
    return null;
  }
  /**
   * toJSON for SequencingRules
   * @return {object}
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      preConditionRules: this._preConditionRules,
      exitConditionRules: this._exitConditionRules,
      postConditionRules: this._postConditionRules
    };
    this.jsonString = false;
    return result;
  }
}

var SequencingRequestType = /* @__PURE__ */ ((SequencingRequestType2) => {
  SequencingRequestType2["START"] = "start";
  SequencingRequestType2["RESUME_ALL"] = "resumeAll";
  SequencingRequestType2["CONTINUE"] = "continue";
  SequencingRequestType2["PREVIOUS"] = "previous";
  SequencingRequestType2["CHOICE"] = "choice";
  SequencingRequestType2["JUMP"] = "jump";
  SequencingRequestType2["EXIT"] = "exit";
  SequencingRequestType2["EXIT_PARENT"] = "exitParent";
  SequencingRequestType2["EXIT_ALL"] = "exitAll";
  SequencingRequestType2["ABANDON"] = "abandon";
  SequencingRequestType2["ABANDON_ALL"] = "abandonAll";
  SequencingRequestType2["SUSPEND_ALL"] = "suspendAll";
  SequencingRequestType2["RETRY"] = "retry";
  SequencingRequestType2["RETRY_ALL"] = "retryAll";
  return SequencingRequestType2;
})(SequencingRequestType || {});
var DeliveryRequestType = /* @__PURE__ */ ((DeliveryRequestType2) => {
  DeliveryRequestType2["DELIVER"] = "deliver";
  DeliveryRequestType2["DO_NOT_DELIVER"] = "doNotDeliver";
  return DeliveryRequestType2;
})(DeliveryRequestType || {});
class SequencingResult {
  deliveryRequest;
  targetActivity;
  exception;
  endSequencingSession;
  constructor(deliveryRequest = "doNotDeliver" /* DO_NOT_DELIVER */, targetActivity = null, exception = null, endSequencingSession = false) {
    this.deliveryRequest = deliveryRequest;
    this.targetActivity = targetActivity;
    this.exception = exception;
    this.endSequencingSession = endSequencingSession;
  }
}
class FlowSubprocessResult {
  identifiedActivity;
  deliverable;
  exception;
  endSequencingSession;
  constructor(identifiedActivity, deliverable, exception = null, endSequencingSession = false) {
    this.identifiedActivity = identifiedActivity;
    this.deliverable = deliverable;
    this.exception = exception;
    this.endSequencingSession = endSequencingSession;
  }
}
class ChoiceTraversalResult {
  activity;
  exception;
  constructor(activity, exception = null) {
    this.activity = activity;
    this.exception = exception;
  }
}
var FlowSubprocessMode = /* @__PURE__ */ ((FlowSubprocessMode2) => {
  FlowSubprocessMode2["FORWARD"] = "forward";
  FlowSubprocessMode2["BACKWARD"] = "backward";
  return FlowSubprocessMode2;
})(FlowSubprocessMode || {});

class RuleEvaluationEngine {
  now;
  getAttemptElapsedSecondsHook;
  constructor(options = {}) {
    this.now = options.now || (() => /* @__PURE__ */ new Date());
    this.getAttemptElapsedSecondsHook = options.getAttemptElapsedSecondsHook || null;
  }
  /**
   * Sequencing Rules Check Process (UP.2)
   * General process for evaluating a set of sequencing rules
   * @param {Activity} activity - The activity to evaluate rules for
   * @param {SequencingRule[]} rules - The rules to evaluate
   * @return {RuleActionType | null} - The action to take, or null if no rules apply
   */
  checkSequencingRules(activity, rules) {
    for (const rule of rules) {
      if (this.checkRuleSubprocess(activity, rule)) {
        return rule.action;
      }
    }
    return null;
  }
  /**
   * Sequencing Rules Check Subprocess (UP.2.1)
   * Evaluates individual sequencing rule conditions
   * @param {Activity} activity - The activity to evaluate the rule for
   * @param {SequencingRule} rule - The rule to evaluate
   * @return {boolean} - True only when the rule evaluates to definite true
   */
  checkRuleSubprocess(activity, rule) {
    return rule.evaluate(activity, this.now, this.getAttemptElapsedSecondsHook);
  }
  /**
   * Exit Action Rules Subprocess (TB.2.1)
   * Evaluates the exit condition rules for an activity
   * @param {Activity} activity - The activity to evaluate exit rules for
   * @return {RuleActionType | null} - The exit action to process, if any
   */
  evaluateExitRules(activity) {
    const exitAction = this.checkSequencingRules(
      activity,
      activity.sequencingRules.exitConditionRules
    );
    if (exitAction === RuleActionType.EXIT || exitAction === RuleActionType.EXIT_PARENT || exitAction === RuleActionType.EXIT_ALL) {
      return exitAction;
    }
    return null;
  }
  /**
   * Post Condition Rules Subprocess (TB.2.2)
   * Evaluates the post-condition rules for an activity after delivery
   * @param {Activity} activity - The activity to evaluate post-condition rules for
   * @return {RuleActionType | null} - The action to take, if any
   */
  evaluatePostConditionAction(activity) {
    const postAction = this.checkSequencingRules(
      activity,
      activity.sequencingRules.postConditionRules
    );
    const validActions = [
      RuleActionType.EXIT_PARENT,
      RuleActionType.EXIT_ALL,
      RuleActionType.RETRY,
      RuleActionType.RETRY_ALL,
      RuleActionType.CONTINUE,
      RuleActionType.PREVIOUS,
      RuleActionType.STOP_FORWARD_TRAVERSAL
    ];
    if (postAction && validActions.includes(postAction)) {
      return postAction;
    }
    return null;
  }
  /**
   * Evaluate post-condition rules and map to sequencing/termination requests
   * @param {Activity} activity - The activity to evaluate
   * @return {PostConditionResult} - The post-condition result with sequencing and termination requests
   */
  evaluatePostConditions(activity) {
    const postAction = this.evaluatePostConditionAction(activity);
    if (!postAction) {
      return {
        sequencingRequest: null,
        terminationRequest: null
      };
    }
    switch (postAction) {
      case RuleActionType.EXIT_PARENT:
        return {
          sequencingRequest: null,
          terminationRequest: SequencingRequestType.EXIT_PARENT
        };
      case RuleActionType.EXIT_ALL:
        return {
          sequencingRequest: null,
          terminationRequest: SequencingRequestType.EXIT_ALL
        };
      case RuleActionType.RETRY:
        return {
          sequencingRequest: SequencingRequestType.RETRY,
          terminationRequest: null
        };
      case RuleActionType.RETRY_ALL:
        return {
          sequencingRequest: SequencingRequestType.RETRY,
          terminationRequest: SequencingRequestType.EXIT_ALL
        };
      case RuleActionType.CONTINUE:
        return {
          sequencingRequest: SequencingRequestType.CONTINUE,
          terminationRequest: null
        };
      case RuleActionType.PREVIOUS:
        return {
          sequencingRequest: SequencingRequestType.PREVIOUS,
          terminationRequest: null
        };
      case RuleActionType.STOP_FORWARD_TRAVERSAL:
        activity.sequencingControls.stopForwardTraversal = true;
        return {
          sequencingRequest: null,
          terminationRequest: null
        };
      default:
        return {
          sequencingRequest: null,
          terminationRequest: null
        };
    }
  }
  /**
   * Limit Conditions Check Process (UP.1)
   * Checks if an activity has exceeded its limit conditions
   * @param {Activity} activity - The activity to check
   * @return {boolean} - True if limit conditions are violated
   */
  checkLimitConditions(activity) {
    if (activity.isActive || activity.isSuspended) {
      return false;
    }
    if (activity.attemptLimit !== null && activity.attemptCount >= activity.attemptLimit) {
      return true;
    }
    if (activity.attemptAbsoluteDurationLimit !== null) {
      const attemptLimitMs = this.parseDuration(activity.attemptAbsoluteDurationLimit);
      if (attemptLimitMs > 0) {
        const attemptDurationMs = this.parseDuration(activity.attemptExperiencedDuration);
        if (attemptDurationMs >= attemptLimitMs) {
          return true;
        }
      }
    }
    if (activity.activityAbsoluteDurationLimit !== null) {
      const activityLimitMs = this.parseDuration(activity.activityAbsoluteDurationLimit);
      if (activityLimitMs > 0) {
        const activityDurationMs = this.parseDuration(activity.activityExperiencedDuration);
        if (activityDurationMs >= activityLimitMs) {
          return true;
        }
      }
    }
    return false;
  }
  /**
   * Parse ISO 8601 duration to milliseconds
   * @param {string} duration - ISO 8601 duration string
   * @return {number} - Duration in milliseconds
   */
  parseDuration(duration) {
    if (!duration || typeof duration !== "string") {
      return 0;
    }
    const regex = /^P(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/;
    const matches = duration.match(regex);
    if (!matches || duration === "P" || duration.endsWith("T")) {
      return 0;
    }
    const years = parseFloat(matches[1] || "0");
    const months = parseFloat(matches[2] || "0");
    const weeks = parseFloat(matches[3] || "0");
    const days = parseFloat(matches[4] || "0");
    const hours = parseFloat(matches[5] || "0");
    const minutes = parseFloat(matches[6] || "0");
    const seconds = parseFloat(matches[7] || "0");
    let totalMs = 0;
    totalMs += years * 365.25 * 24 * 3600 * 1e3;
    totalMs += months * 30.44 * 24 * 3600 * 1e3;
    totalMs += weeks * 7 * 24 * 3600 * 1e3;
    totalMs += days * 24 * 3600 * 1e3;
    totalMs += hours * 3600 * 1e3;
    totalMs += minutes * 60 * 1e3;
    totalMs += seconds * 1e3;
    return totalMs;
  }
  /**
   * Get elapsed attempt seconds for an activity
   * @param {Activity} activity - The activity
   * @return {number} - Elapsed seconds
   */
  getElapsedSeconds(activity) {
    if (this.getAttemptElapsedSecondsHook) {
      try {
        return this.getAttemptElapsedSecondsHook(activity) || 0;
      } catch {
        return 0;
      }
    }
    if (activity.attemptAbsoluteStartTime) {
      const start = new Date(activity.attemptAbsoluteStartTime).getTime();
      const nowMs = this.now().getTime();
      if (!Number.isNaN(start) && nowMs > start) {
        return Math.max(0, (nowMs - start) / 1e3);
      }
    }
    return 0;
  }
  /**
   * Check if time limit has been exceeded
   * @param {Activity} activity - The activity to check
   * @return {boolean} - True if time limit exceeded
   */
  isTimeLimitExceeded(activity) {
    let limit = activity.timeLimitDuration;
    if (!limit && activity.attemptAbsoluteDurationLimit) {
      limit = activity.attemptAbsoluteDurationLimit;
    }
    if (!limit) {
      return false;
    }
    const limitSeconds = getDurationAsSeconds(limit, scorm2004_regex.CMITimespan);
    if (limitSeconds <= 0) {
      return false;
    }
    const elapsedSeconds = this.getElapsedSeconds(activity);
    return elapsedSeconds > limitSeconds;
  }
  /**
   * Check if activity is outside available time range
   * @param {Activity} activity - The activity to check
   * @return {boolean} - True if outside time range
   */
  isOutsideAvailableTimeRange(activity) {
    const now = this.now();
    if (activity.beginTimeLimit) {
      try {
        const beginDate = new Date(activity.beginTimeLimit);
        if (!Number.isNaN(beginDate.getTime()) && now < beginDate) {
          return true;
        }
      } catch {
      }
    }
    if (activity.endTimeLimit) {
      try {
        const endDate = new Date(activity.endTimeLimit);
        if (!Number.isNaN(endDate.getTime()) && now > endDate) {
          return true;
        }
      } catch {
      }
    }
    return false;
  }
  /**
   * Evaluate pre-condition rules and check if activity can be delivered
   * @param {Activity} activity - The activity to check
   * @return {{ canDeliver: boolean; wasSkipped: boolean }} - Delivery check result
   */
  canDeliverActivity(activity) {
    if (this.checkLimitConditions(activity)) {
      return { canDeliver: false, wasSkipped: false };
    }
    const preConditionResult = this.checkSequencingRules(
      activity,
      activity.sequencingRules.preConditionRules
    );
    const wasSkipped = preConditionResult === RuleActionType.SKIP;
    return {
      canDeliver: preConditionResult !== RuleActionType.SKIP && preConditionResult !== RuleActionType.DISABLED,
      wasSkipped
    };
  }
}

class DeliveryValidator {
  activityTree;
  eventCallback;
  now;
  contentDeliveredGetter = null;
  ruleEngineProvider;
  constructor(activityTree, eventCallback = null, options, ruleEngineProvider) {
    this.activityTree = activityTree;
    this.eventCallback = eventCallback;
    this.now = options?.now || (() => /* @__PURE__ */ new Date());
    if (ruleEngineProvider) {
      this.ruleEngineProvider = ruleEngineProvider;
    } else {
      const ruleEngine = new RuleEvaluationEngine({ now: this.now });
      this.ruleEngineProvider = () => ruleEngine;
    }
  }
  /**
   * Set getter for content delivered flag
   */
  setContentDeliveredGetter(getter) {
    this.contentDeliveredGetter = getter;
  }
  /**
   * Validate Activity Tree State Consistency
   * @param {Activity} activity - Activity to validate
   * @return {StateConsistencyResult} - Consistency result
   */
  validateTreeConsistency(activity) {
    if (!this.activityTree.root) {
      return { consistent: false, exception: "DB.1.1-4" };
    }
    if (!this.isActivityPartOfTree(activity, this.activityTree.root)) {
      return { consistent: false, exception: "DB.1.1-5" };
    }
    const activeActivities = this.getActiveActivities();
    if (activeActivities.length > 1) {
      this.fireEvent("onStateInconsistency", {
        activeActivities: activeActivities.map((a) => a.id),
        targetActivity: activity.id
      });
      return { consistent: false, exception: "DB.1.1-6" };
    }
    let current = activity;
    while (current?.parent) {
      if (!current.parent.children.includes(current)) {
        return { consistent: false, exception: "DB.1.1-7" };
      }
      current = current.parent;
    }
    return { consistent: true, exception: null };
  }
  /**
   * Validate Resource Constraints
   * @param {Activity} activity - Activity to validate
   * @return {ResourceConstraintResult} - Resource availability result
   */
  validateResources(activity) {
    const requiredResources = this.getRequiredResources(activity);
    for (const resource of requiredResources) {
      if (!this.isResourceAvailable(resource)) {
        return {
          available: false,
          exception: "DB.1.1-8"
          // Resource not available
        };
      }
    }
    const systemResourceCheck = this.checkSystemLimits();
    if (!systemResourceCheck.adequate) {
      return {
        available: false,
        exception: "DB.1.1-9"
        // Insufficient system resources
      };
    }
    return { available: true, exception: null };
  }
  /**
   * Validate Concurrent Delivery Prevention
   * @param {Activity} activity - Activity to validate
   * @return {ConcurrentDeliveryResult} - Concurrency check result
   */
  validateConcurrentDelivery(activity) {
    const contentDelivered = this.contentDeliveredGetter ? this.contentDeliveredGetter() : false;
    if (contentDelivered && this.activityTree.currentActivity && this.activityTree.currentActivity !== activity) {
      return {
        allowed: false,
        exception: "DB.1.1-10"
        // Another activity is currently being delivered
      };
    }
    if (this.hasPendingDeliveryRequests()) {
      return {
        allowed: false,
        exception: "DB.1.1-11"
        // Delivery request already in queue
      };
    }
    if (this.isDeliveryLocked()) {
      return {
        allowed: false,
        exception: "DB.1.1-12"
        // Delivery is currently locked
      };
    }
    return { allowed: true, exception: null };
  }
  /**
   * Validate Activity Dependencies
   * @param {Activity} activity - Activity to validate
   * @return {DependencyResult} - Dependency check result
   */
  validateDependencies(activity) {
    const prerequisites = this.getPrerequisites(activity);
    for (const prerequisite of prerequisites) {
      if (!this.isPrerequisiteSatisfied(prerequisite, activity)) {
        return {
          satisfied: false,
          exception: "DB.1.1-13"
          // Prerequisites not satisfied
        };
      }
    }
    const objectiveDependencies = this.getObjectiveDependencies(activity);
    for (const dependency of objectiveDependencies) {
      if (!this.isObjectiveDependencySatisfied(dependency)) {
        return {
          satisfied: false,
          exception: "DB.1.1-14"
          // Objective dependencies not met
        };
      }
    }
    const sequencingDependencies = this.getSequencingRuleDependencies(activity);
    if (!sequencingDependencies.satisfied) {
      return {
        satisfied: false,
        exception: "DB.1.1-15"
        // Sequencing dependencies not met
      };
    }
    return { satisfied: true, exception: null };
  }
  /**
   * Check Activity Process (UP.5)
   * Validates if an activity can be delivered based on sequencing rules and limit conditions
   * Note: Cluster/leaf validation is handled in DB.1.1 Step 1, not here
   * @param {Activity} activity - The activity to check
   * @return {boolean} - True if activity is valid (not disabled, limits not violated)
   */
  checkActivity(activity, evaluationActivity = activity, emitEvent = true) {
    if (!activity.isAvailable) {
      return false;
    }
    const disabledRules = activity.sequencingRules.preConditionRules.filter(
      (rule) => rule.action === RuleActionType.DISABLED
    );
    if (this.ruleEngineProvider().checkSequencingRules(evaluationActivity, disabledRules) !== null) {
      return false;
    }
    if (!this.checkLimitConditions(activity, emitEvent)) {
      return false;
    }
    return true;
  }
  /**
   * Limit Conditions Check Process (UP.1)
   * Checks if any limit conditions are violated for the activity
   * @param {Activity} activity - The activity to check limit conditions for
   * @return {boolean} - True if limit conditions are met, false if violated
   */
  checkLimitConditions(activity, emitEvent = true) {
    let result = true;
    let failureReason = "";
    if (activity.isActive || activity.isSuspended) {
      if (emitEvent)
        this.fireEvent("onLimitConditionCheck", {
          activity,
          result: true,
          failureReason: "",
          attemptInProgress: true
        });
      return true;
    }
    if (activity.attemptLimit !== null && activity.attemptLimit > 0) {
      if (activity.attemptCount >= activity.attemptLimit) {
        result = false;
        failureReason = "Attempt limit exceeded";
      }
    }
    if (result && activity.attemptAbsoluteDurationLimit) {
      const limitDuration = getDurationAsSeconds(
        activity.attemptAbsoluteDurationLimit,
        scorm2004_regex.CMITimespan
      );
      if (limitDuration > 0) {
        const currentDuration = getDurationAsSeconds(
          activity.attemptAbsoluteDurationValue || "PT0H0M0S",
          scorm2004_regex.CMITimespan
        );
        if (currentDuration >= limitDuration) {
          result = false;
          failureReason = "Attempt duration limit exceeded";
        }
      }
    }
    if (result && activity.activityAbsoluteDurationLimit) {
      const limitDuration = getDurationAsSeconds(
        activity.activityAbsoluteDurationLimit,
        scorm2004_regex.CMITimespan
      );
      if (limitDuration > 0) {
        const currentDuration = getDurationAsSeconds(
          activity.activityAbsoluteDurationValue || "PT0H0M0S",
          scorm2004_regex.CMITimespan
        );
        if (currentDuration >= limitDuration) {
          result = false;
          failureReason = "Activity duration limit exceeded";
        }
      }
    }
    if (result && activity.beginTimeLimit) {
      const currentTime = this.now();
      const beginTime = new Date(activity.beginTimeLimit);
      if (currentTime < beginTime) {
        result = false;
        failureReason = "Not yet time to begin";
      }
    }
    if (result && activity.endTimeLimit) {
      const currentTime = this.now();
      const endTime = new Date(activity.endTimeLimit);
      if (currentTime > endTime) {
        result = false;
        failureReason = "Time limit expired";
      }
    }
    if (emitEvent)
      this.fireEvent("onLimitConditionCheck", {
        activity,
        result,
        failureReason,
        checks: {
          attemptLimit: activity.attemptLimit,
          attemptCount: activity.attemptCount,
          attemptDurationLimit: activity.attemptAbsoluteDurationLimit,
          activityDurationLimit: activity.activityAbsoluteDurationLimit,
          beginTimeLimit: activity.beginTimeLimit,
          endTimeLimit: activity.endTimeLimit
        }
      });
    return result;
  }
  /**
   * Check if activity is part of tree
   */
  isActivityPartOfTree(activity, root) {
    if (activity === root) {
      return true;
    }
    for (const child of root.children) {
      if (this.isActivityPartOfTree(activity, child)) {
        return true;
      }
    }
    return false;
  }
  /**
   * Get all active activities in the tree
   */
  getActiveActivities() {
    const activeActivities = [];
    if (this.activityTree.root) {
      this.collectActiveActivities(this.activityTree.root, activeActivities);
    }
    return activeActivities;
  }
  collectActiveActivities(activity, activeActivities) {
    if (activity.isActive) {
      activeActivities.push(activity);
    }
    for (const child of activity.children) {
      this.collectActiveActivities(child, activeActivities);
    }
  }
  /**
   * Get required resources for activity
   */
  getRequiredResources(activity) {
    const resources = [];
    const activityInfo = (activity.title + " " + activity.location).toLowerCase();
    if (activityInfo.includes("video") || activityInfo.includes("multimedia")) {
      resources.push("video-codec");
    }
    if (activityInfo.includes("audio") || activityInfo.includes("sound")) {
      resources.push("audio-codec");
    }
    if (activityInfo.includes("flash") || activityInfo.includes(".swf")) {
      resources.push("flash-plugin");
    }
    if (activityInfo.includes("java") || activityInfo.includes("applet")) {
      resources.push("java-runtime");
    }
    if (activity.children && activity.children.length > 0) {
      resources.push("high-bandwidth");
    }
    if (activity.attemptAbsoluteDurationLimit && this.parseDurationToMinutes(activity.attemptAbsoluteDurationLimit) > 60) {
      resources.push("extended-storage");
    }
    if (activity.attemptLimit && activity.attemptLimit > 1) {
      resources.push("persistent-storage");
    }
    return resources;
  }
  /**
   * Check if resource is available
   */
  isResourceAvailable(resource) {
    try {
      switch (resource) {
        case "video-codec":
          return !!document.createElement("video").canPlayType;
        case "audio-codec":
          return !!document.createElement("audio").canPlayType;
        case "flash-plugin":
          return navigator.plugins && Array.from(navigator.plugins).some((plugin) => plugin.name === "Shockwave Flash");
        case "java-runtime":
          return navigator.plugins && Array.from(navigator.plugins).some((plugin) => plugin.name === "Java");
        case "high-bandwidth":
          if ("connection" in navigator) {
            const connection = navigator.connection;
            return connection.effectiveType === "4g" || connection.downlink > 5;
          }
          return true;
        // Assume available if can't detect
        case "extended-storage":
          return true;
        case "persistent-storage":
          return "localStorage" in window && "sessionStorage" in window;
        default:
          return true;
      }
    } catch (error) {
      return false;
    }
  }
  /**
   * Check system resource limits
   */
  checkSystemLimits() {
    try {
      let adequate = true;
      if ("memory" in performance) {
        const memory = performance.memory;
        const memoryUsagePercent = memory.usedJSHeapSize / memory.jsHeapSizeLimit;
        if (memoryUsagePercent > 0.8) {
          adequate = false;
        }
      }
      if ("deviceMemory" in navigator) {
        const deviceMemory = navigator.deviceMemory;
        if (deviceMemory < 2) {
          adequate = false;
        }
      }
      if ("hardwareConcurrency" in navigator) {
        const cores = navigator.hardwareConcurrency;
        if (cores < 2) {
          adequate = false;
        }
      }
      if ("connection" in navigator) {
        const connection = navigator.connection;
        if (connection.saveData || connection.effectiveType === "slow-2g") {
          adequate = false;
        }
      }
      return { adequate };
    } catch (error) {
      return { adequate: true };
    }
  }
  hasPendingDeliveryRequests() {
    if (this.activityTree && this.activityTree.pendingRequests) {
      return this.activityTree.pendingRequests.length > 0;
    }
    if (typeof window !== "undefined" && window.pendingScormRequests) {
      return window.pendingScormRequests > 0;
    }
    return false;
  }
  isDeliveryLocked() {
    if (this.activityTree && this.activityTree.navigationLocked) {
      return true;
    }
    if (this.activityTree && this.activityTree.terminationInProgress) {
      return true;
    }
    const resourceCheck = this.checkSystemLimits();
    if (!resourceCheck.adequate) {
      return true;
    }
    return !!(typeof window !== "undefined" && window.scormMaintenanceMode);
  }
  /**
   * Get activity prerequisites
   */
  getPrerequisites(activity) {
    const prerequisites = [];
    if (activity.sequencingRules && activity.sequencingRules.preConditionRules) {
      for (const rule of activity.sequencingRules.preConditionRules) {
        if (rule.conditions && rule.conditions.length > 0) {
          for (const condition of rule.conditions) {
            if (condition.referencedObjectiveID && condition.referencedObjectiveID !== activity.id) {
              prerequisites.push(condition.referencedObjectiveID);
            }
          }
        }
      }
    }
    if (activity.parent && activity.sequencingControls && !activity.sequencingControls.choiceExit) {
      const siblings = activity.parent.children;
      if (siblings) {
        const activityIndex = siblings.indexOf(activity);
        for (let i = 0; i < activityIndex; i++) {
          const sibling = siblings[i];
          if (sibling) {
            prerequisites.push(sibling.id);
          }
        }
      }
    }
    if (activity.prerequisiteActivities) {
      prerequisites.push(...activity.prerequisiteActivities);
    }
    return Array.from(new Set(prerequisites));
  }
  /**
   * Check if prerequisite is satisfied
   */
  isPrerequisiteSatisfied(prerequisiteId, _activity) {
    const prerequisite = this.activityTree.getActivity(prerequisiteId);
    if (!prerequisite) {
      return false;
    }
    return prerequisite.completionStatus === "completed";
  }
  /**
   * Get objective dependencies
   */
  getObjectiveDependencies(activity) {
    const dependencies = [];
    const objectives = activity.objectives;
    if (objectives && objectives.length > 0) {
      for (const objective of objectives) {
        if (objective.globalObjectiveID) {
          dependencies.push(objective.globalObjectiveID);
        }
        if (!objective.satisfiedByMeasure && objective.readNormalizedMeasure) {
          dependencies.push(objective.id + "_measure");
        }
      }
    }
    if (activity.sequencingRules) {
      const allRules = [
        ...activity.sequencingRules.preConditionRules || [],
        ...activity.sequencingRules.exitConditionRules || [],
        ...activity.sequencingRules.postConditionRules || []
      ];
      for (const rule of allRules) {
        if (rule.conditions && rule.conditions.length > 0) {
          for (const condition of rule.conditions) {
            if (condition.objectiveReference && condition.objectiveReference !== activity.id) {
              dependencies.push(condition.objectiveReference);
            }
          }
        }
      }
    }
    return Array.from(new Set(dependencies));
  }
  /**
   * Check if objective dependency is satisfied
   */
  isObjectiveDependencySatisfied(objectiveId) {
    if (this.activityTree && this.activityTree.globalObjectives) {
      const globalObjectives = this.activityTree.globalObjectives;
      const globalObjective = globalObjectives[objectiveId];
      if (globalObjective) {
        return globalObjective.satisfied === true && globalObjective.statusKnown === true;
      }
    }
    if (objectiveId.endsWith("_measure")) {
      const baseObjectiveId = objectiveId.replace("_measure", "");
      if (this.activityTree && this.activityTree.globalObjectives) {
        const globalObjectives = this.activityTree.globalObjectives;
        const globalObjective = globalObjectives[baseObjectiveId];
        if (globalObjective) {
          return globalObjective.measureKnown === true && globalObjective.normalizedMeasure >= 0;
        }
      }
    }
    const referencedActivity = this.activityTree.getActivity(objectiveId);
    if (referencedActivity) {
      return referencedActivity.objectiveSatisfiedStatus && referencedActivity.objectiveMeasureStatus;
    }
    return false;
  }
  getSequencingRuleDependencies(activity) {
    let satisfied = true;
    try {
      if (activity.sequencingRules && activity.sequencingRules.preConditionRules) {
        for (const rule of activity.sequencingRules.preConditionRules) {
          if (rule.conditions && rule.conditions.length > 0) {
            for (const condition of rule.conditions) {
              const conditionType = condition.conditionType || condition.condition;
              switch (conditionType) {
                case "activityProgressKnown":
                  if (!activity.progressMeasureStatus) satisfied = false;
                  break;
                case "objectiveStatusKnown":
                case "objectiveSatisfied": {
                  const objectiveId = condition.referencedObjectiveID || activity.id;
                  if (!this.isObjectiveDependencySatisfied(objectiveId)) satisfied = false;
                  break;
                }
                case "attemptLimitExceeded":
                  if (activity.attemptLimit === null) satisfied = false;
                  break;
                case "timeLimitExceeded":
                  if (!activity.attemptAbsoluteDurationLimit && !activity.activityAbsoluteDurationLimit)
                    satisfied = false;
                  break;
                case "always":
                case "never":
                  break;
                default:
                  satisfied = false;
              }
            }
          }
        }
      }
      if (activity.sequencingRules && activity.sequencingRules.exitConditionRules) {
        for (const rule of activity.sequencingRules.exitConditionRules) {
          if (rule.conditions && rule.conditions.length > 0) {
            for (const condition of rule.conditions) {
              const conditionType = condition.conditionType || condition.condition;
              if (["objectiveStatusKnown", "objectiveSatisfied"].includes(conditionType)) {
                const objectiveId = condition.referencedObjectiveID || activity.id;
                if (!this.isObjectiveDependencySatisfied(objectiveId)) satisfied = false;
              }
            }
          }
        }
      }
      if (activity.rollupRules && activity.rollupRules.rules) {
        for (const rule of activity.rollupRules.rules) {
          if (rule.conditions && rule.conditions.length > 0) {
            if (activity.children && activity.children.length > 0) {
              for (const child of activity.children) {
                if (!child.isCompleted) {
                  satisfied = false;
                  break;
                }
              }
            }
          }
        }
      }
    } catch (error) {
      satisfied = false;
    }
    return { satisfied };
  }
  /**
   * Helper method to parse ISO 8601 duration to minutes
   */
  parseDurationToMinutes(duration) {
    return getDurationAsSeconds(duration, scorm2004_regex.CMITimespan) / 60;
  }
  /**
   * Fire a sequencing event
   * @param {string} eventType - The type of event
   * @param {any} data - Event data
   */
  fireEvent(eventType, data) {
    try {
      if (this.eventCallback) {
        this.eventCallback(eventType, data);
      }
    } catch (error) {
      console.warn(`Failed to fire delivery validator event ${eventType}: ${error}`);
    }
  }
}

class ActivityTreeQueries {
  constructor(activityTree) {
    this.activityTree = activityTree;
  }
  activityTree;
  /**
   * Check if activity is in the activity tree
   * @param {Activity} activity - Activity to check
   * @return {boolean} - True if activity is in the tree
   */
  isInTree(activity) {
    return this.activityTree.getAllActivities().includes(activity);
  }
  /**
   * Check if activity1 is a parent (ancestor) of activity2
   * Used for choiceExit validation to determine if target is within a subtree
   * @param {Activity} ancestor - Potential parent/ancestor activity
   * @param {Activity} descendant - Potential child/descendant activity
   * @return {boolean} - True if ancestor is an ancestor of descendant
   */
  isAncestorOf(ancestor, descendant) {
    let current = descendant;
    while (current) {
      if (current === ancestor) {
        return true;
      }
      current = current.parent;
    }
    return false;
  }
  /**
   * Find common ancestor of two activities
   * @param {Activity | null} activity1 - First activity
   * @param {Activity | null} activity2 - Second activity
   * @return {Activity | null} - Common ancestor or null
   */
  findCommonAncestor(activity1, activity2) {
    if (!activity1 || !activity2) {
      return null;
    }
    const ancestors1 = [];
    let current = activity1;
    while (current) {
      ancestors1.push(current);
      current = current.parent;
    }
    current = activity2;
    while (current) {
      if (ancestors1.includes(current)) {
        return current;
      }
      current = current.parent;
    }
    return null;
  }
  /**
   * Find which child of ancestor is in the path to the target activity
   * Used for multi-level constraint validation
   * @param {Activity} ancestor - The ancestor activity
   * @param {Activity} target - The target activity
   * @return {Activity | null} - The child in the path, or null
   */
  findChildInPath(ancestor, target) {
    let current = target;
    while (current && current.parent) {
      if (current.parent === ancestor) {
        return current;
      }
      current = current.parent;
    }
    return null;
  }
  /**
   * Check if activity is the last activity in a forward preorder tree traversal
   * Per SB.2.1 step 3.1: An activity is last overall if it's a leaf with no next siblings
   * anywhere in its ancestor chain
   * @param {Activity} activity - The activity to check
   * @return {boolean} - True if this is the last activity in the tree
   */
  isLastInTree(activity) {
    if (activity.children.length > 0) {
      return false;
    }
    let current = activity;
    while (current) {
      if (this.activityTree.getNextSibling(current)) {
        return false;
      }
      current = current.parent;
    }
    return true;
  }
  /**
   * Find the currently active activity within a parent's children
   * @param {Activity} parent - The parent activity
   * @return {Activity | null} - The active child or null
   */
  getCurrentInParent(parent) {
    if (parent.children) {
      for (const child of parent.children) {
        if (child.isActive) {
          return child;
        }
      }
    }
    return null;
  }
  /**
   * Check if activity is mandatory (cannot be skipped)
   * In SCORM 2004, this is typically determined by sequencing rules
   * @param {Activity} activity - Activity to check
   * @return {boolean} - True if activity is mandatory
   */
  isMandatory(activity) {
    if (activity.sequencingRules && activity.sequencingRules.preConditionRules) {
      for (const rule of activity.sequencingRules.preConditionRules) {
        if (rule.action === "skip" && rule.conditions && rule.conditions.length === 0) {
          return false;
        }
      }
    }
    return activity.mandatory === true;
  }
  /**
   * Check if activity is completed
   * @param {Activity} activity - Activity to check
   * @return {boolean} - True if activity is completed
   */
  isCompleted(activity) {
    return activity.completionStatus === "completed" || activity.completionStatus === "passed" || activity.successStatus === "passed";
  }
  /**
   * Check if activity is available for choice according to SCORM 2004 rules
   * @param {Activity} activity - Activity to check
   * @return {boolean} - True if activity is available for choice
   */
  isAvailableForChoice(activity) {
    return activity.isVisible && !activity.isHiddenFromChoice && activity.isAvailable && (activity.sequencingControls ? activity.sequencingControls.choice : true);
  }
  /**
   * Get all ancestors of an activity from child to root
   * @param {Activity} activity - The activity to get ancestors for
   * @return {Activity[]} - Array of ancestors from immediate parent to root
   */
  getAncestors(activity) {
    const ancestors = [];
    let current = activity.parent;
    while (current) {
      ancestors.push(current);
      current = current.parent;
    }
    return ancestors;
  }
  /**
   * Get the path from an activity to the root
   * @param {Activity} activity - The activity
   * @return {Activity[]} - Array from the activity to root (inclusive)
   */
  getPathToRoot(activity) {
    const path = [activity];
    let current = activity.parent;
    while (current) {
      path.push(current);
      current = current.parent;
    }
    return path;
  }
  /**
   * Check if an activity is a leaf (has no children)
   * @param {Activity} activity - Activity to check
   * @return {boolean} - True if activity is a leaf
   */
  isLeaf(activity) {
    return activity.children.length === 0;
  }
  /**
   * Check if an activity is a cluster (has children)
   * @param {Activity} activity - Activity to check
   * @return {boolean} - True if activity is a cluster
   */
  isCluster(activity) {
    return activity.children.length > 0;
  }
  /**
   * Get the depth of an activity in the tree (root = 0)
   * @param {Activity} activity - Activity to get depth for
   * @return {number} - Depth in tree
   */
  getDepth(activity) {
    let depth = 0;
    let current = activity.parent;
    while (current) {
      depth++;
      current = current.parent;
    }
    return depth;
  }
}

class ChoiceConstraintValidator {
  constructor(activityTree, treeQueries) {
    this.activityTree = activityTree;
    this.treeQueries = treeQueries;
  }
  activityTree;
  treeQueries;
  /**
   * Main entry point - consolidates ALL constraint validation for choice navigation
   * @param {Activity | null} currentActivity - Current activity (may be null if no session started)
   * @param {Activity} targetActivity - Target activity for the choice
   * @param {ChoiceValidationOptions} options - Validation options
   * @return {ConstraintValidationResult} - Validation result with exception if invalid
   */
  validateChoice(currentActivity, targetActivity, options = {}) {
    if (!this.treeQueries.isInTree(targetActivity)) {
      return { valid: false, exception: "SB.2.9-2" };
    }
    const pathValidation = this.validatePathToRoot(targetActivity);
    if (!pathValidation.valid) {
      return pathValidation;
    }
    if (options.checkAvailability && !targetActivity.isAvailable) {
      return { valid: false, exception: "SB.2.9-7" };
    }
    if (!currentActivity) {
      return { valid: true, exception: null };
    }
    const choiceExitValidation = this.validateChoiceExit(currentActivity, targetActivity);
    if (!choiceExitValidation.valid) {
      return choiceExitValidation;
    }
    const ancestorValidation = this.validateAncestorConstraints(currentActivity, targetActivity);
    if (!ancestorValidation.valid) {
      return ancestorValidation;
    }
    return { valid: true, exception: null };
  }
  /**
   * Validate path to root - check hidden from choice and choice control
   * @param {Activity} targetActivity - Target activity
   * @return {ConstraintValidationResult} - Validation result
   */
  validatePathToRoot(targetActivity) {
    if (targetActivity.parent && !targetActivity.parent.sequencingControls.choice) {
      return { valid: false, exception: "SB.2.9-5" };
    }
    const preventingAncestor = findPreventingActivationAncestor(targetActivity);
    let activity = targetActivity;
    while (activity) {
      if (activity.isHiddenFromChoice) {
        return { valid: false, exception: "SB.2.9-4" };
      }
      if (activity.parent && activity.parent === preventingAncestor) {
        return { valid: false, exception: "SB.2.9-6" };
      }
      activity = activity.parent;
    }
    return { valid: true, exception: null };
  }
  /**
   * Validate choiceExit constraint at all ancestor levels
   * Per SCORM spec: choiceExit only applies when we're actively IN that ancestor's subtree
   * @param {Activity} currentActivity - Current activity
   * @param {Activity} targetActivity - Target activity
   * @return {ConstraintValidationResult} - Validation result
   */
  validateChoiceExit(currentActivity, targetActivity) {
    let currentAncestor = currentActivity.parent;
    while (currentAncestor) {
      if (currentAncestor.isActive && !currentAncestor.sequencingControls.choiceExit) {
        if (!this.treeQueries.isAncestorOf(currentAncestor, targetActivity)) {
          return { valid: false, exception: "SB.2.9-8" };
        }
        break;
      }
      currentAncestor = currentAncestor.parent;
    }
    return { valid: true, exception: null };
  }
  /**
   * Validate constraints at all ancestor levels
   * Checks forwardOnly, constrainChoice, preventActivation
   * @param {Activity} currentActivity - Current activity
   * @param {Activity} targetActivity - Target activity
   * @return {ConstraintValidationResult} - Validation result
   */
  validateAncestorConstraints(currentActivity, targetActivity) {
    const constrained = validateConstrainedChoice(currentActivity, targetActivity);
    if (!constrained) return { valid: false, exception: "SB.2.9-7" };
    let ancestorActivity = targetActivity.parent;
    while (ancestorActivity) {
      const validation = this.validateConstraintsAtLevel(
        ancestorActivity,
        currentActivity,
        targetActivity
      );
      if (!validation.valid) {
        return validation;
      }
      ancestorActivity = ancestorActivity.parent;
    }
    return { valid: true, exception: null };
  }
  /**
   * Validate constraints at a specific ancestor level
   * @param {Activity} ancestor - The ancestor to check
   * @param {Activity} currentActivity - Current activity
   * @param {Activity} targetActivity - Target activity
   * @return {ConstraintValidationResult} - Validation result
   */
  validateConstraintsAtLevel(ancestor, currentActivity, targetActivity) {
    const targetChild = this.treeQueries.findChildInPath(ancestor, targetActivity);
    const currentChild = this.treeQueries.findChildInPath(ancestor, currentActivity);
    if (!targetChild || !currentChild) {
      return { valid: true, exception: null };
    }
    const siblings = ancestor.children;
    const targetIndex = siblings.indexOf(targetChild);
    const currentIndex = siblings.indexOf(currentChild);
    if (targetIndex === -1 || currentIndex === -1) {
      return { valid: true, exception: null };
    }
    if (ancestor.sequencingControls.forwardOnly && targetIndex < currentIndex) {
      return { valid: false, exception: "SB.2.9-5" };
    }
    if (targetIndex > currentIndex) {
      for (let i = currentIndex + 1; i < targetIndex; i++) {
        const intermediateChild = siblings[i];
        if (intermediateChild && this.treeQueries.isMandatory(intermediateChild) && !this.treeQueries.isCompleted(intermediateChild)) {
          return { valid: false, exception: "SB.2.9-6" };
        }
      }
    }
    if (!ancestor.isActive && ancestor.sequencingControls.preventActivation) {
      if (targetActivity.attemptCount === 0 && !targetActivity.isActive) {
        return { valid: false, exception: "SB.2.9-6" };
      }
    }
    return { valid: true, exception: null };
  }
  /**
   * Check forwardOnly violation at ALL ancestor levels
   * This is critical for Previous request validation
   * @param {Activity} fromActivity - The activity to check from
   * @return {ConstraintValidationResult} - Violation info or valid result
   */
  checkForwardOnlyViolation(fromActivity) {
    let current = fromActivity.parent;
    while (current) {
      if (current.sequencingControls.forwardOnly) {
        return { valid: false, exception: "SB.2.9-5" };
      }
      current = current.parent;
    }
    return { valid: true, exception: null };
  }
  /**
   * Validate activity is available for choice navigation
   * @param {Activity} activity - Activity to check
   * @return {boolean} - True if available for choice
   */
  isAvailableForChoice(activity) {
    return this.treeQueries.isAvailableForChoice(activity);
  }
  /**
   * Validate choice flow constraints for flow tree traversal
   * @param {Activity} fromActivity - Activity to traverse from
   * @param {Activity[]} children - Available children
   * @return {{ valid: boolean; validChildren: Activity[] }} - Valid children that meet constraints
   */
  validateFlowConstraints(fromActivity, children) {
    const validChildren = [];
    for (const child of children) {
      if (this.meetsFlowConstraints(child, fromActivity)) {
        validChildren.push(child);
      }
    }
    return {
      valid: validChildren.length > 0,
      validChildren
    };
  }
  /**
   * Check if activity meets flow constraints
   * @param {Activity} activity - Activity to check
   * @param {Activity} parent - Parent activity
   * @return {boolean} - True if constraints are met
   */
  meetsFlowConstraints(activity, parent) {
    if (!activity.isAvailable || activity.isHiddenFromChoice) {
      return false;
    }
    if (parent.sequencingControls.constrainChoice) {
      return this.validateConstrainChoiceForFlow(activity, parent);
    }
    return true;
  }
  /**
   * Validate constrainChoice for flow scenarios
   * @param {Activity} activity - Activity to validate
   * @param {Activity} parent - Parent activity
   * @return {boolean} - True if valid
   */
  validateConstrainChoiceForFlow(activity, parent) {
    if (!parent.sequencingControls || !parent.sequencingControls.constrainChoice) {
      return true;
    }
    const children = parent.children;
    if (!children || children.length === 0) {
      return true;
    }
    const targetIndex = children.indexOf(activity);
    if (targetIndex === -1) {
      return false;
    }
    const currentActivity = this.treeQueries.getCurrentInParent(parent);
    if (!currentActivity) {
      return this.isAvailableForChoice(activity);
    }
    const currentIndex = children.indexOf(currentActivity);
    if (currentIndex === -1) {
      return true;
    }
    if (parent.sequencingControls.flow) {
      if (parent.sequencingControls.forwardOnly && targetIndex < currentIndex) {
        if (activity.completionStatus === "completed" || activity.completionStatus === "passed") {
          return true;
        }
        return false;
      }
      if (targetIndex >= currentIndex) {
        if (targetIndex === currentIndex || targetIndex === currentIndex + 1) {
          return this.isAvailableForChoice(activity);
        }
        return false;
      }
      if (targetIndex < currentIndex) {
        return (activity.completionStatus === "completed" || activity.completionStatus === "passed") && this.isAvailableForChoice(activity);
      }
      return false;
    } else {
      return this.isAvailableForChoice(activity) && (activity.completionStatus === "completed" || activity.completionStatus === "unknown" || activity.completionStatus === "incomplete");
    }
  }
  /**
   * Validate traversal constraints for choice navigation
   * @param {Activity} activity - Activity to validate
   * @return {{ canTraverse: boolean; canTraverseInto: boolean }} - Traversal permissions
   */
  validateTraversalConstraints(activity) {
    let canTraverse = true;
    let canTraverseInto = true;
    if (activity.parent?.sequencingControls.constrainChoice) {
      canTraverse = this.evaluateConstrainChoiceForTraversal(activity);
    }
    if (activity.sequencingControls && activity.sequencingControls.stopForwardTraversal) {
      canTraverseInto = false;
    }
    if (activity.parent?.sequencingControls.forwardOnly) {
      canTraverseInto = this.evaluateForwardOnlyForChoice(activity);
    }
    return { canTraverse, canTraverseInto };
  }
  /**
   * Evaluate constrainChoice for traversal
   * @param {Activity} activity - Activity to evaluate
   * @return {boolean} - True if traversal is allowed
   */
  evaluateConstrainChoiceForTraversal(activity) {
    if (!activity.parent) {
      return true;
    }
    let currentAncestor = activity.parent;
    while (currentAncestor) {
      if (currentAncestor.sequencingControls && currentAncestor.sequencingControls.constrainChoice) {
        const ancestorChildren = currentAncestor.children;
        const childInPath = this.treeQueries.findChildInPath(currentAncestor, activity);
        if (childInPath) {
          const childIndex = ancestorChildren.indexOf(childInPath);
          const currentAtLevel = this.treeQueries.getCurrentInParent(currentAncestor);
          if (currentAtLevel) {
            const currentIndex = ancestorChildren.indexOf(currentAtLevel);
            if (currentIndex !== -1 && childIndex !== -1) {
              if (currentIndex < childIndex) {
                for (let i = currentIndex + 1; i < childIndex; i++) {
                  const intermediateActivity = ancestorChildren[i];
                  if (intermediateActivity && this.treeQueries.isMandatory(intermediateActivity) && !this.treeQueries.isCompleted(intermediateActivity)) {
                    return false;
                  }
                }
              }
              if (currentAncestor.sequencingControls.forwardOnly && childIndex < currentIndex) {
                if (!this.treeQueries.isCompleted(activity)) {
                  return false;
                }
              }
            }
          }
        }
      }
      currentAncestor = currentAncestor.parent;
    }
    return this.isAvailableForChoice(activity);
  }
  /**
   * Evaluate forwardOnly for choice scenarios
   * @param {Activity} activity - Activity to evaluate
   * @return {boolean} - True if allowed
   */
  evaluateForwardOnlyForChoice(activity) {
    if (!activity.parent) {
      return true;
    }
    const parent = activity.parent;
    if (!parent.sequencingControls || !parent.sequencingControls.forwardOnly) {
      return true;
    }
    const siblings = parent.children;
    if (!siblings || siblings.length === 0) {
      return true;
    }
    const targetIndex = siblings.indexOf(activity);
    if (targetIndex === -1) {
      return false;
    }
    const currentActivity = this.treeQueries.getCurrentInParent(parent);
    if (!currentActivity) {
      return this.isAvailableForChoice(activity);
    }
    const currentIndex = siblings.indexOf(currentActivity);
    if (currentIndex === -1) {
      return true;
    }
    if (targetIndex < currentIndex) {
      if (activity.completionStatus === "completed" || activity.completionStatus === "passed") {
        if (activity.sequencingControls && activity.sequencingControls.choice) {
          return true;
        }
      }
      return false;
    }
    return this.isAvailableForChoice(activity);
  }
  /**
   * Check for time-based constraint boundary violations
   * @param {Activity} targetActivity - Target activity
   * @param {Date} now - Current time
   * @return {boolean} - True if there is a boundary violation
   */
  hasTimeBoundaryViolation(targetActivity, now) {
    if (targetActivity.beginTimeLimit) {
      try {
        const beginTime = new Date(targetActivity.beginTimeLimit);
        if (now < beginTime) {
          return true;
        }
      } catch {
      }
    }
    if (targetActivity.endTimeLimit) {
      try {
        const endTime = new Date(targetActivity.endTimeLimit);
        if (now > endTime) {
          return true;
        }
      } catch {
      }
    }
    return false;
  }
  /**
   * Check for attempt limit violations
   * @param {Activity} targetActivity - Target activity
   * @return {boolean} - True if attempt limit exceeded
   */
  hasAttemptLimitViolation(targetActivity) {
    return !!(targetActivity.attemptLimit && targetActivity.attemptCount >= targetActivity.attemptLimit);
  }
}
function validateConstrainedChoice(current, target) {
  const currentPath = [];
  let node = current;
  while (node) {
    currentPath.push(node);
    node = node.parent;
  }
  let common = target;
  while (common && !currentPath.includes(common)) common = common.parent;
  if (!common) return false;
  const contains = (ancestor, activity) => {
    let cursor = activity;
    while (cursor) {
      if (cursor === ancestor) return true;
      cursor = cursor.parent;
    }
    return false;
  };
  const constrained = currentPath.slice(1, currentPath.indexOf(common)).find((activity) => activity.sequencingControls.constrainChoice);
  if (!constrained || contains(constrained, target) || contains(target, constrained)) return true;
  const branch = (activity) => {
    while (activity.parent && activity.parent !== common) activity = activity.parent;
    return activity;
  };
  const forward = common.children.indexOf(branch(target)) > common.children.indexOf(branch(current));
  node = constrained;
  while (node?.parent) {
    const siblings = node.parent.children;
    const neighbour = siblings[siblings.indexOf(node) + (forward ? 1 : -1)];
    if (neighbour) return contains(neighbour, target);
    node = node.parent;
  }
  return false;
}
function findPreventingActivationAncestor(target) {
  let ancestor = target.parent;
  while (ancestor) {
    if (!ancestor.isActive && ancestor.sequencingControls.preventActivation) {
      return ancestor;
    }
    ancestor = ancestor.parent;
  }
  return null;
}

var SelectionTiming = /* @__PURE__ */ ((SelectionTiming2) => {
  SelectionTiming2["NEVER"] = "never";
  SelectionTiming2["ONCE"] = "once";
  SelectionTiming2["ON_EACH_NEW_ATTEMPT"] = "onEachNewAttempt";
  return SelectionTiming2;
})(SelectionTiming || {});
var RandomizationTiming = /* @__PURE__ */ ((RandomizationTiming2) => {
  RandomizationTiming2["NEVER"] = "never";
  RandomizationTiming2["ONCE"] = "once";
  RandomizationTiming2["ON_EACH_NEW_ATTEMPT"] = "onEachNewAttempt";
  return RandomizationTiming2;
})(RandomizationTiming || {});
class SequencingControls extends BaseCMI {
  // Sequencing Control Modes
  _enabled = true;
  _choice = true;
  _choiceExit = true;
  // Per SCORM 2004 Sequencing & Navigation, flow defaults to true
  _flow = true;
  _forwardOnly = false;
  _useCurrentAttemptObjectiveInfo = true;
  _useCurrentAttemptProgressInfo = true;
  // Constrain Choice Controls
  _preventActivation = false;
  _constrainChoice = false;
  // Rule-driven traversal limiter (e.g., post-condition stopForwardTraversal)
  _stopForwardTraversal = false;
  // Rollup Controls
  _rollupObjectiveSatisfied = true;
  _rollupProgressCompletion = true;
  _objectiveMeasureWeight = 1;
  // Selection Controls
  _selectionTiming = "never" /* NEVER */;
  _selectCount = null;
  _selectionCountStatus = false;
  _randomizeChildren = false;
  // Randomization Controls
  _randomizationTiming = "never" /* NEVER */;
  _reorderChildren = false;
  // Auto-completion/satisfaction controls
  _completionSetByContent = false;
  _objectiveSetByContent = false;
  // Delivery Controls
  _tracked = true;
  /**
   * Constructor for SequencingControls
   */
  constructor() {
    super("sequencingControls");
  }
  /**
   * Reset the sequencing controls to their default values
   */
  reset() {
    this._initialized = false;
    this._enabled = true;
    this._choice = true;
    this._choiceExit = true;
    this._flow = true;
    this._forwardOnly = false;
    this._useCurrentAttemptObjectiveInfo = true;
    this._useCurrentAttemptProgressInfo = true;
    this._preventActivation = false;
    this._constrainChoice = false;
    this._stopForwardTraversal = false;
    this._rollupObjectiveSatisfied = true;
    this._rollupProgressCompletion = true;
    this._objectiveMeasureWeight = 1;
    this._selectionTiming = "never" /* NEVER */;
    this._selectCount = null;
    this._selectionCountStatus = false;
    this._randomizeChildren = false;
    this._randomizationTiming = "never" /* NEVER */;
    this._reorderChildren = false;
    this._completionSetByContent = false;
    this._objectiveSetByContent = false;
    this._tracked = true;
  }
  /**
   * Getter for enabled
   * @return {boolean}
   */
  get enabled() {
    return this._enabled;
  }
  /**
   * Setter for enabled
   * @param {boolean} enabled
   */
  set enabled(enabled) {
    this._enabled = enabled;
  }
  /**
   * Getter for choice
   * @return {boolean}
   */
  get choice() {
    return this._choice;
  }
  /**
   * Setter for choice
   * @param {boolean} choice
   */
  set choice(choice) {
    this._choice = choice;
  }
  /**
   * Getter for choiceExit
   * @return {boolean}
   */
  get choiceExit() {
    return this._choiceExit;
  }
  /**
   * Setter for choiceExit
   * @param {boolean} choiceExit
   */
  set choiceExit(choiceExit) {
    this._choiceExit = choiceExit;
  }
  /**
   * Getter for flow
   * @return {boolean}
   */
  get flow() {
    return this._flow;
  }
  /**
   * Setter for flow
   * @param {boolean} flow
   */
  set flow(flow) {
    this._flow = flow;
  }
  /**
   * Getter for forwardOnly
   * @return {boolean}
   */
  get forwardOnly() {
    return this._forwardOnly;
  }
  /**
   * Setter for forwardOnly
   * @param {boolean} forwardOnly
   */
  set forwardOnly(forwardOnly) {
    this._forwardOnly = forwardOnly;
  }
  /**
   * Getter for useCurrentAttemptObjectiveInfo
   * @return {boolean}
   */
  get useCurrentAttemptObjectiveInfo() {
    return this._useCurrentAttemptObjectiveInfo;
  }
  /**
   * Setter for useCurrentAttemptObjectiveInfo
   * @param {boolean} useCurrentAttemptObjectiveInfo
   */
  set useCurrentAttemptObjectiveInfo(useCurrentAttemptObjectiveInfo) {
    this._useCurrentAttemptObjectiveInfo = useCurrentAttemptObjectiveInfo;
  }
  /**
   * Getter for useCurrentAttemptProgressInfo
   * @return {boolean}
   */
  get useCurrentAttemptProgressInfo() {
    return this._useCurrentAttemptProgressInfo;
  }
  /**
   * Setter for useCurrentAttemptProgressInfo
   * @param {boolean} useCurrentAttemptProgressInfo
   */
  set useCurrentAttemptProgressInfo(useCurrentAttemptProgressInfo) {
    this._useCurrentAttemptProgressInfo = useCurrentAttemptProgressInfo;
  }
  /**
   * Getter for preventActivation
   * @return {boolean}
   */
  get preventActivation() {
    return this._preventActivation;
  }
  /**
   * Setter for preventActivation
   * @param {boolean} preventActivation
   */
  set preventActivation(preventActivation) {
    this._preventActivation = preventActivation;
  }
  /**
   * Getter for constrainChoice
   * @return {boolean}
   */
  get constrainChoice() {
    return this._constrainChoice;
  }
  /**
   * Setter for constrainChoice
   * @param {boolean} constrainChoice
   */
  set constrainChoice(constrainChoice) {
    this._constrainChoice = constrainChoice;
  }
  /**
   * Getter for stopForwardTraversal
   * @return {boolean}
   */
  get stopForwardTraversal() {
    return this._stopForwardTraversal;
  }
  /**
   * Setter for stopForwardTraversal
   * @param {boolean} stopForwardTraversal
   */
  set stopForwardTraversal(stopForwardTraversal) {
    this._stopForwardTraversal = stopForwardTraversal;
  }
  /**
   * Getter for rollupObjectiveSatisfied
   * @return {boolean}
   */
  get rollupObjectiveSatisfied() {
    return this._rollupObjectiveSatisfied;
  }
  /**
   * Setter for rollupObjectiveSatisfied
   * @param {boolean} rollupObjectiveSatisfied
   */
  set rollupObjectiveSatisfied(rollupObjectiveSatisfied) {
    this._rollupObjectiveSatisfied = rollupObjectiveSatisfied;
  }
  /**
   * Getter for rollupProgressCompletion
   * @return {boolean}
   */
  get rollupProgressCompletion() {
    return this._rollupProgressCompletion;
  }
  /**
   * Setter for rollupProgressCompletion
   * @param {boolean} rollupProgressCompletion
   */
  set rollupProgressCompletion(rollupProgressCompletion) {
    this._rollupProgressCompletion = rollupProgressCompletion;
  }
  /**
   * Getter for objectiveMeasureWeight
   * @return {number}
   */
  get objectiveMeasureWeight() {
    return this._objectiveMeasureWeight;
  }
  /**
   * Setter for objectiveMeasureWeight
   * @param {number} objectiveMeasureWeight
   */
  set objectiveMeasureWeight(objectiveMeasureWeight) {
    if (objectiveMeasureWeight >= 0) {
      this._objectiveMeasureWeight = objectiveMeasureWeight;
    }
  }
  /**
   * Check if choice navigation is allowed
   * @return {boolean} - True if choice navigation is allowed, false otherwise
   */
  isChoiceNavigationAllowed() {
    return this._enabled && !this._constrainChoice;
  }
  /**
   * Check if flow navigation is allowed
   * @return {boolean} - True if flow navigation is allowed, false otherwise
   */
  isFlowNavigationAllowed() {
    return this._enabled && this._flow;
  }
  /**
   * Check if forward navigation is allowed
   * @return {boolean} - True if forward navigation is allowed, false otherwise
   */
  isForwardNavigationAllowed() {
    return this._enabled && this._flow;
  }
  /**
   * Check if backward navigation is allowed
   * @return {boolean} - True if backward navigation is allowed, false otherwise
   */
  isBackwardNavigationAllowed() {
    return this._enabled && this._flow && !this._forwardOnly;
  }
  /**
   * Getter for selectionTiming
   * @return {SelectionTiming}
   */
  get selectionTiming() {
    return this._selectionTiming;
  }
  /**
   * Setter for selectionTiming
   * @param {SelectionTiming} selectionTiming
   */
  set selectionTiming(selectionTiming) {
    this._selectionTiming = selectionTiming;
  }
  /**
   * Getter for selectCount
   * @return {number | null}
   */
  get selectCount() {
    return this._selectCount;
  }
  /**
   * Setter for selectCount
   * @param {number | null} selectCount
   */
  set selectCount(selectCount) {
    if (selectCount === null || selectCount > 0) {
      this._selectCount = selectCount;
    }
  }
  /**
   * Getter for selectionCountStatus
   * @return {boolean}
   */
  get selectionCountStatus() {
    return this._selectionCountStatus;
  }
  /**
   * Setter for selectionCountStatus
   * @param {boolean} selectionCountStatus
   */
  set selectionCountStatus(selectionCountStatus) {
    this._selectionCountStatus = selectionCountStatus;
  }
  /**
   * Getter for randomizeChildren
   * @return {boolean}
   */
  get randomizeChildren() {
    return this._randomizeChildren;
  }
  /**
   * Setter for randomizeChildren
   * @param {boolean} randomizeChildren
   */
  set randomizeChildren(randomizeChildren) {
    this._randomizeChildren = randomizeChildren;
  }
  /**
   * Getter for randomizationTiming
   * @return {RandomizationTiming}
   */
  get randomizationTiming() {
    return this._randomizationTiming;
  }
  /**
   * Setter for randomizationTiming
   * @param {RandomizationTiming} randomizationTiming
   */
  set randomizationTiming(randomizationTiming) {
    this._randomizationTiming = randomizationTiming;
  }
  /**
   * Getter for reorderChildren
   * @return {boolean}
   */
  get reorderChildren() {
    return this._reorderChildren;
  }
  /**
   * Setter for reorderChildren
   * @param {boolean} reorderChildren
   */
  set reorderChildren(reorderChildren) {
    this._reorderChildren = reorderChildren;
  }
  /**
   * Getter for completionSetByContent
   * @return {boolean}
   */
  get completionSetByContent() {
    return this._completionSetByContent;
  }
  /**
   * Setter for completionSetByContent
   * @param {boolean} completionSetByContent
   */
  set completionSetByContent(completionSetByContent) {
    this._completionSetByContent = completionSetByContent;
  }
  /**
   * Getter for objectiveSetByContent
   * @return {boolean}
   */
  get objectiveSetByContent() {
    return this._objectiveSetByContent;
  }
  /**
   * Setter for objectiveSetByContent
   * @param {boolean} objectiveSetByContent
   */
  set objectiveSetByContent(objectiveSetByContent) {
    this._objectiveSetByContent = objectiveSetByContent;
  }
  /**
   * Getter for tracked
   * @return {boolean}
   */
  get tracked() {
    return this._tracked;
  }
  /**
   * Setter for tracked
   * @param {boolean} tracked
   */
  set tracked(tracked) {
    this._tracked = tracked;
  }
  /**
   * toJSON for SequencingControls
   * @return {object}
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      enabled: this._enabled,
      choice: this._choice,
      choiceExit: this._choiceExit,
      flow: this._flow,
      forwardOnly: this._forwardOnly,
      useCurrentAttemptObjectiveInfo: this._useCurrentAttemptObjectiveInfo,
      useCurrentAttemptProgressInfo: this._useCurrentAttemptProgressInfo,
      preventActivation: this._preventActivation,
      constrainChoice: this._constrainChoice,
      stopForwardTraversal: this._stopForwardTraversal,
      rollupObjectiveSatisfied: this._rollupObjectiveSatisfied,
      rollupProgressCompletion: this._rollupProgressCompletion,
      objectiveMeasureWeight: this._objectiveMeasureWeight,
      selectionTiming: this._selectionTiming,
      selectCount: this._selectCount,
      selectionCountStatus: this._selectionCountStatus,
      randomizeChildren: this._randomizeChildren,
      randomizationTiming: this._randomizationTiming,
      reorderChildren: this._reorderChildren,
      completionSetByContent: this._completionSetByContent,
      objectiveSetByContent: this._objectiveSetByContent,
      tracked: this._tracked
    };
    this.jsonString = false;
    return result;
  }
}

class SelectionRandomization {
  /**
   * Select Children Process (SR.1)
   * Selects a subset of child activities based on selection controls
   * @param {Activity} activity - The parent activity whose children need to be selected
   * @return {Activity[]} - The selected child activities
   */
  static selectChildrenProcess(activity) {
    const controls = activity.sequencingControls;
    const children = [...activity.children];
    if (controls.selectionTiming === SelectionTiming.NEVER) {
      return children;
    }
    if (controls.selectionTiming === SelectionTiming.ONCE && controls.selectionCountStatus) {
      return children;
    }
    if (controls.selectionTiming !== SelectionTiming.ONCE && !controls.selectionCountStatus) {
      return children;
    }
    const selectCount = controls.selectCount;
    if (selectCount === null || selectCount >= children.length) {
      if (controls.selectionTiming === SelectionTiming.ONCE) {
        controls.selectionCountStatus = true;
      }
      return children;
    }
    const selectedChildren = [];
    const availableIndices = children.map((_, index) => index);
    for (let i = 0; i < selectCount; i++) {
      if (availableIndices.length === 0) break;
      const randomIndex = Math.floor(Math.random() * availableIndices.length);
      const childIndex = availableIndices[randomIndex];
      if (childIndex !== void 0 && children[childIndex]) {
        selectedChildren.push(children[childIndex]);
      }
      availableIndices.splice(randomIndex, 1);
    }
    if (controls.selectionTiming === SelectionTiming.ONCE) {
      controls.selectionCountStatus = true;
    }
    for (const child of children) {
      if (!selectedChildren.includes(child)) {
        child.isHiddenFromChoice = true;
        child.isAvailable = false;
      }
    }
    return selectedChildren;
  }
  /**
   * Randomize Children Process (SR.2)
   * Randomizes the order of child activities based on randomization controls
   * @param {Activity} activity - The parent activity whose children need to be randomized
   * @return {Activity[]} - The randomized child activities
   */
  static randomizeChildrenProcess(activity) {
    const controls = activity.sequencingControls;
    const children = [...activity.children];
    if (controls.randomizationTiming === RandomizationTiming.NEVER) {
      return children;
    }
    if (controls.randomizationTiming === RandomizationTiming.ONCE && controls.reorderChildren) {
      return children;
    }
    if (!controls.randomizeChildren) {
      return children;
    }
    const randomizedChildren = [...children];
    for (let i = randomizedChildren.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tempI = randomizedChildren[i];
      const tempJ = randomizedChildren[j];
      if (tempI && tempJ) {
        randomizedChildren[i] = tempJ;
        randomizedChildren[j] = tempI;
      }
    }
    if (controls.randomizationTiming === RandomizationTiming.ONCE) {
      controls.reorderChildren = true;
    }
    activity.children.length = 0;
    activity.children.push(...randomizedChildren);
    return randomizedChildren;
  }
  /**
   * Apply selection and randomization to an activity
   * This combines both SR.1 and SR.2 processes
   * @param {Activity} activity - The parent activity
   * @param {boolean} isNewAttempt - Whether this is a new attempt on the activity
   * @return {Activity[]} - The processed child activities
   */
  static applySelectionAndRandomization(activity, isNewAttempt = false) {
    const controls = activity.sequencingControls;
    if (!isNewAttempt && (activity.isActive || activity.isSuspended)) {
      if (controls.selectionTiming === SelectionTiming.NEVER) {
        const processedChildren2 = activity.getAvailableChildren();
        const childIds = new Set(activity.children.map((child) => child.id));
        const processedIds = new Set(processedChildren2.map((child) => child.id));
        if (processedChildren2.length !== activity.children.length || processedIds.size !== childIds.size || [...childIds].some((id) => !processedIds.has(id))) {
          activity.setProcessedChildren([...activity.children]);
        }
      }
      return activity.getAvailableChildren();
    }
    let shouldApplySelection = false;
    let shouldApplyRandomization = false;
    if (controls.selectionTiming === SelectionTiming.ON_EACH_NEW_ATTEMPT) {
      shouldApplySelection = isNewAttempt;
      if (isNewAttempt) {
        controls.selectionCountStatus = true;
      }
    } else if (controls.selectionTiming === SelectionTiming.ONCE) {
      shouldApplySelection = !controls.selectionCountStatus;
    }
    if (controls.randomizationTiming === RandomizationTiming.ON_EACH_NEW_ATTEMPT) {
      shouldApplyRandomization = isNewAttempt;
      if (isNewAttempt) {
        controls.reorderChildren = false;
      }
    } else if (controls.randomizationTiming === RandomizationTiming.ONCE) {
      shouldApplyRandomization = !controls.reorderChildren;
    }
    if (shouldApplySelection) {
      this.selectChildrenProcess(activity);
    }
    if (shouldApplyRandomization) {
      this.randomizeChildrenProcess(activity);
    }
    let processedChildren;
    if (controls.selectionTiming === SelectionTiming.NEVER) {
      if (isNewAttempt || shouldApplyRandomization) {
        processedChildren = [...activity.children];
      } else {
        processedChildren = activity.getAvailableChildren();
      }
    } else {
      processedChildren = activity.children.filter((child) => child.isAvailable);
    }
    activity.setProcessedChildren(processedChildren);
    return processedChildren;
  }
  /**
   * Check if selection is needed for an activity
   * @param {Activity} activity - The activity to check
   * @return {boolean} - True if selection is needed
   */
  static isSelectionNeeded(activity) {
    const controls = activity.sequencingControls;
    if (controls.selectionTiming === SelectionTiming.NEVER) {
      return false;
    }
    if (controls.selectionTiming === SelectionTiming.ONCE && controls.selectionCountStatus) {
      return false;
    }
    return controls.selectCount !== null && controls.selectCount < activity.children.length;
  }
  /**
   * Check if randomization is needed for an activity
   * @param {Activity} activity - The activity to check
   * @return {boolean} - True if randomization is needed
   */
  static isRandomizationNeeded(activity) {
    const controls = activity.sequencingControls;
    if (controls.randomizationTiming === RandomizationTiming.NEVER) {
      return false;
    }
    if (controls.randomizationTiming === RandomizationTiming.ONCE && controls.reorderChildren) {
      return false;
    }
    return controls.randomizeChildren;
  }
}

class FlowTraversalService {
  constructor(activityTree, ruleEngine) {
    this.activityTree = activityTree;
    this.ruleEngine = ruleEngine;
  }
  activityTree;
  ruleEngine;
  activityEvaluationCallback = null;
  /**
   * Supply a disposable objective view for candidate preconditions.
   * @spec SCORM 2004 SN 4th Ed. SB.2.2 / SM.7 - evaluate mapped objectives without ending attempts.
   */
  setActivityEvaluationCallback(callback) {
    this.activityEvaluationCallback = callback;
  }
  /** @spec SCORM 2004 SN 4th Ed. SB.2.2 / SB.2.9 - speculative rules use projected objective state. */
  getActivityForEvaluation(activity, target = activity) {
    return this.activityEvaluationCallback?.(activity, target) ?? activity;
  }
  /**
   * Flow Subprocess (SB.2.3)
   * Traverses the activity tree in the specified direction to find a deliverable activity
   * @param {Activity} fromActivity - The activity to flow from
   * @param {FlowSubprocessMode} direction - The flow direction
   * @return {FlowSubprocessResult} - Result containing the deliverable activity
   * @spec SN Book: SB.2.3 step 4.3 - returns the SB.2.2 result without retrying a blocked candidate.
   * @spec SN Book: SB.2.3 (Flow Subprocess) - preserves the SB.2.1 effective traversal direction for SB.2.2.
   * @spec SN Book: SB.2.2 (Flow Activity Traversal Subprocess) - evaluates candidates using the effective direction returned by SB.2.1.
   * @spec SN Book: SB.2.2 (Flow Activity Traversal Subprocess) - skipped candidates keep children bypassed when SB.2.3 resumes traversal.
   */
  flowSubprocess(fromActivity, direction) {
    return this.continueFlowActivityTraversal(fromActivity, direction, true, null);
  }
  /**
   * Flow Tree Traversal Subprocess (SB.2.1)
   * Traverses the activity tree to find the next activity in the specified direction
   * @param {Activity} fromActivity - The activity to traverse from
   * @param {FlowSubprocessMode} direction - The traversal direction
   * @param {boolean} skipChildren - Whether to skip checking children
   * @param {Activity | null} forwardTraversalBoundary - Cluster boundary for an SB.2.1 forwardOnly direction reversal
   * @return {FlowTreeTraversalResult} - The next activity and flags
   * @spec SN Book: SB.2.1 (Flow Tree Traversal Subprocess) - backward traversal into a forwardOnly cluster selects the first available child and reverses traversal direction to Forward.
   * @spec SN Book: SB.2.2 (Flow Activity Traversal Subprocess) - cluster descent is delegated to SB.2.1 with Consider Children true.
   */
  flowTreeTraversalSubprocess(fromActivity, direction, skipChildren = false, forwardTraversalBoundary = null) {
    if (direction === FlowSubprocessMode.FORWARD) {
      return this.traverseForward(fromActivity, skipChildren, forwardTraversalBoundary);
    } else {
      return this.traverseBackward(fromActivity, skipChildren);
    }
  }
  /**
   * Traverse forward in the activity tree
   * @param {Activity} fromActivity - Starting activity
   * @param {boolean} skipChildren - Whether to skip children
   * @param {Activity | null} forwardTraversalBoundary - Cluster boundary for an SB.2.1 forwardOnly direction reversal
   * @return {FlowTreeTraversalResult}
   * @spec SCORM 2004 SN 4th Ed. SB.2.1 / SB.2.2 - candidate traversal preserves attempts until DB.2 accepts delivery.
   * @spec SN Book: SB.2.1 (Flow Tree Traversal Subprocess) - a reversed Forward traversal from a forwardOnly cluster remains within that cluster.
   */
  traverseForward(fromActivity, skipChildren, forwardTraversalBoundary = null) {
    if (forwardTraversalBoundary && !this.isDescendantOfOrSelf(fromActivity, forwardTraversalBoundary)) {
      return { activity: null, endSequencingSession: false };
    }
    if (!forwardTraversalBoundary && skipChildren && this.isActivityLastOverall(fromActivity)) {
      if (this.activityTree.root) {
        this.terminateDescendentAttempts(this.activityTree.root);
      }
      return { activity: null, endSequencingSession: true };
    }
    if (!skipChildren) {
      this.ensureSelectionAndRandomization(fromActivity);
      const children = fromActivity.getAvailableChildren();
      if (children.length > 0) {
        return { activity: children[0] || null, endSequencingSession: false };
      }
    }
    let current = fromActivity;
    while (current) {
      const nextSibling = this.activityTree.getNextSibling(current);
      if (nextSibling) {
        return { activity: nextSibling, endSequencingSession: false };
      }
      if (forwardTraversalBoundary && (current === forwardTraversalBoundary || current.parent === forwardTraversalBoundary)) {
        return { activity: null, endSequencingSession: false };
      }
      current = current.parent;
    }
    if (this.activityTree.root) {
      this.terminateDescendentAttempts(this.activityTree.root);
    }
    return { activity: null, endSequencingSession: true };
  }
  /**
   * Traverse backward in the activity tree
   * @param {Activity} fromActivity - Starting activity
   * @param {boolean} skipChildren - Whether to skip children
   * @return {FlowTreeTraversalResult}
   * @spec SN Book: SB.2.1 (Flow Tree Traversal Subprocess) - backward traversal with Consider Children true enters the last available child.
   * @spec SN Book: SB.2.1 (Flow Tree Traversal Subprocess) - backward traversal into a forwardOnly cluster selects the first available child and reverses traversal direction to Forward.
   */
  traverseBackward(fromActivity, skipChildren) {
    if (fromActivity.parent && fromActivity.parent.sequencingControls.forwardOnly) {
      return { activity: null, endSequencingSession: false, exception: "SB.2.1-4" };
    }
    if (!skipChildren) {
      this.ensureSelectionAndRandomization(fromActivity);
      const children = fromActivity.getAvailableChildren();
      if (children.length > 0) {
        if (fromActivity.sequencingControls.forwardOnly) {
          return {
            activity: children[0] || null,
            endSequencingSession: false,
            direction: FlowSubprocessMode.FORWARD,
            forwardOnlyCluster: fromActivity
          };
        }
        return {
          activity: children[children.length - 1] || null,
          endSequencingSession: false
        };
      }
    }
    const previousSibling = this.activityTree.getPreviousSibling(fromActivity);
    if (previousSibling) {
      return this.getBackwardTraversalEntry(previousSibling);
    }
    let current = fromActivity;
    let ancestorIterations = 0;
    const maxIterations = 1e4;
    while (current && current.parent) {
      if (++ancestorIterations > maxIterations) {
        throw new Error("Infinite loop detected in backward traversal");
      }
      const parentPreviousSibling = this.activityTree.getPreviousSibling(current.parent);
      if (parentPreviousSibling) {
        return this.getBackwardTraversalEntry(parentPreviousSibling);
      }
      current = current.parent;
    }
    return { activity: null, endSequencingSession: false };
  }
  /**
   * Get the activity entered by backward traversal.
   * @param {Activity} activity - The activity
   * @return {FlowTreeTraversalResult} - The entered activity and effective direction
   * @spec SN Book: SB.2.1 (Flow Tree Traversal Subprocess) - backward traversal selects the previous sibling candidate before SB.2.2 evaluates cluster traversal rules.
   * @spec SN Book: SB.2.1 (Flow Tree Traversal Subprocess) - entering a forwardOnly cluster while moving Backward uses the first available child and changes direction to Forward.
   */
  getBackwardTraversalEntry(activity) {
    this.ensureSelectionAndRandomization(activity);
    const children = activity.getAvailableChildren();
    if (children.length > 0 && activity.sequencingControls.forwardOnly) {
      return {
        activity: children[0] || null,
        endSequencingSession: false,
        direction: FlowSubprocessMode.FORWARD,
        forwardOnlyCluster: activity
      };
    }
    return {
      activity,
      endSequencingSession: false
    };
  }
  /**
   * Check whether an activity is the same as or beneath an ancestor.
   * @param {Activity} activity - The activity to check
   * @param {Activity} ancestor - The expected ancestor
   * @return {boolean} - True when activity is within ancestor
   * @spec SN Book: SB.2.1 (Flow Tree Traversal Subprocess) - bounds Forward traversal after a forwardOnly direction reversal to the entered cluster.
   */
  isDescendantOfOrSelf(activity, ancestor) {
    let current = activity;
    while (current) {
      if (current === ancestor) {
        return true;
      }
      current = current.parent;
    }
    return false;
  }
  /**
   * Flow Activity Traversal Subprocess (SB.2.2)
   * Checks if an activity can be delivered and flows into clusters if needed
   * @param {Activity} activity - The activity to check
   * @param {boolean} _direction - Direction (unused but part of spec)
   * @param {boolean} considerChildren - Whether to consider children
   * @param {FlowSubprocessMode} mode - The flow mode
   * @param {Activity | null} forwardTraversalBoundary - Cluster boundary for an SB.2.1 forwardOnly direction reversal
   * @return {Activity | null} - The deliverable activity or null
   * @spec SN Book: SB.2.2 (Flow Activity Traversal Subprocess) - checks the Skipped rule set before considering children.
   * @spec SN Book: SB.2.2 (Flow Activity Traversal Subprocess) - clusters enter children through SB.2.1 using the active traversal direction.
   */
  flowActivityTraversalSubprocess(activity, _direction, considerChildren, mode, forwardTraversalBoundary = null) {
    const result = this.evaluateFlowActivity(
      activity,
      considerChildren,
      mode,
      forwardTraversalBoundary
    );
    return result.deliverable ? result.identifiedActivity : null;
  }
  /**
   * Evaluate a flow candidate while retaining its exception and session-end result.
   * @spec SN Book: SB.2.2 steps 3, 5.1, 6 - only skipped candidates traverse onward; blocked candidates stop before cluster descent.
   */
  evaluateFlowActivity(activity, considerChildren, mode, forwardTraversalBoundary, enteredBackward = false) {
    const parent = activity.parent;
    if (parent && !parent.sequencingControls.flow) {
      return new FlowSubprocessResult(activity, false, "SB.2.2-1");
    }
    if (this.checkSkippedRuleSet(activity)) {
      return this.continueFlowActivityTraversal(
        activity,
        mode,
        true,
        forwardTraversalBoundary,
        enteredBackward
      );
    }
    if (mode === FlowSubprocessMode.FORWARD && activity.sequencingControls.stopForwardTraversal) {
      return new FlowSubprocessResult(activity, false, "SB.2.2-2");
    }
    if (!this.checkActivityProcess(activity)) {
      return new FlowSubprocessResult(activity, false, "SB.2.2-2");
    }
    if (activity.children.length === 0) {
      return new FlowSubprocessResult(activity, true);
    }
    if (considerChildren) {
      return this.continueFlowActivityTraversal(activity, mode, false, forwardTraversalBoundary);
    }
    return new FlowSubprocessResult(activity, false);
  }
  /**
   * Continue SB.2.2 evaluation from the next SB.2.1 flow candidate.
   * @param {Activity} fromActivity - The activity to flow from
   * @param {FlowSubprocessMode} mode - The flow mode
   * @param {boolean} skipChildren - Whether SB.2.1 should skip children of the start activity
   * @param {Activity | null} forwardTraversalBoundary - Cluster boundary for an SB.2.1 forwardOnly direction reversal
   * @return {FlowSubprocessResult} - The candidate evaluation or tree traversal failure
   * @spec SN Book: SB.2.2 (Flow Activity Traversal Subprocess) - recursively evaluates successive SB.2.1 candidates when a candidate cannot be delivered.
   * @spec SN Book: SB.2.2 steps 3, 6.3.3; SB.2.3 step 4.3 - propagate recursive results; only skip and cluster descent request another candidate.
   * @spec SN Book: SB.2.1 step 3.1 - preserve session end on genuine tree exhaustion.
   */
  continueFlowActivityTraversal(fromActivity, mode, skipChildren, forwardTraversalBoundary, enteredBackward = false) {
    const boundaryChildren = forwardTraversalBoundary?.getAvailableChildren() ?? [];
    if (enteredBackward && skipChildren && forwardTraversalBoundary && fromActivity.parent === forwardTraversalBoundary && fromActivity === boundaryChildren[boundaryChildren.length - 1]) {
      fromActivity = forwardTraversalBoundary;
      mode = FlowSubprocessMode.BACKWARD;
      forwardTraversalBoundary = null;
      enteredBackward = false;
    }
    const traversalResult = this.flowTreeTraversalSubprocess(
      fromActivity,
      mode,
      skipChildren,
      forwardTraversalBoundary
    );
    if (!traversalResult.activity) {
      const exception = traversalResult.exception || (mode === FlowSubprocessMode.BACKWARD ? "SB.2.1-3" : fromActivity.children.length > 0 && fromActivity.getAvailableChildren().length === 0 ? "SB.2.1-2" : null);
      return new FlowSubprocessResult(
        fromActivity,
        false,
        exception,
        traversalResult.endSequencingSession
      );
    }
    return this.evaluateFlowActivity(
      traversalResult.activity,
      true,
      traversalResult.direction || mode,
      traversalResult.forwardOnlyCluster || forwardTraversalBoundary,
      !!traversalResult.forwardOnlyCluster || enteredBackward
    );
  }
  /**
   * Check whether the Skipped pre-condition rule set applies to an activity.
   * @param {Activity} activity - The activity to check
   * @return {boolean} - True when the Skipped rule set applies
   * @spec SN Book: SB.2.2 (Flow Activity Traversal Subprocess) - evaluates only the Skipped sequencing rule set before cluster descent.
   */
  checkSkippedRuleSet(activity) {
    const skippedRules = activity.sequencingRules.preConditionRules.filter(
      (rule) => rule.action === RuleActionType.SKIP
    );
    const wasSkipped = this.ruleEngine.checkSequencingRules(
      this.getActivityForEvaluation(activity),
      skippedRules
    ) === RuleActionType.SKIP;
    activity.wasSkipped = wasSkipped;
    return wasSkipped;
  }
  /**
   * Check Activity Process (SB.2.3)
   * Validates if an activity can be delivered
   * @param {Activity} activity - The activity to check
   * @return {boolean} - True if activity can be delivered
   */
  checkActivityProcess(activity, ignoreSkip = false) {
    if (!activity.isAvailable) {
      return false;
    }
    if (this.ruleEngine.checkLimitConditions(activity)) {
      return false;
    }
    const evaluationActivity = this.getActivityForEvaluation(activity);
    const deliveryCheck = ignoreSkip ? {
      canDeliver: this.ruleEngine.checkSequencingRules(
        evaluationActivity,
        activity.sequencingRules.preConditionRules.filter(
          (rule) => rule.action === RuleActionType.DISABLED
        )
      ) !== RuleActionType.DISABLED,
      wasSkipped: false
    } : this.ruleEngine.canDeliverActivity(evaluationActivity);
    activity.wasSkipped = deliveryCheck.wasSkipped;
    return deliveryCheck.canDeliver;
  }
  /**
   * Ensure selection and randomization is applied to an activity
   * @param {Activity} activity - The activity to process
   */
  ensureSelectionAndRandomization(activity) {
    if (activity.getAvailableChildren() === activity.children && (SelectionRandomization.isSelectionNeeded(activity) || SelectionRandomization.isRandomizationNeeded(activity))) {
      SelectionRandomization.applySelectionAndRandomization(activity, activity.isNewAttempt);
    }
  }
  /**
   * Check if activity is the last activity in the tree (forward preorder)
   * @param {Activity} activity - The activity to check
   * @return {boolean} - True if last in tree
   */
  isActivityLastOverall(activity) {
    if (activity.children.length > 0) {
      return false;
    }
    let current = activity;
    while (current) {
      if (this.activityTree.getNextSibling(current)) {
        return false;
      }
      current = current.parent;
    }
    return true;
  }
  /**
   * Terminate descendent attempts (simplified version)
   * Full version with exit rules is in SequencingProcess
   * @param {Activity} activity - The activity
   */
  terminateDescendentAttempts(activity) {
    activity.isActive = false;
    for (const child of activity.children) {
      this.terminateDescendentAttempts(child);
    }
  }
  /**
   * Find the first deliverable activity from a cluster
   * Used for START and RETRY_ALL requests
   * @param {Activity} cluster - The cluster activity
   * @return {Activity | null} - The first deliverable activity
   * @spec SN Book: SB.2.5 step 3.2; SB.2.2 steps 3, 5.1 - only Skipped candidates permit traversal past a failed candidate.
   */
  findFirstDeliverableActivity(cluster) {
    const result = this.findFirstDeliverableActivityResult(cluster);
    return result.deliverable ? result.identifiedActivity : null;
  }
  /**
   * Enter a cluster through one Flow Subprocess, retaining any traversal exception.
   * @param {Activity} cluster - The activity to enter
   * @param {Activity | null} boundary - Optional boundary for a cluster Retry
   * @return {FlowSubprocessResult} - Delivery candidate or the original flow failure
   * @spec SN Book: SB.2.5 steps 3.2, 3.2.1 (Start Sequencing Request Process) - flow Forward with Consider Children true exactly once.
   * @spec SN Book: SB.2.10 step 3 (Retry Sequencing Request Process) - enter the retried cluster and retain the Flow Subprocess result.
   * @spec SN Book: SB.2.1 (Flow Tree Traversal Subprocess) - child selection and randomization occur when traversal enters the cluster.
   */
  findFirstDeliverableActivityResult(cluster, boundary = null) {
    if (cluster.children.length === 0) {
      const deliverable = this.checkActivityProcess(cluster);
      return new FlowSubprocessResult(cluster, deliverable, deliverable ? null : "SB.2.2-2");
    }
    return this.continueFlowActivityTraversal(cluster, FlowSubprocessMode.FORWARD, false, boundary);
  }
  /**
   * Can activity be delivered (public wrapper)
   * @param {Activity} activity - The activity
   * @return {boolean} - True if can be delivered
   */
  canDeliver(activity) {
    return this.checkActivityProcess(activity);
  }
}

class FlowRequestHandler {
  constructor(activityTree, traversalService) {
    this.activityTree = activityTree;
    this.traversalService = traversalService;
  }
  activityTree;
  traversalService;
  /**
   * Start Sequencing Request Process (SB.2.5)
   * Initiates a new sequencing session from the root
   * @return {SequencingResult}
   * @spec SN Book: SB.2.5 steps 3.2, 3.2.1 (Start Sequencing Request Process) - apply Flow once and preserve its exception.
   */
  handleStart() {
    const result = new SequencingResult();
    if (!this.activityTree.root) {
      result.exception = "SB.2.5-1";
      return result;
    }
    if (this.activityTree.currentActivity) {
      result.exception = "SB.2.5-2";
      return result;
    }
    const flowResult = this.traversalService.findFirstDeliverableActivityResult(
      this.activityTree.root
    );
    if (!flowResult.deliverable || !flowResult.identifiedActivity) {
      result.exception = flowResult.exception || "SB.2.5-3";
      return result;
    }
    result.deliveryRequest = DeliveryRequestType.DELIVER;
    result.targetActivity = flowResult.identifiedActivity;
    return result;
  }
  /**
   * Resume All Sequencing Request Process (SB.2.6)
   * Resumes a suspended sequencing session
   * @return {SequencingResult}
   */
  handleResumeAll() {
    const result = new SequencingResult();
    if (!this.activityTree.suspendedActivity) {
      result.exception = "SB.2.6-1";
      return result;
    }
    if (this.activityTree.currentActivity) {
      result.exception = "SB.2.6-2";
      return result;
    }
    result.deliveryRequest = DeliveryRequestType.DELIVER;
    result.targetActivity = this.activityTree.suspendedActivity;
    return result;
  }
  /**
   * Continue Sequencing Request Process (SB.2.7)
   * Navigates to the next activity in forward flow
   * @param {Activity} currentActivity - The current activity
   * @return {SequencingResult}
   */
  handleContinue(currentActivity) {
    const result = new SequencingResult();
    if (currentActivity.isActive) {
      result.exception = "SB.2.7-1";
      return result;
    }
    if (currentActivity.parent && !currentActivity.parent.sequencingControls.flow) {
      result.exception = "SB.2.7-2";
      return result;
    }
    const flowResult = this.traversalService.flowSubprocess(
      currentActivity,
      FlowSubprocessMode.FORWARD
    );
    result.endSequencingSession = flowResult.endSequencingSession;
    if (!flowResult.deliverable || !flowResult.identifiedActivity) {
      result.exception = flowResult.exception || "SB.2.7-2";
      return result;
    }
    result.deliveryRequest = DeliveryRequestType.DELIVER;
    result.targetActivity = flowResult.identifiedActivity;
    return result;
  }
  /**
   * Previous Sequencing Request Process (SB.2.8)
   * Navigates to the previous activity in backward flow
   * @param {Activity} currentActivity - The current activity
   * @return {SequencingResult}
   */
  handlePrevious(currentActivity) {
    const result = new SequencingResult();
    if (currentActivity.isActive) {
      result.exception = "SB.2.8-1";
      return result;
    }
    if (currentActivity.parent && !currentActivity.parent.sequencingControls.flow) {
      result.exception = "SB.2.8-2";
      return result;
    }
    const forwardOnlyViolation = this.checkForwardOnlyViolation(currentActivity);
    if (forwardOnlyViolation) {
      result.exception = forwardOnlyViolation;
      return result;
    }
    const flowResult = this.traversalService.flowSubprocess(
      currentActivity,
      FlowSubprocessMode.BACKWARD
    );
    if (!flowResult.deliverable || !flowResult.identifiedActivity) {
      result.exception = flowResult.exception || "SB.2.8-3";
      return result;
    }
    result.deliveryRequest = DeliveryRequestType.DELIVER;
    result.targetActivity = flowResult.identifiedActivity;
    return result;
  }
  /**
   * Check forwardOnly violation at all ancestor levels
   * @param {Activity} activity - The activity to check
   * @return {string | null} - Exception code or null
   */
  checkForwardOnlyViolation(activity) {
    let current = activity.parent;
    while (current) {
      if (current.sequencingControls.forwardOnly) {
        return "SB.2.9-5";
      }
      current = current.parent;
    }
    return null;
  }
}

class ChoiceRequestHandler {
  constructor(activityTree, constraintValidator, traversalService, treeQueries, getNow, getElapsedSeconds) {
    this.activityTree = activityTree;
    this.constraintValidator = constraintValidator;
    this.traversalService = traversalService;
    this.treeQueries = treeQueries;
    this.getNow = getNow;
    this.getElapsedSeconds = getElapsedSeconds;
  }
  activityTree;
  constraintValidator;
  traversalService;
  treeQueries;
  getNow;
  getElapsedSeconds;
  /**
   * Choice Sequencing Request Process (SB.2.9)
   * Processes a choice navigation request to a specific activity
   * @param {string} targetActivityId - The target activity ID
   * @param {Activity | null} currentActivity - Current activity (may be null)
   * @return {SequencingResult}
   */
  handleChoice(targetActivityId, currentActivity, predictOnly = false) {
    const result = new SequencingResult();
    const targetActivity = this.activityTree.getActivity(targetActivityId);
    if (!targetActivity) {
      result.exception = "SB.2.9-1";
      return result;
    }
    if (currentActivity && currentActivity.isActive) {
      result.exception = "SB.2.9-6";
      return result;
    }
    const validation = this.constraintValidator.validateChoice(currentActivity, targetActivity, {
      checkAvailability: true
    });
    if (!validation.valid) {
      result.exception = validation.exception;
      return result;
    }
    for (const pathActivity of this.treeQueries.getPathToRoot(targetActivity)) {
      const evaluationActivity = this.traversalService.getActivityForEvaluation(
        pathActivity,
        targetActivity
      );
      const hiddenByRule = pathActivity.sequencingRules.preConditionRules.some(
        (rule) => rule.action === RuleActionType.HIDE_FROM_CHOICE && rule.evaluate(
          evaluationActivity,
          this.getNow?.() ?? (() => /* @__PURE__ */ new Date()),
          this.getElapsedSeconds?.() ?? null
        ) === true
      );
      if (hiddenByRule) {
        result.exception = "SB.2.9-4";
        return result;
      }
    }
    if (!this.traversalService.checkActivityProcess(
      targetActivity,
      targetActivity.children.length > 0
    )) {
      result.exception = "SB.2.9-5";
      return result;
    }
    let deliveryTarget = targetActivity;
    if (targetActivity.children.length > 0) {
      const flowResult = this.choiceFlowSubprocess(targetActivity, predictOnly);
      if (!flowResult) {
        result.exception = "SB.2.9-7";
        return result;
      }
      deliveryTarget = flowResult;
    }
    result.deliveryRequest = DeliveryRequestType.DELIVER;
    result.targetActivity = deliveryTarget;
    return result;
  }
  /**
   * Preview cluster choice using the same target checks and descent as execution.
   * @spec SN Book: SB.2.9 / SB.2.9.1 - ignore the chosen cluster's Skip set,
   * but require a deliverable descendant.
   */
  predictClusterChoice(targetActivity) {
    const skippedState = this.activityTree.getAllActivities().map((activity) => [activity, activity.wasSkipped]);
    try {
      return this.handleChoice(targetActivity.id, null, true);
    } finally {
      for (const [activity, wasSkipped] of skippedState) {
        activity.wasSkipped = wasSkipped;
      }
    }
  }
  /**
   * Jump Sequencing Request Process (SB.2.13)
   * Processes a jump navigation request (SCORM 2004 4th Edition)
   * Jump bypasses most sequencing rules
   * @param {string} targetActivityId - The target activity ID
   * @return {SequencingResult}
   */
  handleJump(targetActivityId) {
    const result = new SequencingResult();
    const targetActivity = this.activityTree.getActivity(targetActivityId);
    if (!targetActivity) {
      result.exception = "SB.2.13-1";
      return result;
    }
    if (!this.treeQueries.isInTree(targetActivity)) {
      result.exception = "SB.2.13-2";
      return result;
    }
    if (!targetActivity.isAvailable) {
      result.exception = "SB.2.13-3";
      return result;
    }
    result.deliveryRequest = DeliveryRequestType.DELIVER;
    result.targetActivity = targetActivity;
    return result;
  }
  /**
   * Get all activities available for choice navigation
   * @return {Activity[]} - Array of available activities
   */
  getAvailableChoices() {
    const allActivities = this.activityTree.getAllActivities();
    const currentActivity = this.activityTree.currentActivity;
    const availableActivities = [];
    for (const activity of allActivities) {
      if (activity.isHiddenFromChoice || !activity.isAvailable || !activity.isVisible) {
        continue;
      }
      if (activity.parent && !activity.parent.sequencingControls.choice) {
        continue;
      }
      const validation = this.constraintValidator.validateChoice(currentActivity, activity);
      if (validation.valid) {
        availableActivities.push(activity);
      }
    }
    return availableActivities;
  }
  /**
   * Choice Flow Subprocess (SB.2.9.1)
   * Handles the flow logic specific to choice navigation requests
   * @param {Activity} targetActivity - The target activity for the choice
   * @return {Activity | null} - The activity to deliver, or null if flow fails
   */
  choiceFlowSubprocess(targetActivity, predictOnly = false) {
    if (targetActivity.children.length === 0) {
      return targetActivity;
    }
    return this.choiceFlowTreeTraversal(targetActivity, predictOnly);
  }
  /**
   * Choice Flow Tree Traversal (SB.2.9.2)
   * Traverses into a cluster to find a deliverable leaf
   * @param {Activity} fromActivity - The cluster to traverse from
   * @return {Activity | null} - A leaf activity for delivery, or null
   */
  choiceFlowTreeTraversal(fromActivity, predictOnly = false) {
    if (!predictOnly) this.traversalService.ensureSelectionAndRandomization(fromActivity);
    const children = fromActivity.getAvailableChildren();
    const validChildren = this.constraintValidator.validateFlowConstraints(fromActivity, children);
    if (!validChildren.valid) {
      return null;
    }
    for (const child of validChildren.validChildren) {
      const traversalResult = this.enhancedChoiceTraversal(child, false, predictOnly);
      if (traversalResult.activity) {
        return traversalResult.activity;
      }
    }
    return null;
  }
  /**
   * Enhanced Choice Activity Traversal (SB.2.4)
   * Traverses with stopForwardTraversal and forwardOnly checks
   * @param {Activity} activity - The activity to traverse
   * @param {boolean} isBackwardTraversal - Whether this is backward traversal
   * @return {ChoiceTraversalResult} - Result with activity or exception
   */
  enhancedChoiceTraversal(activity, isBackwardTraversal = false, predictOnly = false) {
    if (isBackwardTraversal && activity === this.activityTree.root) {
      return new ChoiceTraversalResult(null, "SB.2.4-3");
    }
    if (!activity.isAvailable) {
      return new ChoiceTraversalResult(null, null);
    }
    if (activity.isHiddenFromChoice) {
      return new ChoiceTraversalResult(null, null);
    }
    if (activity.sequencingControls && activity.sequencingControls.stopForwardTraversal) {
      return new ChoiceTraversalResult(null, "SB.2.4-1");
    }
    const traversalValidation = this.constraintValidator.validateTraversalConstraints(activity);
    if (!traversalValidation.canTraverse) {
      return new ChoiceTraversalResult(null, null);
    }
    if (activity.children.length > 0 && (this.traversalService.checkSkippedRuleSet(activity) || !this.traversalService.checkActivityProcess(activity))) {
      return new ChoiceTraversalResult(null, null);
    }
    if (activity.children.length === 0) {
      if (this.traversalService.checkActivityProcess(activity)) {
        return new ChoiceTraversalResult(activity, null);
      }
      return new ChoiceTraversalResult(null, null);
    }
    if (activity.parent?.sequencingControls.constrainChoice && !traversalValidation.canTraverseInto) {
      return new ChoiceTraversalResult(null, "SB.2.4-2");
    }
    if (traversalValidation.canTraverseInto) {
      const flowResult = this.choiceFlowTreeTraversal(activity, predictOnly);
      return new ChoiceTraversalResult(flowResult, null);
    }
    return new ChoiceTraversalResult(null, null);
  }
}

class ExitRequestHandler {
  constructor(activityTree, ruleEngine) {
    this.activityTree = activityTree;
    this.ruleEngine = ruleEngine;
  }
  activityTree;
  ruleEngine;
  /**
   * Exit Sequencing Request Process (SB.2.11)
   * @param {Activity} currentActivity - The current activity
   * @return {SequencingResult}
   */
  handleExit(currentActivity) {
    const result = new SequencingResult();
    if (!currentActivity.parent) {
      result.exception = "SB.2.11-1";
      return result;
    }
    if (!currentActivity.parent.sequencingControls.choiceExit) {
      result.exception = "SB.2.11-2";
      return result;
    }
    this.terminateDescendentAttempts(currentActivity);
    return result;
  }
  /**
   * Exit All Sequencing Request Process
   * @return {SequencingResult}
   */
  handleExitAll() {
    const result = new SequencingResult();
    if (this.activityTree.root) {
      this.terminateDescendentAttempts(this.activityTree.root);
    }
    return result;
  }
  /**
   * Abandon Sequencing Request Process
   * @param {Activity} currentActivity - The current activity
   * @return {SequencingResult}
   */
  handleAbandon(currentActivity) {
    const result = new SequencingResult();
    currentActivity.isActive = false;
    this.activityTree.currentActivity = currentActivity.parent;
    return result;
  }
  /**
   * Abandon All Sequencing Request Process
   * @return {SequencingResult}
   */
  handleAbandonAll() {
    const result = new SequencingResult();
    this.activityTree.currentActivity = null;
    return result;
  }
  /**
   * Suspend All Sequencing Request Process (SB.2.15)
   * @param {Activity} currentActivity - The current activity
   * @return {SequencingResult}
   */
  handleSuspendAll(currentActivity) {
    const result = new SequencingResult();
    if (currentActivity === this.activityTree.root) {
      result.exception = "SB.2.15-1";
      return result;
    }
    currentActivity.isSuspended = true;
    this.activityTree.suspendedActivity = currentActivity;
    this.activityTree.currentActivity = null;
    return result;
  }
  /**
   * Terminate descendent attempts with exit rule evaluation
   * @param {Activity} activity - The activity
   * @param {boolean} skipExitRules - Whether to skip exit rules
   */
  terminateDescendentAttempts(activity, skipExitRules = false) {
    let exitAction = null;
    if (!skipExitRules) {
      exitAction = this.ruleEngine.evaluateExitRules(activity);
    }
    activity.isActive = false;
    for (const child of activity.children) {
      this.terminateDescendentAttempts(child, skipExitRules);
    }
    if (exitAction && !skipExitRules) {
      this.processDeferredExitAction(exitAction, activity);
    }
  }
  /**
   * Process deferred exit action
   * @param {RuleActionType} exitAction - The exit action
   * @param {Activity} activity - The activity
   */
  processDeferredExitAction(exitAction, activity) {
    switch (exitAction) {
      case RuleActionType.EXIT:
        break;
      case RuleActionType.EXIT_PARENT:
        if (activity.parent && activity.parent.isActive) {
          this.terminateDescendentAttempts(activity.parent, true);
        }
        break;
      case RuleActionType.EXIT_ALL:
        if (this.activityTree.root && this.activityTree.root !== activity) {
          const allActivities = this.activityTree.getAllActivities();
          const anyActive = allActivities.some((a) => a.isActive);
          if (anyActive) {
            this.terminateDescendentAttempts(this.activityTree.root, true);
          }
        }
        break;
    }
  }
}

class RetryRequestHandler {
  constructor(activityTree, traversalService) {
    this.activityTree = activityTree;
    this.traversalService = traversalService;
  }
  activityTree;
  traversalService;
  /**
   * Retry Sequencing Request Process (SB.2.10)
   * @param {Activity} currentActivity - The current activity
   * @return {SequencingResult}
   * @spec SN Book: SB.2.10 step 3 (Retry Sequencing Request Process) - apply Flow once to a cluster and preserve its failure.
   */
  handleRetry(currentActivity) {
    const result = new SequencingResult();
    if (currentActivity.isActive || currentActivity.isSuspended) {
      result.exception = "SB.2.10-2";
      return result;
    }
    if (currentActivity.children.length > 0) {
      const flowResult = this.traversalService.findFirstDeliverableActivityResult(
        currentActivity,
        currentActivity
      );
      if (!flowResult.deliverable || !flowResult.identifiedActivity) {
        result.exception = flowResult.exception || "SB.2.10-3";
        return result;
      }
      result.deliveryRequest = DeliveryRequestType.DELIVER;
      result.targetActivity = flowResult.identifiedActivity;
      return result;
    }
    this.terminateDescendentAttempts(currentActivity);
    result.deliveryRequest = DeliveryRequestType.DELIVER;
    result.targetActivity = currentActivity;
    return result;
  }
  /**
   * Retry All Sequencing Request Process
   * Clears current activity and restarts from the root
   * @return {SequencingResult}
   * @spec SN Book: SB.2.10; SB.2.5 steps 3.2, 3.2.1 - restart with one Forward Flow Subprocess and retain its exception.
   */
  handleRetryAll() {
    this.activityTree.currentActivity = null;
    if (!this.activityTree.root) {
      const result2 = new SequencingResult();
      result2.exception = "SB.2.10-1";
      return result2;
    }
    const flowResult = this.traversalService.findFirstDeliverableActivityResult(
      this.activityTree.root
    );
    const result = new SequencingResult();
    if (!flowResult.deliverable || !flowResult.identifiedActivity) {
      result.exception = flowResult.exception || "SB.2.10-3";
      return result;
    }
    result.deliveryRequest = DeliveryRequestType.DELIVER;
    result.targetActivity = flowResult.identifiedActivity;
    return result;
  }
  /**
   * Terminate descendent attempts (simplified)
   * @param {Activity} activity - The activity
   */
  terminateDescendentAttempts(activity) {
    activity.isActive = false;
    for (const child of activity.children) {
      this.terminateDescendentAttempts(child);
    }
  }
}

class SequencingProcess {
  activityTree;
  // Extracted services
  treeQueries;
  constraintValidator;
  ruleEngine;
  traversalService;
  activityEvaluationCallback = null;
  // Request handlers
  flowHandler;
  choiceHandler;
  exitHandler;
  retryHandler;
  // Time function (exposed for testing)
  _now;
  /**
   * Get/set the current time function (used for testing time-dependent logic)
   */
  get now() {
    return this._now;
  }
  set now(fn) {
    this._now = fn;
    RuleCondition.setNowProvider(fn);
    this.ruleEngine = new RuleEvaluationEngine({
      now: fn,
      getAttemptElapsedSecondsHook: this._getAttemptElapsedSecondsHook
    });
    this.traversalService = new FlowTraversalService(this.activityTree, this.ruleEngine);
    this.applyTraversalCallbacks();
    this.flowHandler = new FlowRequestHandler(this.activityTree, this.traversalService);
    this.choiceHandler = new ChoiceRequestHandler(
      this.activityTree,
      this.constraintValidator,
      this.traversalService,
      this.treeQueries,
      () => this.now,
      () => this.getAttemptElapsedSecondsHook
    );
    this.retryHandler = new RetryRequestHandler(this.activityTree, this.traversalService);
    this.exitHandler = new ExitRequestHandler(this.activityTree, this.ruleEngine);
  }
  _getAttemptElapsedSecondsHook;
  /**
   * Get/set the elapsed seconds hook (used for time-based rules)
   */
  // Null, not undefined, so RuleCondition.evaluate skips another process's static hook.
  get getAttemptElapsedSecondsHook() {
    return this._getAttemptElapsedSecondsHook ?? null;
  }
  set getAttemptElapsedSecondsHook(fn) {
    this._getAttemptElapsedSecondsHook = fn;
    RuleCondition.setElapsedSecondsHook(fn);
    this.ruleEngine = new RuleEvaluationEngine({
      now: this._now,
      getAttemptElapsedSecondsHook: fn
    });
    this.traversalService = new FlowTraversalService(this.activityTree, this.ruleEngine);
    this.applyTraversalCallbacks();
    this.flowHandler = new FlowRequestHandler(this.activityTree, this.traversalService);
    this.choiceHandler = new ChoiceRequestHandler(
      this.activityTree,
      this.constraintValidator,
      this.traversalService,
      this.treeQueries,
      () => this.now,
      () => this.getAttemptElapsedSecondsHook
    );
    this.retryHandler = new RetryRequestHandler(this.activityTree, this.traversalService);
    this.exitHandler = new ExitRequestHandler(this.activityTree, this.ruleEngine);
  }
  constructor(activityTree, _sequencingRules, _sequencingControls, _adlNav = null, options) {
    this.activityTree = activityTree;
    this._now = options?.now || (() => /* @__PURE__ */ new Date());
    this._getAttemptElapsedSecondsHook = options?.getAttemptElapsedSeconds;
    this.treeQueries = new ActivityTreeQueries(activityTree);
    this.ruleEngine = new RuleEvaluationEngine({
      now: this._now,
      getAttemptElapsedSecondsHook: this._getAttemptElapsedSecondsHook
    });
    this.constraintValidator = new ChoiceConstraintValidator(activityTree, this.treeQueries);
    this.traversalService = new FlowTraversalService(activityTree, this.ruleEngine);
    this.flowHandler = new FlowRequestHandler(activityTree, this.traversalService);
    this.choiceHandler = new ChoiceRequestHandler(
      activityTree,
      this.constraintValidator,
      this.traversalService,
      this.treeQueries,
      () => this.now,
      () => this.getAttemptElapsedSecondsHook
    );
    this.exitHandler = new ExitRequestHandler(activityTree, this.ruleEngine);
    this.retryHandler = new RetryRequestHandler(activityTree, this.traversalService);
  }
  /**
   * Main Sequencing Request Process (SB.2.12)
   * This is the main entry point for all navigation requests
   * @param {SequencingRequestType} request - The sequencing request
   * @param {string | null} targetActivityId - Target activity ID (for CHOICE and JUMP)
   * @return {SequencingResult}
   */
  sequencingRequestProcess(request, targetActivityId = null) {
    const currentActivity = this.activityTree.currentActivity;
    switch (request) {
      case SequencingRequestType.START:
        return this.flowHandler.handleStart();
      case SequencingRequestType.RESUME_ALL:
        return this.flowHandler.handleResumeAll();
      case SequencingRequestType.CONTINUE:
        if (!currentActivity) {
          return new SequencingResult(DeliveryRequestType.DO_NOT_DELIVER, null, "SB.2.12-1");
        }
        return this.flowHandler.handleContinue(currentActivity);
      case SequencingRequestType.PREVIOUS:
        if (!currentActivity) {
          return new SequencingResult(DeliveryRequestType.DO_NOT_DELIVER, null, "SB.2.12-1");
        }
        return this.flowHandler.handlePrevious(currentActivity);
      case SequencingRequestType.CHOICE:
        if (!targetActivityId) {
          return new SequencingResult(DeliveryRequestType.DO_NOT_DELIVER, null, "SB.2.12-5");
        }
        return this.choiceHandler.handleChoice(targetActivityId, currentActivity);
      case SequencingRequestType.JUMP:
        if (!targetActivityId) {
          return new SequencingResult(DeliveryRequestType.DO_NOT_DELIVER, null, "SB.2.12-5");
        }
        return this.choiceHandler.handleJump(targetActivityId);
      case SequencingRequestType.EXIT:
        if (!currentActivity) {
          return new SequencingResult(DeliveryRequestType.DO_NOT_DELIVER, null, "SB.2.12-1");
        }
        return this.exitHandler.handleExit(currentActivity);
      case SequencingRequestType.EXIT_ALL:
        if (!currentActivity) {
          return new SequencingResult(DeliveryRequestType.DO_NOT_DELIVER, null, "SB.2.12-1");
        }
        return this.exitHandler.handleExitAll();
      case SequencingRequestType.ABANDON:
        if (!currentActivity) {
          return new SequencingResult(DeliveryRequestType.DO_NOT_DELIVER, null, "SB.2.12-1");
        }
        return this.exitHandler.handleAbandon(currentActivity);
      case SequencingRequestType.ABANDON_ALL:
        if (!currentActivity) {
          return new SequencingResult(DeliveryRequestType.DO_NOT_DELIVER, null, "SB.2.12-1");
        }
        return this.exitHandler.handleAbandonAll();
      case SequencingRequestType.SUSPEND_ALL:
        if (!currentActivity) {
          return new SequencingResult(DeliveryRequestType.DO_NOT_DELIVER, null, "SB.2.12-1");
        }
        return this.exitHandler.handleSuspendAll(currentActivity);
      case SequencingRequestType.RETRY:
        if (!currentActivity) {
          return new SequencingResult(DeliveryRequestType.DO_NOT_DELIVER, null, "SB.2.12-1");
        }
        return this.retryHandler.handleRetry(currentActivity);
      case SequencingRequestType.RETRY_ALL:
        return this.retryHandler.handleRetryAll();
      default:
        return new SequencingResult(DeliveryRequestType.DO_NOT_DELIVER, null, "SB.2.12-6");
    }
  }
  /**
   * Evaluate post-condition rules for the current activity
   * @param {Activity} activity - The activity to evaluate
   * @return {PostConditionResult} - The post-condition result
   */
  evaluatePostConditionRules(activity) {
    return this.ruleEngine.evaluatePostConditions(activity);
  }
  /**
   * Check if an activity can be delivered
   * @param {Activity} activity - The activity to check
   * @return {boolean} - True if the activity can be delivered
   */
  canActivityBeDelivered(activity) {
    return this.traversalService.canDeliver(activity);
  }
  /**
   * Validate navigation request before expensive operations
   * @param {SequencingRequestType} request - The navigation request
   * @param {string | null} targetActivityId - Target activity ID
   * @param {Activity | null} currentActivity - Current activity
   * @return {{valid: boolean, exception: string | null}} - Validation result
   */
  validateNavigationRequest(request, targetActivityId = null, currentActivity = null) {
    const validRequestTypes = Object.values(SequencingRequestType);
    if (!validRequestTypes.includes(request)) {
      return { valid: false, exception: "SB.2.12-6" };
    }
    switch (request) {
      case SequencingRequestType.CONTINUE:
      case SequencingRequestType.PREVIOUS: {
        if (!currentActivity) {
          return { valid: false, exception: "SB.2.12-1" };
        }
        if (currentActivity.isActive) {
          return {
            valid: false,
            exception: request === SequencingRequestType.CONTINUE ? "SB.2.7-1" : "SB.2.8-1"
          };
        }
        if (currentActivity.parent && !currentActivity.parent.sequencingControls.flow) {
          return {
            valid: false,
            exception: request === SequencingRequestType.CONTINUE ? "SB.2.7-2" : "SB.2.8-2"
          };
        }
        if (request === SequencingRequestType.PREVIOUS) {
          const forwardOnlyViolation = this.constraintValidator.checkForwardOnlyViolation(currentActivity);
          if (!forwardOnlyViolation.valid) {
            return forwardOnlyViolation;
          }
        }
        break;
      }
      case SequencingRequestType.CHOICE: {
        if (!targetActivityId) {
          return { valid: false, exception: "SB.2.12-5" };
        }
        const targetActivity = this.activityTree.getActivity(targetActivityId);
        if (!targetActivity) {
          return { valid: false, exception: "SB.2.9-1" };
        }
        const choiceValidation = this.constraintValidator.validateChoice(
          currentActivity,
          targetActivity,
          { checkAvailability: true }
        );
        if (!choiceValidation.valid) {
          return choiceValidation;
        }
        if (targetActivity.children.length > 0) {
          const prediction = this.choiceHandler.predictClusterChoice(targetActivity);
          return {
            valid: prediction.deliveryRequest === DeliveryRequestType.DELIVER,
            exception: prediction.exception
          };
        }
        if (!this.traversalService.canDeliver(targetActivity)) {
          return { valid: false, exception: "SB.2.9-6" };
        }
        const preConditionResult = this.ruleEngine.checkSequencingRules(
          targetActivity,
          targetActivity.sequencingRules.preConditionRules
        );
        if (preConditionResult === RuleActionType.HIDE_FROM_CHOICE) {
          return { valid: false, exception: "SB.2.9-4" };
        }
        break;
      }
      case SequencingRequestType.JUMP: {
        if (!targetActivityId) {
          return { valid: false, exception: "SB.2.12-5" };
        }
        const jumpTarget = this.activityTree.getActivity(targetActivityId);
        if (!jumpTarget) {
          return { valid: false, exception: "SB.2.13-1" };
        }
        if (!this.treeQueries.isInTree(jumpTarget)) {
          return { valid: false, exception: "SB.2.13-2" };
        }
        if (!jumpTarget.isAvailable) {
          return { valid: false, exception: "SB.2.13-3" };
        }
        if (jumpTarget.children.length > 0) {
          return { valid: false, exception: "DB.1.1-1" };
        }
        const validator = new DeliveryValidator(
          this.activityTree,
          null,
          { now: () => this.now() },
          () => this.ruleEngine
        );
        for (let activity = jumpTarget; activity; activity = activity.parent) {
          const evaluationActivity = this.traversalService.getActivityForEvaluation(
            activity,
            jumpTarget
          );
          if (!validator.checkActivity(activity, evaluationActivity, false)) {
            return { valid: false, exception: "DB.1.1-3" };
          }
        }
        break;
      }
    }
    return { valid: true, exception: null };
  }
  /**
   * Get all available activities that can be selected via choice navigation
   * @return {Activity[]} - Array of activities available for choice
   */
  getAvailableChoices() {
    return this.choiceHandler.getAvailableChoices();
  }
  // Expose services for advanced use cases
  getTreeQueries() {
    return this.treeQueries;
  }
  getConstraintValidator() {
    return this.constraintValidator;
  }
  getRuleEngine() {
    return this.ruleEngine;
  }
  getTraversalService() {
    return this.traversalService;
  }
  /** @spec SCORM 2004 SN 4th Ed. SB.2.2 / SB.2.9 / SM.7 - candidate evaluation uses a disposable objective view. */
  setActivityEvaluationCallback(callback) {
    this.activityEvaluationCallback = callback;
    this.applyTraversalCallbacks();
  }
  applyTraversalCallbacks() {
    if (this.activityEvaluationCallback) {
      this.traversalService.setActivityEvaluationCallback(this.activityEvaluationCallback);
    }
  }
}

class ActivityDeliveryService {
  eventService;
  loggingService;
  callbacks;
  currentDeliveredActivity = null;
  currentDeliveredAttemptCount = null;
  currentDeliveredGeneration = null;
  pendingDelivery = null;
  constructor(eventService, loggingService, callbacks = {}) {
    this.eventService = eventService;
    this.loggingService = loggingService;
    this.callbacks = callbacks;
  }
  /**
   * Process a sequencing result and handle activity delivery
   * @param {SequencingResult} result - The sequencing result to process
   */
  processSequencingResult(result) {
    if (result.exception) {
      this.loggingService.error(`Sequencing error: ${result.exception}`);
      this.callbacks.onSequencingError?.(result.exception);
      return;
    }
    if (result.deliveryRequest === DeliveryRequestType.DELIVER && result.targetActivity) {
      this.deliverActivity(result.targetActivity);
    } else {
      this.loggingService.info("Sequencing completed with no delivery request");
    }
    this.callbacks.onSequencingComplete?.(result);
  }
  /**
   * Unload the previous content and notify the host once per DB.2 delivery,
   * including resumed deliveries of the same attempt. Duplicate processing is skipped.
   * @param {Activity} activity - The activity to deliver
   */
  deliverActivity(activity) {
    const generation = getDeliveryGeneration(activity);
    if (this.currentDeliveredActivity === activity && this.currentDeliveredAttemptCount === activity.attemptCount && this.currentDeliveredGeneration === generation) {
      this.loggingService.info(`Skipping delivery - activity already delivered: ${activity.id}`);
      return;
    }
    if (this.currentDeliveredActivity) {
      this.unloadActivity(this.currentDeliveredActivity);
    }
    this.pendingDelivery = activity;
    this.loggingService.info(`Delivering activity: ${activity.id} - ${activity.title}`);
    this.currentDeliveredActivity = activity;
    this.currentDeliveredAttemptCount = activity.attemptCount;
    this.currentDeliveredGeneration = generation;
    this.pendingDelivery = null;
    activity.isActive = true;
    this.callbacks.onDeliverActivity?.(activity);
    this.eventService.processListeners("ActivityDelivery", activity.id, activity);
  }
  /**
   * Unload an activity
   * @param {Activity} activity - The activity to unload
   */
  unloadActivity(activity) {
    this.loggingService.info(`Unloading activity: ${activity.id} - ${activity.title}`);
    this.eventService.processListeners("ActivityUnload", activity.id, activity);
    this.callbacks.onUnloadActivity?.(activity);
    activity.isActive = false;
  }
  /**
   * Get the currently delivered activity
   * @return {Activity | null}
   */
  getCurrentDeliveredActivity() {
    return this.currentDeliveredActivity;
  }
  /**
   * Get the pending delivery activity
   * @return {Activity | null}
   */
  getPendingDelivery() {
    return this.pendingDelivery;
  }
  /**
   * Update delivery callbacks
   * @param {ActivityDeliveryCallbacks} callbacks - The new callbacks
   */
  updateCallbacks(callbacks) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }
  /**
   * Reset the delivery service
   */
  reset() {
    if (this.currentDeliveredActivity) {
      this.unloadActivity(this.currentDeliveredActivity);
    }
    this.currentDeliveredActivity = null;
    this.currentDeliveredAttemptCount = null;
    this.currentDeliveredGeneration = null;
    this.pendingDelivery = null;
  }
}

class AsynchronousHttpService {
  reportsRequestCompletion = true;
  settings;
  error_codes;
  /**
   * Constructor for AsynchronousHttpService
   * @param {Settings} settings - The settings object
   * @param {ErrorCode} error_codes - The error codes object
   */
  constructor(settings, error_codes) {
    this.settings = settings;
    this.error_codes = error_codes;
  }
  /**
   * Sends HTTP requests asynchronously to the LMS
   * Returns immediate success - actual result handled via events
   *
   * WARNING: This is NOT SCORM-compliant. Always returns optimistic success immediately.
   * The actual HTTP request happens in the background, and success/failure is reported
   * via CommitSuccess/CommitError events, but NOT to the SCO's commit call.
   *
   * @param {string} url - The URL endpoint to send the request to
   * @param {CommitObject|StringKeyMap|Array} params - The data to send to the LMS
   * @param {boolean} immediate - Whether to send the request immediately without waiting
   * @param {Function} apiLog - Function to log API messages with appropriate levels
   * @param {Function} processListeners - Function to trigger event listeners for commit events
   * @param {CommitMetadata} metadata - Metadata describing the captured commit
   * @param {Function} onRequestComplete - Callback invoked after the background request settles
   * @return {ResultObject} - Immediate optimistic success result
   */
  processHttpRequest(url, params, immediate = false, apiLog, processListeners, metadata, onRequestComplete) {
    void this._performAsyncRequest(
      url,
      params,
      immediate,
      apiLog,
      processListeners,
      metadata,
      onRequestComplete
    );
    return {
      result: global_constants.SCORM_TRUE,
      errorCode: 0
    };
  }
  /**
   * Performs the async request in the background
   * @param {string} url - The URL to send the request to
   * @param {CommitObject|StringKeyMap|Array} params - The parameters to include in the request
   * @param {boolean} immediate - Whether this is an immediate request
   * @param apiLog - Function to log API messages
   * @param {Function} processListeners - Function to process event listeners
   * @param {CommitMetadata} metadata - Metadata describing the captured commit
   * @param {Function} onRequestComplete - Callback invoked after the request settles
   * @private
   */
  async _performAsyncRequest(url, params, immediate, apiLog, processListeners, metadata, onRequestComplete) {
    try {
      const handledParams = metadata === void 0 ? this.settings.requestHandler(params) : this.settings.requestHandler(params, metadata);
      const processedParams = handledParams;
      let response;
      if (immediate && this.settings.asyncModeBeaconBehavior !== "never") {
        response = await this.performBeacon(url, processedParams);
      } else {
        response = await this.performFetch(url, processedParams);
      }
      const result = await this.transformResponse(response, processListeners);
      if (this._isSuccessResponse(response, result)) {
        processListeners("CommitSuccess");
      } else {
        processListeners("CommitError", void 0, result.errorCode);
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      apiLog("processHttpRequest", `Async request failed: ${message}`, LogLevelEnum.ERROR);
      processListeners("CommitError", void 0, this.error_codes.GENERAL_COMMIT_FAILURE || 391);
    } finally {
      onRequestComplete?.();
    }
  }
  /**
   * Prepares the request body and content type based on params type
   * @param {CommitObject|StringKeyMap|Array} params - The parameters to include in the request
   * @return {Object} - Object containing body and contentType
   * @private
   */
  _prepareRequestBody(params) {
    const body = params instanceof Array ? params.join("&") : JSON.stringify(params);
    const contentType = params instanceof Array ? "application/x-www-form-urlencoded" : this.settings.commitRequestDataType;
    return { body, contentType };
  }
  /**
   * Perform the fetch request to the LMS
   * @param {string} url - The URL to send the request to
   * @param {StringKeyMap|Array} params - The parameters to include in the request
   * @return {Promise<Response>} - The response from the LMS
   * @private
   */
  async performFetch(url, params) {
    if (this.settings.asyncModeBeaconBehavior === "always") {
      return this.performBeacon(url, params);
    }
    return this._sendFetch(url, params);
  }
  /**
   * Send the request to the LMS with fetch
   * @param {string} url - The URL to send the request to
   * @param {StringKeyMap|Array} params - The parameters to include in the request
   * @return {Promise<Response>} - The response from the LMS
   * @private
   */
  _sendFetch(url, params) {
    const { body, contentType } = this._prepareRequestBody(params);
    const init = {
      method: "POST",
      mode: this.settings.fetchMode,
      body,
      headers: {
        ...this.settings.xhrHeaders,
        "Content-Type": contentType
      },
      keepalive: true
    };
    if (this.settings.xhrWithCredentials) {
      init.credentials = "include";
    }
    return fetch(url, init);
  }
  /**
   * Perform the beacon request to the LMS
   * @param {string} url - The URL to send the request to
   * @param {StringKeyMap|Array} params - The parameters to include in the request
   * @return {Promise<Response>} - A promise that resolves with a mock Response object
   * @private
   */
  async performBeacon(url, params) {
    if (typeof navigator === "undefined" || typeof navigator.sendBeacon !== "function") {
      return this._sendFetch(url, params);
    }
    const { body, contentType } = this._prepareRequestBody(params);
    const beaconContentType = Array.isArray(params) ? contentType : this.settings.terminationCommitContentType;
    this._warnIfBeaconContentTypeUnsafe(url, beaconContentType);
    const beaconSuccess = navigator.sendBeacon(url, new Blob([body], { type: beaconContentType }));
    return Promise.resolve({
      status: beaconSuccess ? 200 : 0,
      ok: beaconSuccess,
      json: async () => ({
        result: beaconSuccess ? "true" : "false",
        errorCode: beaconSuccess ? 0 : this.error_codes.GENERAL_COMMIT_FAILURE || 391
      }),
      text: async () => JSON.stringify({
        result: beaconSuccess ? "true" : "false",
        errorCode: beaconSuccess ? 0 : this.error_codes.GENERAL_COMMIT_FAILURE || 391
      })
    });
  }
  _warnIfBeaconContentTypeUnsafe(url, contentType) {
    if (isCrossOriginUrl(url) && !isCorsSafelistedContentType(contentType)) {
      this.settings.onLogMessage?.(
        LogLevelEnum.WARN,
        `sendBeacon to cross-origin URL with non-CORS-safelisted Content-Type "${contentType}" may be silently dropped by the browser (Beacon cannot preflight). Use fetch (useAsynchronousCommits + asyncModeBeaconBehavior:"never") for cross-origin JSON/auth on terminate.`
      );
    }
  }
  /**
   * Transforms the response from the LMS to a ResultObject
   * @param {Response} response - The response from the LMS
   * @param {Function} processListeners - Function to process event listeners
   * @return {Promise<ResultObject>} - The transformed response
   * @private
   */
  async transformResponse(response, processListeners) {
    let result;
    try {
      result = typeof this.settings.responseHandler === "function" ? await this.settings.responseHandler(response) : await response.json();
    } catch (parseError) {
      const responseText = await response.text().catch(() => "Unable to read response text");
      return {
        result: global_constants.SCORM_FALSE,
        errorCode: this.error_codes.GENERAL_COMMIT_FAILURE || 391,
        errorMessage: `Failed to parse LMS response: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
        errorDetails: JSON.stringify({
          status: response.status,
          statusText: response.statusText,
          url: response.url,
          responseText: responseText.substring(0, 500),
          // Limit response text to avoid huge logs
          parseError: parseError instanceof Error ? parseError.message : String(parseError)
        })
      };
    }
    if (!Object.hasOwnProperty.call(result, "errorCode")) {
      result.errorCode = this._isSuccessResponse(response, result) ? 0 : this.error_codes.GENERAL_COMMIT_FAILURE || 391;
    }
    if (!this._isSuccessResponse(response, result)) {
      result.errorDetails = {
        status: response.status,
        statusText: response.statusText,
        url: response.url,
        ...result.errorDetails
        // Preserve any existing error details
      };
    }
    return result;
  }
  /**
   * Determines if a response is successful based on status code and result
   * @param {Response} response - The HTTP response
   * @param {ResultObject} result - The parsed result object
   * @return {boolean} - Whether the response is successful
   * @private
   */
  _isSuccessResponse(response, result) {
    const value = result.result;
    return response.status >= 200 && response.status <= 299 && (value === true || value === "true" || value === global_constants.SCORM_TRUE);
  }
  /**
   * Updates the service settings
   * @param {Settings} settings - The new settings
   */
  updateSettings(settings) {
    this.settings = settings;
  }
}

const TARGET_ATTRIBUTE_PREFIX = "{target=";
function getErrorCode(errorCodes, key) {
  const code = errorCodes[key];
  if (code === void 0) {
    if (typeof console !== "undefined" && console.warn) {
      console.warn(`CMIValueAccessService: Unknown error code key: ${key}`);
    }
    return errorCodes["GENERAL"] ?? 0;
  }
  return code;
}
class CMIValueAccessService {
  context;
  constructor(context) {
    this.context = context;
  }
  /**
   * Gets the appropriate error code for undefined data model elements.
   * Both SCORM 2004 and SCORM 1.2 use UNDEFINED_DATA_MODEL (401): an
   * unrecognized element is "Not implemented", not a general exception. SCORM
   * 1.2 previously returned GENERAL (101) here, which is non-conformant — the
   * ADL 1.2 CTS and the SCORM 1.2 RTE spec expect 401 for an unknown element.
   */
  getUndefinedDataModelErrorCode() {
    return getErrorCode(this.context.errorCodes, "UNDEFINED_DATA_MODEL");
  }
  /**
   * Sets a value on a CMI element path
   *
   * @param {string} methodName - The API method name for logging
   * @param {boolean} scorm2004 - Whether this is SCORM 2004
   * @param {string} CMIElement - The CMI element path
   * @param {string} value - The value to set (all SCORM values are strings)
   * @return {string} "true" or "false"
   */
  setCMIValue(methodName, scorm2004, CMIElement, value) {
    if (!CMIElement || CMIElement === "") {
      if (scorm2004) {
        this.context.throwSCORMError(
          CMIElement,
          getErrorCode(this.context.errorCodes, "GENERAL_SET_FAILURE"),
          "The data model element was not specified"
        );
      }
      return global_constants.SCORM_FALSE;
    }
    this.context.setLastErrorCode("0");
    const structure = splitCMIElement(CMIElement);
    let refObject = this.context.getDataModel();
    let returnValue = global_constants.SCORM_FALSE;
    let foundFirstIndex = false;
    const invalidErrorMessage = `The data model element passed to ${methodName} (${CMIElement}) is not a valid SCORM data model element.`;
    const invalidErrorCode = this.getUndefinedDataModelErrorCode();
    const createdEntries = [];
    try {
      for (let idx = 0; idx < structure.length; idx++) {
        const attribute = structure[idx];
        if (idx === structure.length - 1) {
          returnValue = this.setFinalAttribute(
            refObject,
            attribute,
            value,
            CMIElement,
            scorm2004,
            invalidErrorCode,
            invalidErrorMessage
          );
          break;
        } else {
          const traverseResult = this.traverseToNextLevel(
            refObject,
            structure,
            idx,
            value,
            CMIElement,
            scorm2004,
            foundFirstIndex,
            invalidErrorCode,
            invalidErrorMessage,
            createdEntries
          );
          if (traverseResult.error) {
            break;
          }
          refObject = traverseResult.refObject;
          idx = traverseResult.idx;
          foundFirstIndex = traverseResult.foundFirstIndex;
        }
      }
    } finally {
      if (scorm2004 && returnValue !== global_constants.SCORM_TRUE) {
        for (const collection of createdEntries.reverse()) collection.childArray.pop();
      }
    }
    if (returnValue === global_constants.SCORM_FALSE) {
      this.context.apiLog(
        methodName,
        `There was an error setting the value for: ${CMIElement}, value of: ${value}`,
        LogLevelEnum.WARN
      );
    }
    return returnValue;
  }
  /**
   * Gets a value from a CMI element path
   *
   * @param {string} methodName - The API method name for logging
   * @param {boolean} scorm2004 - Whether this is SCORM 2004
   * @param {string} CMIElement - The CMI element path
   * @return The value at the element path, or empty string on error (per SCORM spec)
   */
  getCMIValue(methodName, scorm2004, CMIElement) {
    if (!CMIElement || CMIElement === "") {
      if (scorm2004) {
        this.context.throwSCORMError(
          CMIElement,
          getErrorCode(this.context.errorCodes, "GENERAL_GET_FAILURE"),
          "The data model element was not specified"
        );
      }
      return "";
    }
    if (scorm2004 && CMIElement.endsWith("._version") && CMIElement !== "cmi._version") {
      this.context.throwSCORMError(
        CMIElement,
        getErrorCode(this.context.errorCodes, "GENERAL_GET_FAILURE"),
        "The _version keyword was used incorrectly"
      );
      return "";
    }
    this.context.setLastErrorCode("0");
    const structure = splitCMIElement(CMIElement);
    let refObject = this.context.getDataModel();
    let attribute = null;
    let foundFirstIndex = false;
    const uninitializedErrorMessage = `The data model element passed to ${methodName} (${CMIElement}) has not been initialized.`;
    const invalidErrorMessage = `The data model element passed to ${methodName} (${CMIElement}) is not a valid SCORM data model element.`;
    const invalidErrorCode = this.getUndefinedDataModelErrorCode();
    for (let idx = 0; idx < structure.length; idx++) {
      attribute = structure[idx];
      const validationResult = this.validateGetAttribute(
        refObject,
        attribute,
        CMIElement,
        scorm2004,
        invalidErrorCode,
        invalidErrorMessage,
        idx === structure.length - 1
      );
      if (validationResult.returnValue !== void 0) {
        return validationResult.returnValue;
      }
      if (validationResult.error) {
        return "";
      }
      if (attribute !== void 0 && attribute !== null) {
        refObject = refObject[attribute];
        if (refObject === void 0) {
          this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
          break;
        }
      } else {
        this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
        break;
      }
      if (refObject instanceof CMIArray) {
        const arrayResult = this.handleGetArrayAccess(
          refObject,
          structure,
          idx,
          CMIElement,
          scorm2004,
          foundFirstIndex,
          uninitializedErrorMessage
        );
        if (arrayResult.error) {
          return "";
        }
        refObject = arrayResult.refObject;
        idx = arrayResult.idx;
        foundFirstIndex = arrayResult.foundFirstIndex;
      }
    }
    if (refObject === null || refObject === void 0) {
      if (!scorm2004) {
        if (attribute === "_children") {
          this.context.throwSCORMError(
            CMIElement,
            getErrorCode(this.context.errorCodes, "CHILDREN_ERROR"),
            void 0
          );
        } else if (attribute === "_count") {
          this.context.throwSCORMError(
            CMIElement,
            getErrorCode(this.context.errorCodes, "COUNT_ERROR"),
            void 0
          );
        }
      }
      return "";
    }
    return refObject;
  }
  /**
   * Sets the final attribute value in the CMI path
   */
  setFinalAttribute(refObject, attribute, value, CMIElement, scorm2004, invalidErrorCode, invalidErrorMessage) {
    if (scorm2004 && attribute?.startsWith(TARGET_ATTRIBUTE_PREFIX)) {
      if (this.context.isInitialized()) {
        this.context.throwSCORMError(
          CMIElement,
          getErrorCode(this.context.errorCodes, "READ_ONLY_ELEMENT")
        );
        return global_constants.SCORM_FALSE;
      }
      if ("setStaticValue" in refObject && typeof refObject.setStaticValue === "function") {
        refObject.setStaticValue(attribute, value);
      }
      return global_constants.SCORM_TRUE;
    }
    if (typeof attribute === "undefined" || !this.context.checkObjectHasProperty(refObject, attribute)) {
      this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
      return global_constants.SCORM_FALSE;
    }
    if (stringMatches(CMIElement, "\\.correct_responses\\.\\d+$") && this.context.isInitialized() && attribute !== "pattern") {
      this.context.validateCorrectResponse(CMIElement, value);
      if (this.context.getLastErrorCode() !== "0") {
        this.context.throwSCORMError(
          CMIElement,
          getErrorCode(this.context.errorCodes, "TYPE_MISMATCH")
        );
        return global_constants.SCORM_FALSE;
      }
    }
    if (!scorm2004 || this.context.getLastErrorCode() === "0") {
      if (typeof attribute === "undefined" || attribute === "__proto__" || attribute === "constructor") {
        this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
        return global_constants.SCORM_FALSE;
      }
      if (scorm2004 && attribute === "id" && this.context.isInitialized()) {
        const duplicateError = this.context.checkForDuplicateId(CMIElement, value);
        if (duplicateError) {
          this.context.throwSCORMError(
            CMIElement,
            getErrorCode(this.context.errorCodes, "GENERAL_SET_FAILURE")
          );
          return global_constants.SCORM_FALSE;
        }
      }
      refObject[attribute] = value;
      return global_constants.SCORM_TRUE;
    }
    return global_constants.SCORM_FALSE;
  }
  /**
   * Traverses to the next level in the CMI path
   */
  traverseToNextLevel(refObject, structure, idx, value, CMIElement, scorm2004, foundFirstIndex, invalidErrorCode, invalidErrorMessage, createdEntries) {
    const attribute = structure[idx];
    if (typeof attribute === "undefined" || !this.context.checkObjectHasProperty(refObject, attribute)) {
      this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
      return { refObject, idx, foundFirstIndex, error: true };
    }
    refObject = refObject[attribute];
    if (!refObject) {
      this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
      return { refObject, idx, foundFirstIndex, error: true };
    }
    if (refObject instanceof CMIArray) {
      const arrayResult = this.handleSetArrayAccess(
        refObject,
        structure,
        idx,
        value,
        CMIElement,
        scorm2004,
        foundFirstIndex,
        invalidErrorCode,
        invalidErrorMessage,
        createdEntries
      );
      if (arrayResult.error) {
        return { refObject, idx, foundFirstIndex, error: true };
      }
      return arrayResult;
    }
    return { refObject, idx, foundFirstIndex, error: false };
  }
  /**
   * Handles array access during set operations
   */
  handleSetArrayAccess(refObject, structure, idx, value, CMIElement, scorm2004, foundFirstIndex, invalidErrorCode, invalidErrorMessage, createdEntries) {
    const index = parseInt(structure[idx + 1] || "0", 10);
    const token = structure[idx + 1] ?? "";
    if (scorm2004 && /^-?\d/.test(token) && (!/^\d+$/.test(token) || index > refObject.childArray.length)) {
      this.context.throwSCORMError(
        CMIElement,
        getErrorCode(this.context.errorCodes, "GENERAL_SET_FAILURE")
      );
      return { refObject, idx, foundFirstIndex, error: true };
    }
    if (!isNaN(index)) {
      const item = refObject.childArray[index];
      if (item) {
        return {
          refObject: item,
          idx: idx + 1,
          foundFirstIndex: true,
          error: false
        };
      } else {
        if (index > refObject.childArray.length) {
          const errorCode = scorm2004 ? getErrorCode(this.context.errorCodes, "GENERAL_SET_FAILURE") : getErrorCode(this.context.errorCodes, "ARGUMENT_ERROR");
          this.context.throwSCORMError(
            CMIElement,
            errorCode,
            `Cannot set array element at index ${index}. Array indices must be sequential. Current array length is ${refObject.childArray.length}, expected index ${refObject.childArray.length}.`
          );
          return { refObject, idx, foundFirstIndex, error: true };
        }
        const newChild = this.context.getChildElement(CMIElement, value, foundFirstIndex);
        if (!newChild) {
          if (this.context.getLastErrorCode() === "0") {
            this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
          }
          return { refObject, idx, foundFirstIndex, error: true };
        } else {
          if (refObject.initialized) newChild.initialize();
          refObject.childArray[index] = newChild;
          createdEntries.push(refObject);
          return {
            refObject: newChild,
            idx: idx + 1,
            foundFirstIndex: true,
            error: false
          };
        }
      }
    }
    return { refObject, idx, foundFirstIndex, error: false };
  }
  /**
   * Validates an attribute during get operations
   */
  validateGetAttribute(refObject, attribute, CMIElement, scorm2004, invalidErrorCode, invalidErrorMessage, isFinalAttribute) {
    if (!scorm2004) {
      if (isFinalAttribute) {
        if (typeof attribute === "undefined" || !this.context.checkObjectHasProperty(refObject, attribute)) {
          if (attribute === "_children") {
            this.context.throwSCORMError(
              CMIElement,
              getErrorCode(this.context.errorCodes, "CHILDREN_ERROR")
            );
          } else if (attribute === "_count") {
            this.context.throwSCORMError(
              CMIElement,
              getErrorCode(this.context.errorCodes, "COUNT_ERROR")
            );
          } else {
            this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
          }
          return { error: true };
        }
      }
    } else {
      const attrStr = String(attribute);
      if (attrStr.startsWith(TARGET_ATTRIBUTE_PREFIX) && typeof refObject._isTargetValid == "function") {
        const target = attrStr.substring(TARGET_ATTRIBUTE_PREFIX.length, attrStr.length - 1);
        return { error: false, returnValue: refObject._isTargetValid(target) };
      } else if (typeof attribute === "undefined" || !this.context.checkObjectHasProperty(refObject, attribute)) {
        if (attribute === "_children") {
          this.context.throwSCORMError(
            CMIElement,
            getErrorCode(this.context.errorCodes, "GENERAL_GET_FAILURE"),
            "The data model element does not have children"
          );
          return { error: true };
        } else if (attribute === "_count") {
          this.context.throwSCORMError(
            CMIElement,
            getErrorCode(this.context.errorCodes, "GENERAL_GET_FAILURE"),
            "The data model element is not a collection and therefore does not have a count"
          );
          return { error: true };
        }
        this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
        return { error: true };
      }
    }
    return { error: false };
  }
  /**
   * Handles array access during get operations
   */
  handleGetArrayAccess(refObject, structure, idx, CMIElement, scorm2004, foundFirstIndex, uninitializedErrorMessage) {
    const index = parseInt(structure[idx + 1] || "", 10);
    if (!isNaN(index)) {
      const item = refObject.childArray[index];
      if (index < refObject.childArray.length && item) {
        return {
          refObject: item,
          idx: idx + 1,
          foundFirstIndex: true,
          error: false
        };
      } else if (scorm2004) {
        this.context.throwSCORMError(
          CMIElement,
          getErrorCode(this.context.errorCodes, "GENERAL_GET_FAILURE"),
          uninitializedErrorMessage
        );
        return {
          refObject,
          idx,
          foundFirstIndex,
          error: true
        };
      } else {
        const collectionPath = structure.slice(0, idx + 1).join(".");
        const interactionSubcollectionCount = collectionPath === "cmi.interactions" && index === refObject.childArray.length && /^cmi\.interactions\.\d+\.(objectives|correct_responses)\._count$/.test(CMIElement);
        if (interactionSubcollectionCount) {
          const child = this.context.getChildElement(CMIElement, "", foundFirstIndex);
          if (child) {
            if (refObject.initialized) child.initialize();
            return {
              refObject: child,
              idx: idx + 1,
              foundFirstIndex: true,
              error: false
            };
          }
        }
        const interactionCollection = collectionPath === "cmi.interactions" || /^cmi\.interactions\.\d+\.(objectives|correct_responses)$/.test(collectionPath);
        this.context.throwSCORMError(
          CMIElement,
          getErrorCode(
            this.context.errorCodes,
            interactionCollection ? "WRITE_ONLY_ELEMENT" : "ARGUMENT_ERROR"
          )
        );
        return {
          refObject,
          idx,
          foundFirstIndex,
          error: true
        };
      }
    }
    return {
      refObject,
      idx,
      foundFirstIndex,
      error: false
    };
  }
}
function splitCMIElement(element) {
  const targetPath = element.match(/^(.*)\.(\{target=[^{}]*\})$/);
  return targetPath ? [...targetPath[1].split("."), targetPath[2]] : element.split(".");
}

class LoggingService {
  static _instance;
  _logLevel = LogLevelEnum.ERROR;
  _logHandler;
  /**
   * Private constructor to prevent direct instantiation
   */
  constructor() {
    this._logHandler = defaultLogHandler;
  }
  /**
   * Get the singleton instance of LoggingService
   *
   * @returns {LoggingService} The singleton instance
   */
  static getInstance() {
    if (!LoggingService._instance) {
      LoggingService._instance = new LoggingService();
    }
    return LoggingService._instance;
  }
  /**
   * Set the log level
   *
   * @param {LogLevel} level - The log level to set
   */
  setLogLevel(level) {
    this._logLevel = level;
  }
  /**
   * Get the current log level
   *
   * @returns {LogLevel} The current log level
   */
  getLogLevel() {
    return this._logLevel;
  }
  /**
   * Set a custom log handler
   *
   * @param {Function} handler - The function to handle log messages
   */
  setLogHandler(handler) {
    this._logHandler = handler;
  }
  /**
   * Log a message if the message level is greater than or equal to the current log level
   *
   * @param {LogLevel} messageLevel - The level of the message
   * @param {string} logMessage - The message to log
   *
   * @security LOG-INJECTION
   * Be aware that logMessage is passed through to the log handler without sanitization.
   * When logging user-controlled data (e.g., SCORM CMI values from content, URL parameters,
   * postMessage payloads), consider the following risks:
   *
   * 1. Log injection: Malicious input containing newlines or ANSI codes could pollute logs
   *    or create fake log entries that mislead security monitoring.
   *
   * 2. Information disclosure: Sensitive data in logs may be exposed to unauthorized viewers
   *    with log access (developers, support staff, aggregation systems).
   *
   * 3. Log storage exhaustion: Extremely large or repeated values could fill disk space
   *    or cause performance degradation in log processing systems.
   *
   * Defensive patterns:
   * - Truncate long values before logging (e.g., logMessage.substring(0, 500))
   * - Strip or escape newlines and control characters
   * - Redact sensitive fields (PII, credentials, session tokens)
   * - Implement custom log handlers that sanitize before writing to external systems
   * - Use structured logging formats (JSON) that escape values properly
   *
   * Example of safe logging for user-controlled data:
   * ```typescript
   * const sanitized = userInput.replace(/[\r\n\x00-\x1F\x7F]/g, '').substring(0, 200);
   * loggingService.info(`User input: ${sanitized}`);
   * ```
   */
  log(messageLevel, logMessage) {
    if (this.shouldLog(messageLevel)) {
      this._logHandler(messageLevel, logMessage);
    }
  }
  /**
   * Log a message at ERROR level
   *
   * @param {string} logMessage - The message to log
   */
  error(logMessage) {
    this.log(LogLevelEnum.ERROR, logMessage);
  }
  /**
   * Log a message at WARN level
   *
   * @param {string} logMessage - The message to log
   */
  warn(logMessage) {
    this.log(LogLevelEnum.WARN, logMessage);
  }
  /**
   * Log a message at INFO level
   *
   * @param {string} logMessage - The message to log
   */
  info(logMessage) {
    this.log(LogLevelEnum.INFO, logMessage);
  }
  /**
   * Log a message at DEBUG level
   *
   * @param {string} logMessage - The message to log
   */
  debug(logMessage) {
    this.log(LogLevelEnum.DEBUG, logMessage);
  }
  /**
   * Determine if a message should be logged based on its level and the current log level
   *
   * @param {LogLevel} messageLevel - The level of the message
   * @returns {boolean} Whether the message should be logged
   */
  shouldLog(messageLevel) {
    const numericMessageLevel = this.getNumericLevel(messageLevel);
    const numericLogLevel = this.getNumericLevel(this._logLevel);
    return numericMessageLevel >= numericLogLevel;
  }
  /**
   * Convert a log level to its numeric value
   *
   * @param {LogLevel} level - The log level to convert
   * @returns {number} The numeric value of the log level
   */
  getNumericLevel(level) {
    if (level === void 0) return LogLevelEnum.NONE;
    if (typeof level === "number") return level;
    const normalized = typeof level === "string" ? level.toUpperCase() : level;
    switch (normalized) {
      case "1":
      case "DEBUG":
        return LogLevelEnum.DEBUG;
      case "2":
      case "INFO":
        return LogLevelEnum.INFO;
      case "3":
      case "WARN":
        return LogLevelEnum.WARN;
      case "4":
      case "ERROR":
        return LogLevelEnum.ERROR;
      case "5":
      case "NONE":
        return LogLevelEnum.NONE;
      default:
        return LogLevelEnum.ERROR;
    }
  }
}
function getLoggingService() {
  return LoggingService.getInstance();
}

class ErrorHandlingService {
  _lastErrorCode = "0";
  _lastDiagnostic = "";
  _errorCodes;
  _apiLog;
  _getLmsErrorMessageDetails;
  _loggingService;
  /**
   * Constructor for ErrorHandlingService
   *
   * @param {ErrorCode} errorCodes - The error codes object
   * @param {Function} apiLog - Function for logging API calls
   * @param {Function} getLmsErrorMessageDetails - Function for getting error message details
   * @param {ILoggingService} loggingService - Optional logging service instance
   */
  constructor(errorCodes, apiLog, getLmsErrorMessageDetails, loggingService) {
    this._errorCodes = errorCodes;
    this._apiLog = apiLog;
    this._getLmsErrorMessageDetails = getLmsErrorMessageDetails;
    this._loggingService = loggingService || getLoggingService();
  }
  /**
   * Get the last error code
   *
   * @return {string} - The last error code
   */
  get lastErrorCode() {
    return this._lastErrorCode;
  }
  /**
   * Set the last error code
   *
   * @param {string} errorCode - The error code to set
   */
  set lastErrorCode(errorCode) {
    this._lastErrorCode = errorCode;
  }
  /**
   * Get the last custom diagnostic message
   *
   * @return {string} - The last custom diagnostic message, or empty string if none
   */
  get lastDiagnostic() {
    return this._lastDiagnostic;
  }
  /**
   * Throws a SCORM error
   *
   * @param {string} CMIElement
   * @param {number} errorNumber - The error number
   * @param {string} message - The error message
   * @throws {ValidationError} - If throwException is true, throws a ValidationError
   */
  throwSCORMError(CMIElement, errorNumber, message, messageLevel = LogLevelEnum.ERROR) {
    this._lastDiagnostic = message || "";
    if (!message) {
      message = this._getLmsErrorMessageDetails(errorNumber, true);
    }
    const formattedMessage = `SCORM Error ${errorNumber}: ${message}${CMIElement ? ` [Element: ${CMIElement}]` : ""}`;
    this._apiLog("throwSCORMError", errorNumber + ": " + message, messageLevel, CMIElement);
    this._loggingService.log(messageLevel, formattedMessage);
    this._lastErrorCode = String(errorNumber);
  }
  /**
   * Clears the last SCORM error code on success.
   *
   * @param {string} success - Whether the operation was successful
   */
  clearSCORMError(success) {
    if (success !== void 0 && success !== global_constants.SCORM_FALSE) {
      this._lastErrorCode = "0";
    }
  }
  /**
   * Handles exceptions that occur when accessing or setting CMI values.
   *
   * This method provides centralized error handling for exceptions that occur during
   * CMI data operations. It differentiates between different types of errors and
   * handles them appropriately:
   *
   * 1. ValidationError: These are expected errors from the validation system that
   *    indicate a specific SCORM error condition (like invalid data format or range).
   *    For these errors, the method:
   *    - Sets the lastErrorCode to the error code from the ValidationError
   *    - Returns SCORM_FALSE to indicate failure to the caller
   *
   * 2. Standard JavaScript Error: For general JavaScript errors (like TypeError,
   *    ReferenceError, etc.), the method:
   *    - Logs the error message with stack trace to the logging service
   *    - Sets a general SCORM error
   *    - Returns SCORM_FALSE to indicate failure
   *
   * 3. Unknown exceptions: For any other type of exception that doesn't match the
   *    above categories, the method:
   *    - Logs the entire exception object to the logging service
   *    - Sets a general SCORM error
   *    - Returns SCORM_FALSE to indicate failure
   *
   * This method is critical for maintaining SCORM compliance by ensuring that
   * all errors are properly translated into the appropriate SCORM error codes.
   *
   * @param {string} CMIElement
   * @param {ValidationError|Error|unknown} e - The exception that was thrown
   * @param {string} returnValue - The default return value (typically an empty string)
   * @return {string} - Either the original returnValue or SCORM_FALSE if an error occurred
   *
   * @example
   * try {
   *   const value = getCMIValue("cmi.core.score.raw");
   *   return value;
   * } catch (e) {
   *   return handleValueAccessException(e, "");
   * }
   */
  handleValueAccessException(CMIElement, e, returnValue) {
    if (e instanceof ValidationError) {
      const validationError = e;
      this._lastErrorCode = String(validationError.errorCode);
      this._lastDiagnostic = "";
      const errorMessage = `Validation Error ${validationError.errorCode}: ${validationError.message} [Element: ${CMIElement}]`;
      this._loggingService.warn(errorMessage);
      returnValue = global_constants.SCORM_FALSE;
    } else if (e instanceof Error) {
      const errorType = e.constructor.name;
      const errorMessage = `${errorType}: ${e.message} [Element: ${CMIElement}]`;
      const stackTrace = e.stack || "";
      this._loggingService.error(`${errorMessage}
${stackTrace}`);
      this.throwSCORMError(
        CMIElement,
        this._errorCodes.GENERAL,
        `${errorType}: ${e.message}`
      );
      returnValue = global_constants.SCORM_FALSE;
    } else {
      const errorMessage = `Unknown error occurred while accessing [Element: ${CMIElement}]`;
      this._loggingService.error(errorMessage);
      try {
        const errorDetails = JSON.stringify(e);
        this._loggingService.error(`Error details: ${errorDetails}`);
      } catch (jsonError) {
        this._loggingService.error("Could not stringify error object for details");
      }
      this.throwSCORMError(CMIElement, this._errorCodes.GENERAL, "Unknown error");
      returnValue = global_constants.SCORM_FALSE;
    }
    return returnValue;
  }
  /**
   * Get the error codes object
   *
   * @return {ErrorCode} - The error codes object
   */
  get errorCodes() {
    return this._errorCodes;
  }
}
function createErrorHandlingService(errorCodes, apiLog, getLmsErrorMessageDetails, loggingService) {
  return new ErrorHandlingService(errorCodes, apiLog, getLmsErrorMessageDetails, loggingService);
}

class EventService {
  // Map of function names to listeners for faster lookups
  listenerMap = /* @__PURE__ */ new Map();
  // Total count of listeners for logging
  listenerCount = 0;
  // Function to log API messages
  apiLog;
  /**
   * Constructor for EventService
   * @param {Function} apiLog - Function to log API messages
   */
  constructor(apiLog) {
    this.apiLog = apiLog;
  }
  /**
   * Parses a listener name into its components
   *
   * @param {string} listenerName - The name of the listener
   * @returns {ParsedListener|null} - The parsed listener information or null if invalid
   */
  parseListenerName(listenerName) {
    if (!listenerName) return null;
    const listenerSplit = listenerName.split(".");
    const functionName = listenerSplit[0];
    let CMIElement = null;
    if (listenerSplit.length > 1) {
      CMIElement = listenerName.replace(`${functionName}.`, "");
    }
    return { functionName: functionName ?? listenerName, CMIElement };
  }
  /**
   * Provides a mechanism for attaching to a specific SCORM event
   *
   * @param {string} listenerName - The name of the listener
   * @param {Function} callback - The callback function to execute when the event occurs
   */
  on(listenerName, callback) {
    if (!callback) return;
    const listenerFunctions = listenerName.split(" ");
    for (const listenerFunction of listenerFunctions) {
      const parsedListener = this.parseListenerName(listenerFunction);
      if (!parsedListener) continue;
      const { functionName, CMIElement } = parsedListener;
      const listeners = this.listenerMap.get(functionName) ?? [];
      listeners.push({
        functionName,
        CMIElement,
        callback
      });
      this.listenerMap.set(functionName, listeners);
      this.listenerCount++;
      this.apiLog(
        "on",
        `Added event listener: ${this.listenerCount}`,
        LogLevelEnum.INFO,
        functionName
      );
    }
  }
  /**
   * Provides a mechanism for detaching a specific SCORM event listener
   *
   * @param {string} listenerName - The name of the listener to remove
   * @param {Function} callback - The callback function to remove
   */
  off(listenerName, callback) {
    if (!callback) return;
    const listenerFunctions = listenerName.split(" ");
    for (const listenerFunction of listenerFunctions) {
      const parsedListener = this.parseListenerName(listenerFunction);
      if (!parsedListener) continue;
      const { functionName, CMIElement } = parsedListener;
      const listeners = this.listenerMap.get(functionName);
      if (!listeners) continue;
      const removeIndex = listeners.findIndex(
        (obj) => obj.CMIElement === CMIElement && obj.callback === callback
      );
      if (removeIndex !== -1) {
        listeners.splice(removeIndex, 1);
        this.listenerCount--;
        if (listeners.length === 0) {
          this.listenerMap.delete(functionName);
        }
        this.apiLog(
          "off",
          `Removed event listener: ${this.listenerCount}`,
          LogLevelEnum.INFO,
          functionName
        );
      }
    }
  }
  /**
   * Provides a mechanism for clearing all listeners from a specific SCORM event
   *
   * Note: clear() differs from off() in CMIElement matching behavior:
   * - clear() with CMIElement=null removes ALL listeners for the function
   * - off() requires exact CMIElement match AND callback match
   * This allows clear() to remove all listeners at once, while off() is surgical.
   *
   * @param {string} listenerName - The name of the listener to clear
   */
  clear(listenerName) {
    const listenerFunctions = listenerName.split(" ");
    for (const listenerFunction of listenerFunctions) {
      const parsedListener = this.parseListenerName(listenerFunction);
      if (!parsedListener) continue;
      const { functionName, CMIElement } = parsedListener;
      if (this.listenerMap.has(functionName)) {
        const listeners = this.listenerMap.get(functionName);
        const newListeners = CMIElement === null ? [] : listeners.filter((obj) => obj.CMIElement !== CMIElement);
        this.listenerCount -= listeners.length - newListeners.length;
        if (newListeners.length === 0) {
          this.listenerMap.delete(functionName);
        } else {
          this.listenerMap.set(functionName, newListeners);
        }
      }
    }
  }
  /**
   * Processes any 'on' listeners that have been created
   *
   * @param {string} functionName - The name of the function that triggered the event
   * @param {string} CMIElement - The CMI element that was affected
   * @param {any} value - The value that was set
   * @param {CommitEventContext} context - Optional context for commit lifecycle events
   */
  processListeners(functionName, CMIElement, value, context) {
    this.apiLog(functionName, value, LogLevelEnum.INFO, CMIElement);
    const listeners = this.listenerMap.get(functionName);
    if (!listeners) return;
    for (const listener of listeners) {
      const listenerHasCMIElement = !!listener.CMIElement;
      let CMIElementsMatch = false;
      if (CMIElement && listener.CMIElement) {
        if (listener.CMIElement.endsWith("*")) {
          const prefix = listener.CMIElement.slice(0, -1);
          CMIElementsMatch = CMIElement.startsWith(prefix);
        } else {
          CMIElementsMatch = listener.CMIElement === CMIElement;
        }
      }
      if (!listenerHasCMIElement || CMIElementsMatch) {
        this.apiLog(
          "processListeners",
          `Processing listener: ${listener.functionName}`,
          LogLevelEnum.DEBUG,
          CMIElement
        );
        if (functionName.startsWith("Sequence")) {
          listener.callback(value);
        } else if (functionName === "CommitError") {
          if (context !== void 0) {
            listener.callback(value, context);
          } else {
            listener.callback(value);
          }
        } else if (functionName === "CommitSuccess") {
          if (context !== void 0) {
            listener.callback(context);
          } else {
            listener.callback();
          }
        } else {
          listener.callback(CMIElement, value);
        }
      }
    }
  }
  /**
   * Resets the event service by clearing all listeners
   */
  reset() {
    this.listenerMap.clear();
    this.listenerCount = 0;
  }
}

class SynchronousHttpService {
  settings;
  error_codes;
  /**
   * Constructor for SynchronousHttpService
   * @param {InternalSettings} settings - The settings object
   * @param {ErrorCode} error_codes - The error codes object
   */
  constructor(settings, error_codes) {
    this.settings = settings;
    this.error_codes = error_codes;
  }
  /**
   * Sends synchronous HTTP requests to the LMS
   * @param {string} url - The URL endpoint to send the request to
   * @param {CommitObject|StringKeyMap|Array} params - The data to send to the LMS
   * @param {boolean} immediate - Whether this is a termination commit (use sendBeacon)
   * @param {Function} _apiLog - Function to log API messages (unused in synchronous mode - errors returned directly)
   * @param {Function} _processListeners - Function to trigger event listeners (unused in synchronous mode - no async events)
   * @param {CommitMetadata} metadata - Metadata describing the captured commit
   * @param {Function} _onRequestComplete - Completion callback (unused because requests settle before return)
   * @return {ResultObject} - The result of the request (synchronous)
   *
   * @remarks
   * The apiLog and processListeners parameters are part of the IHttpService interface contract
   * but are not used by SynchronousHttpService because:
   * - Synchronous XHR blocks until complete, so errors are returned directly to the caller
   * - No async events need to be triggered (CommitSuccess/CommitError) since results are synchronous
   * - AsynchronousHttpService uses these parameters to handle background request results
   */
  processHttpRequest(url, params, immediate = false, _apiLog, _processListeners, metadata, _onRequestComplete) {
    if (immediate) {
      return this._handleImmediateRequest(url, params, metadata);
    }
    return this._performSyncXHR(url, params, metadata);
  }
  /**
   * Handles an immediate request using sendBeacon, or a synchronous XHR when sendBeacon is missing
   * @param {string} url - The URL to send the request to
   * @param {CommitObject|StringKeyMap|Array} params - The parameters to include in the request
   * @param {CommitMetadata} metadata - Metadata describing the captured commit
   * @return {ResultObject} - The result based on beacon success
   * @private
   */
  _handleImmediateRequest(url, params, metadata) {
    if (typeof navigator === "undefined" || typeof navigator.sendBeacon !== "function") {
      return this._performSyncXHR(url, params, metadata);
    }
    const handledPayload = metadata === void 0 ? this.settings.requestHandler(params) : this.settings.requestHandler(params, metadata);
    const requestPayload = handledPayload ?? params;
    const { body } = this._prepareRequestBody(requestPayload);
    const beaconContentType = this.settings.terminationCommitContentType;
    this._warnIfBeaconContentTypeUnsafe(url, beaconContentType);
    const beaconSuccess = navigator.sendBeacon(url, new Blob([body], { type: beaconContentType }));
    return {
      result: beaconSuccess ? "true" : "false",
      errorCode: beaconSuccess ? 0 : this.error_codes.GENERAL_COMMIT_FAILURE || 391
    };
  }
  _warnIfBeaconContentTypeUnsafe(url, contentType) {
    if (isCrossOriginUrl(url) && !isCorsSafelistedContentType(contentType)) {
      this.settings.onLogMessage?.(
        LogLevelEnum.WARN,
        `sendBeacon to cross-origin URL with non-CORS-safelisted Content-Type "${contentType}" may be silently dropped by the browser (Beacon cannot preflight). Use fetch (useAsynchronousCommits + asyncModeBeaconBehavior:"never") for cross-origin JSON/auth on terminate.`
      );
    }
  }
  /**
   * Performs a synchronous XMLHttpRequest
   * @param {string} url - The URL to send the request to
   * @param {CommitObject|StringKeyMap|Array} params - The parameters to include in the request
   * @param {CommitMetadata} metadata - Metadata describing the captured commit
   * @return {ResultObject} - The result of the request
   * @private
   */
  _performSyncXHR(url, params, metadata) {
    const handledPayload = metadata === void 0 ? this.settings.requestHandler(params) : this.settings.requestHandler(params, metadata);
    const requestPayload = handledPayload ?? params;
    const { body, contentType } = this._prepareRequestBody(requestPayload);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, false);
    xhr.setRequestHeader("Content-Type", contentType);
    Object.entries(this.settings.xhrHeaders).forEach(([key, value]) => {
      xhr.setRequestHeader(key, String(value));
    });
    if (this.settings.xhrWithCredentials) {
      xhr.withCredentials = true;
    }
    try {
      xhr.send(body);
      return this.settings.xhrResponseHandler(xhr);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      return {
        result: global_constants.SCORM_FALSE,
        errorCode: this.error_codes.GENERAL_COMMIT_FAILURE || 391,
        errorMessage: message
      };
    }
  }
  performAsyncRequest(url, params, metadata) {
    return new Promise((resolve) => {
      const failure = (error) => resolve({
        result: global_constants.SCORM_FALSE,
        errorCode: this.error_codes.GENERAL_COMMIT_FAILURE || 391,
        ...error instanceof Error ? { errorMessage: error.message } : {}
      });
      try {
        const handledPayload = metadata === void 0 ? this.settings.requestHandler(params) : this.settings.requestHandler(params, metadata);
        const requestPayload = handledPayload ?? params;
        const { body, contentType } = this._prepareRequestBody(requestPayload);
        const xhr = new XMLHttpRequest();
        xhr.open("POST", url, true);
        xhr.setRequestHeader("Content-Type", contentType);
        Object.entries(this.settings.xhrHeaders).forEach(([key, value]) => {
          xhr.setRequestHeader(key, String(value));
        });
        if (this.settings.xhrWithCredentials) {
          xhr.withCredentials = true;
        }
        xhr.onload = () => {
          try {
            resolve(this.settings.xhrResponseHandler(xhr));
          } catch (error) {
            failure(error);
          }
        };
        xhr.onerror = () => failure();
        xhr.ontimeout = () => failure();
        xhr.send(body);
      } catch (error) {
        failure(error);
      }
    });
  }
  /**
   * Prepares the request body and content type based on params type
   * @param {CommitObject|StringKeyMap|Array} params - The parameters to include in the request
   * @return {Object} - Object containing body and contentType
   * @private
   */
  _prepareRequestBody(params) {
    const body = params instanceof Array ? params.join("&") : JSON.stringify(params);
    const contentType = params instanceof Array ? "application/x-www-form-urlencoded" : this.settings.commitRequestDataType;
    return { body, contentType };
  }
  /**
   * Updates the service settings
   * @param {InternalSettings} settings - The new settings
   */
  updateSettings(settings) {
    this.settings = settings;
  }
}

class OfflineStorageService {
  /**
   * Constructor for OfflineStorageService
   * @param {Settings} settings - The settings object
   * @param {ErrorCode} error_codes - The error codes object
   * @param {Function} apiLog - The logging function
   */
  constructor(settings, error_codes, apiLog, httpService, getLearnerId = () => "", processListeners = () => {
  }) {
    this.apiLog = apiLog;
    this.httpService = httpService;
    this.getLearnerId = getLearnerId;
    this.processListeners = processListeners;
    this.settings = settings;
    this.error_codes = error_codes;
    this.boundOnlineStatusChangeHandler = this.handleOnlineStatusChange.bind(this);
    this.boundCustomNetworkStatusHandler = this.handleCustomNetworkStatus.bind(this);
    window.addEventListener("online", this.boundOnlineStatusChangeHandler);
    window.addEventListener("offline", this.boundOnlineStatusChangeHandler);
    window.addEventListener("scorm-again:network-status", this.boundCustomNetworkStatusHandler);
  }
  apiLog;
  httpService;
  getLearnerId;
  processListeners;
  settings;
  error_codes;
  storeName = "scorm_again_offline_data";
  syncQueue = "scorm_again_sync_queue";
  isOnline = navigator.onLine;
  syncInProgress = false;
  boundOnlineStatusChangeHandler;
  boundCustomNetworkStatusHandler;
  /**
   * Handle changes in online status
   */
  handleOnlineStatusChange() {
    const wasOnline = this.isOnline;
    this.isOnline = navigator.onLine;
    if (!wasOnline && this.isOnline) {
      this.syncAfterReconnect();
    } else if (wasOnline && !this.isOnline) {
      this.apiLog(
        "OfflineStorageService",
        "Device is offline, data will be stored locally",
        LogLevelEnum.INFO
      );
    }
  }
  /**
   * Handle custom network status events from external code
   * This allows mobile apps or other external code to programmatically update network status
   * @param {Event} event - The custom event containing network status
   */
  handleCustomNetworkStatus(event) {
    if (!(event instanceof CustomEvent)) {
      this.apiLog(
        "OfflineStorageService",
        "Invalid network status event received",
        LogLevelEnum.WARN
      );
      return;
    }
    const { online } = event.detail;
    if (typeof online !== "boolean") {
      this.apiLog(
        "OfflineStorageService",
        "Invalid online status value in custom event",
        LogLevelEnum.WARN
      );
      return;
    }
    const wasOnline = this.isOnline;
    this.isOnline = online;
    this.apiLog(
      "OfflineStorageService",
      `Network status updated via custom event: ${online ? "online" : "offline"}`,
      LogLevelEnum.INFO
    );
    if (!wasOnline && this.isOnline) {
      this.syncAfterReconnect();
    } else if (wasOnline && !this.isOnline) {
      this.apiLog(
        "OfflineStorageService",
        "Device is offline, data will be stored locally",
        LogLevelEnum.INFO
      );
    }
  }
  /**
   * Sync queued data when the device comes back online.
   */
  syncAfterReconnect() {
    if (!this.hasQueuedData(this.settings.courseId)) {
      this.apiLog(
        "OfflineStorageService",
        "Device is back online, nothing to sync",
        LogLevelEnum.INFO
      );
      return;
    }
    this.apiLog(
      "OfflineStorageService",
      "Device is back online, attempting to sync...",
      LogLevelEnum.INFO
    );
    this.syncOfflineData().then(
      (success) => {
        if (success) {
          this.apiLog("OfflineStorageService", "Sync completed successfully", LogLevelEnum.INFO);
        } else {
          this.apiLog("OfflineStorageService", "Sync failed", LogLevelEnum.ERROR);
        }
      },
      (error) => {
        this.apiLog("OfflineStorageService", `Error during sync: ${error}`, LogLevelEnum.ERROR);
      }
    );
  }
  /**
   * Store commit data offline
   * @param {string} courseId - Identifier for the course
   * @param {CommitObject} commitData - The data to store offline
   * @param {OfflineCommitMetadata} metadata - Metadata captured with the original commit
   * @returns {ResultObject} - Result of the storage operation
   */
  storeOffline(courseId, commitData, metadata) {
    try {
      const queueItem = {
        id: `${courseId}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        courseId,
        learnerId: metadata?.learnerId ?? this.getLearnerId(),
        timestamp: Date.now(),
        data: commitData,
        syncAttempts: 0,
        ...metadata?.isTerminateCommit !== void 0 ? { isTerminateCommit: metadata.isTerminateCommit } : {},
        ...metadata?.sequence !== void 0 ? { sequence: metadata.sequence } : {}
      };
      const currentQueue = this.getFromStorage(this.syncQueue) || [];
      currentQueue.push(queueItem);
      this.saveToStorage(this.syncQueue, currentQueue);
      this.saveToStorage(`${this.storeName}_${courseId}`, commitData);
      this.apiLog(
        "OfflineStorageService",
        `Stored data offline for course ${courseId}`,
        LogLevelEnum.INFO
      );
      return {
        result: global_constants.SCORM_TRUE,
        errorCode: 0
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const isQuotaError = errorMessage.includes("storage quota");
      this.apiLog(
        "OfflineStorageService",
        isQuotaError ? `storage quota exceeded - cannot store offline data for course ${courseId}` : `Error storing offline data: ${error}`,
        LogLevelEnum.ERROR
      );
      return {
        result: global_constants.SCORM_FALSE,
        errorCode: this.error_codes.GENERAL ?? 0
      };
    }
  }
  /**
   * Get the stored offline data for a course
   * @param {string} courseId - Identifier for the course
   * @returns {Promise<CommitObject|null>} - The stored data or null if not found
   */
  async getOfflineData(courseId) {
    try {
      const data = this.getFromStorage(`${this.storeName}_${courseId}`);
      return data || null;
    } catch (error) {
      this.apiLog(
        "OfflineStorageService",
        `Error retrieving offline data: ${error}`,
        LogLevelEnum.ERROR
      );
      return null;
    }
  }
  getPendingOfflineData(courseId, learnerId) {
    const queue = this.getFromStorage(this.syncQueue) || [];
    return queue.filter((item) => item.courseId === courseId && item.learnerId === learnerId).map((item) => item.data);
  }
  /**
   * Synchronize offline data with the LMS when connection is available
   * @returns {Promise<boolean>} - Success status of synchronization
   */
  async syncOfflineData() {
    if (this.syncInProgress || !this.isOnline) {
      return false;
    }
    this.syncInProgress = true;
    let started = false;
    let success = false;
    try {
      const syncQueue = this.getFromStorage(this.syncQueue) || [];
      const learnerId = this.getLearnerId();
      const matches = (item) => item.courseId === this.settings.courseId && (item.learnerId === void 0 || item.learnerId === learnerId);
      const matchingCount = syncQueue.filter(matches).length;
      if (matchingCount === 0) {
        return false;
      }
      started = true;
      this.processListeners("OfflineDataSyncing");
      let allAccepted = true;
      this.apiLog(
        "OfflineStorageService",
        `Found ${matchingCount} items to sync`,
        LogLevelEnum.INFO
      );
      const remainingQueue = [];
      for (const item of syncQueue) {
        if (!matches(item)) {
          remainingQueue.push(item);
          continue;
        }
        const maxAttempts = this.settings.maxSyncAttempts ?? 5;
        if (item.syncAttempts >= maxAttempts) {
          this.apiLog(
            "OfflineStorageService",
            `Removing abandoned item ${item.id} after ${maxAttempts} failed sync attempts`,
            LogLevelEnum.WARN
          );
          allAccepted = false;
          continue;
        }
        try {
          const syncResult = await this.sendDataToLMS(item.data, {
            ...item.isTerminateCommit !== void 0 ? { isTerminateCommit: item.isTerminateCommit } : {},
            ...item.sequence !== void 0 ? { sequence: item.sequence } : {}
          });
          if (syncResult.result === true || syncResult.result === global_constants.SCORM_TRUE) {
            this.apiLog(
              "OfflineStorageService",
              `Successfully synced item ${item.id}`,
              LogLevelEnum.INFO
            );
          } else {
            allAccepted = false;
            item.syncAttempts++;
            remainingQueue.push(item);
            this.apiLog(
              "OfflineStorageService",
              `Failed to sync item ${item.id}, attempt #${item.syncAttempts}`,
              LogLevelEnum.WARN
            );
          }
        } catch (error) {
          allAccepted = false;
          item.syncAttempts++;
          remainingQueue.push(item);
          this.apiLog(
            "OfflineStorageService",
            `Error syncing item ${item.id}: ${error}`,
            LogLevelEnum.ERROR
          );
        }
      }
      this.saveToStorage(this.syncQueue, remainingQueue);
      for (const courseId of new Set(syncQueue.filter(matches).map((item) => item.courseId))) {
        if (!remainingQueue.some((item) => item.courseId === courseId)) {
          this.removeFromStorage(`${this.storeName}_${courseId}`);
        }
      }
      this.apiLog(
        "OfflineStorageService",
        `Sync completed. ${syncQueue.length - remainingQueue.length} items synced, ${remainingQueue.length} items remaining`,
        LogLevelEnum.INFO
      );
      success = allAccepted;
      return success;
    } catch (error) {
      if (!started) {
        started = true;
        this.processListeners("OfflineDataSyncing");
      }
      this.apiLog(
        "OfflineStorageService",
        `Error during sync process: ${error}`,
        LogLevelEnum.ERROR
      );
      return false;
    } finally {
      this.syncInProgress = false;
      if (started) {
        this.processListeners(success ? "OfflineDataSynced" : "OfflineDataSyncFailed");
      }
    }
  }
  /**
   * Send data to the LMS when online
   * @param {CommitObject} data - The data to send to the LMS
   * @param {OfflineCommitMetadata} metadata - Metadata captured with the original commit
   * @returns {Promise<ResultObject>} - Result of the sync operation
   */
  async sendDataToLMS(data, metadata) {
    const configuredCommitUrl = this.settings.lmsCommitUrl;
    if (!configuredCommitUrl) {
      return {
        result: global_constants.SCORM_FALSE,
        errorCode: this.error_codes.GENERAL || 101
      };
    }
    try {
      const lmsCommitUrl = String(configuredCommitUrl);
      const requestUrl = metadata?.isTerminateCommit && this.settings.terminateCommitParam ? appendQueryParam(lmsCommitUrl, this.settings.terminateCommitParam, "true") : lmsCommitUrl;
      const commitMetadata = {
        isTerminateCommit: metadata?.isTerminateCommit ?? false,
        trigger: "offline-replay",
        ...metadata?.sequence !== void 0 ? { sequence: metadata.sequence } : {}
      };
      const httpService = this.httpService;
      if (httpService instanceof SynchronousHttpService && !("reportsRequestCompletion" in httpService && httpService.reportsRequestCompletion)) {
        return await httpService.performAsyncRequest(requestUrl, data, commitMetadata);
      }
      if (httpService) {
        return await new Promise((resolve, reject) => {
          try {
            const result2 = httpService.processHttpRequest(
              requestUrl,
              data,
              false,
              this.apiLog,
              (event, _element, errorCode) => {
                if (event === "CommitSuccess") resolve({ result: "true", errorCode: 0 });
                if (event === "CommitError") resolve({ result: "false", errorCode });
              },
              commitMetadata,
              // A deferring service settles each request through this callback. If it sent
              // no commit event first, the replay counts as failed and stays queued.
              () => resolve({
                result: "false",
                errorCode: this.error_codes.GENERAL_COMMIT_FAILURE || 391
              })
            );
            if (!httpService.reportsRequestCompletion) resolve(result2);
          } catch (error) {
            reject(error);
          }
        });
      }
      const processedData = this.settings.requestHandler(data, commitMetadata) ?? data;
      const init = {
        method: "POST",
        mode: this.settings.fetchMode,
        body: Array.isArray(processedData) ? processedData.join("&") : JSON.stringify(processedData),
        headers: {
          ...this.settings.xhrHeaders,
          "Content-Type": Array.isArray(processedData) ? "application/x-www-form-urlencoded" : this.settings.commitRequestDataType
        }
      };
      if (this.settings.xhrWithCredentials) {
        init.credentials = "include";
      }
      const response = await fetch(requestUrl, init);
      const result = typeof this.settings.responseHandler === "function" ? await this.settings.responseHandler(response) : await response.json();
      if (response.status >= 200 && response.status <= 299 && (result.result === true || result.result === global_constants.SCORM_TRUE)) {
        if (!Object.hasOwnProperty.call(result, "errorCode")) {
          result.errorCode = 0;
        }
        return result;
      } else {
        if (!Object.hasOwnProperty.call(result, "errorCode")) {
          result.errorCode = this.error_codes.GENERAL;
        }
        return result;
      }
    } catch (error) {
      this.apiLog(
        "OfflineStorageService",
        `Error sending data to LMS: ${error}`,
        LogLevelEnum.ERROR
      );
      return {
        result: global_constants.SCORM_FALSE,
        errorCode: this.error_codes.GENERAL || 101
      };
    }
  }
  /**
   * Check if the device is currently online
   * @returns {boolean} - Online status
   */
  isDeviceOnline() {
    return this.isOnline;
  }
  // noinspection JSValidateJSDoc
  /**
   * Get item from localStorage
   * @param {string} key - The key to retrieve
   * @returns {T|null} - The retrieved data
   */
  getFromStorage(key) {
    const storedData = localStorage.getItem(key);
    if (storedData) {
      try {
        return JSON.parse(storedData);
      } catch (e) {
        return null;
      }
    }
    return null;
  }
  /**
   * Save item to localStorage
   * @param {string} key - The key to store under
   * @param {any} data - The data to store
   * @returns {void}
   * @throws {Error} Re-throws QuotaExceededError for handling upstream
   */
  saveToStorage(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
      if (error instanceof DOMException && error.name === "QuotaExceededError") {
        throw new Error("storage quota exceeded - localStorage is full", { cause: error });
      }
      throw error;
    }
  }
  removeFromStorage(key) {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      if (error instanceof DOMException && error.name === "QuotaExceededError") {
        throw new Error("storage quota exceeded - localStorage is full", { cause: error });
      }
      throw error;
    }
  }
  /**
   * Check if there is pending offline data for a course
   * @param {string} courseId - Identifier for the course
   * @returns {Promise<boolean>} - Whether there is pending data
   */
  async hasPendingOfflineData(courseId) {
    return this.hasQueuedData(courseId);
  }
  /**
   * Check for queued data matching the course and current learner.
   */
  hasQueuedData(courseId) {
    const queue = this.getFromStorage(this.syncQueue) || [];
    const learnerId = this.getLearnerId();
    return queue.some(
      (item) => item.courseId === courseId && (item.learnerId === void 0 || item.learnerId === learnerId)
    );
  }
  /**
   * Update the service settings
   * @param {Settings} settings - The new settings
   */
  updateSettings(settings) {
    this.settings = settings;
  }
  /**
   * Clean up event listeners
   * Should be called when the service is no longer needed
   */
  destroy() {
    window.removeEventListener("online", this.boundOnlineStatusChangeHandler);
    window.removeEventListener("offline", this.boundOnlineStatusChangeHandler);
    window.removeEventListener("scorm-again:network-status", this.boundCustomNetworkStatusHandler);
  }
}

const checkValidFormat = memoize(
  (CMIElement, value, regexPattern, errorCode, errorClass, allowEmptyString) => {
    if (typeof value !== "string") {
      return false;
    }
    const formatRegex = new RegExp(regexPattern);
    const matches = value.match(formatRegex);
    if (allowEmptyString && value === "") {
      return true;
    }
    if (!matches || matches[0] === "") {
      throw new errorClass(CMIElement, errorCode);
    }
    return true;
  },
  // Custom key function that excludes the error class from the cache key
  // since it can't be stringified and doesn't affect the validation result
  (CMIElement, value, regexPattern, errorCode, _errorClass, allowEmptyString) => {
    const valueKey = typeof value === "string" ? value : `[${typeof value}]`;
    return `${CMIElement}:${valueKey}:${regexPattern}:${errorCode}:${allowEmptyString || false}`;
  },
  // Normal capped CMI values and regexes fit within 2000 characters; large uncapped values bypass caching.
  { maxEntries: 1e3, maxKeyLength: 2e3 }
);
const checkValidRange = memoize(
  (CMIElement, value, rangePattern, errorCode, errorClass) => {
    const ranges = rangePattern.split("#");
    value = Number(value);
    if (isNaN(value)) {
      throw new errorClass(CMIElement, errorCode);
    }
    const minBound = ranges[0];
    const maxBound = ranges[1];
    const hasMinimum = minBound !== void 0 && minBound !== "";
    const hasMaximum = maxBound !== void 0 && maxBound !== "" && maxBound !== "*";
    if (hasMinimum && value < Number(minBound)) {
      throw new errorClass(CMIElement, errorCode);
    }
    if (hasMaximum && value > Number(maxBound)) {
      throw new errorClass(CMIElement, errorCode);
    }
    return true;
  },
  // Custom key function that excludes the error class from the cache key
  // since it can't be stringified and doesn't affect the validation result
  (CMIElement, value, rangePattern, errorCode, _errorClass) => `${CMIElement}:${value}:${rangePattern}:${errorCode}`,
  { maxEntries: 1e3 }
);

function check2004ValidFormat(CMIElement, value, regexPattern, allowEmptyString) {
  return checkValidFormat(
    CMIElement,
    value,
    regexPattern,
    scorm2004_errors.TYPE_MISMATCH,
    Scorm2004ValidationError,
    allowEmptyString
  );
}
function check2004ValidRange(CMIElement, value, rangePattern) {
  return checkValidRange(
    CMIElement,
    value,
    rangePattern,
    scorm2004_errors.VALUE_OUT_OF_RANGE,
    Scorm2004ValidationError
  );
}

var RollupActionType = /* @__PURE__ */ ((RollupActionType2) => {
  RollupActionType2["SATISFIED"] = "satisfied";
  RollupActionType2["NOT_SATISFIED"] = "notSatisfied";
  RollupActionType2["COMPLETED"] = "completed";
  RollupActionType2["INCOMPLETE"] = "incomplete";
  return RollupActionType2;
})(RollupActionType || {});
var RollupConditionCombination = /* @__PURE__ */ ((RollupConditionCombination2) => {
  RollupConditionCombination2["ALL"] = "all";
  RollupConditionCombination2["ANY"] = "any";
  return RollupConditionCombination2;
})(RollupConditionCombination || {});
var RollupConsiderationType = /* @__PURE__ */ ((RollupConsiderationType2) => {
  RollupConsiderationType2["ALL"] = "all";
  RollupConsiderationType2["ANY"] = "any";
  RollupConsiderationType2["NONE"] = "none";
  RollupConsiderationType2["AT_LEAST_COUNT"] = "atLeastCount";
  RollupConsiderationType2["AT_LEAST_PERCENT"] = "atLeastPercent";
  return RollupConsiderationType2;
})(RollupConsiderationType || {});
function normalizeMinimumPercent(minimumPercent) {
  return minimumPercent > 1 ? minimumPercent / 100 : minimumPercent;
}
class RollupCondition extends BaseCMI {
  _condition = "always" /* ALWAYS */;
  _parameters = /* @__PURE__ */ new Map();
  _operator = "noOp" /* NO_OP */;
  /**
   * Constructor for RollupCondition
   * @param {RollupConditionType} condition - The condition type
   * @param {Map<string, any>} parameters - Additional parameters for the condition
   * @param {RollupConditionOperator} operator - The operator applied to the condition result
   */
  constructor(condition = "always" /* ALWAYS */, parameters = /* @__PURE__ */ new Map(), operator = "noOp" /* NO_OP */) {
    super("rollupCondition");
    this._condition = condition;
    this._parameters = parameters;
    this._operator = operator;
  }
  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
  }
  /**
   * Getter for condition
   * @return {RollupConditionType}
   */
  get condition() {
    return this._condition;
  }
  /**
   * Setter for condition
   * @param {RollupConditionType} condition
   */
  set condition(condition) {
    this._condition = condition;
  }
  /**
   * Getter for parameters
   * @return {Map<string, any>}
   */
  get parameters() {
    return this._parameters;
  }
  /**
   * Setter for parameters
   * @param {Map<string, any>} parameters
   */
  set parameters(parameters) {
    this._parameters = parameters;
  }
  /**
   * Getter for the condition operator
   * @return {RollupConditionOperator}
   */
  get operator() {
    return this._operator;
  }
  /**
   * Setter for the condition operator
   * @param {RollupConditionOperator} operator
   */
  set operator(operator) {
    this._operator = operator;
  }
  /**
   * Evaluate the condition for an activity
   * @param {Activity} activity - The activity to evaluate the condition for
   * @param {() => Date} [now] - The clock of the evaluating process (time-based conditions)
   * @param {AttemptElapsedSecondsHook | null} [getElapsedSeconds] - Elapsed-time hook (timeLimitExceeded)
   * @return {boolean} - True if the condition is met, false otherwise
   */
  evaluate(activity, now = () => /* @__PURE__ */ new Date(), getElapsedSeconds = null) {
    return this.evaluateThreeValued(activity, now, getElapsedSeconds) === true;
  }
  /**
   * Evaluate without collapsing unknown tracking information to false.
   * @spec SCORM 2004 4th Ed. SN RB.1.4.1
   */
  evaluateThreeValued(activity, now = () => /* @__PURE__ */ new Date(), getElapsedSeconds = null) {
    const objectiveInfoAvailable = activity.objectiveInfoAvailableInCurrentParentAttempt !== false;
    const progressInfoAvailable = activity.progressInfoAvailableInCurrentParentAttempt !== false;
    let result;
    switch (this._condition) {
      case "satisfied" /* SATISFIED */:
        if (!objectiveInfoAvailable) {
          result = "unknown";
        } else if (activity.objectiveSatisfiedStatusKnown) {
          result = activity.objectiveSatisfiedStatus === true;
        } else if (!activity.primaryObjective && activity.successStatus !== SuccessStatus.UNKNOWN) {
          result = activity.successStatus === SuccessStatus.PASSED;
        } else {
          result = "unknown";
        }
        break;
      case "objectiveStatusKnown" /* OBJECTIVE_STATUS_KNOWN */:
        result = objectiveInfoAvailable && activity.objectiveSatisfiedStatusKnown;
        break;
      case "objectiveMeasureKnown" /* OBJECTIVE_MEASURE_KNOWN */:
        result = objectiveInfoAvailable && activity.objectiveMeasureStatus;
        break;
      case "objectiveMeasureGreaterThan" /* OBJECTIVE_MEASURE_GREATER_THAN */: {
        const greaterThanValue = this._parameters.get("threshold") || 0;
        result = objectiveInfoAvailable && activity.objectiveMeasureStatus ? activity.objectiveNormalizedMeasure > greaterThanValue : "unknown";
        break;
      }
      case "objectiveMeasureLessThan" /* OBJECTIVE_MEASURE_LESS_THAN */: {
        const lessThanValue = this._parameters.get("threshold") || 0;
        result = objectiveInfoAvailable && activity.objectiveMeasureStatus ? activity.objectiveNormalizedMeasure < lessThanValue : "unknown";
        break;
      }
      case "completed" /* COMPLETED */:
        result = progressInfoAvailable && activity.completionStatus !== CompletionStatus.UNKNOWN ? activity.isCompleted : "unknown";
        break;
      case "progressKnown" /* PROGRESS_KNOWN */:
      case "activityProgressKnown" /* ACTIVITY_PROGRESS_KNOWN */:
        result = progressInfoAvailable && activity.completionStatus !== CompletionStatus.UNKNOWN;
        break;
      case "attempted" /* ATTEMPTED */:
        result = progressInfoAvailable && activity.attemptCount > 0;
        break;
      case "attemptLimitExceeded" /* ATTEMPT_LIMIT_EXCEEDED */:
        result = activity.hasAttemptLimitExceeded();
        break;
      case "timeLimitExceeded" /* TIME_LIMIT_EXCEEDED */:
        result = isTimeLimitExceeded(activity, now, getElapsedSeconds);
        break;
      case "outsideAvailableTimeRange" /* OUTSIDE_AVAILABLE_TIME_RANGE */:
        result = isOutsideAvailableTimeRange(activity, now);
        break;
      case "notAttempted" /* NOT_ATTEMPTED */:
        result = !progressInfoAvailable || activity.attemptCount === 0;
        break;
      case "always" /* ALWAYS */:
        result = true;
        break;
      default:
        result = false;
    }
    return this._operator === "not" /* NOT */ ? kleeneNot(result) : result;
  }
  /**
   * toJSON for RollupCondition
   * @return {object}
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      condition: this._condition,
      operator: this._operator,
      parameters: Object.fromEntries(this._parameters)
    };
    this.jsonString = false;
    return result;
  }
}
class RollupRule extends BaseCMI {
  _conditions = [];
  _action = "satisfied" /* SATISFIED */;
  _consideration = "all" /* ALL */;
  _minimumCount = 0;
  _minimumPercent = 0;
  conditionCombination = "any" /* ANY */;
  /**
   * Constructor for RollupRule
   * @param {RollupActionType} action - The action to take when the rule conditions are met
   * @param {RollupConsiderationType} consideration - How to consider child activities
   * @param {number} minimumCount - The minimum count for AT_LEAST_COUNT consideration
   * @param {number} minimumPercent - The minimum percent for AT_LEAST_PERCENT consideration
   * @param {RollupConditionCombination} conditionCombination - How this rule's conditions combine
   */
  constructor(action = "satisfied" /* SATISFIED */, consideration = "all" /* ALL */, minimumCount = 0, minimumPercent = 0, conditionCombination = "any" /* ANY */) {
    super("rollupRule");
    this._action = action;
    this._consideration = consideration;
    this._minimumCount = minimumCount;
    this._minimumPercent = minimumPercent;
    this.conditionCombination = conditionCombination;
  }
  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this._conditions = [];
  }
  /**
   * Getter for conditions
   * @return {RollupCondition[]}
   */
  get conditions() {
    return this._conditions;
  }
  /**
   * Add a condition to the rule
   * @param {RollupCondition} condition - The condition to add
   */
  addCondition(condition) {
    if (!(condition instanceof RollupCondition)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".conditions",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._conditions.push(condition);
  }
  /**
   * Remove a condition from the rule
   * @param {RollupCondition} condition - The condition to remove
   * @return {boolean} - True if the condition was removed, false otherwise
   */
  removeCondition(condition) {
    const index = this._conditions.indexOf(condition);
    if (index !== -1) {
      this._conditions.splice(index, 1);
      return true;
    }
    return false;
  }
  /**
   * Getter for action
   * @return {RollupActionType}
   */
  get action() {
    return this._action;
  }
  /**
   * Setter for action
   * @param {RollupActionType} action
   */
  set action(action) {
    this._action = action;
  }
  /**
   * Getter for consideration
   * @return {RollupConsiderationType}
   */
  get consideration() {
    return this._consideration;
  }
  /**
   * Setter for consideration
   * @param {RollupConsiderationType} consideration
   */
  set consideration(consideration) {
    this._consideration = consideration;
  }
  /**
   * Getter for minimumCount
   * @return {number}
   */
  get minimumCount() {
    return this._minimumCount;
  }
  /**
   * Setter for minimumCount
   * @param {number} minimumCount
   */
  set minimumCount(minimumCount) {
    if (minimumCount >= 0) {
      this._minimumCount = minimumCount;
    }
  }
  /**
   * Getter for minimumPercent
   * @return {number}
   */
  get minimumPercent() {
    return this._minimumPercent;
  }
  /**
   * Setter for minimumPercent
   * @param {number} minimumPercent
   */
  set minimumPercent(minimumPercent) {
    if (minimumPercent >= 0 && minimumPercent <= 100) {
      this._minimumPercent = minimumPercent;
    }
  }
  /**
   * Evaluate the rule for a set of child activities
   * @param {Activity[]} children - The child activities to evaluate the rule for
   * @param {() => Date} [now] - The clock of the evaluating process (time-based conditions)
   * @param {AttemptElapsedSecondsHook | null} [getElapsedSeconds] - Elapsed-time hook (timeLimitExceeded)
   * @return {boolean} - True if the rule conditions are met, false otherwise
   */
  evaluate(children, now, getElapsedSeconds) {
    if (children.length === 0) {
      return false;
    }
    const matchingChildren = children.filter((child) => {
      if (this._conditions.length === 0) {
        return true;
      }
      return this.conditionCombination === "all" /* ALL */ ? this._conditions.every((condition) => condition.evaluate(child, now, getElapsedSeconds)) : this._conditions.some((condition) => condition.evaluate(child, now, getElapsedSeconds));
    });
    switch (this._consideration) {
      case "all" /* ALL */:
        return matchingChildren.length === children.length;
      case "any" /* ANY */:
        return matchingChildren.length > 0;
      case "none" /* NONE */:
        return matchingChildren.length === 0;
      case "atLeastCount" /* AT_LEAST_COUNT */:
        return matchingChildren.length >= this._minimumCount;
      case "atLeastPercent" /* AT_LEAST_PERCENT */: {
        const fraction = matchingChildren.length / children.length;
        return fraction >= normalizeMinimumPercent(this._minimumPercent);
      }
      default:
        return false;
    }
  }
  /**
   * toJSON for RollupRule
   * @return {object}
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      conditions: this._conditions,
      action: this._action,
      consideration: this._consideration,
      minimumCount: this._minimumCount,
      minimumPercent: this._minimumPercent,
      conditionCombination: this.conditionCombination
    };
    this.jsonString = false;
    return result;
  }
}
class RollupRules extends BaseCMI {
  _rules = [];
  /**
   * Constructor for RollupRules
   */
  constructor() {
    super("rollupRules");
  }
  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this._rules = [];
  }
  /**
   * Getter for rules
   * @return {RollupRule[]}
   */
  get rules() {
    return this._rules;
  }
  /**
   * Add a rule
   * @param {RollupRule} rule - The rule to add
   */
  addRule(rule) {
    if (!(rule instanceof RollupRule)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".rules",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._rules.push(rule);
  }
  /**
   * Remove a rule
   * @param {RollupRule} rule - The rule to remove
   * @return {boolean} - True if the rule was removed, false otherwise
   */
  removeRule(rule) {
    const index = this._rules.indexOf(rule);
    if (index !== -1) {
      this._rules.splice(index, 1);
      return true;
    }
    return false;
  }
  /**
   * Process rollup for an activity
   * @param {Activity} activity - The activity to process rollup for
   */
  processRollup(activity) {
    if (!activity || activity.children.length === 0) {
      return;
    }
    const children = activity.getAvailableChildren();
    let completionRollup = false;
    let successRollup = false;
    if (activity.sequencingControls.rollupObjectiveSatisfied) {
      const measureRollupResult = this._objectiveRollupUsingMeasure(activity, children);
      if (measureRollupResult !== null) {
        successRollup = true;
      }
    }
    if (!successRollup) {
      for (const rule of this._rules) {
        if (rule.evaluate(children)) {
          switch (rule.action) {
            case "satisfied" /* SATISFIED */:
              activity.successStatus = SuccessStatus.PASSED;
              successRollup = true;
              break;
            case "notSatisfied" /* NOT_SATISFIED */:
              activity.successStatus = SuccessStatus.FAILED;
              successRollup = true;
              break;
            case "completed" /* COMPLETED */:
              activity.completionStatus = CompletionStatus.COMPLETED;
              activity.isCompleted = true;
              completionRollup = true;
              break;
            case "incomplete" /* INCOMPLETE */:
              activity.completionStatus = CompletionStatus.INCOMPLETE;
              activity.isCompleted = false;
              completionRollup = true;
              break;
          }
        }
      }
    }
    if (!completionRollup) {
      this._defaultCompletionRollup(activity, children);
    }
    if (!successRollup) {
      this._defaultSuccessRollup(activity, children);
    }
  }
  /**
   * Default completion rollup
   * @param {Activity} activity - The activity to process rollup for
   * @param {Activity[]} children - The child activities
   * @private
   */
  _defaultCompletionRollup(activity, children) {
    const allCompleted = children.every((child) => child.isCompleted);
    if (allCompleted) {
      activity.completionStatus = CompletionStatus.COMPLETED;
      activity.isCompleted = true;
    } else {
      const anyIncomplete = children.some(
        (child) => child.completionStatus === CompletionStatus.INCOMPLETE
      );
      if (anyIncomplete) {
        activity.completionStatus = CompletionStatus.INCOMPLETE;
        activity.isCompleted = false;
      }
    }
  }
  /**
   * Objective Rollup Using Measure Process (RB.1.2.a)
   * @param {Activity} activity - The activity to process rollup for
   * @param {Activity[]} children - The child activities
   * @return {boolean | null} - True if satisfied, false if not satisfied, null if measure rollup not applicable
   * @private
   */
  _objectiveRollupUsingMeasure(activity, children) {
    if (!activity.primaryObjective?.satisfiedByMeasure || activity.scaledPassingScore === null) {
      return null;
    }
    const objectiveMeasureWeight = activity.sequencingControls.objectiveMeasureWeight;
    if (objectiveMeasureWeight <= 0) {
      return null;
    }
    let totalWeight = 0;
    let weightedSum = 0;
    let hasValidMeasures = false;
    for (const child of children) {
      if (!child.sequencingControls.rollupObjectiveSatisfied) {
        continue;
      }
      if (child.objectiveMeasureStatus && child.objectiveMeasureStatus === true) {
        const childWeight = child.sequencingControls.objectiveMeasureWeight;
        if (childWeight > 0) {
          weightedSum += child.objectiveNormalizedMeasure * childWeight;
          totalWeight += childWeight;
          hasValidMeasures = true;
        }
      }
    }
    if (!hasValidMeasures || totalWeight === 0) {
      return null;
    }
    const normalizedMeasure = weightedSum / totalWeight;
    activity.objectiveNormalizedMeasure = normalizedMeasure;
    activity.objectiveMeasureStatus = true;
    if (normalizedMeasure >= activity.scaledPassingScore) {
      activity.successStatus = SuccessStatus.PASSED;
      activity.objectiveSatisfiedStatus = true;
      return true;
    } else {
      activity.successStatus = SuccessStatus.FAILED;
      activity.objectiveSatisfiedStatus = false;
      return false;
    }
  }
  /**
   * Default success rollup
   * @param {Activity} activity - The activity to process rollup for
   * @param {Activity[]} children - The child activities
   * @private
   */
  _defaultSuccessRollup(activity, children) {
    const allSatisfied = children.every((child) => child.successStatus === SuccessStatus.PASSED);
    if (allSatisfied) {
      activity.successStatus = SuccessStatus.PASSED;
    } else {
      const anyNotSatisfied = children.some(
        (child) => child.successStatus === SuccessStatus.FAILED
      );
      if (anyNotSatisfied) {
        activity.successStatus = SuccessStatus.FAILED;
      }
    }
  }
  /**
   * toJSON for RollupRules
   * @return {object}
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      rules: this._rules
    };
    this.jsonString = false;
    return result;
  }
}

class ActivityObjective {
  _id;
  _description;
  _satisfiedByMeasure;
  _minNormalizedMeasure;
  _mapInfo;
  _isPrimary;
  _satisfiedStatus = false;
  _satisfiedStatusKnown = false;
  // Note: measureStatus has no dirty flag because it is not synchronized to global
  // objectives. It serves as a validity gate for other synced properties.
  _measureStatus = false;
  _normalizedMeasure = 0;
  _rawScore = "";
  _rawScoreKnown = false;
  _minScore = "";
  _minScoreKnown = false;
  _maxScore = "";
  _maxScoreKnown = false;
  _progressMeasure = 0;
  _progressMeasureStatus = false;
  _completionStatus = CompletionStatus.UNKNOWN;
  _progressStatus = false;
  // Dirty flags for tracking which properties have been modified locally
  _satisfiedStatusDirty = false;
  _normalizedMeasureDirty = false;
  _completionStatusDirty = false;
  _progressMeasureDirty = false;
  _rawScoreDirty = false;
  _minScoreDirty = false;
  _maxScoreDirty = false;
  constructor(id, options = {}) {
    this._id = id;
    this._description = options.description ?? null;
    this._satisfiedByMeasure = options.satisfiedByMeasure ?? false;
    this._minNormalizedMeasure = options.minNormalizedMeasure ?? null;
    this._mapInfo = options.mapInfo ? [...options.mapInfo] : [];
    this._isPrimary = options.isPrimary ?? false;
  }
  get id() {
    return this._id;
  }
  get description() {
    return this._description;
  }
  get satisfiedByMeasure() {
    return this._satisfiedByMeasure;
  }
  set satisfiedByMeasure(value) {
    this._satisfiedByMeasure = value;
  }
  get minNormalizedMeasure() {
    return this._minNormalizedMeasure;
  }
  set minNormalizedMeasure(value) {
    this._minNormalizedMeasure = value;
  }
  get mapInfo() {
    return this._mapInfo;
  }
  set mapInfo(mapInfo) {
    this._mapInfo = [...mapInfo];
  }
  get isPrimary() {
    return this._isPrimary;
  }
  set isPrimary(value) {
    this._isPrimary = value;
  }
  get satisfiedStatus() {
    return this._satisfiedStatus;
  }
  set satisfiedStatus(value) {
    if (this._satisfiedStatus !== value) {
      this._satisfiedStatus = value;
      this._satisfiedStatusDirty = true;
      this._satisfiedStatusKnown = true;
      this._progressStatus = true;
    }
  }
  get satisfiedStatusKnown() {
    return this._satisfiedStatusKnown;
  }
  set satisfiedStatusKnown(value) {
    this._satisfiedStatusKnown = value;
  }
  get measureStatus() {
    return this._measureStatus;
  }
  set measureStatus(value) {
    this._measureStatus = value;
  }
  get normalizedMeasure() {
    return this._normalizedMeasure;
  }
  set normalizedMeasure(value) {
    if (this._normalizedMeasure !== value) {
      this._normalizedMeasure = value;
      this._normalizedMeasureDirty = true;
    }
  }
  /**
   * Return the known raw score value held for ADLSEQ objective score mapping.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw score mapInfo
   */
  get rawScore() {
    return this._rawScore;
  }
  /**
   * Store the RTE raw score associated with this objective.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - raw score mapInfo
   */
  set rawScore(value) {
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
  get rawScoreKnown() {
    return this._rawScoreKnown;
  }
  /**
   * Set whether this objective's raw score is known.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw score known state
   */
  set rawScoreKnown(value) {
    this._rawScoreKnown = value;
  }
  /**
   * Return the known minimum score value held for ADLSEQ objective score mapping.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - min score mapInfo
   */
  get minScore() {
    return this._minScore;
  }
  /**
   * Store the RTE minimum score associated with this objective.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - min score mapInfo
   */
  set minScore(value) {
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
  get minScoreKnown() {
    return this._minScoreKnown;
  }
  /**
   * Set whether this objective's minimum score is known.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - min score known state
   */
  set minScoreKnown(value) {
    this._minScoreKnown = value;
  }
  /**
   * Return the known maximum score value held for ADLSEQ objective score mapping.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - max score mapInfo
   */
  get maxScore() {
    return this._maxScore;
  }
  /**
   * Store the RTE maximum score associated with this objective.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - max score mapInfo
   */
  set maxScore(value) {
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
  get maxScoreKnown() {
    return this._maxScoreKnown;
  }
  /**
   * Set whether this objective's maximum score is known.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - max score known state
   */
  set maxScoreKnown(value) {
    this._maxScoreKnown = value;
  }
  get progressMeasure() {
    return this._progressMeasure;
  }
  set progressMeasure(value) {
    if (this._progressMeasure !== value) {
      this._progressMeasure = value;
      this._progressMeasureDirty = true;
    }
  }
  get progressMeasureStatus() {
    return this._progressMeasureStatus;
  }
  set progressMeasureStatus(value) {
    this._progressMeasureStatus = value;
  }
  get completionStatus() {
    return this._completionStatus;
  }
  set completionStatus(value) {
    if (this._completionStatus !== value) {
      this._completionStatus = value;
      this._completionStatusDirty = true;
    }
  }
  get progressStatus() {
    return this._progressStatus;
  }
  set progressStatus(value) {
    this._progressStatus = value;
  }
  /**
   * Report whether a local objective field has changed since the last global write.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - write maps use known local objective data
   */
  isDirty(property) {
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
  clearDirty(property) {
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
  clearAllDirty() {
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
   * This method always marks values as dirty since CMI data should be written to global objectives,
   * even if the values match the current defaults (e.g., satisfiedStatus = false, normalizedMeasure = 0)
   * Note: Callers must separately set satisfiedStatusKnown based on CMI data availability.
   * @param satisfiedStatus - The satisfied status from CMI
   * @param normalizedMeasure - The normalized measure from CMI
   * @param measureStatus - Whether measure is valid
   *
   * @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - objective satisfaction and measure transfer
   */
  initializeFromCMI(satisfiedStatus, normalizedMeasure, measureStatus) {
    this._satisfiedStatus = satisfiedStatus;
    this._satisfiedStatusDirty = true;
    this._normalizedMeasure = normalizedMeasure;
    this._normalizedMeasureDirty = true;
    this._measureStatus = measureStatus;
  }
  /**
   * Record a content-written unknown satisfied status for objective-map transfer.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17 / SN 3.10.3 - Objective Progress
   *   Status is independent from Objective Measure Status, and a mapped unknown
   *   satisfaction value replaces a previously known value.
   */
  initializeUnknownSatisfiedStatusFromCMI() {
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
  initializeUnknownCompletionStatusFromCMI() {
    this._completionStatus = CompletionStatus.UNKNOWN;
    this._completionStatusDirty = true;
  }
  /**
   * Initialize raw/min/max objective score values from RTE data transfer.
   *
   * @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - objective score transfer
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score mapInfo writes
   */
  initializeScoreFromCMI(score) {
    if (score.rawScore !== void 0 && score.rawScore !== "") {
      this._rawScore = score.rawScore;
      this._rawScoreKnown = true;
      this._rawScoreDirty = true;
    }
    if (score.minScore !== void 0 && score.minScore !== "") {
      this._minScore = score.minScore;
      this._minScoreKnown = true;
      this._minScoreDirty = true;
    }
    if (score.maxScore !== void 0 && score.maxScore !== "") {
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
  applyReadMappedState(state) {
    if (state.satisfiedStatusKnown !== void 0) {
      this._satisfiedStatusKnown = state.satisfiedStatusKnown;
      this._progressStatus = state.satisfiedStatusKnown;
      if (!state.satisfiedStatusKnown) {
        this._satisfiedStatus = false;
      }
    }
    if (state.satisfiedStatus !== void 0) {
      this._satisfiedStatus = state.satisfiedStatus;
      this._satisfiedStatusKnown = true;
      this._progressStatus = true;
    }
    if (state.normalizedMeasureKnown !== void 0) {
      this._measureStatus = state.normalizedMeasureKnown;
      if (!state.normalizedMeasureKnown) {
        this._normalizedMeasure = 0;
      }
    }
    if (state.normalizedMeasure !== void 0) {
      this._normalizedMeasure = state.normalizedMeasure;
      this._measureStatus = true;
    }
    if (state.completionStatus !== void 0) {
      this._completionStatus = state.completionStatus;
    }
    if (state.progressMeasureKnown !== void 0) {
      this._progressMeasureStatus = state.progressMeasureKnown;
    }
    if (state.progressMeasure !== void 0) {
      this._progressMeasure = state.progressMeasure;
      this._progressMeasureStatus = true;
    }
    if (state.rawScore !== void 0) {
      this._rawScore = state.rawScore;
      this._rawScoreKnown = true;
    }
    if (state.minScore !== void 0) {
      this._minScore = state.minScore;
      this._minScoreKnown = true;
    }
    if (state.maxScore !== void 0) {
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
  resetState() {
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
  updateFromActivity(activity) {
    if (this._satisfiedStatus !== activity.objectiveSatisfiedStatus) {
      this._satisfiedStatus = activity.objectiveSatisfiedStatus;
      this._satisfiedStatusDirty = true;
    }
    this._satisfiedStatusKnown = activity.objectiveSatisfiedStatusKnown;
    this._measureStatus = activity.objectiveMeasureStatus;
    if (this._normalizedMeasure !== activity.objectiveNormalizedMeasure) {
      this._normalizedMeasure = activity.objectiveNormalizedMeasure;
      this._normalizedMeasureDirty = true;
    }
    if (this._progressMeasure !== activity.progressMeasure) {
      this._progressMeasure = activity.progressMeasure;
      this._progressMeasureDirty = true;
    }
    this._progressMeasureStatus = activity.progressMeasureStatus;
    if (this._completionStatus !== activity.completionStatus) {
      this._completionStatus = activity.completionStatus;
      this._completionStatusDirty = true;
    }
  }
  /**
   * Apply primary objective state to the owning activity for sequencing rules and rollup.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10 Objective Description - primary objective contributes activity state
   */
  applyToActivity(activity) {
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
      this._progressStatus || this._satisfiedStatusKnown
    );
  }
}
class Activity extends BaseCMI {
  _id = "";
  _title = "";
  _children = [];
  _parent = null;
  _isVisible = true;
  _isActive = false;
  _isSuspended = false;
  // Transient delivery context. This is deliberately excluded from persisted activity state.
  _deliveryWasResumed = false;
  _isCompleted = false;
  _completionStatus = CompletionStatus.UNKNOWN;
  _successStatus = SuccessStatus.UNKNOWN;
  _attemptCount = 0;
  _objectiveInfoAvailableInCurrentParentAttempt = true;
  _progressInfoAvailableInCurrentParentAttempt = true;
  _attemptCompletionAmount = 0;
  _attemptAbsoluteDuration = "PT0H0M0S";
  _attemptExperiencedDuration = "PT0H0M0S";
  _activityAbsoluteDuration = "PT0H0M0S";
  _activityExperiencedDuration = "PT0H0M0S";
  // Duration tracking fields (separate from limits) - actual calculated values
  _attemptAbsoluteDurationValue = "PT0H0M0S";
  _attemptExperiencedDurationValue = "PT0H0M0S";
  _activityAbsoluteDurationValue = "PT0H0M0S";
  _activityExperiencedDurationValue = "PT0H0M0S";
  // Timestamp tracking for duration calculation
  _activityStartTimestampUtc = null;
  _attemptStartTimestampUtc = null;
  _activityEndedDate = null;
  _objectiveSatisfiedStatus = false;
  _objectiveSatisfiedStatusKnown = false;
  _objectiveMeasureStatus = false;
  _objectiveNormalizedMeasure = 0;
  _scaledPassingScore = 1;
  // SCORM default minimum normalized measure
  // Dirty flags for tracking which activity-level objective properties have been modified locally
  _objectiveSatisfiedStatusDirty = false;
  _objectiveNormalizedMeasureDirty = false;
  _objectiveMeasureStatusDirty = false;
  _progressMeasure = 0;
  _progressMeasureStatus = false;
  _location = "";
  _attemptAbsoluteStartTime = "";
  _learnerPrefs = null;
  _activityAttemptActive = false;
  _isHiddenFromChoice = false;
  _isAvailable = true;
  _hideLmsUi = [];
  _auxiliaryResources = [];
  _sharedDataMaps = [];
  _attemptLimit = null;
  _attemptAbsoluteDurationLimit = null;
  _activityAbsoluteDurationLimit = null;
  _timeLimitAction = null;
  _timeLimitDuration = null;
  _beginTimeLimit = null;
  _endTimeLimit = null;
  _launchData = "";
  _credit = "credit";
  _maxTimeAllowed = "";
  _completionThreshold = "";
  _sequencingControls;
  _sequencingRules;
  _rollupRules;
  _processedChildren = null;
  _isNewAttempt = false;
  _primaryObjective = null;
  _objectives = [];
  _rollupConsiderations = {
    requiredForSatisfied: "always",
    requiredForNotSatisfied: "always",
    requiredForCompleted: "always",
    requiredForIncomplete: "always",
    measureSatisfactionIfActive: true
  };
  _wasSkipped = false;
  _attemptProgressStatus = false;
  _wasAutoCompleted = false;
  _wasAutoSatisfied = false;
  _completedByMeasure = false;
  _minProgressMeasure = 1;
  _progressWeight = 1;
  _attemptCompletionAmountStatus = false;
  /**
   * Constructor for Activity
   * @param {string} id - The unique identifier for this activity
   * @param {string} title - The title of this activity
   */
  constructor(id = "", title = "") {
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
  initialize() {
    super.initialize();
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
    for (const child of this._children) {
      child.reset();
    }
    this._wasSkipped = false;
    this._attemptProgressStatus = false;
    this._wasAutoCompleted = false;
    this._wasAutoSatisfied = false;
    this._completedByMeasure = false;
    this._minProgressMeasure = 1;
    this._progressWeight = 1;
    this._attemptCompletionAmountStatus = false;
    this.clearAllObjectiveDirty();
  }
  /**
   * Getter for id
   * @return {string}
   */
  get id() {
    return this._id;
  }
  /**
   * Setter for id
   * @param {string} id
   */
  set id(id) {
    if (check2004ValidFormat(this._cmi_element + ".id", id, scorm2004_regex.CMILongIdentifier)) {
      this._id = id;
    }
  }
  /**
   * Getter for title
   * @return {string}
   */
  get title() {
    return this._title;
  }
  /**
   * Setter for title
   * @param {string} title
   */
  set title(title) {
    if (check2004ValidFormat(this._cmi_element + ".title", title, scorm2004_regex.CMILangString250)) {
      this._title = title;
    }
  }
  /**
   * Getter for children
   * @return {Activity[]}
   */
  get children() {
    return this._children;
  }
  /**
   * Add a child activity to this activity
   * @param {Activity} child - The child activity to add
   */
  addChild(child) {
    if (!(child instanceof Activity)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".children",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    child._parent = this;
    this._children.push(child);
  }
  /**
   * Reorder child activities based on provided identifier order
   * @param {string[]} order - Ordered list of child activity IDs
   */
  setChildOrder(order) {
    if (order.length === 0) {
      return;
    }
    const childMap = new Map(this._children.map((child) => [child.id, child]));
    const reordered = [];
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
  removeChild(child) {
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
  get parent() {
    return this._parent;
  }
  /**
   * Getter for isVisible
   * @return {boolean}
   */
  get isVisible() {
    return this._isVisible;
  }
  /**
   * Setter for isVisible
   * @param {boolean} isVisible
   */
  set isVisible(isVisible) {
    this._isVisible = isVisible;
  }
  /**
   * Getter for isActive
   * @return {boolean}
   */
  get isActive() {
    return this._isActive;
  }
  /**
   * Setter for isActive
   * @param {boolean} isActive
   */
  set isActive(isActive) {
    this._isActive = isActive;
  }
  /**
   * Getter for isSuspended
   * @return {boolean}
   */
  get isSuspended() {
    return this._isSuspended;
  }
  /**
   * Setter for isSuspended
   * @param {boolean} isSuspended
   */
  set isSuspended(isSuspended) {
    this._isSuspended = isSuspended;
  }
  /** Whether the current delivery resumed this activity's suspended attempt. */
  get deliveryWasResumed() {
    return this._deliveryWasResumed;
  }
  set deliveryWasResumed(deliveryWasResumed) {
    this._deliveryWasResumed = deliveryWasResumed;
  }
  /**
   * Getter for isCompleted
   * @return {boolean}
   */
  get isCompleted() {
    return this._isCompleted;
  }
  /**
   * Setter for isCompleted
   * @param {boolean} isCompleted
   */
  set isCompleted(isCompleted) {
    this._isCompleted = isCompleted;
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
  get completionStatus() {
    return this._completionStatus;
  }
  /**
   * Setter for completionStatus
   * @param {CompletionStatus} completionStatus
   */
  set completionStatus(completionStatus) {
    this._completionStatus = completionStatus;
    this._isCompleted = completionStatus === CompletionStatus.COMPLETED;
    this.updatePrimaryObjectiveFromActivity();
  }
  /**
   * Getter for successStatus
   * @return {SuccessStatus}
   */
  get successStatus() {
    return this._successStatus;
  }
  /**
   * Setter for successStatus
   * @param {SuccessStatus} successStatus
   */
  set successStatus(successStatus) {
    this._successStatus = successStatus;
  }
  /**
   * Getter for attemptCount
   * @return {number}
   */
  get attemptCount() {
    return this._attemptCount;
  }
  /**
   * Setter for attemptCount
   * @param {number} value
   */
  set attemptCount(value) {
    this._attemptCount = value;
  }
  /**
   * Whether this activity's objective tracking belongs to its parent's current attempt.
   *
   * @spec SCORM 2004 SN 4th Ed. SM.1 useCurrentAttemptObjectiveInfo
   */
  get objectiveInfoAvailableInCurrentParentAttempt() {
    return this._objectiveInfoAvailableInCurrentParentAttempt;
  }
  set objectiveInfoAvailableInCurrentParentAttempt(value) {
    this._objectiveInfoAvailableInCurrentParentAttempt = value;
  }
  /**
   * Whether this activity's progress tracking belongs to its parent's current attempt.
   *
   * @spec SCORM 2004 SN 4th Ed. SM.1 useCurrentAttemptProgressInfo
   */
  get progressInfoAvailableInCurrentParentAttempt() {
    return this._progressInfoAvailableInCurrentParentAttempt;
  }
  set progressInfoAvailableInCurrentParentAttempt(value) {
    this._progressInfoAvailableInCurrentParentAttempt = value;
  }
  /**
   * Getter for attemptCompletionAmount
   * @return {number}
   */
  get attemptCompletionAmount() {
    return this._attemptCompletionAmount;
  }
  /**
   * Setter for attemptCompletionAmount
   * @param {number} value
   */
  set attemptCompletionAmount(value) {
    this._attemptCompletionAmount = value;
  }
  /**
   * Increment the attempt count
   */
  incrementAttemptCount() {
    this._attemptCount++;
    this._isNewAttempt = true;
    const controls = this._sequencingControls;
    if (controls.selectionTiming === "onEachNewAttempt" || controls.randomizationTiming === "onEachNewAttempt") {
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
  initializeObjectiveProgressForNewAttempt() {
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
  initializeAttemptProgressForNewAttempt() {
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
  initializeTrackingForNewAttempt() {
    this.initializeObjectiveProgressForNewAttempt();
    this.initializeAttemptProgressForNewAttempt();
  }
  /**
   * Getter for objectiveSatisfiedStatus
   * @return {boolean}
   */
  get objectiveSatisfiedStatus() {
    return this._objectiveSatisfiedStatus;
  }
  /**
   * Setter for objectiveSatisfiedStatus
   * @param {boolean} objectiveSatisfiedStatus
   */
  set objectiveSatisfiedStatus(objectiveSatisfiedStatus) {
    if (this._objectiveSatisfiedStatus !== objectiveSatisfiedStatus) {
      this._objectiveSatisfiedStatus = objectiveSatisfiedStatus;
      this._objectiveSatisfiedStatusDirty = true;
    }
    this._objectiveSatisfiedStatusKnown = true;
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
  get objectiveSatisfiedStatusKnown() {
    return this._objectiveSatisfiedStatusKnown;
  }
  /**
   * Setter for objectiveSatisfiedStatusKnown
   * @param {boolean} value
   */
  set objectiveSatisfiedStatusKnown(value) {
    this._objectiveSatisfiedStatusKnown = value;
  }
  /**
   * Getter for objectiveMeasureStatus
   * @return {boolean}
   */
  get objectiveMeasureStatus() {
    return this._objectiveMeasureStatus;
  }
  /**
   * Setter for objectiveMeasureStatus
   * @param {boolean} objectiveMeasureStatus
   */
  set objectiveMeasureStatus(objectiveMeasureStatus) {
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
  get objectiveNormalizedMeasure() {
    return this._objectiveNormalizedMeasure;
  }
  /**
   * Setter for objectiveNormalizedMeasure
   * @param {number} objectiveNormalizedMeasure
   */
  set objectiveNormalizedMeasure(objectiveNormalizedMeasure) {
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
  get scaledPassingScore() {
    return this._scaledPassingScore;
  }
  /**
   * Setter for scaledPassingScore
   * @param {number} scaledPassingScore
   */
  set scaledPassingScore(scaledPassingScore) {
    if (scaledPassingScore >= -1 && scaledPassingScore <= 1) {
      this._scaledPassingScore = scaledPassingScore;
    }
  }
  /**
   * Getter for progressMeasure
   * @return {number}
   */
  get progressMeasure() {
    return this._progressMeasure;
  }
  /**
   * Setter for progressMeasure
   * @param {number} progressMeasure
   */
  set progressMeasure(progressMeasure) {
    this._progressMeasure = progressMeasure;
    this.updatePrimaryObjectiveFromActivity();
  }
  /**
   * Getter for progressMeasureStatus
   * @return {boolean}
   */
  get progressMeasureStatus() {
    return this._progressMeasureStatus;
  }
  /**
   * Setter for progressMeasureStatus
   * @param {boolean} progressMeasureStatus
   */
  set progressMeasureStatus(progressMeasureStatus) {
    this._progressMeasureStatus = progressMeasureStatus;
    this.updatePrimaryObjectiveFromActivity();
  }
  /**
   * Getter for location
   * @return {string}
   */
  get location() {
    return this._location;
  }
  /**
   * Setter for location
   * @param {string} location
   */
  set location(location) {
    this._location = location;
  }
  /**
   * Getter for attemptAbsoluteStartTime
   * @return {string}
   */
  get attemptAbsoluteStartTime() {
    return this._attemptAbsoluteStartTime;
  }
  /**
   * Setter for attemptAbsoluteStartTime
   * @param {string} attemptAbsoluteStartTime
   */
  set attemptAbsoluteStartTime(attemptAbsoluteStartTime) {
    this._attemptAbsoluteStartTime = attemptAbsoluteStartTime;
  }
  /**
   * Getter for learnerPrefs
   * @return {any}
   */
  get learnerPrefs() {
    return this._learnerPrefs;
  }
  /**
   * Setter for learnerPrefs
   * @param {any} learnerPrefs
   */
  set learnerPrefs(learnerPrefs) {
    this._learnerPrefs = learnerPrefs;
  }
  /**
   * Getter for activityAttemptActive
   * @return {boolean}
   */
  get activityAttemptActive() {
    return this._activityAttemptActive;
  }
  /**
   * Setter for activityAttemptActive
   * @param {boolean} activityAttemptActive
   */
  set activityAttemptActive(activityAttemptActive) {
    this._activityAttemptActive = activityAttemptActive;
  }
  /**
   * Getter for isHiddenFromChoice
   * @return {boolean}
   */
  get isHiddenFromChoice() {
    return this._isHiddenFromChoice;
  }
  /**
   * Setter for isHiddenFromChoice
   * @param {boolean} isHiddenFromChoice
   */
  set isHiddenFromChoice(isHiddenFromChoice) {
    this._isHiddenFromChoice = isHiddenFromChoice;
  }
  /**
   * Getter for isAvailable
   * @return {boolean}
   */
  get isAvailable() {
    return this._isAvailable;
  }
  /**
   * Setter for isAvailable
   * @param {boolean} isAvailable
   */
  set isAvailable(isAvailable) {
    this._isAvailable = isAvailable;
  }
  /**
   * Getter for attemptLimit
   * @return {number | null}
   */
  get attemptLimit() {
    return this._attemptLimit;
  }
  /**
   * Setter for attemptLimit
   * @param {number | null} attemptLimit
   */
  set attemptLimit(attemptLimit) {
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
  hasAttemptLimitExceeded() {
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
  get timeLimitDuration() {
    return this._timeLimitDuration;
  }
  /**
   * Setter for timeLimitDuration
   * @param {string | null} timeLimitDuration
   */
  set timeLimitDuration(timeLimitDuration) {
    this._timeLimitDuration = timeLimitDuration;
  }
  /**
   * Getter for timeLimitAction
   * @return {string | null}
   */
  get timeLimitAction() {
    return this._timeLimitAction;
  }
  /**
   * Setter for timeLimitAction
   * @param {string | null} timeLimitAction
   */
  set timeLimitAction(timeLimitAction) {
    this._timeLimitAction = timeLimitAction;
  }
  /**
   * Getter for beginTimeLimit
   * @return {string | null}
   */
  get beginTimeLimit() {
    return this._beginTimeLimit;
  }
  /**
   * Setter for beginTimeLimit
   * @param {string | null} beginTimeLimit
   */
  set beginTimeLimit(beginTimeLimit) {
    this._beginTimeLimit = beginTimeLimit;
  }
  /**
   * Getter for endTimeLimit
   * @return {string | null}
   */
  get endTimeLimit() {
    return this._endTimeLimit;
  }
  /**
   * Setter for endTimeLimit
   * @param {string | null} endTimeLimit
   */
  set endTimeLimit(endTimeLimit) {
    this._endTimeLimit = endTimeLimit;
  }
  /**
   * Getter for attemptAbsoluteDurationLimit
   * @return {string | null}
   */
  get attemptAbsoluteDurationLimit() {
    return this._attemptAbsoluteDurationLimit;
  }
  /**
   * Setter for attemptAbsoluteDurationLimit
   * @param {string | null} attemptAbsoluteDurationLimit
   */
  set attemptAbsoluteDurationLimit(attemptAbsoluteDurationLimit) {
    if (attemptAbsoluteDurationLimit !== null) {
      if (!validateISO8601Duration(attemptAbsoluteDurationLimit, scorm2004_regex.CMITimespan)) {
        throw new Scorm2004ValidationError(
          this._cmi_element + ".attemptAbsoluteDurationLimit",
          scorm2004_errors.TYPE_MISMATCH
        );
      }
    }
    this._attemptAbsoluteDurationLimit = attemptAbsoluteDurationLimit;
  }
  /**
   * Getter for attemptExperiencedDuration
   * @return {string}
   */
  get attemptExperiencedDuration() {
    return this._attemptExperiencedDuration;
  }
  /**
   * Setter for attemptExperiencedDuration
   * @param {string} attemptExperiencedDuration
   */
  set attemptExperiencedDuration(attemptExperiencedDuration) {
    if (!validateISO8601Duration(attemptExperiencedDuration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".attemptExperiencedDuration",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._attemptExperiencedDuration = attemptExperiencedDuration;
  }
  /**
   * Getter for activityAbsoluteDurationLimit
   * @return {string | null}
   */
  get activityAbsoluteDurationLimit() {
    return this._activityAbsoluteDurationLimit;
  }
  /**
   * Setter for activityAbsoluteDurationLimit
   * @param {string | null} activityAbsoluteDurationLimit
   */
  set activityAbsoluteDurationLimit(activityAbsoluteDurationLimit) {
    if (activityAbsoluteDurationLimit !== null) {
      if (!validateISO8601Duration(activityAbsoluteDurationLimit, scorm2004_regex.CMITimespan)) {
        throw new Scorm2004ValidationError(
          this._cmi_element + ".activityAbsoluteDurationLimit",
          scorm2004_errors.TYPE_MISMATCH
        );
      }
    }
    this._activityAbsoluteDurationLimit = activityAbsoluteDurationLimit;
  }
  /**
   * Getter for activityExperiencedDuration
   * @return {string}
   */
  get activityExperiencedDuration() {
    return this._activityExperiencedDuration;
  }
  /**
   * Setter for activityExperiencedDuration
   * @param {string} activityExperiencedDuration
   */
  set activityExperiencedDuration(activityExperiencedDuration) {
    if (!validateISO8601Duration(activityExperiencedDuration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".activityExperiencedDuration",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._activityExperiencedDuration = activityExperiencedDuration;
  }
  /**
   * Getter for attemptAbsoluteDuration (alias for actual calculated duration)
   * @return {string}
   */
  get attemptAbsoluteDuration() {
    return this._attemptAbsoluteDurationValue;
  }
  /**
   * Setter for attemptAbsoluteDuration (actual calculated duration)
   * @param {string} duration
   */
  set attemptAbsoluteDuration(duration) {
    this.attemptAbsoluteDurationValue = duration;
  }
  /**
   * Getter for activityAbsoluteDuration (alias for actual calculated duration)
   * @return {string}
   */
  get activityAbsoluteDuration() {
    return this._activityAbsoluteDurationValue;
  }
  /**
   * Setter for activityAbsoluteDuration (actual calculated duration)
   * @param {string} duration
   */
  set activityAbsoluteDuration(duration) {
    this.activityAbsoluteDurationValue = duration;
  }
  /**
   * Getter for attemptAbsoluteDurationValue (actual calculated duration)
   * @return {string}
   */
  get attemptAbsoluteDurationValue() {
    return this._attemptAbsoluteDurationValue;
  }
  /**
   * Setter for attemptAbsoluteDurationValue
   * @param {string} duration
   */
  set attemptAbsoluteDurationValue(duration) {
    if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".attemptAbsoluteDurationValue",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._attemptAbsoluteDurationValue = duration;
  }
  /**
   * Getter for attemptExperiencedDurationValue (actual calculated duration)
   * @return {string}
   */
  get attemptExperiencedDurationValue() {
    return this._attemptExperiencedDurationValue;
  }
  /**
   * Setter for attemptExperiencedDurationValue
   * @param {string} duration
   */
  set attemptExperiencedDurationValue(duration) {
    if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".attemptExperiencedDurationValue",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._attemptExperiencedDurationValue = duration;
  }
  /**
   * Getter for activityAbsoluteDurationValue (actual calculated duration)
   * @return {string}
   */
  get activityAbsoluteDurationValue() {
    return this._activityAbsoluteDurationValue;
  }
  /**
   * Setter for activityAbsoluteDurationValue
   * @param {string} duration
   */
  set activityAbsoluteDurationValue(duration) {
    if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".activityAbsoluteDurationValue",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._activityAbsoluteDurationValue = duration;
  }
  /**
   * Getter for activityExperiencedDurationValue (actual calculated duration)
   * @return {string}
   */
  get activityExperiencedDurationValue() {
    return this._activityExperiencedDurationValue;
  }
  /**
   * Setter for activityExperiencedDurationValue
   * @param {string} duration
   */
  set activityExperiencedDurationValue(duration) {
    if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".activityExperiencedDurationValue",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._activityExperiencedDurationValue = duration;
  }
  /**
   * Getter for activityStartTimestampUtc
   * @return {string | null}
   */
  get activityStartTimestampUtc() {
    return this._activityStartTimestampUtc;
  }
  /**
   * Setter for activityStartTimestampUtc
   * @param {string | null} timestamp
   */
  set activityStartTimestampUtc(timestamp) {
    this._activityStartTimestampUtc = timestamp;
  }
  /**
   * Getter for attemptStartTimestampUtc
   * @return {string | null}
   */
  get attemptStartTimestampUtc() {
    return this._attemptStartTimestampUtc;
  }
  /**
   * Setter for attemptStartTimestampUtc
   * @param {string | null} timestamp
   */
  set attemptStartTimestampUtc(timestamp) {
    this._attemptStartTimestampUtc = timestamp;
  }
  /**
   * Getter for activityEndedDate
   * @return {Date | null}
   */
  get activityEndedDate() {
    return this._activityEndedDate;
  }
  /**
   * Setter for activityEndedDate
   * @param {Date | null} date
   */
  set activityEndedDate(date) {
    this._activityEndedDate = date;
  }
  /**
   * Getter for sequencingControls
   * @return {SequencingControls}
   */
  get sequencingControls() {
    return this._sequencingControls;
  }
  /**
   * Setter for sequencingControls
   * @param {SequencingControls} sequencingControls
   */
  set sequencingControls(sequencingControls) {
    this._sequencingControls = sequencingControls;
  }
  /**
   * Getter for sequencingRules
   * @return {SequencingRules}
   */
  get sequencingRules() {
    return this._sequencingRules;
  }
  /**
   * Setter for sequencingRules
   * @param {SequencingRules} sequencingRules
   */
  set sequencingRules(sequencingRules) {
    this._sequencingRules = sequencingRules;
  }
  /**
   * Getter for rollupRules
   * @return {RollupRules}
   */
  get rollupRules() {
    return this._rollupRules;
  }
  /**
   * Setter for rollupRules
   * @param {RollupRules} rollupRules
   */
  set rollupRules(rollupRules) {
    this._rollupRules = rollupRules;
  }
  get rollupConsiderations() {
    return { ...this._rollupConsiderations };
  }
  set rollupConsiderations(config) {
    this._rollupConsiderations = { ...config };
  }
  applyRollupConsiderations(settings) {
    this._rollupConsiderations = {
      ...this._rollupConsiderations,
      ...settings
    };
  }
  /**
   * Individual rollup consideration getters/setters (RB.1.4.2)
   * These control when THIS activity is included in parent rollup
   */
  get requiredForSatisfied() {
    return this._rollupConsiderations.requiredForSatisfied;
  }
  set requiredForSatisfied(value) {
    this._rollupConsiderations.requiredForSatisfied = value;
  }
  get requiredForNotSatisfied() {
    return this._rollupConsiderations.requiredForNotSatisfied;
  }
  set requiredForNotSatisfied(value) {
    this._rollupConsiderations.requiredForNotSatisfied = value;
  }
  get requiredForCompleted() {
    return this._rollupConsiderations.requiredForCompleted;
  }
  set requiredForCompleted(value) {
    this._rollupConsiderations.requiredForCompleted = value;
  }
  get requiredForIncomplete() {
    return this._rollupConsiderations.requiredForIncomplete;
  }
  set requiredForIncomplete(value) {
    this._rollupConsiderations.requiredForIncomplete = value;
  }
  get wasSkipped() {
    return this._wasSkipped;
  }
  set wasSkipped(value) {
    this._wasSkipped = value;
  }
  get attemptProgressStatus() {
    return this._attemptProgressStatus;
  }
  set attemptProgressStatus(value) {
    this._attemptProgressStatus = value;
  }
  get wasAutoCompleted() {
    return this._wasAutoCompleted;
  }
  set wasAutoCompleted(value) {
    this._wasAutoCompleted = value;
  }
  get wasAutoSatisfied() {
    return this._wasAutoSatisfied;
  }
  set wasAutoSatisfied(value) {
    this._wasAutoSatisfied = value;
  }
  get completedByMeasure() {
    return this._completedByMeasure;
  }
  set completedByMeasure(value) {
    this._completedByMeasure = value;
  }
  get minProgressMeasure() {
    return this._minProgressMeasure;
  }
  set minProgressMeasure(value) {
    if (value < 0 || value > 1) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".minProgressMeasure",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._minProgressMeasure = value;
  }
  get progressWeight() {
    return this._progressWeight;
  }
  set progressWeight(value) {
    if (value < 0) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".progressWeight",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._progressWeight = value;
  }
  get attemptCompletionAmountStatus() {
    return this._attemptCompletionAmountStatus;
  }
  set attemptCompletionAmountStatus(value) {
    this._attemptCompletionAmountStatus = value;
  }
  /**
   * Getter for primary objective
   * @return {ActivityObjective | null}
   */
  get primaryObjective() {
    return this._primaryObjective;
  }
  /**
   * Setter for primary objective
   * @param {ActivityObjective | null} objective
   */
  set primaryObjective(objective) {
    this._primaryObjective = objective;
    if (this._primaryObjective) {
      this._primaryObjective.isPrimary = true;
      if (this._primaryObjective.minNormalizedMeasure !== null) {
        this._scaledPassingScore = this._primaryObjective.minNormalizedMeasure ?? this._scaledPassingScore;
      }
      this._primaryObjective.updateFromActivity(this);
    }
    this.syncPrimaryObjectiveCollection();
  }
  /**
   * Get additional objectives (excludes primary objective)
   * @return {ActivityObjective[]}
   */
  get objectives() {
    return this._objectives.filter((obj) => obj.id !== this._primaryObjective?.id);
  }
  /**
   * Replace objectives collection
   * @param {ActivityObjective[]} objectives
   */
  set objectives(objectives) {
    this._objectives = [...objectives];
    this.syncPrimaryObjectiveCollection();
  }
  /**
   * Add an objective
   * @param {ActivityObjective} objective
   */
  addObjective(objective) {
    if (!this._objectives.find((obj) => obj.id === objective.id)) {
      this._objectives.push(objective);
    }
  }
  /**
   * Ensure the primary objective is represented within the objectives collection.
   */
  syncPrimaryObjectiveCollection() {
    if (!this._primaryObjective) {
      this._objectives = this._objectives.filter((objective) => !objective.isPrimary);
      return;
    }
    const existingIndex = this._objectives.findIndex(
      (objective) => objective.id === this._primaryObjective?.id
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
  getObjectiveById(objectiveId) {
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
  getAllObjectives() {
    const objectives = [];
    if (this._primaryObjective) {
      objectives.push(this._primaryObjective);
    }
    const additionalObjectives = this._objectives.filter(
      (obj) => obj !== this._primaryObjective && obj.id !== this._primaryObjective?.id
    );
    return objectives.concat(additionalObjectives);
  }
  /**
   * Copy only the state that objective read maps can change during rule evaluation.
   * Tree links and rule definitions remain shared and read-only in this view.
   * @spec SCORM 2004 SN 4th Ed. SB.2.2 / SB.2.9 / SM.7 - speculative reads must not change live tracking or dirty flags.
   */
  createObjectiveEvaluationView() {
    const view = Object.assign(Object.create(Activity.prototype), this);
    const copyObjective = (objective) => Object.assign(Object.create(ActivityObjective.prototype), objective);
    view._primaryObjective = this._primaryObjective ? copyObjective(this._primaryObjective) : null;
    view._objectives = this._objectives.map(
      (objective) => objective === this._primaryObjective ? view._primaryObjective : copyObjective(objective)
    );
    return view;
  }
  updatePrimaryObjectiveFromActivity() {
    if (this._primaryObjective) {
      this._primaryObjective.updateFromActivity(this);
    }
  }
  isObjectiveDirty(property) {
    switch (property) {
      case "satisfiedStatus":
        return this._objectiveSatisfiedStatusDirty;
      case "normalizedMeasure":
        return this._objectiveNormalizedMeasureDirty;
      case "measureStatus":
        return this._objectiveMeasureStatusDirty;
    }
  }
  clearObjectiveDirty(property) {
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
  clearAllObjectiveDirty() {
    this._objectiveSatisfiedStatusDirty = false;
    this._objectiveNormalizedMeasureDirty = false;
    this._objectiveMeasureStatusDirty = false;
  }
  setPrimaryObjectiveState(satisfiedStatus, measureStatus, normalizedMeasure, progressMeasure, progressMeasureStatus, completionStatus, objectiveProgressStatus = true) {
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
    const retainEndedCompletion = !this.isActive && this.attemptCount > 0;
    this._completionStatus = this.completedByMeasure ? progressMeasureStatus ? progressMeasure >= this.minProgressMeasure ? CompletionStatus.COMPLETED : CompletionStatus.INCOMPLETE : retainEndedCompletion ? this._completionStatus : CompletionStatus.UNKNOWN : completionStatus;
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
  getObjectiveStateSnapshot() {
    const primarySnapshot = this._primaryObjective ? {
      id: this._primaryObjective.id,
      satisfiedStatus: this.objectiveSatisfiedStatus,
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
      minNormalizedMeasure: this._primaryObjective.minNormalizedMeasure
    } : null;
    const additionalSnapshots = this._objectives.map((objective) => ({
      id: objective.id,
      satisfiedStatus: objective.satisfiedStatus,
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
      completionStatus: objective.completionStatus,
      satisfiedByMeasure: objective.satisfiedByMeasure,
      minNormalizedMeasure: objective.minNormalizedMeasure
    }));
    return {
      primary: primarySnapshot,
      objectives: additionalSnapshots,
      activityCompletionStatus: this.completionStatus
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
  applyObjectiveStateSnapshot(snapshot) {
    if (snapshot.primary) {
      const primary = this.getObjectiveById(snapshot.primary.id);
      if (primary && primary.isPrimary) {
        const state = snapshot.primary;
        primary.objective.satisfiedByMeasure = state.satisfiedByMeasure ?? primary.objective.satisfiedByMeasure;
        primary.objective.minNormalizedMeasure = state.minNormalizedMeasure !== void 0 ? state.minNormalizedMeasure : primary.objective.minNormalizedMeasure;
        this.setPrimaryObjectiveState(
          state.satisfiedStatus,
          state.measureStatus,
          state.normalizedMeasure,
          state.progressMeasure,
          state.progressMeasureStatus,
          state.completionStatus,
          state.progressStatus
        );
        if (snapshot.activityCompletionStatus !== void 0) {
          this._completionStatus = snapshot.activityCompletionStatus;
          this._isCompleted = this._completionStatus === CompletionStatus.COMPLETED;
        }
        this.applyObjectiveScoreSnapshot(primary.objective, state);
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
        objective.minNormalizedMeasure = state.minNormalizedMeasure !== void 0 ? state.minNormalizedMeasure : objective.minNormalizedMeasure;
        objective.clearAllDirty();
      }
    }
  }
  /**
   * Restore known raw/min/max score fields from an objective state snapshot.
   *
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score known flags restore independently
   */
  applyObjectiveScoreSnapshot(objective, state) {
    const scoreState = {};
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
  getAvailableChildren() {
    if (this._children.length === 0) {
      return [];
    }
    if (this._processedChildren !== null) {
      return this._processedChildren;
    }
    return this._children;
  }
  /**
   * Set the processed children (called by SelectionRandomization)
   * @param {Activity[]} processedChildren
   */
  setProcessedChildren(processedChildren) {
    this._processedChildren = processedChildren;
  }
  /**
   * Reset processed children (used when configuration changes)
   */
  resetProcessedChildren() {
    this._processedChildren = null;
  }
  /**
   * Get whether this is a new attempt
   * @return {boolean}
   */
  get isNewAttempt() {
    return this._isNewAttempt;
  }
  /**
   * Set whether this is a new attempt
   * @param {boolean} isNewAttempt
   */
  set isNewAttempt(isNewAttempt) {
    this._isNewAttempt = isNewAttempt;
  }
  /**
   * Getter for launchData
   * @return {string}
   */
  get launchData() {
    return this._launchData;
  }
  /**
   * Setter for launchData
   * @param {string} launchData
   */
  set launchData(launchData) {
    this._launchData = launchData;
  }
  /**
   * Getter for credit
   * @return {string}
   */
  get credit() {
    return this._credit;
  }
  /**
   * Setter for credit
   * @param {string} credit
   */
  set credit(credit) {
    this._credit = credit;
  }
  /**
   * Getter for maxTimeAllowed
   * @return {string}
   */
  get maxTimeAllowed() {
    return this._maxTimeAllowed;
  }
  /**
   * Setter for maxTimeAllowed
   * @param {string} maxTimeAllowed
   */
  set maxTimeAllowed(maxTimeAllowed) {
    this._maxTimeAllowed = maxTimeAllowed;
  }
  /**
   * Getter for completionThreshold
   * @return {string}
   */
  get completionThreshold() {
    return this._completionThreshold;
  }
  /**
   * Setter for completionThreshold
   * @param {string} completionThreshold
   */
  set completionThreshold(completionThreshold) {
    this._completionThreshold = completionThreshold;
  }
  /**
   * Get suspension state for this activity and its descendants
   * Captures all state needed to restore activity tree after suspend/resume
   * @return {object} - Complete suspension state
   */
  getSuspensionState() {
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
      objectiveInfoAvailableInCurrentParentAttempt: this._objectiveInfoAvailableInCurrentParentAttempt,
      progressInfoAvailableInCurrentParentAttempt: this._progressInfoAvailableInCurrentParentAttempt,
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
      primaryObjective: this._primaryObjective ? {
        id: this._primaryObjective.id,
        satisfiedStatus: this._primaryObjective.satisfiedStatus,
        satisfiedStatusKnown: this._primaryObjective.satisfiedStatusKnown,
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
        mapInfo: this._primaryObjective.mapInfo
      } : null,
      objectives: this._objectives.map((obj) => ({
        id: obj.id,
        satisfiedStatus: obj.satisfiedStatus,
        satisfiedStatusKnown: obj.satisfiedStatusKnown,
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
        mapInfo: obj.mapInfo
      })),
      // Recursively save children state
      children: this._children.map((child) => child.getSuspensionState())
    };
  }
  /**
   * Restore suspension state for this activity and its descendants
   * Restores all state needed to resume from suspended state
   * @param {any} state - Suspension state to restore
   */
  restoreSuspensionState(state) {
    if (!state) return;
    this._isVisible = state.isVisible ?? this._isVisible;
    this._isActive = state.isActive ?? this._isActive;
    this._isSuspended = state.isSuspended ?? this._isSuspended;
    this._isCompleted = state.isCompleted ?? this._isCompleted;
    this._completionStatus = state.completionStatus ?? this._completionStatus;
    this._successStatus = state.successStatus ?? this._successStatus;
    this._attemptCount = state.attemptCount ?? this._attemptCount;
    this._objectiveInfoAvailableInCurrentParentAttempt = state.objectiveInfoAvailableInCurrentParentAttempt ?? this._objectiveInfoAvailableInCurrentParentAttempt;
    this._progressInfoAvailableInCurrentParentAttempt = state.progressInfoAvailableInCurrentParentAttempt ?? this._progressInfoAvailableInCurrentParentAttempt;
    this._attemptCompletionAmount = state.attemptCompletionAmount ?? this._attemptCompletionAmount;
    this._attemptAbsoluteDuration = state.attemptAbsoluteDuration ?? this._attemptAbsoluteDuration;
    this._attemptExperiencedDuration = state.attemptExperiencedDuration ?? this._attemptExperiencedDuration;
    this._activityAbsoluteDuration = state.activityAbsoluteDuration ?? this._activityAbsoluteDuration;
    this._activityExperiencedDuration = state.activityExperiencedDuration ?? this._activityExperiencedDuration;
    this._attemptAbsoluteDurationValue = state.attemptAbsoluteDurationValue ?? this._attemptAbsoluteDurationValue;
    this._attemptExperiencedDurationValue = state.attemptExperiencedDurationValue ?? this._attemptExperiencedDurationValue;
    this._activityAbsoluteDurationValue = state.activityAbsoluteDurationValue ?? this._activityAbsoluteDurationValue;
    this._activityExperiencedDurationValue = state.activityExperiencedDurationValue ?? this._activityExperiencedDurationValue;
    this._activityStartTimestampUtc = state.activityStartTimestampUtc ?? this._activityStartTimestampUtc;
    this._attemptStartTimestampUtc = state.attemptStartTimestampUtc ?? this._attemptStartTimestampUtc;
    this._objectiveSatisfiedStatus = state.objectiveSatisfiedStatus ?? this._objectiveSatisfiedStatus;
    this._objectiveSatisfiedStatusKnown = state.objectiveSatisfiedStatusKnown ?? this._objectiveSatisfiedStatusKnown;
    this._objectiveMeasureStatus = state.objectiveMeasureStatus ?? this._objectiveMeasureStatus;
    this._objectiveNormalizedMeasure = state.objectiveNormalizedMeasure ?? this._objectiveNormalizedMeasure;
    this._scaledPassingScore = state.scaledPassingScore ?? this._scaledPassingScore;
    this._progressMeasure = state.progressMeasure ?? this._progressMeasure;
    this._progressMeasureStatus = state.progressMeasureStatus ?? this._progressMeasureStatus;
    this._location = state.location ?? this._location;
    this._attemptAbsoluteStartTime = state.attemptAbsoluteStartTime ?? this._attemptAbsoluteStartTime;
    this._activityAttemptActive = state.activityAttemptActive ?? this._activityAttemptActive;
    this._isHiddenFromChoice = state.isHiddenFromChoice ?? this._isHiddenFromChoice;
    this._isAvailable = state.isAvailable ?? this._isAvailable;
    if (state.rollupConsiderations) {
      this._rollupConsiderations = { ...state.rollupConsiderations };
    }
    this._wasSkipped = state.wasSkipped ?? this._wasSkipped;
    this._attemptProgressStatus = state.attemptProgressStatus ?? this._attemptProgressStatus;
    this._wasAutoCompleted = state.wasAutoCompleted ?? this._wasAutoCompleted;
    this._wasAutoSatisfied = state.wasAutoSatisfied ?? this._wasAutoSatisfied;
    this._completedByMeasure = state.completedByMeasure ?? this._completedByMeasure;
    this._minProgressMeasure = state.minProgressMeasure ?? this._minProgressMeasure;
    this._progressWeight = state.progressWeight ?? this._progressWeight;
    this._attemptCompletionAmountStatus = state.attemptCompletionAmountStatus ?? this._attemptCompletionAmountStatus;
    this._isNewAttempt = state.isNewAttempt ?? this._isNewAttempt;
    if (state.selectionCountStatus !== void 0) {
      this._sequencingControls.selectionCountStatus = state.selectionCountStatus;
    }
    if (state.reorderChildren !== void 0) {
      this._sequencingControls.reorderChildren = state.reorderChildren;
    }
    if (state.processedChildren) {
      const childMap = new Map(this._children.map((c) => [c.id, c]));
      this._processedChildren = state.processedChildren.map((id) => childMap.get(id)).filter((c) => c !== void 0);
    } else {
      this._processedChildren = null;
    }
    if (state.primaryObjective && this._primaryObjective) {
      const objective = this._primaryObjective;
      const objectiveState = state.primaryObjective;
      objective.satisfiedStatus = objectiveState.satisfiedStatus ?? objective.satisfiedStatus;
      objective.satisfiedStatusKnown = objectiveState.satisfiedStatusKnown ?? objective.satisfiedStatusKnown;
      objective.measureStatus = objectiveState.measureStatus ?? objective.measureStatus;
      objective.normalizedMeasure = objectiveState.normalizedMeasure ?? objective.normalizedMeasure;
      objective.progressMeasure = objectiveState.progressMeasure ?? objective.progressMeasure;
      objective.progressMeasureStatus = objectiveState.progressMeasureStatus ?? objective.progressMeasureStatus;
      objective.completionStatus = objectiveState.completionStatus ?? objective.completionStatus;
      objective.progressStatus = objectiveState.progressStatus ?? objective.progressStatus;
      if (objectiveState.rawScore !== void 0) {
        objective.rawScore = objectiveState.rawScore;
        objective.rawScoreKnown = objectiveState.rawScoreKnown ?? objectiveState.rawScore !== "";
      }
      if (objectiveState.minScore !== void 0) {
        objective.minScore = objectiveState.minScore;
        objective.minScoreKnown = objectiveState.minScoreKnown ?? objectiveState.minScore !== "";
      }
      if (objectiveState.maxScore !== void 0) {
        objective.maxScore = objectiveState.maxScore;
        objective.maxScoreKnown = objectiveState.maxScoreKnown ?? objectiveState.maxScore !== "";
      }
      objective.clearAllDirty();
    }
    if (state.objectives) {
      for (const objState of state.objectives) {
        const objective = this._objectives.find((o) => o.id === objState.id);
        if (objective) {
          objective.satisfiedStatus = objState.satisfiedStatus ?? objective.satisfiedStatus;
          objective.satisfiedStatusKnown = objState.satisfiedStatusKnown ?? objective.satisfiedStatusKnown;
          objective.measureStatus = objState.measureStatus ?? objective.measureStatus;
          objective.normalizedMeasure = objState.normalizedMeasure ?? objective.normalizedMeasure;
          objective.progressMeasure = objState.progressMeasure ?? objective.progressMeasure;
          objective.progressMeasureStatus = objState.progressMeasureStatus ?? objective.progressMeasureStatus;
          objective.completionStatus = objState.completionStatus ?? objective.completionStatus;
          objective.progressStatus = objState.progressStatus ?? objective.progressStatus;
          if (objState.rawScore !== void 0) {
            objective.rawScore = objState.rawScore;
            objective.rawScoreKnown = objState.rawScoreKnown ?? objState.rawScore !== "";
          }
          if (objState.minScore !== void 0) {
            objective.minScore = objState.minScore;
            objective.minScoreKnown = objState.minScoreKnown ?? objState.minScore !== "";
          }
          if (objState.maxScore !== void 0) {
            objective.maxScore = objState.maxScore;
            objective.maxScoreKnown = objState.maxScoreKnown ?? objState.maxScore !== "";
          }
          objective.clearAllDirty();
        }
      }
    }
    if (state.children && Array.isArray(state.children)) {
      this.setChildOrder(state.children.map((childState) => childState.id));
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
  toJSON() {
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
      objectiveInfoAvailableInCurrentParentAttempt: this._objectiveInfoAvailableInCurrentParentAttempt,
      progressInfoAvailableInCurrentParentAttempt: this._progressInfoAvailableInCurrentParentAttempt,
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
      children: this._children.map((child) => child.toJSON())
    };
    this.jsonString = false;
    return result;
  }
  get auxiliaryResources() {
    return this._auxiliaryResources.map((resource) => ({ ...resource }));
  }
  /** SCORM 2004 shared-data bucket mappings for this activity. */
  get sharedDataMaps() {
    return this._sharedDataMaps.map((map) => ({ ...map }));
  }
  set sharedDataMaps(maps) {
    this._sharedDataMaps = (maps || []).filter((map) => map && typeof map.targetID === "string" && map.targetID.length > 0).map((map) => ({
      targetID: map.targetID,
      readSharedData: map.readSharedData,
      writeSharedData: map.writeSharedData
    }));
  }
  set auxiliaryResources(resources) {
    const sanitized = [];
    const seen = /* @__PURE__ */ new Set();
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
  addAuxiliaryResource(resource) {
    this.auxiliaryResources = [...this._auxiliaryResources, resource];
  }
  /**
   * Capture current rollup status for optimization comparison
   * Used by Overall Rollup Process (RB.1.5) to detect when status stops changing
   * @return {RollupStatusSnapshot} - Snapshot of current rollup-relevant status
   */
  captureRollupStatus() {
    return {
      measureStatus: this._objectiveMeasureStatus,
      normalizedMeasure: this._objectiveNormalizedMeasure,
      objectiveProgressStatus: this._objectiveSatisfiedStatusKnown,
      objectiveSatisfiedStatus: this._objectiveSatisfiedStatus,
      attemptProgressStatus: this._completionStatus !== CompletionStatus.UNKNOWN,
      attemptCompletionStatus: this._completionStatus === CompletionStatus.COMPLETED,
      attemptCompletionAmount: this._attemptCompletionAmount,
      attemptCompletionAmountStatus: this._attemptCompletionAmountStatus
    };
  }
  /**
   * Compare two rollup status snapshots for equality
   * Uses epsilon comparison for floating point normalizedMeasure
   * @param {RollupStatusSnapshot} prior - Previous status snapshot
   * @param {RollupStatusSnapshot} current - Current status snapshot
   * @return {boolean} - True if statuses are equal (no change), false if different
   */
  static compareRollupStatus(prior, current) {
    const EPSILON = 1e-4;
    return prior.measureStatus === current.measureStatus && Math.abs(prior.normalizedMeasure - current.normalizedMeasure) < EPSILON && prior.objectiveProgressStatus === current.objectiveProgressStatus && prior.objectiveSatisfiedStatus === current.objectiveSatisfiedStatus && prior.attemptProgressStatus === current.attemptProgressStatus && prior.attemptCompletionStatus === current.attemptCompletionStatus && prior.attemptCompletionAmount === current.attemptCompletionAmount && prior.attemptCompletionAmountStatus === current.attemptCompletionAmountStatus;
  }
  /**
   * Getter for hideLmsUi directives
   * @return {HideLmsUiItem[]}
   */
  get hideLmsUi() {
    return [...this._hideLmsUi];
  }
  /**
   * Setter for hideLmsUi directives
   * @param {HideLmsUiItem[]} hideLmsUi
   */
  set hideLmsUi(hideLmsUi) {
    const valid = new Set(HIDE_LMS_UI_TOKENS);
    const seen = /* @__PURE__ */ new Set();
    const sanitized = [];
    for (const directive of hideLmsUi) {
      if (valid.has(directive) && !seen.has(directive)) {
        seen.add(directive);
        sanitized.push(directive);
      }
    }
    this._hideLmsUi = sanitized;
  }
}

class RollupChildFilter {
  /**
   * Check Child For Rollup Subprocess
   * Determines if a child activity contributes to rollup based on its individual consideration settings
   * This implements the full SCORM 2004 RB.1.4.2 specification
   *
   * @spec SN Book: RB.1.4.2 (Check Child For Rollup Subprocess)
   * @param child - The child activity to check
   * @param rollupType - Type of rollup ("objective", "progress")
   * @param rollupAction - Specific rollup action (satisfied, notSatisfied, completed, incomplete)
   * @returns True if child contributes to rollup
   */
  checkChildForRollupSubprocess(child, rollupType, rollupAction) {
    if (child.sequencingControls.tracked === false) {
      return false;
    }
    let included = false;
    if (rollupType === "objective") {
      if (!child.sequencingControls.rollupObjectiveSatisfied) {
        return false;
      }
      included = true;
      const requiredForSatisfied = child.requiredForSatisfied;
      const requiredForNotSatisfied = child.requiredForNotSatisfied;
      if (rollupAction === "satisfied" && requiredForSatisfied === "ifNotSuspended" || rollupAction === "notSatisfied" && requiredForNotSatisfied === "ifNotSuspended") {
        if (!child.attemptProgressStatus || child.attemptCount > 0 && child.isSuspended) {
          included = false;
        }
      } else if (rollupAction === "satisfied" && requiredForSatisfied === "ifAttempted" || rollupAction === "notSatisfied" && requiredForNotSatisfied === "ifAttempted") {
        if (!child.attemptProgressStatus || child.attemptCount === 0) {
          included = false;
        }
      } else if (rollupAction === "satisfied" && requiredForSatisfied === "ifNotSkipped" || rollupAction === "notSatisfied" && requiredForNotSatisfied === "ifNotSkipped") {
        if (child.wasSkipped) {
          included = false;
        }
      }
    }
    if (rollupType === "progress") {
      if (!child.sequencingControls.rollupProgressCompletion) {
        return false;
      }
      included = true;
      const requiredForCompleted = child.requiredForCompleted;
      const requiredForIncomplete = child.requiredForIncomplete;
      if (rollupAction === "completed" && requiredForCompleted === "ifNotSuspended" || rollupAction === "incomplete" && requiredForIncomplete === "ifNotSuspended") {
        if (!child.attemptProgressStatus || child.attemptCount > 0 && child.isSuspended) {
          included = false;
        }
      } else if (rollupAction === "completed" && requiredForCompleted === "ifAttempted" || rollupAction === "incomplete" && requiredForIncomplete === "ifAttempted") {
        if (!child.attemptProgressStatus || child.attemptCount === 0) {
          included = false;
        }
      } else if (rollupAction === "completed" && requiredForCompleted === "ifNotSkipped" || rollupAction === "incomplete" && requiredForIncomplete === "ifNotSkipped") {
        if (child.wasSkipped) {
          included = false;
        }
      }
    }
    if (included && !child.isAvailable) {
      return false;
    }
    return included;
  }
  /**
   * Filter children based on rollup type and mode
   *
   * @param children - Child activities to filter
   * @param rollupType - Type of rollup ("objective" | "progress")
   * @param mode - Rollup action mode
   * @returns Filtered array of children that should contribute to rollup
   */
  filterChildrenForRequirement(children, rollupType, mode) {
    return children.filter((child) => this.shouldIncludeChildForRollup(child, rollupType, mode));
  }
  /**
   * Check if a specific child should be included in rollup
   *
   * @param child - Child activity to check
   * @param rollupType - Type of rollup ("objective" | "progress")
   * @param mode - Rollup action mode
   * @returns True if child should be included
   */
  shouldIncludeChildForRollup(child, rollupType, mode) {
    return this.checkChildForRollupSubprocess(child, rollupType, mode);
  }
  /**
   * Check if child is satisfied for rollup
   * Evaluates objective satisfaction status for the current parent attempt
   *
   * @param child - Child activity to check
   * @returns True if child is considered satisfied
   */
  isChildSatisfiedForRollup(child) {
    if (child.objectiveInfoAvailableInCurrentParentAttempt === false) {
      return false;
    }
    return child.objectiveSatisfiedStatus;
  }
  /**
   * Check if a child's objective satisfaction status is actually KNOWN, as opposed
   * to simply defaulting to "not satisfied" because the child was never attempted
   * in this parent attempt.
   *
   * `Activity.objectiveSatisfiedStatus` is a plain boolean that defaults to
   * `false`, so an untouched child and a child that has genuinely failed both
   * read as `false` from {@link isChildSatisfiedForRollup}. The default objective
   * rollup subprocess (RB.1.2.c) must not treat those two cases the same way -
   * an unknown child contributes no information, while a known-not-satisfied
   * child forces the parent to "not satisfied". `objectiveSatisfiedStatusKnown`
   * is the flag the rest of the codebase already treats as authoritative for
   * that distinction (see the identical known/not-known guard in
   * `SequencingStateManager.deserializeActivities`), so it is used here rather
   * than the raw boolean.
   *
   * @spec SN Book: RB.1.4.2 (Check Child For Rollup Subprocess)
   * @spec SN Book: RB.1.2.c (Objective Rollup Using Default) and RB.1.4 (Rollup
   * Rule Check: an unknown status must not evaluate True for either the "any not
   * satisfied" or "all satisfied" default checks)
   * @param child - Child activity to check
   * @returns True if the child's objective satisfaction status is known for this parent attempt
   */
  isChildObjectiveStatusKnownForRollup(child) {
    if (child.objectiveInfoAvailableInCurrentParentAttempt === false) {
      return false;
    }
    return child.objectiveSatisfiedStatusKnown;
  }
  /**
   * Check if child is completed for rollup
   * Evaluates completion status
   *
   * @param child - Child activity to check
   * @returns True if child is considered completed
   */
  isChildCompletedForRollup(child) {
    if (child.progressInfoAvailableInCurrentParentAttempt === false) {
      return false;
    }
    if (child.completionStatus === "completed" || child.isCompleted) {
      return true;
    }
    return false;
  }
  /**
   * Check if a child's completion status is actually KNOWN, as opposed to
   * defaulting to "incomplete" because the child was never attempted in this
   * parent attempt.
   *
   * Unlike objective satisfaction, `Activity.completionStatus` already has a
   * distinct `CompletionStatus.UNKNOWN` value, so "known" is simply "not
   * unknown" here - but that distinction is lost by
   * {@link isChildCompletedForRollup}, which folds "unknown" and "incomplete"
   * together into `false`. The default progress rollup subprocess (RB.1.3) must
   * not let an untouched sibling's unknown completion status masquerade as a
   * known "incomplete" that forces the parent incomplete.
   *
   * @spec SN Book: RB.1.4.2 (Check Child For Rollup Subprocess)
   * @spec SN Book: RB.1.3 (Activity Progress Rollup Using Default: completed if
   * all children completed, incomplete if any child incomplete - unknown does
   * not count as either) and RB.1.4 (Rollup Rule Check: unknown does not
   * evaluate True for "any")
   * @param child - Child activity to check
   * @returns True if the child's completion status is known for this parent attempt
   */
  isChildCompletionStatusKnownForRollup(child) {
    if (child.progressInfoAvailableInCurrentParentAttempt === false) {
      return false;
    }
    return child.completionStatus !== CompletionStatus.UNKNOWN;
  }
  /**
   * Get trackable children for rollup operations
   * Filters out activities with tracked=false from rollup calculations
   *
   * @param activity - The parent activity
   * @returns Array of trackable children
   */
  getTrackableChildren(activity) {
    return activity.children.filter((child) => child.sequencingControls.tracked !== false);
  }
}

class RollupRuleEvaluator {
  childFilter;
  now;
  getAttemptElapsedSeconds;
  /**
   * Create a new RollupRuleEvaluator
   *
   * @param childFilter - RollupChildFilter instance for filtering children
   * @param clock - Clock for time-based rollup conditions
   */
  constructor(childFilter, clock = {}) {
    this.childFilter = childFilter;
    this.now = clock.now || (() => /* @__PURE__ */ new Date());
    this.getAttemptElapsedSeconds = clock.getAttemptElapsedSeconds || null;
  }
  /**
   * Evaluate a rollup rule
   * Determines if a rollup rule applies to an activity based on its children
   *
   * @spec SN Book: RB.1.4 (Rollup Rule Check)
   * @param activity - The parent activity
   * @param rule - The rule to evaluate
   * @returns True if the rule applies
   */
  evaluateRollupRule(activity, rule) {
    const children = activity.getAvailableChildren();
    let contributingChildren = 0;
    let satisfiedCount = 0;
    let unknownCount = 0;
    for (const child of children) {
      let isIncluded = false;
      switch (rule.action) {
        case RollupActionType.SATISFIED:
          isIncluded = this.childFilter.checkChildForRollupSubprocess(
            child,
            "objective",
            "satisfied"
          );
          break;
        case RollupActionType.NOT_SATISFIED:
          isIncluded = this.childFilter.checkChildForRollupSubprocess(
            child,
            "objective",
            "notSatisfied"
          );
          break;
        case RollupActionType.COMPLETED:
          isIncluded = this.childFilter.checkChildForRollupSubprocess(
            child,
            "progress",
            "completed"
          );
          break;
        case RollupActionType.INCOMPLETE:
          isIncluded = this.childFilter.checkChildForRollupSubprocess(
            child,
            "progress",
            "incomplete"
          );
          break;
      }
      if (isIncluded) {
        contributingChildren++;
        const result = this.evaluateRollupConditionsThreeValued(child, rule);
        if (result === true) {
          satisfiedCount++;
        } else if (result === "unknown") {
          unknownCount++;
        }
      }
    }
    switch (rule.consideration) {
      case RollupConsiderationType.ALL:
        return contributingChildren > 0 && satisfiedCount === contributingChildren;
      case RollupConsiderationType.ANY:
        return satisfiedCount > 0;
      case RollupConsiderationType.NONE:
        return contributingChildren > 0 && satisfiedCount === 0 && unknownCount === 0;
      case RollupConsiderationType.AT_LEAST_COUNT:
        return contributingChildren > 0 && unknownCount < contributingChildren && satisfiedCount >= rule.minimumCount;
      case RollupConsiderationType.AT_LEAST_PERCENT: {
        const fraction = contributingChildren > 0 ? satisfiedCount / contributingChildren : 0;
        return contributingChildren > 0 && unknownCount < contributingChildren && fraction >= normalizeMinimumPercent(rule.minimumPercent);
      }
      default:
        return false;
    }
  }
  /**
   * Evaluate Rollup Conditions Subprocess
   * Evaluates if rollup rule conditions are met for a given activity
   *
   * @spec SN Book: RB.1.4.1 (Evaluate Rollup Conditions Subprocess)
   * @param child - The child activity to evaluate
   * @param rule - The rollup rule containing conditions to evaluate
   * @returns True if all conditions are met, false otherwise
   */
  evaluateRollupConditionsSubprocess(child, rule) {
    return this.evaluateRollupConditionsThreeValued(child, rule) === true;
  }
  /**
   * Combine conditions while preserving missing tracking information.
   * @spec SCORM 2004 4th Ed. SN RB.1.4.1
   */
  evaluateRollupConditionsThreeValued(child, rule) {
    if (rule.conditions.length === 0) {
      return true;
    }
    const results = rule.conditions.map(
      (condition) => condition.evaluateThreeValued(child, this.now, this.getAttemptElapsedSeconds)
    );
    return rule.conditionCombination === RollupConditionCombination.ALL ? kleeneAnd(results) : kleeneOr(results);
  }
  /**
   * Evaluate rules for a specific action type
   * Finds and evaluates all rules matching the specified action
   *
   * @param activity - The parent activity
   * @param rules - Array of rollup rules to evaluate
   * @param actionType - The action type to filter by
   * @returns True if any matching rule applies, false if none apply, null if no matching rules
   */
  evaluateRulesForAction(activity, rules, actionType) {
    const matchingRules = rules.filter((rule) => rule.action === actionType);
    if (matchingRules.length === 0) {
      return null;
    }
    for (const rule of matchingRules) {
      if (this.evaluateRollupRule(activity, rule)) {
        return true;
      }
    }
    return false;
  }
}

class MeasureRollupProcessor {
  /**
   * Create a new MeasureRollupProcessor
   *
   * @param _childFilter - Retained for constructor compatibility
   * @param _eventCallback - Retained for constructor compatibility
   */
  constructor(_childFilter, _eventCallback) {
  }
  /**
   * Measure Rollup Process
   * Rolls up objective measure (score) from children to parent
   * Uses each counted child's configured objective measure weight
   *
   * @spec SN Book: RB.1.1 (Measure Rollup Process)
   * @param activity - The parent activity
   */
  measureRollupProcess(activity) {
    const children = activity.getAvailableChildren();
    if (children.length === 0) {
      activity.objectiveMeasureStatus = false;
      return;
    }
    let counted = 0;
    let total = 0;
    let validData = false;
    for (const child of children) {
      if (child.sequencingControls.tracked === false) {
        continue;
      }
      const hasKnownMeasure = child.objectiveInfoAvailableInCurrentParentAttempt !== false && child.objectiveMeasureStatus && child.objectiveNormalizedMeasure !== null;
      const weight = child.sequencingControls.objectiveMeasureWeight;
      if (weight <= 0) {
        continue;
      }
      counted += weight;
      if (hasKnownMeasure) {
        total += weight * child.objectiveNormalizedMeasure;
        validData = true;
      }
    }
    if (!validData) {
      activity.objectiveMeasureStatus = false;
    } else if (counted > 0) {
      activity.objectiveNormalizedMeasure = total / counted;
      activity.objectiveMeasureStatus = true;
    } else {
      activity.objectiveMeasureStatus = false;
    }
  }
  /**
   * Completion Measure Rollup Process
   * Rolls up attemptCompletionAmount from children to parent using weighted averaging
   * 4th Edition Addition: Supports completion measure rollup for progress tracking
   *
   * @spec SN Book: RB.1.1.b (Completion Measure Rollup Process)
   * @param activity - The parent activity
   */
  completionMeasureRollupProcess(activity) {
    const children = activity.getAvailableChildren();
    if (children.length === 0) {
      return;
    }
    const trackedChildren = children.filter((child) => child.sequencingControls.tracked);
    const contributingChildren = trackedChildren.filter(
      (child) => child.progressInfoAvailableInCurrentParentAttempt !== false && child.attemptCompletionAmountStatus
    );
    if (contributingChildren.length === 0) {
      activity.attemptCompletionAmountStatus = false;
      return;
    }
    let totalWeightedMeasure = 0;
    let totalWeight = 0;
    for (const child of trackedChildren) {
      if (child.progressInfoAvailableInCurrentParentAttempt !== false && child.attemptCompletionAmountStatus) {
        totalWeightedMeasure += child.attemptCompletionAmount * child.progressWeight;
      }
      totalWeight += child.progressWeight;
    }
    if (totalWeight > 0) {
      activity.attemptCompletionAmount = totalWeightedMeasure / totalWeight;
      activity.attemptCompletionAmountStatus = true;
    }
  }
}

class ObjectiveRollupProcessor {
  childFilter;
  ruleEvaluator;
  eventCallback;
  /**
   * Create a new ObjectiveRollupProcessor
   *
   * @param childFilter - RollupChildFilter instance for filtering children
   * @param ruleEvaluator - RollupRuleEvaluator instance for evaluating rules
   * @param eventCallback - Optional callback for firing events
   */
  constructor(childFilter, ruleEvaluator, eventCallback) {
    this.childFilter = childFilter;
    this.ruleEvaluator = ruleEvaluator;
    this.eventCallback = eventCallback || null;
  }
  /**
   * Objective Rollup Process
   * Determines objective satisfaction status using rules, measure, or default
   *
   * @spec SN Book: RB.1.2 (Objective Rollup Process)
   * @param activity - The parent activity
   */
  objectiveRollupProcess(activity) {
    const rollupRules = activity.rollupRules;
    if (activity.primaryObjective?.satisfiedByMeasure) {
      const measureResult = this.objectiveRollupUsingMeasure(activity);
      if (measureResult === null) {
        activity.objectiveSatisfiedStatusKnown = false;
        activity.successStatus = SuccessStatus.UNKNOWN;
      } else {
        activity.objectiveSatisfiedStatus = measureResult;
      }
      this.syncPrimaryObjectiveFromActivity(activity);
      return;
    }
    const ruleResult = this.objectiveRollupUsingRules(activity, rollupRules.rules);
    if (ruleResult !== null) {
      activity.objectiveSatisfiedStatus = ruleResult;
      this.syncPrimaryObjectiveFromActivity(activity);
    }
    if (rollupRules.rules.some(
      (rule) => rule.action === RollupActionType.SATISFIED || rule.action === RollupActionType.NOT_SATISFIED
    )) {
      return;
    }
    const defaultResult = this.objectiveRollupUsingDefault(activity);
    if (defaultResult !== null) {
      activity.objectiveSatisfiedStatus = defaultResult;
      this.syncPrimaryObjectiveFromActivity(activity);
    }
  }
  /**
   * Objective Rollup Using Rules
   * Evaluates rollup rules to determine objective satisfaction
   *
   * @spec SN Book: RB.1.2.b (Objective Rollup Using Rules)
   * @param activity - The parent activity
   * @param rules - The rollup rules to evaluate
   * @returns True if satisfied, false if not, null if no rule applies
   */
  objectiveRollupUsingRules(activity, rules) {
    const satisfiedRules = rules.filter((rule) => rule.action === RollupActionType.SATISFIED);
    const notSatisfiedRules = rules.filter(
      (rule) => rule.action === RollupActionType.NOT_SATISFIED
    );
    for (const rule of satisfiedRules) {
      if (this.ruleEvaluator.evaluateRollupRule(activity, rule)) {
        return true;
      }
    }
    for (const rule of notSatisfiedRules) {
      if (this.ruleEvaluator.evaluateRollupRule(activity, rule)) {
        return false;
      }
    }
    return null;
  }
  /**
   * Objective Rollup Using Measure
   * Determines satisfaction based on objective measure vs passing score
   *
   * @spec SN Book: RB.1.2.a (Objective Rollup Using Measure)
   * @param activity - The parent activity
   * @returns True if satisfied, false if not, null if no measure
   */
  objectiveRollupUsingMeasure(activity) {
    const primaryObjective = activity.primaryObjective;
    if (!primaryObjective?.satisfiedByMeasure || !activity.objectiveMeasureStatus || activity.scaledPassingScore === null) {
      return null;
    }
    if (activity.isActive && !activity.rollupConsiderations.measureSatisfactionIfActive) {
      return null;
    }
    return activity.objectiveNormalizedMeasure >= activity.scaledPassingScore;
  }
  /**
   * Objective Rollup Using Default
   * For default rollup (no explicit rules), the "not satisfied" check uses the
   * children that pass requiredForNotSatisfied, and the "satisfied" check uses
   * the children that pass requiredForSatisfied.
   *
   * A contributing child's objective status may itself be unknown (e.g. it has
   * never been attempted in this parent attempt). Per RB.1.4 (Rollup Rule
   * Check), an unknown status must not evaluate True for either the "any not
   * satisfied" or the "all satisfied" check, so this returns `null` - "no
   * information" - rather than collapsing an unknown child into "not
   * satisfied".
   *
   * @spec SN Book: RB.1.2.c (Objective Rollup Using Default)
   * @spec SN Book: RB.1.4 (Rollup Rule Check: unknown does not evaluate True for
   * "any")
   * @spec SN Book: RB.1.4.2 (Check Child For Rollup Subprocess)
   * @param activity - The parent activity
   * @returns True if every child included for "satisfied" is known-satisfied,
   * otherwise false if any child included for "not satisfied" is
   * known-not-satisfied, otherwise null (no information to roll up)
   */
  objectiveRollupUsingDefault(activity) {
    const children = activity.getAvailableChildren();
    if (children.length === 0) {
      return null;
    }
    const notSatisfiedChildren = this.childFilter.filterChildrenForRequirement(
      children,
      "objective",
      "notSatisfied"
    );
    const satisfiedChildren = this.childFilter.filterChildrenForRequirement(
      children,
      "objective",
      "satisfied"
    );
    if (notSatisfiedChildren.length === 0 && satisfiedChildren.length === 0) {
      return null;
    }
    let result = null;
    if (notSatisfiedChildren.some(
      (child) => this.childFilter.isChildObjectiveStatusKnownForRollup(child) && !this.childFilter.isChildSatisfiedForRollup(child)
    )) {
      result = false;
    }
    if (satisfiedChildren.length > 0 && satisfiedChildren.every(
      (child) => this.childFilter.isChildObjectiveStatusKnownForRollup(child) && this.childFilter.isChildSatisfiedForRollup(child)
    )) {
      result = true;
    }
    return result;
  }
  /**
   * Sync primary objective status from activity properties
   * Ensures the primary objective reflects the activity's rollup-derived status
   *
   * Note: This method is intentionally public as it is used by other rollup
   * processors (e.g., ProgressRollupProcessor) to synchronize primary objective
   * state after modifying activity completion status.
   *
   * @param activity - The activity to sync
   */
  syncPrimaryObjectiveFromActivity(activity) {
    if (activity.primaryObjective) {
      activity.primaryObjective.satisfiedStatus = activity.objectiveSatisfiedStatus;
      activity.primaryObjective.satisfiedStatusKnown = activity.objectiveSatisfiedStatusKnown;
      activity.primaryObjective.measureStatus = activity.objectiveMeasureStatus;
      activity.primaryObjective.normalizedMeasure = activity.objectiveNormalizedMeasure;
      activity.primaryObjective.progressMeasure = activity.progressMeasure;
      activity.primaryObjective.progressMeasureStatus = activity.progressMeasureStatus;
      activity.primaryObjective.completionStatus = activity.completionStatus;
    }
  }
}

class ProgressRollupProcessor {
  childFilter;
  ruleEvaluator;
  objectiveProcessor;
  eventCallback;
  /**
   * Create a new ProgressRollupProcessor
   *
   * @param childFilter - RollupChildFilter instance for filtering children
   * @param ruleEvaluator - RollupRuleEvaluator instance for evaluating rules
   * @param objectiveProcessor - ObjectiveRollupProcessor for syncing objectives
   * @param eventCallback - Optional callback for firing events
   */
  constructor(childFilter, ruleEvaluator, objectiveProcessor, eventCallback) {
    this.childFilter = childFilter;
    this.ruleEvaluator = ruleEvaluator;
    this.objectiveProcessor = objectiveProcessor;
    this.eventCallback = eventCallback || null;
  }
  /**
   * Activity Progress Rollup Process
   * Determines activity completion status
   * Tries measure-based rollup first, then rules-based, then default
   *
   * @spec SN Book: RB.1.3 (Activity Progress Rollup Process)
   * @param activity - The parent activity
   */
  activityProgressRollupProcess(activity) {
    if (this.activityProgressRollupUsingMeasure(activity)) {
      return;
    }
    const rollupRules = activity.rollupRules;
    const completedRules = rollupRules.rules.filter(
      (rule) => rule.action === RollupActionType.COMPLETED
    );
    const incompleteRules = rollupRules.rules.filter(
      (rule) => rule.action === RollupActionType.INCOMPLETE
    );
    for (const rule of completedRules) {
      if (this.ruleEvaluator.evaluateRollupRule(activity, rule)) {
        activity.completionStatus = CompletionStatus.COMPLETED;
        this.objectiveProcessor.syncPrimaryObjectiveFromActivity(activity);
        return;
      }
    }
    for (const rule of incompleteRules) {
      if (this.ruleEvaluator.evaluateRollupRule(activity, rule)) {
        activity.completionStatus = CompletionStatus.INCOMPLETE;
        this.objectiveProcessor.syncPrimaryObjectiveFromActivity(activity);
        return;
      }
    }
    if (completedRules.length > 0 || incompleteRules.length > 0) {
      return;
    }
    const children = activity.getAvailableChildren();
    const incompleteChildren = children.filter(
      (child) => this.childFilter.checkChildForRollupSubprocess(child, "progress", "incomplete")
    );
    const completedChildren = children.filter(
      (child) => this.childFilter.checkChildForRollupSubprocess(child, "progress", "completed")
    );
    if (incompleteChildren.length === 0 && completedChildren.length === 0) {
      return;
    }
    let result = null;
    if (incompleteChildren.some(
      (child) => this.childFilter.isChildCompletionStatusKnownForRollup(child) && !this.childFilter.isChildCompletedForRollup(child)
    )) {
      result = CompletionStatus.INCOMPLETE;
    }
    if (completedChildren.length > 0 && completedChildren.every(
      (child) => this.childFilter.isChildCompletionStatusKnownForRollup(child) && this.childFilter.isChildCompletedForRollup(child)
    )) {
      result = CompletionStatus.COMPLETED;
    }
    if (result !== null) {
      activity.completionStatus = result;
      this.objectiveProcessor.syncPrimaryObjectiveFromActivity(activity);
    }
  }
  /**
   * Activity Progress Rollup Using Measure
   * Determines completion status using attemptCompletionAmount threshold comparison
   * 4th Edition Addition: Measure-based completion determination
   *
   * @spec SN Book: RB.1.3.a (Activity Progress Rollup Using Measure)
   * @param activity - The activity to evaluate
   * @returns True if measure-based evaluation was applied, false otherwise
   */
  activityProgressRollupUsingMeasure(activity) {
    if (!activity.completedByMeasure) {
      return false;
    }
    if (!activity.attemptCompletionAmountStatus) {
      activity.completionStatus = CompletionStatus.UNKNOWN;
      this.objectiveProcessor.syncPrimaryObjectiveFromActivity(activity);
      return true;
    }
    if (activity.attemptCompletionAmount >= activity.minProgressMeasure) {
      activity.completionStatus = CompletionStatus.COMPLETED;
    } else {
      activity.completionStatus = CompletionStatus.INCOMPLETE;
    }
    this.objectiveProcessor.syncPrimaryObjectiveFromActivity(activity);
    return true;
  }
}

class DurationRollupProcessor {
  eventCallback;
  /**
   * Create a new DurationRollupProcessor
   *
   * @param eventCallback - Optional callback for firing events
   */
  constructor(eventCallback) {
    this.eventCallback = eventCallback || null;
  }
  /**
   * Duration Rollup Process
   * Aggregates duration information from child activities to parent cluster
   * Called ALWAYS for cluster activities, even when other rollup is skipped due to optimization
   *
   * @spec SN Book: RB.1.4 (Duration Rollup Process)
   * @spec Reference: Overall Rollup Process [RB.1.5] - duration rollup happens before optimization check
   * @param activity - The parent cluster activity
   */
  durationRollupProcess(activity) {
    if (activity.children.length === 0) {
      return;
    }
    const children = activity.getAvailableChildren();
    if (children.length === 0) {
      return;
    }
    let earliestChildActivityStartTimestampUtc = null;
    let earliestChildAttemptStartTimestampUtc = null;
    let latestChildEndDate = null;
    let latestAttemptChildEndDate = null;
    let childrenActivityExperiencedDurationSeconds = 0;
    let childrenAttemptExperiencedDurationSeconds = 0;
    for (const child of children) {
      if (child.activityStartTimestampUtc) {
        if (!earliestChildActivityStartTimestampUtc || child.activityStartTimestampUtc < earliestChildActivityStartTimestampUtc) {
          earliestChildActivityStartTimestampUtc = child.activityStartTimestampUtc;
        }
      }
      if (child.activityEndedDate) {
        if (!latestChildEndDate || child.activityEndedDate > latestChildEndDate) {
          latestChildEndDate = child.activityEndedDate;
        }
      }
      const activityDuration = child.activityExperiencedDurationValue !== "PT0H0M0S" ? child.activityExperiencedDurationValue : child.activityExperiencedDuration;
      if (activityDuration && activityDuration !== "PT0H0M0S") {
        childrenActivityExperiencedDurationSeconds += getDurationAsSeconds(
          activityDuration,
          scorm2004_regex.CMITimespan
        );
      }
      const isChildInSameAttempt = !activity.attemptStartTimestampUtc || child.attemptStartTimestampUtc && child.attemptStartTimestampUtc >= activity.attemptStartTimestampUtc;
      if (isChildInSameAttempt) {
        if (child.attemptStartTimestampUtc) {
          if (!earliestChildAttemptStartTimestampUtc || child.attemptStartTimestampUtc < earliestChildAttemptStartTimestampUtc) {
            earliestChildAttemptStartTimestampUtc = child.attemptStartTimestampUtc;
          }
        }
        if (child.activityEndedDate) {
          if (!latestAttemptChildEndDate || child.activityEndedDate > latestAttemptChildEndDate) {
            latestAttemptChildEndDate = child.activityEndedDate;
          }
        }
        const attemptDuration = child.attemptExperiencedDurationValue !== "PT0H0M0S" ? child.attemptExperiencedDurationValue : child.attemptExperiencedDuration;
        if (attemptDuration && attemptDuration !== "PT0H0M0S") {
          childrenAttemptExperiencedDurationSeconds += getDurationAsSeconds(
            attemptDuration,
            scorm2004_regex.CMITimespan
          );
        }
      }
    }
    if (earliestChildActivityStartTimestampUtc !== null) {
      activity.activityStartTimestampUtc = earliestChildActivityStartTimestampUtc;
      if (!activity.attemptStartTimestampUtc && earliestChildAttemptStartTimestampUtc) {
        activity.attemptStartTimestampUtc = earliestChildAttemptStartTimestampUtc;
      }
      activity.activityEndedDate = latestChildEndDate;
      if (latestChildEndDate && activity.activityStartTimestampUtc) {
        const startDate = new Date(activity.activityStartTimestampUtc);
        const durationMs = latestChildEndDate.getTime() - startDate.getTime();
        const durationSeconds = Math.max(0, durationMs / 1e3);
        activity.activityAbsoluteDurationValue = getSecondsAsISODuration(durationSeconds);
      }
      if (latestAttemptChildEndDate && activity.attemptStartTimestampUtc) {
        const startDate = new Date(activity.attemptStartTimestampUtc);
        const durationMs = latestAttemptChildEndDate.getTime() - startDate.getTime();
        const durationSeconds = Math.max(0, durationMs / 1e3);
        activity.attemptAbsoluteDurationValue = getSecondsAsISODuration(durationSeconds);
      }
      activity.activityExperiencedDurationValue = getSecondsAsISODuration(
        childrenActivityExperiencedDurationSeconds
      );
      activity.attemptExperiencedDurationValue = getSecondsAsISODuration(
        childrenAttemptExperiencedDurationSeconds
      );
      this.eventCallback?.("duration_rollup_completed", {
        activityId: activity.id,
        activityAbsoluteDuration: activity.activityAbsoluteDurationValue,
        attemptAbsoluteDuration: activity.attemptAbsoluteDurationValue,
        activityExperiencedDuration: activity.activityExperiencedDurationValue,
        attemptExperiencedDuration: activity.attemptExperiencedDurationValue,
        childCount: children.length
      });
    }
  }
}

class GlobalObjectiveSynchronizer {
  eventCallback;
  /**
   * Create a new GlobalObjectiveSynchronizer
   *
   * @param eventCallback - Optional callback for firing events
   */
  constructor(eventCallback) {
    this.eventCallback = eventCallback || null;
  }
  /**
   * Process global objective mapping for shared objectives
   * Handles cross-activity objective synchronization and global state management
   *
   * IMPORTANT: Uses two-pass approach to ensure correct synchronization order:
   * 1. WRITE pass: All activities write their local state TO global objectives
   * 2. READ pass: All activities read FROM global objectives into local state
   *
   * This ensures that when activity A writes to a global and activity B reads from it,
   * B will see A's data regardless of tree traversal order.
   *
   * @param activity - The root activity to start processing from
   * @param globalObjectives - Global objective map
   */
  processGlobalObjectiveMapping(activity, globalObjectives) {
    try {
      this.eventCallback?.("global_objective_processing_started", {
        activityId: activity.id,
        globalObjectiveCount: globalObjectives.size
      });
      const allActivities = [];
      this.collectActivitiesRecursive(activity, allActivities);
      for (const act of allActivities) {
        this.syncGlobalObjectivesWritePhase(act, globalObjectives);
      }
      const changedActivities = [];
      for (const act of allActivities) {
        if (this.syncGlobalObjectivesReadPhase(act, globalObjectives)) {
          changedActivities.push(act);
        }
      }
      this.eventCallback?.("global_objective_processing_completed", {
        activityId: activity.id,
        processedObjectives: globalObjectives.size,
        changedActivityCount: changedActivities.length
      });
      return changedActivities;
    } catch (error) {
      this.eventCallback?.("global_objective_processing_error", {
        activityId: activity.id,
        error: error instanceof Error ? error.message : String(error)
      });
      return [];
    }
  }
  /**
   * Collect all activities in the tree recursively
   *
   * @param activity - Current activity
   * @param result - Array to collect activities into
   */
  collectActivitiesRecursive(activity, result) {
    result.push(activity);
    for (const child of activity.children) {
      this.collectActivitiesRecursive(child, result);
    }
  }
  /**
   * Write phase: Write local objective state TO global objectives
   *
   * @param activity - The activity to process
   * @param globalObjectives - Global objective map
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - write mapInfo transfers local objective state to global objectives
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score write maps
   */
  syncGlobalObjectivesWritePhase(activity, globalObjectives) {
    if (activity.isActive || !this.canWriteGlobalObjectives(activity)) {
      return;
    }
    const objectives = activity.getAllObjectives();
    for (const objective of objectives) {
      const dirtyFieldsToClear = /* @__PURE__ */ new Set();
      for (const mapInfo of objective.mapInfo) {
        const targetId = mapInfo.targetObjectiveID || objective.id;
        const globalObjective = this.ensureGlobalObjectiveEntry(
          globalObjectives,
          targetId,
          objective
        );
        if (mapInfo.writeSatisfiedStatus && this.hasKnownSatisfiedStatus(activity, objective) && objective.isDirty("satisfiedStatus")) {
          globalObjective.satisfiedStatus = objective.satisfiedStatus;
          globalObjective.satisfiedStatusKnown = true;
          dirtyFieldsToClear.add("satisfiedStatus");
        }
        if (mapInfo.writeNormalizedMeasure && objective.measureStatus && objective.isDirty("normalizedMeasure")) {
          globalObjective.normalizedMeasure = objective.normalizedMeasure;
          globalObjective.normalizedMeasureKnown = true;
          dirtyFieldsToClear.add("normalizedMeasure");
          if (mapInfo.writeSatisfiedStatus && objective.satisfiedByMeasure) {
            const threshold = objective.minNormalizedMeasure ?? 1;
            globalObjective.satisfiedStatus = objective.normalizedMeasure >= threshold;
            globalObjective.satisfiedStatusKnown = true;
            dirtyFieldsToClear.add("satisfiedStatus");
          }
        }
        if (mapInfo.writeCompletionStatus && objective.isDirty("completionStatus")) {
          globalObjective.completionStatus = objective.completionStatus;
          globalObjective.completionStatusKnown = objective.completionStatus !== CompletionStatus.UNKNOWN;
          dirtyFieldsToClear.add("completionStatus");
        }
        if (mapInfo.writeRawScore && objective.rawScoreKnown && objective.isDirty("rawScore")) {
          globalObjective.rawScore = objective.rawScore;
          globalObjective.rawScoreKnown = true;
          dirtyFieldsToClear.add("rawScore");
        }
        if (mapInfo.writeMinScore && objective.minScoreKnown && objective.isDirty("minScore")) {
          globalObjective.minScore = objective.minScore;
          globalObjective.minScoreKnown = true;
          dirtyFieldsToClear.add("minScore");
        }
        if (mapInfo.writeMaxScore && objective.maxScoreKnown && objective.isDirty("maxScore")) {
          globalObjective.maxScore = objective.maxScore;
          globalObjective.maxScoreKnown = true;
          dirtyFieldsToClear.add("maxScore");
        }
        if (mapInfo.writeProgressMeasure && objective.progressMeasureStatus && objective.isDirty("progressMeasure")) {
          globalObjective.progressMeasure = objective.progressMeasure;
          globalObjective.progressMeasureKnown = true;
          dirtyFieldsToClear.add("progressMeasure");
        }
        if (mapInfo.updateAttemptData) {
          this.updateActivityAttemptData(activity, globalObjective, objective);
        }
      }
      for (const property of dirtyFieldsToClear) {
        objective.clearDirty(property);
      }
    }
  }
  /**
   * Transfer the terminating activity's final local objective state to its
   * write-mapped globals. Unknown local state clears the corresponding global
   * status instead of leaving a value from the prior attempt visible.
   *
   * @spec SCORM 2004 SN 4th Ed. SM.7 Objective Map
   * @spec SCORM 2004 SN 4th Ed. TM.1.1 Objective Progress Information
   */
  syncTerminatedActivityWritePhase(activity, globalObjectives) {
    const writeTargets = {
      satisfiedStatus: /* @__PURE__ */ new Set(),
      normalizedMeasure: /* @__PURE__ */ new Set()
    };
    if (!this.canWriteGlobalObjectives(activity)) {
      return writeTargets;
    }
    for (const objective of activity.getAllObjectives()) {
      for (const mapInfo of objective.mapInfo) {
        const targetId = mapInfo.targetObjectiveID || objective.id;
        const globalObjective = this.ensureGlobalObjectiveEntry(
          globalObjectives,
          targetId,
          objective
        );
        if (mapInfo.writeSatisfiedStatus && !this.isMeasureSatisfactionDeferred(activity, objective)) {
          writeTargets.satisfiedStatus.add(targetId);
          if (this.hasKnownSatisfiedStatus(activity, objective)) {
            globalObjective.satisfiedStatus = objective.satisfiedStatus;
            globalObjective.satisfiedStatusKnown = true;
          } else {
            globalObjective.satisfiedStatus = false;
            globalObjective.satisfiedStatusKnown = false;
          }
          objective.clearDirty("satisfiedStatus");
        }
        if (mapInfo.writeNormalizedMeasure) {
          writeTargets.normalizedMeasure.add(targetId);
          if (objective.measureStatus) {
            globalObjective.normalizedMeasure = objective.normalizedMeasure;
            globalObjective.normalizedMeasureKnown = true;
          } else {
            globalObjective.normalizedMeasure = 0;
            globalObjective.normalizedMeasureKnown = false;
          }
          objective.clearDirty("normalizedMeasure");
        }
      }
    }
    return writeTargets;
  }
  /**
   * Read phase: Read FROM global objectives into local state
   *
   * @param activity - The activity to process
   * @param globalObjectives - Global objective map
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - read mapInfo transfers global objective state into the local view
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score read maps
   */
  syncGlobalObjectivesReadPhase(activity, globalObjectives) {
    return this.syncGlobalObjectivesReadPhaseInternal(activity, globalObjectives);
  }
  /**
   * Read mapped global state into a newly initialized activity attempt.
   *
   * A read/write map normally suppresses reads while its activity is active so an in-progress
   * attempt remains the source of the next write. During DB.2 delivery, however, the local
   * attempt has just been initialized and must receive its mapped global state before content
   * and sequencing inspect it.
   *
   * @spec SCORM 2004 SN 4th Ed. DB.2 and 3.10.3 Objective Map read timing
   */
  syncGlobalObjectivesDeliveryReadPhase(activity, globalObjectives) {
    return this.syncGlobalObjectivesReadPhaseInternal(activity, globalObjectives, void 0, true);
  }
  /**
   * Read only objective fields freshly written by a terminating descendant.
   *
   * Active write-mapped objectives normally suppress reads so a new attempt cannot revive its
   * predecessor's state. A descendant write is different: active ancestors need that new state
   * before their own post-condition rules are evaluated.
   *
   * @spec SCORM 2004 SN 4th Ed. SM.7 Objective Map write timing
   */
  syncFreshlyWrittenGlobalObjectivesReadPhase(activity, globalObjectives, writeTargets) {
    return this.syncGlobalObjectivesReadPhaseInternal(activity, globalObjectives, writeTargets);
  }
  syncGlobalObjectivesReadPhaseInternal(activity, globalObjectives, writeTargets, allowActiveWriteMappedRead = false) {
    const beforeStatus = activity.captureRollupStatus();
    const beforeObjectiveSatisfiedStatusKnown = activity.objectiveSatisfiedStatusKnown;
    const objectives = activity.getAllObjectives();
    for (const objective of objectives) {
      for (const mapInfo of objective.mapInfo) {
        const targetId = mapInfo.targetObjectiveID || objective.id;
        const freshlyWroteSatisfiedStatus = writeTargets?.satisfiedStatus.has(targetId) ?? false;
        const freshlyWroteNormalizedMeasure = writeTargets?.normalizedMeasure.has(targetId) ?? false;
        if (writeTargets && !freshlyWroteSatisfiedStatus && !freshlyWroteNormalizedMeasure) {
          continue;
        }
        const globalObjective = globalObjectives.get(targetId);
        if (!globalObjective) continue;
        const isPrimary = objective.isPrimary;
        const readState = GlobalObjectiveSynchronizer.getGlobalObjectiveReadState(
          activity,
          objective,
          mapInfo,
          globalObjective,
          writeTargets ? {
            restrictToFreshWrites: true,
            allowSatisfiedStatus: freshlyWroteSatisfiedStatus,
            allowNormalizedMeasure: freshlyWroteNormalizedMeasure
          } : allowActiveWriteMappedRead ? {
            restrictToFreshWrites: false,
            allowSatisfiedStatus: true,
            allowNormalizedMeasure: true
          } : void 0
        );
        this.applyGlobalObjectiveReadState(objective, readState);
        if (isPrimary) {
          objective.applyToActivity(activity);
        }
        this.eventCallback?.("objective_synchronized", {
          activityId: activity.id,
          objectiveId: objective.id,
          globalState: globalObjective,
          synchronizationTime: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    }
    return !Activity.compareRollupStatus(beforeStatus, activity.captureRollupStatus()) || beforeObjectiveSatisfiedStatusKnown !== activity.objectiveSatisfiedStatusKnown;
  }
  /**
   * Synchronize global objectives with activity-specific objectives
   * Combined read/write operation for backward compatibility
   *
   * @param activity - The activity to synchronize
   * @param globalObjectives - Global objective map
   */
  synchronizeGlobalObjectives(activity, globalObjectives) {
    const objectives = activity.getAllObjectives();
    for (const objective of objectives) {
      for (const mapInfo of objective.mapInfo) {
        const targetId = mapInfo.targetObjectiveID || objective.id;
        const globalObjective = this.ensureGlobalObjectiveEntry(
          globalObjectives,
          targetId,
          objective
        );
        this.syncObjectiveState(activity, objective, mapInfo, globalObjective);
      }
    }
  }
  /**
   * Synchronize objective state between local and global
   * Full sync operation with both read and write
   *
   * @param activity - The activity
   * @param objective - The objective to sync
   * @param mapInfo - Map info for this objective
   * @param globalObjective - The global objective
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - objective mapInfo read/write synchronization
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score mapInfo synchronization
   */
  syncObjectiveState(activity, objective, mapInfo, globalObjective) {
    try {
      const isPrimary = objective.isPrimary;
      const localObjective = this.getLocalObjectiveState(activity, objective, isPrimary);
      const readState = GlobalObjectiveSynchronizer.getGlobalObjectiveReadState(
        activity,
        objective,
        mapInfo,
        globalObjective
      );
      this.applyGlobalObjectiveReadState(objective, readState);
      if (objective.isPrimary) {
        objective.applyToActivity(activity);
      }
      if (this.canWriteGlobalObjectives(activity)) {
        if (mapInfo.writeSatisfiedStatus && this.hasKnownSatisfiedStatus(activity, objective)) {
          globalObjective.satisfiedStatus = objective.satisfiedStatus;
          globalObjective.satisfiedStatusKnown = true;
        }
        if (mapInfo.writeNormalizedMeasure && objective.measureStatus) {
          globalObjective.normalizedMeasure = objective.normalizedMeasure;
          globalObjective.normalizedMeasureKnown = true;
          if (mapInfo.writeSatisfiedStatus && objective.satisfiedByMeasure && !this.isMeasureSatisfactionDeferred(activity, objective)) {
            const threshold = objective.minNormalizedMeasure ?? 1;
            globalObjective.satisfiedStatus = objective.normalizedMeasure >= threshold;
            globalObjective.satisfiedStatusKnown = true;
          }
        }
        if (mapInfo.writeCompletionStatus && objective.completionStatus !== CompletionStatus.UNKNOWN) {
          globalObjective.completionStatus = objective.completionStatus;
          globalObjective.completionStatusKnown = true;
        }
        if (mapInfo.writeRawScore && objective.rawScoreKnown) {
          globalObjective.rawScore = objective.rawScore;
          globalObjective.rawScoreKnown = true;
        }
        if (mapInfo.writeMinScore && objective.minScoreKnown) {
          globalObjective.minScore = objective.minScore;
          globalObjective.minScoreKnown = true;
        }
        if (mapInfo.writeMaxScore && objective.maxScoreKnown) {
          globalObjective.maxScore = objective.maxScore;
          globalObjective.maxScoreKnown = true;
        }
        if (mapInfo.writeProgressMeasure && objective.progressMeasureStatus) {
          globalObjective.progressMeasure = objective.progressMeasure;
          globalObjective.progressMeasureKnown = true;
        }
        if (mapInfo.updateAttemptData) {
          this.updateActivityAttemptData(activity, globalObjective, objective);
        }
      }
      this.eventCallback?.("objective_synchronized", {
        activityId: activity.id,
        objectiveId: objective.id,
        localState: localObjective,
        globalState: globalObjective,
        synchronizationTime: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch (error) {
      this.eventCallback?.("objective_sync_error", {
        activityId: activity.id,
        objectiveId: objective.id,
        error: error instanceof Error ? error.message : String(error),
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
  }
  /**
   * Project a global objective through one local objective's read mapInfo.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - read maps provide access to mapped global objective fields
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score read maps are independent fields
   */
  static getGlobalObjectiveReadState(activity, objective, mapInfo, globalObjective, options) {
    const readState = {};
    const suppressSatisfiedRead = activity.isActive && mapInfo.writeSatisfiedStatus && !options?.allowSatisfiedStatus;
    const suppressMeasureRead = activity.isActive && mapInfo.writeNormalizedMeasure && !options?.allowNormalizedMeasure;
    if (mapInfo.readSatisfiedStatus && (!options?.restrictToFreshWrites || options.allowSatisfiedStatus) && !suppressSatisfiedRead && !objective.satisfiedByMeasure) {
      readState.satisfiedStatusKnown = globalObjective.satisfiedStatusKnown;
      if (globalObjective.satisfiedStatusKnown) {
        readState.satisfiedStatus = globalObjective.satisfiedStatus;
      }
    }
    if (mapInfo.readNormalizedMeasure && (!options?.restrictToFreshWrites || options.allowNormalizedMeasure) && !suppressMeasureRead) {
      readState.normalizedMeasureKnown = globalObjective.normalizedMeasureKnown;
      if (globalObjective.normalizedMeasureKnown) {
        readState.normalizedMeasure = globalObjective.normalizedMeasure;
      }
      if (objective.satisfiedByMeasure) {
        readState.satisfiedStatusKnown = globalObjective.normalizedMeasureKnown;
        if (globalObjective.normalizedMeasureKnown) {
          const threshold = objective.minNormalizedMeasure ?? 1;
          readState.satisfiedStatus = globalObjective.normalizedMeasure >= threshold;
        }
      }
    }
    if (!options?.restrictToFreshWrites && mapInfo.readCompletionStatus && globalObjective.completionStatusKnown) {
      readState.completionStatus = globalObjective.completionStatus;
    }
    if (!options?.restrictToFreshWrites && mapInfo.readProgressMeasure) {
      readState.progressMeasureKnown = globalObjective.progressMeasureKnown;
      if (globalObjective.progressMeasureKnown) {
        readState.progressMeasure = globalObjective.progressMeasure;
      }
    }
    if (!options?.restrictToFreshWrites && mapInfo.readRawScore && globalObjective.rawScoreKnown) {
      readState.rawScore = globalObjective.rawScore;
    }
    if (!options?.restrictToFreshWrites && mapInfo.readMinScore && globalObjective.minScoreKnown) {
      readState.minScore = globalObjective.minScore;
    }
    if (!options?.restrictToFreshWrites && mapInfo.readMaxScore && globalObjective.maxScoreKnown) {
      readState.maxScore = globalObjective.maxScore;
    }
    return readState;
  }
  /**
   * Apply read-mapped state to an objective without marking those fields dirty.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - read maps are access to global state, not local writes
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score read maps do not imply score writes
   */
  applyGlobalObjectiveReadState(objective, readState) {
    objective.applyReadMappedState(readState);
  }
  /**
   * Ensure global objective entry exists
   *
   * @param globalObjectives - Global objectives map
   * @param targetId - Target objective ID
   * @param objective - Source objective
   * @returns The global objective entry
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - global objective entries hold mapped objective state
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - global entries hold score-map state
   */
  ensureGlobalObjectiveEntry(globalObjectives, targetId, objective) {
    if (!globalObjectives.has(targetId)) {
      globalObjectives.set(targetId, {
        id: targetId,
        satisfiedStatus: false,
        satisfiedStatusKnown: false,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        // @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score fields
        // remain unknown until their corresponding write map explicitly writes them.
        rawScore: "",
        rawScoreKnown: false,
        minScore: "",
        minScoreKnown: false,
        maxScore: "",
        maxScoreKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: objective.satisfiedByMeasure,
        minNormalizedMeasure: objective.minNormalizedMeasure
      });
    }
    return globalObjectives.get(targetId);
  }
  /**
   * Create default map info for an objective
   * Default map info should only WRITE to global objectives, not READ
   * Reading should only happen when explicitly configured via mapInfo
   * This prevents unintended overwrites of RTE-transferred data
   *
   * @param objective - The objective to create default map info for
   * @returns Default map info
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - mapInfo defaults are applied before objective synchronization
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score maps require explicit read/write flags
   */
  createDefaultMapInfo(objective) {
    return {
      targetObjectiveID: objective.id,
      readSatisfiedStatus: false,
      writeSatisfiedStatus: true,
      readNormalizedMeasure: false,
      writeNormalizedMeasure: true,
      readCompletionStatus: false,
      writeCompletionStatus: true,
      readProgressMeasure: false,
      writeProgressMeasure: true,
      readRawScore: false,
      writeRawScore: false,
      readMinScore: false,
      writeMinScore: false,
      readMaxScore: false,
      writeMaxScore: false,
      updateAttemptData: objective.isPrimary
    };
  }
  isMeasureSatisfactionDeferred(activity, objective) {
    return objective.satisfiedByMeasure && activity.isActive && !activity.rollupConsiderations.measureSatisfactionIfActive;
  }
  /**
   * Return whether the local objective has known satisfaction state to write.
   *
   * @spec SCORM 2004 4th Ed. SN 4.2.1 Tracking Model - Objective Progress
   * Status identifies whether Objective Satisfied Status is known; Objective
   * Measure Status is independent measure knowledge.
   */
  hasKnownSatisfiedStatus(activity, objective) {
    if (this.isMeasureSatisfactionDeferred(activity, objective)) {
      return false;
    }
    if (objective.satisfiedByMeasure) {
      return objective.measureStatus;
    }
    return objective.progressStatus || objective.satisfiedStatusKnown;
  }
  /**
   * Return whether this activity is allowed to write tracked state to globals.
   *
   * @spec SCORM 2004 4th Ed. SN 3.13.1 Tracked - when False, the LMS
   * "does not initialize, manage or access any tracking status information".
   */
  canWriteGlobalObjectives(activity) {
    return activity.sequencingControls.tracked !== false;
  }
  /**
   * Get local objective state
   *
   * @param activity - The activity
   * @param objective - The objective
   * @param isPrimary - Whether this is the primary objective
   * @returns Local objective state
   *
   * @spec SCORM 2004 4th Ed. SN 3.10 Objective Description - local objective state used for synchronization
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - local score fields are part of mapped objective state
   */
  getLocalObjectiveState(activity, objective, isPrimary) {
    if (isPrimary) {
      return {
        id: objective.id,
        satisfiedStatus: activity.objectiveSatisfiedStatus,
        measureStatus: activity.objectiveMeasureStatus,
        normalizedMeasure: activity.objectiveNormalizedMeasure,
        rawScore: objective.rawScore,
        rawScoreKnown: objective.rawScoreKnown,
        minScore: objective.minScore,
        minScoreKnown: objective.minScoreKnown,
        maxScore: objective.maxScore,
        maxScoreKnown: objective.maxScoreKnown,
        progressMeasure: activity.progressMeasure,
        progressMeasureStatus: activity.progressMeasureStatus,
        completionStatus: activity.completionStatus,
        scaledPassingScore: activity.scaledPassingScore
      };
    }
    return {
      id: objective.id,
      satisfiedStatus: objective.satisfiedStatus,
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
      completionStatus: objective.completionStatus,
      scaledPassingScore: objective.minNormalizedMeasure
    };
  }
  /**
   * Update activity attempt data based on global objective state
   *
   * @param activity - The activity to update
   * @param globalObjective - Global objective state
   * @param objective - The local objective
   */
  updateActivityAttemptData(activity, globalObjective, objective) {
    try {
      if (!objective.isPrimary && !globalObjective.updateAttemptData) {
        return;
      }
      const hasCompletionRollupRules = activity.rollupRules.rules.some(
        (rule) => rule.action === "completed" || rule.action === "incomplete"
      );
      if (globalObjective.satisfiedStatusKnown && globalObjective.satisfiedStatus) {
        if (!hasCompletionRollupRules && !activity.sequencingControls.completionSetByContent && !activity.attemptProgressStatus && (activity.completionStatus === CompletionStatus.UNKNOWN || activity.completionStatus === CompletionStatus.INCOMPLETE)) {
          activity.completionStatus = CompletionStatus.COMPLETED;
        }
        if (activity.successStatus === "unknown") {
          activity.successStatus = "passed";
        }
      }
      if (globalObjective.attemptCount && globalObjective.attemptCount > activity.attemptCount) {
        activity.attemptCount = globalObjective.attemptCount;
      }
      if (globalObjective.progressMeasureKnown && globalObjective.progressMeasure !== void 0) {
        activity.attemptCompletionAmount = globalObjective.progressMeasure;
      }
      if (globalObjective.attemptAbsoluteDuration) {
        activity.attemptAbsoluteDuration = globalObjective.attemptAbsoluteDuration;
      }
      if (globalObjective.attemptExperiencedDuration) {
        activity.attemptExperiencedDuration = globalObjective.attemptExperiencedDuration;
      }
      if (globalObjective.activityAbsoluteDuration) {
        activity.activityAbsoluteDuration = globalObjective.activityAbsoluteDuration;
      }
      if (globalObjective.activityExperiencedDuration) {
        activity.activityExperiencedDuration = globalObjective.activityExperiencedDuration;
      }
      if (globalObjective.location !== void 0) {
        activity.location = globalObjective.location;
      }
      if (globalObjective.suspendData !== void 0) {
        activity.isSuspended = globalObjective.suspendData.length > 0;
      }
    } catch (error) {
      this.eventCallback?.("attempt_data_update_error", {
        activityId: activity.id,
        error: error instanceof Error ? error.message : String(error),
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
  }
}

class RollupStateValidator {
  rollupStateLog = [];
  childFilter;
  eventCallback;
  /**
   * Create a new RollupStateValidator
   *
   * @param childFilter - RollupChildFilter instance for filtering children
   * @param eventCallback - Optional callback for firing events
   */
  constructor(childFilter, eventCallback) {
    this.childFilter = childFilter;
    this.eventCallback = eventCallback || null;
  }
  /**
   * Validate rollup state consistency across the activity tree
   * Ensures that rollup states are consistent and valid before processing
   *
   * @param rootActivity - The root activity to validate from
   * @returns True if state is consistent, false otherwise
   */
  validateRollupStateConsistency(rootActivity) {
    try {
      this.eventCallback?.("rollup_validation_started", {
        activityId: rootActivity.id,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
      const inconsistencies = [];
      this.validateActivityRollupState(rootActivity, inconsistencies);
      if (inconsistencies.length > 0) {
        this.eventCallback?.("rollup_state_inconsistencies", {
          activityId: rootActivity.id,
          inconsistencies,
          count: inconsistencies.length
        });
        return false;
      }
      this.eventCallback?.("rollup_validation_completed", {
        activityId: rootActivity.id,
        result: "consistent"
      });
      return true;
    } catch (error) {
      this.eventCallback?.("rollup_validation_error", {
        activityId: rootActivity.id,
        error: error instanceof Error ? error.message : String(error)
      });
      return false;
    }
  }
  /**
   * Validate rollup state for a single activity
   *
   * @param activity - The activity to validate
   * @param inconsistencies - Array to collect inconsistencies into
   */
  validateActivityRollupState(activity, inconsistencies) {
    const activityId = activity.id;
    if (activity.objectiveMeasureStatus && activity.objectiveNormalizedMeasure === null) {
      inconsistencies.push(
        `Activity ${activityId}: measure status true but normalized measure is null`
      );
    }
    if (activity.primaryObjective?.satisfiedByMeasure === true && activity.objectiveMeasureStatus && activity.scaledPassingScore !== null && activity.successStatus !== "unknown") {
      const expectedSatisfied = activity.objectiveNormalizedMeasure >= activity.scaledPassingScore;
      if (activity.objectiveSatisfiedStatus !== expectedSatisfied) {
        inconsistencies.push(
          `Activity ${activityId}: satisfaction status inconsistent with measure`
        );
      }
    }
    const controls = activity.sequencingControls;
    const children = activity.getAvailableChildren();
    if (children.length > 0 && controls.rollupObjectiveSatisfied) {
      const satisfiedChildren = children.filter(
        (child) => this.childFilter.checkChildForRollupSubprocess(child, "objective", "satisfied") && this.childFilter.isChildSatisfiedForRollup(child)
      );
      const notSatisfiedChildren = children.filter(
        (child) => this.childFilter.checkChildForRollupSubprocess(child, "objective", "notSatisfied") && !this.childFilter.isChildSatisfiedForRollup(child)
      );
      if (satisfiedChildren.length > 0 && notSatisfiedChildren.length === 0) {
        if (activity.objectiveSatisfiedStatus === false && activity.rollupRules.rules.length === 0) {
          inconsistencies.push(
            `Activity ${activityId}: all children satisfied but parent is not satisfied (no rollup rules to override)`
          );
        }
      }
    }
    if (children.length > 0 && controls.rollupProgressCompletion) {
      const completedChildren = children.filter(
        (child) => this.childFilter.checkChildForRollupSubprocess(child, "progress", "completed") && this.childFilter.isChildCompletedForRollup(child)
      );
      const incompleteChildren = children.filter(
        (child) => this.childFilter.checkChildForRollupSubprocess(child, "progress", "incomplete") && !this.childFilter.isChildCompletedForRollup(child)
      );
      if (completedChildren.length > 0 && incompleteChildren.length === 0) {
        if (activity.completionStatus !== "completed" && activity.rollupRules.rules.length === 0) {
          inconsistencies.push(
            `Activity ${activityId}: all children completed but parent is incomplete (no rollup rules to override)`
          );
        }
      }
    }
    for (const child of children) {
      this.validateActivityRollupState(child, inconsistencies);
    }
    this.rollupStateLog.push({
      activity: activityId,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      state: {
        measureStatus: activity.objectiveMeasureStatus,
        measure: activity.objectiveNormalizedMeasure,
        satisfiedStatus: activity.objectiveSatisfiedStatus,
        completionStatus: activity.completionStatus
      }
    });
  }
  /**
   * Get rollup state log
   *
   * @returns Array of rollup state log entries
   */
  getRollupStateLog() {
    return [...this.rollupStateLog];
  }
  /**
   * Clear rollup state log
   */
  clearRollupStateLog() {
    this.rollupStateLog = [];
  }
}

class RollupProcess {
  /**
   * Capability flag for hosts that supported older rollup behavior with a compatibility layer.
   * Rollup contribution controls belong to an activity as a child of its parent; they do not gate
   * calculation of the activity's own rolled-up state.
   */
  childContributionControlsApplyToParent = true;
  childFilter;
  ruleEvaluator;
  measureProcessor;
  objectiveProcessor;
  progressProcessor;
  durationProcessor;
  globalObjectiveSynchronizer;
  stateValidator;
  eventCallback;
  /**
   * Create a new RollupProcess orchestrator
   *
   * @param eventCallback - Optional callback for firing events
   * @param clock - Clock for time-based rollup conditions; pass the sequencing
   *   process's `now` and `getAttemptElapsedSeconds` so rollup and sequencing rules agree
   */
  constructor(eventCallback, clock = {}) {
    this.eventCallback = eventCallback || null;
    this.childFilter = new RollupChildFilter();
    this.ruleEvaluator = new RollupRuleEvaluator(this.childFilter, clock);
    this.measureProcessor = new MeasureRollupProcessor(this.childFilter, eventCallback);
    this.objectiveProcessor = new ObjectiveRollupProcessor(
      this.childFilter,
      this.ruleEvaluator,
      eventCallback
    );
    this.progressProcessor = new ProgressRollupProcessor(
      this.childFilter,
      this.ruleEvaluator,
      this.objectiveProcessor,
      eventCallback
    );
    this.durationProcessor = new DurationRollupProcessor(eventCallback);
    this.globalObjectiveSynchronizer = new GlobalObjectiveSynchronizer(eventCallback);
    this.stateValidator = new RollupStateValidator(this.childFilter, eventCallback);
  }
  /**
   * Roll up one activity without duration rollup, ancestor traversal or global reads.
   * @spec SCORM 2004 SN 4th Ed. RB.1.1 to RB.1.3
   */
  rollupActivity(activity) {
    if (activity.children.length > 0) {
      this.measureProcessor.measureRollupProcess(activity);
      this.measureProcessor.completionMeasureRollupProcess(activity);
    }
    this.objectiveProcessor.objectiveRollupProcess(activity);
    this.progressProcessor.activityProgressRollupProcess(activity);
  }
  /**
   * Overall Rollup Process
   * Performs rollup from a given activity up through its ancestors
   * OPTIMIZATION: Stops propagating rollup when status stops changing (SCORM 2004 4.6.1)
   *
   * @spec SN Book: RB.1.5 (Overall Rollup Process)
   * @param activity - The activity to start rollup from
   * @param globalObjectives - Shared global objectives
   * @param includeActivity - Start with the activity itself instead of its parent
   * @returns Array of activities that had status changes
   */
  overallRollupProcess(activity, globalObjectives, includeActivity = false) {
    const affectedActivities = [];
    let currentActivity = includeActivity ? activity : activity.parent;
    let onlyDurationRollup = false;
    let isFirst = true;
    while (currentActivity) {
      if (currentActivity.children.length > 0) {
        this.durationProcessor.durationRollupProcess(currentActivity);
      }
      if (!onlyDurationRollup) {
        const beforeStatus = currentActivity.captureRollupStatus();
        this.rollupActivity(currentActivity);
        if (globalObjectives) {
          this.globalObjectiveSynchronizer.syncGlobalObjectivesReadPhase(
            currentActivity,
            globalObjectives
          );
        }
        const afterStatus = currentActivity.captureRollupStatus();
        if (!isFirst) {
          const changed = !Activity.compareRollupStatus(beforeStatus, afterStatus);
          if (!changed) {
            this.eventCallback?.("rollup_optimization_activated", {
              activityId: currentActivity.id,
              depth: affectedActivities.length
            });
            onlyDurationRollup = true;
          }
        }
        if (isFirst || !Activity.compareRollupStatus(beforeStatus, afterStatus)) {
          affectedActivities.push(currentActivity);
        }
      }
      currentActivity = currentActivity.parent;
      isFirst = false;
    }
    return affectedActivities;
  }
  // ============================================================================
  // Public API Methods - Delegate to specialized processors
  // ============================================================================
  /**
   * Validate rollup state consistency across the activity tree
   *
   * @param rootActivity - The root activity to validate from
   * @returns True if state is consistent, false otherwise
   */
  validateRollupStateConsistency(rootActivity) {
    return this.stateValidator.validateRollupStateConsistency(rootActivity);
  }
  /**
   * Process global objective mapping for shared objectives
   *
   * @param activity - The root activity to start processing from
   * @param globalObjectives - Global objective map
   */
  processGlobalObjectiveMapping(activity, globalObjectives) {
    const changedActivities = this.globalObjectiveSynchronizer.processGlobalObjectiveMapping(
      activity,
      globalObjectives
    );
    const rolledUpParents = /* @__PURE__ */ new Set();
    const activityDepth = (candidate) => {
      let depth = 0;
      let parent = candidate.parent;
      while (parent) {
        depth += 1;
        parent = parent.parent;
      }
      return depth;
    };
    changedActivities.sort((left, right) => activityDepth(right) - activityDepth(left));
    for (const changedActivity of changedActivities) {
      if (!changedActivity.sequencingControls.tracked) {
        continue;
      }
      this.globalObjectiveSynchronizer.syncGlobalObjectivesReadPhase(
        changedActivity,
        globalObjectives
      );
      const parent = changedActivity.parent;
      if (parent && !rolledUpParents.has(parent)) {
        this.overallRollupProcess(changedActivity, globalObjectives);
        rolledUpParents.add(parent);
      }
    }
  }
  /**
   * Write the final objective status for one terminating activity before the
   * tree-wide read phase runs.
   *
   * @spec SCORM 2004 SN 4th Ed. SM.7 Objective Map write timing
   */
  syncTerminatedActivityObjectives(activity, globalObjectives) {
    return this.globalObjectiveSynchronizer.syncTerminatedActivityWritePhase(
      activity,
      globalObjectives
    );
  }
  /**
   * Restore an activity's read-mapped objective state after new-attempt initialization.
   *
   * DB.2 initializes attempt-scoped local objectives, while objective maps remain available
   * across activities. Reapply the read phase before sequencing rules and navigation validity
   * inspect the delivered attempt.
   *
   * @spec SCORM 2004 SN 4th Ed. DB.2 and 3.10.3 Objective Map read timing
   */
  syncActivityObjectivesFromGlobals(activity, globalObjectives) {
    return this.globalObjectiveSynchronizer.syncGlobalObjectivesDeliveryReadPhase(
      activity,
      globalObjectives
    );
  }
  /**
   * Apply a terminating descendant's fresh objective writes to an active ancestor.
   *
   * @spec SCORM 2004 SN 4th Ed. SM.7 Objective Map write timing
   */
  syncFreshlyWrittenObjectivesToActiveAncestor(activity, globalObjectives, writeTargets) {
    return this.globalObjectiveSynchronizer.syncFreshlyWrittenGlobalObjectivesReadPhase(
      activity,
      globalObjectives,
      writeTargets
    );
  }
  // ============================================================================
  // Accessor methods for individual processors (for advanced use cases)
  // ============================================================================
  /**
   * Get the child filter processor
   */
  getChildFilter() {
    return this.childFilter;
  }
  /**
   * Get the rule evaluator processor
   */
  getRuleEvaluator() {
    return this.ruleEvaluator;
  }
  /**
   * Get the measure rollup processor
   */
  getMeasureProcessor() {
    return this.measureProcessor;
  }
  /**
   * Get the objective rollup processor
   */
  getObjectiveProcessor() {
    return this.objectiveProcessor;
  }
  /**
   * Get the progress rollup processor
   */
  getProgressProcessor() {
    return this.progressProcessor;
  }
  /**
   * Get the duration rollup processor
   */
  getDurationProcessor() {
    return this.durationProcessor;
  }
  /**
   * Get the global objective synchronizer
   */
  getGlobalObjectiveSynchronizer() {
    return this.globalObjectiveSynchronizer;
  }
  /**
   * Get the state validator
   */
  getStateValidator() {
    return this.stateValidator;
  }
}

class ObjectiveEvaluationContext {
  constructor(activityTree, globalObjectives) {
    this.activityTree = activityTree;
    this.globalObjectives = globalObjectives;
    this.treeQueries = new ActivityTreeQueries(activityTree);
  }
  activityTree;
  globalObjectives;
  synchronizer = new GlobalObjectiveSynchronizer();
  treeQueries;
  /**
   * Overlay the old branch's write maps on copied global entries, then read them
   * into a disposable candidate. No end-attempt, rollup or live writer runs here.
   * @spec SCORM 2004 SN 4th Ed. UP.3 / SM.7 - exclude the common ancestor and preserve live attempt state.
   */
  project(activity, target = activity) {
    const current = this.activityTree.currentActivity;
    const commonAncestor = this.treeQueries.findCommonAncestor(current, target);
    if (!current || current === commonAncestor) {
      return activity;
    }
    const leaving = [];
    let ancestor = current.parent;
    while (ancestor && ancestor !== commonAncestor) {
      if (ancestor.isActive) leaving.push(ancestor);
      ancestor = ancestor.parent;
    }
    if (leaving.length === 0) return activity;
    const projectedGlobals = new Map(this.globalObjectives);
    for (const cluster of leaving) {
      for (const objective of cluster.getAllObjectives()) {
        for (const map of objective.mapInfo) {
          const targetId = map.targetObjectiveID || objective.id;
          const entry = projectedGlobals.get(targetId);
          if (entry) projectedGlobals.set(targetId, { ...entry });
        }
      }
      this.synchronizer.syncTerminatedActivityWritePhase(
        cluster.createObjectiveEvaluationView(),
        projectedGlobals
      );
    }
    const view = activity.createObjectiveEvaluationView();
    this.synchronizer.syncGlobalObjectivesReadPhase(view, projectedGlobals);
    return view;
  }
}

function evaluateCompletionStatusFromThreshold({
  completionThreshold,
  progressMeasure,
  storedCompletionStatus
}) {
  if (completionThreshold !== "" && completionThreshold !== null && completionThreshold !== void 0) {
    const thresholdValue = parseFloat(String(completionThreshold));
    if (!isNaN(thresholdValue)) {
      if (progressMeasure !== "" && progressMeasure !== null && progressMeasure !== void 0) {
        const progressValue = parseFloat(String(progressMeasure));
        if (!isNaN(progressValue)) {
          return progressValue >= thresholdValue ? CompletionStatus.COMPLETED : CompletionStatus.INCOMPLETE;
        }
      }
      return CompletionStatus.UNKNOWN;
    }
  }
  return storedCompletionStatus || CompletionStatus.UNKNOWN;
}

const VALID_SUCCESS_STATUSES = [
  SuccessStatus.PASSED,
  SuccessStatus.FAILED,
  SuccessStatus.UNKNOWN
];
function validateCompletionStatus(value) {
  if (value === CompletionStatus.COMPLETED) {
    return CompletionStatus.COMPLETED;
  }
  if (value === CompletionStatus.INCOMPLETE || value === "not attempted") {
    return CompletionStatus.INCOMPLETE;
  }
  if (value === CompletionStatus.UNKNOWN) {
    return CompletionStatus.UNKNOWN;
  }
  return null;
}
function validateSuccessStatus(value) {
  if (value && VALID_SUCCESS_STATUSES.includes(value)) {
    return value;
  }
  return null;
}
class RteDataTransferService {
  context;
  constructor(context) {
    this.context = context;
  }
  /**
   * Transfer RTE Data to Activity
   * Transfers CMI data from runtime environment to activity state
   * Called at the start of endAttemptProcess to ensure proper data transfer
   * @param {Activity} activity - The activity to transfer data to
   */
  transferRteData(activity) {
    if (!this.context.getCMIData) {
      return;
    }
    const cmiData = this.context.getCMIData();
    if (!cmiData) {
      return;
    }
    this.transferPrimaryObjective(activity, cmiData);
    this.transferNonPrimaryObjectives(activity, cmiData);
    this.context.fireEvent("onRteDataTransfer", {
      activityId: activity.id,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  /**
   * Transfer primary objective data from CMI to activity
   * @param {Activity} activity - The activity to transfer data to
   * @param {CMIDataForTransfer} cmiData - CMI data from runtime
   *
   * @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - primary objective status and score data
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score write-map source data
   */
  transferPrimaryObjective(activity, cmiData) {
    let hasProgressMeasure = false;
    if (cmiData.progress_measure && cmiData.progress_measure !== "") {
      const progressMeasure = parseFloat(cmiData.progress_measure);
      if (!isNaN(progressMeasure)) {
        hasProgressMeasure = true;
        activity.progressMeasure = progressMeasure;
        activity.progressMeasureStatus = true;
        activity.attemptCompletionAmount = progressMeasure;
        activity.attemptCompletionAmountStatus = true;
        if (activity.primaryObjective) {
          activity.primaryObjective.progressMeasure = progressMeasure;
          activity.primaryObjective.progressMeasureStatus = true;
        }
      }
    }
    if (!hasProgressMeasure) {
      activity.attemptCompletionAmountStatus = false;
    }
    if (activity.completedByMeasure) {
      const completionStatus = evaluateCompletionStatusFromThreshold({
        completionThreshold: activity.minProgressMeasure,
        progressMeasure: cmiData.progress_measure,
        storedCompletionStatus: CompletionStatus.UNKNOWN
      });
      activity.completionStatus = completionStatus;
      activity.attemptProgressStatus = completionStatus !== CompletionStatus.UNKNOWN;
    } else {
      const validatedCompletionStatus = validateCompletionStatus(cmiData.completion_status);
      if (validatedCompletionStatus && validatedCompletionStatus !== CompletionStatus.UNKNOWN) {
        activity.completionStatus = validatedCompletionStatus;
        activity.attemptProgressStatus = true;
      }
    }
    let hasSuccessStatus = false;
    let successStatus = false;
    let hasNormalizedMeasure = false;
    let normalizedScore = 0;
    const satisfiedByMeasure = activity.primaryObjective?.satisfiedByMeasure === true;
    const validatedSuccessStatus = validateSuccessStatus(cmiData.success_status);
    if (!satisfiedByMeasure && validatedSuccessStatus && validatedSuccessStatus !== SuccessStatus.UNKNOWN) {
      successStatus = validatedSuccessStatus === SuccessStatus.PASSED;
      hasSuccessStatus = true;
      activity.objectiveSatisfiedStatus = successStatus;
      activity.objectiveSatisfiedStatusKnown = true;
      activity.successStatus = validatedSuccessStatus;
    }
    if (cmiData.score) {
      activity.primaryObjective?.initializeScoreFromCMI(this.getObjectiveScoreState(cmiData.score));
      const normalized = this.normalizeScore(cmiData.score);
      if (normalized !== null) {
        normalizedScore = normalized;
        hasNormalizedMeasure = true;
        activity.objectiveNormalizedMeasure = normalizedScore;
        activity.objectiveMeasureStatus = true;
      }
    }
    if (satisfiedByMeasure && hasNormalizedMeasure) {
      successStatus = normalizedScore >= (activity.primaryObjective?.minNormalizedMeasure ?? 1);
      hasSuccessStatus = true;
      activity.objectiveSatisfiedStatus = successStatus;
      activity.objectiveSatisfiedStatusKnown = true;
      activity.successStatus = successStatus ? SuccessStatus.PASSED : SuccessStatus.FAILED;
    }
    if (activity.primaryObjective && (hasSuccessStatus || hasNormalizedMeasure)) {
      const finalStatus = hasSuccessStatus ? successStatus : activity.primaryObjective.satisfiedStatus;
      const finalMeasure = hasNormalizedMeasure ? normalizedScore : activity.primaryObjective.normalizedMeasure;
      const measureStatus = hasNormalizedMeasure;
      activity.primaryObjective.initializeFromCMI(finalStatus, finalMeasure, measureStatus);
      if (hasSuccessStatus) {
        activity.primaryObjective.satisfiedStatusKnown = true;
        activity.primaryObjective.progressStatus = true;
      }
    }
  }
  /**
   * Transfer objective-array data from CMI to matching activity objectives.
   * Only transfers changed values to protect global objectives.
   * @param {Activity} activity - The activity to transfer data to
   * @param {CMIDataForTransfer} cmiData - CMI data from runtime
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17 - cmi.objectives.n data, including
   * the primary objective entry, is part of the RTE objective data model.
   * @spec SCORM 2004 4th Ed. SN 3.10.3 and ADLSEQ objectives extension -
   * mapped objective status and raw/min/max score data transfer through
   * objective maps to sequencing state.
   */
  transferNonPrimaryObjectives(activity, cmiData) {
    if (!cmiData.objectives || cmiData.objectives.length === 0) {
      return;
    }
    for (const cmiObjective of cmiData.objectives) {
      if (!cmiObjective.id) {
        continue;
      }
      const activityObjectiveMatch = activity.getObjectiveById(cmiObjective.id);
      if (!activityObjectiveMatch) {
        continue;
      }
      const activityObjective = activityObjectiveMatch.objective;
      const isPrimaryObjective = activityObjectiveMatch.isPrimary;
      let hasSuccessStatus = false;
      let hasExplicitUnknownSuccessStatus = false;
      let successStatus = false;
      let hasNormalizedMeasure = false;
      let normalizedScore = 0;
      let hasCompletionStatus = false;
      let hasProgressMeasure = false;
      const topLevelCompletionStatus = validateCompletionStatus(cmiData.completion_status);
      const topLevelPrimaryCompletionWasSet = cmiData.completion_status_was_set === true || cmiData.completion_status_was_set === void 0 && topLevelCompletionStatus !== null && topLevelCompletionStatus !== CompletionStatus.UNKNOWN;
      const topLevelSuccessStatus = validateSuccessStatus(cmiData.success_status);
      const topLevelPrimarySuccessWasSet = cmiData.success_status_was_set === true || cmiData.success_status_was_set === void 0 && topLevelSuccessStatus !== null && topLevelSuccessStatus !== SuccessStatus.UNKNOWN;
      const topLevelPrimaryScoreWasSet = cmiData.score_was_set === true || cmiData.score_was_set === void 0 && cmiData.score !== void 0 && this.normalizeScore(cmiData.score) !== null;
      const validatedObjSuccessStatus = validateSuccessStatus(cmiObjective.success_status);
      if (!activityObjective.satisfiedByMeasure && validatedObjSuccessStatus && validatedObjSuccessStatus !== SuccessStatus.UNKNOWN && (cmiObjective.success_status_was_set !== false || !isPrimaryObjective || !topLevelPrimarySuccessWasSet)) {
        successStatus = validatedObjSuccessStatus === SuccessStatus.PASSED;
        hasSuccessStatus = true;
        activityObjective.progressStatus = true;
      } else if (!activityObjective.satisfiedByMeasure && validatedObjSuccessStatus === SuccessStatus.UNKNOWN && cmiObjective.success_status_was_set === true) {
        activityObjective.initializeUnknownSatisfiedStatusFromCMI();
        hasExplicitUnknownSuccessStatus = true;
      }
      const validatedObjCompletionStatus = validateCompletionStatus(cmiObjective.completion_status);
      if (validatedObjCompletionStatus === CompletionStatus.UNKNOWN) {
        if (cmiObjective.completion_status_was_set === true) {
          activityObjective.initializeUnknownCompletionStatusFromCMI();
          hasCompletionStatus = true;
        }
      } else if (validatedObjCompletionStatus !== null && (cmiObjective.completion_status_was_set !== false || !isPrimaryObjective || !topLevelPrimaryCompletionWasSet)) {
        activityObjective.completionStatus = validatedObjCompletionStatus;
        hasCompletionStatus = true;
      }
      const objectiveScoreMayOverridePrimary = cmiObjective.score_was_set !== false || !isPrimaryObjective || !topLevelPrimaryScoreWasSet;
      if (cmiObjective.score && objectiveScoreMayOverridePrimary) {
        activityObjective.initializeScoreFromCMI(this.getObjectiveScoreState(cmiObjective.score));
        const normalized = this.normalizeScore(cmiObjective.score);
        if (normalized !== null) {
          normalizedScore = normalized;
          hasNormalizedMeasure = true;
        }
      }
      if (activityObjective.satisfiedByMeasure && hasNormalizedMeasure) {
        successStatus = normalizedScore >= (activityObjective.minNormalizedMeasure ?? 1);
        hasSuccessStatus = true;
        activityObjective.progressStatus = true;
      }
      if (hasSuccessStatus || hasNormalizedMeasure) {
        const finalStatus = hasSuccessStatus ? successStatus : activityObjective.satisfiedStatus;
        const finalMeasure = hasNormalizedMeasure ? normalizedScore : activityObjective.normalizedMeasure;
        const measureStatus = hasNormalizedMeasure;
        activityObjective.initializeFromCMI(finalStatus, finalMeasure, measureStatus);
        if (hasSuccessStatus) {
          activityObjective.satisfiedStatusKnown = true;
        }
      }
      const topLevelPrimaryProgressWasSet = cmiData.progress_measure !== void 0 && cmiData.progress_measure !== "";
      if (cmiObjective.progress_measure && cmiObjective.progress_measure !== "" && (cmiObjective.progress_measure_was_set === true || !isPrimaryObjective || !topLevelPrimaryProgressWasSet)) {
        const progressMeasure = parseFloat(cmiObjective.progress_measure);
        if (!isNaN(progressMeasure)) {
          activityObjective.progressMeasure = progressMeasure;
          activityObjective.progressMeasureStatus = true;
          hasProgressMeasure = true;
        }
      }
      if (isPrimaryObjective && (hasSuccessStatus || hasExplicitUnknownSuccessStatus || hasNormalizedMeasure || hasCompletionStatus || hasProgressMeasure)) {
        activityObjective.applyToActivity(activity);
        if (activity.completedByMeasure) {
          activityObjective.completionStatus = activity.completionStatus;
        }
        if (hasSuccessStatus) {
          activity.successStatus = successStatus ? SuccessStatus.PASSED : SuccessStatus.FAILED;
        } else if (hasExplicitUnknownSuccessStatus) {
          activity.successStatus = SuccessStatus.UNKNOWN;
        }
        if (hasCompletionStatus) {
          activity.attemptProgressStatus = activityObjective.completionStatus !== CompletionStatus.UNKNOWN;
        }
        if (hasProgressMeasure) {
          activity.attemptCompletionAmount = activityObjective.progressMeasure;
          activity.attemptCompletionAmountStatus = true;
        }
      }
    }
  }
  /**
   * Normalize score from raw/min/max if scaled is not available
   * Implements ScaleRawScore process
   * @param {ScoreData} score - Score object with scaled, raw, min, max
   * @return {number | null} - Normalized score or null if cannot normalize
   */
  normalizeScore(score) {
    if (score.scaled && score.scaled !== "") {
      const scaled = parseFloat(score.scaled);
      if (!isNaN(scaled)) {
        return scaled;
      }
    }
    if (score.raw && score.raw !== "" && score.min && score.min !== "" && score.max && score.max !== "") {
      const raw = parseFloat(score.raw);
      const min = parseFloat(score.min);
      const max = parseFloat(score.max);
      if (!isNaN(raw) && !isNaN(min) && !isNaN(max) && max > min) {
        const normalized = (raw - min) / (max - min);
        return Math.max(-1, Math.min(1, normalized));
      }
    }
    return null;
  }
  /**
   * Convert RTE score data into objective score-map state without numeric reformatting.
   *
   * @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - score values transfer from RTE to sequencing state
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score map fields are independent
   */
  getObjectiveScoreState(score) {
    const scoreState = {};
    if (score.raw !== void 0) {
      scoreState.rawScore = score.raw;
    }
    if (score.min !== void 0) {
      scoreState.minScore = score.min;
    }
    if (score.max !== void 0) {
      scoreState.maxScore = score.max;
    }
    return scoreState;
  }
}

class TerminationHandler {
  activityTree;
  sequencingProcess;
  rollupProcess;
  globalObjectiveMap;
  eventCallback;
  getCMIData;
  is4thEdition;
  invalidateCacheCallback = null;
  _rteDataTransferService;
  constructor(activityTree, sequencingProcess, rollupProcess, globalObjectiveMap, eventCallback = null, options) {
    this.activityTree = activityTree;
    this.sequencingProcess = sequencingProcess;
    this.rollupProcess = rollupProcess;
    this.globalObjectiveMap = globalObjectiveMap;
    this.eventCallback = eventCallback;
    this.getCMIData = options?.getCMIData || null;
    this.is4thEdition = options?.is4thEdition || false;
    const rteContext = {
      getCMIData: this.getCMIData,
      fireEvent: (eventType, data) => this.fireEvent(eventType, data)
    };
    this._rteDataTransferService = new RteDataTransferService(rteContext);
  }
  /**
   * Set callback to invalidate navigation cache after state changes
   */
  setInvalidateCacheCallback(callback) {
    this.invalidateCacheCallback = callback;
  }
  /**
   * Enhanced Termination Request Process
   * Processes termination requests with post-condition loop for EXIT_PARENT handling
   * Implements missing post-condition loop per SCORM 2004 3rd Edition TB.2.3
   * @spec SN Book: TB.2.3 (Termination Request Process)
   * @param {SequencingRequestType} request - The termination request
   * @param {boolean} hasSequencingRequest - Whether a sequencing request follows
   * @param {string} exitType - The cmi.exit value (logout, normal, suspend, time-out, or empty)
   * @return {TerminationResult} - Termination result with sequencing request
   */
  processTerminationRequest(request, hasSequencingRequest = false, exitType) {
    const currentActivity = this.activityTree.currentActivity;
    if (!currentActivity) {
      return {
        terminationRequest: request,
        sequencingRequest: null,
        exception: "TB.2.3-1",
        valid: false
      };
    }
    if ((request === SequencingRequestType.EXIT || request === SequencingRequestType.ABANDON) && !currentActivity.isActive) {
      return {
        terminationRequest: request,
        sequencingRequest: null,
        exception: "TB.2.3-2",
        valid: false
      };
    }
    this.fireEvent("onTerminationRequestProcessing", {
      request,
      hasSequencingRequest,
      currentActivity: currentActivity.id,
      exitType
    });
    if (exitType === "logout") {
      this.fireEvent("onSequencingDebug", {
        message: "cmi.exit='logout' detected, treating as EXIT_ALL",
        activityId: currentActivity.id
      });
      return this.handleExitAll(currentActivity);
    }
    if (exitType === "suspend" && request === SequencingRequestType.EXIT) {
      currentActivity.isSuspended = true;
    }
    switch (request) {
      case SequencingRequestType.EXIT:
        return this.handleExit(currentActivity, hasSequencingRequest);
      case SequencingRequestType.EXIT_ALL:
        return this.handleExitAll(currentActivity);
      case SequencingRequestType.ABANDON:
        return this.handleAbandon(currentActivity);
      case SequencingRequestType.ABANDON_ALL:
        return this.handleAbandonAll(currentActivity);
      case SequencingRequestType.SUSPEND_ALL:
        return this.handleSuspendAll(currentActivity);
      default:
        return {
          terminationRequest: request,
          sequencingRequest: null,
          exception: "TB.2.3-7",
          valid: false
        };
    }
  }
  /**
   * Handle EXIT termination with post-condition loop (TB.2.3 step 3)
   * Implements the do-while loop for EXIT_PARENT cascading
   * @param {Activity} currentActivity - The current activity
   * @param {boolean} hasSequencingRequest - Whether a sequencing request follows
   * @return {TerminationResult} - The termination result
   */
  /**
   * Handle EXIT termination for an activity
   * Made public for backward compatibility with tests
   * @param {Activity} currentActivity - The activity being terminated
   * @param {boolean} hasSequencingRequest - Whether a sequencing request follows
   * @return {TerminationResult} - The termination result
   */
  handleExitTermination(currentActivity, hasSequencingRequest) {
    return this.handleExit(currentActivity, hasSequencingRequest);
  }
  handleExit(currentActivity, hasSequencingRequest) {
    if (currentActivity.children.length > 0) {
      this.terminateDescendants(currentActivity);
    }
    this.endAttempt(currentActivity);
    const exitActionResult = this.evaluateExitRules(currentActivity);
    if (exitActionResult.action === "EXIT_ALL") {
      return this.handleExitAll(currentActivity);
    } else if (exitActionResult.action === "EXIT_PARENT") {
      if (currentActivity.parent) {
        this.activityTree.currentActivity = currentActivity.parent;
        this.endAttempt(this.activityTree.currentActivity);
      }
    }
    const ancestorExitResult = this.applyAncestorExitActionRules(currentActivity);
    if (ancestorExitResult.action === "EXIT_ALL") {
      return this.handleExitAll(ancestorExitResult.activity || currentActivity);
    }
    if (ancestorExitResult.exception) {
      return {
        terminationRequest: SequencingRequestType.EXIT,
        sequencingRequest: null,
        exception: ancestorExitResult.exception,
        valid: false
      };
    }
    let processedExit;
    let postConditionResult;
    do {
      processedExit = false;
      postConditionResult = this.evaluatePostConditions(
        this.activityTree.currentActivity || currentActivity
      );
      if (postConditionResult.terminationRequest === SequencingRequestType.EXIT_ALL) {
        this.fireEvent("onPostConditionExitAll", {
          activity: (this.activityTree.currentActivity || currentActivity).id
        });
        const exitAllResult = this.handleExitAll(this.activityTree.root);
        if (postConditionResult.sequencingRequest === SequencingRequestType.RETRY) {
          return {
            ...exitAllResult,
            sequencingRequest: SequencingRequestType.RETRY_ALL
          };
        }
        return exitAllResult;
      }
      if (postConditionResult.terminationRequest === SequencingRequestType.EXIT_PARENT) {
        const current = this.activityTree.currentActivity || currentActivity;
        if (!current.parent) {
          return {
            terminationRequest: SequencingRequestType.EXIT_PARENT,
            sequencingRequest: null,
            exception: "TB.2.3-4",
            valid: false
          };
        } else {
          this.activityTree.currentActivity = current.parent;
          this.endAttempt(this.activityTree.currentActivity);
          processedExit = true;
          this.fireEvent("onPostConditionExitParent", {
            fromActivity: current.id,
            toActivity: this.activityTree.currentActivity.id
          });
        }
      }
      if (!processedExit) {
        const atRoot = (this.activityTree.currentActivity || currentActivity) === this.activityTree.root;
        if (atRoot && postConditionResult.sequencingRequest !== SequencingRequestType.RETRY) {
          return {
            terminationRequest: SequencingRequestType.EXIT,
            sequencingRequest: SequencingRequestType.EXIT,
            exception: null,
            valid: true
          };
        }
      }
    } while (processedExit);
    return {
      terminationRequest: SequencingRequestType.EXIT,
      sequencingRequest: postConditionResult.sequencingRequest,
      exception: null,
      valid: true
    };
  }
  /**
   * Handle EXIT_ALL termination (TB.2.3 step 4)
   * @param {Activity} _currentActivity - The current activity (unused but kept for consistency)
   * @return {TerminationResult} - The termination result
   */
  handleExitAll(_currentActivity) {
    if (this.activityTree.root) {
      this.handleMultiLevelExit(this.activityTree.root);
    }
    if (this.activityTree.root) {
      this.endAttempt(this.activityTree.root);
    }
    this.activityTree.currentActivity = null;
    this.cleanupSuspendedActivity();
    return {
      terminationRequest: SequencingRequestType.EXIT_ALL,
      sequencingRequest: SequencingRequestType.EXIT,
      exception: null,
      valid: true
    };
  }
  /**
   * Handle ABANDON termination (TB.2.3 step 6)
   * @param {Activity} currentActivity - The current activity
   * @return {TerminationResult} - The termination result
   */
  handleAbandon(currentActivity) {
    currentActivity.isActive = false;
    return {
      terminationRequest: SequencingRequestType.ABANDON,
      sequencingRequest: null,
      exception: null,
      valid: true
    };
  }
  /**
   * Handle ABANDON_ALL termination (TB.2.3 step 7)
   * @param {Activity} currentActivity - The current activity
   * @return {TerminationResult} - The termination result
   */
  handleAbandonAll(currentActivity) {
    const activityPath = [];
    let current = currentActivity;
    while (current !== null) {
      activityPath.push(current);
      current = current.parent;
    }
    if (activityPath.length === 0) {
      return {
        terminationRequest: SequencingRequestType.ABANDON_ALL,
        sequencingRequest: null,
        exception: "TB.2.3-6",
        valid: false
      };
    }
    for (const activity of activityPath) {
      activity.isActive = false;
    }
    this.activityTree.currentActivity = null;
    this.cleanupSuspendedActivity();
    return {
      terminationRequest: SequencingRequestType.ABANDON_ALL,
      sequencingRequest: null,
      exception: null,
      valid: true
    };
  }
  /**
   * Handle SUSPEND_ALL termination (TB.2.3 step 5)
   * Implements TB.2.3 steps 5.1-5.7 for SUSPEND_ALL processing
   * @param {Activity} currentActivity - The current activity
   * @return {TerminationResult} - The termination result
   */
  handleSuspendAll(currentActivity) {
    const suspendResult = this.processSuspendAllRequest(currentActivity);
    if (!suspendResult.valid) {
      return suspendResult;
    }
    return {
      terminationRequest: SequencingRequestType.SUSPEND_ALL,
      sequencingRequest: SequencingRequestType.EXIT,
      exception: null,
      valid: true
    };
  }
  /**
   * Handle Suspend All Request
   * Implements TB.2.3 steps 5.1-5.6 from SCORM 2004 reference
   * Suspends all activities in the path from current activity to root
   * @spec SN Book: TB.2.3 (Termination Request Process) step 5.1
   * @param {Activity} currentActivity - Current activity to suspend
   * @return {TerminationResult} - Result with validation status
   */
  processSuspendAllRequest(currentActivity) {
    const rootActivity = this.activityTree.root;
    if (!currentActivity || !rootActivity) {
      this.fireEvent("onSuspendError", {
        exception: "TB.2.3-1",
        message: "No current activity to suspend",
        activity: currentActivity?.id
      });
      return {
        terminationRequest: SequencingRequestType.SUSPEND_ALL,
        sequencingRequest: null,
        exception: "TB.2.3-1",
        valid: false
      };
    }
    if (currentActivity === rootActivity && !currentActivity.isActive && !currentActivity.isSuspended) {
      this.fireEvent("onSuspendError", {
        exception: "TB.2.3-3",
        message: "Nothing to suspend (root activity)",
        activity: currentActivity.id
      });
      return {
        terminationRequest: SequencingRequestType.SUSPEND_ALL,
        sequencingRequest: null,
        exception: "TB.2.3-3",
        valid: false
      };
    }
    if (currentActivity.isActive && currentActivity.children.length === 0 && this.getCMIData?.()) {
      this._rteDataTransferService.transferRteData(currentActivity);
      this.rollupProcess.syncTerminatedActivityObjectives(currentActivity, this.globalObjectiveMap);
    }
    if (currentActivity.isActive || currentActivity.isSuspended) {
      this.rollupProcess.overallRollupProcess(currentActivity, this.globalObjectiveMap);
    }
    this.activityTree.suspendedActivity = currentActivity;
    const suspendedActivity = currentActivity;
    const activityPath = [];
    let current = suspendedActivity;
    while (current !== null) {
      activityPath.push(current);
      current = current.parent;
    }
    if (activityPath.length === 0) {
      this.fireEvent("onSuspendError", {
        exception: "TB.2.3-5",
        message: "Activity path is empty",
        activity: suspendedActivity?.id
      });
      return {
        terminationRequest: SequencingRequestType.SUSPEND_ALL,
        sequencingRequest: null,
        exception: "TB.2.3-5",
        valid: false
      };
    }
    for (const activity of activityPath) {
      activity.isActive = false;
      activity.isSuspended = true;
    }
    this.activityTree.currentActivity = rootActivity;
    rootActivity.isActive = false;
    this.fireEvent("onActivitySuspended", {
      activity: suspendedActivity?.id,
      suspendedPath: activityPath.map((a) => a.id),
      pathLength: activityPath.length,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
    return {
      terminationRequest: SequencingRequestType.SUSPEND_ALL,
      sequencingRequest: null,
      exception: null,
      valid: true
    };
  }
  /**
   * Enhanced Exit Action Rules Subprocess with recursion detection
   * @param {Activity} activity - Activity to evaluate
   * @param {number} recursionDepth - Current recursion depth
   * @return {{action: string | null, recursionDepth: number}} - Exit action result
   */
  evaluateExitRules(activity, recursionDepth = 0) {
    recursionDepth++;
    const exitRules = activity.sequencingRules.exitConditionRules;
    for (const rule of exitRules) {
      if (rule.evaluate(
        activity,
        this.sequencingProcess.now,
        this.sequencingProcess.getAttemptElapsedSecondsHook
      )) {
        if (rule.action === RuleActionType.EXIT) {
          return { action: "EXIT", recursionDepth };
        } else if (rule.action === RuleActionType.EXIT_PARENT) {
          return { action: "EXIT_PARENT", recursionDepth };
        } else if (rule.action === RuleActionType.EXIT_ALL) {
          return { action: "EXIT_ALL", recursionDepth };
        }
      }
    }
    return { action: null, recursionDepth };
  }
  /**
   * Integrate Post-Condition Rules Subprocess
   * @param {Activity} activity - Activity to evaluate post-conditions for
   * @return {PostConditionResult} - Post-condition result with sequencing and termination requests
   */
  evaluatePostConditions(activity) {
    const postResult = this.sequencingProcess.evaluatePostConditionRules(activity);
    if (postResult.sequencingRequest || postResult.terminationRequest) {
      this.fireEvent("onPostConditionEvaluated", {
        activity: activity.id,
        sequencingRequest: postResult.sequencingRequest,
        terminationRequest: postResult.terminationRequest,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    return postResult;
  }
  /**
   * Handle Multi-Level Exit Actions
   * @param {Activity} rootActivity - Root activity to start from
   */
  handleMultiLevelExit(rootActivity) {
    this.processExitAtLevel(rootActivity, 0);
    this.terminateAll(rootActivity);
  }
  /**
   * Sequencing Exit Action Rules Subprocess (TB.2.1) ancestor walk
   * @spec SN Book: TB.2.1 (Sequencing Exit Action Rules Subprocess)
   * @param {Activity} terminatingActivity - The activity whose attempt just ended
   * @return {{action: string | null, activity?: Activity, exception?: string}}
   */
  applyAncestorExitActionRules(terminatingActivity) {
    const activityPath = [];
    let current = terminatingActivity.parent;
    while (current) {
      activityPath.unshift(current);
      current = current.parent;
    }
    for (const activity of activityPath) {
      const exitAction = this.exitActionRulesSubprocess(activity);
      if (exitAction === "EXIT_ALL") {
        this.fireEvent("onAncestorExitAction", {
          activity: activity.id,
          action: exitAction
        });
        return { action: "EXIT_ALL", activity };
      }
      if (exitAction === "EXIT_PARENT") {
        if (!activity.parent) {
          return { action: "EXIT_PARENT", activity, exception: "TB.2.3-4" };
        }
        this.terminateDescendants(activity.parent);
        this.activityTree.currentActivity = activity.parent;
        this.endAttempt(activity.parent);
        this.fireEvent("onAncestorExitAction", {
          activity: activity.id,
          action: exitAction,
          currentActivity: activity.parent.id
        });
        return { action: "EXIT_PARENT", activity: activity.parent };
      }
      if (exitAction === "EXIT") {
        this.terminateDescendants(activity);
        this.activityTree.currentActivity = activity;
        this.endAttempt(activity);
        this.fireEvent("onAncestorExitAction", {
          activity: activity.id,
          action: exitAction
        });
        return { action: "EXIT", activity };
      }
    }
    return { action: null };
  }
  /**
   * Process exit actions at specific level
   * @param {Activity} activity - Activity to process
   * @param {number} level - Current level in hierarchy
   */
  processExitAtLevel(activity, level) {
    const exitAction = this.evaluateExitRules(activity, 0);
    if (exitAction.action) {
      this.fireEvent("onMultiLevelExitAction", {
        activity: activity.id,
        level,
        action: exitAction.action
      });
    }
    for (const child of activity.children) {
      this.processExitAtLevel(child, level + 1);
    }
  }
  /**
   * Perform Complex Suspended Activity Cleanup
   */
  cleanupSuspendedActivity() {
    const suspendedActivity = this.activityTree.suspendedActivity;
    if (suspendedActivity) {
      let current = suspendedActivity;
      const cleanedActivities = [];
      while (current) {
        if (current.isSuspended) {
          current.isSuspended = false;
          cleanedActivities.push(current.id);
        }
        current = current.parent;
      }
      this.activityTree.suspendedActivity = null;
      this.fireEvent("onSuspendedActivityCleanup", {
        cleanedActivities,
        originalSuspendedActivity: suspendedActivity.id
      });
    }
  }
  /**
   * Terminate all activities in the tree
   * @param {Activity} activity - The activity to start from (usually root)
   */
  terminateAll(activity) {
    for (const child of activity.children) {
      this.terminateAll(child);
    }
    if (activity.isActive) {
      this.endAttempt(activity);
    }
  }
  /**
   * Terminate Descendent Attempts Process (UP.3)
   * Recursively terminates all active descendant attempts
   * @param {Activity} activity - The activity whose descendants to terminate
   */
  terminateDescendants(activity) {
    for (const child of activity.children) {
      if (child.children.length > 0) {
        this.terminateDescendants(child);
      }
      const exitAction = this.exitActionRulesSubprocess(child);
      if (child.isActive) {
        if (exitAction === "EXIT_ALL") {
          this.terminateDescendants(child);
        }
        this.endAttempt(child);
      }
    }
  }
  /**
   * Exit Action Rules Subprocess (TB.2.1)
   * Evaluates exit action rules for the current activity
   * @param {Activity} activity - The activity to evaluate
   * @return {string | null} - The exit action to take, or null if none
   */
  exitActionRulesSubprocess(activity) {
    const exitRules = activity.sequencingRules.exitConditionRules;
    for (const rule of exitRules) {
      if (rule.evaluate(
        activity,
        this.sequencingProcess.now,
        this.sequencingProcess.getAttemptElapsedSecondsHook
      )) {
        if (rule.action === RuleActionType.EXIT) {
          return "EXIT";
        } else if (rule.action === RuleActionType.EXIT_PARENT) {
          return "EXIT_PARENT";
        } else if (rule.action === RuleActionType.EXIT_ALL) {
          return "EXIT_ALL";
        }
      }
    }
    return null;
  }
  /**
   * Clear Suspended Activity Subprocess (DB.2.1)
   * Clears the suspended activity state
   */
  clearSuspendedActivity() {
    if (this.activityTree.suspendedActivity) {
      let current = this.activityTree.suspendedActivity;
      while (current) {
        current.isSuspended = false;
        current = current.parent;
      }
      this.activityTree.suspendedActivity = null;
    }
  }
  /**
   * End Attempt Process
   * Ends an attempt on an activity
   * @spec SN Book: UP.4 (Utility Process - End Attempt Process)
   * @param {Activity} activity - The activity to end attempt on
   */
  endAttempt(activity) {
    if (!activity.isActive) {
      return;
    }
    const contentCommunicatedObjectiveStatus = activity.children.length === 0 && this.contentCommunicatedObjectiveStatus(activity);
    if (activity.children.length === 0) {
      this._rteDataTransferService.transferRteData(activity);
    }
    activity.isActive = false;
    activity.activityAttemptActive = false;
    if (activity.children.length === 0) {
      {
        if (!activity.isSuspended) {
          if (!activity.sequencingControls.completionSetByContent) {
            if (!activity.attemptProgressStatus) {
              activity.attemptProgressStatus = true;
              activity.completionStatus = "completed";
              activity.wasAutoCompleted = true;
              this.fireEvent("onAutoCompletion", {
                activityId: activity.id,
                timestamp: (/* @__PURE__ */ new Date()).toISOString()
              });
            }
          }
          if (!activity.sequencingControls.objectiveSetByContent) {
            const primaryObjective = activity.primaryObjective;
            const objectiveProgressStatus = primaryObjective ? primaryObjective.progressStatus : activity.objectiveSatisfiedStatusKnown;
            if (!objectiveProgressStatus && !contentCommunicatedObjectiveStatus) {
              if (primaryObjective) {
                primaryObjective.progressStatus = true;
                primaryObjective.satisfiedStatus = true;
              }
              activity.objectiveSatisfiedStatus = true;
              activity.successStatus = "passed";
              activity.wasAutoSatisfied = true;
              this.fireEvent("onAutoSatisfaction", {
                activityId: activity.id,
                timestamp: (/* @__PURE__ */ new Date()).toISOString()
              });
            }
          }
        }
      }
    } else {
      const hasSuspendedChildren = activity.children.some((child) => child.isSuspended);
      activity.isSuspended = hasSuspendedChildren;
    }
    if (activity.completionStatus === "unknown") {
      activity.completionStatus = "incomplete";
    }
    if (activity.successStatus === "unknown" && activity.objectiveSatisfiedStatus) {
      activity.successStatus = activity.objectiveSatisfiedStatus ? "passed" : "failed";
    }
    if (activity.children.length > 0) {
      this.rollupProcess.rollupActivity(activity);
    }
    const writeTargets = this.rollupProcess.syncTerminatedActivityObjectives(
      activity,
      this.globalObjectiveMap
    );
    let activeAncestor = activity.parent;
    while (activeAncestor) {
      if (activeAncestor.isActive) {
        this.rollupProcess.syncFreshlyWrittenObjectivesToActiveAncestor(
          activeAncestor,
          this.globalObjectiveMap,
          writeTargets
        );
      }
      activeAncestor = activeAncestor.parent;
    }
    const mappingRoot = this.activityTree.root || activity;
    this.rollupProcess.processGlobalObjectiveMapping(mappingRoot, this.globalObjectiveMap);
    this.rollupProcess.overallRollupProcess(
      activity,
      this.globalObjectiveMap,
      activity.children.length > 0
    );
    activeAncestor = activity.parent;
    while (activeAncestor) {
      if (activeAncestor.isActive) {
        const mappedStateChanged = this.rollupProcess.syncFreshlyWrittenObjectivesToActiveAncestor(
          activeAncestor,
          this.globalObjectiveMap,
          writeTargets
        );
        if (mappedStateChanged) {
          this.rollupProcess.overallRollupProcess(activeAncestor, this.globalObjectiveMap);
        }
      }
      activeAncestor = activeAncestor.parent;
    }
    if (this.invalidateCacheCallback) {
      this.invalidateCacheCallback();
    }
    if (this.activityTree.root) {
      this.rollupProcess.validateRollupStateConsistency(this.activityTree.root);
    }
    SelectionRandomization.applySelectionAndRandomization(activity, false);
  }
  /**
   * Return whether the delivered SCO wrote success information for its rolled-up objective.
   */
  contentCommunicatedObjectiveStatus(activity) {
    const cmiData = this.getCMIData?.();
    if (!cmiData) {
      return false;
    }
    if (cmiData.success_status_was_set === true) {
      return true;
    }
    const primaryObjectiveId = activity.primaryObjective?.id;
    return Boolean(
      primaryObjectiveId && cmiData.objectives?.some(
        (objective) => objective.id === primaryObjectiveId && objective.success_status_was_set === true
      )
    );
  }
  /**
   * Fire a sequencing event
   * @param {string} eventType - The type of event
   * @param {any} data - Event data
   */
  fireEvent(eventType, data) {
    try {
      if (this.eventCallback) {
        this.eventCallback(eventType, data);
      }
    } catch (error) {
      console.warn(`Failed to fire sequencing event ${eventType}: ${error}`);
    }
  }
}

class DeliveryRequest {
  valid;
  targetActivity;
  exception;
  constructor(valid = false, targetActivity = null, exception = null) {
    this.valid = valid;
    this.targetActivity = targetActivity;
    this.exception = exception;
  }
}
class DeliveryHandler {
  static HIDE_LMS_UI_ORDER = [...HIDE_LMS_UI_TOKENS];
  activityTree;
  rollupProcess;
  globalObjectiveMap;
  adlNav;
  eventCallback;
  now;
  defaultHideLmsUi;
  defaultAuxiliaryResources;
  _deliveryInProgress = false;
  contentDelivered = false;
  endAttemptCallback = null;
  checkActivityCallback = null;
  invalidateCacheCallback = null;
  updateNavigationValidityCallback = null;
  clearSuspendedActivityCallback = null;
  constructor(activityTree, rollupProcess, globalObjectiveMap, adlNav = null, eventCallback = null, options) {
    this.activityTree = activityTree;
    this.rollupProcess = rollupProcess;
    this.globalObjectiveMap = globalObjectiveMap;
    this.adlNav = adlNav;
    this.eventCallback = eventCallback;
    this.now = options?.now || (() => /* @__PURE__ */ new Date());
    this.defaultHideLmsUi = options?.defaultHideLmsUi ? [...options.defaultHideLmsUi] : [];
    this.defaultAuxiliaryResources = options?.defaultAuxiliaryResources ? options.defaultAuxiliaryResources.map((resource) => ({ ...resource })) : [];
  }
  /** @spec SCORM 2004 SN 4th Ed. DB.2 / UP.4 - commit departed attempts through the coordinator. */
  setEndAttemptCallback(callback) {
    this.endAttemptCallback = callback;
  }
  /**
   * End active attempts on the path from current to common ancestor, exclusive.
   * @spec SCORM 2004 SN 4th Ed. UP.3 - end the old path bottom-up, excluding the common ancestor.
   * @param {Activity} currentActivity - The already-terminated current activity
   * @param {Activity} commonAncestor - The ancestor whose attempt remains active
   */
  terminateDescendentAttemptsProcess(currentActivity, commonAncestor) {
    if (currentActivity === commonAncestor) {
      return;
    }
    let activity = currentActivity.parent;
    while (activity && activity !== commonAncestor) {
      const parent = activity.parent;
      if (activity.isActive) {
        if (this.endAttemptCallback) {
          this.endAttemptCallback(activity);
        } else {
          activity.isActive = false;
        }
      }
      activity = parent;
    }
  }
  /**
   * Set callback to check activity validity
   */
  setCheckActivityCallback(callback) {
    this.checkActivityCallback = callback;
  }
  /**
   * Set callback to invalidate navigation cache after state changes
   */
  setInvalidateCacheCallback(callback) {
    this.invalidateCacheCallback = callback;
  }
  /**
   * Set callback to update navigation validity
   */
  setUpdateNavigationValidityCallback(callback) {
    this.updateNavigationValidityCallback = callback;
  }
  /**
   * Set callback to clear suspended activity
   */
  setClearSuspendedActivityCallback(callback) {
    this.clearSuspendedActivityCallback = callback;
  }
  /**
   * Check if content delivery is currently in progress
   * Used to prevent re-entrant termination requests during delivery
   */
  isDeliveryInProgress() {
    return this._deliveryInProgress;
  }
  /**
   * Check if content has been delivered
   */
  hasContentBeenDelivered() {
    return this.contentDelivered;
  }
  /**
   * Reset content delivered flag
   */
  resetContentDelivered() {
    this.contentDelivered = false;
  }
  /**
   * Set content delivered flag
   * @param {boolean} value - The value to set
   */
  setContentDelivered(value) {
    this.contentDelivered = value;
  }
  /**
   * Delivery Request Process
   * Validates if an activity can be delivered
   * @spec SN Book: DB.1.1 (Delivery Request Process)
   * @param {Activity} activity - The activity to deliver
   * @return {DeliveryRequest} - The delivery validation result
   */
  processDeliveryRequest(activity) {
    this.fireEvent("onDeliveryRequestProcessing", {
      activity: activity.id,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (activity.children.length > 0) {
      return new DeliveryRequest(false, null, "DB.1.1-1");
    }
    const activityPath = this.getActivityPath(activity, true);
    if (activityPath.length === 0) {
      return new DeliveryRequest(false, null, "DB.1.1-2");
    }
    for (const pathActivity of activityPath) {
      const checkResult = this.checkActivityCallback ? this.checkActivityCallback(pathActivity, activity) : true;
      if (!checkResult) {
        return new DeliveryRequest(false, null, "DB.1.1-3");
      }
    }
    return new DeliveryRequest(true, activity);
  }
  /**
   * Content Delivery Environment Process
   * Handles the delivery of content to the learner
   * @spec SN Book: DB.2 (Content Delivery Environment Process)
   * @param {Activity} activity - The activity to deliver
   */
  contentDeliveryEnvironmentProcess(activity) {
    this._deliveryInProgress = true;
    try {
      const currentActivity = this.activityTree.currentActivity;
      if (currentActivity) {
        const commonAncestor = new ActivityTreeQueries(this.activityTree).findCommonAncestor(
          currentActivity,
          activity
        );
        this.terminateDescendentAttemptsProcess(currentActivity, commonAncestor);
      }
      this.rollupProcess?.processGlobalObjectiveMapping(activity, this.globalObjectiveMap);
      const isResuming = activity.isSuspended;
      const activityPath = this.getActivityPath(activity, true);
      const suspendedPathActivities = new Set(
        activityPath.filter((pathActivity) => pathActivity.isSuspended)
      );
      activity.deliveryWasResumed = isResuming;
      if (this.activityTree.suspendedActivity) {
        if (this.clearSuspendedActivityCallback) {
          this.clearSuspendedActivityCallback();
        }
      }
      const newAttemptActivities = [];
      for (const pathActivity of activityPath) {
        if (!pathActivity.isActive) {
          const isPathActivityResuming = isResuming || suspendedPathActivities.has(pathActivity);
          if (isPathActivityResuming) {
            pathActivity.isSuspended = false;
          } else {
            pathActivity.incrementAttemptCount();
            pathActivity.initializeTrackingForNewAttempt();
            newAttemptActivities.push(pathActivity);
            pathActivity.objectiveInfoAvailableInCurrentParentAttempt = true;
            pathActivity.progressInfoAvailableInCurrentParentAttempt = true;
            for (const child of pathActivity.children) {
              if (pathActivity.sequencingControls.useCurrentAttemptObjectiveInfo) {
                child.objectiveInfoAvailableInCurrentParentAttempt = this.hasKnownReadMappedObjective(child);
              }
              if (pathActivity.sequencingControls.useCurrentAttemptProgressInfo) {
                child.progressInfoAvailableInCurrentParentAttempt = false;
              }
            }
          }
          pathActivity.isActive = true;
          SelectionRandomization.applySelectionAndRandomization(
            pathActivity,
            !isPathActivityResuming
          );
        }
      }
      for (const pathActivity of newAttemptActivities) {
        this.rollupProcess?.syncActivityObjectivesFromGlobals(
          pathActivity,
          this.globalObjectiveMap
        );
      }
      this.activityTree.currentActivity = activity;
      this.initializeForDelivery(activity);
      this.setupAttemptTracking(activity);
      advanceDeliveryGeneration(activity);
      this.contentDelivered = true;
      if (this.adlNav && this.updateNavigationValidityCallback) {
        this.updateNavigationValidityCallback();
      }
      this.fireDeliveryEvent(activity);
    } finally {
      this._deliveryInProgress = false;
    }
  }
  hasKnownReadMappedObjective(activity) {
    const primaryObjective = activity.primaryObjective;
    if (!primaryObjective) {
      return false;
    }
    return primaryObjective.mapInfo.some((mapInfo) => {
      const targetId = mapInfo.targetObjectiveID || primaryObjective.id;
      const globalObjective = this.globalObjectiveMap.get(targetId);
      return mapInfo.readSatisfiedStatus !== false && globalObjective?.satisfiedStatusKnown === true || mapInfo.readNormalizedMeasure !== false && globalObjective?.normalizedMeasureKnown === true;
    });
  }
  /**
   * Initialize Activity For Delivery (DB.2.2)
   * Set up initial tracking states for a delivered activity
   * @param {Activity} activity - The activity being delivered
   */
  initializeForDelivery(activity) {
    if (activity.completionStatus === "unknown") {
      if (activity.children.length === 0) {
        activity.completionStatus = "not attempted";
      }
    }
    if (activity.objectiveSatisfiedStatus === null) {
      activity.objectiveSatisfiedStatus = false;
    }
    if (activity.progressMeasure === null) {
      activity.progressMeasure = 0;
      activity.progressMeasureStatus = false;
    }
    if (activity.objectiveNormalizedMeasure === null) {
      activity.objectiveNormalizedMeasure = 0;
      activity.objectiveMeasureStatus = false;
    }
    if (!activity.deliveryWasResumed) {
      activity.attemptAbsoluteDuration = "PT0H0M0S";
      activity.attemptExperiencedDuration = "PT0H0M0S";
    }
    activity.isAvailable = true;
  }
  /**
   * Setup Activity Attempt Tracking
   * Initialize attempt tracking information per SCORM 2004 4th Edition
   * @param {Activity} activity - The activity being delivered
   */
  setupAttemptTracking(activity) {
    activity.wasSkipped = false;
    if (!activity.deliveryWasResumed || !activity.attemptAbsoluteStartTime) {
      activity.attemptAbsoluteStartTime = this.now().toISOString();
    }
    if (!activity.location) {
      activity.location = "";
    }
    activity.activityAttemptActive = true;
    if (!activity.learnerPrefs) {
      activity.learnerPrefs = {
        audioCaptioning: "0",
        audioLevel: "1",
        deliverySpeed: "1",
        language: ""
      };
    }
  }
  /**
   * Fire Activity Delivery Event
   * Notify listeners that an activity has been delivered
   * @param {Activity} activity - The activity that was delivered
   */
  fireDeliveryEvent(activity) {
    try {
      if (this.eventCallback) {
        this.eventCallback("onActivityDelivery", activity);
      }
      console.debug(`Activity delivered: ${activity.id} - ${activity.title}`);
    } catch (error) {
      console.warn(`Failed to fire activity delivery event: ${error}`);
    }
  }
  /**
   * Get effective hideLmsUi for an activity
   * Merges default and activity-specific hideLmsUi directives
   * @param {Activity | null} activity - The activity
   * @return {HideLmsUiItem[]} - Ordered list of hideLmsUi directives
   */
  getEffectiveHideLmsUi(activity) {
    const seen = /* @__PURE__ */ new Set();
    for (const directive of this.defaultHideLmsUi) {
      seen.add(directive);
    }
    let current = activity;
    while (current) {
      for (const directive of current.hideLmsUi) {
        seen.add(directive);
      }
      current = current.parent;
    }
    return DeliveryHandler.HIDE_LMS_UI_ORDER.filter((directive) => seen.has(directive));
  }
  /**
   * Get effective auxiliary resources for an activity
   * Merges default and activity-specific resources
   * @param {Activity | null} activity - The activity
   * @return {AuxiliaryResource[]} - Merged auxiliary resources
   */
  getEffectiveAuxiliaryResources(activity) {
    const merged = /* @__PURE__ */ new Map();
    for (const resource of this.defaultAuxiliaryResources) {
      if (resource.resourceId) {
        merged.set(resource.resourceId, { ...resource });
      }
    }
    const lineage = [];
    let current = activity;
    while (current) {
      lineage.push(current);
      current = current.parent;
    }
    for (const node of lineage.reverse()) {
      for (const resource of node.auxiliaryResources) {
        if (resource.resourceId) {
          merged.set(resource.resourceId, { ...resource });
        }
      }
    }
    return Array.from(merged.values());
  }
  /**
   * Get content activity data for a delivered activity
   * @param {Activity} activity - The activity
   * @return {ContentActivityData} - Content activity data
   */
  getContentActivityData(activity) {
    return {
      hideLmsUi: this.getEffectiveHideLmsUi(activity),
      auxiliaryResources: this.getEffectiveAuxiliaryResources(activity),
      location: activity.location || "",
      credit: activity.credit || "credit",
      launchData: activity.launchData || "",
      maxTimeAllowed: activity.attemptAbsoluteDurationLimit || "",
      completionThreshold: activity.completionThreshold?.toString() || "",
      timeLimitAction: activity.timeLimitAction || "continue,no message"
    };
  }
  /**
   * Get Activity Path (Helper for DB.1.1)
   * Forms the activity path from root to target activity, inclusive
   * @param {Activity} activity - The target activity
   * @param {boolean} includeActivity - Whether to include the target in the path
   * @return {Activity[]} - Array of activities from root to target
   */
  getActivityPath(activity, includeActivity = true) {
    const path = [];
    let current = activity;
    while (current !== null) {
      path.unshift(current);
      current = current.parent;
    }
    if (!includeActivity && path.length > 0) {
      path.pop();
    }
    return path;
  }
  /**
   * Fire a sequencing event
   * @param {string} eventType - The type of event
   * @param {any} data - Event data
   */
  fireEvent(eventType, data) {
    try {
      if (this.eventCallback) {
        this.eventCallback(eventType, data);
      }
    } catch (error) {
      console.warn(`Failed to fire sequencing event ${eventType}: ${error}`);
    }
  }
}

class NavigationLookAhead {
  activityTree;
  sequencingProcess;
  cache = null;
  isDirty = true;
  checkDeliveryLimits = () => true;
  constructor(activityTree, sequencingProcess) {
    this.activityTree = activityTree;
    this.sequencingProcess = sequencingProcess;
  }
  setCheckDeliveryLimitsCallback(check) {
    this.checkDeliveryLimits = check;
  }
  /**
   * Predict if Continue navigation would succeed from current activity
   * @return {boolean} - True if Continue would succeed, false otherwise
   */
  predictContinueEnabled() {
    this.ensureCacheValid();
    return this.cache?.continueEnabled ?? false;
  }
  /**
   * Predict if Previous navigation would succeed from current activity
   * @return {boolean} - True if Previous would succeed, false otherwise
   */
  predictPreviousEnabled() {
    const currentActivity = this.activityTree.currentActivity;
    return currentActivity !== null && this.predictPreviousInternal(currentActivity);
  }
  /**
   * Predict if choice to specific activity would succeed
   * @param {string} activityId - Target activity ID
   * @return {boolean} - True if choice would succeed, false otherwise
   */
  predictChoiceEnabled(activityId) {
    this.ensureCacheValid();
    return this.cache?.choiceEnabledMap.get(activityId) ?? false;
  }
  /** Predict jump validity on demand because limit conditions can change over time. */
  predictJumpEnabled(activityId) {
    return this.sequencingProcess.validateNavigationRequest(
      SequencingRequestType.JUMP,
      activityId,
      this.activityTree.currentActivity
    ).valid;
  }
  /**
   * Get list of all activity IDs that can be chosen
   * @return {string[]} - Array of activity IDs that can be chosen
   */
  getAvailableChoices() {
    this.ensureCacheValid();
    return Array.from(this.cache?.availableChoices ?? []);
  }
  /**
   * Get all navigation predictions at once
   * @return {NavigationPredictions} - Navigation predictions object
   */
  getAllPredictions() {
    this.ensureCacheValid();
    return {
      continueEnabled: this.cache?.continueEnabled ?? false,
      previousEnabled: this.predictPreviousEnabled(),
      availableChoices: Array.from(this.cache?.availableChoices ?? [])
    };
  }
  /**
   * Invalidate the cache to force recalculation on next access
   * Should be called after:
   * - Activity change
   * - Rollup process
   * - Objective changes
   * - Attempt changes
   */
  invalidateCache() {
    this.isDirty = true;
  }
  /**
   * Force immediate cache update (useful for testing)
   */
  updateCache() {
    this.isDirty = true;
    this.ensureCacheValid();
  }
  /**
   * Ensure cache is valid, recalculating if needed
   * @private
   */
  ensureCacheValid() {
    const currentTreeHash = this.calculateTreeStateHash();
    if (this.isDirty || !this.cache || this.cache.treeStateHash !== currentTreeHash) {
      this.recalculateCache(currentTreeHash);
      this.isDirty = false;
    }
  }
  /**
   * Recalculate all navigation predictions
   * @param {string} treeStateHash - Current tree state hash
   * @private
   */
  recalculateCache(treeStateHash) {
    const currentActivity = this.activityTree.currentActivity;
    this.cache = {
      continueEnabled: false,
      availableChoices: /* @__PURE__ */ new Set(),
      choiceEnabledMap: /* @__PURE__ */ new Map(),
      treeStateHash
    };
    if (!currentActivity) {
      this.calculateAvailableChoicesFromRoot();
      return;
    }
    this.cache.continueEnabled = this.predictContinueInternal(currentActivity);
    this.calculateAvailableChoices();
  }
  /**
   * Predict if Continue would succeed from the given activity
   * @param {Activity} currentActivity - Current activity
   * @return {boolean} - True if Continue would succeed
   * @private
   */
  predictContinueInternal(currentActivity) {
    if (!currentActivity.parent) {
      return false;
    }
    return currentActivity.parent.sequencingControls.flow;
  }
  /**
   * Predict if Previous would succeed from the given activity
   * @param {Activity} currentActivity - Current activity
   * @return {boolean} - True if Previous would succeed
   * @private
   */
  predictPreviousInternal(currentActivity) {
    if (!currentActivity.parent) {
      return false;
    }
    if (!currentActivity.parent.sequencingControls.flow) {
      return false;
    }
    if (currentActivity.parent.sequencingControls.forwardOnly) {
      return false;
    }
    return this.hasAvailablePreviousActivity(currentActivity);
  }
  /**
   * Check if there's an available previous activity in flow
   * @param {Activity} currentActivity - Current activity
   * @return {boolean} - True if previous activity exists
   * @private
   */
  hasAvailablePreviousActivity(currentActivity) {
    const parent = currentActivity.parent;
    if (!parent) {
      return false;
    }
    const siblings = parent.children;
    const currentIndex = siblings.indexOf(currentActivity);
    if (currentIndex === -1) {
      return false;
    }
    if (currentIndex > 0) {
      for (let i = currentIndex - 1; i >= 0; i--) {
        const sibling = siblings[i];
        if (sibling) {
          const deliverable = this.isActivityPotentiallyDeliverableBackward(sibling, false, true);
          if (deliverable === null) return false;
          if (deliverable) return true;
        }
      }
    }
    if (parent.parent && parent.sequencingControls.flow && !parent.sequencingControls.forwardOnly) {
      return this.hasAvailablePreviousActivity(parent);
    }
    return false;
  }
  /**
   * Calculate available choices from root (when no current activity)
   * @private
   */
  calculateAvailableChoicesFromRoot() {
    if (!this.cache || !this.activityTree.root) {
      return;
    }
  }
  /**
   * Calculate all available choices in the tree
   * @private
   */
  calculateAvailableChoices() {
    if (!this.cache || !this.activityTree.root) {
      return;
    }
    const root = this.activityTree.root;
    this.recursivelyCheckChoiceAvailability(root);
  }
  /**
   * Recursively check choice availability for activity and its descendants
   * @param {Activity} activity - Activity to check
   * @private
   */
  recursivelyCheckChoiceAvailability(activity) {
    if (!this.cache) {
      return;
    }
    const currentActivity = this.activityTree.currentActivity;
    const validation = this.sequencingProcess.validateNavigationRequest(
      SequencingRequestType.CHOICE,
      activity.id,
      currentActivity
    );
    const isChoiceEnabled = validation.valid;
    this.cache.choiceEnabledMap.set(activity.id, isChoiceEnabled);
    if (isChoiceEnabled) {
      this.cache.availableChoices.add(activity.id);
    }
    if (activity.children) {
      for (const child of activity.children) {
        this.recursivelyCheckChoiceAvailability(child);
      }
    }
  }
  /**
   * Check if activity is potentially deliverable for backward navigation (Previous)
   * @param {Activity} activity - Activity to check
   * @return {boolean | null} - True if deliverable, false to continue past Skip, null if blocked
   * @spec SN Book: UP.2 (Sequencing Rules Check Process) - evaluates preconditions to exclude skipped and disabled backward flow candidates.
   * @spec SN Book: SB.2.2 (Flow Activity Traversal Subprocess) - stopForwardTraversal does not block backward traversal.
   * @private
   */
  isActivityPotentiallyDeliverableBackward(activity, forward, fromPreviousSibling = false) {
    if (activity.parent && !activity.parent.sequencingControls.flow) {
      return null;
    }
    if (!activity.isAvailable) {
      return false;
    }
    const children = activity.getAvailableChildren();
    const reversesDirection = !forward && activity.sequencingControls.forwardOnly && children.length > 0;
    const entersAtChild = fromPreviousSibling && reversesDirection;
    const matches = (action) => activity.sequencingRules.preConditionRules.some(
      (rule) => rule.action === action && rule.evaluate(
        activity,
        this.sequencingProcess.now,
        this.sequencingProcess.getAttemptElapsedSecondsHook
      )
    );
    if (!entersAtChild) {
      if (matches(RuleActionType.SKIP)) return false;
      if (forward && activity.sequencingControls.stopForwardTraversal) return null;
      if (matches(RuleActionType.DISABLED)) return null;
    }
    if (activity.children.length === 0) {
      return true;
    }
    const childForward = forward || reversesDirection;
    for (let i = childForward ? 0 : children.length - 1; childForward ? i < children.length : i >= 0; i += childForward ? 1 : -1) {
      const child = children[i];
      if (!child) continue;
      const fromPreviousSibling2 = !childForward && i < children.length - 1;
      const deliverable = this.isActivityPotentiallyDeliverableBackward(
        child,
        childForward,
        fromPreviousSibling2
      );
      if (deliverable === null) return null;
      if (deliverable) {
        if (entersAtChild && (matches(RuleActionType.DISABLED) || !this.checkDeliveryLimits(activity))) {
          return null;
        }
        return true;
      }
    }
    return false;
  }
  /**
   * Calculate a hash of the tree state for cache invalidation
   * @return {string} - Hash representing current tree state
   * @private
   */
  calculateTreeStateHash() {
    const currentActivity = this.activityTree.currentActivity;
    const suspendedActivity = this.activityTree.suspendedActivity;
    const parts = [
      currentActivity?.id ?? "none",
      suspendedActivity?.id ?? "none",
      this.getActivityTreeStateSignature()
    ];
    return parts.join("|");
  }
  /**
   * Get a signature of the activity tree state
   * @return {string} - Signature of tree state
   * @private
   */
  getActivityTreeStateSignature() {
    if (!this.activityTree.root) {
      return "empty";
    }
    const signatures = [];
    this.collectActivitySignatures(this.activityTree.root, signatures);
    return signatures.join(":");
  }
  /**
   * Recursively collect activity signatures
   * @param {Activity} activity - Activity to process
   * @param {string[]} signatures - Array to collect signatures
   * @private
   */
  collectActivitySignatures(activity, signatures) {
    const sig = [
      activity.id,
      activity.isActive ? "A" : "-",
      activity.isSuspended ? "S" : "-",
      activity.completionStatus,
      activity.successStatus,
      activity.attemptCount.toString()
    ].join("");
    signatures.push(sig);
    if (activity.children) {
      for (const child of activity.children) {
        this.collectActivitySignatures(child, signatures);
      }
    }
  }
}

var NavigationRequestType = /* @__PURE__ */ ((NavigationRequestType2) => {
  NavigationRequestType2["START"] = "start";
  NavigationRequestType2["RESUME_ALL"] = "resumeAll";
  NavigationRequestType2["CONTINUE"] = "continue";
  NavigationRequestType2["PREVIOUS"] = "previous";
  NavigationRequestType2["CHOICE"] = "choice";
  NavigationRequestType2["JUMP"] = "jump";
  NavigationRequestType2["EXIT"] = "exit";
  NavigationRequestType2["EXIT_ALL"] = "exitAll";
  NavigationRequestType2["ABANDON"] = "abandon";
  NavigationRequestType2["ABANDON_ALL"] = "abandonAll";
  NavigationRequestType2["SUSPEND_ALL"] = "suspendAll";
  NavigationRequestType2["NOT_VALID"] = "_none_";
  return NavigationRequestType2;
})(NavigationRequestType || {});
class NavigationRequestResult {
  valid;
  terminationRequest;
  sequencingRequest;
  targetActivityId;
  exception;
  constructor(valid = false, terminationRequest = null, sequencingRequest = null, targetActivityId = null, exception = null) {
    this.valid = valid;
    this.terminationRequest = terminationRequest;
    this.sequencingRequest = sequencingRequest;
    this.targetActivityId = targetActivityId;
    this.exception = exception;
  }
}
class NavigationValidityService {
  activityTree;
  sequencingProcess;
  adlNav;
  eventCallback;
  navigationLookAhead;
  getEffectiveHideLmsUiCallback = null;
  getEffectiveAuxiliaryResourcesCallback = null;
  constructor(activityTree, sequencingProcess, adlNav = null, eventCallback = null) {
    this.activityTree = activityTree;
    this.sequencingProcess = sequencingProcess;
    this.adlNav = adlNav;
    this.eventCallback = eventCallback;
    this.navigationLookAhead = new NavigationLookAhead(activityTree, sequencingProcess);
  }
  /**
   * Set callback to get effective hideLmsUi
   */
  setGetEffectiveHideLmsUiCallback(callback) {
    this.getEffectiveHideLmsUiCallback = callback;
  }
  /** Set callback used to resolve inherited auxiliary resources for the current activity. */
  setGetEffectiveAuxiliaryResourcesCallback(callback) {
    this.getEffectiveAuxiliaryResourcesCallback = callback;
  }
  /**
   * Get the navigation look-ahead instance
   */
  getNavigationLookAhead() {
    return this.navigationLookAhead;
  }
  /**
   * Navigation Request Process
   * Validates navigation requests and converts them to termination/sequencing requests
   * @spec SN Book: NB.2.1 (Navigation Request Process)
   * @param {NavigationRequestType} request - The navigation request
   * @param {string | null} targetActivityId - Target activity for choice/jump
   * @return {NavigationRequestResult} - The validation result
   */
  validateRequest(request, targetActivityId = null) {
    this.fireEvent("onNavigationRequestProcessing", { request, targetActivityId });
    const currentActivity = this.activityTree.currentActivity;
    switch (request) {
      case "start" /* START */:
        return this.validateStartRequest(currentActivity);
      case "resumeAll" /* RESUME_ALL */:
        return this.validateResumeRequest(currentActivity);
      case "continue" /* CONTINUE */:
        return this.validateContinueRequest(currentActivity);
      case "previous" /* PREVIOUS */:
        return this.validatePreviousRequest(currentActivity);
      case "choice" /* CHOICE */:
        return this.validateChoiceRequest(currentActivity, targetActivityId);
      case "jump" /* JUMP */:
        return this.validateJumpRequest(targetActivityId);
      case "exit" /* EXIT */:
        return this.validateExitRequest(currentActivity);
      case "exitAll" /* EXIT_ALL */:
        return this.validateExitAllRequest(currentActivity);
      case "abandon" /* ABANDON */:
        return this.validateAbandonRequest(currentActivity);
      case "abandonAll" /* ABANDON_ALL */:
        return this.validateAbandonAllRequest(currentActivity);
      case "suspendAll" /* SUSPEND_ALL */:
        return this.validateSuspendAllRequest(currentActivity);
      default:
        return new NavigationRequestResult(false, null, null, null, "NB.2.1-18");
    }
  }
  /**
   * Validate START request
   */
  validateStartRequest(currentActivity) {
    if (currentActivity !== null) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-1");
    }
    return new NavigationRequestResult(true, null, SequencingRequestType.START, null);
  }
  /**
   * Validate RESUME_ALL request
   */
  validateResumeRequest(currentActivity) {
    if (currentActivity !== null) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-2");
    }
    if (this.activityTree.suspendedActivity === null) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-3");
    }
    return new NavigationRequestResult(true, null, SequencingRequestType.RESUME_ALL, null);
  }
  /**
   * Validate CONTINUE request
   */
  validateContinueRequest(currentActivity) {
    if (!currentActivity) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-4");
    }
    if (!currentActivity.parent || !currentActivity.parent.sequencingControls.flow) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-5");
    }
    const continueTerminationRequest = currentActivity.isActive ? SequencingRequestType.EXIT : null;
    return new NavigationRequestResult(
      true,
      continueTerminationRequest,
      SequencingRequestType.CONTINUE,
      null
    );
  }
  /**
   * Validate PREVIOUS request
   */
  validatePreviousRequest(currentActivity) {
    if (!currentActivity) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-6");
    }
    if (!currentActivity.parent || !currentActivity.parent.sequencingControls.flow) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-7");
    }
    const forwardOnlyValidation = this.validateForwardOnlyConstraints(currentActivity);
    if (!forwardOnlyValidation.valid) {
      return new NavigationRequestResult(false, null, null, null, forwardOnlyValidation.exception);
    }
    const previousTerminationRequest = currentActivity.isActive ? SequencingRequestType.EXIT : null;
    return new NavigationRequestResult(
      true,
      previousTerminationRequest,
      SequencingRequestType.PREVIOUS,
      null
    );
  }
  /**
   * Validate CHOICE request
   */
  validateChoiceRequest(currentActivity, targetActivityId) {
    if (!targetActivityId) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-9");
    }
    const targetActivity = this.activityTree.getActivity(targetActivityId);
    if (!targetActivity) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-10");
    }
    const choiceValidation = this.validateChoicePath(currentActivity, targetActivity);
    if (!choiceValidation.valid) {
      return new NavigationRequestResult(false, null, null, null, choiceValidation.exception);
    }
    return new NavigationRequestResult(
      true,
      currentActivity?.isActive ? SequencingRequestType.EXIT : null,
      SequencingRequestType.CHOICE,
      targetActivityId
    );
  }
  /**
   * Validate JUMP request
   */
  validateJumpRequest(targetActivityId) {
    if (!targetActivityId) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-12");
    }
    return new NavigationRequestResult(true, null, SequencingRequestType.JUMP, targetActivityId);
  }
  /**
   * Validate EXIT request
   */
  validateExitRequest(currentActivity) {
    if (!currentActivity) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-13");
    }
    if (currentActivity === this.activityTree.root) {
      return new NavigationRequestResult(true, SequencingRequestType.EXIT_ALL, null, null);
    }
    return new NavigationRequestResult(true, SequencingRequestType.EXIT, null, null);
  }
  /**
   * Validate EXIT_ALL request
   */
  validateExitAllRequest(currentActivity) {
    if (!currentActivity) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-14");
    }
    return new NavigationRequestResult(true, SequencingRequestType.EXIT_ALL, null, null);
  }
  /**
   * Validate ABANDON request
   */
  validateAbandonRequest(currentActivity) {
    if (!currentActivity) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-15");
    }
    return new NavigationRequestResult(true, SequencingRequestType.ABANDON, null, null);
  }
  /**
   * Validate ABANDON_ALL request
   */
  validateAbandonAllRequest(currentActivity) {
    if (!currentActivity) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-16");
    }
    return new NavigationRequestResult(true, SequencingRequestType.ABANDON_ALL, null, null);
  }
  /**
   * Validate SUSPEND_ALL request
   */
  validateSuspendAllRequest(currentActivity) {
    if (!currentActivity) {
      return new NavigationRequestResult(false, null, null, null, "NB.2.1-17");
    }
    return new NavigationRequestResult(true, SequencingRequestType.SUSPEND_ALL, null, null);
  }
  /**
   * Enhanced Complex Choice Path Validation
   * Implements comprehensive choice validation with nested hierarchy support
   * @param {Activity | null} currentActivity - Current activity
   * @param {Activity} targetActivity - Target activity for choice
   * @return {{valid: boolean, exception: string | null}} - Validation result
   */
  validateChoicePath(currentActivity, targetActivity) {
    if (targetActivity.isHiddenFromChoice) {
      return { valid: false, exception: "NB.2.1-11" };
    }
    if (!targetActivity.isAvailable) {
      return { valid: false, exception: "NB.2.1-11" };
    }
    if (this.isActivityDisabled(targetActivity)) {
      return { valid: false, exception: "NB.2.1-11" };
    }
    if (findPreventingActivationAncestor(targetActivity)) {
      return { valid: false, exception: "NB.2.1-11" };
    }
    if (currentActivity) {
      const commonAncestor = this.findCommonAncestor(currentActivity, targetActivity);
      if (!commonAncestor) {
        return { valid: false, exception: "NB.2.1-11" };
      }
      let node = currentActivity;
      while (node && node !== commonAncestor) {
        if (node.isActive === true && node.sequencingControls && node.sequencingControls.choiceExit === false) {
          if (targetActivity !== node && !this.activityContains(node, targetActivity)) {
            return { valid: false, exception: "NB.2.1-11" };
          }
        }
        node = node.parent;
      }
      const constrainChoiceValidation = this.validateConstrainChoice(
        currentActivity,
        targetActivity,
        commonAncestor
      );
      if (!constrainChoiceValidation.valid) {
        return constrainChoiceValidation;
      }
      const choiceSetValidation = this.validateChoiceSet(
        currentActivity,
        targetActivity,
        commonAncestor
      );
      if (!choiceSetValidation.valid) {
        return choiceSetValidation;
      }
    }
    if (targetActivity.parent && !targetActivity.parent.sequencingControls.choice) {
      return { valid: false, exception: "NB.2.1-11" };
    }
    return { valid: true, exception: null };
  }
  /**
   * Enhanced Forward-Only Navigation Constraints
   * Handles forward-only constraints at different cluster levels
   * @param {Activity} currentActivity - Current activity
   * @return {{valid: boolean, exception: string | null}} - Validation result
   */
  validateForwardOnlyConstraints(currentActivity) {
    if (currentActivity.parent?.sequencingControls.forwardOnly) {
      return { valid: false, exception: "NB.2.1-8" };
    }
    let ancestor = currentActivity.parent?.parent;
    while (ancestor) {
      if (ancestor.sequencingControls.forwardOnly) {
        return { valid: false, exception: "NB.2.1-8" };
      }
      ancestor = ancestor.parent;
    }
    return { valid: true, exception: null };
  }
  /**
   * Enhanced constrainChoice Control Validation
   * Implements proper constrainChoice validation in nested hierarchies
   * @param {Activity} currentActivity - Current activity
   * @param {Activity} targetActivity - Target activity
   * @param {Activity} commonAncestor - Common ancestor
   * @return {{valid: boolean, exception: string | null}} - Validation result
   */
  validateConstrainChoice(currentActivity, targetActivity, commonAncestor) {
    if (!validateConstrainedChoice(currentActivity, targetActivity)) {
      return { valid: false, exception: "NB.2.1-11" };
    }
    return this.validateAncestors(commonAncestor, currentActivity, targetActivity);
  }
  /**
   * Validate Choice Set Constraints
   * Validates choice sets with multiple targets
   * @param {Activity} _currentActivity - Current activity (unused but part of interface)
   * @param {Activity} targetActivity - Target activity
   * @param {Activity} commonAncestor - Common ancestor
   * @return {{valid: boolean, exception: string | null}} - Validation result
   */
  validateChoiceSet(_currentActivity, targetActivity, commonAncestor) {
    if (!this.activityContains(commonAncestor, targetActivity) && targetActivity !== commonAncestor) {
      return { valid: false, exception: "NB.2.1-11" };
    }
    let node = targetActivity;
    while (node && node !== commonAncestor) {
      if (!node.isAvailable || node.isHiddenFromChoice || this.isActivityDisabled(node)) {
        return { valid: false, exception: "NB.2.1-11" };
      }
      node = node.parent;
    }
    return { valid: true, exception: null };
  }
  /**
   * Check if activity is disabled
   * @param {Activity} activity - Activity to check
   * @return {boolean} - True if disabled
   */
  isActivityDisabled(activity) {
    if (!activity.isAvailable) {
      return true;
    }
    if (activity.isHiddenFromChoice) {
      return true;
    }
    const preConditionResult = this.evaluatePreConditionRulesForChoice(activity);
    if (!preConditionResult) {
      return false;
    }
    return preConditionResult === RuleActionType.DISABLED || preConditionResult === RuleActionType.HIDE_FROM_CHOICE || preConditionResult === RuleActionType.STOP_FORWARD_TRAVERSAL;
  }
  /**
   * Find child activity that contains the target activity
   * @param {Activity} parent - Parent activity
   * @param {Activity} target - Target activity to find
   * @return {Activity | null} - Child activity containing target
   */
  findChildContaining(parent, target) {
    for (const child of parent.children) {
      if (child === target) {
        return child;
      }
      if (this.activityContains(child, target)) {
        return child;
      }
    }
    return null;
  }
  /**
   * Check if an activity contains another activity in its hierarchy
   * @param {Activity} container - Container activity
   * @param {Activity} target - Target activity
   * @return {boolean} - True if container contains target
   */
  activityContains(container, target) {
    let current = target;
    while (current) {
      if (current === container) {
        return true;
      }
      current = current.parent;
    }
    return false;
  }
  /**
   * Find common ancestor between two activities
   */
  findCommonAncestor(activity1, activity2) {
    const ancestors1 = [];
    let current = activity1;
    while (current) {
      ancestors1.push(current);
      current = current.parent;
    }
    current = activity2;
    while (current) {
      if (ancestors1.includes(current)) {
        return current;
      }
      current = current.parent;
    }
    return null;
  }
  /**
   * Validate ancestor-level constraints
   * @param {Activity} ancestor - Ancestor activity
   * @param {Activity} currentActivity - Current activity
   * @param {Activity} targetActivity - Target activity
   * @return {{valid: boolean, exception: string | null}} - Validation result
   */
  validateAncestors(ancestor, currentActivity, targetActivity) {
    if (targetActivity === ancestor) {
      return { valid: true, exception: null };
    }
    const children = ancestor.children;
    if (!children || children.length === 0) {
      return { valid: true, exception: null };
    }
    const currentTop = this.findChildContaining(ancestor, currentActivity);
    const targetTop = this.findChildContaining(ancestor, targetActivity);
    if (!currentTop || !targetTop) {
      return { valid: false, exception: "NB.2.1-11" };
    }
    const currentIndex = children.indexOf(currentTop);
    const targetIndex = children.indexOf(targetTop);
    if (ancestor.sequencingControls.forwardOnly && targetIndex < currentIndex) {
      return { valid: false, exception: "NB.2.1-8" };
    }
    const traversalStopIndex = children.findIndex(
      (child) => child?.sequencingControls.stopForwardTraversal
    );
    if (currentTop.sequencingControls.stopForwardTraversal && targetIndex > currentIndex) {
      return { valid: false, exception: "NB.2.1-11" };
    }
    if (traversalStopIndex !== -1 && targetIndex > traversalStopIndex) {
      return { valid: false, exception: "NB.2.1-11" };
    }
    if (targetIndex > currentIndex && ancestor.sequencingControls.forwardOnly) {
      for (let i = currentIndex + 1; i < targetIndex; i++) {
        const between = children[i];
        if (!between) {
          continue;
        }
        if (between.sequencingControls.stopForwardTraversal) {
          return { valid: false, exception: "NB.2.1-11" };
        }
        if (this.isActivityMandatory(between) && !this.isActivityCompleted(between)) {
          return { valid: false, exception: "NB.2.1-11" };
        }
      }
    }
    return { valid: true, exception: null };
  }
  /** Helper: mandatory activity detection (mirrors SequencingProcess behavior) */
  isActivityMandatory(activity) {
    if (!activity.isAvailable || activity.isHiddenFromChoice) {
      return false;
    }
    const preConditionResult = this.evaluatePreConditionRulesForChoice(activity);
    if (preConditionResult === RuleActionType.SKIP || preConditionResult === RuleActionType.DISABLED || preConditionResult === RuleActionType.HIDE_FROM_CHOICE || preConditionResult === RuleActionType.STOP_FORWARD_TRAVERSAL) {
      return false;
    }
    if (this.isActivityDisabled(activity)) {
      return false;
    }
    return activity.mandatory !== false;
  }
  /** Helper: completed-state check (mirrors SequencingProcess behavior) */
  isActivityCompleted(activity) {
    if (!activity.isAvailable || activity.isHiddenFromChoice) {
      return true;
    }
    const preConditionResult = this.evaluatePreConditionRulesForChoice(activity);
    if (preConditionResult === RuleActionType.SKIP || preConditionResult === RuleActionType.DISABLED || preConditionResult === RuleActionType.HIDE_FROM_CHOICE || preConditionResult === RuleActionType.STOP_FORWARD_TRAVERSAL) {
      return true;
    }
    if (this.isActivityDisabled(activity)) {
      return true;
    }
    return activity.completionStatus === "completed" || activity.successStatus === "passed" || activity.successStatus === "passed";
  }
  /**
   * Evaluate pre-condition rules for choice navigation
   * @param {Activity} activity - Activity to evaluate
   * @return {string | null} - Rule result or null
   */
  evaluatePreConditionRulesForChoice(activity) {
    if (!activity.sequencingRules) {
      return null;
    }
    const action = activity.sequencingRules.evaluatePreConditionRules(
      activity,
      this.sequencingProcess.now,
      this.sequencingProcess.getAttemptElapsedSecondsHook
    );
    if (action) {
      return action;
    }
    return null;
  }
  /**
   * Update navigation validity in ADL nav
   * Called after activity delivery and after rollup to update navigation button states
   */
  updateNavigationValidity() {
    if (!this.adlNav || !this.activityTree.currentActivity) {
      return;
    }
    this.navigationLookAhead.invalidateCache();
    const continueValid = this.navigationLookAhead.predictContinueEnabled();
    try {
      this.adlNav.request_valid.continue = continueValid ? "true" : "false";
    } catch (e) {
    }
    const previousValid = this.navigationLookAhead.predictPreviousEnabled();
    try {
      this.adlNav.request_valid.previous = previousValid ? "true" : "false";
    } catch (e) {
    }
    const allActivities = this.activityTree.getAllActivities();
    const choiceMap = {};
    const jumpMap = {};
    for (const act of allActivities) {
      const choiceRes = this.validateRequest("choice" /* CHOICE */, act.id);
      choiceMap[act.id] = choiceRes.valid ? "true" : "false";
      jumpMap[act.id] = this.predictJumpEnabled(act.id) ? "true" : "false";
    }
    const hideLmsUi = this.getEffectiveHideLmsUiCallback ? this.getEffectiveHideLmsUiCallback(this.activityTree.currentActivity) : [];
    const auxiliaryResources = this.getEffectiveAuxiliaryResourcesCallback ? this.getEffectiveAuxiliaryResourcesCallback(this.activityTree.currentActivity) : [];
    const update = {
      continue: continueValid,
      previous: previousValid,
      choice: choiceMap,
      jump: jumpMap,
      hideLmsUi,
      auxiliaryResources
    };
    this.fireEvent("onNavigationValidityUpdate", update);
  }
  /**
   * Get navigation look-ahead predictions
   * Provides UI with navigation button states before user interaction
   * @return {NavigationPredictions} - Current navigation predictions
   */
  getAllPredictions() {
    return this.navigationLookAhead.getAllPredictions();
  }
  /**
   * Predict if Continue navigation would succeed
   * @return {boolean} - True if Continue would succeed
   */
  predictContinueEnabled() {
    return this.navigationLookAhead.predictContinueEnabled();
  }
  /**
   * Predict if Previous navigation would succeed
   * @return {boolean} - True if Previous would succeed
   */
  predictPreviousEnabled() {
    return this.navigationLookAhead.predictPreviousEnabled();
  }
  /** Predict if jump to the target leaf would succeed. */
  predictJumpEnabled(activityId) {
    return this.navigationLookAhead.predictJumpEnabled(activityId);
  }
  /**
   * Predict if choice to specific activity would succeed
   * @param {string} activityId - Target activity ID
   * @return {boolean} - True if choice would succeed
   */
  predictChoiceEnabled(activityId) {
    return this.navigationLookAhead.predictChoiceEnabled(activityId);
  }
  /**
   * Get list of all activities that can be chosen
   * @return {string[]} - Array of activity IDs available for choice
   */
  getAvailableChoices() {
    return this.navigationLookAhead.getAvailableChoices();
  }
  /**
   * Invalidate navigation prediction cache
   * Called when state changes that affect navigation
   */
  invalidateCache() {
    this.navigationLookAhead.invalidateCache();
  }
  /**
   * Fire a sequencing event
   * @param {string} eventType - The type of event
   * @param {any} data - Event data
   */
  fireEvent(eventType, data) {
    try {
      if (this.eventCallback) {
        this.eventCallback(eventType, data);
      }
    } catch (error) {
      console.warn(`Failed to fire sequencing event ${eventType}: ${error}`);
    }
  }
}

class GlobalObjectiveService {
  globalObjectiveMap = /* @__PURE__ */ new Map();
  eventCallback = null;
  constructor(eventCallback) {
    this.eventCallback = eventCallback || null;
  }
  /**
   * Initialize Global Objective Map
   * Sets up the global objective map for cross-activity objective synchronization
   * @param {Activity | null} root - Root activity to initialize from
   */
  initialize(root) {
    try {
      this.globalObjectiveMap.clear();
      if (root) {
        this.collectObjectives(root);
      }
      this.fireEvent("onGlobalObjectiveMapInitialized", {
        objectiveCount: this.globalObjectiveMap.size,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch (error) {
      this.fireEvent("onGlobalObjectiveMapError", {
        error: error instanceof Error ? error.message : String(error),
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
  }
  /**
   * Collect Global Objectives
   * Recursively collects global objectives from the activity tree
   * @param {Activity} activity - Activity to collect objectives from
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - global objective map contains mapped objective state
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score fields are unknown until written
   */
  collectObjectives(activity) {
    const objectives = activity.getAllObjectives();
    for (const objective of objectives) {
      for (const mapInfo of objective.mapInfo) {
        const targetId = mapInfo.targetObjectiveID || objective.id;
        if (!this.globalObjectiveMap.has(targetId)) {
          this.globalObjectiveMap.set(targetId, {
            id: targetId,
            satisfiedStatus: objective.satisfiedStatus,
            satisfiedStatusKnown: objective.satisfiedStatusKnown || objective.progressStatus,
            normalizedMeasure: objective.normalizedMeasure,
            normalizedMeasureKnown: objective.measureStatus,
            rawScore: "",
            rawScoreKnown: false,
            minScore: "",
            minScoreKnown: false,
            maxScore: "",
            maxScoreKnown: false,
            progressMeasure: objective.progressMeasure,
            progressMeasureKnown: objective.progressMeasureStatus,
            completionStatus: objective.completionStatus,
            completionStatusKnown: objective.completionStatus !== CompletionStatus.UNKNOWN,
            readSatisfiedStatus: mapInfo.readSatisfiedStatus ?? false,
            writeSatisfiedStatus: mapInfo.writeSatisfiedStatus ?? false,
            readNormalizedMeasure: mapInfo.readNormalizedMeasure ?? false,
            writeNormalizedMeasure: mapInfo.writeNormalizedMeasure ?? false,
            readProgressMeasure: mapInfo.readProgressMeasure ?? false,
            writeProgressMeasure: mapInfo.writeProgressMeasure ?? false,
            readCompletionStatus: mapInfo.readCompletionStatus ?? false,
            writeCompletionStatus: mapInfo.writeCompletionStatus ?? false,
            readRawScore: mapInfo.readRawScore ?? false,
            writeRawScore: mapInfo.writeRawScore ?? false,
            readMinScore: mapInfo.readMinScore ?? false,
            writeMinScore: mapInfo.writeMinScore ?? false,
            readMaxScore: mapInfo.readMaxScore ?? false,
            writeMaxScore: mapInfo.writeMaxScore ?? false,
            satisfiedByMeasure: objective.satisfiedByMeasure,
            minNormalizedMeasure: objective.minNormalizedMeasure,
            updateAttemptData: mapInfo.updateAttemptData ?? objective.isPrimary
          });
        }
      }
    }
    for (const child of activity.children) {
      this.collectObjectives(child);
    }
  }
  /**
   * Get Global Objective Map
   * Returns the current global objective map for external access
   * @return {Map<string, any>} - Current global objective map
   */
  getMap() {
    return this.globalObjectiveMap;
  }
  /**
   * Snapshot the Global Objective Map
   * Provides a serializable copy for persistence consumers
   * @return {Record<string, any>} - Plain-object snapshot of global objectives
   */
  getSnapshot() {
    return this.serialize();
  }
  /**
   * Restore Global Objective Map
   * Replaces the current map contents with persisted data
   * @param {Record<string, any>} snapshot - Serialized global objective map
   */
  restoreSnapshot(snapshot) {
    this.restore(snapshot);
  }
  /**
   * Update Global Objective
   * Updates a specific global objective with new data
   * @param {string} objectiveId - Objective ID to update
   * @param {any} objectiveData - New objective data
   */
  updateObjective(objectiveId, objectiveData) {
    try {
      this.globalObjectiveMap.set(objectiveId, {
        ...this.globalObjectiveMap.get(objectiveId),
        ...objectiveData,
        lastUpdated: (/* @__PURE__ */ new Date()).toISOString()
      });
      this.fireEvent("onGlobalObjectiveUpdated", {
        objectiveId,
        data: objectiveData,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch (error) {
      this.fireEvent("onGlobalObjectiveUpdateError", {
        objectiveId,
        error: error instanceof Error ? error.message : String(error),
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
  }
  /**
   * Synchronize global objectives from activity states
   * Called after CMI changes that affect objective status to update global objective mappings
   * This ensures that preconditions based on global objectives are properly evaluated
   * @param {Activity | null} root - Root activity to synchronize from
   * @param {RollupProcess} rollupProcess - Rollup process for mapping
   */
  synchronize(root, rollupProcess) {
    if (!root) {
      return;
    }
    rollupProcess.processGlobalObjectiveMapping(root, this.globalObjectiveMap);
  }
  /**
   * Get a specific global objective by ID
   * @param {string} objectiveId - The objective ID
   * @return {any | undefined} - The objective data or undefined
   */
  getObjective(objectiveId) {
    return this.globalObjectiveMap.get(objectiveId);
  }
  /**
   * Check if a global objective exists
   * @param {string} objectiveId - The objective ID
   * @return {boolean} - True if exists
   */
  hasObjective(objectiveId) {
    return this.globalObjectiveMap.has(objectiveId);
  }
  /**
   * Get all global objective IDs
   * @return {string[]} - Array of objective IDs
   */
  getObjectiveIds() {
    return Array.from(this.globalObjectiveMap.keys());
  }
  /**
   * Get the count of global objectives
   * @return {number} - Number of global objectives
   */
  getObjectiveCount() {
    return this.globalObjectiveMap.size;
  }
  /**
   * Clear all global objectives
   */
  clear() {
    this.globalObjectiveMap.clear();
    this.fireEvent("onGlobalObjectiveMapCleared", {
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  /**
   * Serialize the global objective map
   * @return {Record<string, any>} - Serialized global objectives
   */
  serialize() {
    const serialized = {};
    this.globalObjectiveMap.forEach((data, id) => {
      serialized[id] = { ...data };
    });
    return serialized;
  }
  /**
   * Restore the global objective map from serialized data
   * @param {Record<string, any>} mapData - Serialized global objective map
   */
  restore(mapData) {
    this.globalObjectiveMap.clear();
    if (!mapData) {
      return;
    }
    for (const [id, data] of Object.entries(mapData)) {
      this.globalObjectiveMap.set(id, { ...data });
    }
    this.fireEvent("onGlobalObjectiveMapRestored", {
      objectiveCount: this.globalObjectiveMap.size,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  /**
   * Fire a sequencing event
   * @param {string} eventType - The type of event
   * @param {any} data - Event data
   */
  fireEvent(eventType, data) {
    try {
      if (this.eventCallback) {
        this.eventCallback(eventType, data);
      }
    } catch (error) {
      console.warn(`Failed to fire global objective event ${eventType}: ${error}`);
    }
  }
}

class SequencingStateManager {
  activityTree;
  globalObjectiveService;
  rollupProcess;
  adlNav;
  eventCallback;
  getEffectiveHideLmsUiCallback = null;
  getEffectiveAuxiliaryResourcesCallback = null;
  contentDeliveredGetter = null;
  contentDeliveredSetter = null;
  constructor(activityTree, globalObjectiveService, rollupProcess, adlNav = null, eventCallback = null) {
    this.activityTree = activityTree;
    this.globalObjectiveService = globalObjectiveService;
    this.rollupProcess = rollupProcess;
    this.adlNav = adlNav;
    this.eventCallback = eventCallback;
  }
  /**
   * Set callback to get effective hideLmsUi
   */
  setGetEffectiveHideLmsUiCallback(callback) {
    this.getEffectiveHideLmsUiCallback = callback;
  }
  /**
   * Set callback to get effective auxiliary resources
   */
  setGetEffectiveAuxiliaryResourcesCallback(callback) {
    this.getEffectiveAuxiliaryResourcesCallback = callback;
  }
  /**
   * Set getter/setter for content delivered flag
   */
  setContentDeliveredAccessors(getter, setter) {
    this.contentDeliveredGetter = getter;
    this.contentDeliveredSetter = setter;
  }
  /**
   * Get Sequencing State for Persistence
   * Returns the current state of the sequencing engine for multi-session support
   * @return {SequencingState} - Serializable sequencing state
   */
  getState() {
    return {
      version: "1.0",
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      contentDelivered: this.contentDeliveredGetter ? this.contentDeliveredGetter() : false,
      currentActivity: this.activityTree.currentActivity?.id || null,
      suspendedActivity: this.activityTree.suspendedActivity?.id || null,
      activityStates: this.serializeActivities(),
      navigationState: this.getNavigationState(),
      globalObjectiveMap: this.globalObjectiveService.getSnapshot()
    };
  }
  /**
   * Restore Sequencing State from Persistence
   * Restores the sequencing engine state from a previous session
   * @param {SequencingState} state - Previously saved sequencing state
   * @return {boolean} - True if restoration was successful
   */
  restoreState(state) {
    try {
      if (!state || state.version !== "1.0") {
        console.warn("Incompatible sequencing state version");
        return false;
      }
      if (this.contentDeliveredSetter) {
        this.contentDeliveredSetter(state.contentDelivered || false);
      }
      if (state.globalObjectiveMap) {
        this.globalObjectiveService.restoreSnapshot(state.globalObjectiveMap);
      }
      if (state.activityStates) {
        this.deserializeActivities(state.activityStates);
      }
      if (state.currentActivity) {
        const currentActivity = this.activityTree.getActivity(state.currentActivity);
        if (currentActivity) {
          const currentActivityState = state.activityStates?.[state.currentActivity];
          const isLegacySuspendedRootPointer = currentActivity === this.activityTree.root && !!state.suspendedActivity && currentActivityState?.isActive === false && currentActivityState?.isSuspended === true;
          if (isLegacySuspendedRootPointer) {
            this.activityTree.setCurrentActivityWithoutActivation(null);
          } else if (!state.activityStates) {
            this.activityTree.currentActivity = currentActivity;
            currentActivity.isActive = true;
          } else {
            this.activityTree.setCurrentActivityWithoutActivation(currentActivity);
            currentActivity.isActive = currentActivityState?.isActive ?? true;
          }
        }
      } else if (state.currentActivity === null) {
        this.activityTree.setCurrentActivityWithoutActivation(null);
      }
      if (state.suspendedActivity) {
        const suspendedActivity = this.activityTree.getActivity(state.suspendedActivity);
        if (suspendedActivity) {
          this.activityTree.suspendedActivity = suspendedActivity;
          suspendedActivity.isSuspended = true;
        }
      } else if (state.suspendedActivity === null) {
        this.activityTree.suspendedActivity = null;
      }
      if (state.navigationState) {
        this.restoreNavigationState(state.navigationState);
      }
      if (this.activityTree.root) {
        this.globalObjectiveService.synchronize(this.activityTree.root, this.rollupProcess);
      }
      console.debug("Sequencing state restored successfully");
      return true;
    } catch (error) {
      console.error(`Failed to restore sequencing state: ${error}`);
      return false;
    }
  }
  /**
   * Serialize Activity States
   * Creates a serializable representation of all activity states
   * @return {Record<string, ActivityStateData>} - Serialized activity states
   */
  serializeActivities() {
    const states = {};
    const serializeActivity = (activity) => {
      states[activity.id] = {
        id: activity.id,
        title: activity.title,
        isActive: activity.isActive,
        isSuspended: activity.isSuspended,
        isCompleted: activity.isCompleted,
        completionStatus: activity.completionStatus,
        successStatus: activity.successStatus,
        attemptCount: activity.attemptCount,
        objectiveInfoAvailableInCurrentParentAttempt: activity.objectiveInfoAvailableInCurrentParentAttempt,
        progressInfoAvailableInCurrentParentAttempt: activity.progressInfoAvailableInCurrentParentAttempt,
        attemptCompletionAmount: activity.attemptCompletionAmount,
        attemptCompletionAmountStatus: activity.attemptCompletionAmountStatus,
        attemptAbsoluteDurationValue: activity.attemptAbsoluteDurationValue,
        attemptExperiencedDuration: activity.attemptExperiencedDuration,
        activityAbsoluteDurationValue: activity.activityAbsoluteDurationValue,
        activityExperiencedDuration: activity.activityExperiencedDuration,
        objectiveSatisfiedStatus: activity.objectiveSatisfiedStatus,
        objectiveSatisfiedStatusKnown: activity.objectiveSatisfiedStatusKnown,
        objectiveMeasureStatus: activity.objectiveMeasureStatus,
        objectiveNormalizedMeasure: activity.objectiveNormalizedMeasure,
        progressMeasure: activity.progressMeasure,
        progressMeasureStatus: activity.progressMeasureStatus,
        isAvailable: activity.isAvailable,
        isHiddenFromChoice: activity.isHiddenFromChoice,
        location: activity.location,
        attemptAbsoluteStartTime: activity.attemptAbsoluteStartTime,
        objectives: activity.getObjectiveStateSnapshot(),
        auxiliaryResources: activity.auxiliaryResources,
        selectionRandomizationState: {
          selectionCountStatus: activity.sequencingControls.selectionCountStatus,
          reorderChildren: activity.sequencingControls.reorderChildren,
          childOrder: activity.children.map((child) => child.id),
          selectedChildIds: activity.children.filter((child) => child.isAvailable).map((child) => child.id),
          hiddenFromChoiceChildIds: activity.children.filter((child) => child.isHiddenFromChoice).map((child) => child.id)
        }
      };
      for (const child of activity.children) {
        serializeActivity(child);
      }
    };
    if (this.activityTree.root) {
      serializeActivity(this.activityTree.root);
    }
    return states;
  }
  /**
   * Deserialize Activity States
   * Restores activity states from serialized data
   * @param {Record<string, ActivityStateData>} states - Serialized activity states
   */
  deserializeActivities(states) {
    const restoreActivity = (activity) => {
      const state = states[activity.id];
      if (state) {
        activity.isActive = state.isActive || false;
        activity.isSuspended = state.isSuspended || false;
        activity.isCompleted = state.isCompleted || false;
        activity.completionStatus = state.completionStatus || "unknown";
        activity.attemptCount = state.attemptCount || 0;
        activity.objectiveInfoAvailableInCurrentParentAttempt = state.objectiveInfoAvailableInCurrentParentAttempt ?? true;
        activity.progressInfoAvailableInCurrentParentAttempt = state.progressInfoAvailableInCurrentParentAttempt ?? true;
        activity.attemptCompletionAmount = state.attemptCompletionAmount || 0;
        activity.attemptCompletionAmountStatus = state.attemptCompletionAmountStatus ?? false;
        activity.attemptAbsoluteDurationValue = state.attemptAbsoluteDurationValue || "PT0H0M0S";
        activity.attemptExperiencedDuration = state.attemptExperiencedDuration || "PT0H0M0S";
        activity.activityAbsoluteDurationValue = state.activityAbsoluteDurationValue || "PT0H0M0S";
        activity.activityExperiencedDuration = state.activityExperiencedDuration || "PT0H0M0S";
        activity.objectiveSatisfiedStatus = state.objectiveSatisfiedStatus || false;
        activity.objectiveSatisfiedStatusKnown = state.objectiveSatisfiedStatusKnown ?? state.successStatus !== "unknown";
        activity.successStatus = state.successStatus || "unknown";
        activity.objectiveMeasureStatus = state.objectiveMeasureStatus || false;
        activity.objectiveNormalizedMeasure = state.objectiveNormalizedMeasure || 0;
        activity.progressMeasure = state.progressMeasure ?? 0;
        activity.progressMeasureStatus = state.progressMeasureStatus || false;
        activity.isAvailable = state.isAvailable !== false;
        activity.isHiddenFromChoice = state.isHiddenFromChoice === true;
        activity.location = state.location || "";
        activity.attemptAbsoluteStartTime = state.attemptAbsoluteStartTime || "";
        if (Array.isArray(state.auxiliaryResources)) {
          activity.auxiliaryResources = state.auxiliaryResources;
        }
        if (state.objectives) {
          activity.applyObjectiveStateSnapshot(state.objectives);
        }
      }
      for (const child of activity.children) {
        restoreActivity(child);
      }
      if (state?.selectionRandomizationState) {
        const selectionState = state.selectionRandomizationState;
        const sequencingControls = activity.sequencingControls;
        if (selectionState.selectionCountStatus !== void 0) {
          sequencingControls.selectionCountStatus = selectionState.selectionCountStatus;
        }
        if (selectionState.reorderChildren !== void 0) {
          sequencingControls.reorderChildren = selectionState.reorderChildren;
        }
        if (selectionState.childOrder && selectionState.childOrder.length > 0) {
          activity.setChildOrder(selectionState.childOrder);
        }
        const selectedSet = Array.isArray(selectionState.selectedChildIds) ? new Set(selectionState.selectedChildIds) : null;
        const hiddenSet = Array.isArray(selectionState.hiddenFromChoiceChildIds) ? new Set(selectionState.hiddenFromChoiceChildIds) : null;
        if (selectedSet || hiddenSet) {
          for (const child of activity.children) {
            if (selectedSet) {
              const isSelected = selectedSet.has(child.id);
              child.isAvailable = isSelected;
              if (!hiddenSet) {
                child.isHiddenFromChoice = !isSelected;
              }
            }
            if (hiddenSet) {
              child.isHiddenFromChoice = hiddenSet.has(child.id);
            }
          }
        }
        activity.setProcessedChildren(activity.children.filter((child) => child.isAvailable));
      } else {
        activity.resetProcessedChildren();
      }
    };
    if (this.activityTree.root) {
      restoreActivity(this.activityTree.root);
    }
  }
  /**
   * Get Navigation State
   * Returns current navigation validity and ADL nav state
   * @return {NavigationState | null} - Navigation state
   */
  getNavigationState() {
    if (!this.adlNav) {
      return null;
    }
    const hideLmsUi = this.getEffectiveHideLmsUiCallback ? this.getEffectiveHideLmsUiCallback(this.activityTree.currentActivity) : [];
    const auxiliaryResources = this.getEffectiveAuxiliaryResourcesCallback ? this.getEffectiveAuxiliaryResourcesCallback(this.activityTree.currentActivity) : [];
    return {
      request: this.adlNav.request || "_none_",
      requestValid: {
        continue: this.adlNav.request_valid?.continue || "false",
        previous: this.adlNav.request_valid?.previous || "false",
        // choice and jump are dynamically evaluated at runtime, so we store "unknown"
        choice: "unknown",
        jump: "unknown",
        exit: this.adlNav.request_valid?.exit || "false",
        exitAll: this.adlNav.request_valid?.exitAll || "false",
        abandon: this.adlNav.request_valid?.abandon || "false",
        abandonAll: this.adlNav.request_valid?.abandonAll || "false",
        suspendAll: this.adlNav.request_valid?.suspendAll || "false"
      },
      hideLmsUi,
      auxiliaryResources
    };
  }
  /**
   * Restore Navigation State
   * Restores ADL navigation state
   * @param {NavigationState} navState - Navigation state to restore
   */
  restoreNavigationState(navState) {
    if (!this.adlNav || !navState) {
      return;
    }
    try {
      if (navState.requestValid) {
        const requestValid = navState.requestValid;
        this.adlNav.request_valid.continue = requestValid.continue || "false";
        this.adlNav.request_valid.previous = requestValid.previous || "false";
        this.adlNav.request_valid.exit = requestValid.exit || "false";
        this.adlNav.request_valid.exitAll = requestValid.exitAll || "false";
        this.adlNav.request_valid.abandon = requestValid.abandon || "false";
        this.adlNav.request_valid.abandonAll = requestValid.abandonAll || "false";
        this.adlNav.request_valid.suspendAll = requestValid.suspendAll || "false";
      }
    } catch (error) {
      console.warn(`Could not fully restore navigation state: ${error}`);
    }
  }
  /**
   * Get complete suspension state including activity tree and global objectives
   * Captures all state needed to restore sequencing after suspend/resume
   * @return {SuspensionState} - Complete suspension state
   */
  getSuspensionState() {
    const state = {
      activityTree: this.activityTree.root ? this.activityTree.root.getSuspensionState() : null,
      currentActivityId: this.activityTree.currentActivity?.id || null,
      suspendedActivityId: this.activityTree.suspendedActivity?.id || null,
      globalObjectives: this.globalObjectiveService.getSnapshot(),
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.fireEvent("onSuspensionStateCaptured", {
      hasActivityTree: !!state.activityTree,
      currentActivityId: state.currentActivityId,
      suspendedActivityId: state.suspendedActivityId,
      globalObjectiveCount: Object.keys(state.globalObjectives).length,
      timestamp: state.timestamp
    });
    return state;
  }
  /**
   * Restore complete suspension state including activity tree and global objectives
   * Restores all state needed to resume from suspended state
   * @param {SuspensionState} state - Suspension state to restore
   */
  restoreSuspensionState(state) {
    if (!state) {
      this.fireEvent("onSuspensionStateRestoreError", {
        error: "No suspension state provided",
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
      return;
    }
    try {
      if (state.globalObjectives) {
        this.globalObjectiveService.restoreSnapshot(state.globalObjectives);
      }
      if (state.activityTree && this.activityTree.root) {
        this.activityTree.root.restoreSuspensionState(state.activityTree);
      }
      if (state.currentActivityId !== void 0) {
        const currentActivity = state.currentActivityId ? this.activityTree.getActivity(state.currentActivityId) : null;
        this.activityTree.currentActivity = currentActivity ?? null;
      }
      if (state.suspendedActivityId !== void 0) {
        const suspendedActivity = state.suspendedActivityId ? this.activityTree.getActivity(state.suspendedActivityId) : null;
        this.activityTree.suspendedActivity = suspendedActivity ?? null;
      }
      this.fireEvent("onSuspensionStateRestored", {
        currentActivityId: state.currentActivityId,
        suspendedActivityId: state.suspendedActivityId,
        globalObjectiveCount: state.globalObjectives ? Object.keys(state.globalObjectives).length : 0,
        originalTimestamp: state.timestamp,
        restoreTimestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch (error) {
      this.fireEvent("onSuspensionStateRestoreError", {
        error: error instanceof Error ? error.message : String(error),
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
      throw error;
    }
  }
  /**
   * Fire a sequencing event
   * @param {string} eventType - The type of event
   * @param {any} data - Event data
   */
  fireEvent(eventType, data) {
    try {
      if (this.eventCallback) {
        this.eventCallback(eventType, data);
      }
    } catch (error) {
      console.warn(`Failed to fire state manager event ${eventType}: ${error}`);
    }
  }
}

class OverallSequencingProcess {
  // Core dependencies
  activityTree;
  sequencingProcess;
  rollupProcess;
  adlNav;
  eventCallback = null;
  // Extracted services
  terminationHandler;
  deliveryHandler;
  navigationValidityService;
  globalObjectiveService;
  stateManager;
  deliveryValidator;
  navigationLookAhead;
  // Configuration
  enhancedDeliveryValidation;
  is4thEdition;
  constructor(activityTree, sequencingProcess, rollupProcess, adlNav = null, eventCallback = null, options) {
    this.activityTree = activityTree;
    this.sequencingProcess = sequencingProcess;
    this.rollupProcess = rollupProcess;
    this.adlNav = adlNav;
    this.eventCallback = eventCallback;
    this.enhancedDeliveryValidation = options?.enhancedDeliveryValidation === true;
    this.is4thEdition = options?.is4thEdition || false;
    this.globalObjectiveService = new GlobalObjectiveService(eventCallback || void 0);
    this.globalObjectiveService.initialize(activityTree.root);
    const deliveryValidatorOptions = {};
    if (options?.now) {
      deliveryValidatorOptions.now = options.now;
    }
    this.deliveryValidator = new DeliveryValidator(
      activityTree,
      eventCallback,
      deliveryValidatorOptions,
      () => sequencingProcess.getRuleEngine()
    );
    const terminationOptions = {};
    if (options?.getCMIData) {
      terminationOptions.getCMIData = options.getCMIData;
    }
    if (options?.is4thEdition !== void 0) {
      terminationOptions.is4thEdition = options.is4thEdition;
    }
    this.terminationHandler = new TerminationHandler(
      activityTree,
      sequencingProcess,
      rollupProcess,
      this.globalObjectiveService.getMap(),
      eventCallback,
      terminationOptions
    );
    const deliveryOptions = {};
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
      deliveryOptions
    );
    this.navigationValidityService = new NavigationValidityService(
      activityTree,
      sequencingProcess,
      adlNav,
      eventCallback
    );
    this.stateManager = new SequencingStateManager(
      activityTree,
      this.globalObjectiveService,
      rollupProcess,
      adlNav,
      eventCallback
    );
    this.navigationLookAhead = this.navigationValidityService.getNavigationLookAhead();
    this.navigationLookAhead.setCheckDeliveryLimitsCallback(
      (activity) => this.deliveryValidator.checkLimitConditions(activity, false)
    );
    this.setupCallbacks();
  }
  /**
   * Set up callbacks between components
   */
  setupCallbacks() {
    this.terminationHandler.setInvalidateCacheCallback(() => {
      this.navigationLookAhead.invalidateCache();
    });
    const evaluationContext = new ObjectiveEvaluationContext(
      this.activityTree,
      this.globalObjectiveService.getMap()
    );
    this.sequencingProcess?.setActivityEvaluationCallback(
      (activity, target) => evaluationContext.project(activity, target)
    );
    this.deliveryHandler.setEndAttemptCallback(
      (activity) => this.terminationHandler.endAttempt(activity)
    );
    this.deliveryHandler.setCheckActivityCallback(
      (activity, target) => this.deliveryValidator.checkActivity(evaluationContext.project(activity, target))
    );
    this.deliveryHandler.setInvalidateCacheCallback(() => {
      this.navigationLookAhead.invalidateCache();
    });
    this.deliveryHandler.setUpdateNavigationValidityCallback(() => {
      this.navigationValidityService.updateNavigationValidity();
    });
    this.deliveryHandler.setClearSuspendedActivityCallback(() => {
      this.terminationHandler.clearSuspendedActivity();
    });
    this.deliveryValidator.setContentDeliveredGetter(
      () => this.deliveryHandler.hasContentBeenDelivered()
    );
    this.navigationValidityService.setGetEffectiveHideLmsUiCallback(
      (activity) => this.deliveryHandler.getEffectiveHideLmsUi(activity)
    );
    this.navigationValidityService.setGetEffectiveAuxiliaryResourcesCallback(
      (activity) => this.deliveryHandler.getEffectiveAuxiliaryResources(activity)
    );
    this.stateManager.setGetEffectiveHideLmsUiCallback(
      (activity) => this.deliveryHandler.getEffectiveHideLmsUi(activity)
    );
    this.stateManager.setGetEffectiveAuxiliaryResourcesCallback(
      (activity) => this.deliveryHandler.getEffectiveAuxiliaryResources(activity)
    );
    this.stateManager.setContentDeliveredAccessors(
      () => this.deliveryHandler.hasContentBeenDelivered(),
      (value) => this.deliveryHandler.setContentDelivered(value)
    );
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
  processNavigationRequest(navigationRequest, targetActivityId = null, exitType) {
    return this.completeNavigationRequest(
      this.prepareNavigationRequest(navigationRequest, targetActivityId, exitType)
    );
  }
  /**
   * Run navigation validation and termination without starting the sequencing
   * request that may unload or deliver content.
   *
   * @spec SCORM 2004 4th Ed. SN OP.1 steps 1.1-1.3 - termination precedes
   *   sequencing and delivery.
   */
  prepareNavigationRequest(navigationRequest, targetActivityId = null, exitType) {
    const navResult = this.navigationValidityService.validateRequest(
      navigationRequest,
      targetActivityId
    );
    if (!navResult.valid) {
      return {
        navigationRequest,
        navResult,
        deliveryRequest: new DeliveryRequest(false, null, navResult.exception),
        sessionEndReason: null
      };
    }
    if (navResult.terminationRequest) {
      const hadSequencingRequest = !!navResult.sequencingRequest;
      const termResult = this.terminationHandler.processTerminationRequest(
        navResult.terminationRequest,
        hadSequencingRequest,
        exitType
      );
      if (!termResult.valid) {
        return {
          navigationRequest,
          navResult,
          deliveryRequest: new DeliveryRequest(false, null, termResult.exception || "TB.2.3-1"),
          sessionEndReason: null
        };
      }
      if (termResult.sequencingRequest !== null) {
        if (hadSequencingRequest || termResult.sequencingRequest !== SequencingRequestType.EXIT) {
          navResult.sequencingRequest = termResult.sequencingRequest;
        }
      }
      if (termResult.terminationRequest === SequencingRequestType.EXIT_ALL && termResult.sequencingRequest === SequencingRequestType.EXIT) {
        navResult.sequencingRequest = null;
        return {
          navigationRequest,
          navResult,
          deliveryRequest: null,
          sessionEndReason: "exit_all"
        };
      }
      if (!navResult.sequencingRequest) {
        const sessionEndReason = navResult.terminationRequest === SequencingRequestType.EXIT_ALL ? "exit_all" : navResult.terminationRequest === SequencingRequestType.ABANDON_ALL ? "abandon_all" : navResult.terminationRequest === SequencingRequestType.SUSPEND_ALL ? "suspend_all" : null;
        return {
          navigationRequest,
          navResult,
          deliveryRequest: null,
          sessionEndReason
        };
      }
    }
    return {
      navigationRequest,
      navResult,
      deliveryRequest: null,
      sessionEndReason: null
    };
  }
  /**
   * Finish a prepared navigation request with sequencing and delivery.
   *
   * @spec SCORM 2004 4th Ed. SN OP.1 steps 1.4-1.5 - sequencing and delivery
   *   follow successful termination processing.
   */
  completeNavigationRequest(prepared) {
    const { navigationRequest, navResult } = prepared;
    if (prepared.deliveryRequest) {
      return prepared.deliveryRequest;
    }
    if (prepared.sessionEndReason) {
      if (prepared.sessionEndReason === "suspend_all") {
        this.activityTree.setCurrentActivityWithoutActivation(null);
      }
      this.fireEvent("onSequencingSessionEnd", {
        reason: prepared.sessionEndReason,
        navigationRequest
      });
      return new DeliveryRequest(true, null);
    }
    if (!navResult.sequencingRequest) {
      return new DeliveryRequest(true, null);
    }
    const seqResult = this.sequencingProcess.sequencingRequestProcess(
      navResult.sequencingRequest,
      navResult.targetActivityId
    );
    if (seqResult.endSequencingSession) {
      this.fireEvent("onSequencingSessionEnd", {
        reason: "end_of_content",
        exception: seqResult.exception,
        navigationRequest
      });
      return new DeliveryRequest(true, null);
    }
    if (seqResult.exception) {
      return new DeliveryRequest(false, null, seqResult.exception);
    }
    if (seqResult.deliveryRequest === DeliveryRequestType.DELIVER && seqResult.targetActivity) {
      if (this.activityTree.root) {
        const isConsistent = this.rollupProcess.validateRollupStateConsistency(
          this.activityTree.root
        );
        if (!isConsistent) {
          this.fireEvent("onSequencingDebug", {
            message: "Rollup state inconsistency detected before delivery",
            activityId: this.activityTree.root.id
          });
        }
      }
      return this.processDelivery(seqResult.targetActivity);
    }
    return new DeliveryRequest(false, null, "OP.1-1");
  }
  /**
   * Process delivery of an activity
   * @param {Activity} targetActivity - The activity to deliver
   * @return {DeliveryRequest} - The delivery result
   */
  processDelivery(targetActivity) {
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
    const deliveryResult = this.deliveryHandler.processDeliveryRequest(targetActivity);
    if (deliveryResult.valid) {
      this.deliveryHandler.contentDeliveryEnvironmentProcess(deliveryResult.targetActivity);
      this.navigationLookAhead.invalidateCache();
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
  hasContentBeenDelivered() {
    return this.deliveryHandler.hasContentBeenDelivered();
  }
  /**
   * Check if content delivery is currently in progress
   */
  isDeliveryInProgress() {
    return this.deliveryHandler.isDeliveryInProgress();
  }
  /**
   * Reset content delivered flag
   */
  resetContentDelivered() {
    this.deliveryHandler.resetContentDelivered();
  }
  /**
   * Set content delivered flag
   * @param {boolean} value - The value to set
   */
  setContentDelivered(value) {
    this.deliveryHandler.setContentDelivered(value);
  }
  /**
   * Update navigation validity in ADL nav
   */
  updateNavigationValidity() {
    this.navigationValidityService.updateNavigationValidity();
  }
  /**
   * Synchronize global objectives from activity states
   */
  synchronizeGlobalObjectives() {
    this.globalObjectiveService.synchronize(this.activityTree.root, this.rollupProcess);
  }
  /**
   * Get the global objective map
   * @return {Map<string, any>} - Current global objective map
   */
  getGlobalObjectiveMap() {
    return this.globalObjectiveService.getMap();
  }
  /**
   * Get a snapshot of the global objective map
   * @return {Record<string, any>} - Plain-object snapshot
   */
  getGlobalObjectiveMapSnapshot() {
    return this.globalObjectiveService.getSnapshot();
  }
  /**
   * Restore global objective map from snapshot
   * @param {Record<string, any>} snapshot - Snapshot to restore
   */
  restoreGlobalObjectiveMapSnapshot(snapshot) {
    this.globalObjectiveService.restoreSnapshot(snapshot);
  }
  /**
   * Update a specific global objective
   * @param {string} objectiveId - Objective ID
   * @param {any} objectiveData - New objective data
   */
  updateGlobalObjective(objectiveId, objectiveData) {
    this.globalObjectiveService.updateObjective(objectiveId, objectiveData);
  }
  /**
   * Get Sequencing State for Persistence
   * @return {SequencingState} - Serializable sequencing state
   */
  getSequencingState() {
    return this.stateManager.getState();
  }
  /**
   * Restore Sequencing State from Persistence
   * @param {SequencingState} state - State to restore
   * @return {boolean} - True if successful
   */
  restoreSequencingState(state) {
    return this.stateManager.restoreState(state);
  }
  /**
   * Get complete suspension state
   * @return {SuspensionState} - Complete suspension state
   */
  getSuspensionState() {
    return this.stateManager.getSuspensionState();
  }
  /**
   * Restore complete suspension state
   * @param {SuspensionState} state - Suspension state to restore
   */
  restoreSuspensionState(state) {
    this.stateManager.restoreSuspensionState(state);
  }
  /**
   * Get navigation look-ahead predictions
   * @return {NavigationPredictions} - Current navigation predictions
   */
  getNavigationLookAhead() {
    return this.navigationValidityService.getAllPredictions();
  }
  /**
   * Predict if Continue navigation would succeed
   * @return {boolean} - True if Continue would succeed
   */
  predictContinueEnabled() {
    return this.navigationValidityService.predictContinueEnabled();
  }
  /**
   * Predict if Previous navigation would succeed
   * @return {boolean} - True if Previous would succeed
   */
  predictPreviousEnabled() {
    return this.navigationValidityService.predictPreviousEnabled();
  }
  /** Predict if jump to the target leaf would succeed. */
  predictJumpEnabled(activityId) {
    return this.navigationValidityService.predictJumpEnabled(activityId);
  }
  /**
   * Predict if choice to specific activity would succeed
   * @param {string} activityId - Target activity ID
   * @return {boolean} - True if choice would succeed
   */
  predictChoiceEnabled(activityId) {
    return this.navigationValidityService.predictChoiceEnabled(activityId);
  }
  /**
   * Get list of all activities that can be chosen
   * @return {string[]} - Array of activity IDs available for choice
   */
  getAvailableChoices() {
    return this.navigationValidityService.getAvailableChoices();
  }
  /**
   * Invalidate navigation prediction cache
   */
  invalidateNavigationCache() {
    this.navigationValidityService.invalidateCache();
  }
  /**
   * Apply delivery controls for auto-completion and auto-satisfaction
   * @param {Activity} activity - The activity to apply delivery controls to
   */
  applyDeliveryControls(activity) {
    if (!activity.sequencingControls.completionSetByContent) {
      if (activity.completionStatus === CompletionStatus.UNKNOWN) {
        activity.completionStatus = CompletionStatus.COMPLETED;
        activity.wasAutoCompleted = true;
      }
    }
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
  getEffectiveHideLmsUi(activity) {
    return this.deliveryHandler.getEffectiveHideLmsUi(activity);
  }
  /**
   * Get effective auxiliary resources for an activity
   * @param {Activity | null} activity - The activity
   * @return {AuxiliaryResource[]} - Merged auxiliary resources
   */
  getEffectiveAuxiliaryResources(activity) {
    return this.deliveryHandler.getEffectiveAuxiliaryResources(activity);
  }
  /**
   * Get content activity data for a delivered activity
   * @param {Activity} activity - The activity
   * @return {ContentActivityData} - Content activity data
   */
  getContentActivityData(activity) {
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
  terminationRequestProcess(request, hasSequencingRequest, exitType) {
    return this.terminationHandler.processTerminationRequest(
      request,
      hasSequencingRequest,
      exitType
    );
  }
  /**
   * Content Delivery Environment Process
   * Delegates to DeliveryHandler for backward compatibility
   * @spec SN Book: DB.2 (Content Delivery Environment Process)
   * @param {Activity} activity - The activity to initialize for delivery
   */
  contentDeliveryEnvironmentProcess(activity) {
    this.deliveryHandler.contentDeliveryEnvironmentProcess(activity);
  }
  /**
   * End Attempt Process
   * Delegates to TerminationHandler for backward compatibility
   * @spec SN Book: UP.4 (End Attempt Process)
   * @param {Activity} activity - The activity whose attempt is ending
   */
  endAttemptProcess(activity) {
    this.terminationHandler.endAttempt(activity);
  }
  /**
   * Handle EXIT Termination
   * Delegates to TerminationHandler for backward compatibility
   * @param {Activity} currentActivity - The activity being terminated
   * @param {boolean} hasSequencingRequest - Whether a sequencing request follows
   * @return {TerminationResult} - The termination result
   */
  handleExitTermination(currentActivity, hasSequencingRequest) {
    return this.terminationHandler.handleExitTermination(currentActivity, hasSequencingRequest);
  }
  /**
   * Fire a sequencing event
   * @param {string} eventType - The type of event
   * @param {any} data - Event data
   */
  fireEvent(eventType, data) {
    try {
      if (this.eventCallback) {
        this.eventCallback(eventType, data);
      }
    } catch (error) {
      console.warn(`Failed to fire sequencing event ${eventType}: ${error}`);
    }
  }
}

class ActivityTree extends BaseCMI {
  _root = null;
  _currentActivity = null;
  _suspendedActivity = null;
  _activities = /* @__PURE__ */ new Map();
  /**
   * Constructor for ActivityTree
   */
  constructor(root) {
    super("activityTree");
    if (root) {
      this.root = root;
    }
  }
  /**
   * Called when the API has been initialized after the CMI has been created
   */
  initialize() {
    super.initialize();
    if (this._root) {
      this._root.initialize();
    }
  }
  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this._currentActivity = null;
    this._suspendedActivity = null;
    this._activities.clear();
    if (this._root) {
      this._root.reset();
      this._activities.set(this._root.id, this._root);
      this._addActivitiesToMap(this._root);
    }
  }
  /**
   * Getter for root
   * @return {Activity | null}
   */
  get root() {
    return this._root;
  }
  /**
   * Setter for root
   * @param {Activity} root
   */
  set root(root) {
    if (root !== null && !(root instanceof Activity)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".root",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._activities.clear();
    this._root = root;
    if (root) {
      this._activities.set(root.id, root);
      this._addActivitiesToMap(root);
    }
  }
  /**
   * Recursively add activities to the activities map
   * @param {Activity} activity
   * @private
   */
  _addActivitiesToMap(activity) {
    for (const child of activity.children) {
      this._activities.set(child.id, child);
      this._addActivitiesToMap(child);
    }
  }
  /**
   * Getter for currentActivity
   * @return {Activity | null}
   */
  get currentActivity() {
    return this._currentActivity;
  }
  /**
   * Setter for currentActivity
   * @param {Activity | null} activity
   */
  set currentActivity(activity) {
    if (activity !== null && !(activity instanceof Activity)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".currentActivity",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    if (this._currentActivity) {
      this._currentActivity.isActive = false;
      let ancestor = this._currentActivity.parent;
      while (ancestor) {
        ancestor.isActive = false;
        ancestor = ancestor.parent;
      }
    }
    this._currentActivity = activity;
    if (activity) {
      activity.isActive = true;
      let ancestor = activity.parent;
      while (ancestor) {
        ancestor.isActive = true;
        ancestor = ancestor.parent;
      }
    }
  }
  /**
   * Set current activity without activating it
   * This method is used when the sequencing process needs to update the current activity
   * pointer without triggering the automatic activation behavior (e.g., after termination).
   * Unlike the normal setter, this method only deactivates the old current activity (and
   * non-shared ancestors) WITHOUT activating the new current activity.
   * @param {Activity | null} activity - The activity to set as current
   */
  setCurrentActivityWithoutActivation(activity) {
    if (activity !== null && !(activity instanceof Activity)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".currentActivity",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    if (this._currentActivity) {
      const activitiesToPreserve = /* @__PURE__ */ new Set();
      if (activity) {
        activitiesToPreserve.add(activity);
        let ancestor2 = activity.parent;
        while (ancestor2) {
          activitiesToPreserve.add(ancestor2);
          ancestor2 = ancestor2.parent;
        }
      }
      this._currentActivity.isActive = false;
      let ancestor = this._currentActivity.parent;
      while (ancestor) {
        if (!activitiesToPreserve.has(ancestor)) {
          ancestor.isActive = false;
        }
        ancestor = ancestor.parent;
      }
    }
    this._currentActivity = activity;
  }
  /**
   * Getter for suspendedActivity
   * @return {Activity | null}
   */
  get suspendedActivity() {
    return this._suspendedActivity;
  }
  /**
   * Setter for suspendedActivity
   * @param {Activity | null} activity
   */
  set suspendedActivity(activity) {
    if (activity !== null && !(activity instanceof Activity)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".suspendedActivity",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    if (this._suspendedActivity) {
      this._suspendedActivity.isSuspended = false;
      let ancestor = this._suspendedActivity.parent;
      while (ancestor) {
        ancestor.isSuspended = false;
        ancestor = ancestor.parent;
      }
    }
    this._suspendedActivity = activity;
    if (activity) {
      activity.isSuspended = true;
      let ancestor = activity.parent;
      while (ancestor) {
        ancestor.isSuspended = true;
        ancestor = ancestor.parent;
      }
    }
  }
  /**
   * Get an activity by ID
   * @param {string} id - The ID of the activity to get
   * @return {Activity | null} - The activity with the given ID, or null if not found
   */
  getActivity(id) {
    return this._activities.get(id) || null;
  }
  /**
   * Get all activities in the tree
   * @return {Activity[]} - An array of all activities in the tree
   */
  getAllActivities() {
    return Array.from(this._activities.values());
  }
  /**
   * Get the parent of an activity
   * @param {Activity} activity - The activity to get the parent of
   * @return {Activity | null} - The parent of the activity, or null if it has no parent
   */
  getParent(activity) {
    return activity.parent;
  }
  /**
   * Get the children of an activity
   * @param {Activity} activity - The activity to get the children of
   * @param {boolean} useAvailableChildren - Whether to use available children (with selection/randomization)
   * @return {Activity[]} - An array of the activity's children
   */
  getChildren(activity, useAvailableChildren = true) {
    return useAvailableChildren ? activity.getAvailableChildren() : activity.children;
  }
  /**
   * Get the siblings of an activity
   * @param {Activity} activity - The activity to get the siblings of
   * @return {Activity[]} - An array of the activity's siblings
   */
  getSiblings(activity) {
    if (!activity.parent) {
      return [];
    }
    return activity.parent.children.filter((child) => child !== activity);
  }
  /**
   * Get the next sibling of an activity
   * @param {Activity} activity - The activity to get the next sibling of
   * @param {boolean} useAvailableChildren - Whether to use available children (with selection/randomization)
   * @return {Activity | null} - The next sibling of the activity, or null if it has no next sibling
   */
  getNextSibling(activity, useAvailableChildren = true) {
    if (!activity.parent) {
      return null;
    }
    let siblings = useAvailableChildren ? activity.parent.getAvailableChildren() : activity.parent.children;
    let index = siblings.indexOf(activity);
    if (index === -1 && useAvailableChildren) {
      siblings = activity.parent.children;
      index = siblings.indexOf(activity);
    }
    if (index === -1 || index === siblings.length - 1) {
      return null;
    }
    return siblings[index + 1] ?? null;
  }
  /**
   * Get the previous sibling of an activity
   * @param {Activity} activity - The activity to get the previous sibling of
   * @param {boolean} useAvailableChildren - Whether to use available children (with selection/randomization)
   * @return {Activity | null} - The previous sibling of the activity, or null if it has no previous sibling
   */
  getPreviousSibling(activity, useAvailableChildren = true) {
    if (!activity.parent) {
      return null;
    }
    let siblings = useAvailableChildren ? activity.parent.getAvailableChildren() : activity.parent.children;
    let index = siblings.indexOf(activity);
    if (index === -1 && useAvailableChildren) {
      siblings = activity.parent.children;
      index = siblings.indexOf(activity);
    }
    if (index <= 0) {
      return null;
    }
    return siblings[index - 1] ?? null;
  }
  /**
   * Get the first child of an activity
   * @param {Activity} activity - The activity to get the first child of
   * @param {boolean} useAvailableChildren - Whether to use available children (with selection/randomization)
   * @return {Activity | null} - The first child of the activity, or null if it has no children
   */
  getFirstChild(activity, useAvailableChildren = true) {
    const children = useAvailableChildren ? activity.getAvailableChildren() : activity.children;
    if (children.length === 0) {
      return null;
    }
    return children[0] ?? null;
  }
  /**
   * Get the last child of an activity
   * @param {Activity} activity - The activity to get the last child of
   * @param {boolean} useAvailableChildren - Whether to use available children (with selection/randomization)
   * @return {Activity | null} - The last child of the activity, or null if it has no children
   */
  getLastChild(activity, useAvailableChildren = true) {
    const children = useAvailableChildren ? activity.getAvailableChildren() : activity.children;
    if (children.length === 0) {
      return null;
    }
    return children[children.length - 1] ?? null;
  }
  /**
   * Get the common ancestor of two activities
   * @param {Activity} activity1 - The first activity
   * @param {Activity} activity2 - The second activity
   * @return {Activity | null} - The common ancestor of the two activities, or null if they have no common ancestor
   */
  getCommonAncestor(activity1, activity2) {
    const path1 = [];
    let current = activity1;
    while (current) {
      path1.unshift(current);
      current = current.parent;
    }
    current = activity2;
    while (current) {
      if (path1.includes(current)) {
        return current;
      }
      current = current.parent;
    }
    return null;
  }
  /**
   * toJSON for ActivityTree
   * @return {object}
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      root: this._root,
      currentActivity: this._currentActivity ? this._currentActivity.id : null,
      suspendedActivity: this._suspendedActivity ? this._suspendedActivity.id : null
    };
    this.jsonString = false;
    return result;
  }
}

const modelPrototypes = /* @__PURE__ */ new Set([
  Object.prototype,
  Activity.prototype,
  ActivityObjective.prototype,
  ActivityTree.prototype,
  SequencingControls.prototype,
  RuleCondition.prototype,
  SequencingRule.prototype,
  SequencingRules.prototype,
  RollupCondition.prototype,
  RollupRule.prototype,
  RollupRules.prototype
]);
function clonePreviewState(value) {
  const seen = /* @__PURE__ */ new Map();
  const copy = (item) => {
    if (typeof item === "function") throw new Error("Preview cannot copy callbacks");
    if (item === null || typeof item !== "object") return item;
    if (seen.has(item)) return seen.get(item);
    const prototype = Object.getPrototypeOf(item);
    if ([Date.prototype, Map.prototype, Set.prototype].includes(prototype) && Reflect.ownKeys(item).length > 0)
      throw new Error("Preview cannot copy custom collection properties");
    if (prototype === Date.prototype) return new Date(Date.prototype.getTime.call(item));
    if (prototype === Map.prototype) {
      const result2 = /* @__PURE__ */ new Map();
      seen.set(item, result2);
      for (const [key, entry] of Map.prototype.entries.call(item))
        result2.set(copy(key), copy(entry));
      return result2;
    }
    if (prototype === Set.prototype) {
      const result2 = /* @__PURE__ */ new Set();
      seen.set(item, result2);
      for (const entry of Set.prototype.values.call(item)) result2.add(copy(entry));
      return result2;
    }
    if (prototype !== null && prototype !== Array.prototype && !modelPrototypes.has(prototype)) {
      throw new Error("Preview cannot copy a custom model");
    }
    const result = Array.isArray(item) ? [] : Object.create(prototype);
    seen.set(item, result);
    for (const key of Reflect.ownKeys(item)) {
      const descriptor = Object.getOwnPropertyDescriptor(item, key);
      if (!("value" in descriptor)) throw new Error("Preview cannot copy accessors");
      Object.defineProperty(result, key, { ...descriptor, value: copy(descriptor.value) });
    }
    return result;
  };
  return copy(value);
}

class SequencingService {
  sequencing;
  cmi;
  adl;
  eventService;
  loggingService;
  activityDeliveryService;
  rollupProcess;
  overallSequencingProcess = null;
  sequencingProcess = null;
  eventListeners = {};
  configuration;
  isInitialized = false;
  navigationPreviewConfiguration = null;
  isSequencingActive = false;
  deliveryNotificationsInProgress = false;
  lastCMIValues = /* @__PURE__ */ new Map();
  lastSequencingResult = null;
  constructor(sequencing, cmi, adl, eventService, loggingService, configuration = {}) {
    this.sequencing = sequencing;
    this.cmi = cmi;
    this.adl = adl;
    this.eventService = eventService;
    this.loggingService = loggingService;
    this.configuration = {
      autoRollupOnCMIChange: false,
      autoProgressOnCompletion: false,
      validateNavigationRequests: true,
      enableEventSystem: true,
      logLevel: "info",
      now: () => /* @__PURE__ */ new Date(),
      ...configuration
    };
    const deliveryCallbacks = {
      onDeliverActivity: (activity) => this.handleActivityDelivery(activity),
      onUnloadActivity: (activity) => this.handleActivityUnload(activity),
      onSequencingComplete: (result) => this.handleSequencingComplete(result),
      onSequencingError: (error) => this.handleSequencingError(error)
    };
    this.activityDeliveryService = new ActivityDeliveryService(
      eventService,
      loggingService,
      deliveryCallbacks
    );
    this.rollupProcess = new RollupProcess(void 0, this.rollupClock());
    if (this.configuration.now) {
      RuleCondition.setNowProvider(this.configuration.now);
    }
    this.setupCMIChangeWatchers();
    this.createSequencingProcesses();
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
  rollupClock(configuration) {
    const current = () => configuration ?? this.configuration;
    return {
      now: () => (current().now ?? (() => /* @__PURE__ */ new Date()))(),
      // NaN when no hook is configured: the time-limit check then falls back to
      // the activity's recorded durations, as it does without a hook.
      getAttemptElapsedSeconds: (activity) => current().getAttemptElapsedSeconds?.(activity) ?? Number.NaN
    };
  }
  /**
   * Create sequencing processes
   * Called from constructor to enable navigation before SCO Initialize
   * @spec SCORM 2004 4th Ed. SN OP.1; RTE 3.1.6 - sequencing can precede Initialize.
   */
  createSequencingProcesses() {
    try {
      if (!this.sequencing.initialized) {
        this.sequencing.initialize();
      }
      this.navigationPreviewConfiguration = this.configuration;
      this.sequencing.adlNav = this.adl.nav;
      if (this.sequencing.activityTree.root) {
        const seqOptions = {};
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
          seqOptions
        );
        const overallOptions = {};
        if (this.configuration.now) overallOptions.now = this.configuration.now;
        overallOptions.defaultHideLmsUi = [...this.sequencing.hideLmsUi];
        if (this.sequencing.auxiliaryResources.length > 0) {
          overallOptions.defaultAuxiliaryResources = this.sequencing.auxiliaryResources.map(
            (resource) => ({
              resourceId: resource.resourceId,
              purpose: resource.purpose
            })
          );
        }
        overallOptions.getCMIData = () => this.cmi.initialized ? this.getCMIDataForTransfer() : null;
        this.overallSequencingProcess = new OverallSequencingProcess(
          this.sequencing.activityTree,
          this.sequencingProcess,
          this.rollupProcess,
          this.adl.nav,
          (eventType, data) => this.handleSequencingProcessEvent(eventType, data),
          overallOptions
        );
        this.sequencing.overallSequencingProcess = this.overallSequencingProcess;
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
  initialize() {
    try {
      this.log("info", "Initializing sequencing service for SCO session");
      if (!this.isInitialized) {
        this.createSequencingProcesses();
      }
      if (this.shouldAutoStartSequencing() && !this.isSequencingActive) {
        this.startSequencing();
      }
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
  terminate() {
    try {
      this.log("info", "Terminating sequencing service");
      this.triggerFinalRollup();
      this.endSequencing();
      this.isInitialized = false;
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
  processNavigationRequest(request, targetActivityId, exitType) {
    const prepared = this.prepareNavigationRequest(request, targetActivityId, exitType);
    return prepared ? this.completeNavigationRequest(prepared) : false;
  }
  /**
   * Evaluate host flow navigation on isolated live tracking data. No runtime
   * termination, host events, persistence or delivery callbacks are performed.
   * @spec SCORM 2004 SN OP.1 / TB.2.3 / UP.4 / SB.2.2 - End Attempt and
   * objective transfer must precede checking the next activity's preconditions.
   */
  previewNavigationRequest(request) {
    const unknown = {
      outcome: "unknown",
      targetActivityId: null,
      endSequencingSession: false,
      exception: null
    };
    if (!this.isInitialized || !this.overallSequencingProcess || this.isDeliveryInProgress() || !this.sequencing.activityTree.currentActivity?.isActive || request !== "continue" && request !== "previous")
      return unknown;
    try {
      const configuration = this.navigationPreviewConfiguration;
      const tree = clonePreviewState(this.sequencing.activityTree);
      const pending = tree.root ? [tree.root] : [];
      while (pending.length) {
        const activity = pending.pop();
        const controls = activity.sequencingControls;
        if (controls.randomizeChildren && controls.randomizationTiming !== "never" || controls.selectCount !== null && controls.selectionTiming !== "never") {
          return unknown;
        }
        pending.push(...activity.children);
      }
      const process = new SequencingProcess(tree, null, null, null, {
        ...configuration.now ? { now: configuration.now } : {},
        ...configuration.getAttemptElapsedSeconds ? { getAttemptElapsedSeconds: configuration.getAttemptElapsedSeconds } : {},
        ...configuration.getActivityElapsedSeconds ? { getActivityElapsedSeconds: configuration.getActivityElapsedSeconds } : {}
      });
      const cmiData = this.getCMIDataForTransfer();
      let ended = false;
      const preview = new OverallSequencingProcess(
        tree,
        process,
        new RollupProcess(void 0, this.rollupClock(configuration)),
        null,
        (event) => {
          if (event === "onSequencingSessionEnd") ended = true;
        },
        {
          getCMIData: () => cmiData,
          ...configuration.now ? { now: configuration.now } : {},
          defaultHideLmsUi: clonePreviewState(this.sequencing.hideLmsUi),
          defaultAuxiliaryResources: clonePreviewState(this.sequencing.auxiliaryResources)
        }
      );
      preview.getGlobalObjectiveMap().clear();
      for (const [id, value] of this.overallSequencingProcess.getGlobalObjectiveMap()) {
        preview.getGlobalObjectiveMap().set(id, clonePreviewState(value));
      }
      preview.setContentDelivered(this.overallSequencingProcess.hasContentBeenDelivered());
      const result = preview.processNavigationRequest(
        request === "continue" ? NavigationRequestType.CONTINUE : NavigationRequestType.PREVIOUS,
        null,
        this.cmi.getExitValueInternal() || ""
      );
      return {
        outcome: result.valid ? "allowed" : "blocked",
        targetActivityId: result.targetActivity?.id ?? null,
        endSequencingSession: ended,
        exception: result.exception ?? null
      };
    } catch {
      return unknown;
    }
  }
  /**
   * Run the navigation and termination phases without unloading or delivering a SCO.
   *
   * @spec SCORM 2004 4th Ed. SN OP.1 steps 1.1-1.3
   */
  prepareNavigationRequest(request, targetActivityId, exitType) {
    if (!this.isInitialized || !this.overallSequencingProcess) {
      this.log("warn", `Navigation request '${request}' ignored - sequencing not initialized`);
      return null;
    }
    try {
      this.log(
        "info",
        `Processing navigation request: ${request}${targetActivityId ? ` (target: ${targetActivityId})` : ""}${exitType ? ` (exit: ${exitType})` : ""}`
      );
      this.fireEvent("onNavigationRequest", request, targetActivityId);
      const navRequestType = this.parseNavigationRequest(request);
      if (navRequestType === null) {
        this.log("warn", `Invalid navigation request: ${request}`);
        return null;
      }
      const rollbackState = this.overallSequencingProcess.getSequencingState();
      const operation = this.overallSequencingProcess.prepareNavigationRequest(
        navRequestType,
        targetActivityId || null,
        exitType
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
  completeNavigationRequest(prepared) {
    if (!this.overallSequencingProcess) {
      return false;
    }
    try {
      const deliveryRequest = this.overallSequencingProcess.completeNavigationRequest(
        prepared.operation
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
  cancelPreparedNavigation(prepared) {
    this.overallSequencingProcess?.restoreSequencingState(prepared.rollbackState);
  }
  handleNavigationDeliveryRequest(request, deliveryRequest) {
    const sequencingResult = {
      deliveryRequest: deliveryRequest.valid ? DeliveryRequestType.DELIVER : DeliveryRequestType.DO_NOT_DELIVER,
      targetActivity: deliveryRequest.targetActivity,
      exception: deliveryRequest.exception || null,
      endSequencingSession: false
    };
    this.lastSequencingResult = sequencingResult;
    if (deliveryRequest.valid && deliveryRequest.targetActivity) {
      const wasInProgress = this.deliveryNotificationsInProgress;
      this.deliveryNotificationsInProgress = true;
      try {
        this.activityDeliveryService.processSequencingResult(sequencingResult);
        this.overallSequencingProcess?.updateNavigationValidity();
      } finally {
        this.deliveryNotificationsInProgress = wasInProgress;
      }
      this.log(
        "info",
        `Navigation request '${request}' resulted in activity delivery: ${deliveryRequest.targetActivity.id}`
      );
      return true;
    } else {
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
  triggerRollupOnCMIChange(cmiElement, oldValue, newValue) {
    if (!this.configuration.autoRollupOnCMIChange || !this.isInitialized) {
      return;
    }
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
      "cmi.objectives.n.score.scaled"
    ];
    if (!rollupTriggeringElements.some((element) => cmiElement.startsWith(element))) {
      return;
    }
    try {
      this.log(
        "debug",
        `Triggering rollup due to CMI change: ${cmiElement} = ${newValue} (was ${oldValue})`
      );
      const currentActivity = this.sequencing.getCurrentActivity();
      if (!currentActivity) {
        this.log("debug", "No current activity for rollup");
        return;
      }
      this.updateActivityFromCMI(currentActivity);
      this.rollupProcess.overallRollupProcess(currentActivity);
      if (this.overallSequencingProcess) {
        this.overallSequencingProcess.synchronizeGlobalObjectives();
      }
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
  setEventListeners(listeners) {
    this.eventListeners = { ...this.eventListeners, ...listeners };
    this.log("debug", "Sequencing event listeners updated");
  }
  /**
   * Update sequencing configuration
   */
  updateConfiguration(config) {
    this.configuration = { ...this.configuration, ...config };
    if (this.sequencingProcess) {
      if ("now" in config) {
        this.sequencingProcess.now = config.now ?? (() => /* @__PURE__ */ new Date());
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
  getSequencingState() {
    return {
      isInitialized: this.isInitialized,
      isActive: this.isSequencingActive,
      currentActivity: this.sequencing.getCurrentActivity(),
      rootActivity: this.sequencing.getRootActivity(),
      lastSequencingResult: this.lastSequencingResult
    };
  }
  /**
   * Get the overall sequencing process instance
   * @return {OverallSequencingProcess | null} The overall sequencing process or null if not initialized
   */
  getOverallSequencingProcess() {
    return this.overallSequencingProcess;
  }
  /**
   * Check if content delivery is currently in progress
   * Used to prevent re-entrant termination requests during delivery
   * @return {boolean} True if delivery is in progress
   */
  isDeliveryInProgress() {
    return this.deliveryNotificationsInProgress || (this.overallSequencingProcess?.isDeliveryInProgress() ?? false);
  }
  // Private helper methods
  /**
   * Set up watchers for CMI value changes
   */
  setupCMIChangeWatchers() {
  }
  /**
   * Initialize CMI tracking by storing current values
   */
  initializeCMITracking() {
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
  shouldAutoStartSequencing() {
    return !!(this.sequencing.activityTree.root && !this.sequencing.getCurrentActivity());
  }
  /**
   * Start automatic sequencing
   */
  startSequencing() {
    if (!this.overallSequencingProcess) {
      return;
    }
    try {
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
  endSequencing() {
    this.isSequencingActive = false;
    this.activityDeliveryService.reset();
  }
  /**
   * Trigger final rollup on termination
   */
  triggerFinalRollup() {
    try {
      const currentActivity = this.sequencing.getCurrentActivity();
      if (currentActivity) {
        this.updateActivityFromCMI(currentActivity);
        this.rollupProcess.overallRollupProcess(currentActivity);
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
  updateActivityFromCMI(activity) {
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
    if (activity.completedByMeasure) {
      const completionStatus = evaluateCompletionStatusFromThreshold({
        completionThreshold: activity.minProgressMeasure,
        progressMeasure: this.cmi.progress_measure,
        storedCompletionStatus: CompletionStatus.UNKNOWN
      });
      activity.completionStatus = completionStatus;
      activity.attemptProgressStatus = completionStatus !== CompletionStatus.UNKNOWN;
    } else if (this.cmi.completion_status !== "unknown") {
      activity.completionStatus = this.cmi.completion_status;
      activity.attemptProgressStatus = true;
    }
    const satisfiedByMeasure = activity.primaryObjective?.satisfiedByMeasure === true;
    if (!satisfiedByMeasure && this.cmi.success_status !== "unknown") {
      activity.successStatus = this.cmi.success_status;
      activity.objectiveSatisfiedStatus = this.cmi.success_status === "passed";
      if (activity.primaryObjective) {
        activity.primaryObjective.progressStatus = true;
      }
    }
    if (this.cmi.score && this.cmi.score.scaled !== "") {
      const scaledScore = parseFloat(this.cmi.score.scaled);
      if (!isNaN(scaledScore)) {
        activity.objectiveNormalizedMeasure = scaledScore;
        activity.objectiveMeasureStatus = true;
        if (satisfiedByMeasure) {
          const threshold = activity.primaryObjective?.minNormalizedMeasure ?? 1;
          activity.objectiveSatisfiedStatus = scaledScore >= threshold;
          activity.objectiveSatisfiedStatusKnown = true;
          activity.successStatus = scaledScore >= threshold ? SuccessStatus.PASSED : SuccessStatus.FAILED;
        }
      }
    }
    if (activity.primaryObjective && this.cmi.score) {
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
    if (activity.primaryObjective) {
      activity.primaryObjective.updateFromActivity(activity);
    }
  }
  /**
   * Get CMI data for RTE data transfer to activity state
   * This method provides all CMI data to the sequencing process for transfer
   * @return {Object} - CMI data formatted for transfer
   */
  getCMIDataForTransfer() {
    const cmiData = {
      completion_status: this.cmi.completion_status,
      completion_status_was_set: this.configuration.wasCMIElementSetByContent?.("cmi.completion_status") === true,
      success_status: this.cmi.success_status,
      // @spec SCORM 2004 4th Ed. SN 3.13.3 - auto-satisfaction applies only
      // when content did not communicate primary-objective success information.
      success_status_was_set: this.configuration.wasCMIElementSetByContent?.("cmi.success_status") === true,
      // @spec SCORM 2004 4th Ed. TR OB-03b / SN UP.4 - a SCO-provided
      // primary score is objective information for the End Attempt process.
      score_was_set: ["scaled", "raw", "min", "max"].some(
        (field) => this.configuration.wasCMIElementSetByContent?.(`cmi.score.${field}`) === true
      ),
      progress_measure: this.cmi.progress_measure,
      score: {
        scaled: this.cmi.score?.scaled || "",
        raw: this.cmi.score?.raw || "",
        min: this.cmi.score?.min || "",
        max: this.cmi.score?.max || ""
      },
      objectives: []
    };
    if (this.cmi.objectives && this.cmi.objectives.childArray) {
      for (const [objectiveIndex, baseCmiObj] of this.cmi.objectives.childArray.entries()) {
        const cmiObjective = baseCmiObj;
        if (cmiObjective.id) {
          cmiData.objectives.push({
            id: cmiObjective.id,
            success_status: cmiObjective.success_status,
            // @spec SCORM 2004 4th Ed. RTE 4.2.17 - distinguish launch-time
            // unknown from a SCO explicitly replacing objective satisfaction with unknown.
            success_status_was_set: this.configuration.wasCMIElementSetByContent?.(
              `cmi.objectives.${objectiveIndex}.success_status`
            ) === true,
            score_was_set: ["scaled", "raw", "min", "max"].some(
              (field) => this.configuration.wasCMIElementSetByContent?.(
                `cmi.objectives.${objectiveIndex}.score.${field}`
              ) === true
            ),
            completion_status: cmiObjective.completion_status,
            // @spec SCORM 2004 4th Ed. RTE 4.2.17 - distinguish launch-time
            // initialization from a SCO's explicit objective status write.
            completion_status_was_set: this.configuration.wasCMIElementSetByContent?.(
              `cmi.objectives.${objectiveIndex}.completion_status`
            ) === true,
            progress_measure: cmiObjective.progress_measure,
            progress_measure_was_set: this.configuration.wasCMIElementSetByContent?.(
              `cmi.objectives.${objectiveIndex}.progress_measure`
            ) === true,
            score: {
              scaled: cmiObjective.score?.scaled || "",
              raw: cmiObjective.score?.raw || "",
              min: cmiObjective.score?.min || "",
              max: cmiObjective.score?.max || ""
            }
          });
        }
      }
    }
    return cmiData;
  }
  /**
   * Parse navigation request string to NavigationRequestType
   */
  parseNavigationRequest(request) {
    let normalizedRequest = request;
    if (normalizedRequest.startsWith("_") && normalizedRequest !== "_none_") {
      normalizedRequest = normalizedRequest.substring(1);
    }
    if (request.includes("choice")) {
      return NavigationRequestType.CHOICE;
    }
    if (request.includes("jump")) {
      return NavigationRequestType.JUMP;
    }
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
  handleActivityDelivery(activity) {
    this.log("info", `Activity delivered: ${activity.id} - ${activity.title}`);
    this.fireEvent("onActivityDelivery", activity);
  }
  /**
   * Handle activity unload event
   */
  handleActivityUnload(activity) {
    this.log("info", `Activity unloaded: ${activity.id} - ${activity.title}`);
    this.fireEvent("onActivityUnload", activity);
  }
  /**
   * Handle sequencing completion event
   */
  handleSequencingComplete(result) {
    this.log("debug", "Sequencing completed", result);
  }
  /**
   * Handle sequencing error event
   */
  handleSequencingError(error) {
    this.log("error", `Sequencing error: ${error}`);
    this.fireEvent("onSequencingError", error, "sequencing");
  }
  /**
   * Fire an event to registered listeners with enhanced error handling
   */
  fireEvent(eventType, ...args) {
    if (!this.configuration.enableEventSystem) {
      return;
    }
    if (eventType !== "onSequencingDebug") {
      this.fireDebugEvent(`${eventType} fired`, { eventType, argsLength: args.length });
    }
    try {
      const listener = this.eventListeners[eventType];
      if (listener && typeof listener === "function") {
        try {
          listener(...args);
          this.log("debug", `Internal listener for ${eventType} executed successfully`);
        } catch (listenerError) {
          this.log("error", `Internal listener for ${eventType} failed: ${listenerError}`);
        }
      }
      try {
        this.eventService.processListeners(`Sequencing.${eventType}`, args[0], ...args.slice(1));
        this.log("debug", `Event service listeners for ${eventType} processed`);
      } catch (eventServiceError) {
        this.log("warn", `Event service failed for ${eventType}: ${eventServiceError}`);
      }
      try {
        if (typeof window !== "undefined" && window.scormSequencingEvents) {
          const globalListeners = window.scormSequencingEvents;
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
  fireDebugEvent(event, data) {
    try {
      const listener = this.eventListeners["onSequencingDebug"];
      if (listener && typeof listener === "function") {
        listener(event, {
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          ...data
        });
      }
      try {
        this.eventService.processListeners("Sequencing.onSequencingDebug", event, {
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          ...data
        });
      } catch (eventServiceError) {
      }
    } catch (error) {
      console.debug(`Debug event failed: ${error}`);
    }
  }
  /**
   * Fire activity attempt start event
   */
  fireActivityAttemptStart(activity) {
    this.fireEvent("onActivityAttemptStart", activity);
    this.fireDebugEvent("Activity attempt started", {
      activityId: activity.id,
      title: activity.title,
      attemptCount: activity.attemptCount
    });
  }
  /**
   * Fire activity attempt end event
   */
  fireActivityAttemptEnd(activity) {
    this.fireEvent("onActivityAttemptEnd", activity);
    this.fireDebugEvent("Activity attempt ended", {
      activityId: activity.id,
      title: activity.title,
      completionStatus: activity.completionStatus,
      successStatus: activity.successStatus
    });
  }
  /**
   * Fire limit condition check event
   */
  fireLimitConditionCheck(activity, result) {
    this.fireEvent("onLimitConditionCheck", activity, result);
    this.fireDebugEvent("Limit condition check", {
      activityId: activity.id,
      result,
      attemptCount: activity.attemptCount,
      attemptLimit: activity.attemptLimit
    });
  }
  /**
   * Fire navigation validity update event
   */
  fireNavigationValidityUpdate(validity) {
    this.fireEvent("onNavigationValidityUpdate", validity);
    this.fireDebugEvent("Navigation validity updated", { validity });
  }
  /**
   * Fire sequencing state change event
   */
  fireSequencingStateChange(state) {
    this.fireEvent("onSequencingStateChange", state);
    this.fireDebugEvent("Sequencing state changed", { stateKeys: Object.keys(state) });
  }
  /**
   * Handle events from the sequencing process
   */
  handleSequencingProcessEvent(eventType, data) {
    try {
      switch (eventType) {
        case "onActivityDelivery":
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
          this.fireDebugEvent(`Sequencing process event: ${eventType}`, data);
      }
    } catch (error) {
      this.log("error", `Error handling sequencing process event ${eventType}: ${error}`);
    }
  }
  /**
   * Log message with appropriate level
   */
  log(level, message, data) {
    const logLevels = ["debug", "info", "warn", "error"];
    const configLevel = this.configuration.logLevel || "info";
    if (logLevels.indexOf(level) >= logLevels.indexOf(configLevel)) {
      switch (level) {
        case "debug":
          this.loggingService.debug(
            `[Sequencing] ${message}${data ? ` - ${JSON.stringify(data)}` : ""}`
          );
          break;
        case "info":
          this.loggingService.info(
            `[Sequencing] ${message}${data ? ` - ${JSON.stringify(data)}` : ""}`
          );
          break;
        case "warn":
          this.loggingService.warn(
            `[Sequencing] ${message}${data ? ` - ${JSON.stringify(data)}` : ""}`
          );
          break;
        case "error":
          this.loggingService.error(
            `[Sequencing] ${message}${data ? ` - ${JSON.stringify(data)}` : ""}`
          );
          break;
      }
    }
  }
}

class SerializationService {
  /**
   * Loads CMI data from a flattened JSON object with special handling for arrays and ordering.
   *
   * This method implements a complex algorithm for loading flattened JSON data into the CMI
   * object structure. It handles several key challenges:
   *
   * 1. Ordering dependencies: Some CMI elements (like interactions and objectives) must be
   *    loaded in a specific order to ensure proper initialization.
   *
   * 2. Array handling: Interactions and objectives are stored as arrays, and their properties
   *    must be loaded in the correct order (e.g., 'id' and 'type' must be set before other properties).
   *
   * 3. Unflattening: The method converts flattened dot notation (e.g., "cmi.objectives.0.id")
   *    back into nested objects before loading.
   *
   * The algorithm works by:
   * - Categorizing keys into interactions, objectives, and other properties
   * - Sorting interactions to prioritize 'id' and 'type' fields within each index
   * - Sorting objectives to prioritize 'id' fields within each index
   * - Processing each category in order: interactions, objectives, then other properties
   *
   * @param {StringKeyMap} json - The flattened JSON object with dot notation keys
   * @param {string} CMIElement - The CMI element to start from (usually empty or "cmi")
   * @param {Function} setCMIValue - Function to set CMI value
   * @param {Function} isNotInitialized - Function to check if API is not initialized
   *
   * @param setStartingData
   * @example
   * // Example of flattened JSON input:
   * // {
   * //   "cmi.objectives.0.id": "obj1",
   * //   "cmi.objectives.0.score.raw": "80",
   * //   "cmi.interactions.0.id": "int1",
   * //   "cmi.interactions.0.type": "choice",
   * //   "cmi.interactions.0.result": "correct"
   * // }
   */
  loadFromFlattenedJSON(json, CMIElement = "", setCMIValue, isNotInitialized, setStartingData, onInvalidValue) {
    if (!isNotInitialized()) {
      console.error("loadFromFlattenedJSON can only be called before the call to lmsInitialize.");
      return;
    }
    const int_pattern = /^(cmi\.interactions\.)(\d+)\.(.*)$/;
    const obj_pattern = /^(cmi\.objectives\.)(\d+)\.(.*)$/;
    const interactions = [];
    const objectives = [];
    const others = [];
    for (const key in json) {
      if (Object.prototype.hasOwnProperty.call(json, key)) {
        const intMatch = key.match(int_pattern);
        if (intMatch) {
          interactions.push({
            key,
            value: json[key],
            index: Number(intMatch[2]),
            field: intMatch[3] || ""
          });
          continue;
        }
        const objMatch = key.match(obj_pattern);
        if (objMatch) {
          objectives.push({
            key,
            value: json[key],
            index: Number(objMatch[2]),
            field: objMatch[3] || ""
          });
          continue;
        }
        others.push({ key, value: json[key] });
      }
    }
    interactions.sort((a, b) => {
      if (a.index !== b.index) {
        return a.index - b.index;
      }
      if (a.field === "id") return -1;
      if (b.field === "id") return 1;
      if (a.field === "type") return -1;
      if (b.field === "type") return 1;
      return a.field.localeCompare(b.field, void 0, { numeric: true });
    });
    objectives.sort((a, b) => {
      if (a.index !== b.index) {
        return a.index - b.index;
      }
      if (a.field === "id") return -1;
      if (b.field === "id") return 1;
      return a.field.localeCompare(b.field, void 0, { numeric: true });
    });
    others.sort((a, b) => a.key.localeCompare(b.key, void 0, { numeric: true }));
    const processItems = (items) => {
      items.forEach((item) => {
        const obj = {};
        obj[item.key] = item.value;
        this.loadFromJSON(
          unflatten(obj),
          CMIElement,
          setCMIValue,
          isNotInitialized,
          setStartingData,
          onInvalidValue
        );
      });
    };
    processItems(interactions);
    processItems(objectives);
    processItems(others);
  }
  /**
   * Loads CMI data from a nested JSON object with recursive traversal.
   *
   * This method implements a recursive algorithm for loading nested JSON data into the CMI
   * object structure. It handles several key aspects:
   *
   * 1. Recursive traversal: The method recursively traverses the nested JSON structure,
   *    building CMI element paths as it goes (e.g., "cmi.core.student_id").
   *
   * 2. Type-specific handling: Different data types are handled differently:
   *    - Arrays: Each array element is processed individually with its index in the path
   *    - Objects: Recursively processed with updated path
   *    - Primitives: Set directly using setCMIValue
   *
   * 3. Initialization check: Ensures the method is only called before API initialization
   *
   * 4. Starting data storage: Stores the original JSON data for potential future use
   *
   * The algorithm works by:
   * - First storing the complete JSON object via setStartingData
   * - Iterating through each property in the JSON object
   * - For each property, determining its type and handling it accordingly
   * - Building the CMI element path as it traverses the structure
   * - Setting values at the appropriate paths using setCMIValue
   *
   * @param {{[key: string]: any}} json - The nested JSON object to load
   * @param {string} CMIElement - The CMI element to start from (usually empty or "cmi")
   * @param {Function} setCMIValue - Function to set CMI value at a specific path
   * @param {Function} isNotInitialized - Function to check if API is not initialized
   * @param {Function} setStartingData - Function to store the original JSON data
   *
   * @example
   * // Example of nested JSON input:
   * // {
   * //   "core": {
   * //     "student_id": "12345",
   * //     "student_name": "John Doe"
   * //   },
   * //   "objectives": [
   * //     { "id": "obj1", "score": { "raw": 80 } },
   * //     { "id": "obj2", "score": { "raw": 90 } }
   * //   ]
   * // }
   */
  loadFromJSON(json, CMIElement = "", setCMIValue, isNotInitialized, setStartingData, onInvalidValue) {
    if (!isNotInitialized()) {
      console.error("loadFromJSON can only be called before the call to lmsInitialize.");
      return;
    }
    CMIElement = CMIElement !== void 0 ? CMIElement : "cmi";
    setStartingData(json);
    const setLeaf = (element, value) => {
      try {
        setCMIValue(element, value);
      } catch (error) {
        if (onInvalidValue === void 0) {
          throw error;
        }
        onInvalidValue(element, error);
      }
    };
    for (const key in json) {
      if (Object.prototype.hasOwnProperty.call(json, key) && json[key]) {
        const currentCMIElement = (CMIElement ? CMIElement + "." : "") + key;
        const value = json[key];
        if (value.constructor === Array) {
          for (let i = 0; i < value.length; i++) {
            if (value[i]) {
              const item = value[i];
              const tempCMIElement = `${currentCMIElement}.${i}`;
              if (item.constructor === Object) {
                this.loadFromJSON(
                  item,
                  tempCMIElement,
                  setCMIValue,
                  isNotInitialized,
                  setStartingData,
                  onInvalidValue
                );
              } else {
                setLeaf(tempCMIElement, item);
              }
            }
          }
        } else if (value.constructor === Object) {
          this.loadFromJSON(
            value,
            currentCMIElement,
            setCMIValue,
            isNotInitialized,
            setStartingData,
            onInvalidValue
          );
        } else {
          setLeaf(currentCMIElement, value);
        }
      }
    }
  }
  /**
   * Render the CMI object to JSON for sending to an LMS.
   *
   * @param {BaseCMI|StringKeyMap} cmi - The CMI object
   * @param {boolean} sendFullCommit - Whether to send the full commit
   * @return {string}
   */
  renderCMIToJSONString(cmi, sendFullCommit) {
    if (sendFullCommit) {
      return JSON.stringify({ cmi });
    }
    return JSON.stringify({ cmi }, (k, v) => v === void 0 ? null : v, 2);
  }
  /**
   * Returns a JS object representing the current cmi
   * @param {BaseCMI|StringKeyMap} cmi - The CMI object
   * @param {boolean} sendFullCommit - Whether to send the full commit
   * @return {object}
   */
  renderCMIToJSONObject(cmi, sendFullCommit) {
    return JSON.parse(this.renderCMIToJSONString(cmi, sendFullCommit));
  }
  /**
   * Builds the commit object to be sent to the LMS
   * @param {boolean} terminateCommit - Whether this is a termination commit
   * @param {boolean} alwaysSendTotalTime - Whether to always send total time
   * @param {boolean|Function} renderCommonCommitFields - Whether to render common commit fields
   * @param {Function} renderCommitObject - Function to render commit object
   * @param {Function} renderCommitCMI - Function to render commit CMI
   * @param {LogLevel} apiLogLevel - The API log level
   * @return {CommitObject|StringKeyMap|Array<any>}
   */
  getCommitObject(terminateCommit, alwaysSendTotalTime, renderCommonCommitFields, renderCommitObject, renderCommitCMI, apiLogLevel) {
    const includeTotalTime = alwaysSendTotalTime || terminateCommit;
    const commitObject = renderCommonCommitFields ? renderCommitObject(terminateCommit, includeTotalTime) : renderCommitCMI(terminateCommit, includeTotalTime);
    if ([LogLevelEnum.DEBUG, "1", 1, "DEBUG"].includes(apiLogLevel)) {
      console.debug("Commit (terminated: " + (terminateCommit ? "yes" : "no") + "): ");
      console.debug(commitObject);
    }
    return commitObject;
  }
}

function check12ValidFormat(CMIElement, value, regexPattern, allowEmptyString) {
  return checkValidFormat(
    CMIElement,
    value,
    regexPattern,
    scorm12_errors.TYPE_MISMATCH,
    Scorm12ValidationError,
    allowEmptyString
  );
}
function check12ValidRange(CMIElement, value, rangePattern, allowEmptyString) {
  if (value === "") {
    {
      throw new Scorm12ValidationError(CMIElement, scorm12_errors.VALUE_OUT_OF_RANGE);
    }
  }
  return checkValidRange(
    CMIElement,
    value,
    rangePattern,
    scorm12_errors.VALUE_OUT_OF_RANGE,
    Scorm12ValidationError
  );
}

class ValidationService {
  /**
   * Validates a score property (raw, min, max)
   *
   * @param {string} CMIElement
   * @param {string} value - The value to validate
   * @param {string} decimalRegex - The regex pattern for decimal validation
   * @param {string | false} scoreRange - The range pattern for score validation, or false if no range validation is needed
   * @param {number} invalidTypeCode - The error code for invalid type
   * @param {number} invalidRangeCode - The error code for invalid range
   * @param {typeof BaseScormValidationError} errorClass - The error class to use for validation errors
   * @param {boolean} allowEmptyString - When true, an empty string is accepted (clears the value).
   *                                     SCORM 1.2 score elements may be blank per the ADL 1.2 CTS
   *                                     (DataModelValidator.checkScoreDecimal treats blank as valid).
   * @return {boolean} - True if validation passes, throws an error otherwise
   */
  validateScore(CMIElement, value, decimalRegex, scoreRange, invalidTypeCode, invalidRangeCode, errorClass, allowEmptyString = false) {
    if (allowEmptyString && value === "") {
      return true;
    }
    return checkValidFormat(CMIElement, value, decimalRegex, invalidTypeCode, errorClass) && (!scoreRange || checkValidRange(CMIElement, value, scoreRange, invalidRangeCode, errorClass));
  }
  /**
   * Validates a SCORM 1.2 audio property
   *
   * @spec SCORM 1.2 RTE 3.4.2.3.1 - Audio preference validation
   * @param {string} CMIElement
   * @param {string} value - The value to validate
   * @return {boolean} - True if validation passes, throws an error otherwise
   */
  validateScorm12Audio(CMIElement, value) {
    return check12ValidFormat(CMIElement, value, scorm12_regex.CMISInteger) && check12ValidRange(CMIElement, value, scorm12_regex.audio_range);
  }
  /**
   * Validates a SCORM 1.2 language property
   *
   * @spec SCORM 1.2 RTE 3.4.2.3.2 - Language preference validation
   * @param {string} CMIElement
   * @param {string} value - The value to validate
   * @return {boolean} - True if validation passes, throws an error otherwise
   */
  validateScorm12Language(CMIElement, value) {
    if (value === "") {
      return true;
    }
    return check12ValidFormat(CMIElement, value, scorm12_regex.CMIString256);
  }
  /**
   * Validates a SCORM 1.2 speed property
   *
   * @spec SCORM 1.2 RTE 3.4.2.3.3 - Speed preference validation
   * @param {string} CMIElement
   * @param {string} value - The value to validate
   * @return {boolean} - True if validation passes, throws an error otherwise
   */
  validateScorm12Speed(CMIElement, value) {
    return check12ValidFormat(CMIElement, value, scorm12_regex.CMISInteger) && check12ValidRange(CMIElement, value, scorm12_regex.speed_range);
  }
  /**
   * Validates a SCORM 1.2 text property
   *
   * @spec SCORM 1.2 RTE 3.4.2.3.4 - Text preference validation
   * @param {string} CMIElement
   * @param {string} value - The value to validate
   * @return {boolean} - True if validation passes, throws an error otherwise
   */
  validateScorm12Text(CMIElement, value) {
    return check12ValidFormat(CMIElement, value, scorm12_regex.CMISInteger) && check12ValidRange(CMIElement, value, scorm12_regex.text_range);
  }
  /**
   * Validates if a property is read-only
   *
   * @param {string} CMIElement
   * @param {boolean} initialized - Whether the object is initialized
   * @throws {BaseScormValidationError} - Throws an error if the object is initialized
   */
  validateReadOnly(CMIElement, initialized) {
    if (initialized) {
      throw new Scorm12ValidationError(CMIElement, scorm12_errors.READ_ONLY_ELEMENT);
    }
  }
}
const validationService = new ValidationService();

class BaseAPI {
  _timeout;
  _error_codes;
  _settings = DefaultSettings;
  _httpService;
  _eventService;
  _serializationService;
  _errorHandlingService;
  _loggingService;
  _offlineStorageService;
  _cmiValueAccessService;
  _courseId = "";
  _pendingCommitCount = 0;
  /**
   * Monotonic sequence for commits captured by this API instance. It is
   * intentionally not reset by reset().
   */
  _commitSequence = 0;
  _commitSettleWaiters = [];
  /**
   * Canonical paths of every CMI element that has been explicitly assigned a
   * value via SetValue / loadFromJSON (both funnel through _commonSetCMIValue).
   * Used by standards that must tell "implemented but never set" apart from a
   * legitimately empty value when answering GetValue (SCORM 2004 error 403).
   * Cleared on reset so a fresh SCO attempt starts with nothing "set".
   */
  _setCMIElements = /* @__PURE__ */ new Set();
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
  constructor(error_codes, settings, httpService, eventService, serializationService, cmiDataService, errorHandlingService, loggingService, offlineStorageService) {
    if (new.target === BaseAPI) {
      throw new TypeError("Cannot construct BaseAPI instances directly");
    }
    this.currentState = global_constants.STATE_NOT_INITIALIZED;
    this._error_codes = error_codes;
    if (settings) {
      this.settings = {
        ...DefaultSettings,
        ...settings
      };
    }
    if (settings?.asyncCommit !== void 0 && settings.useAsynchronousCommits === void 0 && settings.throttleCommits === void 0) {
      console.warn(
        "DEPRECATED: 'asyncCommit' setting is deprecated and will be removed in a future version. Use 'useAsynchronousCommits: true' and 'throttleCommits: true' instead."
      );
      if (settings.asyncCommit) {
        this.settings.useAsynchronousCommits = true;
        this.settings.throttleCommits = true;
      }
    }
    if (!this.settings.useAsynchronousCommits && this.settings.throttleCommits) {
      console.warn(
        "throttleCommits cannot be used with synchronous commits. Setting throttleCommits to false."
      );
      this.settings.throttleCommits = false;
    }
    this._loggingService = loggingService || getLoggingService();
    this._loggingService.setLogLevel(this.settings.logLevel);
    if (this.settings.onLogMessage) {
      this._loggingService.setLogHandler(this.settings.onLogMessage);
    } else {
      this._loggingService.setLogHandler(defaultLogHandler);
    }
    if (httpService) {
      this._httpService = httpService;
    } else if (this.settings.httpService) {
      this._httpService = this.settings.httpService;
    } else {
      if (this.settings.useAsynchronousCommits) {
        console.warn(
          "WARNING: useAsynchronousCommits=true is not SCORM compliant. Commit failures will not be reported to the SCO, which may cause data loss. This setting should only be used for specific legacy compatibility cases."
        );
        this._httpService = new AsynchronousHttpService(this.settings, this._error_codes);
      } else {
        this._httpService = new SynchronousHttpService(this.settings, this._error_codes);
      }
    }
    this._eventService = eventService || new EventService(
      (functionName, message, level, element) => this.apiLog(functionName, message, level, element)
    );
    this._serializationService = serializationService || new SerializationService();
    this._errorHandlingService = errorHandlingService || createErrorHandlingService(
      this._error_codes,
      (functionName, message, level, element) => this.apiLog(functionName, message, level || LogLevelEnum.ERROR, element),
      (errorNumber, detail) => this.getLmsErrorMessageDetails(errorNumber, detail)
    );
    if (this.settings.enableOfflineSupport) {
      this._offlineStorageService = offlineStorageService || new OfflineStorageService(
        this.settings,
        this._error_codes,
        (functionName, message, level, element) => this.apiLog(functionName, message, level, element),
        this._httpService,
        () => this.getOfflineLearnerId(),
        (event) => this.processListeners(event)
      );
      if (this.settings.courseId) {
        this._courseId = this.settings.courseId;
      }
      if (this.settings.syncOnTerminate) {
        this._eventService.on("BeforeTerminate", () => {
          if (this._offlineStorageService?.isDeviceOnline() && this._courseId) {
            this._offlineStorageService.hasPendingOfflineData(this._courseId).then((hasPendingData) => {
              if (hasPendingData) {
                this.apiLog(
                  "BeforeTerminate",
                  "Syncing pending offline data before termination",
                  LogLevelEnum.INFO
                );
                return this._offlineStorageService?.syncOfflineData();
              }
            }).catch((error) => {
              this.apiLog(
                "BeforeTerminate",
                `Error syncing offline data: ${error}`,
                LogLevelEnum.ERROR
              );
            });
          }
        });
      }
    }
    const cmiValueAccessContext = {
      errorCodes: this._error_codes,
      getLastErrorCode: () => this.lastErrorCode,
      setLastErrorCode: (errorCode) => {
        this.lastErrorCode = errorCode;
      },
      throwSCORMError: (element, errorCode, message) => this.throwSCORMError(element, errorCode, message),
      isInitialized: () => this.isInitialized(),
      validateCorrectResponse: (CMIElement, value) => this.validateCorrectResponse(CMIElement, value),
      checkForDuplicateId: (CMIElement, value) => this._checkForDuplicateId(CMIElement, value),
      getChildElement: (CMIElement, value, foundFirstIndex) => this.getChildElement(CMIElement, value, foundFirstIndex),
      apiLog: (methodName, message, level) => this.apiLog(methodName, message, level),
      checkObjectHasProperty: (obj, attr) => this._checkObjectHasProperty(obj, attr),
      getDataModel: () => this
    };
    this._cmiValueAccessService = new CMIValueAccessService(cmiValueAccessContext);
  }
  startingData;
  currentState;
  /**
   * Get the last error code
   * @return {string}
   */
  get lastErrorCode() {
    return this._errorHandlingService?.lastErrorCode ?? "0";
  }
  /**
   * Set the last error code
   * @param {string} errorCode
   */
  set lastErrorCode(errorCode) {
    if (this._errorHandlingService) {
      this._errorHandlingService.lastErrorCode = errorCode;
    }
  }
  /**
   * Protected getter for eventService
   * @return {IEventService}
   */
  get eventService() {
    return this._eventService;
  }
  /**
   * Protected getter for loggingService
   * @return {ILoggingService}
   */
  get loggingService() {
    return this._loggingService;
  }
  /**
   * Common reset method for all APIs. New settings are merged with the existing settings.
   * @param {Settings} settings
   * @param {ResetOptions} options
   * @protected
   */
  commonReset(settings, options) {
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
    if (this._offlineStorageService) {
      this._offlineStorageService.updateSettings(this.settings);
      if (settings?.courseId) {
        this._courseId = settings.courseId;
      }
    }
  }
  getOfflineLearnerId() {
    return this.getCMIValue("core" in this.cmi ? "cmi.core.student_id" : "cmi.learner_id") || "";
  }
  restoreOfflineData() {
    if (!this.settings.enableOfflineSupport || !this._courseId || !this.isNotInitialized()) {
      return;
    }
    try {
      const pending = this._offlineStorageService?.getPendingOfflineData?.(
        this._courseId,
        this.getOfflineLearnerId()
      ) ?? [];
      if (pending.length) this.cmi.initialize();
      const restoreValue = (element, value) => {
        if (!/^cmi\.(core\.)?(session_time|exit)$/.test(element) && !/^cmi\.comments_from_lms(\.|$)/.test(element)) {
          try {
            this.setCMIValue(element, value);
          } catch {
          }
        }
      };
      for (const data of pending) {
        try {
          const runtimeData = Array.isArray(data) ? data : data.runtimeData ?? data;
          if (Array.isArray(runtimeData)) {
            this.apiLog("Initialize", "Skipping restore of params payload", LogLevelEnum.WARN);
          } else if (runtimeData.cmi) {
            this._serializationService.loadFromFlattenedJSON(
              flatten({ cmi: runtimeData.cmi }),
              "",
              restoreValue,
              () => true,
              () => {
              }
            );
          } else {
            const cmiData = Object.fromEntries(
              Object.entries(runtimeData).filter(([key]) => key.startsWith("cmi."))
            );
            this._serializationService.loadFromFlattenedJSON(
              cmiData,
              "",
              restoreValue,
              () => true,
              () => {
              }
            );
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
  initialize(callbackName, initializeMessage, terminationMessage) {
    let returnValue = global_constants.SCORM_FALSE;
    if (this.isInitialized()) {
      this.throwSCORMError("api", this._error_codes.INITIALIZED, initializeMessage);
    } else if (this.isTerminated()) {
      this.throwSCORMError("api", this._error_codes.TERMINATED, terminationMessage);
    } else {
      if (this.settings.selfReportSessionTime) {
        this.cmi.setStartTime();
      }
      this.currentState = global_constants.STATE_INITIALIZED;
      this.lastErrorCode = "0";
      returnValue = global_constants.SCORM_TRUE;
      this.processListeners(callbackName);
      if (this.settings.enableOfflineSupport && this._offlineStorageService && this._courseId && this.settings.syncOnInitialize && this._offlineStorageService.isDeviceOnline()) {
        void this._offlineStorageService.hasPendingOfflineData(this._courseId).then((hasPendingData) => {
          if (hasPendingData) {
            this.apiLog(
              callbackName,
              "Syncing pending offline data on initialization",
              LogLevelEnum.INFO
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
   * Logging for all SCORM actions
   *
   * @param {string} functionName
   * @param {string} logMessage
   * @param {number} messageLevel
   * @param {string} CMIElement
   */
  apiLog(functionName, logMessage, messageLevel, CMIElement) {
    logMessage = formatMessage(functionName, logMessage, CMIElement);
    this._loggingService.log(messageLevel, logMessage);
  }
  /**
   * Getter for _settings
   * @return {InternalSettings}
   */
  get settings() {
    return this._settings;
  }
  /**
   * Setter for _settings
   * @param {Settings} settings
   */
  set settings(settings) {
    const previousSettings = this._settings;
    this._settings = { ...this._settings, ...settings };
    this._httpService?.updateSettings(this._settings);
    if (settings.logLevel !== void 0 && settings.logLevel !== previousSettings.logLevel) {
      this._loggingService?.setLogLevel(settings.logLevel);
    }
    if (settings.onLogMessage !== void 0 && settings.onLogMessage !== previousSettings.onLogMessage) {
      this._loggingService?.setLogHandler(settings.onLogMessage);
    }
  }
  /**
   * Gets the number of captured commit requests that have not yet settled.
   *
   * @return {number} The number of in-flight commits
   */
  get pendingCommitCount() {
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
  whenCommitsSettled(options) {
    if (this._pendingCommitCount === 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const waiter = { resolve };
      if (options?.timeoutMs !== void 0) {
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
  _flushCommitSettleWaiters() {
    const waiters = this._commitSettleWaiters.splice(0);
    for (const waiter of waiters) {
      if (waiter.timeoutId !== void 0) {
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
  terminate(callbackName, checkTerminated) {
    let returnValue = global_constants.SCORM_TRUE;
    let stateCheckPassed = false;
    if (this.isNotInitialized()) {
      const errorCode = this._error_codes.TERMINATION_BEFORE_INIT ?? 0;
      this.throwSCORMError("api", errorCode);
      returnValue = global_constants.SCORM_FALSE;
    } else if (checkTerminated && this.isTerminated()) {
      const errorCode = this._error_codes.MULTIPLE_TERMINATION ?? 0;
      this.throwSCORMError("api", errorCode);
      if (errorCode === 113) returnValue = global_constants.SCORM_FALSE;
    } else {
      stateCheckPassed = true;
      this.processListeners("BeforeTerminate");
      const result = this.storeData(true, "terminate");
      if ((result.errorCode ?? 0) > 0) {
        if (result.errorMessage) {
          this.apiLog(
            "terminate",
            `Terminate failed with error: ${result.errorMessage}`,
            LogLevelEnum.ERROR
          );
        }
        if (result.errorDetails) {
          this.apiLog(
            "terminate",
            `Error details: ${JSON.stringify(result.errorDetails)}`,
            LogLevelEnum.DEBUG
          );
        }
        this.throwSCORMError("api", result.errorCode ?? 0);
        returnValue = global_constants.SCORM_FALSE;
      } else {
        this.currentState = global_constants.STATE_TERMINATED;
        if (checkTerminated) this.lastErrorCode = "0";
        const resultValue = result?.result ?? global_constants.SCORM_TRUE;
        returnValue = typeof resultValue === "boolean" ? String(resultValue) : resultValue;
      }
      this.processListeners(callbackName);
    }
    this.apiLog(callbackName, "returned: " + returnValue, LogLevelEnum.INFO);
    if (stateCheckPassed) {
      this.clearSCORMError(returnValue);
    }
    return returnValue;
  }
  /**
   * Get the value of the CMIElement.
   *
   * @param {string} callbackName
   * @param {boolean} checkTerminated
   * @param {string} CMIElement
   * @return {string}
   */
  getValue(callbackName, checkTerminated, CMIElement) {
    let returnValue = "";
    if (this.checkState(
      checkTerminated,
      this._error_codes.RETRIEVE_BEFORE_INIT ?? 0,
      this._error_codes.RETRIEVE_AFTER_TERM ?? 0
    )) {
      try {
        returnValue = this.getCMIValue(CMIElement);
        if (returnValue !== null && typeof returnValue === "object") {
          this.throwSCORMError(CMIElement, this._error_codes.UNDEFINED_DATA_MODEL ?? 401);
          returnValue = "";
        }
      } catch (e) {
        returnValue = this.handleValueAccessException(CMIElement, e, returnValue);
      }
      if (this.lastErrorCode === "0") {
        this.checkUninitializedGet(CMIElement, returnValue);
      }
      this.processListeners(callbackName, CMIElement);
    }
    this.apiLog(callbackName, ": returned: " + returnValue, LogLevelEnum.INFO, CMIElement);
    if (returnValue === void 0) {
      return "";
    }
    if (this.lastErrorCode === "0") {
      this.clearSCORMError(returnValue);
    }
    const rawReturn = returnValue;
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
  setValue(callbackName, commitCallback, checkTerminated, CMIElement, value) {
    if (value !== void 0) {
      value = String(value);
    }
    let returnValue = global_constants.SCORM_FALSE;
    if (this.checkState(
      checkTerminated,
      this._error_codes.STORE_BEFORE_INIT ?? 0,
      this._error_codes.STORE_AFTER_TERM ?? 0
    )) {
      try {
        if (this.isContainerElement(CMIElement)) {
          this.throwSCORMError(CMIElement, this._error_codes.UNDEFINED_DATA_MODEL ?? 401);
        } else {
          returnValue = this.setCMIValue(CMIElement, value);
        }
      } catch (e) {
        returnValue = this.handleValueAccessException(CMIElement, e, returnValue);
      }
      this.processListeners(callbackName, CMIElement, value);
    }
    if (returnValue === void 0) {
      returnValue = global_constants.SCORM_FALSE;
    }
    if (String(this.lastErrorCode) === "0") {
      if (this.settings.autocommit) {
        this.scheduleCommit(this.settings.autocommitSeconds * 1e3, commitCallback);
      }
    }
    this.apiLog(
      callbackName,
      ": " + value + ": result: " + returnValue,
      LogLevelEnum.INFO,
      CMIElement
    );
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
  isContainerElement(element) {
    let target = this;
    let foundFirstIndex = false;
    for (const attribute of element.split(".")) {
      if (target === null || typeof target !== "object") return false;
      if (target instanceof CMIArray) {
        const index = parseInt(attribute || "0", 10);
        if (!isNaN(index)) {
          if (index > target.childArray.length) return false;
          target = target.childArray[index] ?? this.getChildElement(element, "", foundFirstIndex, true);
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
  commit(callbackName, checkTerminated = false, trigger = "manual") {
    this.clearScheduledCommit();
    let returnValue = global_constants.SCORM_TRUE;
    if (this.isNotInitialized()) {
      const errorCode = this._error_codes.COMMIT_BEFORE_INIT ?? 0;
      this.throwSCORMError("api", errorCode);
      returnValue = global_constants.SCORM_FALSE;
    } else if (checkTerminated && this.isTerminated()) {
      const errorCode = this._error_codes.COMMIT_AFTER_TERM ?? 0;
      this.throwSCORMError("api", errorCode);
      if (errorCode === 143) returnValue = global_constants.SCORM_FALSE;
    } else {
      const result = this.storeData(false, trigger);
      const errorCode = result.errorCode ?? 0;
      if (errorCode > 0) {
        if (result.errorMessage) {
          this.apiLog(
            "commit",
            `Commit failed with error: ${result.errorMessage}`,
            LogLevelEnum.ERROR
          );
        }
        if (result.errorDetails) {
          this.apiLog(
            "commit",
            `Error details: ${JSON.stringify(result.errorDetails)}`,
            LogLevelEnum.DEBUG
          );
        }
        this.throwSCORMError("api", errorCode);
      }
      const resultValue = result?.result ?? global_constants.SCORM_FALSE;
      returnValue = typeof resultValue === "boolean" ? String(resultValue) : resultValue;
      this.apiLog(callbackName, " Result: " + returnValue, LogLevelEnum.DEBUG, "HttpRequest");
      if (checkTerminated && errorCode === 0) this.lastErrorCode = "0";
      this.processListeners(callbackName);
      if (this.settings.enableOfflineSupport && this._offlineStorageService && this._offlineStorageService.isDeviceOnline() && this._courseId) {
        void this._offlineStorageService.hasPendingOfflineData(this._courseId).then((hasPendingData) => {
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
  getLastError(callbackName) {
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
  getErrorString(callbackName, CMIErrorCode) {
    let returnValue = "";
    if (CMIErrorCode !== null && CMIErrorCode !== "") {
      returnValue = this.getLmsErrorMessageDetails(CMIErrorCode);
      this.processListeners(callbackName);
    }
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
  getDiagnostic(callbackName, CMIErrorCode) {
    let returnValue = "";
    const errorCode = CMIErrorCode === "" ? String(this.lastErrorCode) : CMIErrorCode;
    if (errorCode !== null && errorCode !== "") {
      const customDiagnostic = this._errorHandlingService.lastDiagnostic;
      if (customDiagnostic && String(errorCode) === String(this.lastErrorCode)) {
        returnValue = customDiagnostic;
      } else {
        returnValue = this.getLmsErrorMessageDetails(errorCode, true);
      }
      this.processListeners(callbackName);
    }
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
  checkState(checkTerminated, beforeInitError, afterTermError) {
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
  _checkForDuplicateId(CMIElement, value) {
    const getCMIArrayProperty = (obj, prop) => {
      if (obj && typeof obj === "object" && prop in obj) {
        const value2 = obj[prop];
        return value2 instanceof CMIArray ? value2 : void 0;
      }
      return void 0;
    };
    const hasDuplicateId = (array, currentIndex, idValue) => {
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
    const objectivesMatch = CMIElement.match(/^cmi\.objectives\.(\d+)\.id$/);
    if (objectivesMatch && objectivesMatch[1]) {
      const currentIndex = parseInt(objectivesMatch[1], 10);
      const objectives = getCMIArrayProperty(this.cmi, "objectives");
      if (objectives) {
        return hasDuplicateId(objectives, currentIndex, value);
      }
      return false;
    }
    const interactionObjectivesMatch = CMIElement.match(
      /^cmi\.interactions\.(\d+)\.objectives\.(\d+)\.id$/
    );
    if (interactionObjectivesMatch && interactionObjectivesMatch[1] && interactionObjectivesMatch[2]) {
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
  getLmsErrorMessageDetails(_errorNumber, _detail = false) {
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
  getCMIValue(_CMIElement) {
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
  setCMIValue(_CMIElement, _value) {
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
  _commonSetCMIValue(methodName, scorm2004, CMIElement, value) {
    const result = this._cmiValueAccessService.setCMIValue(
      methodName,
      scorm2004,
      CMIElement,
      value
    );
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
  _commonGetCMIValue(methodName, scorm2004, CMIElement) {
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
  checkUninitializedGet(_CMIElement, _returnValue) {
  }
  /**
   * Returns true if the API's current state is STATE_INITIALIZED
   *
   * @return {boolean}
   */
  isInitialized() {
    return this.currentState === global_constants.STATE_INITIALIZED;
  }
  /**
   * Returns true if the API's current state is STATE_NOT_INITIALIZED
   *
   * @return {boolean}
   */
  isNotInitialized() {
    return this.currentState === global_constants.STATE_NOT_INITIALIZED;
  }
  /**
   * Returns true if the API's current state is STATE_TERMINATED
   *
   * @return {boolean}
   */
  isTerminated() {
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
  on(listenerName, callback) {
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
  off(listenerName, callback) {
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
  clear(listenerName) {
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
  processListeners(functionName, CMIElement, value, context) {
    if (context !== void 0) {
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
  throwSCORMError(CMIElement, errorNumber, message, messageLevel) {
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
  clearSCORMError(success) {
    this._errorHandlingService.clearSCORMError(success);
  }
  /**
   * Sets one value during loadFromJSON / loadFromFlattenedJSON. Throws when the
   * value is rejected so the loader can skip it, and leaves lastErrorCode as it
   * was before the call either way.
   */
  loadCMIValue(CMIElement, value) {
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
  loadFromFlattenedJSON(json, CMIElement) {
    if (!CMIElement) {
      CMIElement = "";
    }
    this._serializationService.loadFromFlattenedJSON(
      json,
      CMIElement,
      (CMIElement2, value) => this.loadCMIValue(CMIElement2, value),
      () => this.isNotInitialized(),
      (data) => {
        this.startingData = data;
      },
      (element, error) => {
        this.apiLog(
          "loadFromJSON",
          `Skipped invalid value for ${element}: ${String(error)}`,
          LogLevelEnum.WARN
        );
      }
    );
  }
  /**
   * Returns a flattened JSON object representing the current CMI data.
   */
  getFlattenedCMI() {
    return flatten(this.renderCMIToJSONObject());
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
  loadFromJSON(json, CMIElement = "") {
    if ((!CMIElement || CMIElement === "") && !Object.hasOwnProperty.call(json, "cmi") && !Object.hasOwnProperty.call(json, "adl")) {
      CMIElement = "cmi";
    }
    this._serializationService.loadFromJSON(
      json,
      CMIElement,
      (CMIElement2, value) => this.loadCMIValue(CMIElement2, value),
      () => this.isNotInitialized(),
      (data) => {
        this.startingData = data;
      },
      (element, error) => {
        this.apiLog(
          "loadFromJSON",
          `Skipped invalid value for ${element}: ${String(error)}`,
          LogLevelEnum.WARN
        );
      }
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
  renderCMIToJSONString() {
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
  renderCMIToJSONObject() {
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
  processHttpRequest(url, params, immediate = false, trigger) {
    const sequence = ++this._commitSequence;
    this._pendingCommitCount += 1;
    let settled = false;
    let completionDeferred = false;
    const settle = () => {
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
      const resolvedTrigger = trigger ?? (immediate ? "terminate" : "manual");
      let finalParams = params;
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
      const finalUrl = immediate && this.settings.terminateCommitParam ? appendQueryParam(url, this.settings.terminateCommitParam, "true") : url;
      const metadata = {
        isTerminateCommit: immediate,
        trigger: resolvedTrigger,
        sequence
      };
      const context = {
        url: finalUrl,
        trigger: resolvedTrigger,
        isTerminateCommit: immediate,
        sequence
      };
      if (this.settings.enableOfflineSupport && this._offlineStorageService && !this._offlineStorageService.isDeviceOnline() && this._courseId) {
        this.apiLog(
          "processHttpRequest",
          "Device is offline, storing data locally",
          LogLevelEnum.INFO
        );
        return this._offlineStorageService.storeOffline(this._courseId, finalParams, {
          learnerId: this.getOfflineLearnerId(),
          isTerminateCommit: immediate,
          sequence
        });
      }
      const apiLog = (functionName, message, level, element) => this.apiLog(functionName, message, level, element);
      const processListeners = (functionName, CMIElement, value) => {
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
        settle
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
  scheduleCommit(when, callback) {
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
      this._timeout = void 0;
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
  _checkObjectHasProperty(obj, attribute) {
    if (obj === null || obj === void 0 || typeof obj !== "object") {
      return false;
    }
    return Object.hasOwnProperty.call(obj, attribute) || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(obj), attribute) != null || attribute in obj;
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
  handleValueAccessException(CMIElement, e, returnValue) {
    if (e instanceof ValidationError) {
      this.lastErrorCode = String(e.errorCode);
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
  getCommitObject(terminateCommit) {
    return this._serializationService.getCommitObject(
      terminateCommit,
      this.settings.alwaysSendTotalTime,
      this.settings.renderCommonCommitFields,
      (terminateCommit2, includeTotalTime) => this.renderCommitObject(terminateCommit2, includeTotalTime),
      (terminateCommit2, includeTotalTime) => this.renderCommitCMI(terminateCommit2, includeTotalTime),
      this.settings.logLevel
    );
  }
}

class CMIScore extends BaseCMI {
  __children;
  /**
   * Score range validation pattern (e.g., "0#100" for SCORM 1.2).
   * Set to `false` to disable range validation (e.g., for SCORM 2004 where scores have no upper bound).
   * This property is intentionally unused in the base class but provides subclass flexibility.
   */
  __score_range;
  __invalid_error_code;
  __invalid_type_code;
  __invalid_range_code;
  __decimal_regex;
  __error_class;
  /**
   * When true, an empty string is a valid value (clears the element). SCORM 1.2
   * score elements may be blank per the ADL 1.2 CTS; SCORM 2004 leaves this off.
   */
  __allow_empty_string;
  _raw = "";
  _min = "";
  _max;
  /**
   * Constructor for *.score
   *
   * SPEC COMPLIANCE NOTE for _max default:
   * The SCORM 1.2 specification defines the default value for score.max as empty string ("").
   * This implementation defaults to "100" instead for the following reasons:
   *
   * 1. Most SCOs expect a 0-100 scale and don't explicitly set max
   * 2. An empty max creates ambiguity in score interpretation
   * 3. "100" is the most common expected value and simplifies SCO development
   * 4. This matches real-world LMS behavior (most default to 100)
   * 5. SCOs can still explicitly set max="" if needed
   *
   * Strict spec default would be: ""
   *
   * @param params - Configuration parameters
   * @param params.score_range - Optional range pattern. When provided, uses scorm12_regex.score_range.
   *                             When omitted or falsy, disables range validation (sets to false).
   *                             SCORM 1.2 passes a truthy value to enable "0#100" validation.
   *                             SCORM 2004 omits this to allow unbounded scores.
   */
  constructor(params) {
    super(params.CMIElement);
    this.__children = params.score_children || scorm12_constants.score_children;
    this.__score_range = !params.score_range ? false : scorm12_regex.score_range;
    this._max = params.max || params.max === "" ? params.max : "100";
    this.__invalid_error_code = params.invalidErrorCode || scorm12_errors.INVALID_SET_VALUE;
    this.__invalid_type_code = params.invalidTypeCode || scorm12_errors.TYPE_MISMATCH;
    this.__invalid_range_code = params.invalidRangeCode || scorm12_errors.VALUE_OUT_OF_RANGE;
    this.__decimal_regex = params.decimalRegex || scorm12_regex.CMIDecimal;
    this.__error_class = params.errorClass;
    this.__allow_empty_string = params.allowEmptyString ?? false;
  }
  /**
   * Called when the API has been reset
   *
   * SCORE-01: Resets _raw and _min to empty strings to match subclass behavior.
   * _max is NOT reset here as it has a non-trivial default ("100") that is
   * handled by the constructor or reinitialization logic.
   */
  reset() {
    this._initialized = false;
    this._raw = "";
    this._min = "";
  }
  /**
   * Getter for _children
   * @return {string}
   */
  get _children() {
    return this.__children;
  }
  /**
   * Setter for _children. Just throws an error.
   * @param {string} _children
   */
  set _children(_children) {
    throw new this.__error_class(this._cmi_element + "._children", this.__invalid_error_code);
  }
  /**
   * Getter for _raw
   * @return {string}
   */
  get raw() {
    return this._raw;
  }
  /**
   * Setter for _raw
   * @param {string} raw
   */
  set raw(raw) {
    if (validationService.validateScore(
      this._cmi_element + ".raw",
      raw,
      this.__decimal_regex,
      this.__score_range,
      this.__invalid_type_code,
      this.__invalid_range_code,
      this.__error_class,
      this.__allow_empty_string
    )) {
      this._raw = raw;
    }
  }
  /**
   * Getter for _min
   * @return {string}
   */
  get min() {
    return this._min;
  }
  /**
   * Setter for _min
   * @param {string} min
   */
  set min(min) {
    if (validationService.validateScore(
      this._cmi_element + ".min",
      min,
      this.__decimal_regex,
      this.__score_range,
      this.__invalid_type_code,
      this.__invalid_range_code,
      this.__error_class,
      this.__allow_empty_string
    )) {
      this._min = min;
    }
  }
  /**
   * Getter for _max
   * @return {string}
   */
  get max() {
    return this._max;
  }
  /**
   * Setter for _max
   * @param {string} max
   */
  set max(max) {
    if (validationService.validateScore(
      this._cmi_element + ".max",
      max,
      this.__decimal_regex,
      this.__score_range,
      this.__invalid_type_code,
      this.__invalid_range_code,
      this.__error_class,
      this.__allow_empty_string
    )) {
      this._max = max;
    }
  }
  /**
   * Gets score object with numeric values
   * @return {ScoreObject}
   */
  getScoreObject() {
    const scoreObject = {};
    if (!Number.isNaN(Number.parseFloat(this.raw))) {
      scoreObject.raw = Number.parseFloat(this.raw);
    }
    if (!Number.isNaN(Number.parseFloat(this.min))) {
      scoreObject.min = Number.parseFloat(this.min);
    }
    if (!Number.isNaN(Number.parseFloat(this.max))) {
      scoreObject.max = Number.parseFloat(this.max);
    }
    return scoreObject;
  }
  /**
   * toJSON for *.score
   * @return {
   *    {
   *      min: string,
   *      max: string,
   *      raw: string
   *    }
   *    }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      raw: this.raw,
      min: this.min,
      max: this.max
    };
    this.jsonString = false;
    return result;
  }
}

class CMICore extends BaseCMI {
  /**
   * Constructor for `cmi.core`
   */
  constructor() {
    super("cmi.core");
    this.score = new CMIScore({
      CMIElement: "cmi.core.score",
      score_children: scorm12_constants.score_children,
      score_range: scorm12_regex.score_range,
      invalidErrorCode: scorm12_errors.INVALID_SET_VALUE,
      invalidTypeCode: scorm12_errors.TYPE_MISMATCH,
      invalidRangeCode: scorm12_errors.VALUE_OUT_OF_RANGE,
      errorClass: Scorm12ValidationError,
      // SCORM 1.2 score elements may be set blank (clears the value), per ADL 1.2 CTS.
      allowEmptyString: true
    });
  }
  score;
  /**
   * Called when the API has been initialized after the CMI has been created
   */
  initialize() {
    super.initialize();
    this.score?.initialize();
  }
  __children = scorm12_constants.core_children;
  _student_id = "";
  _student_name = "";
  _lesson_location = "";
  _credit = "";
  _lesson_status = "not attempted";
  _entry = "";
  _total_time = "";
  _lesson_mode = "normal";
  _exit = "";
  _session_time = "00:00:00";
  _suspend_data = "";
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
    this._exit = "";
    this._entry = "";
    this._session_time = "00:00:00";
    this.score?.reset();
  }
  /**
   * Getter for __children
   * @return {string}
   * @private
   */
  get _children() {
    return this.__children;
  }
  /**
   * Setter for __children. Just throws an error.
   * @param {string} _children
   * @private
   */
  set _children(_children) {
    throw new Scorm12ValidationError(
      this._cmi_element + "._children",
      scorm12_errors.INVALID_SET_VALUE
    );
  }
  /**
   * Getter for _student_id
   * @return {string}
   */
  get student_id() {
    return this._student_id;
  }
  /**
   * Setter for _student_id. Can only be called before  initialization.
   * @param {string} student_id
   */
  set student_id(student_id) {
    if (this.initialized) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".student_id",
        scorm12_errors.READ_ONLY_ELEMENT
      );
    } else {
      this._student_id = student_id;
    }
  }
  /**
   * Getter for _student_name
   * @return {string}
   */
  get student_name() {
    return this._student_name;
  }
  /**
   * Setter for _student_name. Can only be called before  initialization.
   * @param {string} student_name
   */
  set student_name(student_name) {
    if (this.initialized) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".student_name",
        scorm12_errors.READ_ONLY_ELEMENT
      );
    } else {
      this._student_name = student_name;
    }
  }
  /**
   * Getter for _lesson_location
   * @return {string}
   */
  get lesson_location() {
    return this._lesson_location;
  }
  /**
   * Setter for _lesson_location
   * @param {string} lesson_location
   */
  set lesson_location(lesson_location) {
    if (check12ValidFormat(
      this._cmi_element + ".lesson_location",
      lesson_location,
      scorm12_regex.CMIString256,
      true
    )) {
      this._lesson_location = lesson_location;
    }
  }
  /**
   * Getter for _credit
   * @return {string}
   */
  get credit() {
    return this._credit;
  }
  /**
   * Setter for _credit. Can only be called before  initialization.
   * @param {string} credit
   */
  set credit(credit) {
    if (this.initialized) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".credit",
        scorm12_errors.READ_ONLY_ELEMENT
      );
    } else {
      if (check12ValidFormat(this._cmi_element + ".credit", credit, scorm12_regex.CMICredit, true)) {
        this._credit = credit;
      }
    }
  }
  /**
   * Getter for _lesson_status
   * @spec RTE 3.4.2.1.7 - cmi.core.lesson_status
   * @return {string}
   */
  get lesson_status() {
    return this._lesson_status;
  }
  /**
   * Setter for _lesson_status
   * @spec RTE 3.4.2.1.7 - cmi.core.lesson_status
   * @param {string} lesson_status
   */
  set lesson_status(lesson_status) {
    if (this.initialized) {
      if (check12ValidFormat(
        this._cmi_element + ".lesson_status",
        lesson_status,
        scorm12_regex.CMIStatus
      )) {
        this._lesson_status = lesson_status;
      }
    } else {
      if (check12ValidFormat(
        this._cmi_element + ".lesson_status",
        lesson_status,
        scorm12_regex.CMIStatus2
      )) {
        this._lesson_status = lesson_status;
      }
    }
  }
  /**
   * Getter for _entry
   * @return {string}
   */
  get entry() {
    return this._entry;
  }
  /**
   * Setter for _entry. Can only be called before  initialization.
   * @param {string} entry
   */
  set entry(entry) {
    if (this.initialized) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".entry",
        scorm12_errors.READ_ONLY_ELEMENT
      );
    } else {
      if (check12ValidFormat(this._cmi_element + ".entry", entry, scorm12_regex.CMIEntry, true)) {
        this._entry = entry;
      }
    }
  }
  /**
   * Getter for _total_time
   * @spec RTE 3.4.2.1.13 - cmi.core.total_time
   * @return {string}
   */
  get total_time() {
    return this._total_time;
  }
  /**
   * Setter for _total_time. Can only be called before  initialization.
   * @spec RTE 3.4.2.1.13 - cmi.core.total_time
   * @param {string} total_time
   */
  set total_time(total_time) {
    if (this.initialized) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".total_time",
        scorm12_errors.READ_ONLY_ELEMENT
      );
    } else {
      if (check12ValidFormat(
        this._cmi_element + ".total_time",
        total_time,
        scorm12_regex.CMITimespan,
        true
      )) {
        if (total_time) {
          const totalSeconds = getTimeAsSeconds(total_time, scorm12_regex.CMITimespan);
          this._total_time = getSecondsAsHHMMSS(totalSeconds);
        } else {
          this._total_time = total_time;
        }
      }
    }
  }
  /**
   * Getter for _lesson_mode
   * @return {string}
   */
  get lesson_mode() {
    return this._lesson_mode;
  }
  /**
   * Setter for _lesson_mode. Can only be called before  initialization.
   * @param {string} lesson_mode
   */
  set lesson_mode(lesson_mode) {
    if (this.initialized) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".lesson_mode",
        scorm12_errors.READ_ONLY_ELEMENT
      );
    } else {
      if (check12ValidFormat(
        this._cmi_element + ".lesson_mode",
        lesson_mode,
        scorm12_regex.CMILessonMode
      )) {
        this._lesson_mode = lesson_mode;
      }
    }
  }
  /**
   * Getter for _exit. Should only be called during JSON export.
   * @return {string}
   */
  get exit() {
    if (!this.jsonString) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".exit",
        scorm12_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._exit;
  }
  /**
   * Setter for _exit
   *
   * @spec RTE 3.4.2.1.4 - cmi.core.exit
   *
   * SPEC COMPLIANCE NOTE:
   * The SCORM 1.2 specification defines exit vocabulary as: "time-out", "suspend", "logout", or ""
   * The value "normal" is NOT part of the SCORM 1.2 vocabulary (it's a SCORM 2004 value).
   *
   * This implementation accepts "normal" and normalizes it to "" (empty string) for the
   * following reasons:
   *
   * 1. Legacy content authored for SCORM 2004 sometimes runs in SCORM 1.2 mode
   * 2. Some authoring tools incorrectly use "normal" for SCORM 1.2 content
   * 3. Rejecting "normal" would break content with no user benefit
   * 4. Empty string ("") has the same semantic meaning as "normal" (regular exit)
   * 5. A console warning is logged to help developers identify the issue
   *
   * Strict spec vocabulary: "time-out" | "suspend" | "logout" | ""
   *
   * @param {string} exit
   */
  set exit(exit) {
    if (exit === "normal") {
      console.warn(
        "SCORM 1.2: Received non-standard value 'normal' for cmi.core.exit; normalizing to empty string."
      );
      exit = "";
    }
    if (check12ValidFormat(this._cmi_element + ".exit", exit, scorm12_regex.CMIExit, true)) {
      this._exit = exit;
    }
  }
  /**
   * Getter for _session_time. Should only be called during JSON export.
   * @return {string}
   */
  get session_time() {
    if (!this.jsonString) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".session_time",
        scorm12_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._session_time;
  }
  /**
   * Setter for _session_time
   * @param {string} session_time
   */
  set session_time(session_time) {
    if (session_time === "") {
      return;
    }
    if (check12ValidFormat(
      this._cmi_element + ".session_time",
      session_time,
      scorm12_regex.CMITimespan
    )) {
      const totalSeconds = getTimeAsSeconds(session_time, scorm12_regex.CMITimespan);
      this._session_time = getSecondsAsHHMMSS(totalSeconds);
    }
  }
  /**
   * Getter for _suspend_data
   * @return {string}
   */
  get suspend_data() {
    return this._suspend_data;
  }
  /**
   * Setter for _suspend_data
   *
   * SPEC COMPLIANCE NOTE:
   * Uses CMIString64000 (64000 char limit) instead of spec-defined CMIString4096.
   * See scorm12_regex.CMIString64000 documentation for rationale.
   *
   * @param {string} suspend_data
   */
  set suspend_data(suspend_data) {
    if (check12ValidFormat(
      this._cmi_element + ".suspend_data",
      suspend_data,
      scorm12_regex.CMIString64000,
      true
    )) {
      this._suspend_data = suspend_data;
    }
  }
  /**
   * Adds the current session time to the existing total time.
   * @param {number} start_time
   * @return {string}
   */
  getCurrentTotalTime(start_time) {
    let sessionTime = this._session_time;
    if (typeof start_time !== "undefined") {
      const seconds = (/* @__PURE__ */ new Date()).getTime() - start_time;
      sessionTime = getSecondsAsHHMMSS(seconds / 1e3);
    }
    return addHHMMSSTimeStrings(
      this._total_time,
      sessionTime,
      new RegExp(scorm12_regex.CMITimespan)
    );
  }
  /**
   * toJSON for cmi.core
   *
   * @return {
   *    {
   *      student_name: string,
   *      entry: string,
   *      exit: string,
   *      score: CMIScore,
   *      student_id: string,
   *      lesson_mode: string,
   *      lesson_location: string,
   *      lesson_status: string,
   *      credit: string,
   *      session_time: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      student_id: this.student_id,
      student_name: this.student_name,
      lesson_location: this.lesson_location,
      credit: this.credit,
      lesson_status: this.lesson_status,
      entry: this.entry,
      lesson_mode: this.lesson_mode,
      exit: this.exit,
      session_time: this.session_time,
      score: this.score
    };
    this.jsonString = false;
    return result;
  }
}

let CMIObjectives$1 = class CMIObjectives extends CMIArray {
  /**
   * Constructor for `cmi.objectives`
   */
  constructor() {
    super({
      CMIElement: "cmi.objectives",
      children: scorm12_constants.objectives_children,
      errorCode: scorm12_errors.INVALID_SET_VALUE,
      errorClass: Scorm12ValidationError
    });
  }
};
let CMIObjectivesObject$1 = class CMIObjectivesObject extends BaseCMI {
  /**
   * Constructor for cmi.objectives.n
   */
  constructor() {
    super("cmi.objectives.n");
    this.score = new CMIScore({
      CMIElement: "cmi.objectives.n.score",
      score_children: scorm12_constants.score_children,
      score_range: scorm12_regex.score_range,
      invalidErrorCode: scorm12_errors.INVALID_SET_VALUE,
      invalidTypeCode: scorm12_errors.TYPE_MISMATCH,
      invalidRangeCode: scorm12_errors.VALUE_OUT_OF_RANGE,
      errorClass: Scorm12ValidationError,
      // SCORM 1.2 score elements may be set blank (clears the value), per ADL 1.2 CTS.
      allowEmptyString: true
    });
  }
  score;
  _id = "";
  _status = "";
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
    this._id = "";
    this._status = "";
    this.score?.reset();
  }
  /**
   * Getter for _id
   * @spec RTE 3.4.2.6.1 - cmi.objectives.n.id
   * @return {string}
   */
  get id() {
    return this._id;
  }
  /**
   * Setter for _id
   * @spec RTE 3.4.2.6.1 - cmi.objectives.n.id
   * @param {string} id
   */
  set id(id) {
    if (check12ValidFormat(this._cmi_element + ".id", id, scorm12_regex.CMIIdentifier)) {
      this._id = id;
    }
  }
  /**
   * Getter for _status
   * @spec RTE 3.4.2.6.3 - cmi.objectives.n.status
   * @return {string}
   */
  get status() {
    return this._status;
  }
  /**
   * Setter for _status
   * @spec RTE 3.4.2.6.3 - cmi.objectives.n.status
   * @param {string} status
   */
  set status(status) {
    if (check12ValidFormat(this._cmi_element + ".status", status, scorm12_regex.CMIStatus2)) {
      this._status = status;
    }
  }
  /**
   * toJSON for cmi.objectives.n
   *
   * The `jsonString` flag pattern used here serves a specific purpose:
   * - Setting `jsonString = true` before accessing properties bypasses initialization checks
   * - This allows JSON serialization to read write-only or uninitialized properties
   * - Without this flag, accessing certain properties would throw SCORM validation errors
   * - The flag is reset to `false` after serialization to restore normal validation behavior
   * - This pattern is used throughout SCORM-Again for controlled property access during export
   *
   * @return {
   *    {
   *      id: string,
   *      status: string,
   *      score: CMIScore
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      id: this.id,
      status: this.status,
      score: this.score
    };
    this.jsonString = false;
    return result;
  }
};

function parseTimeAllowed(value, fieldName) {
  try {
    check12ValidFormat(fieldName, value, scorm12_regex.CMITimespan, true);
    const totalSeconds = getTimeAsSeconds(value, scorm12_regex.CMITimespan);
    return getSecondsAsHHMMSS(totalSeconds);
  } catch (e) {
  }
  try {
    check12ValidFormat(fieldName, value, scorm2004_regex.CMITimespan, true);
    const totalSeconds = getDurationAsSeconds(value, scorm2004_regex.CMITimespan);
    return getSecondsAsHHMMSS(totalSeconds);
  } catch (e) {
  }
  throw new Scorm12ValidationError(fieldName, scorm12_errors.TYPE_MISMATCH);
}
class CMIStudentData extends BaseCMI {
  __children;
  _mastery_score = "";
  _max_time_allowed = "";
  _time_limit_action = "";
  /**
   * Constructor for cmi.student_data
   * @param {string} student_data_children
   */
  constructor(student_data_children) {
    super("cmi.student_data");
    this.__children = student_data_children ? student_data_children : scorm12_constants.student_data_children;
  }
  /**
   * Called when the API has been reset
   */
  reset(clearLaunchData = false) {
    this._initialized = false;
    if (clearLaunchData) {
      this._mastery_score = "";
      this._max_time_allowed = "";
      this._time_limit_action = "";
    }
  }
  /**
   * Getter for __children
   * @return {string}
   * @private
   */
  get _children() {
    return this.__children;
  }
  /**
   * Setter for __children. Just throws an error.
   * @param {string} _children
   * @private
   */
  set _children(_children) {
    throw new Scorm12ValidationError(
      this._cmi_element + "._children",
      scorm12_errors.INVALID_SET_VALUE
    );
  }
  /**
   * Getter for _mastery_score
   * @return {string}
   */
  get mastery_score() {
    return this._mastery_score;
  }
  /**
   * Setter for _mastery_score. Can only be called before initialization.
   * @param {string} mastery_score
   */
  set mastery_score(mastery_score) {
    validationService.validateReadOnly(this._cmi_element + ".mastery_score", this.initialized);
    if (mastery_score === void 0 || mastery_score === null) {
      return;
    }
    let normalizedMasteryScore = mastery_score;
    if (typeof normalizedMasteryScore !== "string") {
      normalizedMasteryScore = String(normalizedMasteryScore);
    }
    if (normalizedMasteryScore === "") {
      this._mastery_score = mastery_score;
      return;
    }
    if (check12ValidFormat(
      this._cmi_element + ".mastery_score",
      normalizedMasteryScore,
      scorm12_regex.CMIDecimal
    ) && check12ValidRange(
      this._cmi_element + ".mastery_score",
      normalizedMasteryScore,
      scorm12_regex.score_range
    )) {
      this._mastery_score = normalizedMasteryScore;
    }
  }
  /**
   * Getter for _max_time_allowed
   * @return {string}
   */
  get max_time_allowed() {
    return this._max_time_allowed;
  }
  /**
   * Setter for _max_time_allowed. Can only be called before initialization.
   * @param {string} max_time_allowed
   */
  set max_time_allowed(max_time_allowed) {
    validationService.validateReadOnly(this._cmi_element + ".max_time_allowed", this.initialized);
    if (max_time_allowed === void 0 || max_time_allowed === null) {
      return;
    }
    const normalizedValue = typeof max_time_allowed === "string" ? max_time_allowed : String(max_time_allowed);
    if (normalizedValue === "") {
      this._max_time_allowed = "";
      return;
    }
    this._max_time_allowed = parseTimeAllowed(
      normalizedValue,
      this._cmi_element + ".max_time_allowed"
    );
  }
  /**
   * Getter for _time_limit_action
   * @return {string}
   */
  get time_limit_action() {
    return this._time_limit_action;
  }
  /**
   * Setter for _time_limit_action. Can only be called before initialization.
   * @param {string} time_limit_action
   */
  set time_limit_action(time_limit_action) {
    validationService.validateReadOnly(this._cmi_element + ".time_limit_action", this.initialized);
    if (time_limit_action === void 0 || time_limit_action === null) {
      return;
    }
    const normalizedValue = typeof time_limit_action === "string" ? time_limit_action : String(time_limit_action);
    if (check12ValidFormat(
      this._cmi_element + ".time_limit_action",
      normalizedValue,
      scorm12_regex.CMITimeLimitAction,
      true
    )) {
      this._time_limit_action = normalizedValue;
    }
  }
  /**
   * toJSON for cmi.student_data
   *
   * @return {
   *    {
   *      max_time_allowed: string,
   *      time_limit_action: string,
   *      mastery_score: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      mastery_score: this.mastery_score,
      max_time_allowed: this.max_time_allowed,
      time_limit_action: this.time_limit_action
    };
    this.jsonString = false;
    return result;
  }
}

class CMIStudentPreference extends BaseCMI {
  __children;
  /**
   * Constructor for cmi.student_preference
   * @param {string} student_preference_children
   */
  constructor(student_preference_children) {
    super("cmi.student_preference");
    this.__children = student_preference_children ? student_preference_children : scorm12_constants.student_preference_children;
  }
  _audio = "";
  _language = "";
  _speed = "";
  _text = "";
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
  }
  /**
   * Getter for __children
   * @return {string}
   * @private
   */
  get _children() {
    return this.__children;
  }
  /**
   * Setter for __children. Just throws an error.
   * @param {string} _children
   * @private
   */
  set _children(_children) {
    throw new Scorm12ValidationError(
      this._cmi_element + "._children",
      scorm12_errors.INVALID_SET_VALUE
    );
  }
  /**
   * Getter for _audio
   * @spec RTE 3.4.2.3.1 - cmi.student_preference.audio
   * @return {string}
   */
  get audio() {
    return this._audio;
  }
  /**
   * Setter for _audio
   * @spec RTE 3.4.2.3.1 - cmi.student_preference.audio
   * @param {string} audio
   */
  set audio(audio) {
    if (validationService.validateScorm12Audio(this._cmi_element + ".audio", audio)) {
      this._audio = audio;
    }
  }
  /**
   * Getter for _language
   * @spec RTE 3.4.2.3.2 - cmi.student_preference.language
   * @return {string}
   */
  get language() {
    return this._language;
  }
  /**
   * Setter for _language
   * @spec RTE 3.4.2.3.2 - cmi.student_preference.language
   * @param {string} language
   */
  set language(language) {
    if (validationService.validateScorm12Language(this._cmi_element + ".language", language)) {
      this._language = language;
    }
  }
  /**
   * Getter for _speed
   * @spec RTE 3.4.2.3.3 - cmi.student_preference.speed
   * @return {string}
   */
  get speed() {
    return this._speed;
  }
  /**
   * Setter for _speed
   * @spec RTE 3.4.2.3.3 - cmi.student_preference.speed
   * @param {string} speed
   */
  set speed(speed) {
    if (validationService.validateScorm12Speed(this._cmi_element + ".speed", speed)) {
      this._speed = speed;
    }
  }
  /**
   * Getter for _text
   * @spec RTE 3.4.2.3.4 - cmi.student_preference.text
   * @return {string}
   */
  get text() {
    return this._text;
  }
  /**
   * Setter for _text
   * @spec RTE 3.4.2.3.4 - cmi.student_preference.text
   * @param {string} text
   */
  set text(text) {
    if (validationService.validateScorm12Text(this._cmi_element + ".text", text)) {
      this._text = text;
    }
  }
  /**
   * toJSON for cmi.student_preference
   *
   * @return {
   *    {
   *      audio: string,
   *      language: string,
   *      speed: string,
   *      text: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      audio: this.audio,
      language: this.language,
      speed: this.speed,
      text: this.text
    };
    this.jsonString = false;
    return result;
  }
}

let CMIInteractions$1 = class CMIInteractions extends CMIArray {
  /**
   * Constructor for `cmi.interactions`
   */
  constructor() {
    super({
      CMIElement: "cmi.interactions",
      children: scorm12_constants.interactions_children,
      errorCode: scorm12_errors.INVALID_SET_VALUE,
      errorClass: Scorm12ValidationError
    });
  }
};
let CMIInteractionsObject$1 = class CMIInteractionsObject extends BaseCMI {
  /**
   * Constructor for cmi.interactions.n object
   */
  constructor() {
    super("cmi.interactions.n");
    this.objectives = new CMIArray({
      CMIElement: "cmi.interactions.n.objectives",
      errorCode: scorm12_errors.INVALID_SET_VALUE,
      errorClass: Scorm12ValidationError,
      children: scorm12_constants.objectives_children
    });
    this.correct_responses = new CMIArray({
      CMIElement: "cmi.interactions.correct_responses",
      errorCode: scorm12_errors.INVALID_SET_VALUE,
      errorClass: Scorm12ValidationError,
      children: scorm12_constants.correct_responses_children
    });
  }
  objectives;
  correct_responses;
  /**
   * Called when the API has been initialized after the CMI has been created
   */
  initialize() {
    super.initialize();
    this.objectives?.initialize();
    this.correct_responses?.initialize();
  }
  _id = "";
  _time = "";
  _type = "";
  _weighting = "";
  _student_response = "";
  _result = "";
  _latency = "";
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
    this._id = "";
    this._time = "";
    this._type = "";
    this._weighting = "";
    this._student_response = "";
    this._result = "";
    this._latency = "";
    this.objectives?.reset();
    this.correct_responses?.reset();
  }
  /**
   * Getter for _id. Should only be called during JSON export.
   * @return {string}
   */
  get id() {
    if (!this.jsonString) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".id",
        scorm12_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._id;
  }
  /**
   * Setter for _id
   * @param {string} id
   */
  set id(id) {
    if (check12ValidFormat(this._cmi_element + ".id", id, scorm12_regex.CMIIdentifier)) {
      this._id = id;
    }
  }
  /**
   * Getter for _time. Should only be called during JSON export.
   * @return {string}
   */
  get time() {
    if (!this.jsonString) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".time",
        scorm12_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._time;
  }
  /**
   * Setter for _time
   * @param {string} time
   */
  set time(time) {
    if (check12ValidFormat(this._cmi_element + ".time", time, scorm12_regex.CMITime)) {
      this._time = time;
    }
  }
  /**
   * Getter for _type. Should only be called during JSON export.
   * @return {string}
   */
  get type() {
    if (!this.jsonString) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".type",
        scorm12_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._type;
  }
  /**
   * Setter for _type
   * @param {string} type
   */
  set type(type) {
    if (check12ValidFormat(this._cmi_element + ".type", type, scorm12_regex.CMIType)) {
      this._type = type;
    }
  }
  /**
   * Getter for _weighting. Should only be called during JSON export.
   * @return {string}
   */
  get weighting() {
    if (!this.jsonString) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".weighting",
        scorm12_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._weighting;
  }
  /**
   * Setter for _weighting
   * @param {string} weighting
   */
  set weighting(weighting) {
    if (check12ValidFormat(
      this._cmi_element + ".weighting",
      weighting,
      scorm12_regex.CMIDecimal,
      true
    )) {
      this._weighting = weighting;
    }
  }
  /**
   * Getter for _student_response. Should only be called during JSON export.
   * @return {string}
   */
  get student_response() {
    if (!this.jsonString) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".student_response",
        scorm12_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._student_response;
  }
  /**
   * Setter for _student_response
   * @param {string} student_response
   */
  set student_response(student_response) {
    if (check12ValidFormat(
      this._cmi_element + ".student_response",
      student_response,
      scorm12_regex.CMIFeedback,
      true
    )) {
      this._student_response = student_response;
    }
  }
  /**
   * Getter for _result. Should only be called during JSON export.
   * @return {string}
   */
  get result() {
    if (!this.jsonString) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".result",
        scorm12_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._result;
  }
  /**
   * Setter for _result
   * @spec RTE 3.4.2.7.6 - cmi.interactions.n.result
   * Per SCORM 1.2 spec, valid values are "correct", "wrong", "unanticipated", "neutral", or a numeric score.
   * The spec requires "wrong" not "incorrect" for failed interactions.
   * @param {string} result
   */
  set result(result) {
    let normalizedResult = result;
    if (result === "incorrect") {
      normalizedResult = "wrong";
      console.warn(
        "SCORM 1.2: Received non-standard value 'incorrect' for cmi.interactions.n.result; normalizing to 'wrong'."
      );
    }
    if (check12ValidFormat(
      this._cmi_element + ".result",
      normalizedResult,
      scorm12_regex.CMIResult,
      // ADL's 1.2 CTS checks the numeric form with checkDecimal, which accepts blank
      true
    )) {
      this._result = normalizedResult;
    }
  }
  /**
   * Getter for _latency. Should only be called during JSON export.
   * @return {string}
   */
  get latency() {
    if (!this.jsonString) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".latency",
        scorm12_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._latency;
  }
  /**
   * Setter for _latency
   * @param {string} latency
   */
  set latency(latency) {
    if (check12ValidFormat(this._cmi_element + ".latency", latency, scorm12_regex.CMITimespan)) {
      const totalSeconds = getTimeAsSeconds(latency, scorm12_regex.CMITimespan);
      this._latency = getSecondsAsHHMMSS(totalSeconds);
    }
  }
  /**
   * toJSON for cmi.interactions.n
   *
   * @return {
   *    {
   *      id: string,
   *      time: string,
   *      type: string,
   *      weighting: string,
   *      student_response: string,
   *      result: string,
   *      latency: string,
   *      objectives: CMIArray,
   *      correct_responses: CMIArray
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      id: this.id,
      time: this.time,
      type: this.type,
      weighting: this.weighting,
      student_response: this.student_response,
      result: this.result,
      latency: this.latency,
      objectives: this.objectives,
      correct_responses: this.correct_responses
    };
    this.jsonString = false;
    return result;
  }
};
let CMIInteractionsObjectivesObject$1 = class CMIInteractionsObjectivesObject extends BaseCMI {
  /**
   * Constructor for cmi.interactions.n.objectives.n
   */
  constructor() {
    super("cmi.interactions.n.objectives.n");
  }
  _id = "";
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
    this._id = "";
  }
  /**
   * Getter for _id. Should only be called during JSON export.
   * @return {string}
   */
  get id() {
    if (!this.jsonString) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".id",
        scorm12_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._id;
  }
  /**
   * Setter for _id
   * @param {string} id
   */
  set id(id) {
    if (check12ValidFormat(this._cmi_element + ".id", id, scorm12_regex.CMIIdentifier)) {
      this._id = id;
    }
  }
  /**
   * toJSON for cmi.interactions.n.objectives.n
   * @return {
   *    {
   *      id: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      id: this.id
    };
    this.jsonString = false;
    return result;
  }
};
let CMIInteractionsCorrectResponsesObject$1 = class CMIInteractionsCorrectResponsesObject extends BaseCMI {
  /**
   * Constructor for cmi.interactions.correct_responses.n
   */
  constructor() {
    super("cmi.interactions.correct_responses.n");
  }
  _pattern = "";
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
    this._pattern = "";
  }
  /**
   * Getter for _pattern
   * @return {string}
   */
  get pattern() {
    if (!this.jsonString) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".pattern",
        scorm12_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._pattern;
  }
  /**
   * Setter for _pattern
   * @param {string} pattern
   */
  set pattern(pattern) {
    if (check12ValidFormat(this._cmi_element + ".pattern", pattern, scorm12_regex.CMIFeedback, true)) {
      this._pattern = pattern;
    }
  }
  /**
   * toJSON for cmi.interactions.correct_responses.n
   * @return {
   *    {
   *      pattern: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      pattern: this._pattern
    };
    this.jsonString = false;
    return result;
  }
};

let CMI$1 = class CMI extends BaseRootCMI {
  __children = "";
  __version = "3.4";
  _launch_data = "";
  _comments = "";
  _comments_from_lms = "";
  /**
   * Constructor for the SCORM 1.2 cmi object
   * @param {string} cmi_children
   * @param {(CMIStudentData)} student_data
   * @param {boolean} initialized
   */
  constructor(cmi_children, student_data, initialized) {
    super("cmi");
    if (initialized) this.initialize();
    this.__children = cmi_children ? cmi_children : scorm12_constants.cmi_children;
    this.core = new CMICore();
    this.objectives = new CMIObjectives$1();
    this.student_data = student_data ? student_data : new CMIStudentData();
    this.student_preference = new CMIStudentPreference();
    this.interactions = new CMIInteractions$1();
  }
  core;
  objectives;
  student_data;
  student_preference;
  interactions;
  /**
   * Called when the API has been reset
   *
   * CMI-03: Uses consistent ?.reset() pattern for all child objects.
   * Objectives and interactions use reset(true) to clear arrays completely.
   */
  reset() {
    this._initialized = false;
    this._start_time = void 0;
    this._launch_data = "";
    this._comments = "";
    this.core?.reset();
    this.objectives?.reset(true);
    this.interactions?.reset(true);
    this.student_data?.reset();
    this.student_preference?.reset();
  }
  /**
   * Called when the API has been initialized after the CMI has been created
   */
  initialize() {
    super.initialize();
    this.core?.initialize();
    this.objectives?.initialize();
    this.student_data?.initialize();
    this.student_preference?.initialize();
    this.interactions?.initialize();
  }
  /**
   * toJSON for cmi
   *
   * @return {
   *    {
   *      suspend_data: string,
   *      launch_data: string,
   *      comments: string,
   *      comments_from_lms: string,
   *      core: CMICore,
   *      objectives: CMIObjectives,
   *      student_data: CMIStudentData,
   *      student_preference: CMIStudentPreference,
   *      interactions: CMIInteractions
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      suspend_data: this.suspend_data,
      launch_data: this.launch_data,
      comments: this.comments,
      comments_from_lms: this.comments_from_lms,
      core: this.core,
      objectives: this.objectives,
      student_data: this.student_data,
      student_preference: this.student_preference,
      interactions: this.interactions
    };
    this.jsonString = false;
    return result;
  }
  /**
   * Getter for __version
   * @return {string}
   */
  get _version() {
    return this.__version;
  }
  /**
   * Setter for __version. Just throws an error.
   * @param {string} _version
   */
  set _version(_version) {
    throw new Scorm12ValidationError(
      this._cmi_element + "._version",
      scorm12_errors.INVALID_SET_VALUE
    );
  }
  /**
   * Getter for __children
   * @return {string}
   */
  get _children() {
    return this.__children;
  }
  /**
   * Setter for __version. Just throws an error.
   * @param {string} _children
   */
  set _children(_children) {
    throw new Scorm12ValidationError(
      this._cmi_element + "._children",
      scorm12_errors.INVALID_SET_VALUE
    );
  }
  /**
   * Getter for _suspend_data
   * @return {string}
   */
  get suspend_data() {
    return this.core?.suspend_data;
  }
  /**
   * Setter for _suspend_data
   * @param {string} suspend_data
   */
  set suspend_data(suspend_data) {
    if (this.core) {
      this.core.suspend_data = suspend_data;
    }
  }
  /**
   * Getter for _launch_data
   * @return {string}
   */
  get launch_data() {
    return this._launch_data;
  }
  /**
   * Setter for _launch_data. Can only be called before initialization.
   *
   * SPEC COMPLIANCE NOTE:
   * The SCORM 1.2 specification defines launch_data as CMIString4096 (max 4096 chars).
   * This implementation intentionally omits length validation because:
   *
   * 1. launch_data is LMS-provided data, not SCO-provided - the LMS is responsible
   *    for ensuring valid data is provided to content
   * 2. This setter is only callable before API initialization (read-only to SCO)
   * 3. Real-world LMS systems may provide launch_data exceeding 4096 chars
   * 4. Rejecting oversized LMS data would break content with no recovery path
   *
   * Unlike cmi.suspend_data and cmi.comments (which SCOs write), launch_data
   * comes from the LMS manifest/configuration, so strict validation here would
   * penalize content for LMS decisions outside SCO control.
   *
   * @param {string} launch_data
   */
  set launch_data(launch_data) {
    if (this.initialized) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".launch_data",
        scorm12_errors.READ_ONLY_ELEMENT
      );
    } else {
      this._launch_data = launch_data;
    }
  }
  /**
   * Getter for _comments
   * @return {string}
   */
  get comments() {
    return this._comments;
  }
  /**
   * Setter for _comments
   * @param {string} comments
   */
  set comments(comments) {
    if (check12ValidFormat(
      this._cmi_element + ".comments",
      comments,
      scorm12_regex.CMIString4096,
      true
    )) {
      this._comments = comments;
    }
  }
  /**
   * Getter for _comments_from_lms
   * @return {string}
   */
  get comments_from_lms() {
    return this._comments_from_lms;
  }
  /**
   * Setter for _comments_from_lms. Can only be called before  initialization.
   * @param {string} comments_from_lms
   */
  set comments_from_lms(comments_from_lms) {
    if (this.initialized) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".comments_from_lms",
        scorm12_errors.READ_ONLY_ELEMENT
      );
    } else {
      this._comments_from_lms = comments_from_lms;
    }
  }
  /**
   * Adds the current session time to the existing total time.
   *
   * @return {string}
   */
  getCurrentTotalTime() {
    return this.core.getCurrentTotalTime(this.start_time);
  }
};

class NAV extends BaseCMI {
  /**
   * Constructor for NAV object
   */
  constructor() {
    super("cmi.nav");
  }
  /**
   * Called when the API has been reset
   *
   * This method is invoked during the following session lifecycle events:
   * - When the API is reset via LMSFinish() followed by a new LMSInitialize()
   * - Between SCO transitions in multi-SCO courses (when one SCO ends and another begins)
   * - When the LMS explicitly resets the API instance
   * - During API cleanup and reinitialization cycles
   *
   * Resets all navigation state to prepare for a new session.
   */
  reset() {
    this._event = "";
    this._initialized = false;
  }
  _event = "";
  /**
   * Getter for _event
   * @return {string}
   */
  get event() {
    return this._event;
  }
  /**
   * Setter for _event
   * @param {string} event
   */
  set event(event) {
    if (event === "" || check12ValidFormat(this._cmi_element + ".event", event, scorm12_regex.NAVEvent)) {
      this._event = event;
    }
  }
  /**
   * toJSON for nav object
   * @return {
   *    {
   *      event: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      event: this.event
    };
    this.jsonString = false;
    return result;
  }
}

class Scorm12API extends BaseAPI {
  /**
   * Static global storage for learner preferences
   * When globalStudentPreferences is enabled, preferences persist across SCO instances
   * @private
   */
  static _globalLearnerPrefs = null;
  /**
   * Clear the global learner preferences storage
   * @public
   */
  static clearGlobalPreferences() {
    Scorm12API._globalLearnerPrefs = null;
  }
  /**
   * Constructor for SCORM 1.2 API
   * @param {object} settings
   * @param {IHttpService} httpService - Optional HTTP service instance
   */
  constructor(settings, httpService) {
    const settingsCopy = settings ? { ...settings } : void 0;
    if (settingsCopy) {
      if (settingsCopy.mastery_override === void 0) {
        settingsCopy.mastery_override = true;
      }
    }
    super(scorm12_errors, settingsCopy, httpService);
    this.cmi = new CMI$1();
    this.nav = new NAV();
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
    this.LMSInitialize = this.lmsInitialize;
    this.LMSFinish = this.lmsFinish;
    this.LMSGetValue = this.lmsGetValue;
    this.LMSSetValue = this.lmsSetValue;
    this.LMSCommit = this.lmsCommit;
    this.LMSGetLastError = this.lmsGetLastError;
    this.LMSGetErrorString = this.lmsGetErrorString;
    this.LMSGetDiagnostic = this.lmsGetDiagnostic;
  }
  statusSetByModule = false;
  cmi;
  nav;
  LMSInitialize;
  LMSFinish;
  LMSGetValue;
  LMSSetValue;
  LMSCommit;
  LMSGetLastError;
  LMSGetErrorString;
  LMSGetDiagnostic;
  /**
   * Called when the API needs to be reset
   * @param {Settings} settings - Optional new settings to merge with existing settings
   * @param {ResetOptions} options - Behavior for this reset only
   */
  reset(settings, options) {
    this.commonReset(settings, options);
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
   * - Initializes cmi.core.lesson_status to "not attempted" if not already set
   *
   * @param {string} parameter - Must be an empty string per SCORM 1.2 specification
   * @return {string} "true" or "false"
   */
  lmsInitialize(parameter = "") {
    if (parameter !== "") {
      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
      return global_constants.SCORM_FALSE;
    }
    this.restoreOfflineData();
    this.cmi.initialize();
    if (this.cmi.core.lesson_status) {
      this.statusSetByModule = true;
    } else {
      this.cmi.core.lesson_status = "not attempted";
    }
    return this.initialize(
      "LMSInitialize",
      "LMS was already initialized!",
      "LMS is already finished!"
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
  lmsFinish(parameter = "") {
    if (parameter !== "") {
      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
      return global_constants.SCORM_FALSE;
    }
    const result = this.terminate("LMSFinish", true);
    if (result === global_constants.SCORM_TRUE) {
      if (this.nav.event !== "") {
        if (this.nav.event === "continue") {
          this.processListeners("SequenceNext");
        } else {
          this.processListeners("SequencePrevious");
        }
      } else if (this.settings.autoProgress) {
        this.processListeners("SequenceNext");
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
  lmsGetValue(CMIElement) {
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
  lmsSetValue(CMIElement, value) {
    if (CMIElement === "cmi.core.lesson_status") {
      this.statusSetByModule = true;
    }
    return this.setValue("LMSSetValue", "LMSCommit", false, CMIElement, value);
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
  lmsCommit(parameter = "") {
    if (parameter !== "") {
      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
      return global_constants.SCORM_FALSE;
    }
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
  lmsGetLastError() {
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
  lmsGetErrorString(CMIErrorCode) {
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
  lmsGetDiagnostic(CMIErrorCode) {
    return this.getDiagnostic("LMSGetDiagnostic", CMIErrorCode);
  }
  /**
   * Sets a value on the CMI Object
   *
   * @param {string} CMIElement
   * @param {*} value
   * @return {string}
   */
  setCMIValue(CMIElement, value) {
    const result = this._commonSetCMIValue("LMSSetValue", false, CMIElement, value);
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
  _updateGlobalPreference(field, value) {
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
  getCMIValue(CMIElement) {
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
  getChildElement(CMIElement, _value, foundFirstIndex) {
    if (stringMatches(CMIElement, "cmi\\.objectives\\.\\d+")) {
      return new CMIObjectivesObject$1();
    } else if (foundFirstIndex && stringMatches(CMIElement, "cmi\\.interactions\\.\\d+\\.correct_responses\\.\\d+")) {
      return new CMIInteractionsCorrectResponsesObject$1();
    } else if (foundFirstIndex && stringMatches(CMIElement, "cmi\\.interactions\\.\\d+\\.objectives\\.\\d+")) {
      return new CMIInteractionsObjectivesObject$1();
    } else if (!foundFirstIndex && stringMatches(CMIElement, "cmi\\.interactions\\.\\d+")) {
      return new CMIInteractionsObject$1();
    }
    return null;
  }
  /**
   * Validates Correct Response values
   *
   * @param {string} _CMIElement
   * @param {*} _value
   */
  validateCorrectResponse(_CMIElement, _value) {
  }
  /**
   * Returns the message that corresponds to errorNumber.
   *
   * @param {number|string} errorNumber
   * @param {boolean} detail
   * @return {string}
   */
  getLmsErrorMessageDetails(errorNumber, detail) {
    let basicMessage = "No Error";
    let detailMessage = "No Error";
    errorNumber = String(errorNumber);
    if (scorm12_constants.error_descriptions[errorNumber]) {
      basicMessage = scorm12_constants.error_descriptions[errorNumber]?.basicMessage || basicMessage;
      detailMessage = scorm12_constants.error_descriptions[errorNumber]?.detailMessage || detailMessage;
    }
    return detail ? detailMessage : basicMessage;
  }
  /**
   * Replace the whole API with another
   *
   * @param {Scorm12API} newAPI
   */
  replaceWithAnotherScormAPI(newAPI) {
    this.cmi = newAPI.cmi;
  }
  /**
   * Render the cmi object to the proper format for LMS commit
   *
   * @param {boolean} terminateCommit - Whether this is a termination commit
   * @param {boolean} includeTotalTime - Whether to include total time in the commit data
   * @return {object|Array}
   */
  renderCommitCMI(terminateCommit, includeTotalTime = false) {
    const cmiExport = this.renderCMIToJSONObject();
    if (terminateCommit || includeTotalTime) {
      cmiExport.cmi.core.total_time = this.cmi.getCurrentTotalTime();
    }
    const flattened = flatten(cmiExport);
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
  renderCommitObject(terminateCommit, includeTotalTime = false) {
    const cmiExport = this.renderCommitCMI(terminateCommit, includeTotalTime);
    const calculateTotalTime = terminateCommit || includeTotalTime;
    const totalTimeHHMMSS = calculateTotalTime ? this.cmi.getCurrentTotalTime() : "";
    const totalTimeSeconds = getTimeAsSeconds(totalTimeHHMMSS, scorm12_regex.CMITimespan);
    const lessonStatus = this.cmi.core.lesson_status;
    let completionStatus = CompletionStatus.UNKNOWN;
    let successStatus = SuccessStatus.UNKNOWN;
    if (lessonStatus) {
      completionStatus = lessonStatus === "completed" || lessonStatus === "passed" ? CompletionStatus.COMPLETED : CompletionStatus.INCOMPLETE;
      if (lessonStatus === "passed") {
        successStatus = SuccessStatus.PASSED;
      } else if (lessonStatus === "failed") {
        successStatus = SuccessStatus.FAILED;
      }
    }
    const scoreObject = this.cmi?.core?.score?.getScoreObject() || {};
    const commitObject = {
      successStatus,
      completionStatus,
      runtimeData: cmiExport,
      totalTimeSeconds
    };
    if (scoreObject) {
      commitObject.score = scoreObject;
    }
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
  storeData(terminateCommit, trigger) {
    if (terminateCommit) {
      const originalStatus = this.cmi.core.lesson_status;
      if (this.cmi.core.lesson_mode === "browse") {
        const startingStatus = this.startingData?.cmi?.core?.lesson_status || "";
        if (startingStatus === "" && originalStatus === "not attempted") {
          this.cmi.core.lesson_status = "browsed";
          return this.processCommitData(terminateCommit, trigger);
        }
      }
      if (!this.cmi.core.lesson_status || !this.statusSetByModule && this.cmi.core.lesson_status === "not attempted") {
        this.cmi.core.lesson_status = this.settings.autoCompleteLessonStatus ? "completed" : "incomplete";
      }
      if (this.cmi.core.lesson_mode === "normal") {
        if (this.cmi.core.credit === "credit") {
          if (this.settings.mastery_override && this.cmi.student_data.mastery_score !== "" && this.cmi.core.score.raw !== "") {
            const rawScore = parseFloat(this.cmi.core.score.raw);
            const masteryScore = parseFloat(this.cmi.student_data.mastery_score);
            if (!isNaN(rawScore) && !isNaN(masteryScore)) {
              this.cmi.core.lesson_status = rawScore >= masteryScore ? "passed" : "failed";
            }
          }
        }
      }
      if (this.settings.score_overrides_status && this.statusSetByModule && this.cmi.core.lesson_mode === "normal" && this.cmi.core.credit === "credit" && this.cmi.student_data.mastery_score !== "" && this.cmi.core.score.raw !== "") {
        const rawScore = parseFloat(this.cmi.core.score.raw);
        const masteryScore = parseFloat(this.cmi.student_data.mastery_score);
        if (!isNaN(rawScore) && !isNaN(masteryScore)) {
          if (rawScore >= masteryScore) {
            this.cmi.core.lesson_status = "passed";
          } else {
            this.cmi.core.lesson_status = "failed";
          }
        }
      }
    }
    return this.processCommitData(terminateCommit, trigger);
  }
  processCommitData(terminateCommit, trigger) {
    const commitObject = this.getCommitObject(terminateCommit);
    if (typeof this.settings.lmsCommitUrl === "string") {
      return this.processHttpRequest(
        this.settings.lmsCommitUrl,
        commitObject,
        terminateCommit,
        trigger
      );
    } else {
      return {
        result: global_constants.SCORM_TRUE,
        errorCode: 0
      };
    }
  }
}

class CMILearnerPreference extends BaseCMI {
  __children = scorm2004_constants.student_preference_children;
  _audio_level = "1";
  _language = "";
  _delivery_speed = "1";
  _audio_captioning = "0";
  /**
   * Constructor for cmi.learner_preference
   */
  constructor() {
    super("cmi.learner_preference");
  }
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
  }
  /**
   * Getter for __children
   * @return {string}
   * @private
   */
  get _children() {
    return this.__children;
  }
  /**
   * Setter for __children. Just throws an error.
   * @param {string} _children
   * @private
   */
  set _children(_children) {
    throw new Scorm2004ValidationError(
      this._cmi_element + "._children",
      scorm2004_errors.READ_ONLY_ELEMENT
    );
  }
  /**
   * Getter for _audio_level
   * @return {string}
   */
  get audio_level() {
    return this._audio_level;
  }
  /**
   * Setter for _audio_level
   * @param {string} audio_level
   */
  set audio_level(audio_level) {
    if (check2004ValidFormat(
      this._cmi_element + ".audio_level",
      audio_level,
      scorm2004_regex.CMIDecimal
    ) && check2004ValidRange(
      this._cmi_element + ".audio_level",
      audio_level,
      scorm2004_regex.audio_range
    )) {
      this._audio_level = audio_level;
    }
  }
  /**
   * Getter for _language
   * @return {string}
   */
  get language() {
    return this._language;
  }
  /**
   * Setter for _language
   * @param {string} language
   */
  set language(language) {
    if (check2004ValidFormat(this._cmi_element + ".language", language, scorm2004_regex.CMILang, true)) {
      this._language = language;
    }
  }
  /**
   * Getter for _delivery_speed
   * @return {string}
   */
  get delivery_speed() {
    return this._delivery_speed;
  }
  /**
   * Setter for _delivery_speed
   * @param {string} delivery_speed
   */
  set delivery_speed(delivery_speed) {
    if (check2004ValidFormat(
      this._cmi_element + ".delivery_speed",
      delivery_speed,
      scorm2004_regex.CMIDecimal
    ) && check2004ValidRange(
      this._cmi_element + ".delivery_speed",
      delivery_speed,
      scorm2004_regex.speed_range
    )) {
      this._delivery_speed = delivery_speed;
    }
  }
  /**
   * Getter for _audio_captioning
   * @return {string}
   */
  get audio_captioning() {
    return this._audio_captioning;
  }
  /**
   * Setter for _audio_captioning
   * @param {string} audio_captioning
   */
  set audio_captioning(audio_captioning) {
    if (check2004ValidFormat(
      this._cmi_element + ".audio_captioning",
      audio_captioning,
      scorm2004_regex.CMISInteger
    ) && check2004ValidRange(
      this._cmi_element + ".audio_captioning",
      audio_captioning,
      scorm2004_regex.text_range
    )) {
      this._audio_captioning = audio_captioning;
    }
  }
  /**
   * toJSON for cmi.learner_preference
   *
   * @return {
   *    {
   *      audio_level: string,
   *      language: string,
   *      delivery_speed: string,
   *      audio_captioning: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      audio_level: this.audio_level,
      language: this.language,
      delivery_speed: this.delivery_speed,
      audio_captioning: this.audio_captioning
    };
    this.jsonString = false;
    return result;
  }
}

function isSpecForm(value) {
  return /\[[,.:]\]/.test(value);
}
function stripBrackets(delim) {
  return delim.replace(/[[\]]/g, "");
}
function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function splitDelimited(value, bracketed, allowBare = true) {
  if (!bracketed) {
    return [value];
  }
  if (value.includes(bracketed)) {
    return value.split(bracketed);
  }
  if (!allowBare) {
    return [value];
  }
  const bare = stripBrackets(bracketed);
  if (!bare) {
    return [value];
  }
  const splitRe = new RegExp(`(?<!\\\\)${escapeRegex(bare)}`, "g");
  const unescapeRe = new RegExp(`\\\\${escapeRegex(bare)}`, "g");
  return value.split(splitRe).map((part) => part.replace(unescapeRe, bare));
}
function splitFirstDelimited(value, bracketed, allowBare = true) {
  if (!bracketed) {
    return [value];
  }
  if (value.includes(bracketed)) {
    const idx = value.indexOf(bracketed);
    return [value.slice(0, idx), value.slice(idx + bracketed.length)];
  }
  if (!allowBare) {
    return [value];
  }
  const bare = stripBrackets(bracketed);
  if (!bare) {
    return [value];
  }
  const splitRe = new RegExp(`(?<!\\\\)${escapeRegex(bare)}`);
  const unescapeRe = new RegExp(`\\\\${escapeRegex(bare)}`, "g");
  const parts = value.split(splitRe);
  const first = (parts[0] ?? "").replace(unescapeRe, bare);
  if (parts.length === 1) {
    return [first];
  }
  return [first, parts.slice(1).join(bare).replace(unescapeRe, bare)];
}
function allowsBareDelimiters(value, type) {
  return !isSpecForm(value) && type !== "fill-in";
}

const EMPTY_CORRECT_PATTERN_TYPES = /* @__PURE__ */ new Set([
  "choice",
  "fill-in",
  "long-fill-in",
  "other",
  "sequencing"
]);
const EMPTY_LEARNER_RESPONSE_TYPES = /* @__PURE__ */ new Set([...EMPTY_CORRECT_PATTERN_TYPES, "matching"]);
class CMIInteractions extends CMIArray {
  /**
   * Constructor for `cmi.interactions` Array
   *
   * Per SCORM 2004 RTE Section 4.1.6:
   * - Read-only array structure (add via index access)
   * - Each interaction has enhanced metadata and validation
   */
  constructor() {
    super({
      CMIElement: "cmi.interactions",
      children: scorm2004_constants.interactions_children,
      errorCode: scorm2004_errors.READ_ONLY_ELEMENT,
      errorClass: Scorm2004ValidationError
    });
  }
}
class CMIInteractionsObject extends BaseCMI {
  _id = "";
  _idIsSet = false;
  _type = "";
  _timestamp = "";
  _weighting = "";
  _learner_response = "";
  _result = "";
  _latency = "";
  _description = "";
  /**
   * Constructor for cmi.interaction.n
   */
  constructor() {
    super("cmi.interactions.n");
    this.objectives = new CMIArray({
      CMIElement: "cmi.interactions.n.objectives",
      errorCode: scorm2004_errors.READ_ONLY_ELEMENT,
      errorClass: Scorm2004ValidationError,
      children: scorm2004_constants.objectives_children
    });
    this.correct_responses = new CMIArray({
      CMIElement: "cmi.interactions.n.correct_responses",
      errorCode: scorm2004_errors.READ_ONLY_ELEMENT,
      errorClass: Scorm2004ValidationError,
      children: scorm2004_constants.correct_responses_children
    });
  }
  objectives;
  correct_responses;
  /**
   * Called when the API has been initialized after the CMI has been created
   */
  initialize() {
    super.initialize();
    this.objectives?.initialize();
    this.correct_responses?.initialize();
  }
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
    this._id = "";
    this._idIsSet = false;
    this._type = "";
    this._timestamp = "";
    this._weighting = "";
    this._learner_response = "";
    this._result = "";
    this._latency = "";
    this._description = "";
    this.objectives = new CMIArray({
      CMIElement: "cmi.interactions.n.objectives",
      errorCode: scorm2004_errors.READ_ONLY_ELEMENT,
      errorClass: Scorm2004ValidationError,
      children: scorm2004_constants.objectives_children
    });
    this.correct_responses = new CMIArray({
      CMIElement: "cmi.interactions.n.correct_responses",
      errorCode: scorm2004_errors.READ_ONLY_ELEMENT,
      errorClass: Scorm2004ValidationError,
      children: scorm2004_constants.correct_responses_children
    });
  }
  /**
   * Getter for _id
   * @return {string}
   */
  get id() {
    return this._id;
  }
  /**
   * Setter for _id
   * Per SCORM 2004 RTE: identifier SHALL NOT be empty or contain only whitespace
   * @param {string} id
   */
  set id(id) {
    if (id === "" || id.trim() === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".id",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    if (check2004ValidFormat(this._cmi_element + ".id", id, scorm2004_regex.CMILongIdentifier)) {
      this._id = id;
      this._idIsSet = true;
    }
  }
  /**
   * Getter for _type
   * @return {string}
   */
  get type() {
    return this._type;
  }
  /**
   * Setter for _type
   * @param {string} type
   */
  set type(type) {
    if (this.initialized && this._id === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".type",
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED
      );
    } else {
      if (check2004ValidFormat(this._cmi_element + ".type", type, scorm2004_regex.CMIType)) {
        this._type = type;
      }
    }
  }
  /**
   * Getter for _timestamp
   * @return {string}
   */
  get timestamp() {
    return this._timestamp;
  }
  /**
   * Setter for _timestamp
   * @param {string} timestamp
   */
  set timestamp(timestamp) {
    if (this.initialized && this._id === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".timestamp",
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED
      );
    } else {
      if (check2004ValidFormat(this._cmi_element + ".timestamp", timestamp, scorm2004_regex.CMITime)) {
        this._timestamp = timestamp;
      }
    }
  }
  /**
   * Getter for _weighting
   * @return {string}
   */
  get weighting() {
    return this._weighting;
  }
  /**
   * Setter for _weighting
   * @param {string} weighting
   */
  set weighting(weighting) {
    if (this.initialized && this._id === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".weighting",
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED
      );
    } else {
      if (check2004ValidFormat(
        this._cmi_element + ".weighting",
        weighting,
        scorm2004_regex.CMIDecimal
      )) {
        this._weighting = weighting;
      }
    }
  }
  /**
   * Getter for _learner_response
   * @return {string}
   */
  get learner_response() {
    return this._learner_response;
  }
  /**
   * Setter for _learner_response. Does type validation to make sure response
   * matches SCORM 2004's spec
   * @param {string} learner_response
   */
  set learner_response(learner_response) {
    if (this.initialized && (this._type === "" || this._id === "")) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".learner_response",
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED
      );
    } else {
      if (learner_response === "" && EMPTY_LEARNER_RESPONSE_TYPES.has(this.type)) {
        this._learner_response = "";
        return;
      }
      const allowBare = allowsBareDelimiters(learner_response, this.type);
      let nodes = [];
      const response_type = LearnerResponses[this.type];
      if (response_type) {
        if (response_type?.delimiter) {
          nodes = splitDelimited(learner_response, response_type.delimiter, allowBare);
        } else {
          nodes[0] = learner_response;
        }
        if (nodes.length > 0 && nodes.length <= response_type.max) {
          const formatRegex = new RegExp(response_type.format);
          for (let i = 0; i < nodes.length; i++) {
            if (response_type?.delimiter2) {
              const node = nodes[i] ?? "";
              const values = this.type === "performance" ? splitFirstDelimited(node, response_type.delimiter2, allowBare) : splitDelimited(node, response_type.delimiter2, allowBare);
              if (values?.length === 2) {
                if (this.type === "performance" && values[0] === "" && values[1] === "") {
                  throw new Scorm2004ValidationError(
                    this._cmi_element + ".learner_response",
                    scorm2004_errors.TYPE_MISMATCH
                  );
                }
                if (!values[0]?.match(formatRegex)) {
                  throw new Scorm2004ValidationError(
                    this._cmi_element + ".learner_response",
                    scorm2004_errors.TYPE_MISMATCH
                  );
                } else {
                  if (!response_type.format2 || !values[1]?.match(new RegExp(response_type.format2))) {
                    throw new Scorm2004ValidationError(
                      this._cmi_element + ".learner_response",
                      scorm2004_errors.TYPE_MISMATCH
                    );
                  }
                }
              } else {
                throw new Scorm2004ValidationError(
                  this._cmi_element + ".learner_response",
                  scorm2004_errors.TYPE_MISMATCH
                );
              }
            } else {
              if (!nodes[i]?.match(formatRegex)) {
                throw new Scorm2004ValidationError(
                  this._cmi_element + ".learner_response",
                  scorm2004_errors.TYPE_MISMATCH
                );
              } else {
                if (nodes[i] !== "" && response_type.unique) {
                  for (let j = 0; j < i; j++) {
                    if (nodes[i] === nodes[j]) {
                      throw new Scorm2004ValidationError(
                        this._cmi_element + ".learner_response",
                        scorm2004_errors.TYPE_MISMATCH
                      );
                    }
                  }
                }
              }
            }
          }
        } else {
          throw new Scorm2004ValidationError(
            this._cmi_element + ".learner_response",
            scorm2004_errors.GENERAL_SET_FAILURE
          );
        }
        this._learner_response = learner_response;
      } else {
        throw new Scorm2004ValidationError(
          this._cmi_element + ".learner_response",
          scorm2004_errors.TYPE_MISMATCH
        );
      }
    }
  }
  /**
   * Getter for _result
   * @return {string}
   */
  get result() {
    return this._result;
  }
  /**
   * Setter for _result
   * @param {string} result
   */
  set result(result) {
    if (check2004ValidFormat(this._cmi_element + ".result", result, scorm2004_regex.CMIResult)) {
      this._result = result;
    }
  }
  /**
   * Getter for _latency
   * @return {string}
   */
  get latency() {
    return this._latency;
  }
  /**
   * Setter for _latency
   * @param {string} latency
   */
  set latency(latency) {
    if (this.initialized && this._id === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".latency",
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED
      );
    } else {
      if (check2004ValidFormat(this._cmi_element + ".latency", latency, scorm2004_regex.CMITimespan)) {
        this._latency = latency;
      }
    }
  }
  /**
   * Getter for _description
   * @return {string}
   */
  get description() {
    return this._description;
  }
  /**
   * Setter for _description
   * @param {string} description
   */
  set description(description) {
    if (this.initialized && this._id === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".description",
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED
      );
    } else {
      if (check2004ValidFormat(
        this._cmi_element + ".description",
        description,
        scorm2004_regex.CMILangString,
        true
      )) {
        this._description = description;
      }
    }
  }
  // noinspection JSUnusedGlobalSymbols
  /**
   * toJSON for cmi.interactions.n
   *
   * @return {
   *    {
   *      id: string,
   *      type: string,
   *      objectives: CMIArray,
   *      timestamp: string,
   *      correct_responses: CMIArray,
   *      weighting: string,
   *      learner_response: string,
   *      result: string,
   *      latency: string,
   *      description: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      id: this.id,
      type: this.type,
      objectives: this.objectives,
      timestamp: this.timestamp,
      weighting: this.weighting,
      learner_response: this.learner_response,
      result: this.result,
      latency: this.latency,
      description: this.description,
      correct_responses: this.correct_responses
    };
    this.jsonString = false;
    return result;
  }
}
class CMIInteractionsObjectivesObject extends BaseCMI {
  _id = "";
  /**
   * Constructor for cmi.interactions.n.objectives.n
   */
  constructor() {
    super("cmi.interactions.n.objectives.n");
  }
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
    this._id = "";
  }
  /**
   * Getter for _id
   * @return {string}
   */
  get id() {
    return this._id;
  }
  /**
   * Setter for _id
   * Per SCORM 2004 RTE: identifier SHALL NOT be empty or contain only whitespace
   * @param {string} id
   */
  set id(id) {
    if (id === "" || id.trim() === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".id",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    if (check2004ValidFormat(this._cmi_element + ".id", id, scorm2004_regex.CMILongIdentifier)) {
      this._id = id;
    }
  }
  /**
   * toJSON for cmi.interactions.n.objectives.n
   * @return {
   *    {
   *      id: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      id: this.id
    };
    this.jsonString = false;
    return result;
  }
}
function stripCorrectResponsePrefixes(node, type, firstItem = true) {
  let text = node;
  const seen = /* @__PURE__ */ new Set();
  let prefix;
  while (prefix = text.match(/^\{(lang|case_matters|order_matters)=([^}]*)\}/)) {
    const property = prefix[1];
    const value = prefix[2];
    if (!firstItem && property !== "lang") break;
    const invalidValue = property === "lang" ? !new RegExp(scorm2004_regex.CMILang).test(value) : value !== "true" && value !== "false";
    const invalidPosition = type !== void 0 && (seen.has(property) || property !== "lang" && (!firstItem || seen.has("lang")) || type === "long-fill-in" && property === "order_matters" || type === "performance" && property !== "order_matters");
    if (invalidValue || invalidPosition) {
      throw new Scorm2004ValidationError(
        "cmi.interactions.n.correct_responses.n.pattern",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    seen.add(property);
    text = text.slice(prefix[0].length);
    if (property === "lang" && !text.startsWith("{lang=")) break;
  }
  return text;
}
function validatePattern(type, pattern, responseDef) {
  const allowBare = allowsBareDelimiters(pattern, type);
  const freeText = ["fill-in", "long-fill-in", "other"].includes(type);
  if (!freeText && pattern.trim() !== pattern) {
    throw new Scorm2004ValidationError(
      "cmi.interactions.n.correct_responses.n.pattern",
      scorm2004_errors.TYPE_MISMATCH
    );
  }
  const rawNodes = responseDef.delimiter ? splitDelimited(pattern, responseDef.delimiter, allowBare) : [pattern];
  for (const raw of rawNodes) {
    if (!freeText && raw.trim() !== raw) {
      throw new Scorm2004ValidationError(
        "cmi.interactions.n.correct_responses.n.pattern",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
  }
  if (EMPTY_CORRECT_PATTERN_TYPES.has(type) && pattern === "") {
    return;
  }
  const nodes = responseDef.delimiter ? splitDelimited(pattern, responseDef.delimiter, allowBare) : [pattern];
  if (type !== "numeric" && responseDef.unique) {
    const seen = new Set(nodes);
    if (seen.size !== nodes.length) {
      throw new Scorm2004ValidationError(
        "cmi.interactions.n.correct_responses.n.pattern",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
  }
  if (nodes.length === 0 || nodes.length > responseDef.max) {
    throw new Scorm2004ValidationError(
      "cmi.interactions.n.correct_responses.n.pattern",
      scorm2004_errors.GENERAL_SET_FAILURE
    );
  }
  const fmt1 = new RegExp(responseDef.format);
  const fmt2 = responseDef.format2 ? new RegExp(responseDef.format2) : null;
  const checkSingle = (value) => {
    if (!fmt1.test(value)) {
      throw new Scorm2004ValidationError(
        "cmi.interactions.n.correct_responses.n.pattern",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
  };
  const checkPair = (value, delimBracketed) => {
    if (!delimBracketed) {
      throw new Scorm2004ValidationError(
        "cmi.interactions.n.correct_responses.n.pattern",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    const parts = splitDelimited(value, delimBracketed, allowBare);
    if (parts.length !== 2 || parts[0] === "" || parts[1] === "") {
      throw new Scorm2004ValidationError(
        "cmi.interactions.n.correct_responses.n.pattern",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    if (parts[0] !== void 0 && !fmt1.test(parts[0]) || fmt2 && parts[1] !== void 0 && !fmt2.test(parts[1])) {
      throw new Scorm2004ValidationError(
        "cmi.interactions.n.correct_responses.n.pattern",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
  };
  for (const [nodeIndex, node] of nodes.entries()) {
    switch (type) {
      case "numeric": {
        if (node === "") {
          const bracketedRange = nodes.length >= 2 && !!responseDef.delimiter && pattern.includes(responseDef.delimiter);
          if (!bracketedRange) {
            throw new Scorm2004ValidationError(
              "cmi.interactions.n.correct_responses.n.pattern",
              scorm2004_errors.TYPE_MISMATCH
            );
          }
          break;
        }
        checkSingle(node);
        break;
      }
      case "fill-in":
      case "long-fill-in": {
        checkSingle(stripCorrectResponsePrefixes(node, type, nodeIndex === 0));
        break;
      }
      case "performance": {
        const delimBracketed = responseDef.delimiter2;
        if (!delimBracketed) {
          throw new Scorm2004ValidationError(
            "cmi.interactions.n.correct_responses.n.pattern",
            scorm2004_errors.TYPE_MISMATCH
          );
        }
        const record = stripCorrectResponsePrefixes(node, type, nodeIndex === 0);
        const parts = splitFirstDelimited(record, delimBracketed, allowBare);
        if (parts.length !== 2) {
          throw new Scorm2004ValidationError(
            "cmi.interactions.n.correct_responses.n.pattern",
            scorm2004_errors.TYPE_MISMATCH
          );
        }
        const [part1, part2] = parts;
        if (part1 === "" && part2 === "") {
          throw new Scorm2004ValidationError(
            "cmi.interactions.n.correct_responses.n.pattern",
            scorm2004_errors.TYPE_MISMATCH
          );
        }
        if (part1 === void 0 || !fmt1.test(part1)) {
          throw new Scorm2004ValidationError(
            "cmi.interactions.n.correct_responses.n.pattern",
            scorm2004_errors.TYPE_MISMATCH
          );
        }
        if (fmt2 && part2 !== void 0 && !fmt2.test(part2)) {
          throw new Scorm2004ValidationError(
            "cmi.interactions.n.correct_responses.n.pattern",
            scorm2004_errors.TYPE_MISMATCH
          );
        }
        break;
      }
      default:
        if (responseDef.delimiter2) {
          checkPair(node, responseDef.delimiter2);
        } else {
          checkSingle(node);
        }
    }
  }
}
class CMIInteractionsCorrectResponsesObject extends BaseCMI {
  _pattern = "";
  _interactionType;
  /**
   * Constructor for cmi.interactions.n.correct_responses.n
   * @param interactionType The type of interaction (e.g. "numeric", "choice", etc.)
   */
  constructor(interactionType) {
    super("cmi.interactions.n.correct_responses.n");
    this._interactionType = interactionType;
  }
  reset() {
    this._initialized = false;
    this._pattern = "";
  }
  get pattern() {
    return this._pattern;
  }
  set pattern(pattern) {
    if (EMPTY_CORRECT_PATTERN_TYPES.has(this._interactionType ?? "") && pattern === "") {
      this._pattern = "";
      return;
    }
    if (!check2004ValidFormat(this._cmi_element + ".pattern", pattern, scorm2004_regex.CMIFeedback)) {
      return;
    }
    if (this._interactionType) {
      const responseDef = CorrectResponses[this._interactionType];
      if (responseDef) {
        if (this._interactionType === "matching" && /\\[.,]/.test(pattern)) ; else {
          validatePattern(this._interactionType, pattern, responseDef);
        }
      }
    }
    this._pattern = pattern;
  }
  toJSON() {
    this.jsonString = true;
    const result = { pattern: this.pattern };
    this.jsonString = false;
    return result;
  }
}

class Scorm2004CMIScore extends CMIScore {
  _scaled = "";
  /**
   * Constructor for cmi *.score
   */
  constructor() {
    super({
      CMIElement: "cmi.score",
      score_children: scorm2004_constants.score_children,
      max: "",
      invalidErrorCode: scorm2004_errors.READ_ONLY_ELEMENT,
      invalidTypeCode: scorm2004_errors.TYPE_MISMATCH,
      invalidRangeCode: scorm2004_errors.VALUE_OUT_OF_RANGE,
      decimalRegex: scorm2004_regex.CMIDecimal,
      errorClass: Scorm2004ValidationError
    });
  }
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
    this._scaled = "";
    this._raw = "";
    this._min = "";
    this._max = "";
  }
  /**
   * Getter for _scaled
   * @return {string}
   */
  get scaled() {
    return this._scaled;
  }
  /**
   * Setter for _scaled
   * @param {string} scaled
   */
  set scaled(scaled) {
    if (check2004ValidFormat(this._cmi_element + ".scaled", scaled, scorm2004_regex.CMIDecimal) && check2004ValidRange(this._cmi_element + ".scaled", scaled, scorm2004_regex.scaled_range)) {
      this._scaled = scaled;
    }
  }
  getScoreObject() {
    const scoreObject = super.getScoreObject();
    if (!Number.isNaN(Number.parseFloat(this.scaled))) {
      scoreObject.scaled = Number.parseFloat(this.scaled);
    }
    return scoreObject;
  }
  /**
   * toJSON for cmi *.score
   *
   * @return {
   *    {
   *      scaled: string,
   *      raw: string,
   *      min: string,
   *      max: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      scaled: this.scaled,
      raw: this.raw,
      min: this.min,
      max: this.max
    };
    this.jsonString = false;
    return result;
  }
}

class CMICommentsFromLMS extends CMIArray {
  /**
   * Constructor for cmi.comments_from_lms Array
   */
  constructor() {
    super({
      CMIElement: "cmi.comments_from_lms",
      children: scorm2004_constants.comments_children,
      errorCode: scorm2004_errors.READ_ONLY_ELEMENT,
      errorClass: Scorm2004ValidationError
    });
  }
}
class CMICommentsFromLearner extends CMIArray {
  /**
   * Constructor for cmi.comments_from_learner Array
   */
  constructor() {
    super({
      CMIElement: "cmi.comments_from_learner",
      children: scorm2004_constants.comments_children,
      errorCode: scorm2004_errors.READ_ONLY_ELEMENT,
      errorClass: Scorm2004ValidationError
    });
  }
}
class CMICommentsObject extends BaseCMI {
  _comment = "";
  _location = "";
  _timestamp = "";
  _readOnlyAfterInit;
  /**
   * Constructor for cmi.comments_from_learner.n and cmi.comments_from_lms.n
   * @param {boolean} readOnlyAfterInit
   */
  constructor(readOnlyAfterInit = false) {
    super("cmi.comments_from_learner.n");
    this._comment = "";
    this._location = "";
    this._timestamp = "";
    this._readOnlyAfterInit = readOnlyAfterInit;
  }
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
  }
  /**
   * Getter for _comment
   * @return {string}
   */
  get comment() {
    return this._comment;
  }
  /**
   * Setter for _comment
   * @param {string} comment
   */
  set comment(comment) {
    if (this.initialized && this._readOnlyAfterInit) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".comment",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    } else {
      if (check2004ValidFormat(
        this._cmi_element + ".comment",
        comment,
        scorm2004_regex.CMILangString4000,
        true
      )) {
        this._comment = comment;
      }
    }
  }
  /**
   * Getter for _location
   * @return {string}
   */
  get location() {
    return this._location;
  }
  /**
   * Setter for _location
   * @param {string} location
   */
  set location(location) {
    if (this.initialized && this._readOnlyAfterInit) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".location",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    } else {
      if (check2004ValidFormat(
        this._cmi_element + ".location",
        location,
        scorm2004_regex.CMIString250,
        true
      )) {
        this._location = location;
      }
    }
  }
  /**
   * Getter for _timestamp
   * @return {string}
   */
  get timestamp() {
    return this._timestamp;
  }
  /**
   * Setter for _timestamp
   * @param {string} timestamp
   */
  set timestamp(timestamp) {
    if (this.initialized && this._readOnlyAfterInit) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".timestamp",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    } else {
      if (check2004ValidFormat(this._cmi_element + ".timestamp", timestamp, scorm2004_regex.CMITime)) {
        this._timestamp = timestamp;
      }
    }
  }
  /**
   * toJSON for cmi.comments_from_learner.n object
   * @return {
   *    {
   *      comment: string,
   *      location: string,
   *      timestamp: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      comment: this.comment,
      location: this.location,
      timestamp: this.timestamp
    };
    this.jsonString = false;
    return result;
  }
}

class CMIObjectives extends CMIArray {
  /**
   * Constructor for `cmi.objectives` Array
   */
  constructor() {
    super({
      CMIElement: "cmi.objectives",
      children: scorm2004_constants.objectives_children,
      errorCode: scorm2004_errors.READ_ONLY_ELEMENT,
      errorClass: Scorm2004ValidationError
    });
  }
  /**
   * Find an objective by its ID
   */
  findObjectiveById(id) {
    return this.childArray.find((objective) => objective.id === id);
  }
  /**
   * Find objective by its index
   */
  findObjectiveByIndex(index) {
    return this.childArray[index];
  }
  /**
   * Set an objective at the given index
   */
  setObjectiveByIndex(index, objective) {
    this.childArray[index] = objective;
  }
}
class CMIObjectivesObject extends BaseCMI {
  _id = "";
  _idIsSet = false;
  _success_status = "unknown";
  _completion_status = "unknown";
  _progress_measure = "";
  _description = "";
  /**
   * Constructor for cmi.objectives.n
   */
  constructor() {
    super("cmi.objectives.n");
    this.score = new Scorm2004CMIScore();
  }
  reset() {
    this._initialized = false;
    this._id = "";
    this._idIsSet = false;
    this._success_status = "unknown";
    this._completion_status = "unknown";
    this._progress_measure = "";
    this._description = "";
    this.score?.reset();
  }
  score;
  /**
   * Called when the API has been initialized after the CMI has been created
   */
  initialize() {
    super.initialize();
    this.score?.initialize();
  }
  /**
   * Getter for _id
   * @return {string}
   */
  get id() {
    return this._id;
  }
  /**
   * Setter for _id
   * Per SCORM 2004 RTE: identifier SHALL NOT be empty or contain only whitespace
   * Per SCORM 2004 RTE Section 4.1.5: Once set, an objective ID is immutable (error 351)
   * @param {string} id
   */
  set id(id) {
    if (id === "" || id.trim() === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".id",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    if (this._idIsSet && this._id !== id) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".id",
        scorm2004_errors.GENERAL_SET_FAILURE
      );
    }
    if (check2004ValidFormat(this._cmi_element + ".id", id, scorm2004_regex.CMILongIdentifier)) {
      this._id = id;
      this._idIsSet = true;
    }
  }
  /**
   * Getter for _success_status
   * @return {string}
   */
  get success_status() {
    return this._success_status;
  }
  /**
   * Setter for _success_status
   * @param {string} success_status
   */
  set success_status(success_status) {
    if (this.initialized && this._id === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".success_status",
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED
      );
    } else {
      if (check2004ValidFormat(
        this._cmi_element + ".success_status",
        success_status,
        scorm2004_regex.CMISStatus
      )) {
        this._success_status = success_status;
      }
    }
  }
  /**
   * Getter for _completion_status
   * @return {string}
   */
  get completion_status() {
    return this._completion_status;
  }
  /**
   * Setter for _completion_status
   * @param {string} completion_status
   */
  set completion_status(completion_status) {
    if (this.initialized && this._id === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".completion_status",
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED
      );
    } else {
      if (check2004ValidFormat(
        this._cmi_element + ".completion_status",
        completion_status,
        scorm2004_regex.CMICStatus
      )) {
        this._completion_status = completion_status;
      }
    }
  }
  /**
   * Getter for _progress_measure
   * @return {string}
   */
  get progress_measure() {
    return this._progress_measure;
  }
  /**
   * Setter for _progress_measure
   * @param {string} progress_measure
   */
  set progress_measure(progress_measure) {
    if (this.initialized && this._id === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".progress_measure",
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED
      );
    } else {
      if (check2004ValidFormat(
        this._cmi_element + ".progress_measure",
        progress_measure,
        scorm2004_regex.CMIDecimal
      ) && check2004ValidRange(
        this._cmi_element + ".progress_measure",
        progress_measure,
        scorm2004_regex.progress_range
      )) {
        this._progress_measure = progress_measure;
      }
    }
  }
  /**
   * Getter for _description
   * @return {string}
   */
  get description() {
    return this._description;
  }
  /**
   * Setter for _description
   * @param {string} description
   */
  set description(description) {
    if (this.initialized && this._id === "") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".description",
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED
      );
    } else {
      if (check2004ValidFormat(
        this._cmi_element + ".description",
        description,
        scorm2004_regex.CMILangString,
        true
      )) {
        this._description = description;
      }
    }
  }
  /**
   * toJSON for cmi.objectives.n
   *
   * @return {
   *    {
   *      id: string,
   *      success_status: string,
   *      completion_status: string,
   *      progress_measure: string,
   *      description: string,
   *      score: Scorm2004CMIScore
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      id: this.id,
      success_status: this.success_status,
      completion_status: this.completion_status,
      progress_measure: this.progress_measure,
      description: this.description,
      score: this.score
    };
    this.jsonString = false;
    return result;
  }
  /**
   * Populate this objective from a plain object
   * @param {any} data
   */
  fromJSON(data) {
    if (!data || typeof data !== "object") return;
    if (typeof data.id === "string") this.id = data.id;
    if (typeof data.success_status === "string") this.success_status = data.success_status;
    if (typeof data.completion_status === "string") this.completion_status = data.completion_status;
    if (typeof data.progress_measure !== "undefined")
      this.progress_measure = String(data.progress_measure);
    if (typeof data.description === "string") this.description = data.description;
    if (data.score && typeof data.score === "object") {
      if (typeof data.score.scaled !== "undefined") this.score.scaled = String(data.score.scaled);
      if (typeof data.score.raw !== "undefined") this.score.raw = String(data.score.raw);
      if (typeof data.score.min !== "undefined") this.score.min = String(data.score.min);
      if (typeof data.score.max !== "undefined") this.score.max = String(data.score.max);
    }
  }
}

class CMIMetadata extends BaseCMI {
  __version = "1.0";
  __children = scorm2004_constants.cmi_children;
  /**
   * Constructor for CMIMetadata
   */
  constructor() {
    super("cmi");
  }
  /**
   * Getter for __version
   * @return {string}
   */
  get _version() {
    return this.__version;
  }
  /**
   * Setter for __version. Just throws an error.
   * @param {string} _version
   */
  set _version(_version) {
    throw new Scorm2004ValidationError(
      this._cmi_element + "._version",
      scorm2004_errors.READ_ONLY_ELEMENT
    );
  }
  /**
   * Getter for __children
   * @return {string}
   */
  get _children() {
    return this.__children;
  }
  /**
   * Setter for __children. Just throws an error.
   * @param {number} _children
   */
  set _children(_children) {
    throw new Scorm2004ValidationError(
      this._cmi_element + "._children",
      scorm2004_errors.READ_ONLY_ELEMENT
    );
  }
  /**
   * Reset the metadata properties
   */
  reset() {
    this._initialized = false;
  }
}

class CMILearner extends BaseCMI {
  _learner_id = "";
  _learner_name = "";
  /**
   * Constructor for CMILearner
   */
  constructor() {
    super("cmi");
  }
  /**
   * Getter for _learner_id
   * @return {string}
   */
  get learner_id() {
    return this._learner_id;
  }
  /**
   * Setter for _learner_id. Can only be called before initialization.
   * @param {string} learner_id
   */
  set learner_id(learner_id) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".learner_id",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    } else {
      this._learner_id = learner_id;
    }
  }
  /**
   * Getter for _learner_name
   * @return {string}
   */
  get learner_name() {
    return this._learner_name;
  }
  /**
   * Setter for _learner_name. Can only be called before initialization.
   * @param {string} learner_name
   */
  set learner_name(learner_name) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".learner_name",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    } else {
      this._learner_name = learner_name;
    }
  }
  /**
   * Reset the learner properties
   */
  reset() {
    this._initialized = false;
  }
}

class CMIStatus extends BaseCMI {
  _completion_status = "unknown";
  _success_status = "unknown";
  _progress_measure = "";
  /**
   * Constructor for CMIStatus
   */
  constructor() {
    super("cmi");
  }
  /**
   * Getter for _completion_status
   * @return {string}
   */
  get completion_status() {
    return this._completion_status;
  }
  /**
   * Setter for _completion_status
   * @param {string} completion_status
   */
  set completion_status(completion_status) {
    if (check2004ValidFormat(
      this._cmi_element + ".completion_status",
      completion_status,
      scorm2004_regex.CMICStatus
    )) {
      this._completion_status = completion_status;
    }
  }
  /**
   * Getter for _success_status
   * @return {string}
   */
  get success_status() {
    return this._success_status;
  }
  /**
   * Setter for _success_status
   * @param {string} success_status
   */
  set success_status(success_status) {
    if (check2004ValidFormat(
      this._cmi_element + ".success_status",
      success_status,
      scorm2004_regex.CMISStatus
    )) {
      this._success_status = success_status;
    }
  }
  /**
   * Getter for _progress_measure
   * @return {string}
   */
  get progress_measure() {
    return this._progress_measure;
  }
  /**
   * Setter for _progress_measure
   * @param {string} progress_measure
   */
  set progress_measure(progress_measure) {
    if (check2004ValidFormat(
      this._cmi_element + ".progress_measure",
      progress_measure,
      scorm2004_regex.CMIDecimal
    ) && check2004ValidRange(
      this._cmi_element + ".progress_measure",
      progress_measure,
      scorm2004_regex.progress_range
    )) {
      this._progress_measure = progress_measure;
    }
  }
  /**
   * Reset the status properties
   */
  reset() {
    this._initialized = false;
    this._completion_status = "unknown";
    this._success_status = "unknown";
    this._progress_measure = "";
  }
}

class CMISession extends BaseCMI {
  _entry = "";
  _exit = "";
  _session_time = "PT0H0M0S";
  _total_time = "PT0S";
  /**
   * Constructor for CMISession
   */
  constructor() {
    super("cmi");
  }
  /**
   * Getter for _entry
   * @return {string}
   */
  get entry() {
    return this._entry;
  }
  /**
   * Setter for _entry. Can only be called before initialization.
   * @param {string} entry
   */
  set entry(entry) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".entry",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    } else {
      this._entry = entry;
    }
  }
  /**
   * Getter for _exit. Should only be called during JSON export.
   * @return {string}
   */
  get exit() {
    if (!this.jsonString) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".exit",
        scorm2004_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._exit;
  }
  /**
   * Internal getter for exit value - for use by the API for sequencing purposes.
   * This bypasses the write-only restriction since the API needs to know the exit
   * value to properly handle sequencing and navigation.
   * @return {string}
   */
  getExitValueInternal() {
    return this._exit;
  }
  /**
   * Setter for _exit
   * @param {string} exit
   */
  set exit(exit) {
    if (exit === "logout") {
      console.warn(
        'SCORM 2004: cmi.exit value "logout" is deprecated per 4th Edition. Consider using "normal" or "suspend" instead.'
      );
    }
    if (check2004ValidFormat(this._cmi_element + ".exit", exit, scorm2004_regex.CMIExit, true)) {
      this._exit = exit;
    }
  }
  /**
   * Getter for _session_time. Should only be called during JSON export.
   * @return {string}
   */
  get session_time() {
    if (!this.jsonString) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".session_time",
        scorm2004_errors.WRITE_ONLY_ELEMENT
      );
    }
    return this._session_time;
  }
  /**
   * Setter for _session_time
   * @param {string} session_time
   */
  set session_time(session_time) {
    if (check2004ValidFormat(
      this._cmi_element + ".session_time",
      session_time,
      scorm2004_regex.CMITimespan
    )) {
      this._session_time = session_time;
    }
  }
  /**
   * Getter for _total_time
   * @return {string}
   */
  get total_time() {
    return this._total_time;
  }
  /**
   * Setter for _total_time. Can only be called before initialization.
   * @param {string} total_time
   */
  set total_time(total_time) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".total_time",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    } else {
      this._total_time = total_time;
    }
  }
  /**
   * Adds the current session time to the existing total time.
   *
   * @return {string} ISO8601 Duration
   */
  getCurrentTotalTime(start_time) {
    let sessionTime = this._session_time;
    if (typeof start_time !== "undefined") {
      const seconds = (/* @__PURE__ */ new Date()).getTime() - start_time;
      sessionTime = getSecondsAsISODuration(seconds / 1e3);
    }
    return addTwoDurations(this._total_time, sessionTime, scorm2004_regex.CMITimespan);
  }
  /**
   * Add the completed learner session to the cumulative total.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.24 / 4.2.28 - session_time is
   *   accumulated into the LMS-maintained total_time after Terminate.
   */
  accumulateSessionTime(start_time) {
    this._total_time = this.getCurrentTotalTime(start_time);
    this._session_time = "PT0H0M0S";
  }
  /**
   * Reset the session properties
   *
   * When resetting for a new SCO delivery, entry is set to "ab-initio" per SCORM 2004 spec:
   * - "ab-initio" indicates the learner is beginning a new attempt on the activity
   * - "resume" indicates the learner is resuming a previously suspended attempt
   *
   * Since reset() is called for SCO transitions (new attempts), "ab-initio" is the correct value.
   * The LMS can override this if the learner is resuming a suspended session.
   */
  reset() {
    this._initialized = false;
    this._entry = "ab-initio";
    this._exit = "";
    this._session_time = "PT0H0M0S";
  }
}

class CMIContent extends BaseCMI {
  _location = "";
  _launch_data = "";
  _suspend_data = "";
  /**
   * Constructor for CMIContent
   */
  constructor() {
    super("cmi");
  }
  /**
   * Getter for _location
   * @return {string}
   */
  get location() {
    return this._location;
  }
  /**
   * Setter for _location
   * @param {string} location
   */
  set location(location) {
    if (check2004ValidFormat(
      this._cmi_element + ".location",
      location,
      scorm2004_regex.CMIString1000,
      true
    )) {
      this._location = location;
    }
  }
  /**
   * Getter for _launch_data
   * @return {string}
   */
  get launch_data() {
    return this._launch_data;
  }
  /**
   * Setter for _launch_data. Can only be called before initialization.
   * @param {string} launch_data
   */
  set launch_data(launch_data) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".launch_data",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    } else {
      this._launch_data = launch_data;
    }
  }
  /**
   * Getter for _suspend_data
   * @return {string}
   */
  get suspend_data() {
    return this._suspend_data;
  }
  /**
   * Setter for _suspend_data
   * @param {string} suspend_data
   */
  set suspend_data(suspend_data) {
    if (check2004ValidFormat(
      this._cmi_element + ".suspend_data",
      suspend_data,
      scorm2004_regex.CMIString64000,
      true
    )) {
      this._suspend_data = suspend_data;
    }
  }
  /**
   * Reset the content properties
   */
  reset(clearLaunchData = false) {
    this._initialized = false;
    if (clearLaunchData) {
      this._launch_data = "";
    }
    this._location = "";
    this._suspend_data = "";
  }
}

class CMISettings extends BaseCMI {
  _credit = "credit";
  _mode = "normal";
  _time_limit_action = "continue,no message";
  _max_time_allowed = "";
  /**
   * Constructor for CMISettings
   */
  constructor() {
    super("cmi");
  }
  /**
   * Getter for _credit
   * @return {string}
   */
  get credit() {
    return this._credit;
  }
  /**
   * Setter for _credit. Can only be called before initialization.
   * @param {string} credit
   */
  set credit(credit) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".credit",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (!/^(credit|no-credit)$/.test(credit)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".credit",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._credit = credit;
  }
  /**
   * Getter for _mode
   * @return {string}
   */
  get mode() {
    return this._mode;
  }
  /**
   * Setter for _mode. Can only be called before initialization.
   * @param {string} mode
   */
  set mode(mode) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".mode",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (!/^(browse|normal|review)$/.test(mode)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".mode",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._mode = mode;
  }
  /**
   * Getter for _time_limit_action
   * @return {string}
   */
  get time_limit_action() {
    return this._time_limit_action;
  }
  /**
   * Setter for _time_limit_action. Can only be called before initialization.
   * @param {string} time_limit_action
   */
  set time_limit_action(time_limit_action) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".time_limit_action",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (!/^(exit,message|exit,no message|continue,message|continue,no message)$/.test(
      time_limit_action
    )) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".time_limit_action",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._time_limit_action = time_limit_action;
  }
  /**
   * Getter for _max_time_allowed
   * @return {string}
   */
  get max_time_allowed() {
    return this._max_time_allowed;
  }
  /**
   * Setter for _max_time_allowed. Can only be called before initialization.
   * @param {string} max_time_allowed
   */
  set max_time_allowed(max_time_allowed) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".max_time_allowed",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (max_time_allowed === "") {
      this._max_time_allowed = max_time_allowed;
      return;
    }
    const regex = new RegExp(scorm2004_regex.CMITimespan);
    if (!regex.test(max_time_allowed)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".max_time_allowed",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._max_time_allowed = max_time_allowed;
  }
  /**
   * Reset the settings properties
   */
  reset(clearLaunchData = false) {
    this._initialized = false;
    if (clearLaunchData) {
      this._max_time_allowed = "";
      this._time_limit_action = "continue,no message";
    }
  }
}

class CMIThresholds extends BaseCMI {
  _scaled_passing_score = "";
  _completion_threshold = "";
  /**
   * Constructor for CMIThresholds
   */
  constructor() {
    super("cmi");
  }
  /**
   * Getter for _scaled_passing_score
   * @return {string}
   */
  get scaled_passing_score() {
    return this._scaled_passing_score;
  }
  /**
   * Setter for _scaled_passing_score. Can only be called before initialization.
   * @param {string} scaled_passing_score
   */
  set scaled_passing_score(scaled_passing_score) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".scaled_passing_score",
        scorm2004_errors.READ_ONLY_ELEMENT ?? 404
      );
    }
    if (scaled_passing_score === "") {
      this._scaled_passing_score = scaled_passing_score;
      return;
    }
    const regex = new RegExp(scorm2004_regex.CMIDecimal);
    if (!regex.test(scaled_passing_score)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".scaled_passing_score",
        scorm2004_errors.TYPE_MISMATCH ?? 406
      );
    }
    const num = parseFloat(scaled_passing_score);
    if (num < -1 || num > 1) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".scaled_passing_score",
        scorm2004_errors.VALUE_OUT_OF_RANGE ?? 407
      );
    }
    this._scaled_passing_score = scaled_passing_score;
  }
  /**
   * Getter for _completion_threshold
   * @return {string}
   */
  get completion_threshold() {
    return this._completion_threshold;
  }
  /**
   * Setter for _completion_threshold. Can only be called before initialization.
   * @param {string} completion_threshold
   */
  set completion_threshold(completion_threshold) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".completion_threshold",
        scorm2004_errors.READ_ONLY_ELEMENT ?? 404
      );
    }
    if (completion_threshold === "") {
      this._completion_threshold = completion_threshold;
      return;
    }
    const regex = new RegExp(scorm2004_regex.CMIDecimal);
    if (!regex.test(completion_threshold)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".completion_threshold",
        scorm2004_errors.TYPE_MISMATCH ?? 406
      );
    }
    const num = parseFloat(completion_threshold);
    if (num < 0 || num > 1) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".completion_threshold",
        scorm2004_errors.VALUE_OUT_OF_RANGE ?? 407
      );
    }
    this._completion_threshold = completion_threshold;
  }
  /**
   * Reset the threshold properties
   */
  reset(clearLaunchData = false) {
    this._initialized = false;
    if (clearLaunchData) {
      this._scaled_passing_score = "";
      this._completion_threshold = "";
    }
  }
}

class CMI extends BaseRootCMI {
  /**
   * Constructor for the SCORM 2004 cmi object
   * @param {boolean} initialized
   */
  constructor(initialized = false) {
    super("cmi");
    this.metadata = new CMIMetadata();
    this.learner = new CMILearner();
    this.status = new CMIStatus();
    this.session = new CMISession();
    this.content = new CMIContent();
    this.settings = new CMISettings();
    this.thresholds = new CMIThresholds();
    this.learner_preference = new CMILearnerPreference();
    this.score = new Scorm2004CMIScore();
    this.comments_from_learner = new CMICommentsFromLearner();
    this.comments_from_lms = new CMICommentsFromLMS();
    this.interactions = new CMIInteractions();
    this.objectives = new CMIObjectives();
    if (initialized) this.initialize();
  }
  // New component classes
  metadata;
  learner;
  status;
  session;
  content;
  settings;
  thresholds;
  // Original complex objects
  learner_preference;
  score;
  comments_from_learner;
  comments_from_lms;
  interactions;
  objectives;
  /**
   * Called when the API has been initialized after the CMI has been created
   */
  initialize() {
    super.initialize();
    this.metadata?.initialize();
    this.learner?.initialize();
    this.status?.initialize();
    this.session?.initialize();
    this.content?.initialize();
    this.settings?.initialize();
    this.thresholds?.initialize();
    this.learner_preference?.initialize();
    this.score?.initialize();
    this.comments_from_learner?.initialize();
    this.comments_from_lms?.initialize();
    this.interactions?.initialize();
    this.objectives?.initialize();
  }
  /**
   * Called when API is moving to another SCO
   *
   * Resets SCO-specific CMI data while preserving global objectives.
   *
   * The objectives.reset(false) call resets individual objective objects
   * but maintains the array structure. Global objectives stored in
   * Scorm2004API._globalObjectives are preserved separately and are not
   * affected by this reset.
   *
   * This aligns with SCORM 2004 Sequencing and Navigation (SN) Book:
   * - Content Delivery Environment Process (DB.2) requires reset between SCOs
   * - Global objectives (via mapInfo) must persist across SCO transitions
   * - SCO-specific data (location, entry, session, interactions) must be reset
   */
  reset(clearLaunchData = false) {
    this._initialized = false;
    this._start_time = void 0;
    this.metadata?.reset();
    this.learner?.reset();
    this.status?.reset();
    this.session?.reset();
    this.content?.reset(clearLaunchData);
    this.settings?.reset(clearLaunchData);
    this.thresholds?.reset(clearLaunchData);
    this.objectives?.reset(true);
    this.interactions?.reset(true);
    this.score?.reset();
    this.comments_from_learner?.reset();
    this.comments_from_lms?.reset();
    this.learner_preference?.reset();
  }
  /**
   * Getter for __version
   * @return {string}
   * @private
   */
  get _version() {
    return this.metadata._version;
  }
  /**
   * Setter for __version. Just throws an error.
   * @param {string} _version
   * @private
   */
  set _version(_version) {
    this.metadata._version = _version;
  }
  /**
   * Getter for __children
   * @return {string}
   * @private
   */
  get _children() {
    return this.metadata._children;
  }
  /**
   * Setter for __children. Just throws an error.
   * @param {number} _children
   * @private
   */
  set _children(_children) {
    this.metadata._children = _children;
  }
  /**
   * Getter for _completion_status
   * @return {string}
   * @spec RTE 4.2.8 - cmi.completion_status
   */
  get completion_status() {
    return this.status.completion_status;
  }
  /**
   * Setter for _completion_status
   * @param {string} completion_status
   */
  set completion_status(completion_status) {
    this.status.completion_status = completion_status;
  }
  /**
   * Getter for _completion_threshold
   * @return {string}
   * @spec RTE 4.2.9 - cmi.completion_threshold
   */
  get completion_threshold() {
    return this.thresholds.completion_threshold;
  }
  /**
   * Setter for _completion_threshold. Can only be called before initialization.
   * @param {string} completion_threshold
   */
  set completion_threshold(completion_threshold) {
    this.thresholds.completion_threshold = completion_threshold;
  }
  /**
   * Getter for _credit
   * @return {string}
   * @spec RTE 4.2.10 - cmi.credit
   */
  get credit() {
    return this.settings.credit;
  }
  /**
   * Setter for _credit. Can only be called before initialization.
   * @param {string} credit
   */
  set credit(credit) {
    this.settings.credit = credit;
  }
  /**
   * Getter for _entry
   * @return {string}
   * @spec RTE 4.2.11 - cmi.entry
   */
  get entry() {
    return this.session.entry;
  }
  /**
   * Setter for _entry. Can only be called before initialization.
   * @param {string} entry
   */
  set entry(entry) {
    this.session.entry = entry;
  }
  /**
   * Getter for _exit. Should only be called during JSON export.
   * @return {string}
   * @spec RTE 4.2.12 - cmi.exit
   */
  get exit() {
    this.session.jsonString = this.jsonString;
    return this.session.exit;
  }
  /**
   * Setter for _exit
   * @param {string} exit
   */
  set exit(exit) {
    this.session.exit = exit;
  }
  /**
   * Internal getter for exit value - for use by the API for sequencing purposes.
   * This bypasses the write-only restriction since the API needs to know the exit
   * value to properly handle sequencing and navigation.
   * @return {string}
   */
  getExitValueInternal() {
    return this.session.getExitValueInternal();
  }
  /**
   * Getter for _launch_data
   * @return {string}
   * @spec RTE 4.2.13 - cmi.launch_data
   */
  get launch_data() {
    return this.content.launch_data;
  }
  /**
   * Setter for _launch_data. Can only be called before initialization.
   * @param {string} launch_data
   */
  set launch_data(launch_data) {
    this.content.launch_data = launch_data;
  }
  /**
   * Getter for _learner_id
   * @return {string}
   * @spec RTE 4.2.14 - cmi.learner_id
   */
  get learner_id() {
    return this.learner.learner_id;
  }
  /**
   * Setter for _learner_id. Can only be called before initialization.
   * @param {string} learner_id
   */
  set learner_id(learner_id) {
    this.learner.learner_id = learner_id;
  }
  /**
   * Getter for _learner_name
   * @return {string}
   * @spec RTE 4.2.15 - cmi.learner_name
   */
  get learner_name() {
    return this.learner.learner_name;
  }
  /**
   * Setter for _learner_name. Can only be called before initialization.
   * @param {string} learner_name
   */
  set learner_name(learner_name) {
    this.learner.learner_name = learner_name;
  }
  /**
   * Getter for _location
   * @return {string}
   * @spec RTE 4.2.17 - cmi.location
   */
  get location() {
    return this.content.location;
  }
  /**
   * Setter for _location
   * @param {string} location
   */
  set location(location) {
    this.content.location = location;
  }
  /**
   * Getter for _max_time_allowed
   * @return {string}
   * @spec RTE 4.2.18 - cmi.max_time_allowed
   */
  get max_time_allowed() {
    return this.settings.max_time_allowed;
  }
  /**
   * Setter for _max_time_allowed. Can only be called before initialization.
   * @param {string} max_time_allowed
   */
  set max_time_allowed(max_time_allowed) {
    this.settings.max_time_allowed = max_time_allowed;
  }
  /**
   * Getter for _mode
   * @return {string}
   * @spec RTE 4.2.19 - cmi.mode
   */
  get mode() {
    return this.settings.mode;
  }
  /**
   * Setter for _mode. Can only be called before initialization.
   * @param {string} mode
   */
  set mode(mode) {
    this.settings.mode = mode;
  }
  /**
   * Getter for _progress_measure
   * @return {string}
   * @spec RTE 4.2.21 - cmi.progress_measure
   */
  get progress_measure() {
    return this.status.progress_measure;
  }
  /**
   * Setter for _progress_measure
   * @param {string} progress_measure
   */
  set progress_measure(progress_measure) {
    this.status.progress_measure = progress_measure;
  }
  /**
   * Getter for _scaled_passing_score
   * @return {string}
   * @spec RTE 4.2.22 - cmi.scaled_passing_score
   */
  get scaled_passing_score() {
    return this.thresholds.scaled_passing_score;
  }
  /**
   * Setter for _scaled_passing_score. Can only be called before initialization.
   * @param {string} scaled_passing_score
   */
  set scaled_passing_score(scaled_passing_score) {
    this.thresholds.scaled_passing_score = scaled_passing_score;
  }
  /**
   * Getter for _session_time. Should only be called during JSON export.
   * @return {string}
   * @spec RTE 4.2.24 - cmi.session_time
   */
  get session_time() {
    this.session.jsonString = this.jsonString;
    return this.session.session_time;
  }
  /**
   * Setter for _session_time
   * @param {string} session_time
   */
  set session_time(session_time) {
    this.session.session_time = session_time;
  }
  /**
   * Getter for _success_status
   * @return {string}
   * @spec RTE 4.2.25 - cmi.success_status
   */
  get success_status() {
    return this.status.success_status;
  }
  /**
   * Setter for _success_status
   * @param {string} success_status
   */
  set success_status(success_status) {
    this.status.success_status = success_status;
  }
  /**
   * Getter for _suspend_data
   * @return {string}
   * @spec RTE 4.2.26 - cmi.suspend_data
   */
  get suspend_data() {
    return this.content.suspend_data;
  }
  /**
   * Setter for _suspend_data
   * @param {string} suspend_data
   */
  set suspend_data(suspend_data) {
    this.content.suspend_data = suspend_data;
  }
  /**
   * Getter for _time_limit_action
   * @return {string}
   * @spec RTE 4.2.27 - cmi.time_limit_action
   */
  get time_limit_action() {
    return this.settings.time_limit_action;
  }
  /**
   * Setter for _time_limit_action. Can only be called before initialization.
   * @param {string} time_limit_action
   */
  set time_limit_action(time_limit_action) {
    this.settings.time_limit_action = time_limit_action;
  }
  /**
   * Getter for _total_time
   * @return {string}
   * @spec RTE 4.2.28 - cmi.total_time
   */
  get total_time() {
    return this.session.total_time;
  }
  /**
   * Setter for _total_time. Can only be called before initialization.
   * @param {string} total_time
   */
  set total_time(total_time) {
    this.session.total_time = total_time;
  }
  /**
   * Adds the current session time to the existing total time.
   *
   * @return {string} ISO8601 Duration
   */
  getCurrentTotalTime() {
    return this.session.getCurrentTotalTime(this.start_time);
  }
  /**
   * Preserve the completed session in total_time before a sequenced SCO reset.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.24 / 4.2.28
   */
  accumulateSessionTime() {
    this.session.accumulateSessionTime(this.start_time);
    if (this._start_time !== void 0) {
      this._start_time = (/* @__PURE__ */ new Date()).getTime();
    }
  }
  /**
   * toJSON for cmi
   *
   * @return {
   *    {
   *      comments_from_learner: CMICommentsFromLearner,
   *      comments_from_lms: CMICommentsFromLMS,
   *      completion_status: string,
   *      completion_threshold: string,
   *      credit: string,
   *      entry: string,
   *      exit: string,
   *      interactions: CMIInteractions,
   *      launch_data: string,
   *      learner_id: string,
   *      learner_name: string,
   *      learner_preference: CMILearnerPreference,
   *      location: string,
   *      max_time_allowed: string,
   *      mode: string,
   *      objectives: CMIObjectives,
   *      progress_measure: string,
   *      scaled_passing_score: string,
   *      score: Scorm2004CMIScore,
   *      session_time: string,
   *      success_status: string,
   *      suspend_data: string,
   *      time_limit_action: string,
   *      total_time: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    this.session.jsonString = true;
    const result = {
      comments_from_learner: this.comments_from_learner,
      comments_from_lms: this.comments_from_lms,
      completion_status: this.completion_status,
      completion_threshold: this.completion_threshold,
      credit: this.credit,
      entry: this.entry,
      exit: this.exit,
      interactions: this.interactions,
      launch_data: this.launch_data,
      learner_id: this.learner_id,
      learner_name: this.learner_name,
      learner_preference: this.learner_preference,
      location: this.location,
      max_time_allowed: this.max_time_allowed,
      mode: this.mode,
      objectives: this.objectives,
      progress_measure: this.progress_measure,
      scaled_passing_score: this.scaled_passing_score,
      score: this.score,
      session_time: this.session_time,
      success_status: this.success_status,
      suspend_data: this.suspend_data,
      time_limit_action: this.time_limit_action,
      total_time: this.total_time
    };
    this.jsonString = false;
    this.session.jsonString = false;
    return result;
  }
}

class ADL extends BaseCMI {
  /**
   * Constructor for adl
   */
  constructor() {
    super("adl");
    this.nav = new ADLNav();
    this.data = new ADLData();
  }
  nav;
  data = new ADLData();
  _sequencing = null;
  _sharedDataStores = /* @__PURE__ */ Object.create(null);
  /**
   * Called when the API has been initialized after the CMI has been created
   */
  initialize() {
    super.initialize();
    this.nav?.initialize();
    this.data?.initialize();
  }
  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this.nav?.reset();
    this.data?.reset();
  }
  /**
   * Configure the adl.data view for the activity being delivered.
   *
   * ADL data stores are keyed by the manifest targetID, while the RTE exposes
   * only the mappings for the currently delivered activity as adl.data.n.
   * Rebuilding that view is therefore safe: values live in this ADL-owned
   * backing map and survive SCO reset/navigation.
   */
  configureSharedDataMaps(maps = []) {
    this.captureVisibleSharedData();
    this.data.configure(maps, this._sharedDataStores);
  }
  captureSharedDataSnapshot() {
    this.captureVisibleSharedData();
    return { ...this._sharedDataStores };
  }
  /** Capture only initialized stores this activity is allowed to write. */
  captureWritableSharedDataSnapshot() {
    this.captureVisibleSharedData();
    const writableStores = {};
    for (const child of this.data.childArray) {
      const dataObject = child;
      if (dataObject.id && dataObject.storeIsSet && dataObject.writeSharedData) {
        writableStores[dataObject.id] = dataObject.storeValue;
      }
    }
    return writableStores;
  }
  restoreSharedDataSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object") {
      return;
    }
    for (const targetID of Object.keys(this._sharedDataStores)) {
      delete this._sharedDataStores[targetID];
    }
    for (const [targetID, store] of Object.entries(snapshot)) {
      if (typeof targetID === "string" && typeof store === "string") {
        this._sharedDataStores[targetID] = store;
      }
    }
    this.data.refreshStores(this._sharedDataStores);
  }
  isConfiguredSharedDataElement(CMIElement) {
    return this.data.isConfiguredElement(CMIElement);
  }
  captureVisibleSharedData() {
    for (const child of this.data.childArray) {
      const dataObject = child;
      if (dataObject.id && dataObject.storeIsSet) {
        this._sharedDataStores[dataObject.id] = dataObject.storeValue;
      }
    }
  }
  /**
   * Getter for sequencing
   * @return {Sequencing | null}
   */
  get sequencing() {
    return this._sequencing;
  }
  /**
   * Setter for sequencing
   * @param {Sequencing | null} sequencing
   */
  set sequencing(sequencing) {
    this._sequencing = sequencing;
    if (sequencing) {
      sequencing.adlNav = this.nav;
      this.nav.sequencing = sequencing;
    }
  }
  /**
   * toJSON for adl
   * @return {
   *    {
   *      nav: ADLNav,
   *      data: ADLData
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      nav: this.nav,
      data: this.data
    };
    this.jsonString = false;
    return result;
  }
}
class ADLNav extends BaseCMI {
  _request = "_none_";
  _sequencing = null;
  /**
   * Constructor for `adl.nav`
   */
  constructor() {
    super("adl.nav");
    this.request_valid = new ADLNavRequestValid();
    this.request_valid.setParentNav(this);
  }
  request_valid;
  /**
   * Getter for sequencing
   * @return {Sequencing | null}
   */
  get sequencing() {
    return this._sequencing;
  }
  /**
   * Setter for sequencing
   * @param {Sequencing | null} sequencing
   */
  set sequencing(sequencing) {
    this._sequencing = sequencing;
  }
  /**
   * Called when the API has been initialized after the CMI has been created
   */
  initialize() {
    super.initialize();
    if (typeof this.request_valid?.initialize === "function") {
      this.request_valid.initialize();
    }
  }
  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this._request = "_none_";
    if (this._sequencing) {
      this._sequencing.adlNav = null;
    }
    this._sequencing = null;
    this.request_valid?.reset();
  }
  /**
   * Getter for _request
   * @return {string}
   */
  get request() {
    return this._request;
  }
  /**
   * Setter for _request
   * @param {string} request
   */
  set request(request) {
    if (check2004ValidFormat(this._cmi_element + ".request", request, scorm2004_regex.NAVEvent)) {
      this._request = request;
    }
  }
  /**
   * toJSON for adl.nav
   *
   * @return {
   *    {
   *      request: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      request: this.request
    };
    this.jsonString = false;
    return result;
  }
}
class ADLData extends CMIArray {
  constructor() {
    super({
      CMIElement: "adl.data",
      children: scorm2004_constants.adl_data_children,
      errorCode: scorm2004_errors.READ_ONLY_ELEMENT,
      errorClass: Scorm2004ValidationError
    });
  }
  initialize() {
    super.initialize();
    for (const child of this.childArray) {
      child.initialize();
    }
  }
  reset(wipe = false) {
    this._initialized = false;
    if (wipe) {
      this.childArray = [];
      return;
    }
    for (const child of this.childArray) {
      child.deinitialize();
    }
  }
  configure(maps, stores) {
    this.childArray = maps.map((map) => {
      const child = new ADLDataObject();
      const storeIsSet = Object.prototype.hasOwnProperty.call(stores, map.targetID);
      child.configure(
        map.targetID,
        storeIsSet ? stores[map.targetID] : "",
        map.readSharedData,
        map.writeSharedData,
        storeIsSet,
        (value) => {
          stores[map.targetID] = value;
        }
      );
      if (this.initialized) {
        child.initialize();
      }
      return child;
    });
  }
  refreshStores(stores) {
    for (const child of this.childArray) {
      const dataObject = child;
      const storeIsSet = Object.prototype.hasOwnProperty.call(stores, dataObject.id);
      dataObject.refreshStore(storeIsSet ? stores[dataObject.id] : "", storeIsSet);
    }
  }
  isConfiguredElement(CMIElement) {
    const match = /^adl\.data\.(\d+)\.store$/.exec(CMIElement);
    if (!match) return false;
    const index = Number(match[1]);
    return Number.isInteger(index) && index >= 0 && index < this.childArray.length;
  }
}
class ADLDataObject extends BaseCMI {
  _id = "";
  _store = "";
  _idIsSet = false;
  _storeIsSet = false;
  _readSharedData = true;
  _writeSharedData = true;
  _onStoreChange = null;
  _allowStoreWithoutId;
  constructor(allowStoreWithoutId = false) {
    super("adl.data.n");
    this._allowStoreWithoutId = allowStoreWithoutId;
  }
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
    this._idIsSet = false;
    this._storeIsSet = false;
  }
  configure(id, store, readSharedData, writeSharedData, storeIsSet, onStoreChange) {
    this._id = id;
    this._store = store ?? "";
    this._idIsSet = true;
    this._storeIsSet = storeIsSet;
    this._readSharedData = readSharedData;
    this._writeSharedData = writeSharedData;
    this._onStoreChange = onStoreChange;
  }
  refreshStore(store, storeIsSet) {
    this._store = store;
    this._storeIsSet = storeIsSet;
  }
  /** End the SCO session without discarding this LMS-configured bucket. */
  deinitialize() {
    this._initialized = false;
  }
  /**
   * Getter for _id
   * @return {string}
   */
  get id() {
    return this._id;
  }
  /**
   * Setter for _id
   * Per SCORM 2004 4th Ed: id is read-only after initialization (error 404)
   * @param {string} id
   */
  set id(id) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".id",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (check2004ValidFormat(this._cmi_element + ".id", id, scorm2004_regex.CMILongIdentifier)) {
      this._id = id;
      this._idIsSet = true;
    }
  }
  /**
   * Getter for _store
   * Per SCORM 2004 4th Ed: returns error 403 if store not initialized
   * @return {string}
   */
  get store() {
    if (this.initialized && !this._readSharedData) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".store",
        scorm2004_errors.WRITE_ONLY_ELEMENT
      );
    }
    if (this.initialized && !this._storeIsSet) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".store",
        scorm2004_errors.VALUE_NOT_INITIALIZED
      );
    }
    return this._store;
  }
  /**
   * Setter for _store
   * Per SCORM 2004 4th Ed: store requires id to be set first (error 408)
   * Per SCORM 2004 4th Ed SPM: store max length is 64000 characters
   * @param {string} store
   */
  set store(store) {
    if (this.initialized && !this._writeSharedData) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".store",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (this.initialized && !this._allowStoreWithoutId && !this._idIsSet) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".store",
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED
      );
    }
    if (check2004ValidFormat(
      this._cmi_element + ".store",
      store,
      scorm2004_regex.CMIString64000,
      true
    )) {
      this._store = store;
      this._storeIsSet = true;
      this._onStoreChange?.(store);
    }
  }
  /** Internal value access used while rotating the mapped view. */
  get storeValue() {
    return this._store;
  }
  /** Whether the LMS has initialized this mapped store. */
  get storeIsSet() {
    return this._storeIsSet;
  }
  /** Whether the current activity may write this shared-data bucket. */
  get writeSharedData() {
    return this._writeSharedData;
  }
  /**
   * toJSON for adl.data.n
   *
   * @return {
   *    {
   *      id: string,
   *      store: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      id: this._id,
      store: this._store
    };
    this.jsonString = false;
    return result;
  }
}
function setStaticNavigationValue(values, kind, key, value) {
  const element = `adl.nav.request_valid.${kind}.${key}`;
  if (check2004ValidFormat(element, value, scorm2004_regex.NAVBoolean) && check2004ValidFormat(element, key, scorm2004_regex.NAVTarget)) {
    values[key] = value;
  }
}
class ADLNavRequestValidChoice {
  _parentNav = null;
  _staticValues = {};
  getStaticValue(target) {
    return this._staticValues[`{target=${target}}`];
  }
  setStaticValue(key, value) {
    setStaticNavigationValue(this._staticValues, "choice", key, value);
  }
  setParentNav(nav) {
    this._parentNav = nav;
  }
  /**
   * Validate if a target can be chosen
   * Called by BaseAPI when accessing adl.nav.request_valid.choice.{target=...}
   */
  _isTargetValid(target) {
    if (this._parentNav?.sequencing?.overallSequencingProcess) {
      const process = this._parentNav.sequencing.overallSequencingProcess;
      if (process.predictChoiceEnabled) {
        const result = process.predictChoiceEnabled(target) ? "true" : "false";
        return result;
      }
    }
    const value = this.getStaticValue(target);
    if (value === NAVBoolean.TRUE) {
      return "true";
    }
    if (value === NAVBoolean.FALSE) {
      return "false";
    }
    return "unknown";
  }
  /**
   * Get all static values
   */
  getAll() {
    return { ...this._staticValues };
  }
  /**
   * Set static values (used during initialization)
   */
  setAll(values) {
    this._staticValues = { ...values };
  }
}
class ADLNavRequestValidJump {
  _parentNav = null;
  _staticValues = {};
  getStaticValue(target) {
    return this._staticValues[`{target=${target}}`];
  }
  setStaticValue(key, value) {
    setStaticNavigationValue(this._staticValues, "jump", key, value);
  }
  setParentNav(nav) {
    this._parentNav = nav;
  }
  /**
   * Validate if a target can be jumped to
   * Called by BaseAPI when accessing adl.nav.request_valid.jump.{target=...}
   */
  _isTargetValid(target) {
    const process = this._parentNav?.sequencing?.overallSequencingProcess;
    if (process?.predictJumpEnabled) {
      return process.predictJumpEnabled(target) ? "true" : "false";
    }
    if (this._parentNav?.sequencing?.activityTree) {
      const activity = this._parentNav.sequencing.activityTree.getActivity(target);
      return activity ? "true" : "false";
    }
    const value = this.getStaticValue(target);
    if (value === NAVBoolean.TRUE) return "true";
    if (value === NAVBoolean.FALSE) return "false";
    return "unknown";
  }
  /**
   * Get all static values
   */
  getAll() {
    return { ...this._staticValues };
  }
  /**
   * Set static values (used during initialization)
   */
  setAll(values) {
    this._staticValues = { ...values };
  }
}
class ADLNavRequestValid extends BaseCMI {
  _continue = "unknown";
  _previous = "unknown";
  _choice;
  _jump;
  _exit = "unknown";
  _exitAll = "unknown";
  _abandon = "unknown";
  _abandonAll = "unknown";
  _suspendAll = "unknown";
  _parentNav = null;
  /**
   * Constructor for adl.nav.request_valid
   */
  constructor() {
    super("adl.nav.request_valid");
    this._choice = new ADLNavRequestValidChoice();
    this._jump = new ADLNavRequestValidJump();
  }
  /**
   * Set parent nav reference for sequencing access
   * @param {ADLNav} nav - Parent ADLNav instance
   */
  setParentNav(nav) {
    this._parentNav = nav;
    this._choice.setParentNav(nav);
    this._jump.setParentNav(nav);
  }
  /**
   * Called when the API has been reset
   */
  reset() {
    this._initialized = false;
    this._continue = "unknown";
    this._previous = "unknown";
    this._choice.setAll({});
    this._jump.setAll({});
    this._exit = "unknown";
    this._exitAll = "unknown";
    this._abandon = "unknown";
    this._abandonAll = "unknown";
    this._suspendAll = "unknown";
  }
  /**
   * Getter for _continue
   * Dynamically evaluates whether continue navigation is valid using sequencing
   * @return {string}
   */
  get continue() {
    if (this._parentNav?.sequencing?.overallSequencingProcess) {
      const process = this._parentNav.sequencing.overallSequencingProcess;
      if (process.predictContinueEnabled) {
        return process.predictContinueEnabled() ? "true" : "false";
      }
    }
    return this._continue;
  }
  /**
   * Setter for _continue. Just throws an error.
   * @param {string} _continue
   */
  set continue(_continue) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".continue",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (check2004ValidFormat(this._cmi_element + ".continue", _continue, scorm2004_regex.NAVBoolean)) {
      this._continue = _continue;
    }
  }
  /**
   * Getter for _previous
   * Dynamically evaluates whether previous navigation is valid using sequencing
   * @return {string}
   */
  get previous() {
    if (this._parentNav?.sequencing?.overallSequencingProcess) {
      const process = this._parentNav.sequencing.overallSequencingProcess;
      if (process.predictPreviousEnabled) {
        return process.predictPreviousEnabled() ? "true" : "false";
      }
    }
    return this._previous;
  }
  /**
   * Setter for _previous. Just throws an error.
   * @param {string} _previous
   */
  set previous(_previous) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".previous",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (check2004ValidFormat(this._cmi_element + ".previous", _previous, scorm2004_regex.NAVBoolean)) {
      this._previous = _previous;
    }
  }
  /**
   * Getter for _choice
   * @return {ADLNavRequestValidChoice}
   */
  get choice() {
    return this._choice;
  }
  /**
   * Setter for _choice
   * @param {{ [key: string]: string }} choice
   */
  set choice(choice) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".choice",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (typeof choice !== "object") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".choice",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    const converted = {};
    for (const key in choice) {
      if ({}.hasOwnProperty.call(choice, key)) {
        if (check2004ValidFormat(
          this._cmi_element + ".choice." + key,
          choice[key] || "",
          scorm2004_regex.NAVBoolean
        ) && check2004ValidFormat(this._cmi_element + ".choice." + key, key, scorm2004_regex.NAVTarget)) {
          const value = choice[key];
          if (value === "true") {
            converted[key] = NAVBoolean.TRUE;
          } else if (value === "false") {
            converted[key] = NAVBoolean.FALSE;
          } else if (value === "unknown") {
            converted[key] = NAVBoolean.UNKNOWN;
          }
        }
      }
    }
    this._choice.setAll(converted);
  }
  /**
   * Getter for _jump
   * @return {ADLNavRequestValidJump}
   */
  get jump() {
    return this._jump;
  }
  /**
   * Setter for _jump
   * @param {{ [key: string]: string }} jump
   */
  set jump(jump) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".jump",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (typeof jump !== "object") {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".jump",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    const converted = {};
    for (const key in jump) {
      if ({}.hasOwnProperty.call(jump, key)) {
        if (check2004ValidFormat(
          this._cmi_element + ".jump." + key,
          jump[key] || "",
          scorm2004_regex.NAVBoolean
        ) && check2004ValidFormat(this._cmi_element + ".jump." + key, key, scorm2004_regex.NAVTarget)) {
          const value = jump[key];
          if (value === "true") {
            converted[key] = NAVBoolean.TRUE;
          } else if (value === "false") {
            converted[key] = NAVBoolean.FALSE;
          } else if (value === "unknown") {
            converted[key] = NAVBoolean.UNKNOWN;
          }
        }
      }
    }
    this._jump.setAll(converted);
  }
  /**
   * Getter for _exit
   * @return {string}
   */
  get exit() {
    return this._exit;
  }
  /**
   * Setter for _exit. Just throws an error.
   * @param {string} _exit
   */
  set exit(_exit) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".exit",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (check2004ValidFormat(this._cmi_element + ".exit", _exit, scorm2004_regex.NAVBoolean)) {
      this._exit = _exit;
    }
  }
  /**
   * Getter for _exitAll
   * @return {string}
   */
  get exitAll() {
    return this._exitAll;
  }
  /**
   * Setter for _exitAll. Just throws an error.
   * @param {string} _exitAll
   */
  set exitAll(_exitAll) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".exitAll",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (check2004ValidFormat(this._cmi_element + ".exitAll", _exitAll, scorm2004_regex.NAVBoolean)) {
      this._exitAll = _exitAll;
    }
  }
  /**
   * Getter for _abandon
   * @return {string}
   */
  get abandon() {
    return this._abandon;
  }
  /**
   * Setter for _abandon. Just throws an error.
   * @param {string} _abandon
   */
  set abandon(_abandon) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".abandon",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (check2004ValidFormat(this._cmi_element + ".abandon", _abandon, scorm2004_regex.NAVBoolean)) {
      this._abandon = _abandon;
    }
  }
  /**
   * Getter for _abandonAll
   * @return {string}
   */
  get abandonAll() {
    return this._abandonAll;
  }
  /**
   * Setter for _abandonAll. Just throws an error.
   * @param {string} _abandonAll
   */
  set abandonAll(_abandonAll) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".abandonAll",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (check2004ValidFormat(
      this._cmi_element + ".abandonAll",
      _abandonAll,
      scorm2004_regex.NAVBoolean
    )) {
      this._abandonAll = _abandonAll;
    }
  }
  /**
   * Getter for _suspendAll
   * @return {string}
   */
  get suspendAll() {
    return this._suspendAll;
  }
  /**
   * Setter for _suspendAll. Just throws an error.
   * @param {string} _suspendAll
   */
  set suspendAll(_suspendAll) {
    if (this.initialized) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".suspendAll",
        scorm2004_errors.READ_ONLY_ELEMENT
      );
    }
    if (check2004ValidFormat(
      this._cmi_element + ".suspendAll",
      _suspendAll,
      scorm2004_regex.NAVBoolean
    )) {
      this._suspendAll = _suspendAll;
    }
  }
  /**
   * toJSON for adl.nav.request_valid
   *
   * @return {
   *    {
   *      previous: string,
   *      continue: string,
   *      choice: { [key: string]: NAVBoolean },
   *      jump: { [key: string]: NAVBoolean },
   *      exit: string,
   *      exitAll: string,
   *      abandon: string,
   *      abandonAll: string,
   *      suspendAll: string
   *    }
   *  }
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      previous: this.previous,
      continue: this.continue,
      choice: this._choice.getAll(),
      jump: this._jump.getAll(),
      exit: this.exit,
      exitAll: this.exitAll,
      abandon: this.abandon,
      abandonAll: this.abandonAll,
      suspendAll: this.suspendAll
    };
    this.jsonString = false;
    return result;
  }
}

class Sequencing extends BaseCMI {
  _activityTree;
  _sequencingRules;
  _sequencingControls;
  _rollupRules;
  _adlNav = null;
  _hideLmsUi = [];
  _auxiliaryResources = [];
  _overallSequencingProcess = null;
  /**
   * Constructor for Sequencing
   */
  constructor() {
    super("sequencing");
    this._activityTree = new ActivityTree();
    this._sequencingRules = new SequencingRules();
    this._sequencingControls = new SequencingControls();
    this._rollupRules = new RollupRules();
  }
  /**
   * Called when the API has been initialized after the CMI has been created
   */
  initialize() {
    super.initialize();
    this._activityTree.initialize();
    this._sequencingRules.initialize();
    this._sequencingControls.initialize();
    this._rollupRules.initialize();
  }
  /**
   * Called when the API needs to be reset
   */
  reset() {
    this._initialized = false;
    this._activityTree.reset();
    this._sequencingRules.reset();
    this._sequencingControls.reset();
    this._rollupRules.reset();
    this._hideLmsUi = [];
    this._auxiliaryResources = [];
  }
  /**
   * Getter for activityTree
   * @return {ActivityTree}
   */
  get activityTree() {
    return this._activityTree;
  }
  /**
   * Setter for activityTree
   * @param {ActivityTree} activityTree
   */
  set activityTree(activityTree) {
    if (!(activityTree instanceof ActivityTree)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".activityTree",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._activityTree = activityTree;
  }
  /**
   * Getter for sequencingRules
   * @return {SequencingRules}
   */
  get sequencingRules() {
    return this._sequencingRules;
  }
  /**
   * Setter for sequencingRules
   * @param {SequencingRules} sequencingRules
   */
  set sequencingRules(sequencingRules) {
    if (!(sequencingRules instanceof SequencingRules)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".sequencingRules",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._sequencingRules = sequencingRules;
  }
  /**
   * Getter for sequencingControls
   * @return {SequencingControls}
   */
  get sequencingControls() {
    return this._sequencingControls;
  }
  /**
   * Setter for sequencingControls
   * @param {SequencingControls} sequencingControls
   */
  set sequencingControls(sequencingControls) {
    if (!(sequencingControls instanceof SequencingControls)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".sequencingControls",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._sequencingControls = sequencingControls;
  }
  get hideLmsUi() {
    return [...this._hideLmsUi];
  }
  set hideLmsUi(items) {
    this._hideLmsUi = [...items];
  }
  get auxiliaryResources() {
    return this._auxiliaryResources.map((resource) => ({ ...resource }));
  }
  set auxiliaryResources(resources) {
    this._auxiliaryResources = resources.map((resource) => ({ ...resource }));
  }
  /**
   * Getter for rollupRules
   * @return {RollupRules}
   */
  get rollupRules() {
    return this._rollupRules;
  }
  /**
   * Setter for rollupRules
   * @param {RollupRules} rollupRules
   */
  set rollupRules(rollupRules) {
    if (!(rollupRules instanceof RollupRules)) {
      throw new Scorm2004ValidationError(
        this._cmi_element + ".rollupRules",
        scorm2004_errors.TYPE_MISMATCH
      );
    }
    this._rollupRules = rollupRules;
  }
  /**
   * Getter for adlNav
   * @return {ADLNav | null}
   */
  get adlNav() {
    return this._adlNav;
  }
  /**
   * Setter for adlNav
   * @param {ADLNav | null} adlNav
   */
  set adlNav(adlNav) {
    this._adlNav = adlNav;
  }
  /**
   * Getter for overallSequencingProcess
   * @return {OverallSequencingProcess | null}
   */
  get overallSequencingProcess() {
    return this._overallSequencingProcess;
  }
  /**
   * Setter for overallSequencingProcess
   * @param {OverallSequencingProcess | null} process
   */
  set overallSequencingProcess(process) {
    this._overallSequencingProcess = process;
  }
  /**
   * Process rollup for the entire activity tree
   */
  processRollup() {
    const root = this._activityTree.root;
    if (!root) {
      return;
    }
    this._processRollupRecursive(root);
  }
  /**
   * Process rollup recursively
   * @param {Activity} activity - The activity to process rollup for
   * @private
   */
  _processRollupRecursive(activity) {
    for (const child of activity.children) {
      this._processRollupRecursive(child);
    }
    this._rollupRules.processRollup(activity);
  }
  /**
   * Get the current activity
   * @return {Activity | null}
   */
  getCurrentActivity() {
    return this._activityTree.currentActivity;
  }
  /**
   * Get the root activity
   * @return {Activity | null}
   */
  getRootActivity() {
    return this._activityTree.root;
  }
  /**
   * toJSON for Sequencing
   * @return {object}
   */
  toJSON() {
    this.jsonString = true;
    const result = {
      activityTree: this._activityTree,
      sequencingRules: this._sequencingRules,
      sequencingControls: this._sequencingControls,
      rollupRules: this._rollupRules,
      adlNav: this._adlNav
    };
    this.jsonString = false;
    return result;
  }
}

class Scorm2004ResponseValidator {
  context;
  constructor(context) {
    this.context = context;
  }
  /**
   * Checks for valid response types
   * @param {string} CMIElement - The CMI element path
   * @param {ResponseType} response_type - The response type configuration
   * @param {any} value - The value to validate
   * @param {string} interaction_type - The type of interaction
   */
  checkValidResponseType(CMIElement, response_type, value, interaction_type) {
    let nodes = [];
    if (response_type?.delimiter) {
      nodes = splitDelimited(
        String(value),
        response_type.delimiter,
        allowsBareDelimiters(String(value), interaction_type)
      );
    } else {
      nodes[0] = value;
    }
    if (nodes.length > 0 && nodes.length <= response_type.max) {
      if (this.context.checkCorrectResponseValue) {
        this.context.checkCorrectResponseValue(CMIElement, interaction_type, nodes, value);
      } else {
        this.checkCorrectResponseValue(CMIElement, interaction_type, nodes, value);
      }
    } else if (nodes.length > response_type.max) {
      this.context.throwSCORMError(
        CMIElement,
        scorm2004_errors.GENERAL_SET_FAILURE,
        `Data Model Element Pattern Too Long: ${value}`
      );
    }
  }
  /**
   * Checks for duplicate 'choice' responses
   * @param {string} CMIElement - The CMI element path
   * @param {CMIInteractionsObject} interaction - The interaction object
   * @param {any} value - The value to check for duplicates
   */
  checkDuplicateChoiceResponse(CMIElement, interaction, value) {
    const interaction_count = interaction.correct_responses._count;
    if (interaction.type === "choice") {
      for (let i = 0; i < interaction_count && this.context.getLastErrorCode() === "0"; i++) {
        const response = interaction.correct_responses.childArray[i];
        if (response?.pattern === value) {
          this.context.throwSCORMError(
            CMIElement,
            scorm2004_errors.GENERAL_SET_FAILURE,
            `${value}`
          );
        }
      }
    }
  }
  /**
   * Validate correct response
   * @param {string} CMIElement - The CMI element path
   * @param {CMIInteractionsObject} interaction - The interaction object
   * @param {*} value - The value to validate
   */
  validateCorrectResponse(CMIElement, interaction, value) {
    const parts = CMIElement.split(".");
    const pattern_index = Number(parts[4]);
    if (!interaction) {
      this.context.throwSCORMError(
        CMIElement,
        scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED,
        CMIElement
      );
      return;
    }
    const interaction_count = interaction.correct_responses._count;
    this.checkDuplicateChoiceResponse(CMIElement, interaction, value);
    const response_type = CorrectResponses[interaction.type];
    if (response_type && (typeof response_type.limit === "undefined" || interaction_count < response_type.limit)) {
      this.checkValidResponseType(CMIElement, response_type, value, interaction.type);
      if (this.context.getLastErrorCode() === "0" && (!response_type.duplicate || !this.checkDuplicatedPattern(interaction.correct_responses, pattern_index, value)) || this.context.getLastErrorCode() === "0" && value === "") ; else {
        if (this.context.getLastErrorCode() === "0") {
          this.context.throwSCORMError(
            CMIElement,
            scorm2004_errors.GENERAL_SET_FAILURE,
            `Data Model Element Pattern Already Exists: ${CMIElement} - ${value}`
          );
        }
      }
    } else {
      this.context.throwSCORMError(
        CMIElement,
        scorm2004_errors.GENERAL_SET_FAILURE,
        `Data Model Element Collection Limit Reached: ${CMIElement} - ${value}`
      );
    }
  }
  /**
   * Check to see if a correct_response value has been duplicated
   * @param {CMIArray} correct_response - The correct responses array
   * @param {number} current_index - The current index to skip
   * @param {*} value - The value to check for duplicates
   * @return {boolean} True if pattern is duplicated
   */
  checkDuplicatedPattern(correct_response, current_index, value) {
    let found = false;
    const count = correct_response._count;
    for (let i = 0; i < count && !found; i++) {
      if (i !== current_index) {
        const item = correct_response.childArray[i];
        const existingPattern = item?.pattern;
        if (existingPattern === value) {
          found = true;
        }
      }
    }
    return found;
  }
  /**
   * Checks for a valid correct_response value
   * @param {string} CMIElement - The CMI element path
   * @param {string} interaction_type - The type of interaction
   * @param {Array} nodes - Array of parsed response nodes
   * @param {*} value - The original value
   */
  checkCorrectResponseValue(CMIElement, interaction_type, nodes, value) {
    const response = CorrectResponses[interaction_type];
    if (!response) {
      this.context.throwSCORMError(
        CMIElement,
        scorm2004_errors.TYPE_MISMATCH,
        `Incorrect Response Type: ${interaction_type}`
      );
      return;
    }
    const allowBare = allowsBareDelimiters(String(value), interaction_type);
    const formatRegex = new RegExp(response.format);
    for (let i = 0; i < nodes.length && this.context.getLastErrorCode() === "0"; i++) {
      if (interaction_type.match("^(fill-in|long-fill-in|matching|performance|sequencing)$")) {
        nodes[i] = this.removeCorrectResponsePrefixes(CMIElement, nodes[i], i === 0);
      }
      if (response?.delimiter2) {
        const values = interaction_type === "performance" ? splitFirstDelimited(nodes[i], response.delimiter2, allowBare) : splitDelimited(nodes[i], response.delimiter2, allowBare);
        if (values.length === 2) {
          if (interaction_type === "performance" && values[0] === "" && values[1] === "") {
            this.context.throwSCORMError(
              CMIElement,
              scorm2004_errors.TYPE_MISMATCH,
              `${interaction_type}: ${value}`
            );
          } else {
            const matches = values[0]?.match(formatRegex);
            if (!matches) {
              this.context.throwSCORMError(
                CMIElement,
                scorm2004_errors.TYPE_MISMATCH,
                `${interaction_type}: ${value}`
              );
            } else {
              if (!response.format2 || !values[1]?.match(new RegExp(response.format2))) {
                this.context.throwSCORMError(
                  CMIElement,
                  scorm2004_errors.TYPE_MISMATCH,
                  `${interaction_type}: ${value}`
                );
              }
            }
          }
        } else {
          this.context.throwSCORMError(
            CMIElement,
            scorm2004_errors.TYPE_MISMATCH,
            `${interaction_type}: ${value}`
          );
        }
      } else {
        if (interaction_type === "numeric" && nodes.length > 1 && nodes[i] === "" && !!response.delimiter && String(value).includes(response.delimiter)) {
          continue;
        }
        const matches = nodes[i].match(formatRegex);
        if (!matches && value !== "" || !matches && interaction_type === "true-false") {
          this.context.throwSCORMError(
            CMIElement,
            scorm2004_errors.TYPE_MISMATCH,
            `${interaction_type}: ${value}`
          );
        } else {
          if (interaction_type === "numeric" && nodes.length > 1) {
            if (nodes[0] !== "" && nodes[1] !== "" && Number(nodes[0]) > Number(nodes[1])) {
              this.context.throwSCORMError(
                CMIElement,
                scorm2004_errors.TYPE_MISMATCH,
                `${interaction_type}: ${value}`
              );
            }
          } else {
            if (nodes[i] !== "" && response.unique) {
              for (let j = 0; j < i && this.context.getLastErrorCode() === "0"; j++) {
                if (nodes[i] === nodes[j]) {
                  this.context.throwSCORMError(
                    CMIElement,
                    scorm2004_errors.TYPE_MISMATCH,
                    `${interaction_type}: ${value}`
                  );
                }
              }
            }
          }
        }
      }
    }
  }
  /**
   * Remove prefixes from correct_response
   * @param {string} CMIElement - The CMI element path
   * @param {string} node - The node string with potential prefixes
   * @return {*} The node with prefixes removed
   */
  removeCorrectResponsePrefixes(CMIElement, node, firstItem = true) {
    try {
      return stripCorrectResponsePrefixes(node, void 0, firstItem);
    } catch {
      this.context.throwSCORMError(CMIElement, scorm2004_errors.TYPE_MISMATCH, `${node}`);
      return node;
    }
  }
}

class Scorm2004CMIHandler {
  context;
  responseValidator;
  constructor(context, responseValidator) {
    this.context = context;
    this.responseValidator = responseValidator;
  }
  /**
   * Gets or builds a new child element to add to the array
   *
   * @param {string} CMIElement - The CMI element path
   * @param {any} value - The value being set
   * @param {boolean} foundFirstIndex - Whether the first index was found
   * @return {BaseCMI|null} The child element or null
   */
  getChildElement(CMIElement, value, foundFirstIndex, shapeOnly = false) {
    if (stringMatches(CMIElement, "cmi\\.objectives\\.\\d+")) {
      return new CMIObjectivesObject();
    }
    if (foundFirstIndex) {
      if (stringMatches(CMIElement, "cmi\\.interactions\\.\\d+\\.correct_responses\\.\\d+")) {
        return shapeOnly ? new CMIInteractionsCorrectResponsesObject() : this.createCorrectResponsesObject(CMIElement, value);
      } else if (stringMatches(CMIElement, "cmi\\.interactions\\.\\d+\\.objectives\\.\\d+")) {
        return new CMIInteractionsObjectivesObject();
      }
    } else if (stringMatches(CMIElement, "cmi\\.interactions\\.\\d+")) {
      return new CMIInteractionsObject();
    }
    if (stringMatches(CMIElement, "cmi\\.comments_from_learner\\.\\d+")) {
      return new CMICommentsObject();
    } else if (stringMatches(CMIElement, "cmi\\.comments_from_lms\\.\\d+")) {
      return new CMICommentsObject(true);
    }
    if (stringMatches(CMIElement, "adl\\.data\\.\\d+")) {
      return new ADLDataObject(true);
    }
    return null;
  }
  /**
   * Creates a correct responses object for an interaction
   *
   * @param {string} CMIElement - The CMI element path
   * @param {any} value - The value being set
   * @return {BaseCMI|null} The correct responses object or null
   */
  createCorrectResponsesObject(CMIElement, value) {
    const parts = CMIElement.split(".");
    const index = Number(parts[2]);
    const interaction = this.context.cmi.interactions.childArray[index];
    if (this.context.isInitialized()) {
      if (typeof interaction === "undefined" || !interaction.type) {
        this.context.throwSCORMError(
          CMIElement,
          scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED,
          CMIElement
        );
        return null;
      } else {
        const interaction_count = interaction.correct_responses._count;
        const response_type = CorrectResponses[interaction.type];
        if (response_type && typeof response_type.limit !== "undefined" && interaction_count >= response_type.limit) {
          this.context.throwSCORMError(
            CMIElement,
            scorm2004_errors.GENERAL_SET_FAILURE,
            `Data Model Element Collection Limit Reached: ${CMIElement}`
          );
          return null;
        }
        this.responseValidator.checkDuplicateChoiceResponse(CMIElement, interaction, value);
        if (response_type) {
          this.responseValidator.checkValidResponseType(
            CMIElement,
            response_type,
            value,
            interaction.type
          );
        } else {
          this.context.throwSCORMError(
            CMIElement,
            scorm2004_errors.GENERAL_SET_FAILURE,
            `Incorrect Response Type: ${interaction.type}`
          );
          return null;
        }
      }
    }
    if (this.context.getLastErrorCode() === "0") {
      return new CMIInteractionsCorrectResponsesObject(interaction?.type);
    }
    return null;
  }
  /**
   * Evaluates completion_status per SCORM 2004 RTE Table 4.2.4.1a
   *
   * Rules:
   * 1. If completion_threshold is defined AND progress_measure is set:
   *    - Return "completed" if progress_measure >= completion_threshold
   *    - Return "incomplete" if progress_measure < completion_threshold
   * 2. If completion_threshold is defined but progress_measure is NOT set:
   *    - Return "unknown"
   * 3. Otherwise:
   *    - Return the SCO-set value (or "unknown" if not set)
   *
   * @returns {string} The evaluated completion status
   */
  evaluateCompletionStatus() {
    return evaluateCompletionStatusFromThreshold({
      completionThreshold: this.context.cmi.completion_threshold,
      progressMeasure: this.context.cmi.progress_measure,
      storedCompletionStatus: this.context.cmi.completion_status
    });
  }
  /**
   * Evaluates success_status per SCORM 2004 RTE Table 4.2.21.1a
   *
   * Rules:
   * 1. If scaled_passing_score is defined AND score.scaled is set:
   *    - Return "passed" if score.scaled >= scaled_passing_score
   *    - Return "failed" if score.scaled < scaled_passing_score
   * 2. If scaled_passing_score is defined but score.scaled is NOT set:
   *    - Return "unknown"
   * 3. Otherwise:
   *    - Return the SCO-set value (or "unknown" if not set)
   *
   * @returns {string} The evaluated success status
   */
  evaluateSuccessStatus() {
    const scaledPassingScore = this.context.cmi.scaled_passing_score;
    const scaledScore = this.context.cmi.score.scaled;
    const storedStatus = this.context.cmi.success_status;
    if (scaledPassingScore !== "" && scaledPassingScore !== null && scaledPassingScore !== void 0) {
      const passingScoreValue = parseFloat(String(scaledPassingScore));
      if (!isNaN(passingScoreValue)) {
        if (scaledScore !== "" && scaledScore !== null && scaledScore !== void 0) {
          const scoreValue = parseFloat(String(scaledScore));
          if (!isNaN(scoreValue)) {
            return scoreValue >= passingScoreValue ? SuccessStatus.PASSED : SuccessStatus.FAILED;
          }
        }
        return SuccessStatus.UNKNOWN;
      }
    }
    return storedStatus || SuccessStatus.UNKNOWN;
  }
}

class SequencingConfigurationBuilder {
  /**
   * Applies the given sequencing controls settings to the specified target.
   *
   * @param {SequencingControls} target - The target object where sequencing control settings will be applied.
   * @param {SequencingControlsSettings} settings - An object containing the sequencing control settings to be applied to the target.
   * @return {void} - No return value as the method modifies the target object directly.
   */
  applySequencingControlsSettings(target, settings) {
    if (settings.enabled !== void 0) {
      target.enabled = settings.enabled;
    }
    if (settings.choice !== void 0) {
      target.choice = settings.choice;
    }
    if (settings.choiceExit !== void 0) {
      target.choiceExit = settings.choiceExit;
    }
    if (settings.flow !== void 0) {
      target.flow = settings.flow;
    }
    if (settings.forwardOnly !== void 0) {
      target.forwardOnly = settings.forwardOnly;
    }
    if (settings.useCurrentAttemptObjectiveInfo !== void 0) {
      target.useCurrentAttemptObjectiveInfo = settings.useCurrentAttemptObjectiveInfo;
    }
    if (settings.useCurrentAttemptProgressInfo !== void 0) {
      target.useCurrentAttemptProgressInfo = settings.useCurrentAttemptProgressInfo;
    }
    if (settings.preventActivation !== void 0) {
      target.preventActivation = settings.preventActivation;
    }
    if (settings.constrainChoice !== void 0) {
      target.constrainChoice = settings.constrainChoice;
    }
    if (settings.stopForwardTraversal !== void 0) {
      target.stopForwardTraversal = settings.stopForwardTraversal;
    }
    if (settings.rollupObjectiveSatisfied !== void 0) {
      target.rollupObjectiveSatisfied = settings.rollupObjectiveSatisfied;
    }
    if (settings.rollupProgressCompletion !== void 0) {
      target.rollupProgressCompletion = settings.rollupProgressCompletion;
    }
    if (settings.objectiveMeasureWeight !== void 0) {
      target.objectiveMeasureWeight = settings.objectiveMeasureWeight;
    }
    if (settings.selectionTiming !== void 0) {
      target.selectionTiming = settings.selectionTiming;
    }
    if (settings.selectCount !== void 0) {
      target.selectCount = settings.selectCount;
    }
    if (settings.randomizeChildren !== void 0) {
      target.randomizeChildren = settings.randomizeChildren;
    }
    if (settings.randomizationTiming !== void 0) {
      target.randomizationTiming = settings.randomizationTiming;
    }
    if (settings.selectionCountStatus !== void 0) {
      target.selectionCountStatus = settings.selectionCountStatus;
    }
    if (settings.reorderChildren !== void 0) {
      target.reorderChildren = settings.reorderChildren;
    }
    if (settings.completionSetByContent !== void 0) {
      target.completionSetByContent = settings.completionSetByContent;
    }
    if (settings.objectiveSetByContent !== void 0) {
      target.objectiveSetByContent = settings.objectiveSetByContent;
    }
    if (settings.tracked !== void 0) {
      target.tracked = settings.tracked;
    }
  }
  /**
   * Applies the sequencing rules settings to the specified target object.
   *
   * @param {SequencingRules} target The target object where the sequencing rules will be applied.
   * @param {SequencingRulesSettings} settings The settings object containing the sequencing rules to be applied. If null or undefined, no rules will be applied.
   * @return {void} This method does not return a value.
   */
  applySequencingRulesSettings(target, settings) {
    if (!settings) {
      return;
    }
    if (settings.preConditionRules) {
      for (const ruleSettings of settings.preConditionRules) {
        const rule = this.createSequencingRule(ruleSettings);
        target.addPreConditionRule(rule);
      }
    }
    if (settings.exitConditionRules) {
      for (const ruleSettings of settings.exitConditionRules) {
        const rule = this.createSequencingRule(ruleSettings);
        target.addExitConditionRule(rule);
      }
    }
    if (settings.postConditionRules) {
      for (const ruleSettings of settings.postConditionRules) {
        const rule = this.createSequencingRule(ruleSettings);
        target.addPostConditionRule(rule);
      }
    }
  }
  /**
   * Create a sequencing rule from settings
   * @param {SequencingRuleSettings} ruleSettings - The sequencing rule settings
   * @return {SequencingRule} - The created sequencing rule
   */
  createSequencingRule(ruleSettings) {
    const rule = new SequencingRule(ruleSettings.action, ruleSettings.conditionCombination);
    for (const conditionSettings of ruleSettings.conditions) {
      const condition = new RuleCondition(
        conditionSettings.condition,
        conditionSettings.operator,
        new Map(Object.entries(conditionSettings.parameters || {}))
      );
      if (conditionSettings.referencedObjective) {
        condition.referencedObjective = conditionSettings.referencedObjective;
      }
      rule.addCondition(condition);
    }
    return rule;
  }
  /**
   * Applies rollup rules settings to the specified target object.
   * This method processes the provided settings and adds the corresponding
   * rollup rules to the target.
   *
   * @param {RollupRules} target - The target object where rollup rules will be applied.
   * @param {RollupRulesSettings} settings - The settings containing the rollup rules to be applied.
   * @return {void} This method does not return a value.
   */
  applyRollupRulesSettings(target, settings) {
    if (!settings?.rules) {
      return;
    }
    for (const ruleSettings of settings.rules) {
      const rule = this.createRollupRule(ruleSettings);
      target.addRule(rule);
    }
  }
  /**
   * Create a rollup rule from settings
   * @param {RollupRuleSettings} ruleSettings - The rollup rule settings
   * @return {RollupRule} - The created rollup rule
   */
  createRollupRule(ruleSettings) {
    const rule = new RollupRule(
      ruleSettings.action,
      ruleSettings.consideration,
      ruleSettings.minimumCount,
      ruleSettings.minimumPercent,
      ruleSettings.conditionCombination
    );
    for (const conditionSettings of ruleSettings.conditions) {
      const condition = new RollupCondition(
        conditionSettings.condition,
        new Map(Object.entries(conditionSettings.parameters || {})),
        conditionSettings.operator
      );
      rule.addCondition(condition);
    }
    return rule;
  }
  /**
   * Sanitizes and processes a collection of sequencing settings. This involves ensuring that
   * the IDs are trimmed and non-empty, cloning objects deeply to ensure immutability,
   * and sanitizing each subset of sequencing configurations.
   *
   * @param {Record<string, SequencingCollectionSettings>} [collections] -
   *        A record of sequencing collection settings where keys are collection IDs
   *        and values are the associated configuration to be sanitized.
   *
   * @return {Record<string, SequencingCollectionSettings>}
   *         A sanitized record of sequencing collection settings, with processed and
   *         cloned settings for immutability and validity.
   */
  sanitizeSequencingCollections(collections) {
    if (!collections) {
      return {};
    }
    const sanitized = {};
    const entries = Array.isArray(collections) ? collections.map((collection) => [collection.id ?? "", collection]) : Object.entries(collections);
    for (const [id, collection] of entries) {
      const trimmedId = id.trim();
      if (!trimmedId) {
        continue;
      }
      const sanitizedCollection = {};
      const cloneObjective = (objective) => {
        if (!objective) {
          return void 0;
        }
        const cloned = { ...objective };
        if (objective.mapInfo) {
          cloned.mapInfo = objective.mapInfo.map((mapping) => ({ ...mapping }));
        }
        return cloned;
      };
      const primaryObjective = cloneObjective(collection.primaryObjective);
      if (primaryObjective) {
        sanitizedCollection.primaryObjective = primaryObjective;
      }
      if (collection.objectives) {
        sanitizedCollection.objectives = collection.objectives.map((objective) => cloneObjective(objective)).filter((objective) => objective !== void 0);
      }
      if (collection.sequencingControls) {
        sanitizedCollection.sequencingControls = { ...collection.sequencingControls };
      }
      if (collection.sequencingRules) {
        const ruleClone = (rule) => {
          const cloned = {
            action: rule.action,
            conditions: rule.conditions.map((condition) => {
              const clonedCondition = {
                condition: condition.condition
              };
              if (condition.operator !== void 0) {
                clonedCondition.operator = condition.operator;
              }
              if (condition.parameters) {
                clonedCondition.parameters = { ...condition.parameters };
              }
              if (condition.referencedObjective !== void 0) {
                clonedCondition.referencedObjective = condition.referencedObjective;
              }
              return clonedCondition;
            })
          };
          if (rule.conditionCombination !== void 0) {
            cloned.conditionCombination = rule.conditionCombination;
          }
          return cloned;
        };
        sanitizedCollection.sequencingRules = {};
        if (collection.sequencingRules.preConditionRules) {
          sanitizedCollection.sequencingRules.preConditionRules = collection.sequencingRules.preConditionRules.map(ruleClone);
        }
        if (collection.sequencingRules.exitConditionRules) {
          sanitizedCollection.sequencingRules.exitConditionRules = collection.sequencingRules.exitConditionRules.map(ruleClone);
        }
        if (collection.sequencingRules.postConditionRules) {
          sanitizedCollection.sequencingRules.postConditionRules = collection.sequencingRules.postConditionRules.map(ruleClone);
        }
      }
      if (collection.rollupRules) {
        sanitizedCollection.rollupRules = {
          rules: collection.rollupRules.rules?.map((rule) => {
            const clonedRule = {
              action: rule.action,
              conditions: rule.conditions.map((condition) => {
                const clonedCondition = {
                  condition: condition.condition
                };
                if (condition.parameters) {
                  clonedCondition.parameters = { ...condition.parameters };
                }
                if (condition.operator !== void 0) {
                  clonedCondition.operator = condition.operator;
                }
                return clonedCondition;
              })
            };
            if (rule.conditionCombination !== void 0) {
              clonedRule.conditionCombination = rule.conditionCombination;
            }
            if (rule.consideration !== void 0) {
              clonedRule.consideration = rule.consideration;
            }
            if (rule.minimumCount !== void 0) {
              clonedRule.minimumCount = rule.minimumCount;
            }
            if (rule.minimumPercent !== void 0) {
              clonedRule.minimumPercent = rule.minimumPercent;
            }
            return clonedRule;
          })
        };
      }
      if (collection.rollupConsiderations) {
        sanitizedCollection.rollupConsiderations = { ...collection.rollupConsiderations };
      }
      if (collection.selectionRandomizationState) {
        sanitizedCollection.selectionRandomizationState = this.cloneSelectionRandomizationState(
          collection.selectionRandomizationState
        );
      }
      if (collection.hideLmsUi) {
        sanitizedCollection.hideLmsUi = this.sanitizeHideLmsUi(collection.hideLmsUi);
      }
      if (collection.auxiliaryResources) {
        sanitizedCollection.auxiliaryResources = this.sanitizeAuxiliaryResources(
          collection.auxiliaryResources
        );
      }
      sanitized[trimmedId] = sanitizedCollection;
    }
    return sanitized;
  }
  /**
   * Normalizes the provided collection references into an array of unique, trimmed strings.
   * Removes duplicates and trims whitespace from each reference.
   *
   * @param {string | string[]} [refs] - A single reference string or an array of reference strings to be normalized.
   *                                      If not provided, defaults to an empty array.
   * @return {string[]} An array of unique and trimmed strings representing normalized collection references.
   */
  normalizeCollectionRefs(refs) {
    if (!refs) {
      return [];
    }
    const raw = Array.isArray(refs) ? refs : [refs];
    const seen = /* @__PURE__ */ new Set();
    const result = [];
    for (const ref of raw) {
      const trimmed = ref.trim();
      if (!trimmed || seen.has(trimmed)) {
        continue;
      }
      seen.add(trimmed);
      result.push(trimmed);
    }
    return result;
  }
  /**
   * Applies the sequencing configuration from the given collection to the specified activity.
   *
   * @param {Activity} activity - The activity to which the sequencing collection settings will be applied.
   * @param {SequencingCollectionSettings} collection - The collection of sequencing settings to apply to the activity.
   * @param {SelectionRandomizationStateSettings[]} selectionStates - The list of selection randomization state objects, which may be modified during this process.
   * @return {void} This method does not return a value.
   */
  applySequencingCollection(activity, collection, selectionStates, inlineSequencingRules = false) {
    if (!collection) {
      return;
    }
    if (collection.sequencingControls) {
      this.applySequencingControlsSettings(
        activity.sequencingControls,
        collection.sequencingControls
      );
    }
    if (collection.sequencingRules && !inlineSequencingRules) {
      this.applySequencingRulesSettings(activity.sequencingRules, collection.sequencingRules);
    }
    if (collection.rollupRules) {
      this.applyRollupRulesSettings(activity.rollupRules, collection.rollupRules);
    }
    if (collection.rollupConsiderations) {
      activity.applyRollupConsiderations(collection.rollupConsiderations);
    }
    if (collection.hideLmsUi) {
      const merged = this.mergeHideLmsUi(activity.hideLmsUi, collection.hideLmsUi);
      if (merged.length > 0) {
        activity.hideLmsUi = merged;
      }
    }
    if (collection.auxiliaryResources) {
      const sanitizedAux = this.sanitizeAuxiliaryResources(collection.auxiliaryResources);
      if (sanitizedAux.length > 0) {
        activity.auxiliaryResources = this.mergeAuxiliaryResources(
          activity.auxiliaryResources,
          sanitizedAux
        );
      }
    }
    if (collection.selectionRandomizationState) {
      selectionStates.push(
        this.cloneSelectionRandomizationState(collection.selectionRandomizationState)
      );
    }
  }
  /**
   * Filters and sanitizes a list of items by removing duplicates and ensuring
   * only valid items are included according to a predefined set of valid tokens.
   *
   * @param {HideLmsUiItem[] | undefined} items - The list of items to be sanitized.
   * Can be undefined, in which case an empty array is returned.
   * @return {HideLmsUiItem[]} The sanitized list of unique and valid items.
   */
  sanitizeHideLmsUi(items) {
    if (!items) {
      return [];
    }
    const valid = new Set(HIDE_LMS_UI_TOKENS);
    const seen = /* @__PURE__ */ new Set();
    const sanitized = [];
    for (const item of items) {
      if (valid.has(item) && !seen.has(item)) {
        seen.add(item);
        sanitized.push(item);
      }
    }
    return sanitized;
  }
  /**
   * Merges the current array of HideLmsUiItem objects with an optional additional array,
   * and sanitizes the combined result.
   *
   * @param {HideLmsUiItem[]} current - The current array of HideLmsUiItem objects.
   * @param {HideLmsUiItem[]} [additional] - An optional array of additional HideLmsUiItem objects to merge.
   * @return {HideLmsUiItem[]} The sanitized merged array of HideLmsUiItem objects.
   */
  mergeHideLmsUi(current, additional) {
    if (!additional || additional.length === 0) {
      return current;
    }
    return this.sanitizeHideLmsUi([...current, ...additional]);
  }
  /**
   * Sanitizes and filters the given auxiliary resources by removing duplicates,
   * trimming unnecessary whitespace, and ensuring valid data integrity.
   *
   * @param {AuxiliaryResourceSettings[]} [resources] - An optional array of auxiliary resource settings
   *     that include details such as resource ID and purpose.
   * @return {AuxiliaryResource[]} - A sanitized array of auxiliary resources, each containing
   *     valid resource IDs and purposes, with duplicates and invalid entries removed.
   */
  sanitizeAuxiliaryResources(resources) {
    if (!resources) {
      return [];
    }
    const seen = /* @__PURE__ */ new Set();
    const sanitized = [];
    for (const resource of resources) {
      if (!resource) continue;
      if (!resource.resourceId || typeof resource.resourceId !== "string") continue;
      if (!resource.purpose || typeof resource.purpose !== "string") continue;
      const resourceId = resource.resourceId.trim();
      const purpose = resource.purpose.trim();
      if (!resourceId || !purpose) continue;
      const key = `${resourceId}::${purpose}`;
      if (!seen.has(key)) {
        seen.add(key);
        sanitized.push({ resourceId, purpose });
      }
    }
    return sanitized;
  }
  /**
   * Merges two arrays of auxiliary resources, removing duplicates based on their resource identifiers.
   *
   * @param {AuxiliaryResource[] | undefined} existing - The existing array of auxiliary resources. This can be undefined.
   * @param {AuxiliaryResource[] | undefined} additions - The array of new auxiliary resources to add. This can be undefined.
   * @return {AuxiliaryResource[]} A new array containing unique auxiliary resources from both input arrays, filtered by their resource identifiers.
   */
  mergeAuxiliaryResources(existing, additions) {
    const merged = [];
    const seen = /* @__PURE__ */ new Set();
    for (const resource of [...existing ?? [], ...additions ?? []]) {
      if (!resource) {
        continue;
      }
      const resourceId = resource.resourceId;
      if (!resourceId || seen.has(resourceId)) {
        continue;
      }
      seen.add(resourceId);
      merged.push({ resourceId, purpose: resource.purpose });
    }
    return merged;
  }
  /**
   * Clones the given SelectionRandomizationStateSettings object, creating a new object with identical properties.
   *
   * @param {SelectionRandomizationStateSettings} state - The SelectionRandomizationStateSettings object to be cloned.
   * @return {SelectionRandomizationStateSettings} A new instance of SelectionRandomizationStateSettings with the same properties as the input object.
   */
  cloneSelectionRandomizationState(state) {
    const clone = {};
    if (state.childOrder) {
      clone.childOrder = [...state.childOrder];
    }
    if (state.selectedChildIds) {
      clone.selectedChildIds = [...state.selectedChildIds];
    }
    if (state.hiddenFromChoiceChildIds) {
      clone.hiddenFromChoiceChildIds = [...state.hiddenFromChoiceChildIds];
    }
    if (state.selectionCountStatus !== void 0) {
      clone.selectionCountStatus = state.selectionCountStatus;
    }
    if (state.reorderChildren !== void 0) {
      clone.reorderChildren = state.reorderChildren;
    }
    return clone;
  }
  /**
   * Applies the selection randomization state to the given activity by updating its sequencing controls
   * and configuring visibility, availability, and order of its child elements.
   *
   * @param {Activity} activity - The activity to which the selection randomization state is applied.
   * @param {SelectionRandomizationStateSettings} state - The settings object defining the selection
   * randomization state, including properties for selection count status, child order, reorder controls,
   * selected child IDs, and hidden child IDs.
   * @return {void} This method does not return a value.
   */
  applySelectionRandomizationState(activity, state) {
    const sequencingControls = activity.sequencingControls;
    if (state.selectionCountStatus !== void 0) {
      sequencingControls.selectionCountStatus = state.selectionCountStatus;
    }
    if (state.reorderChildren !== void 0) {
      sequencingControls.reorderChildren = state.reorderChildren;
    }
    const selectedSet = state.selectedChildIds ? new Set(state.selectedChildIds) : null;
    const hiddenSet = state.hiddenFromChoiceChildIds ? new Set(state.hiddenFromChoiceChildIds) : null;
    if (state.childOrder && state.childOrder.length > 0) {
      activity.setChildOrder(state.childOrder);
    }
    let selectionTouched = false;
    if (selectedSet || hiddenSet) {
      for (const child of activity.children) {
        if (selectedSet) {
          const isSelected = selectedSet.has(child.id);
          child.isAvailable = isSelected;
          if (!hiddenSet) {
            child.isHiddenFromChoice = !isSelected;
          }
          selectionTouched = true;
        }
        if (hiddenSet) {
          child.isHiddenFromChoice = hiddenSet.has(child.id);
          selectionTouched = true;
        }
      }
    }
    const shouldSetProcessedChildren = selectionTouched || !!selectedSet || state.selectionCountStatus !== void 0 || state.reorderChildren !== void 0 || state.childOrder && state.childOrder.length > 0;
    if (shouldSetProcessedChildren) {
      activity.setProcessedChildren(activity.children.filter((child) => child.isAvailable));
    }
  }
}

class ActivityTreeBuilder {
  sequencingCollections;
  sequencingConfigBuilder;
  constructor(collections, sequencingConfigBuilder) {
    this.sequencingCollections = collections || {};
    this.sequencingConfigBuilder = sequencingConfigBuilder || new SequencingConfigurationBuilder();
  }
  /**
   * Updates the sequencing collections
   * @param {Record<string, SequencingCollectionSettings>} collections - The new collections
   */
  setSequencingCollections(collections) {
    this.sequencingCollections = collections;
  }
  /**
   * Create an activity from settings
   * @param {ActivitySettings} activitySettings - The activity settings
   * @return {Activity} - The created activity
   */
  createActivity(activitySettings) {
    const activity = new Activity(activitySettings.id, activitySettings.title);
    const selectionStates = [];
    const collectionRefs = this.sequencingConfigBuilder.normalizeCollectionRefs(
      activitySettings.sequencingCollectionRefs ?? activitySettings.sequencingIdRef
    );
    const objectiveSettings = /* @__PURE__ */ new Map();
    let primaryObjectiveId = null;
    const mergeObjectiveSettings = (incoming, isPrimary) => {
      const objectiveId = incoming?.objectiveID ?? incoming?.id;
      if (!incoming || !objectiveId) {
        return;
      }
      const existing = objectiveSettings.get(objectiveId);
      objectiveSettings.set(objectiveId, {
        ...existing,
        ...incoming,
        objectiveID: objectiveId,
        mapInfo: [...existing?.mapInfo ?? [], ...incoming.mapInfo ?? []]
      });
      if (isPrimary) {
        primaryObjectiveId = objectiveId;
      }
    };
    for (const ref of collectionRefs) {
      const collection = this.sequencingCollections[ref];
      if (collection) {
        this.sequencingConfigBuilder.applySequencingCollection(
          activity,
          collection,
          selectionStates,
          activitySettings.sequencingRules !== void 0
        );
        mergeObjectiveSettings(collection.primaryObjective, true);
        for (const objective of collection.objectives ?? []) {
          mergeObjectiveSettings(objective, objective.isPrimary === true);
        }
      }
    }
    if (activitySettings.isVisible !== void 0) {
      activity.isVisible = activitySettings.isVisible;
    }
    if (activitySettings.isActive !== void 0) {
      activity.isActive = activitySettings.isActive;
    }
    if (activitySettings.isSuspended !== void 0) {
      activity.isSuspended = activitySettings.isSuspended;
    }
    if (activitySettings.isCompleted !== void 0) {
      activity.isCompleted = activitySettings.isCompleted;
    }
    if (activitySettings.isHiddenFromChoice !== void 0) {
      activity.isHiddenFromChoice = activitySettings.isHiddenFromChoice;
    }
    if (activitySettings.isAvailable !== void 0) {
      activity.isAvailable = activitySettings.isAvailable;
    }
    if (activitySettings.attemptLimit !== void 0) {
      activity.attemptLimit = activitySettings.attemptLimit;
    }
    if (activitySettings.attemptAbsoluteDurationLimit !== void 0) {
      activity.attemptAbsoluteDurationLimit = activitySettings.attemptAbsoluteDurationLimit;
    }
    if (activitySettings.activityAbsoluteDurationLimit !== void 0) {
      activity.activityAbsoluteDurationLimit = activitySettings.activityAbsoluteDurationLimit;
    }
    if (activitySettings.timeLimitAction !== void 0) {
      activity.timeLimitAction = activitySettings.timeLimitAction;
    }
    if (activitySettings.timeLimitDuration !== void 0) {
      activity.timeLimitDuration = activitySettings.timeLimitDuration;
    }
    if (activitySettings.beginTimeLimit !== void 0) {
      activity.beginTimeLimit = activitySettings.beginTimeLimit;
    }
    if (activitySettings.endTimeLimit !== void 0) {
      activity.endTimeLimit = activitySettings.endTimeLimit;
    }
    mergeObjectiveSettings(activitySettings.primaryObjective, true);
    for (const objective of activitySettings.objectives ?? []) {
      mergeObjectiveSettings(objective, objective.isPrimary === true);
    }
    if (primaryObjectiveId) {
      const primarySettings = objectiveSettings.get(primaryObjectiveId);
      if (primarySettings) {
        const primaryObjective = this.createActivityObjectiveFromSettings(primarySettings, true);
        activity.primaryObjective = primaryObjective;
        if (primaryObjective.minNormalizedMeasure !== null) {
          activity.scaledPassingScore = primaryObjective.minNormalizedMeasure;
        }
      }
    }
    for (const [objectiveId, settings] of objectiveSettings) {
      if (objectiveId !== primaryObjectiveId) {
        activity.addObjective(this.createActivityObjectiveFromSettings(settings, false));
      }
    }
    if (activitySettings.sequencingControls) {
      this.sequencingConfigBuilder.applySequencingControlsSettings(
        activity.sequencingControls,
        activitySettings.sequencingControls
      );
    }
    if (activitySettings.deliveryControls) {
      this.sequencingConfigBuilder.applySequencingControlsSettings(
        activity.sequencingControls,
        activitySettings.deliveryControls
      );
    }
    if (activitySettings.sequencingRules) {
      this.sequencingConfigBuilder.applySequencingRulesSettings(
        activity.sequencingRules,
        activitySettings.sequencingRules
      );
    }
    if (activitySettings.rollupRules) {
      this.sequencingConfigBuilder.applyRollupRulesSettings(
        activity.rollupRules,
        activitySettings.rollupRules
      );
    }
    if (activitySettings.rollupConsiderations) {
      activity.applyRollupConsiderations(activitySettings.rollupConsiderations);
    }
    if (activitySettings.completionThreshold) {
      const threshold = activitySettings.completionThreshold;
      if (threshold.completedByMeasure !== void 0) {
        activity.completedByMeasure = threshold.completedByMeasure;
      }
      if (threshold.minProgressMeasure !== void 0) {
        activity.minProgressMeasure = threshold.minProgressMeasure;
      }
      if (activity.completedByMeasure) {
        activity.completionThreshold = activity.minProgressMeasure.toString();
      }
      if (threshold.progressWeight !== void 0) {
        activity.progressWeight = threshold.progressWeight;
      }
    }
    if (activitySettings.hideLmsUi) {
      const mergedHide = this.sequencingConfigBuilder.mergeHideLmsUi(
        activity.hideLmsUi,
        activitySettings.hideLmsUi
      );
      if (mergedHide.length > 0) {
        activity.hideLmsUi = mergedHide;
      }
    }
    if (activitySettings.auxiliaryResources) {
      const sanitizedAux = this.sequencingConfigBuilder.sanitizeAuxiliaryResources(
        activitySettings.auxiliaryResources
      );
      if (sanitizedAux.length > 0) {
        activity.auxiliaryResources = this.sequencingConfigBuilder.mergeAuxiliaryResources(
          activity.auxiliaryResources,
          sanitizedAux
        );
      }
    }
    if (activitySettings.sharedDataMaps) {
      activity.sharedDataMaps = activitySettings.sharedDataMaps.map((map) => ({
        targetID: map.targetID,
        readSharedData: map.readSharedData ?? true,
        writeSharedData: map.writeSharedData ?? false
      }));
    }
    if (activitySettings.children) {
      for (const childSettings of activitySettings.children) {
        const childActivity = this.createActivity(childSettings);
        activity.addChild(childActivity);
      }
    }
    if (activitySettings.selectionRandomizationState) {
      selectionStates.push(
        this.sequencingConfigBuilder.cloneSelectionRandomizationState(
          activitySettings.selectionRandomizationState
        )
      );
    }
    for (const state of selectionStates) {
      this.sequencingConfigBuilder.applySelectionRandomizationState(activity, state);
    }
    return activity;
  }
  /**
   * Extract all activity IDs from an activity and its children
   * @param {Activity} activity - The activity to extract IDs from
   * @return {string[]} - Array of activity IDs
   */
  extractActivityIds(activity) {
    const ids = [activity.id];
    for (const child of activity.children) {
      ids.push(...this.extractActivityIds(child));
    }
    return ids;
  }
  /**
   * Create an activity objective from settings
   * @param {ObjectiveSettings} objectiveSettings - The objective settings
   * @param {boolean} isPrimary - Whether this is a primary objective
   * @return {ActivityObjective} - The created objective
   */
  createActivityObjectiveFromSettings(objectiveSettings, isPrimary) {
    const mapInfo = (objectiveSettings.mapInfo || []).map((info) => ({
      targetObjectiveID: info.targetObjectiveID,
      readSatisfiedStatus: info.readSatisfiedStatus ?? true,
      readNormalizedMeasure: info.readNormalizedMeasure ?? true,
      writeSatisfiedStatus: info.writeSatisfiedStatus ?? false,
      writeNormalizedMeasure: info.writeNormalizedMeasure ?? false,
      readCompletionStatus: info.readCompletionStatus ?? true,
      writeCompletionStatus: info.writeCompletionStatus ?? false,
      readProgressMeasure: info.readProgressMeasure ?? true,
      writeProgressMeasure: info.writeProgressMeasure ?? false,
      readRawScore: info.readRawScore ?? true,
      writeRawScore: info.writeRawScore ?? false,
      readMinScore: info.readMinScore ?? true,
      writeMinScore: info.writeMinScore ?? false,
      readMaxScore: info.readMaxScore ?? true,
      writeMaxScore: info.writeMaxScore ?? false,
      updateAttemptData: info.updateAttemptData ?? false
    }));
    return new ActivityObjective(objectiveSettings.objectiveID, {
      description: objectiveSettings.description ?? null,
      satisfiedByMeasure: objectiveSettings.satisfiedByMeasure ?? false,
      minNormalizedMeasure: objectiveSettings.minNormalizedMeasure ?? null,
      mapInfo,
      isPrimary
    });
  }
}

class GlobalObjectiveManager {
  _globalObjectives = [];
  context;
  hostDeclaredGlobalObjectiveIds;
  constructor(context) {
    this.context = context;
    this.hostDeclaredGlobalObjectiveIds = new Set(context.hostDeclaredGlobalObjectiveIds);
  }
  /**
   * Get global objectives array
   *
   * Global objectives persist across SCO transitions and are used for cross-activity
   * objective tracking via mapInfo (SCORM 2004 SN Book SB.2.4).
   *
   * @return {CMIObjectivesObject[]} Array of global objective objects
   */
  get globalObjectives() {
    return this._globalObjectives;
  }
  /**
   * Set global objectives array (for deserialization)
   * @param {CMIObjectivesObject[]} objectives - Array of objectives to set
   */
  set globalObjectives(objectives) {
    this._globalObjectives = objectives;
  }
  /**
   * Update the sequencing service reference
   * @param {SequencingService | null} service - The sequencing service instance
   */
  updateSequencingService(service) {
    this.context.sequencingService = service;
  }
  /**
   * Return whether the host explicitly exposed an objective as a directly writable extension row.
   *
   * Manifest map targets are internal sequencing state. A same-named local cmi.objectives row must
   * still write only through that activity objective's mapInfo.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17 / SN 3.10.3 - local run-time objectives
   *   access global objective state through objective maps
   */
  isHostDeclaredGlobalObjectiveId(objectiveId) {
    return this.hostDeclaredGlobalObjectiveIds.has(objectiveId);
  }
  /**
   * Syncs global objective IDs from the sequencing service's globalObjectiveMap
   * to settings.globalObjectiveIds. This ensures that objectives referenced via
   * mapInfo in the activity tree are recognized as global objectives when
   * setCMIValue is called.
   *
   * Per SCORM 2004 SN Book SB.2.4, global objectives must persist across SCO
   * transitions and be available for cross-activity objective tracking.
   */
  syncGlobalObjectiveIdsFromSequencing() {
    if (!this.context.sequencingService) {
      return;
    }
    const overallProcess = this.context.sequencingService.getOverallSequencingProcess();
    if (!overallProcess) {
      return;
    }
    const globalObjectiveMap = overallProcess.getGlobalObjectiveMap();
    if (!globalObjectiveMap || globalObjectiveMap.size === 0) {
      return;
    }
    const globalIds = Array.from(globalObjectiveMap.keys());
    const settings = this.context.getSettings();
    const existingIds = settings.globalObjectiveIds || [];
    const mergedIds = Array.from(new Set(existingIds.concat(globalIds)));
    settings.globalObjectiveIds = mergedIds;
  }
  /**
   * Restores global objectives from _globalObjectives to cmi.objectives
   * This is called after Initialize to ensure global objectives are accessible
   * to the content via cmi.objectives.n.id, cmi.objectives.n.success_status, etc.
   *
   * Per SCORM 2004 SN Book SB.2.4, global objectives must persist across SCO
   * transitions and be accessible to content via the CMI data model.
   */
  restoreGlobalObjectivesToCMI() {
    if (this._globalObjectives.length === 0) {
      return;
    }
    const hasCurrentSequencingActivity = Boolean(this.context.sequencing?.getCurrentActivity());
    for (let i = 0; i < this._globalObjectives.length; i++) {
      const globalObj = this._globalObjectives[i];
      if (!globalObj || !globalObj.id) {
        continue;
      }
      if (hasCurrentSequencingActivity && !this.hostDeclaredGlobalObjectiveIds.has(globalObj.id)) {
        continue;
      }
      const existingObjective = this.context.cmi.objectives.findObjectiveById(globalObj.id);
      if (existingObjective) {
        continue;
      }
      const index = this.context.cmi.objectives.childArray.length;
      this.context.commonSetCMIValue(
        "RestoreGlobalObjective",
        true,
        `cmi.objectives.${index}.id`,
        globalObj.id
      );
      if (globalObj.success_status && globalObj.success_status !== "unknown") {
        this.context.commonSetCMIValue(
          "RestoreGlobalObjective",
          true,
          `cmi.objectives.${index}.success_status`,
          globalObj.success_status
        );
      }
      if (globalObj.completion_status && globalObj.completion_status !== "unknown") {
        this.context.commonSetCMIValue(
          "RestoreGlobalObjective",
          true,
          `cmi.objectives.${index}.completion_status`,
          globalObj.completion_status
        );
      }
      if (globalObj.score.scaled !== "" && globalObj.score.scaled !== null) {
        this.context.commonSetCMIValue(
          "RestoreGlobalObjective",
          true,
          `cmi.objectives.${index}.score.scaled`,
          globalObj.score.scaled
        );
      }
      if (globalObj.score.raw !== "" && globalObj.score.raw !== null) {
        this.context.commonSetCMIValue(
          "RestoreGlobalObjective",
          true,
          `cmi.objectives.${index}.score.raw`,
          globalObj.score.raw
        );
      }
      if (globalObj.score.min !== "" && globalObj.score.min !== null) {
        this.context.commonSetCMIValue(
          "RestoreGlobalObjective",
          true,
          `cmi.objectives.${index}.score.min`,
          globalObj.score.min
        );
      }
      if (globalObj.score.max !== "" && globalObj.score.max !== null) {
        this.context.commonSetCMIValue(
          "RestoreGlobalObjective",
          true,
          `cmi.objectives.${index}.score.max`,
          globalObj.score.max
        );
      }
      if (globalObj.progress_measure !== "" && globalObj.progress_measure !== null) {
        this.context.commonSetCMIValue(
          "RestoreGlobalObjective",
          true,
          `cmi.objectives.${index}.progress_measure`,
          globalObj.progress_measure
        );
      }
      if (globalObj.description !== "") {
        this.context.commonSetCMIValue(
          "RestoreGlobalObjective",
          true,
          `cmi.objectives.${index}.description`,
          globalObj.description
        );
      }
    }
  }
  /**
   * Updates the global objective map in the sequencing service from CMI objective data.
   *
   * This method synchronizes global objectives between:
   * - _globalObjectives array (persists across SCO transitions)
   * - Sequencing service global objective map (used for sequencing decisions)
   *
   * When a SCO writes to a global objective via SetValue, this method ensures
   * the sequencing service is updated so that sequencing rules can evaluate
   * the objective status correctly.
   *
   * According to SCORM 2004 SN Book SB.2.4, global objectives must be synchronized
   * across all activities that reference them via mapInfo.
   *
   * @param {string} objectiveId - The global objective ID
   * @param {CMIObjectivesObject} objective - The CMI objective object with updated values
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - global objectives synchronize CMI objective data
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score fields synchronize independently
   */
  updateGlobalObjectiveFromCMI(objectiveId, objective) {
    if (!objectiveId || !this.context.sequencingService) {
      return;
    }
    const overallProcess = this.context.sequencingService.getOverallSequencingProcess();
    if (!overallProcess) {
      return;
    }
    const map = overallProcess.getGlobalObjectiveMap();
    if (!map.has(objectiveId)) {
      const fallbackEntry = this.buildObjectiveMapEntryFromCMI(objective);
      overallProcess.updateGlobalObjective(objectiveId, fallbackEntry);
      return;
    }
    const updatePayload = {};
    if (objective.success_status && objective.success_status !== SuccessStatus.UNKNOWN) {
      updatePayload.satisfiedStatus = objective.success_status === SuccessStatus.PASSED;
      updatePayload.satisfiedStatusKnown = true;
    }
    const normalizedMeasure = this.parseObjectiveNumber(objective.score?.scaled);
    if (normalizedMeasure !== null) {
      updatePayload.normalizedMeasure = normalizedMeasure;
      updatePayload.normalizedMeasureKnown = true;
    }
    if (objective.score?.raw !== void 0 && objective.score.raw !== "") {
      updatePayload.rawScore = objective.score.raw;
      updatePayload.rawScoreKnown = true;
    }
    if (objective.score?.min !== void 0 && objective.score.min !== "") {
      updatePayload.minScore = objective.score.min;
      updatePayload.minScoreKnown = true;
    }
    if (objective.score?.max !== void 0 && objective.score.max !== "") {
      updatePayload.maxScore = objective.score.max;
      updatePayload.maxScoreKnown = true;
    }
    const progressMeasure = this.parseObjectiveNumber(objective.progress_measure);
    if (progressMeasure !== null) {
      updatePayload.progressMeasure = progressMeasure;
      updatePayload.progressMeasureKnown = true;
    }
    if (objective.completion_status && objective.completion_status !== CompletionStatus.UNKNOWN) {
      updatePayload.completionStatus = objective.completion_status;
      updatePayload.completionStatusKnown = true;
    }
    if (Object.keys(updatePayload).length === 0) {
      return;
    }
    overallProcess.updateGlobalObjective(objectiveId, updatePayload);
  }
  /**
   * Builds a map entry from the given CMI objectives object to a standardized GlobalObjectiveMapEntry.
   *
   * @param {CMIObjectivesObject} objective - The CMI objectives object containing data about a specific learning objective.
   * @return {GlobalObjectiveMapEntry} An object containing mapped properties and their values based on the provided objective.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - global objective map entries capture objective state
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score entries carry per-field known flags
   */
  buildObjectiveMapEntryFromCMI(objective) {
    const entry = {
      id: objective.id,
      satisfiedStatusKnown: false,
      normalizedMeasureKnown: false,
      rawScore: "",
      rawScoreKnown: false,
      minScore: "",
      minScoreKnown: false,
      maxScore: "",
      maxScoreKnown: false,
      progressMeasureKnown: false,
      completionStatusKnown: false,
      readSatisfiedStatus: true,
      writeSatisfiedStatus: true,
      readNormalizedMeasure: true,
      writeNormalizedMeasure: true,
      readCompletionStatus: true,
      writeCompletionStatus: true,
      readProgressMeasure: true,
      writeProgressMeasure: true,
      readRawScore: true,
      writeRawScore: true,
      readMinScore: true,
      writeMinScore: true,
      readMaxScore: true,
      writeMaxScore: true
    };
    if (objective.success_status && objective.success_status !== SuccessStatus.UNKNOWN) {
      entry.satisfiedStatus = objective.success_status === SuccessStatus.PASSED;
      entry.satisfiedStatusKnown = true;
    }
    const normalizedMeasure = this.parseObjectiveNumber(objective.score?.scaled);
    if (normalizedMeasure !== null) {
      entry.normalizedMeasure = normalizedMeasure;
      entry.normalizedMeasureKnown = true;
    }
    if (objective.score?.raw !== void 0 && objective.score.raw !== "") {
      entry.rawScore = objective.score.raw;
      entry.rawScoreKnown = true;
    }
    if (objective.score?.min !== void 0 && objective.score.min !== "") {
      entry.minScore = objective.score.min;
      entry.minScoreKnown = true;
    }
    if (objective.score?.max !== void 0 && objective.score.max !== "") {
      entry.maxScore = objective.score.max;
      entry.maxScoreKnown = true;
    }
    const progressMeasure = this.parseObjectiveNumber(objective.progress_measure);
    if (progressMeasure !== null) {
      entry.progressMeasure = progressMeasure;
      entry.progressMeasureKnown = true;
    }
    if (objective.completion_status && objective.completion_status !== CompletionStatus.UNKNOWN) {
      entry.completionStatus = objective.completion_status;
      entry.completionStatusKnown = true;
    }
    return entry;
  }
  /**
   * Constructs an array of `CMIObjectivesObject` instances from a given snapshot map.
   *
   * @param {Record<string, GlobalObjectiveMapEntry>} snapshot - A map where each entry represents objective data
   *                                         with various properties that may include
   *                                         satisfied status, progress measure, completion status, etc.
   * @return {CMIObjectivesObject[]} An array of `CMIObjectivesObject` instances built
   *                                  from the provided snapshot map. Returns an empty array
   *                                  if the snapshot is invalid or no valid objectives can be created.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - global objective snapshots restore CMI objective state
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score known fields restore independently
   */
  buildCMIObjectivesFromMap(snapshot) {
    const objectives = [];
    if (!snapshot || typeof snapshot !== "object") {
      return objectives;
    }
    for (const [objectiveId, entry] of Object.entries(snapshot)) {
      if (!entry || typeof entry !== "object") {
        continue;
      }
      const objective = new CMIObjectivesObject();
      objective.id = entry.id ?? objectiveId;
      if (entry.satisfiedStatusKnown === true) {
        objective.success_status = entry.satisfiedStatus ? SuccessStatus.PASSED : SuccessStatus.FAILED;
      }
      const normalizedMeasure = this.parseObjectiveNumber(entry.normalizedMeasure);
      if (entry.normalizedMeasureKnown === true && normalizedMeasure !== null) {
        objective.score.scaled = String(normalizedMeasure);
      }
      const rawScore = entry.rawScore ?? "";
      if (entry.rawScoreKnown === true && rawScore !== "") {
        objective.score.raw = String(rawScore);
      }
      const minScore = entry.minScore ?? "";
      if (entry.minScoreKnown === true && minScore !== "") {
        objective.score.min = String(minScore);
      }
      const maxScore = entry.maxScore ?? "";
      if (entry.maxScoreKnown === true && maxScore !== "") {
        objective.score.max = String(maxScore);
      }
      const progressMeasure = this.parseObjectiveNumber(entry.progressMeasure);
      if (entry.progressMeasureKnown === true && progressMeasure !== null) {
        objective.progress_measure = String(progressMeasure);
      }
      if (entry.completionStatusKnown === true && typeof entry.completionStatus === "string") {
        objective.completion_status = entry.completionStatus;
      }
      objectives.push(objective);
    }
    return objectives;
  }
  /**
   * Constructs a `CMIObjectivesObject` instance from the provided JSON data.
   *
   * @param {any} data - The JSON data used to populate the `CMIObjectivesObject`. If the input is invalid or missing, an empty `CMIObjectivesObject` instance is returned.
   * @return {CMIObjectivesObject} A populated `CMIObjectivesObject` instance based on the input data. Returns a default object if the input does not contain valid fields.
   */
  buildCMIObjectiveFromJSON(data) {
    const objective = new CMIObjectivesObject();
    if (!data || typeof data !== "object") {
      return objective;
    }
    if (typeof data.id === "string") {
      objective.id = data.id;
    }
    if (typeof data.success_status === "string") {
      objective.success_status = data.success_status;
    }
    if (typeof data.completion_status === "string") {
      objective.completion_status = data.completion_status;
    }
    if (typeof data.progress_measure === "string" && data.progress_measure !== "") {
      objective.progress_measure = data.progress_measure;
    }
    if (typeof data.description === "string") {
      objective.description = data.description;
    }
    const score = data.score;
    if (score && typeof score === "object") {
      if (typeof score.scaled === "string" && score.scaled !== "") {
        objective.score.scaled = score.scaled;
      } else if (typeof score.scaled === "number" && Number.isFinite(score.scaled)) {
        objective.score.scaled = String(score.scaled);
      }
      if (typeof score.raw === "string" && score.raw !== "") {
        objective.score.raw = score.raw;
      } else if (typeof score.raw === "number" && Number.isFinite(score.raw)) {
        objective.score.raw = String(score.raw);
      }
      if (typeof score.min === "string" && score.min !== "") {
        objective.score.min = score.min;
      } else if (typeof score.min === "number" && Number.isFinite(score.min)) {
        objective.score.min = String(score.min);
      }
      if (typeof score.max === "string" && score.max !== "") {
        objective.score.max = score.max;
      } else if (typeof score.max === "number" && Number.isFinite(score.max)) {
        objective.score.max = String(score.max);
      }
    }
    return objective;
  }
  /**
   * Captures the global objective snapshot by collecting data from the provided overall process
   * or the internally managed sequencing service if no process is provided.
   *
   * @param {OverallSequencingProcess | null} [overallProcess] - An optional parameter representing the overall sequencing process. If not provided, it attempts to use the internal sequencing service.
   * @return {Record<string, GlobalObjectiveMapEntry>} A record containing the snapshot of the global objectives, with each objective's identifier as the key and its corresponding data as the value.
   */
  captureGlobalObjectiveSnapshot(overallProcess) {
    const snapshot = {};
    const process = overallProcess ?? this.context.sequencingService?.getOverallSequencingProcess() ?? null;
    if (process) {
      const processSnapshot = process.getGlobalObjectiveMapSnapshot();
      for (const [id, data] of Object.entries(processSnapshot)) {
        snapshot[id] = { ...data };
      }
    }
    for (const objective of this._globalObjectives) {
      if (!objective.id || snapshot[objective.id]) {
        continue;
      }
      snapshot[objective.id] = this.buildObjectiveMapEntryFromCMI(objective);
    }
    return snapshot;
  }
  /**
   * Merge an LMS-provided global-objective snapshot into the manifest-created objective map.
   * Existing map entries retain their mapInfo permissions while persisted tracking values replace
   * the corresponding defaults.
   *
   * @param {Record<string, GlobalObjectiveMapEntry>} snapshot - Persisted global objective state
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - mapped global objective state is available to read maps
   */
  restoreGlobalObjectiveSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object") {
      return;
    }
    const process = this.context.sequencingService?.getOverallSequencingProcess() ?? null;
    if (process) {
      for (const [objectiveId, objectiveData] of Object.entries(snapshot)) {
        if (!objectiveId || !objectiveData || typeof objectiveData !== "object") {
          continue;
        }
        process.updateGlobalObjective(objectiveId, {
          ...objectiveData,
          id: objectiveData.id ?? objectiveId
        });
      }
      process.synchronizeGlobalObjectives();
    }
    this._globalObjectives = this.buildCMIObjectivesFromMap(snapshot);
  }
  /**
   * Parses the given value into a finite number if possible, otherwise returns null.
   *
   * @param {any} value - The input value to be parsed into a number.
   * @return {number | null} The parsed finite number if the input is valid, otherwise null.
   */
  parseObjectiveNumber(value) {
    if (value === null || value === void 0) {
      return null;
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    const parsed = parseFloat(String(value));
    return Number.isFinite(parsed) ? parsed : null;
  }
  /**
   * Synchronize CMI runtime data to the current sequencing activity
   * When cmi.success_status or cmi.completion_status are set, update the
   * current activity's primary objective accordingly
   *
   * @param {CompletionStatus} completionStatus
   * @param {SuccessStatus} successStatus
   * @param {ScoreObject} scoreObject
   *
   * @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - CMI score data updates the current primary objective
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score data is available for write maps
   */
  syncCmiToSequencingActivity(completionStatus, successStatus, scoreObject) {
    if (!this.context.sequencing) {
      return;
    }
    const currentActivity = this.context.sequencing.getCurrentActivity();
    if (!currentActivity || !currentActivity.primaryObjective) {
      return;
    }
    const primaryObjective = currentActivity.primaryObjective;
    const satisfiedByMeasure = primaryObjective.satisfiedByMeasure === true;
    if (!satisfiedByMeasure && successStatus !== SuccessStatus.UNKNOWN) {
      primaryObjective.satisfiedStatus = successStatus === SuccessStatus.PASSED;
      primaryObjective.satisfiedStatusKnown = true;
      currentActivity.objectiveSatisfiedStatus = successStatus === SuccessStatus.PASSED;
      currentActivity.objectiveSatisfiedStatusKnown = true;
    }
    if (completionStatus !== CompletionStatus.UNKNOWN) {
      primaryObjective.completionStatus = completionStatus;
    }
    if (scoreObject?.scaled !== void 0 && scoreObject.scaled !== null && Number.isFinite(scoreObject.scaled)) {
      const normalizedMeasure = scoreObject.scaled;
      primaryObjective.normalizedMeasure = normalizedMeasure;
      primaryObjective.measureStatus = true;
      if (satisfiedByMeasure) {
        const satisfied = normalizedMeasure >= (primaryObjective.minNormalizedMeasure ?? 1);
        primaryObjective.satisfiedStatus = satisfied;
        primaryObjective.satisfiedStatusKnown = true;
        currentActivity.objectiveSatisfiedStatus = satisfied;
        currentActivity.objectiveSatisfiedStatusKnown = true;
      }
    }
    if (scoreObject?.raw !== void 0 && scoreObject.raw !== null) {
      primaryObjective.rawScore = String(scoreObject.raw);
    }
    if (scoreObject?.min !== void 0 && scoreObject.min !== null) {
      primaryObjective.minScore = String(scoreObject.min);
    }
    if (scoreObject?.max !== void 0 && scoreObject.max !== null) {
      primaryObjective.maxScore = String(scoreObject.max);
    }
  }
  /**
   * Find or create a global objective by ID
   * @param {string} objectiveId - The objective ID
   * @return {{ index: number; objective: CMIObjectivesObject }} The index and objective
   */
  findOrCreateGlobalObjective(objectiveId) {
    let index = this._globalObjectives.findIndex((obj) => obj.id === objectiveId);
    if (index === -1) {
      index = this._globalObjectives.length;
      const newGlobalObjective = new CMIObjectivesObject();
      newGlobalObjective.id = objectiveId;
      this._globalObjectives.push(newGlobalObjective);
    }
    return { index, objective: this._globalObjectives[index] };
  }
}

function isCompleteSuspensionSnapshot(saved, activity) {
  if (typeof saved !== "object" || saved === null) return false;
  const node = saved;
  if (node.id !== activity.id || typeof node.isActive !== "boolean" || typeof node.isSuspended !== "boolean" || typeof node.completionStatus !== "string" || typeof node.successStatus !== "string" || typeof node.attemptCount !== "number" || !Array.isArray(node.children) || node.children.length !== activity.children.length) {
    return false;
  }
  const savedChildren = node.children;
  return activity.children.every(
    (child) => isCompleteSuspensionSnapshot(
      savedChildren.find(
        (savedChild) => typeof savedChild === "object" && savedChild !== null && savedChild.id === child.id
      ),
      child
    )
  );
}
class SequencingStatePersistence {
  context;
  globalObjectiveManager;
  inFlightLoads = /* @__PURE__ */ new Map();
  constructor(context, globalObjectiveManager) {
    this.context = context;
    this.globalObjectiveManager = globalObjectiveManager;
  }
  /**
   * Save current sequencing state to persistent storage
   * @param {Partial<SequencingStateMetadata>} metadata - Optional metadata override
   * @return {Promise<boolean>} Promise resolving to success status
   */
  async saveSequencingState(metadata) {
    const settings = this.context.getSettings();
    if (!settings.sequencingStatePersistence) {
      this.context.apiLog(
        "saveSequencingState",
        "No persistence configuration provided",
        LogLevelEnum.WARN
      );
      return false;
    }
    try {
      const stateData = this.serializeSequencingState();
      const fullMetadata = {
        learnerId: this.context.learnerId || "unknown",
        courseId: settings.courseId || "unknown",
        attemptNumber: 1,
        lastUpdated: (/* @__PURE__ */ new Date()).toISOString(),
        version: settings.sequencingStatePersistence.stateVersion || "1.0",
        ...metadata
      };
      const config = settings.sequencingStatePersistence;
      let dataToSave = stateData;
      if (config.compress !== false) {
        dataToSave = this.compressStateData(stateData);
      }
      if (config.maxStateSize && dataToSave.length > config.maxStateSize) {
        throw new Error(`State size ${dataToSave.length} exceeds limit ${config.maxStateSize}`);
      }
      const success = await config.persistence.saveState(dataToSave, fullMetadata);
      if (config.debugPersistence) {
        this.context.apiLog(
          "saveSequencingState",
          `State save ${success ? "succeeded" : "failed"}: size=${dataToSave.length}`,
          success ? LogLevelEnum.INFO : LogLevelEnum.WARN
        );
      }
      return success;
    } catch (error) {
      this.context.apiLog(
        "saveSequencingState",
        `Error saving sequencing state: ${error instanceof Error ? error.message : String(error)}`,
        LogLevelEnum.ERROR
      );
      return false;
    }
  }
  /**
   * Load sequencing state from persistent storage
   * @param {Partial<SequencingStateMetadata>} metadata - Optional metadata override
   * @return {Promise<boolean>} Promise resolving to success status
   */
  loadSequencingState(metadata) {
    const settings = this.context.getSettings();
    if (!settings.sequencingStatePersistence) {
      this.context.apiLog(
        "loadSequencingState",
        "No persistence configuration provided",
        LogLevelEnum.WARN
      );
      return Promise.resolve(false);
    }
    const config = settings.sequencingStatePersistence;
    const fullMetadata = {
      learnerId: this.context.learnerId || "unknown",
      courseId: settings.courseId || "unknown",
      attemptNumber: 1,
      version: config.stateVersion || "1.0",
      ...metadata
    };
    const loadKey = JSON.stringify({
      learnerId: fullMetadata.learnerId,
      courseId: fullMetadata.courseId,
      attemptNumber: fullMetadata.attemptNumber,
      version: fullMetadata.version
    });
    const existingLoad = this.inFlightLoads.get(loadKey);
    if (existingLoad) {
      return existingLoad;
    }
    const loadOperation = (async () => {
      try {
        const stateData = await config.persistence.loadState(fullMetadata);
        if (!stateData) {
          if (config.debugPersistence) {
            this.context.apiLog(
              "loadSequencingState",
              "No sequencing state found to load",
              LogLevelEnum.INFO
            );
          }
          return false;
        }
        let dataToLoad = stateData;
        if (config.compress !== false) {
          dataToLoad = this.decompressStateData(stateData);
        }
        const success = this.deserializeSequencingState(dataToLoad);
        if (config.debugPersistence) {
          this.context.apiLog(
            "loadSequencingState",
            `State load ${success ? "succeeded" : "failed"}: size=${stateData.length}`,
            success ? LogLevelEnum.INFO : LogLevelEnum.WARN
          );
        }
        return success;
      } catch (error) {
        this.context.apiLog(
          "loadSequencingState",
          `Error loading sequencing state: ${error instanceof Error ? error.message : String(error)}`,
          LogLevelEnum.ERROR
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
  serializeSequencingState() {
    const settings = this.context.getSettings();
    const state = {
      version: settings.sequencingStatePersistence?.stateVersion || "1.0",
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      sequencing: null,
      currentActivityId: null,
      globalObjectives: this.globalObjectiveManager.globalObjectives.map((obj) => obj.toJSON()),
      globalObjectiveMap: {},
      adlNavState: {
        request: this.context.adl.nav.request,
        request_valid: this.context.adl.nav.request_valid
      },
      sharedData: typeof this.context.adl.captureSharedDataSnapshot === "function" ? this.context.adl.captureSharedDataSnapshot() : {},
      contentDelivered: false
    };
    if (this.context.sequencingService) {
      const overallProcess = this.context.sequencingService.getOverallSequencingProcess();
      if (overallProcess) {
        const sequencingState = overallProcess.getSequencingState();
        state.sequencing = sequencingState;
        if (typeof overallProcess.getSuspensionState === "function") {
          state.suspensionState = overallProcess.getSuspensionState();
        }
        state.contentDelivered = overallProcess.hasContentBeenDelivered();
        state.globalObjectiveMap = this.globalObjectiveManager.captureGlobalObjectiveSnapshot(overallProcess);
      }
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
  deserializeSequencingState(stateData) {
    try {
      const state = JSON.parse(stateData);
      const settings = this.context.getSettings();
      const expectedVersion = settings.sequencingStatePersistence?.stateVersion || "1.0";
      if (state.version !== expectedVersion) {
        this.context.apiLog(
          "deserializeSequencingState",
          `State version mismatch: ${state.version} vs expected ${expectedVersion}`,
          LogLevelEnum.WARN
        );
      }
      if (state.globalObjectiveMap && state.sequencing && !state.sequencing.globalObjectiveMap) {
        state.sequencing.globalObjectiveMap = state.globalObjectiveMap;
      }
      let sequencingRestoreFailed = false;
      let suspensionStateApplied = false;
      if (this.context.sequencingService) {
        const overallProcess = this.context.sequencingService.getOverallSequencingProcess();
        if (overallProcess) {
          if (state.sequencing && overallProcess.restoreSequencingState(state.sequencing) === false) {
            sequencingRestoreFailed = true;
            this.context.apiLog(
              "deserializeSequencingState",
              "Failed to restore sequencing state",
              LogLevelEnum.WARN
            );
          }
          if (state.suspensionState !== void 0 && typeof overallProcess.restoreSuspensionState === "function") {
            overallProcess.restoreSuspensionState(state.suspensionState);
            if (sequencingRestoreFailed) {
              const root = this.context.sequencing.activityTree.root;
              suspensionStateApplied = root !== null && isCompleteSuspensionSnapshot(state.suspensionState?.activityTree, root);
            }
          }
          if (state.sequencing && state.contentDelivered) {
            overallProcess.setContentDelivered(true);
          }
        }
      }
      const restoredObjectives = /* @__PURE__ */ new Map();
      if (state.globalObjectiveMap && typeof state.globalObjectiveMap === "object") {
        const objectivesFromMap = this.globalObjectiveManager.buildCMIObjectivesFromMap(
          state.globalObjectiveMap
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
      if (state.sharedData && typeof state.sharedData === "object" && typeof this.context.adl.restoreSharedDataSnapshot === "function") {
        this.context.adl.restoreSharedDataSnapshot(state.sharedData);
      }
      const restoredActivity = this.context.sequencing.getCurrentActivity();
      if (restoredActivity && typeof this.context.adl.configureSharedDataMaps === "function") {
        this.context.adl.configureSharedDataMaps(restoredActivity.sharedDataMaps);
      }
      if (state.adlNavState) {
        this.context.adl.nav.request = state.adlNavState.request || "_none_";
        const requestValid = this.context.adl.nav.request_valid;
        const wasInitialized = requestValid.initialized;
        const savedValidity = state.adlNavState.request_valid || {};
        requestValid.reset();
        try {
          for (const key of [
            "continue",
            "previous",
            "exit",
            "exitAll",
            "abandon",
            "abandonAll",
            "suspendAll"
          ]) {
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
        LogLevelEnum.ERROR
      );
      return false;
    }
  }
  /**
   * Simple compression using base64 encoding
   * @param {string} data - Data to compress
   * @return {string} Compressed data
   */
  compressStateData(data) {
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
  decompressStateData(data) {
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

class Scorm2004DataSerializer {
  context;
  globalObjectiveManager;
  constructor(context, globalObjectiveManager) {
    this.context = context;
    this.globalObjectiveManager = globalObjectiveManager || null;
  }
  /**
   * Set the global objective manager (for deferred initialization)
   * @param {GlobalObjectiveManager} manager - The global objective manager
   */
  setGlobalObjectiveManager(manager) {
    this.globalObjectiveManager = manager;
  }
  /**
   * Update the sequencing service reference
   * @param {SequencingService | null} service - The sequencing service instance
   */
  updateSequencingService(service) {
    this.context.sequencingService = service;
  }
  /**
   * Render the cmi object to the proper format for LMS commit
   *
   * @param {boolean} terminateCommit - Whether this is a termination commit
   * @param {boolean} includeTotalTime - Whether to include total time in the commit data
   * @return {object|Array} The rendered CMI data
   */
  renderCommitCMI(terminateCommit, includeTotalTime = false) {
    const cmiExport = this.renderCMIExport(terminateCommit, includeTotalTime);
    const sharedData = this.captureSharedData();
    const flattened = flatten(cmiExport);
    switch (this.context.getSettings().dataCommitFormat) {
      case "flattened":
        return flattened;
      case "params":
        return Object.entries(flattened).map(([item, value]) => `${item}=${value}`);
      case "json":
      default:
        if (sharedData) {
          cmiExport.sharedData = sharedData;
        }
        return cmiExport;
    }
  }
  /** Render the runtime CMI envelope without compact-commit metadata. */
  renderCMIExport(terminateCommit, includeTotalTime) {
    const cmiExport = this.context.renderCMIToJSONObject();
    if (this.context.adl && this.context.adl.data._count > 0) {
      cmiExport.adl = {
        data: JSON.parse(JSON.stringify(this.context.adl.data))
      };
    }
    if (terminateCommit || includeTotalTime) {
      cmiExport.cmi.total_time = this.context.cmi.getCurrentTotalTime();
    } else {
      delete cmiExport.cmi.total_time;
    }
    return cmiExport;
  }
  captureSharedData() {
    if (!this.context.adl || typeof this.context.adl.captureWritableSharedDataSnapshot !== "function") {
      return null;
    }
    const sharedData = this.context.adl.captureWritableSharedDataSnapshot();
    return Object.keys(sharedData).length > 0 ? sharedData : null;
  }
  /**
   * Render the cmi object to the proper format for LMS commit
   * @param {boolean} terminateCommit - Whether this is a termination commit
   * @param {boolean} includeTotalTime - Whether to include total time in the commit data
   * @return {CommitObject} The commit object
   */
  renderCommitObject(terminateCommit, includeTotalTime = false) {
    const cmiExport = this.renderCommitCMI(terminateCommit, includeTotalTime);
    if (!Array.isArray(cmiExport)) {
      delete cmiExport.sharedData;
    }
    const calculateTotalTime = terminateCommit || includeTotalTime;
    const totalTimeDuration = calculateTotalTime ? this.context.cmi.getCurrentTotalTime() : "";
    const totalTimeSeconds = getDurationAsSeconds(totalTimeDuration, scorm2004_regex.CMITimespan);
    let completionStatus = CompletionStatus.UNKNOWN;
    let successStatus = SuccessStatus.UNKNOWN;
    if (this.context.cmi.completion_status) {
      if (this.context.cmi.completion_status === "completed") {
        completionStatus = CompletionStatus.COMPLETED;
      } else if (this.context.cmi.completion_status === "incomplete") {
        completionStatus = CompletionStatus.INCOMPLETE;
      }
    }
    if (this.context.cmi.success_status) {
      if (this.context.cmi.success_status === "passed") {
        successStatus = SuccessStatus.PASSED;
      } else if (this.context.cmi.success_status === "failed") {
        successStatus = SuccessStatus.FAILED;
      }
    }
    const sequencingRoot = this.context.sequencingService?.getSequencingState().rootActivity;
    if (sequencingRoot) {
      completionStatus = sequencingRoot.completionStatus ?? CompletionStatus.UNKNOWN;
      successStatus = sequencingRoot.successStatus ?? SuccessStatus.UNKNOWN;
    }
    let scoreObject = this.context.cmi?.score?.getScoreObject() || {};
    if (sequencingRoot) {
      const primaryObjective = sequencingRoot.primaryObjective;
      const hasCourseScore = sequencingRoot.objectiveMeasureStatus || primaryObjective?.rawScoreKnown === true || primaryObjective?.minScoreKnown === true || primaryObjective?.maxScoreKnown === true;
      if (hasCourseScore) {
        scoreObject = {};
        if (sequencingRoot.objectiveMeasureStatus) {
          scoreObject.scaled = sequencingRoot.objectiveNormalizedMeasure;
        }
        if (primaryObjective?.rawScoreKnown) {
          scoreObject.raw = Number(primaryObjective.rawScore);
        }
        if (primaryObjective?.minScoreKnown) {
          scoreObject.min = Number(primaryObjective.minScore);
        }
        if (primaryObjective?.maxScoreKnown) {
          scoreObject.max = Number(primaryObjective.maxScore);
        }
      }
    }
    const commitObject = {
      completionStatus,
      successStatus,
      totalTimeSeconds,
      runtimeData: cmiExport
    };
    const sharedData = this.captureSharedData();
    if (sharedData) {
      commitObject.sharedData = sharedData;
    }
    if (scoreObject) {
      commitObject.score = scoreObject;
    }
    const metaSettings = this.context.getSettings();
    if (metaSettings.autoPopulateCommitMetadata) {
      if (metaSettings.courseId) {
        commitObject.courseId = metaSettings.courseId;
      }
      if (metaSettings.scoId) {
        commitObject.scoId = metaSettings.scoId;
      }
      if (this.context.cmi.learner_id) {
        commitObject.learnerId = this.context.cmi.learner_id;
      }
      if (this.context.cmi.learner_name) {
        commitObject.learnerName = this.context.cmi.learner_name;
      }
      const sequencingState = this.context.sequencingService?.getSequencingState();
      if (sequencingState?.currentActivity?.id) {
        commitObject.activityId = sequencingState.currentActivity.id;
      }
    }
    if (this.globalObjectiveManager) {
      commitObject.globalObjectives = this.globalObjectiveManager.captureGlobalObjectiveSnapshot();
    }
    return commitObject;
  }
  /**
   * Determines the appropriate cmi.entry value based on previous exit state.
   * Per SCORM 2004 RTE 4.2.11 (cmi.entry) and 4.2.12 (cmi.exit):
   *
   * - If previous exit was "suspend": "resume" (learner suspended, wants to continue)
   * - If previous exit was "logout": "" (deprecated, attempt ended)
   * - If previous exit was "normal": "" (attempt completed normally)
   * - If previous exit was "time-out":
   *   - With suspend data: "resume" (resuming from interrupted session)
   *   - Without suspend data: "" (session ended)
   * - If no previous exit or unrecognized: "ab-initio" (fresh start)
   *
   * @param {string} previousExit - The cmi.exit value from the previous session
   * @param {boolean} hasSuspendData - Whether suspend_data exists from previous session
   * @return {string} The appropriate cmi.entry value ("ab-initio", "resume", or "")
   */
  determineEntryValue(previousExit, hasSuspendData) {
    const trimmedExit = previousExit?.trim();
    if (previousExit === "" || previousExit === void 0 || previousExit === null || trimmedExit === "") {
      return "ab-initio";
    }
    if (previousExit === "suspend") {
      return "resume";
    }
    if (previousExit === "logout" || previousExit === "normal") {
      return "";
    }
    if (previousExit === "time-out") {
      return hasSuspendData ? "resume" : "";
    }
    return "";
  }
}

const NO_DEFAULT_2004_ELEMENTS = /* @__PURE__ */ new Set([
  "cmi.suspend_data",
  "cmi.location",
  "cmi.scaled_passing_score",
  "cmi.max_time_allowed",
  "cmi.completion_threshold",
  "cmi.progress_measure",
  "cmi.score.scaled",
  "cmi.score.raw",
  "cmi.score.min",
  "cmi.score.max",
  "cmi.objectives.N.score.scaled",
  "cmi.objectives.N.score.raw",
  "cmi.objectives.N.score.min",
  "cmi.objectives.N.score.max",
  "cmi.objectives.N.progress_measure",
  "cmi.objectives.N.description",
  "cmi.interactions.N.weighting",
  "cmi.interactions.N.type",
  "cmi.interactions.N.timestamp",
  "cmi.interactions.N.result",
  "cmi.interactions.N.latency",
  "cmi.interactions.N.learner_response",
  "cmi.interactions.N.description",
  "cmi.comments_from_learner.N.timestamp",
  "adl.data.N.store"
]);
function normalizeCMIIndices(CMIElement) {
  return CMIElement.replace(/\.\d+(?=\.|$)/g, ".N");
}
function canonicalizeCMIIndices(CMIElement) {
  if (typeof CMIElement !== "string" || CMIElement.indexOf("{") !== -1) return CMIElement;
  return CMIElement.split(".").map((segment) => /^\d+$/.test(segment) ? segment.replace(/^0+(?=\d)/, "") : segment).join(".");
}
class Scorm2004API extends BaseAPI {
  _version = "1.0";
  _sequencing;
  _sequencingService = null;
  _restoringFromJSON = false;
  _runtimeSetCMIElements = /* @__PURE__ */ new Set();
  _extractedScoItemIds = [];
  _sequencingCollections = {};
  // Extracted class instances
  _responseValidator;
  _cmiHandler;
  _activityTreeBuilder;
  _sequencingConfigBuilder;
  _globalObjectiveManager;
  _statePersistence = null;
  _dataSerializer;
  /**
   * Constructor for SCORM 2004 API
   * @param {Settings} settings
   * @param {IHttpService} httpService - Optional HTTP service instance
   */
  constructor(settings, httpService) {
    const settingsCopy = settings ? { ...settings } : void 0;
    if (settingsCopy) {
      if (settingsCopy.mastery_override === void 0) {
        settingsCopy.mastery_override = false;
      }
    }
    super(scorm2004_errors, settingsCopy, httpService);
    this.cmi = new CMI();
    this.adl = new ADL();
    this._sequencing = new Sequencing();
    this.adl.sequencing = this._sequencing;
    this._sequencingConfigBuilder = new SequencingConfigurationBuilder();
    this._activityTreeBuilder = new ActivityTreeBuilder({}, this._sequencingConfigBuilder);
    const validationContext = {
      throwSCORMError: (element, errorCode, message) => this.throwSCORMError(element, errorCode, message),
      getLastErrorCode: () => this.lastErrorCode,
      checkCorrectResponseValue: (CMIElement, interaction_type, nodes, value) => this._responseValidator.checkCorrectResponseValue(
        CMIElement,
        interaction_type,
        nodes,
        value
      )
    };
    this._responseValidator = new Scorm2004ResponseValidator(validationContext);
    const cmiHandlerContext = {
      cmi: this.cmi,
      isInitialized: () => this.isInitialized(),
      throwSCORMError: (element, errorCode, message) => this.throwSCORMError(element, errorCode, message),
      getLastErrorCode: () => this.lastErrorCode
    };
    this._cmiHandler = new Scorm2004CMIHandler(cmiHandlerContext, this._responseValidator);
    const globalObjectiveContext = {
      getSettings: () => this.settings,
      hostDeclaredGlobalObjectiveIds: [...settingsCopy?.globalObjectiveIds ?? []],
      cmi: this.cmi,
      sequencing: this._sequencing,
      sequencingService: this._sequencingService,
      commonSetCMIValue: this._commonSetCMIValue.bind(this)
    };
    this._globalObjectiveManager = new GlobalObjectiveManager(globalObjectiveContext);
    const dataSerializerContext = {
      getSettings: () => this.settings,
      cmi: this.cmi,
      adl: this.adl,
      sequencingService: this._sequencingService,
      renderCMIToJSONObject: this.renderCMIToJSONObject.bind(this)
    };
    this._dataSerializer = new Scorm2004DataSerializer(
      dataSerializerContext,
      this._globalObjectiveManager
    );
    if (settingsCopy?.sequencing) {
      this.configureSequencing(settingsCopy.sequencing);
    }
    this.initializeSequencingService(settingsCopy);
    this.Initialize = this.lmsInitialize;
    this.Terminate = this.lmsFinish;
    this.GetValue = this.lmsGetValue;
    this.SetValue = this.lmsSetValue;
    this.Commit = this.lmsCommit;
    this.GetLastError = this.lmsGetLastError;
    this.GetErrorString = this.lmsGetErrorString;
    this.GetDiagnostic = this.lmsGetDiagnostic;
  }
  cmi;
  adl;
  Initialize;
  Terminate;
  GetValue;
  SetValue;
  Commit;
  GetLastError;
  GetErrorString;
  GetDiagnostic;
  /**
   * Called when the API needs to be reset
   *
   * @param {Settings} settings - Optional new settings to merge with existing settings
   * @param {ResetOptions} options - Behavior for this reset only
   * @spec SCORM 2004 4th Ed. RTE 4.4 (adl.nav.request_valid) - navigation validity is LMS-determined, not per-SCO run-time data.
   * @spec SN Book: NB.2.1 (Navigation Request Process) - refresh validity for the current sequencing activity after a SCO reset.
   */
  reset(settings, options) {
    this.commonReset(settings, options);
    this._runtimeSetCMIElements.clear();
    this.cmi?.reset(options?.clearLaunchData === true);
    if (options?.resetTotalTime === true) {
      this.cmi.total_time = "PT0S";
    }
    this.adl?.reset();
    this.applyCurrentActivityLaunchData();
    if (this._sequencing?.getCurrentActivity()) {
      this.adl.sequencing = this._sequencing;
      this._sequencing.overallSequencingProcess?.updateNavigationValidity();
    }
  }
  /**
   * Apply launch-static activity data to CMI while the new SCO is pre-initialize.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.5, Table 4.2.5a - cmi.completion_threshold
   * @spec SCORM 2004 4th Ed. RTE 4.2.17, Table 4.2.17a - cmi.objectives
   */
  applyCurrentActivityLaunchData() {
    const currentActivity = this._sequencing?.getCurrentActivity();
    if (!currentActivity) {
      return;
    }
    this.adl.configureSharedDataMaps(currentActivity.sharedDataMaps);
    this.applyActivityLaunchData(currentActivity);
  }
  /**
   * Apply launch-static CMI data when sequencing delivers a new activity before SCO Initialize.
   *
   * @spec SCORM 2004 4th Ed. SN DB.2 - Content Delivery Environment Process establishes the delivered activity.
   * @spec SCORM 2004 4th Ed. RTE 4.2.5, Table 4.2.5a - cmi.completion_threshold is initialized before SCO access.
   * @spec SCORM 2004 4th Ed. RTE 4.2.17, Table 4.2.17a - cmi.objectives is initialized before SCO access.
   */
  applyDeliveredActivityLaunchData(activity) {
    this.adl.configureSharedDataMaps(activity.sharedDataMaps);
    if (!this.isNotInitialized()) {
      return;
    }
    this.applyActivityLaunchData(activity);
  }
  /**
   * Copy the delivered activity's static launch data into the fresh CMI model.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.5, Table 4.2.5a - cmi.completion_threshold
   * @spec SCORM 2004 4th Ed. RTE 4.2.17, Table 4.2.17a - cmi.objectives
   */
  applyActivityLaunchData(currentActivity) {
    if (!this.cmi) {
      return;
    }
    const contentActivityData = this._sequencing.overallSequencingProcess?.getContentActivityData(currentActivity);
    const completionThreshold = contentActivityData?.completionThreshold ?? currentActivity.completionThreshold?.toString() ?? "";
    this.cmi.completion_threshold = completionThreshold;
    this.seedCurrentActivityObjectives(currentActivity);
  }
  /**
   * Seed CMI objective ids after Initialize when automatic sequencing starts during Initialize.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17, Table 4.2.17a - cmi.objectives
   */
  applyCurrentActivityObjectiveData() {
    const currentActivity = this._sequencing?.getCurrentActivity();
    if (!this.cmi || !currentActivity) {
      return;
    }
    this.seedCurrentActivityObjectives(currentActivity);
  }
  /**
   * Seed CMI objectives from primary and secondary activity objectives.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17 - Initialization of Run-Time Objectives from Sequencing Information
   * @spec SCORM 2004 4th Ed. RTE 4.2.17, Table 4.2.17a - cmi.objectives.n.id and success_status
   * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - objective read maps seed the RTE view
   */
  seedCurrentActivityObjectives(currentActivity) {
    const activityObjectives = [];
    if (currentActivity.primaryObjective) {
      activityObjectives.push(currentActivity.primaryObjective);
    }
    activityObjectives.push(...currentActivity.objectives);
    const seededObjectiveIds = /* @__PURE__ */ new Set();
    for (const activityObjective of activityObjectives) {
      const objectiveId = this.getSeedableObjectiveId(activityObjective);
      if (!objectiveId || seededObjectiveIds.has(objectiveId)) {
        continue;
      }
      seededObjectiveIds.add(objectiveId);
      const index = this.findOrSeedCMIObjective(objectiveId);
      if (index === null) {
        continue;
      }
      const cmiObjective = this.cmi.objectives.findObjectiveByIndex(index);
      if (cmiObjective && this.cmi.objectives.initialized && !cmiObjective.initialized) {
        cmiObjective.initialize();
      }
      const successStatus = this.getActivityObjectiveSuccessStatus(activityObjective);
      if (successStatus) {
        this._commonSetCMIValue(
          "SeedActivityObjective",
          true,
          `cmi.objectives.${index}.success_status`,
          successStatus
        );
      }
      this.seedObjectiveReadMapValues(currentActivity, activityObjective, index);
    }
  }
  /**
   * Seed CMI objective fields from this objective's read-mapped global objectives.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17 - Run-Time Objectives are initialized from sequencing information
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - read mapInfo grants access to mapped global objective state
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score read maps seed RTE score fields
   */
  seedObjectiveReadMapValues(currentActivity, activityObjective, objectiveIndex) {
    const globalObjectiveMap = this._sequencing.overallSequencingProcess?.getGlobalObjectiveMap();
    if (!globalObjectiveMap || activityObjective.mapInfo.length === 0) {
      return;
    }
    for (const mapInfo of activityObjective.mapInfo) {
      const targetObjectiveId = mapInfo.targetObjectiveID || activityObjective.id;
      const globalObjective = globalObjectiveMap.get(targetObjectiveId);
      if (!globalObjective) {
        continue;
      }
      const readState = GlobalObjectiveSynchronizer.getGlobalObjectiveReadState(
        currentActivity,
        activityObjective,
        mapInfo,
        globalObjective,
        // @spec SCORM 2004 4th Ed. SN 3.10.3: read and write mapInfo flags are
        // independent; delivery initializes the local objective from the global value.
        {
          restrictToFreshWrites: false,
          allowSatisfiedStatus: true,
          allowNormalizedMeasure: true
        }
      );
      this.applyObjectiveReadStateToCMI(objectiveIndex, readState);
    }
  }
  /**
   * Copy mapped global objective state into the seeded CMI objective entry.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17, Table 4.2.17a - cmi.objectives launch-time initialization
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - read maps populate the RTE view without creating local writes
   * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score read maps populate CMI objective scores
   */
  applyObjectiveReadStateToCMI(objectiveIndex, readState) {
    if (readState.satisfiedStatus !== void 0) {
      this._commonSetCMIValue(
        "SeedActivityObjectiveReadMap",
        true,
        `cmi.objectives.${objectiveIndex}.success_status`,
        readState.satisfiedStatus ? SuccessStatus.PASSED : SuccessStatus.FAILED
      );
    }
    if (readState.normalizedMeasure !== void 0) {
      this._commonSetCMIValue(
        "SeedActivityObjectiveReadMap",
        true,
        `cmi.objectives.${objectiveIndex}.score.scaled`,
        String(readState.normalizedMeasure)
      );
    }
    if (readState.completionStatus !== void 0) {
      this._commonSetCMIValue(
        "SeedActivityObjectiveReadMap",
        true,
        `cmi.objectives.${objectiveIndex}.completion_status`,
        readState.completionStatus
      );
    }
    if (readState.progressMeasure !== void 0) {
      this._commonSetCMIValue(
        "SeedActivityObjectiveReadMap",
        true,
        `cmi.objectives.${objectiveIndex}.progress_measure`,
        String(readState.progressMeasure)
      );
    }
    if (readState.rawScore !== void 0) {
      this._commonSetCMIValue(
        "SeedActivityObjectiveReadMap",
        true,
        `cmi.objectives.${objectiveIndex}.score.raw`,
        readState.rawScore
      );
    }
    if (readState.minScore !== void 0) {
      this._commonSetCMIValue(
        "SeedActivityObjectiveReadMap",
        true,
        `cmi.objectives.${objectiveIndex}.score.min`,
        readState.minScore
      );
    }
    if (readState.maxScore !== void 0) {
      this._commonSetCMIValue(
        "SeedActivityObjectiveReadMap",
        true,
        `cmi.objectives.${objectiveIndex}.score.max`,
        readState.maxScore
      );
    }
  }
  /**
   * Return a manifest-defined objective id that can initialize cmi.objectives.n.id.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17, Table 4.2.17a - cmi.objectives.n.id
   */
  getSeedableObjectiveId(activityObjective) {
    const objectiveId = activityObjective.id;
    if (typeof objectiveId !== "string" || objectiveId.trim() === "") {
      return null;
    }
    return objectiveId;
  }
  /**
   * Find an existing CMI objective id or create the next CMI objective array entry.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17, Table 4.2.17a - cmi.objectives._count
   * @spec SCORM 2004 4th Ed. RTE 4.2.17, Table 4.2.17a - cmi.objectives.n.id
   */
  findOrSeedCMIObjective(objectiveId) {
    const existingIndex = this.cmi.objectives.childArray.findIndex((objective) => {
      return objective.id === objectiveId;
    });
    if (existingIndex >= 0) {
      return existingIndex;
    }
    const index = this.cmi.objectives.childArray.length;
    const result = this._commonSetCMIValue(
      "SeedActivityObjective",
      true,
      `cmi.objectives.${index}.id`,
      objectiveId
    );
    return result === global_constants.SCORM_TRUE ? index : null;
  }
  /**
   * Translate a known activity objective satisfied status to cmi.objectives.n.success_status.
   *
   * @spec SCORM 2004 4th Ed. RTE 4.2.17, Table 4.2.17a - cmi.objectives.n.success_status
   */
  getActivityObjectiveSuccessStatus(activityObjective) {
    if (activityObjective.progressStatus || activityObjective.satisfiedStatusKnown) {
      return activityObjective.satisfiedStatus ? SuccessStatus.PASSED : SuccessStatus.FAILED;
    }
    return null;
  }
  /**
   * Getter for _version
   * @return {string}
   */
  get version() {
    return this._version;
  }
  /**
   * Getter for _globalObjectives
   * @return {CMIObjectivesObject[]} Array of global objective objects
   */
  get globalObjectives() {
    return this._globalObjectiveManager.globalObjectives;
  }
  /**
   * Setter for _globalObjectives (for backward compatibility)
   * @param {CMIObjectivesObject[]} objectives - Array of global objective objects
   */
  set _globalObjectives(objectives) {
    this._globalObjectiveManager.globalObjectives = objectives;
  }
  /**
   * Getter for _globalObjectives (for backward compatibility with tests using bracket notation)
   * @return {CMIObjectivesObject[]} Array of global objective objects
   */
  get _globalObjectives() {
    return this._globalObjectiveManager.globalObjectives;
  }
  /**
   * Restore LMS-persisted global objective values before SCO initialization.
   *
   * @param {Record<string, GlobalObjectiveMapEntry>} snapshot - Persisted objective map values
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - read-mapped objectives use shared global state
   */
  restoreGlobalObjectiveSnapshot(snapshot) {
    this._globalObjectiveManager.restoreGlobalObjectiveSnapshot(snapshot);
  }
  /** Restore the LMS-persisted SCORM 2004 shared-data stores. */
  restoreSharedDataSnapshot(snapshot) {
    this.adl.restoreSharedDataSnapshot(snapshot);
  }
  /** Capture all SCORM 2004 shared-data stores, including non-current mappings. */
  captureSharedDataSnapshot() {
    return this.adl.captureSharedDataSnapshot();
  }
  /**
   * Compress state data (delegates to persistence class)
   * @param {string} data - Data to compress
   * @return {string} Compressed data
   */
  compressStateData(data) {
    if (this._statePersistence) {
      return this._statePersistence.compressStateData(data);
    }
    if (typeof btoa !== "undefined") {
      return btoa(encodeURIComponent(data));
    }
    return data;
  }
  /**
   * Decompress state data (delegates to persistence class)
   * @param {string} data - Data to decompress
   * @return {string} Decompressed data
   */
  decompressStateData(data) {
    if (this._statePersistence) {
      return this._statePersistence.decompressStateData(data);
    }
    if (typeof atob !== "undefined") {
      try {
        return decodeURIComponent(atob(data));
      } catch {
        return data;
      }
    }
    return data;
  }
  /**
   * Initialize - Begins a communication session with the LMS
   *
   * @param {string} parameter - Must be an empty string per SCORM 2004 specification
   * @return {string} "true" or "false"
   */
  lmsInitialize(parameter = "") {
    if (parameter !== "") {
      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
      return global_constants.SCORM_FALSE;
    }
    this.restoreOfflineData();
    this.cmi.initialize();
    const result = this.initialize(
      "Initialize",
      "LMS was already initialized!",
      "LMS is already finished!"
    );
    if (result === global_constants.SCORM_TRUE) {
      this.adl.initialize();
    }
    if (result === global_constants.SCORM_TRUE && this._sequencingService) {
      this._sequencingService.initialize();
      this.applyCurrentActivityObjectiveData();
    }
    if (result === global_constants.SCORM_TRUE) {
      this._globalObjectiveManager.restoreGlobalObjectivesToCMI();
    }
    if (result === global_constants.SCORM_TRUE && this.settings.sequencingStatePersistence && this.settings.sequencingStatePersistence.autoLoadOnInitialize !== false) {
      this.loadSequencingState().catch(() => {
        this.apiLog("lmsInitialize", "Failed to auto-load sequencing state", LogLevelEnum.WARN);
      });
    }
    return result;
  }
  /**
   * Terminate - Ends the communication session and persists data
   *
   * @param {string} parameter - Must be an empty string per SCORM 2004 specification
   * @return {string} "true" or "false"
   */
  lmsFinish(parameter = "") {
    if (parameter !== "") {
      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
      return global_constants.SCORM_FALSE;
    }
    const pendingNavRequest = this.adl?.nav?.request || "_none_";
    const exitType = this.cmi?.getExitValueInternal() || "";
    const wasAlreadyTerminated = this.isTerminated();
    const deliveryInProgress = this._sequencingService?.isDeliveryInProgress() ?? false;
    let normalizedRequest = pendingNavRequest;
    let normalizedTarget = "";
    const choiceJumpRegex = new RegExp(scorm2004_regex.NAVEvent);
    if (pendingNavRequest !== "_none_") {
      const matches = pendingNavRequest.match(choiceJumpRegex);
      if (matches) {
        if (matches.groups?.choice_target) {
          normalizedTarget = matches.groups?.choice_target;
          normalizedRequest = "choice";
        } else if (matches.groups?.jump_target) {
          normalizedTarget = matches.groups?.jump_target;
          normalizedRequest = "jump";
        }
      }
    }
    let requestToProcess = null;
    let targetForProcessing;
    if (normalizedRequest !== "_none_") {
      requestToProcess = normalizedRequest;
      targetForProcessing = normalizedTarget || void 0;
    } else if (this._sequencing.getCurrentActivity()) {
      requestToProcess = "exit";
    }
    const preparedNavigation = !wasAlreadyTerminated && !deliveryInProgress && requestToProcess && this._sequencingService ? this._sequencingService.prepareNavigationRequest(
      requestToProcess,
      targetForProcessing,
      exitType
    ) : null;
    const result = this.terminate("Terminate", true);
    if (result !== global_constants.SCORM_TRUE && preparedNavigation && this._sequencingService) {
      this._sequencingService.cancelPreparedNavigation(preparedNavigation);
    }
    if (result === global_constants.SCORM_TRUE && !wasAlreadyTerminated && (this.settings.accumulateSessionTimeOnTerminate === true || this._sequencingService?.getSequencingState().isInitialized === true)) {
      this.cmi.accumulateSessionTime();
    }
    if (result === global_constants.SCORM_TRUE && !wasAlreadyTerminated && !deliveryInProgress) {
      let navigationHandled = false;
      let sequencingAttempted = false;
      let processedSequencingRequest = null;
      if (this._sequencingService) {
        try {
          if (requestToProcess) {
            const sequencingAvailable = this._sequencingService.getSequencingState().isInitialized === true;
            sequencingAttempted = sequencingAvailable;
            navigationHandled = preparedNavigation ? this._sequencingService.completeNavigationRequest(preparedNavigation) : this._sequencingService.processNavigationRequest(
              requestToProcess,
              targetForProcessing,
              exitType
            );
            processedSequencingRequest = requestToProcess;
          }
        } catch (error) {
          this.apiLog("lmsFinish", `Sequencing navigation failed: ${error}`, LogLevelEnum.WARN);
          navigationHandled = false;
        }
      }
      if (!navigationHandled && !sequencingAttempted) {
        if (pendingNavRequest !== "_none_") {
          const navActions = {
            continue: "SequenceNext",
            previous: "SequencePrevious",
            choice: "SequenceChoice",
            jump: "SequenceJump",
            exit: "SequenceExit",
            exitAll: "SequenceExitAll",
            abandon: "SequenceAbandon",
            abandonAll: "SequenceAbandonAll"
          };
          const action = navActions[normalizedRequest];
          if (action) {
            this.processListeners(action, "adl.nav.request", normalizedTarget);
          }
        } else if (this.settings.autoProgress) {
          this.processListeners("SequenceNext", void 0, "next");
        }
      }
      if (this._sequencingService && processedSequencingRequest && ["exitAll", "abandonAll", "suspendAll"].includes(processedSequencingRequest)) {
        this._sequencingService.terminate();
      }
      this.adl.nav.request = "_none_";
    }
    if (result === global_constants.SCORM_TRUE && !wasAlreadyTerminated) {
      const autoSaveOn = this.settings.sequencingStatePersistence?.autoSaveOn ?? "commit";
      if (this.settings.sequencingStatePersistence && ["commit", "navigate"].includes(autoSaveOn)) {
        this.autoSaveSequencingState("lmsFinish");
      }
    }
    return result;
  }
  /**
   * GetValue - Retrieves a value from the CMI data model
   *
   * @param {string} CMIElement - The CMI element path
   * @return {string} The value of the element, or empty string
   */
  lmsGetValue(CMIElement) {
    if (this.isTerminated()) {
      this.lastErrorCode = String(scorm2004_errors.RETRIEVE_AFTER_TERM);
      return "";
    }
    if (!this.isInitialized()) {
      this.lastErrorCode = String(scorm2004_errors.RETRIEVE_BEFORE_INIT);
      return "";
    }
    if (CMIElement === "adl.nav.request") {
      this.throwSCORMError(
        CMIElement,
        scorm2004_errors.WRITE_ONLY_ELEMENT,
        "adl.nav.request is write-only"
      );
      return "";
    }
    const adlNavRequestRegex = "^adl\\.nav\\.request_valid\\.(choice|jump)\\.{target=([^{}\\s]+)}$";
    if (stringMatches(CMIElement, adlNavRequestRegex)) {
      const matches = CMIElement.match(adlNavRequestRegex);
      if (matches) {
        const request = matches[1];
        const target = matches[2]?.replace(/{target=/g, "").replace(/}/g, "") || "";
        if (request === "choice" || request === "jump") {
          this.lastErrorCode = "0";
          const overallProcess = this._sequencing?.overallSequencingProcess;
          if (this.settings.scoItemIdValidator) {
            return String(this.settings.scoItemIdValidator(target));
          }
          if (overallProcess?.predictChoiceEnabled && request === "choice") {
            return overallProcess.predictChoiceEnabled(target) ? "true" : "false";
          }
          if (overallProcess?.predictJumpEnabled && request === "jump") {
            return overallProcess.predictJumpEnabled(target) ? "true" : "false";
          }
          const staticValue = this.adl.nav.request_valid[request].getStaticValue(target);
          if (staticValue !== void 0) {
            return staticValue;
          }
          if (this._extractedScoItemIds.length > 0) {
            return String(this._extractedScoItemIds.includes(target));
          }
          return String(this.settings?.scoItemIds?.includes(target));
        }
      }
    }
    if (CMIElement === "cmi.completion_status") {
      return this._cmiHandler.evaluateCompletionStatus();
    }
    if (CMIElement === "cmi.success_status") {
      return this._cmiHandler.evaluateSuccessStatus();
    }
    return this.getValue("GetValue", true, CMIElement);
  }
  /**
   * SetValue - Sets a value in the CMI data model
   *
   * @param {string} CMIElement - The CMI element path
   * @param {any} value - The value to set
   * @return {string} "true" or "false"
   */
  lmsSetValue(element, value) {
    const CMIElement = canonicalizeCMIIndices(element);
    const oldValue = this._peekCMIValue(CMIElement);
    const result = this.setValue("SetValue", "Commit", true, CMIElement, value);
    if (result === global_constants.SCORM_TRUE) {
      this._runtimeSetCMIElements.add(CMIElement);
    }
    if (result === global_constants.SCORM_TRUE && this._sequencingService) {
      try {
        this._sequencingService.triggerRollupOnCMIChange(CMIElement, oldValue, value);
      } catch (rollupError) {
        console.warn(`Sequencing rollup failed for ${CMIElement}: ${rollupError}`);
      }
    }
    if (result === global_constants.SCORM_TRUE && this.settings.sequencingStatePersistence?.autoSaveOn === "setValue") {
      const sequencingElements = [
        "cmi.completion_status",
        "cmi.success_status",
        "cmi.score.scaled",
        "cmi.objectives",
        "adl.nav.request"
      ];
      if (sequencingElements.some((element2) => CMIElement.startsWith(element2))) {
        this.saveSequencingState().catch(() => {
          this.apiLog("lmsSetValue", "Failed to auto-save sequencing state", LogLevelEnum.WARN);
        });
      }
    }
    return result;
  }
  /**
   * Commit - Requests immediate persistence of data to the LMS
   *
   * @param {string} parameter - Must be an empty string per SCORM 2004 specification
   * @return {string} "true" or "false"
   */
  lmsCommit(parameter = "") {
    if (parameter !== "") {
      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
      return global_constants.SCORM_FALSE;
    }
    if (this.settings.throttleCommits) {
      this.scheduleCommit(500, "Commit");
      if (this.settings.sequencingStatePersistence && (this.settings.sequencingStatePersistence.autoSaveOn ?? "commit") === "commit") {
        this.autoSaveSequencingState("lmsCommit");
      }
      return global_constants.SCORM_TRUE;
    } else {
      const result = this.commit("Commit", true);
      if (result === global_constants.SCORM_TRUE && this.settings.sequencingStatePersistence && (this.settings.sequencingStatePersistence.autoSaveOn ?? "commit") === "commit") {
        this.autoSaveSequencingState("lmsCommit");
      }
      return result;
    }
  }
  /**
   * GetLastError - Returns the error code from the last API call
   * @return {string} Error code as a string
   */
  lmsGetLastError() {
    return this.getLastError("GetLastError");
  }
  /**
   * GetErrorString - Returns a short description for an error code
   * @param {string|number} CMIErrorCode - The error code
   * @return {string} Short error description
   */
  lmsGetErrorString(CMIErrorCode) {
    return this.getErrorString("GetErrorString", CMIErrorCode);
  }
  /**
   * GetDiagnostic - Returns detailed diagnostic information for an error
   * @param {string|number} CMIErrorCode - The error code
   * @return {string} Detailed diagnostic information
   */
  lmsGetDiagnostic(CMIErrorCode) {
    return this.getDiagnostic("GetDiagnostic", CMIErrorCode);
  }
  /**
   * Sets a value on the CMI Object
   * @param {string} CMIElement
   * @param {any} value
   * @return {string}
   */
  /**
   * Restore a previously stored CMI data model without republishing it to global objectives.
   *
   * loadFromJSON replays stored values through setCMIValue, which is the same entry point content
   * uses. That makes an LMS-side restore indistinguishable from a fresh SetValue, so restoring an
   * attempt whose cmi.objectives happens to name a global objective id would push those stored
   * values back into the sequencing global objective map — overwriting whatever later attempts
   * wrote and rolling shared objectives back to the moment this attempt was saved. Restored data is
   * a replay of writes that already happened, so it must not trigger the write path again.
   *
   * @spec SCORM 2004 4th Ed. SN 3.10.3 - global objective writes originate from objective mapInfo,
   *   not from re-loading persisted run-time data
   */
  loadFromJSON(json, CMIElement = "") {
    this._restoringFromJSON = true;
    try {
      super.loadFromJSON(json, CMIElement);
    } finally {
      this._restoringFromJSON = false;
    }
  }
  /**
   * Offline restore replays queued commits through setCMIValue directly, so it needs the same
   * global objective guard as loadFromJSON.
   */
  restoreOfflineData() {
    this._restoringFromJSON = true;
    try {
      super.restoreOfflineData();
    } finally {
      this._restoringFromJSON = false;
    }
  }
  setCMIValue(CMIElement, value) {
    CMIElement = canonicalizeCMIIndices(CMIElement);
    if (stringMatches(CMIElement, "cmi\\.objectives\\.\\d+")) {
      const parts = CMIElement.split(".");
      const index = Number(parts[2]);
      const element_base = `cmi.objectives.${index}`;
      let objective_id;
      const setting_id = stringMatches(CMIElement, "cmi\\.objectives\\.\\d+\\.id");
      if (setting_id) {
        objective_id = value;
      } else {
        const objective = this.cmi.objectives.findObjectiveByIndex(index);
        objective_id = objective ? objective.id : void 0;
      }
      const suppressGlobalPublish = this._restoringFromJSON && Boolean(this.settings.sequencingStatePersistence);
      const is_global = !suppressGlobalPublish && objective_id && this._globalObjectiveManager.isHostDeclaredGlobalObjectiveId(objective_id);
      if (is_global && this.currentActivityAllowsGlobalObjectiveWrites()) {
        const { index: global_index } = this._globalObjectiveManager.findOrCreateGlobalObjective(objective_id);
        const global_element = CMIElement.replace(
          element_base,
          `_globalObjectives.${global_index}`
        );
        this._commonSetCMIValue("SetGlobalObjectiveValue", true, global_element, value);
        const updatedObjective = this._globalObjectiveManager.globalObjectives[global_index];
        if (objective_id && updatedObjective) {
          this._globalObjectiveManager.updateGlobalObjectiveFromCMI(objective_id, updatedObjective);
        }
      }
    }
    return this._commonSetCMIValue("SetValue", true, CMIElement, value);
  }
  /**
   * Return whether the current activity can update shared global objectives.
   *
   * @spec SCORM 2004 4th Ed. SN 3.13.1 Tracked - when False, the LMS
   * "does not initialize, manage or access any tracking status information".
   */
  currentActivityAllowsGlobalObjectiveWrites() {
    return this._sequencing?.getCurrentActivity()?.sequencingControls.tracked !== false;
  }
  /**
   * Gets or builds a new child element to add to the array
   * @param {string} CMIElement
   * @param {any} value
   * @param {boolean} foundFirstIndex
   * @return {BaseCMI|null}
   */
  getChildElement(CMIElement, value, foundFirstIndex, shapeOnly = false) {
    return this._cmiHandler.getChildElement(CMIElement, value, foundFirstIndex, shapeOnly);
  }
  /**
   * Validate correct response
   * @param {string} CMIElement
   * @param {*} value
   */
  validateCorrectResponse(CMIElement, value) {
    const parts = CMIElement.split(".");
    const index = Number(parts[2]);
    const interaction = this.cmi.interactions.childArray[index];
    if (!interaction) {
      this.throwSCORMError(CMIElement, scorm2004_errors.DEPENDENCY_NOT_ESTABLISHED, CMIElement);
      return;
    }
    this._responseValidator.validateCorrectResponse(CMIElement, interaction, value);
  }
  /**
   * Silently peeks at a CMI value without triggering error logging or
   * mutating lastErrorCode. Returns null if the element doesn't exist.
   * Used internally to capture old values before SetValue overwrites them.
   *
   * @param {string} CMIElement - dot-delimited CMI path (e.g. "cmi.interactions.0.id")
   * @return {*} the current value, or null if the path doesn't resolve
   */
  _peekCMIValue(CMIElement) {
    if (!CMIElement || typeof CMIElement !== "string") {
      return null;
    }
    const segments = CMIElement.split(".");
    let refObject = this;
    for (let i = 0; i < segments.length; i++) {
      const attribute = segments[i];
      if (refObject == null) {
        return null;
      }
      try {
        refObject = refObject[attribute];
      } catch {
        return null;
      }
      if (refObject instanceof CMIArray) {
        const nextIndex = i + 1;
        if (nextIndex >= segments.length) {
          return refObject;
        }
        const nextSegment = segments[nextIndex];
        const index = Number(nextSegment);
        if (!Number.isNaN(index) && Number.isInteger(index) && index >= 0) {
          if (index >= refObject.childArray.length) {
            return null;
          }
          refObject = refObject.childArray[index];
          i++;
        }
      }
    }
    return refObject ?? null;
  }
  /**
   * Gets a value from the CMI Object
   * @param {string} CMIElement
   * @return {*}
   */
  getCMIValue(CMIElement) {
    return this._commonGetCMIValue("GetValue", true, CMIElement);
  }
  /**
   * Raises 403 (VALUE_NOT_INITIALIZED) when an implemented, no-default element is
   * read before it has ever been set, per IEEE 1484.11.2 / SCORM 2004 RTE.
   *
   * Invoked by BaseAPI.getValue after an otherwise-successful resolution, so it
   * only sees values the data model already returned cleanly. The decision is
   * deliberately gated to this public boundary (never the getters) to keep
   * serialization/commit/rollup — which read the getters directly — unaffected.
   *
   * A 403 is raised only when all hold:
   *  - the resolved value is "" — any non-empty value is by definition set,
   *    including values written by internal sequencing/activity-tree paths that
   *    bypass _commonSetCMIValue (those only ever write non-empty values);
   *  - the element was never set — _setCMIElements records every successful
   *    SetValue, loadFromJSON, and global-objective restore (all route through
   *    _commonSetCMIValue), so an explicit SetValue(x, "") still reads back as
   *    "" with code 0; and
   *  - the element has no spec-defined default ({@link NO_DEFAULT_2004_ELEMENTS}).
   *
   * @param {string} CMIElement
   * @param {*} returnValue - the value getCMIValue resolved
   * @protected
   */
  checkUninitializedGet(CMIElement, returnValue) {
    if (returnValue !== "") return;
    if (this._setCMIElements.has(canonicalizeCMIIndices(CMIElement))) return;
    if (this.adl.isConfiguredSharedDataElement(CMIElement)) return;
    if (!NO_DEFAULT_2004_ELEMENTS.has(normalizeCMIIndices(CMIElement))) return;
    this.throwSCORMError(
      CMIElement,
      this._error_codes.VALUE_NOT_INITIALIZED ?? 403,
      `The data model element passed to GetValue (${CMIElement}) has not been initialized.`,
      this.settings.uninitializedGetLogLevel
    );
  }
  /**
   * Returns the message that corresponds to errorNumber.
   * @param {(string|number)} errorNumber
   * @param {boolean} detail
   * @return {string}
   */
  getLmsErrorMessageDetails(errorNumber, detail) {
    let basicMessage = "";
    let detailMessage = "";
    errorNumber = String(errorNumber);
    const errorDescription = scorm2004_constants.error_descriptions[errorNumber];
    if (errorDescription) {
      basicMessage = errorDescription.basicMessage;
      detailMessage = errorDescription.detailMessage;
    }
    return detail ? detailMessage : basicMessage;
  }
  /**
   * Replace the whole API with another
   * @param {Scorm2004API} newAPI
   */
  replaceWithAnotherScormAPI(newAPI) {
    this.cmi = newAPI.cmi;
    this.adl = newAPI.adl;
  }
  /**
   * Render the cmi object to the proper format for LMS commit
   * @param {boolean} terminateCommit
   * @param {boolean} includeTotalTime
   * @return {object|Array}
   */
  renderCommitCMI(terminateCommit, includeTotalTime = false) {
    return this._dataSerializer.renderCommitCMI(terminateCommit, includeTotalTime);
  }
  /**
   * Render the cmi object to the proper format for LMS commit
   * @param {boolean} terminateCommit
   * @param {boolean} includeTotalTime
   * @return {CommitObject}
   */
  renderCommitObject(terminateCommit, includeTotalTime = false) {
    return this._dataSerializer.renderCommitObject(terminateCommit, includeTotalTime);
  }
  /**
   * Attempts to store the data to the LMS
   * @param {boolean} terminateCommit
   * @param {CommitTrigger} [trigger] - What initiated the commit
   * @return {ResultObject}
   */
  storeData(terminateCommit, trigger) {
    if (terminateCommit) {
      if (this.cmi.mode === "normal") {
        if (this.cmi.credit === "credit") {
          if (this.cmi.completion_threshold && this.cmi.progress_measure) {
            if (parseFloat(this.cmi.progress_measure) >= parseFloat(this.cmi.completion_threshold)) {
              this.cmi.completion_status = "completed";
            } else {
              this.cmi.completion_status = "incomplete";
            }
          }
          if (this.cmi.scaled_passing_score && this.cmi.score.scaled) {
            if (parseFloat(this.cmi.score.scaled) >= parseFloat(this.cmi.scaled_passing_score)) {
              this.cmi.success_status = "passed";
            } else {
              this.cmi.success_status = "failed";
            }
          }
        }
      }
    }
    let navRequest = false;
    if (this.adl.nav.request !== this.startingData?.adl?.nav?.request && this.adl.nav.request !== "_none_") {
      navRequest = true;
    }
    const commitObject = this.getCommitObject(terminateCommit);
    if (typeof this.settings.lmsCommitUrl === "string") {
      const result = this.processHttpRequest(
        this.settings.lmsCommitUrl,
        commitObject,
        terminateCommit,
        trigger
      );
      if (navRequest && result.navRequest !== void 0 && result.navRequest !== "" && typeof result.navRequest === "string") {
        const parsed = parseNavigationRequest(result.navRequest);
        if (!parsed.valid) {
          this.apiLog(
            "storeData",
            `Invalid navigation request from LMS: ${parsed.error}`,
            LogLevelEnum.WARN
          );
        } else {
          const navEventMap = {
            start: "SequenceStart",
            resumeAll: "SequenceResumeAll",
            continue: "SequenceNext",
            previous: "SequencePrevious",
            choice: "SequenceChoice",
            jump: "SequenceJump",
            exit: "SequenceExit",
            exitAll: "SequenceExitAll",
            abandon: "SequenceAbandon",
            abandonAll: "SequenceAbandonAll",
            suspendAll: "SequenceSuspendAll"
          };
          const eventName = navEventMap[parsed.command];
          if (eventName) {
            this.processListeners(eventName, "adl.nav.request", parsed.targetActivityId);
          }
        }
      } else if (result?.navRequest && !navRequest) {
        if (typeof result.navRequest === "object" && Object.hasOwnProperty.call(result.navRequest, "name") && result.navRequest.name) {
          this.processListeners(result.navRequest.name, result.navRequest.data);
        }
      }
      return result;
    }
    return {
      result: global_constants.SCORM_TRUE,
      errorCode: 0
    };
  }
  /**
   * Configure sequencing based on provided settings
   * @param {SequencingSettings} sequencingSettings
   */
  configureSequencing(sequencingSettings) {
    this._sequencingCollections = this._sequencingConfigBuilder.sanitizeSequencingCollections(
      sequencingSettings.collections
    );
    this._activityTreeBuilder.setSequencingCollections(this._sequencingCollections);
    if (sequencingSettings.activityTree) {
      this.configureActivityTree(sequencingSettings.activityTree);
    }
    if (sequencingSettings.sequencingRules) {
      this.configureSequencingRules(sequencingSettings.sequencingRules);
    }
    if (sequencingSettings.sequencingControls) {
      this.configureSequencingControls(sequencingSettings.sequencingControls);
    }
    if (sequencingSettings.rollupRules) {
      this.configureRollupRules(sequencingSettings.rollupRules);
    }
    if (sequencingSettings.hideLmsUi) {
      this._sequencing.hideLmsUi = this._sequencingConfigBuilder.sanitizeHideLmsUi(
        sequencingSettings.hideLmsUi
      );
    } else {
      this._sequencing.hideLmsUi = [];
    }
    if (sequencingSettings.auxiliaryResources) {
      this._sequencing.auxiliaryResources = this._sequencingConfigBuilder.sanitizeAuxiliaryResources(
        sequencingSettings.auxiliaryResources
      );
    } else {
      this._sequencing.auxiliaryResources = [];
    }
  }
  /**
   * Configure activity tree based on provided settings
   * @param {ActivitySettings} activityTreeSettings
   */
  configureActivityTree(activityTreeSettings) {
    const rootActivity = this._activityTreeBuilder.createActivity(activityTreeSettings);
    const activityTree = this._sequencing.activityTree;
    activityTree.root = rootActivity;
    this._extractedScoItemIds = this._activityTreeBuilder.extractActivityIds(rootActivity);
  }
  /**
   * Configure sequencing rules based on provided settings
   * @param {SequencingRulesSettings} sequencingRulesSettings
   */
  configureSequencingRules(sequencingRulesSettings) {
    this._sequencingConfigBuilder.applySequencingRulesSettings(
      this._sequencing.sequencingRules,
      sequencingRulesSettings
    );
  }
  /**
   * Configure sequencing controls based on provided settings
   * @param {SequencingControlsSettings} sequencingControlsSettings
   */
  configureSequencingControls(sequencingControlsSettings) {
    this._sequencingConfigBuilder.applySequencingControlsSettings(
      this._sequencing.sequencingControls,
      sequencingControlsSettings
    );
  }
  /**
   * Configure rollup rules based on provided settings
   * @param {RollupRulesSettings} rollupRulesSettings
   */
  configureRollupRules(rollupRulesSettings) {
    this._sequencingConfigBuilder.applyRollupRulesSettings(
      this._sequencing.rollupRules,
      rollupRulesSettings
    );
  }
  /**
   * Build the context handed to SequencingStatePersistence.
   *
   * `learnerId` is a getter, not a snapshot: the constructor builds this context before the
   * host has loaded cmi.learner_id, and `this.cmi` can be replaced by reset() or a resume,
   * so the persistence layer must read the current value each time it saves or loads.
   *
   * Because the value is live, a loadSequencingState() issued before the host sets
   * cmi.learner_id keys its in-flight dedupe on "unknown", and a second load issued after the
   * id is set keys on the real id, so the two are not coalesced. The learner id cannot change
   * after Initialize(), so the window is limited to hosts that load before initializing.
   * @spec SCORM 2004 4th Ed. RTE 4.2.11 - cmi.learner_id identifies the learner; persisted
   * sequencing state must be attributed to that learner, not to a placeholder.
   * @return {PersistenceContext}
   */
  createPersistenceContext() {
    const api = this;
    return {
      getSettings: () => this.settings,
      apiLog: this.apiLog.bind(this),
      adl: this.adl,
      sequencing: this._sequencing,
      sequencingService: this._sequencingService,
      get learnerId() {
        return api.cmi.learner_id;
      }
    };
  }
  /**
   * Initialize the sequencing service
   * @param {Settings} settings
   */
  initializeSequencingService(settings) {
    try {
      const sequencingConfig = {
        autoRollupOnCMIChange: settings?.sequencing?.autoRollupOnCMIChange ?? false,
        autoProgressOnCompletion: settings?.sequencing?.autoProgressOnCompletion ?? false,
        validateNavigationRequests: settings?.sequencing?.validateNavigationRequests ?? true,
        enableEventSystem: settings?.sequencing?.enableEventSystem ?? true,
        logLevel: settings?.sequencing?.logLevel ?? "info",
        ...settings?.sequencing?.getAttemptElapsedSeconds ? { getAttemptElapsedSeconds: settings.sequencing.getAttemptElapsedSeconds } : {},
        wasCMIElementSetByContent: (element) => this._runtimeSetCMIElements.has(element)
      };
      this._sequencingService = new SequencingService(
        this._sequencing,
        this.cmi,
        this.adl,
        this.eventService || this,
        this.loggingService,
        sequencingConfig
      );
      this._sequencingService.setEventListeners(
        this.buildSequencingEventListeners(settings?.sequencing?.eventListeners)
      );
      this._globalObjectiveManager.updateSequencingService(this._sequencingService);
      this._dataSerializer.updateSequencingService(this._sequencingService);
      if (settings?.sequencingStatePersistence) {
        this._statePersistence = new SequencingStatePersistence(
          this.createPersistenceContext(),
          this._globalObjectiveManager
        );
      }
      this._globalObjectiveManager.syncGlobalObjectiveIdsFromSequencing();
    } catch (error) {
      console.warn("Failed to initialize sequencing service:", error);
      this._sequencingService = null;
    }
  }
  /**
   * Wrap LMS-provided sequencing listeners with API-owned delivery bookkeeping.
   *
   * @spec SCORM 2004 4th Ed. SN DB.2 - Content Delivery Environment Process
   * @spec SCORM 2004 4th Ed. RTE 4.2.5, Table 4.2.5a - cmi.completion_threshold
   * @spec SCORM 2004 4th Ed. RTE 4.2.17, Table 4.2.17a - cmi.objectives
   */
  buildSequencingEventListeners(listeners) {
    return {
      ...listeners,
      onActivityDelivery: (activity) => {
        this.applyDeliveredActivityLaunchData(activity);
        listeners?.onActivityDelivery?.(activity);
      }
    };
  }
  /**
   * Get the sequencing service
   * @return {SequencingService | null}
   */
  getSequencingService() {
    return this._sequencingService;
  }
  /**
   * Preview a host Continue/Previous click without ending the SCO or changing its
   * tracking data. The result reflects currently reported CMI, not future SCO writes.
   * This host extension does not change SCORM's adl.nav.request_valid semantics.
   */
  previewNavigationRequest(request) {
    if (this.isInitialized() && this._sequencingService) {
      return this._sequencingService.previewNavigationRequest(request);
    }
    return {
      outcome: "unknown",
      targetActivityId: null,
      endSequencingSession: false,
      exception: null
    };
  }
  /**
   * Set sequencing event listeners
   * @param {SequencingEventListeners} listeners
   *
   * @spec SCORM 2004 4th Ed. SN DB.2 - Content Delivery Environment Process
   * @spec SCORM 2004 4th Ed. RTE 4.2.5 / 4.2.17 - launch-static CMI data
   */
  setSequencingEventListeners(listeners) {
    if (this._sequencingService) {
      this._sequencingService.setEventListeners(this.buildSequencingEventListeners(listeners));
    }
  }
  /**
   * Update sequencing configuration
   * @param {SequencingConfiguration} config
   */
  updateSequencingConfiguration(config) {
    if (this._sequencingService) {
      this._sequencingService.updateConfiguration(config);
    }
  }
  /**
   * Get current sequencing state information
   * @return {object}
   */
  getSequencingState() {
    if (this._sequencingService) {
      return this._sequencingService.getSequencingState();
    }
    return {
      isInitialized: false,
      isActive: false,
      currentActivity: null,
      rootActivity: this._sequencing.getRootActivity(),
      lastSequencingResult: null
    };
  }
  /**
   * Process a navigation request directly
   * @param {string} request
   * @param {string} targetActivityId
   * @return {boolean}
   */
  processNavigationRequest(request, targetActivityId) {
    if (this._sequencingService) {
      const result = this._sequencingService.processNavigationRequest(request, targetActivityId);
      if (result && this.settings.sequencingStatePersistence?.autoSaveOn === "navigate") {
        this.autoSaveSequencingState("processNavigationRequest");
      }
      return result;
    }
    return false;
  }
  autoSaveSequencingState(source) {
    this.saveSequencingState().then((saved) => {
      if (!saved) {
        this.apiLog(source, "Failed to auto-save sequencing state", LogLevelEnum.WARN);
      }
    }).catch(() => {
      this.apiLog(source, "Failed to auto-save sequencing state", LogLevelEnum.WARN);
    });
  }
  /**
   * Reset sequencing state explicitly
   */
  resetSequencingState() {
    this._sequencing?.reset();
    this._sequencingService?.setEventListeners({});
  }
  /**
   * Get tracking data for a specific activity
   * attemptCompletionAmount includes completion measure rollup for clusters.
   * Only use it when attemptCompletionAmountStatus is true; false means unknown.
   * @param {string} activityId
   * @return {object | null}
   */
  getActivityTrackingData(activityId) {
    if (!this._sequencing?.activityTree) {
      return null;
    }
    const activity = this._sequencing.activityTree.getActivity(activityId);
    if (!activity) {
      return null;
    }
    return {
      completionStatus: activity.completionStatus || "unknown",
      successStatus: activity.successStatus || "unknown",
      progressMeasure: activity.progressMeasure ?? null,
      attemptCompletionAmount: activity.attemptCompletionAmount,
      attemptCompletionAmountStatus: activity.attemptCompletionAmountStatus,
      score: activity.objectiveMeasureStatus ? activity.objectiveNormalizedMeasure : null
    };
  }
  /**
   * Save current sequencing state to persistent storage
   * @param {Partial<SequencingStateMetadata>} metadata
   * @return {Promise<boolean>}
   */
  async saveSequencingState(metadata) {
    if (this._statePersistence) {
      return this._statePersistence.saveSequencingState(metadata);
    }
    if (!this.settings.sequencingStatePersistence) {
      this.apiLog(
        "saveSequencingState",
        "No persistence configuration provided",
        LogLevelEnum.WARN
      );
      return false;
    }
    const persistence = new SequencingStatePersistence(
      this.createPersistenceContext(),
      this._globalObjectiveManager
    );
    return persistence.saveSequencingState(metadata);
  }
  /**
   * Load sequencing state from persistent storage
   * @param {Partial<SequencingStateMetadata>} metadata
   * @return {Promise<boolean>}
   */
  async loadSequencingState(metadata) {
    if (this._statePersistence) {
      return this._statePersistence.loadSequencingState(metadata);
    }
    if (!this.settings.sequencingStatePersistence) {
      this.apiLog(
        "loadSequencingState",
        "No persistence configuration provided",
        LogLevelEnum.WARN
      );
      return false;
    }
    const persistence = new SequencingStatePersistence(
      this.createPersistenceContext(),
      this._globalObjectiveManager
    );
    return persistence.loadSequencingState(metadata);
  }
  /**
   * Serialize current sequencing state to JSON string
   * @return {string} Serialized state
   */
  serializeSequencingState() {
    if (this._statePersistence) {
      return this._statePersistence.serializeSequencingState();
    }
    const persistence = new SequencingStatePersistence(
      this.createPersistenceContext(),
      this._globalObjectiveManager
    );
    return persistence.serializeSequencingState();
  }
  /**
   * Deserialize sequencing state from JSON string
   * @param {string} stateData - Serialized state data
   * @return {boolean} Success status
   */
  deserializeSequencingState(stateData) {
    if (this._statePersistence) {
      return this._statePersistence.deserializeSequencingState(stateData);
    }
    const persistence = new SequencingStatePersistence(
      this.createPersistenceContext(),
      this._globalObjectiveManager
    );
    return persistence.deserializeSequencingState(stateData);
  }
  /**
   * Determines the appropriate cmi.entry value based on previous exit state.
   * @param {string} previousExit
   * @param {boolean} hasSuspendData
   * @return {string}
   */
  determineEntryValue(previousExit, hasSuspendData) {
    return this._dataSerializer.determineEntryValue(previousExit, hasSuspendData);
  }
}

if (typeof window !== "undefined") {
  window.Scorm12API = Scorm12API;
  window.Scorm2004API = Scorm2004API;
}

const SCORM_12_METHODS = /* @__PURE__ */ new Set([
  "LMSInitialize",
  "LMSFinish",
  "LMSGetValue",
  "LMSSetValue",
  "LMSCommit",
  "LMSGetLastError",
  "LMSGetErrorString",
  "LMSGetDiagnostic"
]);
const SCORM_2004_METHODS = /* @__PURE__ */ new Set([
  "Initialize",
  "Terminate",
  "GetValue",
  "SetValue",
  "Commit",
  "GetLastError",
  "GetErrorString",
  "GetDiagnostic"
]);
class CrossFrameAPI {
  _cache = /* @__PURE__ */ new Map();
  _cacheTimestamps = /* @__PURE__ */ new Map();
  _lastError = "0";
  _pending = /* @__PURE__ */ new Map();
  _counter = 0;
  _origin;
  _targetWindow;
  _timeout;
  _heartbeatInterval;
  _heartbeatTimeout;
  _scormMethods;
  _destroyed = false;
  _connected = true;
  _lastHeartbeatResponse = Date.now();
  _heartbeatTimer;
  _eventListeners = /* @__PURE__ */ new Map();
  _boundOnMessage;
  /**
   * Type guard to validate MessageResponse structure
   */
  static _isValidMessageResponse(data) {
    if (typeof data !== "object" || data === null) return false;
    const resp = data;
    if (typeof resp.messageId !== "string" || resp.messageId.length === 0) return false;
    if (resp.error !== void 0) {
      if (typeof resp.error !== "object" || resp.error === null) return false;
      const err = resp.error;
      if (typeof err.message !== "string") return false;
      if (err.code !== void 0 && typeof err.code !== "string") return false;
    }
    if (resp.isHeartbeat !== void 0 && typeof resp.isHeartbeat !== "boolean") return false;
    return true;
  }
  /**
   * Validates that args is an array and sanitizes it for safe use
   */
  static _validateArgs(args) {
    if (!Array.isArray(args)) return false;
    return true;
  }
  _handler = {
    get: (target, prop, receiver) => {
      if (typeof prop !== "string" || prop in target) {
        const v = Reflect.get(target, prop, receiver);
        return typeof v === "function" ? v.bind(target) : v;
      }
      if (!target._scormMethods.has(prop)) return void 0;
      const methodName = prop;
      const isGet = methodName.endsWith("GetValue");
      const isSet = methodName.startsWith("LMSSet") || methodName.endsWith("SetValue");
      const isInit = methodName === "Initialize" || methodName === "LMSInitialize";
      const isFinish = methodName === "Terminate" || methodName === "LMSFinish";
      const isCommit = methodName === "Commit" || methodName === "LMSCommit";
      const isErrorString = methodName === "GetErrorString" || methodName === "LMSGetErrorString";
      const isDiagnostic = methodName === "GetDiagnostic" || methodName === "LMSGetDiagnostic";
      return (...args) => {
        if (!CrossFrameAPI._validateArgs(args)) {
          console.error(`CrossFrameAPI: Invalid arguments for ${methodName}`);
          return "";
        }
        if (isSet && args.length >= 2) {
          const key = args[0];
          target._cache.set(key, String(args[1]));
          target._cacheTimestamps.set(key, Date.now());
          target._lastError = "0";
        }
        const requestTime = Date.now();
        target._post(methodName, args).then((res) => {
          if (isGet && args.length >= 1) {
            const key = args[0];
            const localModTime = target._cacheTimestamps.get(key) ?? 0;
            if (localModTime < requestTime) {
              target._cache.set(key, String(res));
              target._cacheTimestamps.delete(key);
            }
            target._lastError = "0";
          }
          if (isErrorString && args.length >= 1) {
            const code = String(args[0]);
            target._cache.set(`error_${code}`, String(res));
          }
          if (isDiagnostic && args.length >= 1) {
            const code = String(args[0]);
            target._cache.set(`diag_${code}`, String(res));
          }
          if (methodName === "GetLastError" || methodName === "LMSGetLastError") {
            target._lastError = String(res);
          }
        }).catch((err) => target._capture(methodName, err));
        if (isGet && args.length >= 1) {
          return target._cache.get(args[0]) ?? "";
        }
        if (isErrorString && args.length >= 1) {
          const code = String(args[0]);
          return target._cache.get(`error_${code}`) ?? "";
        }
        if (isDiagnostic && args.length >= 1) {
          const code = String(args[0]);
          return target._cache.get(`diag_${code}`) ?? "";
        }
        if (isInit || isFinish || isCommit || isSet) {
          const result = "true";
          target._post("getFlattenedCMI", []).then((all) => {
            if (all && typeof all === "object") {
              const entries = Object.entries(all);
              entries.forEach(([key, val]) => {
                const localModTime = target._cacheTimestamps.get(key) ?? 0;
                if (localModTime < requestTime) {
                  target._cache.set(key, val);
                  target._cacheTimestamps.delete(key);
                }
              });
            }
            target._lastError = "0";
          }).catch((err) => target._capture("getFlattenedCMI", err));
          return result;
        }
        if (methodName === "GetLastError" || methodName === "LMSGetLastError") {
          return target._lastError;
        }
        return "";
      };
    }
  };
  /**
   * Creates a new CrossFrameAPI instance.
   * @param targetOrigin - Origin to send messages to. Default "*" sends to any origin.
   * @param targetWindow - Window to send messages to. Default is window.parent.
   * @param options - Configuration options
   */
  constructor(targetOrigin = "*", targetWindow = window.parent, options = {}) {
    this._origin = targetOrigin;
    this._targetWindow = targetWindow;
    this._timeout = options.timeout ?? 5e3;
    this._heartbeatInterval = options.heartbeatInterval ?? 3e4;
    this._heartbeatTimeout = options.heartbeatTimeout ?? 6e4;
    this._scormMethods = options.scormVersion === "1.2" ? SCORM_12_METHODS : options.scormVersion === "2004" ? SCORM_2004_METHODS : /* @__PURE__ */ new Set([...SCORM_12_METHODS, ...SCORM_2004_METHODS]);
    for (const [element, value] of Object.entries(options.initialValues ?? {})) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        this._cache.set(element, String(value));
      }
    }
    if (targetOrigin === "*") {
      console.warn(
        "CrossFrameAPI: Using wildcard origin ('*') allows any origin to receive messages. This is insecure for production use. Specify an explicit origin (e.g., 'https://lms.example.com') to restrict message recipients."
      );
    }
    this._boundOnMessage = this._onMessage.bind(this);
    window.addEventListener("message", this._boundOnMessage);
    this._startHeartbeat();
    return new Proxy(this, this._handler);
  }
  /**
   * Destroys this instance, removing event listeners and preventing further message processing.
   * Once destroyed, the instance cannot be reused.
   */
  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    window.removeEventListener("message", this._boundOnMessage);
    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = void 0;
    }
    for (const pending of Array.from(this._pending.values())) {
      clearTimeout(pending.timer);
      pending.reject(new Error("CrossFrameAPI destroyed"));
    }
    this._pending.clear();
    this._cache.clear();
    this._cacheTimestamps.clear();
    this._eventListeners.clear();
  }
  /**
   * Subscribes to a CrossFrame event.
   * @param event - Event type to listen for
   * @param callback - Function to call when event occurs
   */
  on(event, callback) {
    if (!this._eventListeners.has(event)) {
      this._eventListeners.set(event, /* @__PURE__ */ new Set());
    }
    this._eventListeners.get(event)?.add(callback);
  }
  /**
   * Unsubscribes from a CrossFrame event.
   * @param event - Event type to stop listening for
   * @param callback - Function to remove
   */
  off(event, callback) {
    this._eventListeners.get(event)?.delete(callback);
  }
  /**
   * Returns whether the connection to the LMS frame is currently active.
   */
  get connected() {
    return this._connected;
  }
  /**
   * Emits an event to all registered listeners.
   */
  _emit(event) {
    this._eventListeners.get(event.type)?.forEach((cb) => cb(event));
  }
  /**
   * Starts the heartbeat mechanism for connection detection.
   */
  _startHeartbeat() {
    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
    }
    this._heartbeatTimer = setInterval(() => {
      if (this._destroyed) return;
      const timeSinceLastResponse = Date.now() - this._lastHeartbeatResponse;
      if (timeSinceLastResponse > this._heartbeatTimeout && this._connected) {
        this._connected = false;
        this._emit({ type: "connectionLost" });
      }
      this._sendHeartbeat();
    }, this._heartbeatInterval);
  }
  /**
   * Sends a heartbeat ping to the LMS frame.
   */
  _sendHeartbeat() {
    const messageId = `hb-${Date.now()}-${this._counter++}`;
    const msg = {
      messageId,
      method: "__heartbeat__",
      params: [],
      isHeartbeat: true
    };
    this._targetWindow.postMessage(msg, this._origin);
  }
  /**
   * Send a message to the LMS frame and return a promise for its response.
   */
  _post(method, params) {
    if (this._destroyed) {
      return Promise.reject(new Error("CrossFrameAPI destroyed"));
    }
    const messageId = `cfapi-${Date.now()}-${this._counter++}`;
    const requestTime = Date.now();
    const safeParams = params.map((p) => {
      if (typeof p === "function") {
        console.warn("Dropping function param when posting SCORM call:", method);
        return void 0;
      }
      return p;
    });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this._pending.has(messageId)) {
          this._pending.delete(messageId);
          reject(new Error(`Timeout calling ${method}`));
        }
      }, this._timeout);
      this._pending.set(messageId, { resolve, reject, timer, requestTime, method });
      const msg = { messageId, method, params: safeParams };
      this._targetWindow.postMessage(msg, this._origin);
    });
  }
  /**
   * Handle incoming postMessage responses from the LMS frame.
   */
  _onMessage(ev) {
    if (this._destroyed) return;
    if (this._origin !== "*" && ev.origin !== this._origin) {
      return;
    }
    if (ev.source && ev.source !== this._targetWindow) {
      return;
    }
    if (!CrossFrameAPI._isValidMessageResponse(ev.data)) return;
    const data = ev.data;
    if (data.isHeartbeat) {
      this._lastHeartbeatResponse = Date.now();
      if (!this._connected) {
        this._connected = true;
        this._emit({ type: "connectionRestored" });
      }
      return;
    }
    const pending = this._pending.get(data.messageId);
    if (!pending) return;
    clearTimeout(pending.timer);
    this._pending.delete(data.messageId);
    if (data.error) {
      if (data.error.message === "Rate limit exceeded") {
        this._emit({ type: "rateLimited", method: pending.method });
      }
      pending.reject(data.error);
    } else {
      pending.resolve(data.result);
    }
  }
  /**
   * Capture and cache SCORM errors.
   */
  _capture(method, err) {
    let errorMessage = "Unknown error";
    let explicitCode;
    if (err instanceof Error) {
      errorMessage = err.message;
    } else if (typeof err === "object" && err !== null && "message" in err) {
      errorMessage = String(err.message);
    }
    if (typeof err === "object" && err !== null && "code" in err && typeof err.code === "string" && /^\d{3}$/.test(err.code)) {
      explicitCode = err.code;
    }
    console.error(`CrossFrameAPI ${method} error:`, err);
    const match = /(?:error code|code)?\s*(\d{3})\b/i.exec(errorMessage);
    const code = explicitCode ?? match?.[1] ?? String(global_errors.GENERAL);
    this._lastError = code;
    this._cache.set(`error_${code}`, errorMessage);
  }
}

class CrossFrameLMS {
  _api;
  _origin;
  _rateLimit;
  _requestTimes = [];
  _destroyed = false;
  _boundOnMessage;
  /**
   * Strict allowlist of methods that can be invoked via cross-frame messages.
   * Only SCORM API methods and internal helpers are permitted.
   */
  static ALLOWED_METHODS = /* @__PURE__ */ new Set([
    // SCORM 1.2 methods
    "LMSInitialize",
    "LMSFinish",
    "LMSGetValue",
    "LMSSetValue",
    "LMSCommit",
    "LMSGetLastError",
    "LMSGetErrorString",
    "LMSGetDiagnostic",
    // SCORM 2004 methods
    "Initialize",
    "Terminate",
    "GetValue",
    "SetValue",
    "Commit",
    "GetLastError",
    "GetErrorString",
    "GetDiagnostic",
    // Internal method for cache warming
    "getFlattenedCMI"
  ]);
  /**
   * Creates a new CrossFrameLMS instance.
   * @param api - The SCORM API instance to delegate calls to
   * @param targetOrigin - Origin to accept messages from. Default "*" accepts all origins.
   * @param options - Configuration options
   */
  constructor(api, targetOrigin = "*", options = {}) {
    this._api = api;
    this._origin = targetOrigin;
    this._rateLimit = options.rateLimit ?? 100;
    if (targetOrigin === "*") {
      console.warn(
        "CrossFrameLMS: Using wildcard origin ('*') allows any origin to send messages. This is insecure for production use. Specify an explicit origin (e.g., 'https://content.example.com') to restrict message sources."
      );
    }
    this._boundOnMessage = this._onMessage.bind(this);
    window.addEventListener("message", this._boundOnMessage);
  }
  /**
   * Destroys this instance, removing event listeners and preventing further message processing.
   * Once destroyed, the instance cannot be reused.
   */
  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    window.removeEventListener("message", this._boundOnMessage);
    this._requestTimes.length = 0;
  }
  /**
   * Checks if the rate limit has been exceeded.
   * Uses a sliding window of 1 second.
   * @returns true if rate limit exceeded, false otherwise
   */
  _isRateLimited() {
    const now = Date.now();
    this._requestTimes = this._requestTimes.filter((t) => now - t < 1e3);
    if (this._requestTimes.length >= this._rateLimit) {
      return true;
    }
    this._requestTimes.push(now);
    return false;
  }
  /**
   * Type guard to validate MessageData structure
   */
  static _isValidMessageData(data) {
    if (typeof data !== "object" || data === null) return false;
    const msg = data;
    if (typeof msg.messageId !== "string" || msg.messageId.length === 0) return false;
    if (typeof msg.method !== "string" || msg.method.length === 0) return false;
    if (msg.params !== void 0 && !Array.isArray(msg.params)) return false;
    if (msg.isHeartbeat !== void 0 && typeof msg.isHeartbeat !== "boolean") return false;
    return true;
  }
  /**
   * Handles incoming postMessage events from child frames.
   */
  _onMessage(ev) {
    if (this._destroyed) return;
    if (this._origin !== "*" && ev.origin !== this._origin) {
      return;
    }
    if (!CrossFrameLMS._isValidMessageData(ev.data)) return;
    const msg = ev.data;
    if (!ev.source) return;
    if (!("postMessage" in ev.source)) return;
    const source = ev.source;
    if (msg.isHeartbeat) {
      const resp = {
        messageId: msg.messageId,
        isHeartbeat: true
      };
      source.postMessage(resp, this._origin);
      return;
    }
    if (this._isRateLimited()) {
      const resp = {
        messageId: msg.messageId,
        error: { message: "Rate limit exceeded", code: "101" }
      };
      source.postMessage(resp, this._origin);
      return;
    }
    if (!CrossFrameLMS.ALLOWED_METHODS.has(msg.method)) {
      const resp = {
        messageId: msg.messageId,
        error: { message: `Method not allowed: ${msg.method}`, code: "101" }
      };
      source.postMessage(resp, this._origin);
      return;
    }
    this._process(msg, source);
  }
  /**
   * Processes a validated message by invoking the requested API method.
   */
  _process(msg, source) {
    const sendResponse = (result, error) => {
      const resp = { messageId: msg.messageId };
      if (result !== void 0) resp.result = result;
      if (error !== void 0) resp.error = error;
      source.postMessage(resp, this._origin);
    };
    try {
      const fn = this._api[msg.method];
      if (typeof fn !== "function") {
        sendResponse(void 0, { message: `Method ${msg.method} not found` });
        return;
      }
      const params = Array.isArray(msg.params) ? msg.params : [];
      const result = fn.apply(this._api, params);
      if (result && typeof result.then === "function") {
        result.then((r) => sendResponse(r)).catch((e) => {
          const message = e instanceof Error ? e.message : "Unknown error";
          const code = e && typeof e === "object" && "code" in e && typeof e.code === "string" ? e.code : void 0;
          const errorObj = { message };
          if (code !== void 0) {
            errorObj.code = code;
          }
          sendResponse(void 0, errorObj);
        });
      } else {
        sendResponse(result);
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unknown error";
      const code = e && typeof e === "object" && "code" in e && typeof e.code === "string" ? e.code : void 0;
      const errorObj = { message };
      if (code !== void 0) {
        errorObj.code = code;
      }
      sendResponse(void 0, errorObj);
    }
  }
}

exports.CrossFrameAPI = CrossFrameAPI;
exports.CrossFrameLMS = CrossFrameLMS;
exports.Scorm12API = Scorm12API;
exports.Scorm2004API = Scorm2004API;
//# sourceMappingURL=scorm-again.cjs.map
