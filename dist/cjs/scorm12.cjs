'use strict';

Object.defineProperty(exports, '__esModule', { value: true });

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
  comments_children: "content,location,time",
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
  student_data_children: "mastery_score,max_time_allowed,time_limit_action",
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

const TARGET_ATTRIBUTE_PREFIX = "{target=";
function splitCMIElement(element) {
  const start = element.lastIndexOf("." + TARGET_ATTRIBUTE_PREFIX);
  if (start !== -1 && element.endsWith("}") && !/[{}]/.test(element.slice(start + 1 + TARGET_ATTRIBUTE_PREFIX.length, -1))) {
    return [...element.slice(0, start).split("."), element.slice(start + 1)];
  }
  return element.split(".");
}
function elementNames(constants, extra) {
  const names = /* @__PURE__ */ new Set(["_children", "_count", "_version", ...extra]);
  for (const [key, value] of Object.entries(constants)) {
    if (key.endsWith("_children") && typeof value === "string") {
      for (const name of value.split(",")) names.add(name);
    }
  }
  return names;
}
const names12 = elementNames(scorm12_constants, ["comments_from_lms", "event"]);
const names2004 = elementNames(scorm2004_constants, [
  "nav",
  "data",
  "request",
  "request_valid",
  "continue",
  "previous",
  "choice",
  "jump",
  "exit",
  "exitAll",
  "abandon",
  "abandonAll",
  "suspendAll"
]);
function isDataModelElement(element, scorm2004) {
  const [root, ...segments] = splitCMIElement(element);
  if (root !== "cmi" && root !== (scorm2004 ? "adl" : "nav")) return false;
  const names = scorm2004 ? names2004 : names12;
  return segments.every((segment) => {
    if (segment.startsWith(TARGET_ATTRIBUTE_PREFIX)) return scorm2004 && segment.endsWith("}");
    return !/^[a-zA-Z_$]/.test(segment) || names.has(segment);
  });
}
function isIndex(segment) {
  return /^\d+$/.test(segment);
}
function collectionIndex(segment) {
  return segment !== void 0 && isIndex(segment) ? Number(segment) : void 0;
}
function writeTraversalIndex(token, scorm2004, length) {
  const index = collectionIndex(token);
  if (index !== void 0) return scorm2004 && index > length ? null : index;
  if (token === "") return null;
  const prefix = parseInt(token, 10);
  if (prefix > length && !/^\d/.test(token)) return prefix;
  return Number.isNaN(prefix) ? NaN : null;
}
function readTraversalIndex(token) {
  const index = collectionIndex(token);
  if (index !== void 0) return index;
  return Number.isNaN(parseInt(token, 10)) ? NaN : Infinity;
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
   * CMITimespan - Time interval in HHHH:MM:SS.SS format (RTE p. 3-58)
   * We allow more digits for the hour to support values generated
   * by getSecondsAsHHMMSS which can produce larger hour values
   * (e.g., 17496:00:00 for very long durations).
   * Accept one or more hour digits and two digits each for minutes and seconds.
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
   * CMIIdentifier - Printable ASCII characters, max 255 chars (RTE p. 3-58)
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
   * with format varying by interaction type (see RTE pp. 3-53 to 3-55 and 3-58).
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
  /** CMIExit - Exit vocabulary (RTE pp. 3-31 and 3-59) */
  CMIExit: "^(time-out|suspend|logout|)$",
  /** CMIType - Interaction type vocabulary (RTE 3.4.2.7.2) */
  CMIType: "^(true-false|choice|fill-in|matching|performance|sequencing|likert|numeric)$",
  /** CMIResult - Interaction result vocabulary (RTE pp. 3-56 and 3-59) */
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
  /** Character strings have a minimum supported capacity, with no upper bound. */
  CMIString: "^[\\s\\S]*$",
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
   * CMITime - ISO 8601 timestamp format (RTE pp. RTE-4-15 to RTE-4-18)
   * Year range expanded from 1970-2038 to 1970-9999 to support future dates
   */
  CMITime: "^(19[7-9][0-9]|[2-9][0-9]{3})(?:-(0[1-9]|1[0-2])(?:-(0[1-9]|[1-2][0-9]|3[0-1])(?:T([0-1][0-9]|2[0-3])(?::[0-5][0-9](?::[0-5][0-9](?:\\.[0-9]{1,6})?)?(?:Z|[+-]([0-1][0-9]|2[0-3])(?::[0-5][0-9])?)?)?)?)?)?$",
  /** CMITimespan - ISO 8601 duration format (RTE pp. RTE-4-15 to RTE-4-18) */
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
   * CMIIdentifier - Identifier with a word character, max 250 chars (RTE pp. RTE-4-15 to RTE-4-18)
   * Must contain at least one word character (\w) and only allow: letters,
   * numbers, - ( ) + . : = @ ; $ _ ! * ' % / #
   */
  CMIIdentifier: "^(?=.*\\w)[\\w\\-\\(\\)\\+\\.\\:\\=\\@\\;\\$\\_\\!\\*\\'\\%\\/\\#]{1,250}$",
  /** CMIShortIdentifier - Short identifier with a word character, max 250 chars (RTE pp. RTE-4-15 to RTE-4-18) */
  CMIShortIdentifier: "^(?=.*\\w)[\\w\\-\\(\\)\\+\\.\\:\\=\\@\\;\\$\\_\\!\\*\\'\\%\\/\\#]{1,250}$",
  /** CMILongIdentifier - Long identifier without strict URN validation, max 4000 chars. For a URN, the 4000 characters start after `urn:<namespace>:` (RTE pp. RTE-4-15 to RTE-4-18) */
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

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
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
const getSecondsAsHHMMSS = (totalSeconds) => {
  if (!totalSeconds || totalSeconds <= 0) {
    return "00:00:00";
  }
  totalSeconds = Math.round(totalSeconds * 100) / 100;
  const hours = Math.floor(totalSeconds / SECONDS_PER_HOUR);
  const minutes = Math.floor(totalSeconds % SECONDS_PER_HOUR / SECONDS_PER_MINUTE);
  const seconds = Math.floor(totalSeconds % SECONDS_PER_MINUTE);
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
        scorm12_errors$1["101"]?.basicMessage ?? "General error",
        scorm12_errors$1["101"]?.detailMessage
      );
    }
    Object.setPrototypeOf(this, Scorm12ValidationError.prototype);
  }
}

scorm2004_constants.error_descriptions;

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
  exitAllOnTimeOut: false,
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
        const navRequest = httpResult?.navRequest;
        const navigation = typeof navRequest === "string" && navRequest !== "" || navRequest !== null && typeof navRequest === "object" && !Array.isArray(navRequest) ? { navRequest } : {};
        if (httpResult === null || !{}.hasOwnProperty.call(httpResult, "result")) {
          return { result: global_constants.SCORM_TRUE, errorCode: 0, ...navigation };
        }
        return {
          ...navigation,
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
  allowDynamicSharedDataStores: true,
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
      if (returnValue !== global_constants.SCORM_TRUE && this.context.isInitialized()) {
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
    const index = writeTraversalIndex(
      structure[idx + 1] ?? "",
      scorm2004,
      refObject.childArray.length
    );
    if (index === null) {
      this.context.throwSCORMError(
        CMIElement,
        getErrorCode(this.context.errorCodes, scorm2004 ? "GENERAL_SET_FAILURE" : "ARGUMENT_ERROR")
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
    const index = readTraversalIndex(structure[idx + 1] ?? "");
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
        ...metadata?.writableSharedData && { writableSharedData: metadata.writableSharedData },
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
    return queue.filter((item) => item.courseId === courseId && item.learnerId === learnerId).map(
      ({ data, writableSharedData }) => writableSharedData === void 0 || Array.isArray(data) ? data : { ...data, sharedData: writableSharedData }
    );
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
      const syncedCount = syncQueue.length - remainingQueue.length;
      const seenIds = new Set(syncQueue.map((item) => item.id));
      const currentQueue = this.getFromStorage(this.syncQueue) || [];
      remainingQueue.push(...currentQueue.filter((item) => !seenIds.has(item.id)));
      this.saveToStorage(this.syncQueue, remainingQueue);
      for (const courseId of new Set(syncQueue.filter(matches).map((item) => item.courseId))) {
        if (!remainingQueue.some((item) => item.courseId === courseId)) {
          this.removeFromStorage(`${this.storeName}_${courseId}`);
        }
      }
      this.apiLog(
        "OfflineStorageService",
        `Sync completed. ${syncedCount} items synced, ${remainingQueue.length} items remaining`,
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
          // unflatten drops empty segments. Keep a key with an empty index, so it is refused.
          /\.\.\d/.test(item.key) ? obj : unflatten(obj),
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
  _settings = { ...DefaultSettings };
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
  /** Restores one value of an offline snapshot. */
  restoreOfflineValue(element, value) {
    this.setCMIValue(element, value);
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
            this.restoreOfflineValue(element, value);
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
   * Public Get/Set calls may name only SCORM data model elements. Host loading uses
   * getCMIValue and setCMIValue directly, so it is not affected. A missing or empty
   * name keeps its own error code. Any other value must be a primitive string.
   */
  checkElementAccess(method, element) {
    if (element === void 0 || element === null || element === "") return true;
    if (typeof element === "string" && isDataModelElement(element, this.scorm2004)) return true;
    const name = typeof element === "string" ? element : typeof element;
    this.throwSCORMError(
      name,
      this._error_codes.UNDEFINED_DATA_MODEL ?? 401,
      `The data model element passed to ${method} (${name}) is not a valid SCORM data model element.`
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
  getValue(callbackName, checkTerminated, CMIElement) {
    let returnValue = "";
    if (this.checkState(
      checkTerminated,
      this._error_codes.RETRIEVE_BEFORE_INIT ?? 0,
      this._error_codes.RETRIEVE_AFTER_TERM ?? 0
    )) {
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
    const snapshot = flatten(this.renderCMIToJSONObject());
    const addKeywords = (model, path) => {
      for (const keyword of ["_version", "_children", "_count"]) {
        if (keyword in model) {
          snapshot[`${path}.${keyword}`] = String(model[keyword]);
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
          ...this.captureOfflineSharedData && {
            writableSharedData: this.captureOfflineSharedData()
          },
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
  _defaultMax;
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
    this._defaultMax = this._max;
    this.__invalid_error_code = params.invalidErrorCode || scorm12_errors.INVALID_SET_VALUE;
    this.__invalid_type_code = params.invalidTypeCode || scorm12_errors.TYPE_MISMATCH;
    this.__invalid_range_code = params.invalidRangeCode || scorm12_errors.VALUE_OUT_OF_RANGE;
    this.__decimal_regex = params.decimalRegex || scorm12_regex.CMIDecimal;
    this.__error_class = params.errorClass;
    this.__allow_empty_string = params.allowEmptyString ?? false;
  }
  /**
   * Clear raw and min and restore the constructor default for max.
   */
  reset() {
    this._initialized = false;
    this._raw = "";
    this._min = "";
    this._max = this._defaultMax;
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
    this._lesson_location = "";
    this._lesson_status = "not attempted";
    this._suspend_data = "";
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
   * @spec RTE p. 3-58 - cmi.core.total_time
   * @return {string}
   */
  get total_time() {
    return this._total_time;
  }
  /**
   * Setter for _total_time. Can only be called before  initialization.
   * @spec RTE p. 3-58 - cmi.core.total_time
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
   * @spec RTE pp. 3-31 and 3-59 - cmi.core.exit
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

class CMIObjectives extends CMIArray {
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
}
class CMIObjectivesObject extends BaseCMI {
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
   * @spec RTE p. 3-58 - cmi.objectives.n.id
   * @return {string}
   */
  get id() {
    return this._id;
  }
  /**
   * Setter for _id
   * @spec RTE p. 3-58 - cmi.objectives.n.id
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
}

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
  _time_limit_action = "continue,no message";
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
      this._time_limit_action = "continue,no message";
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

class CMIInteractions extends CMIArray {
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
}
class CMIInteractionsObject extends BaseCMI {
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
   * @spec RTE pp. 3-56 and 3-59 - cmi.interactions.n.result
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
}
class CMIInteractionsObjectivesObject extends BaseCMI {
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
}
class CMIInteractionsCorrectResponsesObject extends BaseCMI {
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
}

class CMI extends BaseRootCMI {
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
    this.objectives = new CMIObjectives();
    this.student_data = student_data ? student_data : new CMIStudentData();
    this.student_preference = new CMIStudentPreference();
    this.interactions = new CMIInteractions();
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
   *
   * SCORM 1.2 RTE 3.4.2.6: once the SCO is running, each call appends to the existing
   * comments instead of overwriting them. Before initialization the LMS loads the stored
   * comments, and that replaces the value. The size limit applies to the combined text.
   *
   * @param {string} comments
   */
  set comments(comments) {
    const appends = this.initialized && comments !== void 0;
    this.replaceComments(appends ? this._comments + comments : comments);
  }
  /**
   * Replaces the stored comments, also after initialization. An offline snapshot already
   * holds the combined text, so it must not be appended to the comments loaded by the LMS.
   *
   * @param {string} comments
   */
  replaceComments(comments) {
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
}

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
  get scorm2004() {
    return false;
  }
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
    const settingsCopy = { ...settings };
    if (settingsCopy.mastery_override === void 0) {
      settingsCopy.mastery_override = true;
    }
    super(scorm12_errors, settingsCopy, httpService);
    this.cmi = new CMI();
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
  protectedResult;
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
  lmsInitialize(parameter = "") {
    if (parameter !== "") {
      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
      return global_constants.SCORM_FALSE;
    }
    this.restoreOfflineData();
    if (this.isNotInitialized()) {
      const { credit, lesson_status, score } = this.cmi.core;
      if (credit === "no-credit" && ["passed", "failed", "completed", "browsed"].includes(lesson_status)) {
        this.protectedResult = {
          lesson_status,
          score: score.toJSON(),
          numericScore: score.getScoreObject()
        };
      }
    }
    this.cmi.initialize();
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
      const event = this.nav.event;
      if (event === "continue" || event === "_continue" || event === "" && this.settings.autoProgress) {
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
  /** The snapshot holds the combined comments: replace them instead of appending again. */
  restoreOfflineValue(element, value) {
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
      return new CMIObjectivesObject();
    } else if (foundFirstIndex && stringMatches(CMIElement, "cmi\\.interactions\\.\\d+\\.correct_responses\\.\\d+")) {
      return new CMIInteractionsCorrectResponsesObject();
    } else if (foundFirstIndex && stringMatches(CMIElement, "cmi\\.interactions\\.\\d+\\.objectives\\.\\d+")) {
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
    if (newAPI === this) return;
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
  getFlattenedCMI() {
    return { ...super.getFlattenedCMI(), "cmi.core.total_time": this.cmi.core.total_time };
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
    const core = cmiExport.cmi.core;
    if (this.protectedResult) {
      core.lesson_status = this.protectedResult.lesson_status;
      core.score = { ...this.protectedResult.score };
    }
    if (terminateCommit || includeTotalTime) {
      core.total_time = this.cmi.getCurrentTotalTime();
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
    const lessonStatus = this.protectedResult?.lesson_status ?? this.cmi.core.lesson_status;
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
    const scoreObject = this.protectedResult ? { ...this.protectedResult.numericScore } : this.cmi?.core?.score?.getScoreObject() || {};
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
      const core = this.cmi.core;
      if (core.lesson_mode === "browse") {
        const startingStatus = this.startingData?.cmi?.core?.lesson_status || "";
        if (startingStatus === "" && core.lesson_status === "not attempted") {
          core.lesson_status = "browsed";
        }
        return this.processCommitData(terminateCommit, trigger);
      }
      const unreported = !this.statusSetByModule && core.lesson_status === "not attempted";
      if (unreported && core.credit !== "no-credit") {
        core.lesson_status = this.settings.autoCompleteLessonStatus ? "completed" : "incomplete";
      }
      if (core.lesson_mode === "normal" && core.credit === "credit" && (unreported || this.settings.mastery_override || this.settings.score_overrides_status) && this.cmi.student_data.mastery_score !== "" && core.score.raw !== "") {
        const rawScore = parseFloat(core.score.raw);
        const masteryScore = parseFloat(this.cmi.student_data.mastery_score);
        if (!isNaN(rawScore) && !isNaN(masteryScore)) {
          core.lesson_status = rawScore >= masteryScore ? "passed" : "failed";
        }
      }
    }
    return this.processCommitData(terminateCommit, trigger);
  }
  processCommitData(terminateCommit, trigger) {
    const commitObject = this.getCommitObject(terminateCommit);
    const result = typeof this.settings.lmsCommitUrl === "string" ? this.processHttpRequest(
      this.settings.lmsCommitUrl,
      commitObject,
      terminateCommit,
      trigger
    ) : { result: global_constants.SCORM_TRUE, errorCode: 0 };
    if (terminateCommit && this.protectedResult && !result.errorCode && String(result.result) === global_constants.SCORM_TRUE) {
      this.cmi.core.lesson_status = this.protectedResult.lesson_status;
      Object.assign(this.cmi.core.score, this.protectedResult.score);
    }
    return result;
  }
}

exports.Scorm12API = Scorm12API;
exports.default = Scorm12API;
//# sourceMappingURL=scorm12.cjs.map
