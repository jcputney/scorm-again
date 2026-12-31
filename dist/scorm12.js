this.Scorm12API = (function () {
  'use strict';

  var global_constants = {
      SCORM_TRUE: "true",
      SCORM_FALSE: "false",
      STATE_NOT_INITIALIZED: 0,
      STATE_INITIALIZED: 1,
      STATE_TERMINATED: 2
  };
  var scorm12_constants = {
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
  var scorm2004_constants = {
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

  function _array_like_to_array$8(arr, len) {
      if (len == null || len > arr.length) len = arr.length;
      for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
      return arr2;
  }
  function _array_with_holes$5(arr) {
      if (Array.isArray(arr)) return arr;
  }
  function _array_without_holes$6(arr) {
      if (Array.isArray(arr)) return _array_like_to_array$8(arr);
  }
  function _iterable_to_array$6(iter) {
      if (typeof Symbol !== "undefined" && iter[Symbol.iterator] != null || iter["@@iterator"] != null) {
          return Array.from(iter);
      }
  }
  function _iterable_to_array_limit$5(arr, i) {
      var _i = arr == null ? null : typeof Symbol !== "undefined" && arr[Symbol.iterator] || arr["@@iterator"];
      if (_i == null) return;
      var _arr = [];
      var _n = true;
      var _d = false;
      var _s, _e;
      try {
          for(_i = _i.call(arr); !(_n = (_s = _i.next()).done); _n = true){
              _arr.push(_s.value);
              if (i && _arr.length === i) break;
          }
      } catch (err) {
          _d = true;
          _e = err;
      } finally{
          try {
              if (!_n && _i["return"] != null) _i["return"]();
          } finally{
              if (_d) throw _e;
          }
      }
      return _arr;
  }
  function _non_iterable_rest$5() {
      throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _non_iterable_spread$6() {
      throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _sliced_to_array$5(arr, i) {
      return _array_with_holes$5(arr) || _iterable_to_array_limit$5(arr, i) || _unsupported_iterable_to_array$8(arr, i) || _non_iterable_rest$5();
  }
  function _to_array(arr) {
      return _array_with_holes$5(arr) || _iterable_to_array$6(arr) || _unsupported_iterable_to_array$8(arr) || _non_iterable_rest$5();
  }
  function _to_consumable_array$6(arr) {
      return _array_without_holes$6(arr) || _iterable_to_array$6(arr) || _unsupported_iterable_to_array$8(arr) || _non_iterable_spread$6();
  }
  function _unsupported_iterable_to_array$8(o, minLen) {
      if (!o) return;
      if (typeof o === "string") return _array_like_to_array$8(o, minLen);
      var n = Object.prototype.toString.call(o).slice(8, -1);
      if (n === "Object" && o.constructor) n = o.constructor.name;
      if (n === "Map" || n === "Set") return Array.from(o);
      if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array$8(o, minLen);
  }
  var TARGET_ATTRIBUTE_PREFIX = "{target=";
  function splitCMIElement(element) {
      var start = element.lastIndexOf("." + TARGET_ATTRIBUTE_PREFIX);
      if (start !== -1 && element.endsWith("}") && !/[{}]/.test(element.slice(start + 1 + TARGET_ATTRIBUTE_PREFIX.length, -1))) {
          return _to_consumable_array$6(element.slice(0, start).split(".")).concat([
              element.slice(start + 1)
          ]);
      }
      return element.split(".");
  }
  function elementNames(constants, extra) {
      var names = /* @__PURE__ */ new Set([
          "_children",
          "_count",
          "_version"
      ].concat(_to_consumable_array$6(extra)));
      var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
      try {
          for(var _iterator = Object.entries(constants)[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
              var _step_value = _sliced_to_array$5(_step.value, 2), key = _step_value[0], value = _step_value[1];
              if (key.endsWith("_children") && typeof value === "string") {
                  var _iteratorNormalCompletion1 = true, _didIteratorError1 = false, _iteratorError1 = undefined;
                  try {
                      for(var _iterator1 = value.split(",")[Symbol.iterator](), _step1; !(_iteratorNormalCompletion1 = (_step1 = _iterator1.next()).done); _iteratorNormalCompletion1 = true){
                          var name = _step1.value;
                          names.add(name);
                      }
                  } catch (err) {
                      _didIteratorError1 = true;
                      _iteratorError1 = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion1 && _iterator1.return != null) {
                              _iterator1.return();
                          }
                      } finally{
                          if (_didIteratorError1) {
                              throw _iteratorError1;
                          }
                      }
                  }
              }
          }
      } catch (err) {
          _didIteratorError = true;
          _iteratorError = err;
      } finally{
          try {
              if (!_iteratorNormalCompletion && _iterator.return != null) {
                  _iterator.return();
              }
          } finally{
              if (_didIteratorError) {
                  throw _iteratorError;
              }
          }
      }
      return names;
  }
  var names12 = elementNames(scorm12_constants, [
      "comments_from_lms",
      "event"
  ]);
  var names2004 = elementNames(scorm2004_constants, [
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
      var _splitCMIElement = _to_array(splitCMIElement(element)), root = _splitCMIElement[0], segments = _splitCMIElement.slice(1);
      if (root !== "cmi" && root !== (scorm2004 ? "adl" : "nav")) return false;
      var names = scorm2004 ? names2004 : names12;
      return segments.every(function(segment) {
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
      var index = collectionIndex(token);
      if (index !== void 0) return scorm2004 && index > length ? null : index;
      if (token === "") return null;
      var prefix = parseInt(token, 10);
      if (prefix > length && !/^\d/.test(token)) return prefix;
      return Number.isNaN(prefix) ? NaN : null;
  }
  function readTraversalIndex(token) {
      var index = collectionIndex(token);
      if (index !== void 0) return index;
      return Number.isNaN(parseInt(token, 10)) ? NaN : Infinity;
  }

  var scorm12_regex = {
      /** CMIString256 - Character string, max 255 chars (RTE A.1) */ CMIString256: "^[\\s\\S]{0,255}$",
      /** CMIString4096 - Character string, max 4096 chars (RTE A.1) */ CMIString4096: "^[\\s\\S]{0,4096}$",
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
     */ CMIString64000: "^[\\s\\S]{0,64000}$",
      /**
     * CMITime - Clock time in HH:MM:SS.SS format (RTE A.2)
     * Optional centiseconds (1-2 decimal digits) per spec.
     */ CMITime: "^(?:[01]\\d|2[0123]):(?:[012345]\\d):(?:[012345]\\d)(\\.\\d{1,2})?$",
      /**
     * CMITimespan - Time interval in HHHH:MM:SS.SS format (RTE p. 3-58)
     * We allow more digits for the hour to support values generated
     * by getSecondsAsHHMMSS which can produce larger hour values
     * (e.g., 17496:00:00 for very long durations).
     * Accept one or more hour digits and two digits each for minutes and seconds.
     */ CMITimespan: "^([0-9]+):([0-9]{2}):([0-9]{2})(\\.\\d{1,2})?$",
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
     */ CMIInteger: "^\\d+$",
      /** CMISInteger - Signed integer (RTE A.5) */ CMISInteger: "^-?([0-9]+)$",
      /**
     * CMIDecimal - Signed decimal (RTE A.6)
     * We set practical limits on decimals to prevent abuse while maintaining
     * broad compatibility with legacy content.
     * Increased from 3 to 10 digits before decimal to match SCORM 2004 behavior.
     */ CMIDecimal: "^-?(?=\\.?[0-9])([0-9]{0,10})(\\.[0-9]*)?$",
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
     */ CMIIdentifier: "^[\\u0021-\\u007E\\s]{0,255}$",
      /** CMICredit - Vocabulary: credit or no-credit (RTE 3.4.2.1.3) */ CMICredit: "^(credit|no-credit)$",
      /** CMIEntry - Vocabulary: ab-initio, resume, or empty (RTE 3.4.2.1.4) */ CMIEntry: "^(ab-initio|resume|)$",
      /** CMILessonMode - Vocabulary: normal, browse, or review (RTE 3.4.2.1.10) */ CMILessonMode: "^(normal|browse|review)$",
      /** CMITimeLimitAction - Vocabulary: action combinations (RTE 3.4.2.1.11) */ CMITimeLimitAction: "^(exit,message|exit,no message|continue,message|continue,no message)$",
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
     */ CMIFeedback: "^[\\s\\S]*$",
      /** CMIIndex - Pattern for array index extraction */ CMIIndex: "[._](\\d+).",
      /** CMIStatus - Lesson status vocabulary (RTE 3.4.2.2.3) */ CMIStatus: "^(passed|completed|failed|incomplete|browsed)$",
      /** CMIStatus2 - Extended status vocabulary with "not attempted" (RTE 3.4.2.6.2) */ CMIStatus2: "^(passed|completed|failed|incomplete|browsed|not attempted)$",
      /** CMIExit - Exit vocabulary (RTE pp. 3-31 and 3-59) */ CMIExit: "^(time-out|suspend|logout|)$",
      /** CMIType - Interaction type vocabulary (RTE 3.4.2.7.2) */ CMIType: "^(true-false|choice|fill-in|matching|performance|sequencing|likert|numeric)$",
      /** CMIResult - Interaction result vocabulary (RTE pp. 3-56 and 3-59) */ CMIResult: "^(correct|wrong|unanticipated|neutral|-?(?=\\.?[0-9])[0-9]{0,10}(?:\\.[0-9]*)?)$",
      /** NAVEvent - Navigation event vocabulary (SCORM 1.2 extension) */ NAVEvent: "^(_?(previous|continue|start|resumeAll|exit|exitAll|abandon|abandonAll|suspendAll|retry|retryAll)|choice|jump|_none_)$",
      /** score_range - Valid score range 0-100 (RTE 3.4.2.2.2) */ score_range: "0#100",
      /** audio_range - Audio level range -1 to 100 (RTE 3.4.2.3.1) */ audio_range: "-1#100",
      /** speed_range - Playback speed range -100 to 100 (RTE 3.4.2.3.2) */ speed_range: "-100#100",
      /**
     * weighting_range - No longer used: SCORM 1.2 sets no range for
     * cmi.interactions.n.weighting. Kept because scorm12_regex is public API.
     * @deprecated
     */ weighting_range: "-100#100",
      /** text_range - Text display preference -1 to 1 (RTE 3.4.2.3.3) */ text_range: "-1#1"
  };
  var scorm2004_regex = {
      /** Character strings have a minimum supported capacity, with no upper bound. */ CMIString: "^[\\s\\S]*$",
      /** CMIString200 - Character string, max 200 chars (RTE C.1.1) */ CMIString200: "^[\\u0000-\\uFFFF]{0,200}$",
      /** CMIString250 - Character string, max 250 chars (RTE C.1.1) */ CMIString250: "^[\\u0000-\\uFFFF]{0,250}$",
      /** CMIString1000 - Character string, max 1000 chars (RTE C.1.1) */ CMIString1000: "^[\\u0000-\\uFFFF]{0,1000}$",
      /** CMIString4000 - Character string, max 4000 chars (RTE C.1.1) */ CMIString4000: "^[\\u0000-\\uFFFF]{0,4000}$",
      /** CMIString64000 - Character string, max 64000 chars (RTE C.1.1) */ CMIString64000: "^[\\u0000-\\uFFFF]{0,64000}$",
      /**
     * CMILang - Language code per RFC 1766/RFC 3066 (RTE C.1.2)
     * Primary tag: 1-8 characters (ISO 639-1: 2, ISO 639-2: 3, or i/x for IANA/private)
     * Subtag: 1-8 alphanumeric characters
     */ CMILang: "^([a-zA-Z]{1,8}|i|x)(-[a-zA-Z0-9]{1,8})*$|^$",
      /** CMILangString250 - String with optional language tag, max 250 chars (RTE C.1.3) */ CMILangString250: "^({lang=([a-zA-Z]{1,8}|i|x)(-[a-zA-Z0-9]{1,8})*})?((?!\\{lang=)[\\s\\S]{0,250}$)?$",
      /** CMILangString - Optional language tag, no length cap; RTE C.1.3 SPM is a floor and is deliberately not enforced */ CMILangString: "^({lang=([a-zA-Z]{1,8}|i|x)(-[a-zA-Z0-9]{1,8})*})?((?!\\{lang=)[\\s\\S]*$)?$",
      /** CMILangcr - Language tag pattern with content */ CMILangcr: "^(({lang=([a-zA-Z]{1,8}|i|x)?(-[a-zA-Z0-9]{1,8})*}))([\\s\\S]*?)$",
      /** CMILangString250cr - String with optional language tag (carriage return variant) */ CMILangString250cr: "^(({lang=([a-zA-Z]{1,8}|i|x)?(-[a-zA-Z0-9]{1,8})*})?([\\s\\S]{0,250})?)?$",
      /** CMILangString4000 - String with optional language tag, max 4000 chars (RTE C.1.3) */ CMILangString4000: "^({lang=([a-zA-Z]{1,8}|i|x)(-[a-zA-Z0-9]{1,8})*})?((?!\\{lang=)[\\s\\S]{0,4000}$)?$",
      /**
     * CMITime - ISO 8601 timestamp format (RTE pp. RTE-4-15 to RTE-4-18)
     * Year range expanded from 1970-2038 to 1970-9999 to support future dates
     */ CMITime: "^(19[7-9][0-9]|[2-9][0-9]{3})(?:-(0[1-9]|1[0-2])(?:-(0[1-9]|[1-2][0-9]|3[0-1])(?:T([0-1][0-9]|2[0-3])(?::[0-5][0-9](?::[0-5][0-9](?:\\.[0-9]{1,6})?)?(?:Z|[+-]([0-1][0-9]|2[0-3])(?::[0-5][0-9])?)?)?)?)?)?$",
      /** CMITimespan - ISO 8601 duration format (RTE pp. RTE-4-15 to RTE-4-18) */ CMITimespan: "^P(?:([.,\\d]+)Y)?(?:([.,\\d]+)M)?(?:([.,\\d]+)W)?(?:([.,\\d]+)D)?(?:T?(?:([.,\\d]+)H)?(?:([.,\\d]+)M)?(?:(\\d+(?:\\.\\d{1,2})?)S)?)?$",
      /** CMIInteger - Non-negative integer (RTE C.1.6) */ CMIInteger: "^\\d+$",
      /** CMISInteger - Signed integer (RTE C.1.7) */ CMISInteger: "^-?([0-9]+)$",
      /**
     * CMIDecimal - Signed decimal (RTE C.1.8)
     * Spec allows unlimited digits, but we set practical limits to prevent abuse
     * while maintaining broad compatibility:
     * - Up to 10 digits before decimal (supports values up to 10 billion)
     * - Up to 18 digits after decimal (maintains precision for scientific use)
     */ CMIDecimal: "^-?([0-9]{1,10})(\\.[0-9]{1,18})?$",
      /**
     * CMIIdentifier - Identifier with a word character, max 250 chars (RTE pp. RTE-4-15 to RTE-4-18)
     * Must contain at least one word character (\w) and only allow: letters,
     * numbers, - ( ) + . : = @ ; $ _ ! * ' % / #
     */ CMIIdentifier: "^(?=.*\\w)[\\w\\-\\(\\)\\+\\.\\:\\=\\@\\;\\$\\_\\!\\*\\'\\%\\/\\#]{1,250}$",
      /** CMIShortIdentifier - Short identifier with a word character, max 250 chars (RTE pp. RTE-4-15 to RTE-4-18) */ CMIShortIdentifier: "^(?=.*\\w)[\\w\\-\\(\\)\\+\\.\\:\\=\\@\\;\\$\\_\\!\\*\\'\\%\\/\\#]{1,250}$",
      /** CMILongIdentifier - Long identifier without strict URN validation, max 4000 chars. For a URN, the 4000 characters start after `urn:<namespace>:` (RTE pp. RTE-4-15 to RTE-4-18) */ CMILongIdentifier: "^(?:(?!urn:)\\S{1,4000}|urn:[A-Za-z0-9-]{1,31}:\\S{1,4000}|.{1,4000})$",
      /** CMIFeedback - Unrestricted feedback text (RTE C.1.12) */ CMIFeedback: "^[\\s\\S]*$",
      /** CMIIndex - Pattern for array index extraction */ CMIIndex: "[._](\\d+).",
      /** CMIIndexStore - Pattern for stored index notation */ CMIIndexStore: ".N(\\d+).",
      /** CMICStatus - Completion status vocabulary (RTE 4.1.4) */ CMICStatus: "^(completed|incomplete|not attempted|unknown)$",
      /** CMISStatus - Success status vocabulary (RTE 4.1.11) */ CMISStatus: "^(passed|failed|unknown)$",
      /** CMIExit - Exit vocabulary (RTE 4.1.3) */ CMIExit: "^(time-out|suspend|logout|normal)$",
      /** CMIType - Interaction type vocabulary (RTE 4.1.6.2) */ CMIType: "^(true-false|choice|fill-in|long-fill-in|matching|performance|sequencing|likert|numeric|other)$",
      /** CMIResult - Interaction result vocabulary (RTE 4.1.6.8) */ CMIResult: "^(correct|incorrect|unanticipated|neutral|-?([0-9]{1,10})(\\.[0-9]{1,18})?)$",
      /** NAVEvent - Navigation event vocabulary (SN Book Table 4.4.2) */ NAVEvent: "^(_?(start|resumeAll|previous|continue|exit|exitAll|abandon|abandonAll|suspendAll|retry|retryAll)|_none_|(\\{target=(?<choice_target>[^{}\\s]+)})?choice|(\\{target=(?<jump_target>[^{}\\s]+)})?jump)$",
      /** NAVBoolean - Navigation boolean vocabulary (SN Book) */ NAVBoolean: "^(unknown|true|false)$",
      /** NAVTarget - Navigation target pattern (SN Book) */ NAVTarget: "^{target=[^{}\\s]+}$",
      /** scaled_range - Scaled score range -1 to 1 (RTE 4.1.10.1) */ scaled_range: "-1#1",
      /** audio_range - Audio level range 0 to unbounded (RTE 4.1.7.1) */ audio_range: "0#*",
      /** speed_range - Playback speed range 0 to unbounded (RTE 4.1.7.4) */ speed_range: "0#*",
      /** text_range - Text display preference -1 to 1 (RTE 4.1.7.5) */ text_range: "-1#1",
      /** progress_range - Progress measure range 0 to 1 (RTE 4.1.8) */ progress_range: "0#1"
  };

  function _array_like_to_array$7(arr, len) {
      if (len == null || len > arr.length) len = arr.length;
      for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
      return arr2;
  }
  function _array_with_holes$4(arr) {
      if (Array.isArray(arr)) return arr;
  }
  function _array_without_holes$5(arr) {
      if (Array.isArray(arr)) return _array_like_to_array$7(arr);
  }
  function _iterable_to_array$5(iter) {
      if (typeof Symbol !== "undefined" && iter[Symbol.iterator] != null || iter["@@iterator"] != null) {
          return Array.from(iter);
      }
  }
  function _iterable_to_array_limit$4(arr, i) {
      var _i = arr == null ? null : typeof Symbol !== "undefined" && arr[Symbol.iterator] || arr["@@iterator"];
      if (_i == null) return;
      var _arr = [];
      var _n = true;
      var _d = false;
      var _s, _e;
      try {
          for(_i = _i.call(arr); !(_n = (_s = _i.next()).done); _n = true){
              _arr.push(_s.value);
              if (i && _arr.length === i) break;
          }
      } catch (err) {
          _d = true;
          _e = err;
      } finally{
          try {
              if (!_n && _i["return"] != null) _i["return"]();
          } finally{
              if (_d) throw _e;
          }
      }
      return _arr;
  }
  function _non_iterable_rest$4() {
      throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _non_iterable_spread$5() {
      throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _sliced_to_array$4(arr, i) {
      return _array_with_holes$4(arr) || _iterable_to_array_limit$4(arr, i) || _unsupported_iterable_to_array$7(arr, i) || _non_iterable_rest$4();
  }
  function _to_consumable_array$5(arr) {
      return _array_without_holes$5(arr) || _iterable_to_array$5(arr) || _unsupported_iterable_to_array$7(arr) || _non_iterable_spread$5();
  }
  function _unsupported_iterable_to_array$7(o, minLen) {
      if (!o) return;
      if (typeof o === "string") return _array_like_to_array$7(o, minLen);
      var n = Object.prototype.toString.call(o).slice(8, -1);
      if (n === "Object" && o.constructor) n = o.constructor.name;
      if (n === "Map" || n === "Set") return Array.from(o);
      if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array$7(o, minLen);
  }
  var SECONDS_PER_MINUTE = 60;
  var SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
  var CORS_SAFELISTED_CONTENT_TYPES = [
      "text/plain",
      "application/x-www-form-urlencoded",
      "multipart/form-data"
  ];
  function isCorsSafelistedContentType(contentType) {
      var _split_;
      var essence = ((_split_ = (contentType || "").split(";")[0]) !== null && _split_ !== void 0 ? _split_ : "").trim().toLowerCase();
      return CORS_SAFELISTED_CONTENT_TYPES.includes(essence);
  }
  function isCrossOriginUrl(url) {
      if (typeof location === "undefined" || !location || !location.origin) return false;
      try {
          return new URL(url, location.href).origin !== location.origin;
      } catch (unused) {
          return false;
      }
  }
  var getSecondsAsHHMMSS = function getSecondsAsHHMMSS(totalSeconds) {
      if (!totalSeconds || totalSeconds <= 0) {
          return "00:00:00";
      }
      totalSeconds = Math.round(totalSeconds * 100) / 100;
      var hours = Math.floor(totalSeconds / SECONDS_PER_HOUR);
      var minutes = Math.floor(totalSeconds % SECONDS_PER_HOUR / SECONDS_PER_MINUTE);
      var seconds = Math.floor(totalSeconds % SECONDS_PER_MINUTE);
      var ms = totalSeconds % 1;
      var msStr = "";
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
  var getTimeAsSeconds = memoize(function(timeString, timeRegex) {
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
      var parts = timeString.split(":");
      var hours = Number(parts[0]);
      var minutes = Number(parts[1]);
      var seconds = Number(parts[2]);
      return hours * 3600 + minutes * 60 + seconds;
  }, // Custom key function to handle RegExp objects which can't be stringified
  function(timeString, timeRegex) {
      var _ref;
      var timeStr = typeof timeString === "string" ? timeString : String(timeString !== null && timeString !== void 0 ? timeString : "");
      var regexStr = typeof timeRegex === "string" ? timeRegex : (_ref = timeRegex === null || timeRegex === void 0 ? void 0 : timeRegex.toString()) !== null && _ref !== void 0 ? _ref : "";
      return "".concat(timeStr, ":").concat(regexStr);
  });
  var getDurationAsSeconds = memoize(function(duration, durationRegex) {
      var _ref;
      var _duration_match, _exec, _this;
      if (typeof durationRegex === "string") {
          durationRegex = new RegExp(durationRegex);
      }
      if (!duration || !(duration === null || duration === void 0 ? void 0 : (_duration_match = duration.match) === null || _duration_match === void 0 ? void 0 : _duration_match.call(duration, durationRegex))) {
          return 0;
      }
      var _ref1 = _sliced_to_array$4((_ref = (_exec = (_this = new RegExp(durationRegex)).exec) === null || _exec === void 0 ? void 0 : _exec.call(_this, duration)) !== null && _ref !== void 0 ? _ref : [], 8), years = _ref1[1], months = _ref1[2], weeks = _ref1[3], days = _ref1[4], hours = _ref1[5], minutes = _ref1[6], seconds = _ref1[7];
      var result = 0;
      result += Number(seconds) || 0;
      result += Number(minutes) * 60 || 0;
      result += Number(hours) * 3600 || 0;
      result += Number(days) * (60 * 60 * 24) || 0;
      result += Number(weeks) * (60 * 60 * 24 * 7) || 0;
      result += Number(months) * (60 * 60 * 24 * 30) || 0;
      result += Number(years) * (60 * 60 * 24 * 365) || 0;
      return result;
  }, // Custom key function to handle RegExp objects which can't be stringified
  function(duration, durationRegex) {
      var _ref;
      var durationStr = duration !== null && duration !== void 0 ? duration : "";
      var regexStr = typeof durationRegex === "string" ? durationRegex : (_ref = durationRegex === null || durationRegex === void 0 ? void 0 : durationRegex.toString()) !== null && _ref !== void 0 ? _ref : "";
      return "".concat(durationStr, ":").concat(regexStr);
  });
  var validateISO8601Duration = memoize(function(duration, durationRegex) {
      var _duration_match;
      if (typeof durationRegex === "string") {
          durationRegex = new RegExp(durationRegex);
      }
      return !(!duration || !(duration === null || duration === void 0 ? void 0 : (_duration_match = duration.match) === null || _duration_match === void 0 ? void 0 : _duration_match.call(duration, durationRegex)));
  });
  function addHHMMSSTimeStrings(first, second, timeRegex) {
      if (typeof timeRegex === "string") {
          timeRegex = new RegExp(timeRegex);
      }
      return getSecondsAsHHMMSS(getTimeAsSeconds(first, timeRegex) + getTimeAsSeconds(second, timeRegex));
  }
  function flatten(data) {
      var result = {};
      function recurse(cur, prop) {
          if (Object(cur) !== cur) {
              result[prop] = cur;
          } else if (Array.isArray(cur)) {
              cur.forEach(function(item, i) {
                  recurse(item, "".concat(prop, "[").concat(i, "]"));
              });
              if (cur.length === 0) result[prop] = [];
          } else {
              var keys = Object.keys(cur).filter(function(p) {
                  return Object.prototype.hasOwnProperty.call(cur, p);
              });
              var isEmpty = keys.length === 0;
              keys.forEach(function(p) {
                  recurse(cur[p], prop ? "".concat(prop, ".").concat(p) : p);
              });
              if (isEmpty && prop) result[prop] = {};
          }
      }
      recurse(data, "");
      return result;
  }
  function unflatten(data) {
      var _result_;
      if (Object(data) !== data || Array.isArray(data)) return data;
      var result = {};
      var pattern = /\.?([^.[\]]+)|\[(\d+)]/g;
      Object.keys(data).filter(function(p) {
          return Object.prototype.hasOwnProperty.call(data, p);
      }).forEach(function(p) {
          var _ref;
          var _p_match;
          var cur = result;
          var prop = "";
          var regex = new RegExp(pattern);
          Array.from({
              length: (_ref = (_p_match = p.match(new RegExp(pattern, "g"))) === null || _p_match === void 0 ? void 0 : _p_match.length) !== null && _ref !== void 0 ? _ref : 0
          }, function() {
              return regex.exec(p);
          }).forEach(function(m) {
              if (m) {
                  var _cur_prop;
                  cur = (_cur_prop = cur[prop]) !== null && _cur_prop !== void 0 ? _cur_prop : cur[prop] = m[2] ? [] : {};
                  prop = m[2] || m[1] || "";
              }
          });
          cur[prop] = data[p];
      });
      return (_result_ = result[""]) !== null && _result_ !== void 0 ? _result_ : result;
  }
  function countDecimals(num) {
      var _ref;
      var _String_indexOf, _String, _num_toString_split;
      if (Math.floor(num) === num || ((_String = String(num)) === null || _String === void 0 ? void 0 : (_String_indexOf = _String.indexOf) === null || _String_indexOf === void 0 ? void 0 : _String_indexOf.call(_String, ".")) < 0) return 0;
      var parts = (_num_toString_split = num.toString().split(".")) === null || _num_toString_split === void 0 ? void 0 : _num_toString_split[1];
      return (_ref = parts === null || parts === void 0 ? void 0 : parts.length) !== null && _ref !== void 0 ? _ref : 0;
  }
  function formatMessage(functionName, message, CMIElement) {
      var baseLength = 20;
      var messageString = functionName ? "".concat(String(functionName).padEnd(baseLength), ": ") : "";
      if (CMIElement) {
          var CMIElementBaseLength = 70;
          messageString += CMIElement;
          messageString = messageString.padEnd(CMIElementBaseLength);
      }
      messageString += message !== null && message !== void 0 ? message : "";
      return messageString;
  }
  function stringMatches(str, tester) {
      if (typeof str !== "string") {
          return false;
      }
      return new RegExp(tester).test(str);
  }
  function memoize(fn, keyFn, options) {
      var cache = /* @__PURE__ */ new Map();
      return function() {
          for(var _len = arguments.length, args = new Array(_len), _key = 0; _key < _len; _key++){
              args[_key] = arguments[_key];
          }
          var key = keyFn ? keyFn.apply(void 0, _to_consumable_array$5(args)) : JSON.stringify(args);
          if ((options === null || options === void 0 ? void 0 : options.maxKeyLength) !== void 0 && key.length > options.maxKeyLength) {
              return fn.apply(void 0, _to_consumable_array$5(args));
          }
          return cache.has(key) ? cache.get(key) : function() {
              var result = fn.apply(void 0, _to_consumable_array$5(args));
              if ((options === null || options === void 0 ? void 0 : options.maxEntries) !== void 0 && cache.size >= options.maxEntries) {
                  cache.delete(cache.keys().next().value);
              }
              cache.set(key, result);
              return result;
          }();
      };
  }

  var appendQueryParam = function appendQueryParam(url, name, value) {
      var fragmentIndex = url.indexOf("#");
      var baseUrl = fragmentIndex === -1 ? url : url.slice(0, fragmentIndex);
      var fragment = fragmentIndex === -1 ? "" : url.slice(fragmentIndex);
      var separator = baseUrl.includes("?") ? baseUrl.endsWith("?") || baseUrl.endsWith("&") ? "" : "&" : "?";
      var queryParam = "".concat(encodeURIComponent(name), "=").concat(encodeURIComponent(String(value)));
      return "".concat(baseUrl).concat(separator).concat(queryParam).concat(fragment);
  };

  function _assert_this_initialized$i(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$i(_this, derived, args) {
      derived = _get_prototype_of$i(derived);
      return _possible_constructor_return$i(_this, _is_native_reflect_construct$i() ? Reflect.construct(derived, args || [], _get_prototype_of$i(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$w(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$u(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$u(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$u(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get_prototype_of$i(o) {
      _get_prototype_of$i = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$i(o);
  }
  function _inherits$i(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$i(subClass, superClass);
  }
  function _is_native_reflect_construct$i() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$i = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$i(self, call) {
      if (call && (_type_of$v(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$i(self);
  }
  function _set_prototype_of$i(o, p) {
      _set_prototype_of$i = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$i(o, p);
  }
  function _type_of$v(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$r = Object.defineProperty;
  var __defNormalProp$r = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$r(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$r = function __publicField(obj, key, value) {
      return __defNormalProp$r(obj, (typeof key === "undefined" ? "undefined" : _type_of$v(key)) !== "symbol" ? key + "" : key, value);
  };
  var BaseCMI = /*#__PURE__*/ function() {
      function BaseCMI(cmi_element) {
          _class_call_check$w(this, BaseCMI);
          /**
       * Flag used during JSON serialization to allow getter access without initialization checks.
       * When true, getters can be accessed before the API is initialized, which is necessary
       * for serializing the CMI data structure to JSON format.
       */ __publicField$r(this, "jsonString", false);
          __publicField$r(this, "_cmi_element");
          __publicField$r(this, "_initialized", false);
          this._cmi_element = cmi_element;
      }
      _create_class$u(BaseCMI, [
          {
              key: "initialized",
              get: /**
     * Getter for _initialized
     * @return {boolean}
     */ function get() {
                  return this._initialized;
              }
          },
          {
              /**
     * Called when the API has been initialized after the CMI has been created
     */ key: "initialize",
              value: function initialize() {
                  this._initialized = true;
              }
          }
      ]);
      return BaseCMI;
  }();
  var BaseRootCMI = /*#__PURE__*/ function(BaseCMI) {
      _inherits$i(BaseRootCMI, BaseCMI);
      function BaseRootCMI() {
          _class_call_check$w(this, BaseRootCMI);
          var _this;
          _this = _call_super$i(this, BaseRootCMI, arguments);
          __publicField$r(_this, "_start_time");
          return _this;
      }
      _create_class$u(BaseRootCMI, [
          {
              key: "start_time",
              get: /**
     * Start time of the session
     * @type {number | undefined}
     * @protected
     */ function get() {
                  return this._start_time;
              }
          },
          {
              /**
     * Setter for start_time. Can only be called once.
     */ key: "setStartTime",
              value: function setStartTime() {
                  if (this._start_time === void 0) {
                      this._start_time = (/* @__PURE__ */ new Date()).getTime();
                  } else {
                      throw new Error("Start time has already been set.");
                  }
              }
          }
      ]);
      return BaseRootCMI;
  }(BaseCMI);

  function _assert_this_initialized$h(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$h(_this, derived, args) {
      derived = _get_prototype_of$h(derived);
      return _possible_constructor_return$h(_this, _is_native_reflect_construct$h() ? Reflect.construct(derived, args || [], _get_prototype_of$h(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$v(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _construct(Parent, args, Class) {
      if (_is_native_reflect_construct$h()) _construct = Reflect.construct;
      else {
          _construct = function construct(Parent, args, Class) {
              var a = [
                  null
              ];
              a.push.apply(a, args);
              var Constructor = Function.bind.apply(Parent, a);
              var instance = new Constructor();
              if (Class) _set_prototype_of$h(instance, Class.prototype);
              return instance;
          };
      }
      return _construct.apply(null, arguments);
  }
  function _defineProperties$t(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$t(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$t(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get_prototype_of$h(o) {
      _get_prototype_of$h = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$h(o);
  }
  function _inherits$h(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$h(subClass, superClass);
  }
  function _is_native_function(fn) {
      return Function.toString.call(fn).indexOf("[native code]") !== -1;
  }
  function _is_native_reflect_construct$h() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$h = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$h(self, call) {
      if (call && (_type_of$u(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$h(self);
  }
  function _set_prototype_of$h(o, p) {
      _set_prototype_of$h = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$h(o, p);
  }
  function _type_of$u(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  function _wrap_native_super(Class) {
      var _cache = typeof Map === "function" ? new Map() : undefined;
      _wrap_native_super = function(Class) {
          if (Class === null || !_is_native_function(Class)) return Class;
          if (typeof Class !== "function") throw new TypeError("Super expression must either be null or a function");
          if (typeof _cache !== "undefined") {
              if (_cache.has(Class)) return _cache.get(Class);
              _cache.set(Class, Wrapper);
          }
          function Wrapper() {
              return _construct(Class, arguments, _get_prototype_of$h(this).constructor);
          }
          Wrapper.prototype = Object.create(Class.prototype, {
              constructor: {
                  value: Wrapper,
                  enumerable: false,
                  writable: true,
                  configurable: true
              }
          });
          return _set_prototype_of$h(Wrapper, Class);
      };
      return _wrap_native_super(Class);
  }
  var __defProp$q = Object.defineProperty;
  var __defNormalProp$q = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$q(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$q = function __publicField(obj, key, value) {
      return __defNormalProp$q(obj, (typeof key === "undefined" ? "undefined" : _type_of$u(key)) !== "symbol" ? key + "" : key, value);
  };
  var BaseScormValidationError = /*#__PURE__*/ function(Error1) {
      _inherits$h(BaseScormValidationError, Error1);
      function BaseScormValidationError(CMIElement, errorCode) {
          _class_call_check$v(this, BaseScormValidationError);
          var _this;
          _this = _call_super$h(this, BaseScormValidationError, [
              "".concat(CMIElement, " : ").concat(errorCode.toString())
          ]);
          __publicField$q(_this, "_errorCode");
          _this._errorCode = errorCode;
          Object.setPrototypeOf(_this, BaseScormValidationError.prototype);
          return _this;
      }
      _create_class$t(BaseScormValidationError, [
          {
              key: "errorCode",
              get: /**
     * Getter for _errorCode
     * @return {number}
     */ function get() {
                  return this._errorCode;
              }
          }
      ]);
      return BaseScormValidationError;
  }(_wrap_native_super(Error));
  var ValidationError = /*#__PURE__*/ function(BaseScormValidationError) {
      _inherits$h(ValidationError, BaseScormValidationError);
      function ValidationError(CMIElement, errorCode, errorMessage, detailedMessage) {
          _class_call_check$v(this, ValidationError);
          var _this;
          _this = _call_super$h(this, ValidationError, [
              CMIElement,
              errorCode
          ]);
          __publicField$q(_this, "_errorMessage");
          __publicField$q(_this, "_detailedMessage", "");
          _this.message = "".concat(CMIElement, " : ").concat(errorMessage);
          _this._errorMessage = errorMessage;
          if (detailedMessage) {
              _this._detailedMessage = detailedMessage;
          }
          Object.setPrototypeOf(_this, ValidationError.prototype);
          return _this;
      }
      _create_class$t(ValidationError, [
          {
              key: "errorMessage",
              get: /**
     * Getter for _errorMessage
     * @return {string}
     */ function get() {
                  return this._errorMessage;
              }
          },
          {
              key: "detailedMessage",
              get: /**
     * Getter for _detailedMessage
     * @return {string}
     */ function get() {
                  return this._detailedMessage;
              }
          }
      ]);
      return ValidationError;
  }(BaseScormValidationError);

  function _assert_this_initialized$g(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$g(_this, derived, args) {
      derived = _get_prototype_of$g(derived);
      return _possible_constructor_return$g(_this, _is_native_reflect_construct$g() ? Reflect.construct(derived, args || [], _get_prototype_of$g(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$u(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _get_prototype_of$g(o) {
      _get_prototype_of$g = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$g(o);
  }
  function _inherits$g(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$g(subClass, superClass);
  }
  function _is_native_reflect_construct$g() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$g = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$g(self, call) {
      if (call && (_type_of$t(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$g(self);
  }
  function _set_prototype_of$g(o, p) {
      _set_prototype_of$g = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$g(o, p);
  }
  function _type_of$t(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var scorm12_errors$1 = scorm12_constants.error_descriptions;
  var Scorm12ValidationError = /*#__PURE__*/ function(ValidationError) {
      _inherits$g(Scorm12ValidationError, ValidationError);
      function Scorm12ValidationError(CMIElement, errorCode) {
          _class_call_check$u(this, Scorm12ValidationError);
          var _this;
          if (({}).hasOwnProperty.call(scorm12_errors$1, String(errorCode))) {
              var _scorm12_errors_String, _scorm12_errors_String1;
              _this = _call_super$g(this, Scorm12ValidationError, [
                  CMIElement,
                  errorCode,
                  ((_scorm12_errors_String = scorm12_errors$1[String(errorCode)]) === null || _scorm12_errors_String === void 0 ? void 0 : _scorm12_errors_String.basicMessage) || "Unknown error",
                  (_scorm12_errors_String1 = scorm12_errors$1[String(errorCode)]) === null || _scorm12_errors_String1 === void 0 ? void 0 : _scorm12_errors_String1.detailMessage
              ]);
          } else {
              var _ref;
              var _scorm12_errors_101, _scorm12_errors_1011;
              _this = _call_super$g(this, Scorm12ValidationError, [
                  CMIElement,
                  101,
                  (_ref = (_scorm12_errors_101 = scorm12_errors$1["101"]) === null || _scorm12_errors_101 === void 0 ? void 0 : _scorm12_errors_101.basicMessage) !== null && _ref !== void 0 ? _ref : "General error",
                  (_scorm12_errors_1011 = scorm12_errors$1["101"]) === null || _scorm12_errors_1011 === void 0 ? void 0 : _scorm12_errors_1011.detailMessage
              ]);
          }
          Object.setPrototypeOf(_assert_this_initialized$g(_this), Scorm12ValidationError.prototype);
          return _assert_this_initialized$g(_this);
      }
      return Scorm12ValidationError;
  }(ValidationError);

  function _assert_this_initialized$f(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$f(_this, derived, args) {
      derived = _get_prototype_of$f(derived);
      return _possible_constructor_return$f(_this, _is_native_reflect_construct$f() ? Reflect.construct(derived, args || [], _get_prototype_of$f(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$t(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _get_prototype_of$f(o) {
      _get_prototype_of$f = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$f(o);
  }
  function _inherits$f(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$f(subClass, superClass);
  }
  function _is_native_reflect_construct$f() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$f = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$f(self, call) {
      if (call && (_type_of$s(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$f(self);
  }
  function _set_prototype_of$f(o, p) {
      _set_prototype_of$f = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$f(o, p);
  }
  function _type_of$s(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var scorm2004_errors$1 = scorm2004_constants.error_descriptions;
  var Scorm2004ValidationError = /*#__PURE__*/ function(ValidationError) {
      _inherits$f(Scorm2004ValidationError, ValidationError);
      function Scorm2004ValidationError(CMIElement, errorCode) {
          _class_call_check$t(this, Scorm2004ValidationError);
          var _this;
          if (({}).hasOwnProperty.call(scorm2004_errors$1, String(errorCode))) {
              var _scorm2004_errors_String, _scorm2004_errors_String1;
              _this = _call_super$f(this, Scorm2004ValidationError, [
                  CMIElement,
                  errorCode,
                  ((_scorm2004_errors_String = scorm2004_errors$1[String(errorCode)]) === null || _scorm2004_errors_String === void 0 ? void 0 : _scorm2004_errors_String.basicMessage) || "Unknown error",
                  (_scorm2004_errors_String1 = scorm2004_errors$1[String(errorCode)]) === null || _scorm2004_errors_String1 === void 0 ? void 0 : _scorm2004_errors_String1.detailMessage
              ]);
          } else {
              var _scorm2004_errors_101, _scorm2004_errors_1011;
              _this = _call_super$f(this, Scorm2004ValidationError, [
                  CMIElement,
                  101,
                  ((_scorm2004_errors_101 = scorm2004_errors$1["101"]) === null || _scorm2004_errors_101 === void 0 ? void 0 : _scorm2004_errors_101.basicMessage) || "General error",
                  (_scorm2004_errors_1011 = scorm2004_errors$1["101"]) === null || _scorm2004_errors_1011 === void 0 ? void 0 : _scorm2004_errors_1011.detailMessage
              ]);
          }
          Object.setPrototypeOf(_assert_this_initialized$f(_this), Scorm2004ValidationError.prototype);
          return _assert_this_initialized$f(_this);
      }
      return Scorm2004ValidationError;
  }(ValidationError);

  function _define_property$9(obj, key, value) {
      if (key in obj) {
          Object.defineProperty(obj, key, {
              value: value,
              enumerable: true,
              configurable: true,
              writable: true
          });
      } else obj[key] = value;
      return obj;
  }
  function _object_spread$9(target) {
      for(var i = 1; i < arguments.length; i++){
          var source = arguments[i] != null ? arguments[i] : {};
          var ownKeys = Object.keys(source);
          if (typeof Object.getOwnPropertySymbols === "function") {
              ownKeys = ownKeys.concat(Object.getOwnPropertySymbols(source).filter(function(sym) {
                  return Object.getOwnPropertyDescriptor(source, sym).enumerable;
              }));
          }
          ownKeys.forEach(function(key) {
              _define_property$9(target, key, source[key]);
          });
      }
      return target;
  }
  function ownKeys$6(object, enumerableOnly) {
      var keys = Object.keys(object);
      if (Object.getOwnPropertySymbols) {
          var symbols = Object.getOwnPropertySymbols(object);
          keys.push.apply(keys, symbols);
      }
      return keys;
  }
  function _object_spread_props$6(target, source) {
      source = source != null ? source : {};
      if (Object.getOwnPropertyDescriptors) Object.defineProperties(target, Object.getOwnPropertyDescriptors(source));
      else {
          ownKeys$6(Object(source)).forEach(function(key) {
              Object.defineProperty(target, key, Object.getOwnPropertyDescriptor(source, key));
          });
      }
      return target;
  }
  var global_errors = {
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
  var scorm12_errors = _object_spread_props$6(_object_spread$9({}, global_errors), {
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
  });
  var scorm2004_errors = _object_spread_props$6(_object_spread$9({}, global_errors), {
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
  });

  function _assert_this_initialized$e(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$e(_this, derived, args) {
      derived = _get_prototype_of$e(derived);
      return _possible_constructor_return$e(_this, _is_native_reflect_construct$e() ? Reflect.construct(derived, args || [], _get_prototype_of$e(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$s(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$s(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$s(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$s(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get_prototype_of$e(o) {
      _get_prototype_of$e = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$e(o);
  }
  function _inherits$e(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$e(subClass, superClass);
  }
  function _is_native_reflect_construct$e() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$e = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$e(self, call) {
      if (call && (_type_of$r(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$e(self);
  }
  function _set_prototype_of$e(o, p) {
      _set_prototype_of$e = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$e(o, p);
  }
  function _type_of$r(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$p = Object.defineProperty;
  var __defNormalProp$p = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$p(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$p = function __publicField(obj, key, value) {
      return __defNormalProp$p(obj, (typeof key === "undefined" ? "undefined" : _type_of$r(key)) !== "symbol" ? key + "" : key, value);
  };
  var CMIArray = /*#__PURE__*/ function(BaseCMI) {
      _inherits$e(CMIArray, BaseCMI);
      function CMIArray(params) {
          _class_call_check$s(this, CMIArray);
          var _this;
          var _params_errorCode;
          _this = _call_super$e(this, CMIArray, [
              params.CMIElement
          ]);
          __publicField$p(_this, "_errorCode");
          __publicField$p(_this, "_errorClass");
          __publicField$p(_this, "__children");
          __publicField$p(_this, "childArray");
          _this.__children = params.children;
          _this._errorCode = (_params_errorCode = params.errorCode) !== null && _params_errorCode !== void 0 ? _params_errorCode : scorm12_errors.GENERAL;
          _this._errorClass = params.errorClass || BaseScormValidationError;
          _this.childArray = [];
          return _this;
      }
      _create_class$s(CMIArray, [
          {
              /**
     * Called when the API has been reset
     */ key: "reset",
              value: function reset() {
                  var wipe = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : false;
                  this._initialized = false;
                  if (wipe) {
                      this.childArray = [];
                  } else {
                      for(var i = 0; i < this.childArray.length; i++){
                          var _this_childArray_i;
                          (_this_childArray_i = this.childArray[i]) === null || _this_childArray_i === void 0 ? void 0 : _this_childArray_i.reset();
                      }
                  }
              }
          },
          {
              key: "_children",
              get: /**
     * Getter for _children
     * @return {string}
     */ function get() {
                  return this.__children;
              },
              set: /**
     * Setter for _children. Just throws an error.
     * @param {string} _children
     */ function set(_children) {
                  throw new this._errorClass(this._cmi_element + "._children", this._errorCode);
              }
          },
          {
              key: "_count",
              get: /**
     * Getter for _count
     * @return {number}
     */ function get() {
                  return this.childArray.length;
              },
              set: /**
     * Setter for _count. Just throws an error.
     * @param {number} _count
     */ function set(_count) {
                  throw new this._errorClass(this._cmi_element + "._count", this._errorCode);
              }
          },
          {
              /**
     * toJSON for *.n arrays
     * @return {object}
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {};
                  for(var i = 0; i < this.childArray.length; i++){
                      result[i + ""] = this.childArray[i];
                  }
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return CMIArray;
  }(BaseCMI);

  var SuccessStatus = {
      PASSED: "passed",
      FAILED: "failed",
      UNKNOWN: "unknown"
  };
  var CompletionStatus = {
      COMPLETED: "completed",
      INCOMPLETE: "incomplete",
      UNKNOWN: "unknown"
  };
  var LogLevelEnum = {
      _: 0,
      DEBUG: 1,
      INFO: 2,
      WARN: 3,
      ERROR: 4,
      NONE: 5
  };

  function asyncGeneratorStep$2(gen, resolve, reject, _next, _throw, key, arg) {
      try {
          var info = gen[key](arg);
          var value = info.value;
      } catch (error) {
          reject(error);
          return;
      }
      if (info.done) resolve(value);
      else Promise.resolve(value).then(_next, _throw);
  }
  function _async_to_generator$2(fn) {
      return function() {
          var self = this, args = arguments;
          return new Promise(function(resolve, reject) {
              var gen = fn.apply(self, args);
              function _next(value) {
                  asyncGeneratorStep$2(gen, resolve, reject, _next, _throw, "next", value);
              }
              function _throw(err) {
                  asyncGeneratorStep$2(gen, resolve, reject, _next, _throw, "throw", err);
              }
              _next(undefined);
          });
      };
  }
  function _define_property$8(obj, key, value) {
      if (key in obj) {
          Object.defineProperty(obj, key, {
              value: value,
              enumerable: true,
              configurable: true,
              writable: true
          });
      } else obj[key] = value;
      return obj;
  }
  function _object_spread$8(target) {
      for(var i = 1; i < arguments.length; i++){
          var source = arguments[i] != null ? arguments[i] : {};
          var ownKeys = Object.keys(source);
          if (typeof Object.getOwnPropertySymbols === "function") {
              ownKeys = ownKeys.concat(Object.getOwnPropertySymbols(source).filter(function(sym) {
                  return Object.getOwnPropertyDescriptor(source, sym).enumerable;
              }));
          }
          ownKeys.forEach(function(key) {
              _define_property$8(target, key, source[key]);
          });
      }
      return target;
  }
  function ownKeys$5(object, enumerableOnly) {
      var keys = Object.keys(object);
      if (Object.getOwnPropertySymbols) {
          var symbols = Object.getOwnPropertySymbols(object);
          keys.push.apply(keys, symbols);
      }
      return keys;
  }
  function _object_spread_props$5(target, source) {
      source = source != null ? source : {};
      if (Object.getOwnPropertyDescriptors) Object.defineProperties(target, Object.getOwnPropertyDescriptors(source));
      else {
          ownKeys$5(Object(source)).forEach(function(key) {
              Object.defineProperty(target, key, Object.getOwnPropertyDescriptor(source, key));
          });
      }
      return target;
  }
  function _ts_generator$2(thisArg, body) {
      var f, y, t, _ = {
          label: 0,
          sent: function() {
              if (t[0] & 1) throw t[1];
              return t[1];
          },
          trys: [],
          ops: []
      }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
      return d(g, "next", {
          value: verb(0)
      }), d(g, "throw", {
          value: verb(1)
      }), d(g, "return", {
          value: verb(2)
      }), typeof Symbol === "function" && d(g, Symbol.iterator, {
          value: function() {
              return this;
          }
      }), g;
      function verb(n) {
          return function(v) {
              return step([
                  n,
                  v
              ]);
          };
      }
      function step(op) {
          if (f) throw new TypeError("Generator is already executing.");
          while(g && (g = 0, op[0] && (_ = 0)), _)try {
              if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
              if (y = 0, t) op = [
                  op[0] & 2,
                  t.value
              ];
              switch(op[0]){
                  case 0:
                  case 1:
                      t = op;
                      break;
                  case 4:
                      _.label++;
                      return {
                          value: op[1],
                          done: false
                      };
                  case 5:
                      _.label++;
                      y = op[1];
                      op = [
                          0
                      ];
                      continue;
                  case 7:
                      op = _.ops.pop();
                      _.trys.pop();
                      continue;
                  default:
                      if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                          _ = 0;
                          continue;
                      }
                      if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                          _.label = op[1];
                          break;
                      }
                      if (op[0] === 6 && _.label < t[1]) {
                          _.label = t[1];
                          t = op;
                          break;
                      }
                      if (t && _.label < t[2]) {
                          _.label = t[2];
                          _.ops.push(op);
                          break;
                      }
                      if (t[2]) _.ops.pop();
                      _.trys.pop();
                      continue;
              }
              op = body.call(thisArg, _);
          } catch (e) {
              op = [
                  6,
                  e
              ];
              y = 0;
          } finally{
              f = t = 0;
          }
          if (op[0] & 5) throw op[1];
          return {
              value: op[0] ? op[1] : void 0,
              done: true
          };
      }
  }
  function _type_of$q(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var DefaultSettings = {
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
      responseHandler: function responseHandler(response) {
          return _async_to_generator$2(function() {
              var httpResult, responseText;
              return _ts_generator$2(this, function(_state) {
                  switch(_state.label){
                      case 0:
                          if (!(typeof response !== "undefined")) return [
                              3,
                              8
                          ];
                          httpResult = null;
                          _state.label = 1;
                      case 1:
                          _state.trys.push([
                              1,
                              6,
                              ,
                              7
                          ]);
                          if (!(typeof response.json === "function")) return [
                              3,
                              3
                          ];
                          return [
                              4,
                              response.json()
                          ];
                      case 2:
                          httpResult = _state.sent();
                          return [
                              3,
                              5
                          ];
                      case 3:
                          if (!(typeof response.text === "function")) return [
                              3,
                              5
                          ];
                          return [
                              4,
                              response.text()
                          ];
                      case 4:
                          responseText = _state.sent();
                          if (responseText) {
                              httpResult = JSON.parse(responseText);
                          }
                          _state.label = 5;
                      case 5:
                          return [
                              3,
                              7
                          ];
                      case 6:
                          _state.sent();
                          return [
                              3,
                              7
                          ];
                      case 7:
                          if (httpResult === null || !({}).hasOwnProperty.call(httpResult, "result")) {
                              if (response.status === 200) {
                                  return [
                                      2,
                                      {
                                          result: global_constants.SCORM_TRUE,
                                          errorCode: 0
                                      }
                                  ];
                              } else {
                                  return [
                                      2,
                                      {
                                          result: global_constants.SCORM_FALSE,
                                          errorCode: 101
                                      }
                                  ];
                              }
                          } else {
                              return [
                                  2,
                                  {
                                      result: httpResult.result,
                                      errorCode: typeof httpResult.errorCode === "number" ? httpResult.errorCode : httpResult.result === true || httpResult.result === global_constants.SCORM_TRUE ? 0 : 101
                                  }
                              ];
                          }
                      case 8:
                          return [
                              2,
                              {
                                  result: global_constants.SCORM_FALSE,
                                  errorCode: 101
                              }
                          ];
                  }
              });
          })();
      },
      xhrResponseHandler: function xhrResponseHandler(xhr) {
          if (typeof xhr !== "undefined") {
              var httpResult = null;
              if (xhr.status >= 200 && xhr.status <= 299) {
                  try {
                      httpResult = JSON.parse(xhr.responseText);
                  } catch (e) {}
                  var navRequest = httpResult === null || httpResult === void 0 ? void 0 : httpResult.navRequest;
                  var navigation = typeof navRequest === "string" && navRequest !== "" || navRequest !== null && (typeof navRequest === "undefined" ? "undefined" : _type_of$q(navRequest)) === "object" && !Array.isArray(navRequest) ? {
                      navRequest: navRequest
                  } : {};
                  if (httpResult === null || !({}).hasOwnProperty.call(httpResult, "result")) {
                      return _object_spread$8({
                          result: global_constants.SCORM_TRUE,
                          errorCode: 0
                      }, navigation);
                  }
                  return _object_spread_props$5(_object_spread$8({}, navigation), {
                      result: httpResult.result,
                      errorCode: typeof httpResult.errorCode === "number" ? httpResult.errorCode : httpResult.result === true || httpResult.result === global_constants.SCORM_TRUE ? 0 : 101
                  });
              } else {
                  return {
                      result: global_constants.SCORM_FALSE,
                      errorCode: 101
                  };
              }
          }
          return {
              result: global_constants.SCORM_FALSE,
              errorCode: 101
          };
      },
      requestHandler: function requestHandler(commitObject) {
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
      switch(messageLevel){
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

  function _define_property$7(obj, key, value) {
      if (key in obj) {
          Object.defineProperty(obj, key, {
              value: value,
              enumerable: true,
              configurable: true,
              writable: true
          });
      } else obj[key] = value;
      return obj;
  }
  function _object_spread$7(target) {
      for(var i = 1; i < arguments.length; i++){
          var source = arguments[i] != null ? arguments[i] : {};
          var ownKeys = Object.keys(source);
          if (typeof Object.getOwnPropertySymbols === "function") {
              ownKeys = ownKeys.concat(Object.getOwnPropertySymbols(source).filter(function(sym) {
                  return Object.getOwnPropertyDescriptor(source, sym).enumerable;
              }));
          }
          ownKeys.forEach(function(key) {
              _define_property$7(target, key, source[key]);
          });
      }
      return target;
  }
  var NavigationExceptions = {
      "NB.2.1-1": "Sequencing session already started",
      "NB.2.1-2": "Current activity not defined / sequencing not begun",
      "NB.2.1-3": "No suspended activity to resume",
      "NB.2.1-4": "Flow not enabled / current activity is root",
      "NB.2.1-5": "Violates control mode (forward only or flow disabled)",
      "NB.2.1-6": "Cannot move backward from root",
      "NB.2.1-7": "Forward/Backward navigation not supported",
      "NB.2.1-8": "Forward-only constraint violation",
      "NB.2.1-9": "Activity path empty",
      "NB.2.1-10": "Choice control disabled on parent",
      "NB.2.1-11": "Target activity does not exist",
      "NB.2.1-12": "Activity already terminated",
      "NB.2.1-13": "Undefined navigation request",
      "NB.2.1-14": "No current activity for EXIT_ALL",
      "NB.2.1-15": "No current activity for ABANDON",
      "NB.2.1-16": "No current activity for ABANDON_ALL",
      "NB.2.1-17": "No current activity for SUSPEND_ALL",
      "NB.2.1-18": "Invalid navigation request type"
  };
  var TerminationExceptions = {
      "TB.2.3-1": "No current activity to terminate",
      "TB.2.3-2": "Current activity already terminated",
      "TB.2.3-3": "Nothing to suspend (root activity)",
      "TB.2.3-4": "Cannot EXIT_PARENT from root activity",
      "TB.2.3-5": "Activity path is empty during suspend",
      "TB.2.3-6": "Nothing to abandon",
      "TB.2.3-7": "Undefined termination request"
  };
  var FlowTreeTraversalExceptions = {
      "SB.2.1-2": "No available children to deliver",
      "SB.2.1-3": "Reached beginning of course",
      "SB.2.1-4": "Forward only violation - cannot traverse backward"
  };
  var FlowActivityTraversalExceptions = {
      "SB.2.2-1": "Flow control disabled on parent",
      "SB.2.2-2": "Activity not available"
  };
  var ContinueExceptions = {
      "SB.2.7-1": "Sequencing session not begun (current activity not terminated)",
      "SB.2.7-2": "Cannot continue - flow disabled or no activity available"
  };
  var PreviousExceptions = {
      "SB.2.8-1": "Current activity not terminated",
      "SB.2.8-2": "Cannot go previous - at beginning or forwardOnly enabled"
  };
  var ChoiceExceptions = {
      "SB.2.9-1": "Target activity does not exist",
      "SB.2.9-2": "Target activity not in tree",
      "SB.2.9-4": "Activity hidden from choice",
      "SB.2.9-5": "Choice control is not allowed",
      "SB.2.9-6": "Current activity not terminated",
      "SB.2.9-7": "No activity available from target",
      "SB.2.9-8": "choiceExit prevents navigation outside ancestor subtree"
  };
  var ChoiceTraversalExceptions = {
      "SB.2.4-1": "Stop forward traversal rule evaluates to true",
      "SB.2.4-2": "Constrained choice requires forward traversal from leaf",
      "SB.2.4-3": "Cannot walk backward from root of activity tree"
  };
  var RetryExceptions = {
      "SB.2.10-1": "Current activity not defined",
      "SB.2.10-2": "Activity is still active or suspended",
      "SB.2.10-3": "Flow subprocess returned false (nothing to deliver)"
  };
  var ExitExceptions = {
      "SB.2.11-1": "Exit not allowed - no parent",
      "SB.2.11-2": "Exit not allowed by sequencing controls"
  };
  var SequencingRequestExceptions = {
      "SB.2.12-1": "No current activity",
      "SB.2.12-5": "No target activity specified",
      "SB.2.12-6": "Undefined sequencing request"
  };
  var JumpExceptions = {
      "SB.2.13-1": "Target activity does not exist",
      "SB.2.13-2": "Target activity not in tree",
      "SB.2.13-3": "Target not available"
  };
  var StartExceptions = {
      "SB.2.5-1": "No activity tree",
      "SB.2.5-2": "Sequencing session already begun",
      "SB.2.5-3": "No activity available"
  };
  var ResumeExceptions = {
      "SB.2.6-1": "No suspended activity",
      "SB.2.6-2": "Current activity already defined"
  };
  var SuspendExceptions = {
      "SB.2.15-1": "Cannot suspend root"
  };
  _object_spread$7({}, NavigationExceptions, TerminationExceptions, FlowTreeTraversalExceptions, FlowActivityTraversalExceptions, ContinueExceptions, PreviousExceptions, ChoiceExceptions, ChoiceTraversalExceptions, RetryExceptions, ExitExceptions, SequencingRequestExceptions, JumpExceptions, StartExceptions, ResumeExceptions, SuspendExceptions);

  function _class_call_check$r(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$r(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$r(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$r(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _type_of$p(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$o = Object.defineProperty;
  var __defNormalProp$o = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$o(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$o = function __publicField(obj, key, value) {
      return __defNormalProp$o(obj, (typeof key === "undefined" ? "undefined" : _type_of$p(key)) !== "symbol" ? key + "" : key, value);
  };
  var ScheduledCommit = /*#__PURE__*/ function() {
      function ScheduledCommit(API, when, callback) {
          _class_call_check$r(this, ScheduledCommit);
          __publicField$o(this, "_API");
          __publicField$o(this, "_cancelled", false);
          __publicField$o(this, "_timeout");
          __publicField$o(this, "_callback");
          this._API = API;
          this._timeout = setTimeout(this.wrapper.bind(this), when);
          this._callback = callback;
      }
      _create_class$r(ScheduledCommit, [
          {
              /**
     * Cancel any currently scheduled commit
     */ key: "cancel",
              value: function cancel() {
                  this._cancelled = true;
                  if (this._timeout) {
                      clearTimeout(this._timeout);
                  }
              }
          },
          {
              /**
     * Wrap the API commit call to check if the call has already been canceled
     */ key: "wrapper",
              value: function wrapper() {
                  if (!this._cancelled) {
                      if (this._API.isInitialized()) {
                          this._API.commit(this._callback, false, "autocommit");
                      }
                  }
              }
          }
      ]);
      return ScheduledCommit;
  }();

  var HIDE_LMS_UI_TOKENS = [
      "continue",
      "previous",
      "exit",
      "exitAll",
      "abandon",
      "abandonAll",
      "suspendAll"
  ];

  var deliveryGenerations = /* @__PURE__ */ new WeakMap();
  function getDeliveryGeneration(activity) {
      var _deliveryGenerations_get;
      return (_deliveryGenerations_get = deliveryGenerations.get(activity)) !== null && _deliveryGenerations_get !== void 0 ? _deliveryGenerations_get : 0;
  }
  function advanceDeliveryGeneration(activity) {
      deliveryGenerations.set(activity, getDeliveryGeneration(activity) + 1);
  }

  function _class_call_check$q(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$q(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$q(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$q(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _type_of$o(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$n = Object.defineProperty;
  var __defNormalProp$n = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$n(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$n = function __publicField(obj, key, value) {
      return __defNormalProp$n(obj, (_type_of$o(key)) !== "symbol" ? key + "" : key, value);
  };
  var ActivityTreeQueries = /*#__PURE__*/ function() {
      function ActivityTreeQueries(activityTree) {
          _class_call_check$q(this, ActivityTreeQueries);
          __publicField$n(this, "activityTree", activityTree);
      }
      _create_class$q(ActivityTreeQueries, [
          {
              /**
     * Check if activity is in the activity tree
     * @param {Activity} activity - Activity to check
     * @return {boolean} - True if activity is in the tree
     */ key: "isInTree",
              value: function isInTree(activity) {
                  return this.activityTree.getAllActivities().includes(activity);
              }
          },
          {
              /**
     * Check if activity1 is a parent (ancestor) of activity2
     * Used for choiceExit validation to determine if target is within a subtree
     * @param {Activity} ancestor - Potential parent/ancestor activity
     * @param {Activity} descendant - Potential child/descendant activity
     * @return {boolean} - True if ancestor is an ancestor of descendant
     */ key: "isAncestorOf",
              value: function isAncestorOf(ancestor, descendant) {
                  var current = descendant;
                  while(current){
                      if (current === ancestor) {
                          return true;
                      }
                      current = current.parent;
                  }
                  return false;
              }
          },
          {
              /**
     * Find common ancestor of two activities
     * @param {Activity | null} activity1 - First activity
     * @param {Activity | null} activity2 - Second activity
     * @return {Activity | null} - Common ancestor or null
     */ key: "findCommonAncestor",
              value: function findCommonAncestor(activity1, activity2) {
                  if (!activity1 || !activity2) {
                      return null;
                  }
                  var ancestors1 = [];
                  var current = activity1;
                  while(current){
                      ancestors1.push(current);
                      current = current.parent;
                  }
                  current = activity2;
                  while(current){
                      if (ancestors1.includes(current)) {
                          return current;
                      }
                      current = current.parent;
                  }
                  return null;
              }
          },
          {
              /**
     * Find which child of ancestor is in the path to the target activity
     * Used for multi-level constraint validation
     * @param {Activity} ancestor - The ancestor activity
     * @param {Activity} target - The target activity
     * @return {Activity | null} - The child in the path, or null
     */ key: "findChildInPath",
              value: function findChildInPath(ancestor, target) {
                  var current = target;
                  while(current && current.parent){
                      if (current.parent === ancestor) {
                          return current;
                      }
                      current = current.parent;
                  }
                  return null;
              }
          },
          {
              /**
     * Check if activity is the last activity in a forward preorder tree traversal
     * Per SB.2.1 step 3.1: An activity is last overall if it's a leaf with no next siblings
     * anywhere in its ancestor chain
     * @param {Activity} activity - The activity to check
     * @return {boolean} - True if this is the last activity in the tree
     */ key: "isLastInTree",
              value: function isLastInTree(activity) {
                  if (activity.children.length > 0) {
                      return false;
                  }
                  var current = activity;
                  while(current){
                      if (this.activityTree.getNextSibling(current)) {
                          return false;
                      }
                      current = current.parent;
                  }
                  return true;
              }
          },
          {
              /**
     * Find the currently active activity within a parent's children
     * @param {Activity} parent - The parent activity
     * @return {Activity | null} - The active child or null
     */ key: "getCurrentInParent",
              value: function getCurrentInParent(parent) {
                  if (parent.children) {
                      var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                      try {
                          for(var _iterator = parent.children[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                              var child = _step.value;
                              if (child.isActive) {
                                  return child;
                              }
                          }
                      } catch (err) {
                          _didIteratorError = true;
                          _iteratorError = err;
                      } finally{
                          try {
                              if (!_iteratorNormalCompletion && _iterator.return != null) {
                                  _iterator.return();
                              }
                          } finally{
                              if (_didIteratorError) {
                                  throw _iteratorError;
                              }
                          }
                      }
                  }
                  return null;
              }
          },
          {
              /**
     * Check if activity is mandatory (cannot be skipped)
     * In SCORM 2004, this is typically determined by sequencing rules
     * @param {Activity} activity - Activity to check
     * @return {boolean} - True if activity is mandatory
     */ key: "isMandatory",
              value: function isMandatory(activity) {
                  if (activity.sequencingRules && activity.sequencingRules.preConditionRules) {
                      var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                      try {
                          for(var _iterator = activity.sequencingRules.preConditionRules[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                              var rule = _step.value;
                              if (rule.action === "skip" && rule.conditions && rule.conditions.length === 0) {
                                  return false;
                              }
                          }
                      } catch (err) {
                          _didIteratorError = true;
                          _iteratorError = err;
                      } finally{
                          try {
                              if (!_iteratorNormalCompletion && _iterator.return != null) {
                                  _iterator.return();
                              }
                          } finally{
                              if (_didIteratorError) {
                                  throw _iteratorError;
                              }
                          }
                      }
                  }
                  return activity.mandatory === true;
              }
          },
          {
              /**
     * Check if activity is completed
     * @param {Activity} activity - Activity to check
     * @return {boolean} - True if activity is completed
     */ key: "isCompleted",
              value: function isCompleted(activity) {
                  return activity.completionStatus === "completed" || activity.completionStatus === "passed" || activity.successStatus === "passed";
              }
          },
          {
              /**
     * Check if activity is available for choice according to SCORM 2004 rules
     * @param {Activity} activity - Activity to check
     * @return {boolean} - True if activity is available for choice
     */ key: "isAvailableForChoice",
              value: function isAvailableForChoice(activity) {
                  return activity.isVisible && !activity.isHiddenFromChoice && activity.isAvailable && (activity.sequencingControls ? activity.sequencingControls.choice : true);
              }
          },
          {
              /**
     * Get all ancestors of an activity from child to root
     * @param {Activity} activity - The activity to get ancestors for
     * @return {Activity[]} - Array of ancestors from immediate parent to root
     */ key: "getAncestors",
              value: function getAncestors(activity) {
                  var ancestors = [];
                  var current = activity.parent;
                  while(current){
                      ancestors.push(current);
                      current = current.parent;
                  }
                  return ancestors;
              }
          },
          {
              /**
     * Get the path from an activity to the root
     * @param {Activity} activity - The activity
     * @return {Activity[]} - Array from the activity to root (inclusive)
     */ key: "getPathToRoot",
              value: function getPathToRoot(activity) {
                  var path = [
                      activity
                  ];
                  var current = activity.parent;
                  while(current){
                      path.push(current);
                      current = current.parent;
                  }
                  return path;
              }
          },
          {
              /**
     * Check if an activity is a leaf (has no children)
     * @param {Activity} activity - Activity to check
     * @return {boolean} - True if activity is a leaf
     */ key: "isLeaf",
              value: function isLeaf(activity) {
                  return activity.children.length === 0;
              }
          },
          {
              /**
     * Check if an activity is a cluster (has children)
     * @param {Activity} activity - Activity to check
     * @return {boolean} - True if activity is a cluster
     */ key: "isCluster",
              value: function isCluster(activity) {
                  return activity.children.length > 0;
              }
          },
          {
              /**
     * Get the depth of an activity in the tree (root = 0)
     * @param {Activity} activity - Activity to get depth for
     * @return {number} - Depth in tree
     */ key: "getDepth",
              value: function getDepth(activity) {
                  var depth = 0;
                  var current = activity.parent;
                  while(current){
                      depth++;
                      current = current.parent;
                  }
                  return depth;
              }
          }
      ]);
      return ActivityTreeQueries;
  }();

  function compareMeasure(measure, threshold) {
      var difference = measure - threshold;
      return Math.abs(difference) <= 1e-9 ? 0 : Math.sign(difference);
  }

  function _type_of$n(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var checkValidFormat = memoize(function(CMIElement, value, regexPattern, errorCode, errorClass, allowEmptyString) {
      if (typeof value !== "string") {
          return false;
      }
      var formatRegex = new RegExp(regexPattern);
      var matches = value.match(formatRegex);
      if (allowEmptyString && value === "") {
          return true;
      }
      if (!matches || matches[0] === "") {
          throw new errorClass(CMIElement, errorCode);
      }
      return true;
  }, // Custom key function that excludes the error class from the cache key
  // since it can't be stringified and doesn't affect the validation result
  function(CMIElement, value, regexPattern, errorCode, _errorClass, allowEmptyString) {
      var valueKey = typeof value === "string" ? value : "[".concat(typeof value === "undefined" ? "undefined" : _type_of$n(value), "]");
      return "".concat(CMIElement, ":").concat(valueKey, ":").concat(regexPattern, ":").concat(errorCode, ":").concat(allowEmptyString || false);
  }, // Normal capped CMI values and regexes fit within 2000 characters; large uncapped values bypass caching.
  {
      maxEntries: 1e3,
      maxKeyLength: 2e3
  });
  var checkValidRange = memoize(function(CMIElement, value, rangePattern, errorCode, errorClass) {
      var ranges = rangePattern.split("#");
      value = Number(value);
      if (isNaN(value)) {
          throw new errorClass(CMIElement, errorCode);
      }
      var minBound = ranges[0];
      var maxBound = ranges[1];
      var hasMinimum = minBound !== void 0 && minBound !== "";
      var hasMaximum = maxBound !== void 0 && maxBound !== "" && maxBound !== "*";
      if (hasMinimum && value < Number(minBound)) {
          throw new errorClass(CMIElement, errorCode);
      }
      if (hasMaximum && value > Number(maxBound)) {
          throw new errorClass(CMIElement, errorCode);
      }
      return true;
  }, // Custom key function that excludes the error class from the cache key
  // since it can't be stringified and doesn't affect the validation result
  function(CMIElement, value, rangePattern, errorCode, _errorClass) {
      return "".concat(CMIElement, ":").concat(value, ":").concat(rangePattern, ":").concat(errorCode);
  }, {
      maxEntries: 1e3
  });

  function check2004ValidFormat(CMIElement, value, regexPattern, allowEmptyString) {
      return checkValidFormat(CMIElement, value, regexPattern, scorm2004_errors.TYPE_MISMATCH, Scorm2004ValidationError, allowEmptyString);
  }

  function _assert_this_initialized$d(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$d(_this, derived, args) {
      derived = _get_prototype_of$d(derived);
      return _possible_constructor_return$d(_this, _is_native_reflect_construct$d() ? Reflect.construct(derived, args || [], _get_prototype_of$d(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$p(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$p(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$p(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$p(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get_prototype_of$d(o) {
      _get_prototype_of$d = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$d(o);
  }
  function _inherits$d(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$d(subClass, superClass);
  }
  function _is_native_reflect_construct$d() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$d = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$d(self, call) {
      if (call && (_type_of$m(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$d(self);
  }
  function _set_prototype_of$d(o, p) {
      _set_prototype_of$d = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$d(o, p);
  }
  function _type_of$m(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$m = Object.defineProperty;
  var __defNormalProp$m = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$m(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$m = function __publicField(obj, key, value) {
      return __defNormalProp$m(obj, (typeof key === "undefined" ? "undefined" : _type_of$m(key)) !== "symbol" ? key + "" : key, value);
  };
  var SelectionTiming = /* @__PURE__ */ function(SelectionTiming2) {
      SelectionTiming2["NEVER"] = "never";
      SelectionTiming2["ONCE"] = "once";
      SelectionTiming2["ON_EACH_NEW_ATTEMPT"] = "onEachNewAttempt";
      return SelectionTiming2;
  }(SelectionTiming || {});
  var RandomizationTiming = /* @__PURE__ */ function(RandomizationTiming2) {
      RandomizationTiming2["NEVER"] = "never";
      RandomizationTiming2["ONCE"] = "once";
      RandomizationTiming2["ON_EACH_NEW_ATTEMPT"] = "onEachNewAttempt";
      return RandomizationTiming2;
  }(RandomizationTiming || {});
  var SequencingControls = /*#__PURE__*/ function(BaseCMI) {
      _inherits$d(SequencingControls, BaseCMI);
      function SequencingControls() {
          _class_call_check$p(this, SequencingControls);
          var _this;
          _this = _call_super$d(this, SequencingControls, [
              "sequencingControls"
          ]);
          // Sequencing Control Modes
          __publicField$m(_this, "_enabled", true);
          __publicField$m(_this, "_choice", true);
          __publicField$m(_this, "_choiceExit", true);
          // Per SCORM 2004 Sequencing & Navigation, flow defaults to true
          __publicField$m(_this, "_flow", true);
          __publicField$m(_this, "_forwardOnly", false);
          __publicField$m(_this, "_useCurrentAttemptObjectiveInfo", true);
          __publicField$m(_this, "_useCurrentAttemptProgressInfo", true);
          // Constrain Choice Controls
          __publicField$m(_this, "_preventActivation", false);
          __publicField$m(_this, "_constrainChoice", false);
          // Rule-driven traversal limiter (e.g., post-condition stopForwardTraversal)
          __publicField$m(_this, "_stopForwardTraversal", false);
          // Rollup Controls
          __publicField$m(_this, "_rollupObjectiveSatisfied", true);
          __publicField$m(_this, "_rollupProgressCompletion", true);
          __publicField$m(_this, "_objectiveMeasureWeight", 1);
          // Selection Controls
          __publicField$m(_this, "_selectionTiming", "never" /* NEVER */ );
          __publicField$m(_this, "_selectCount", null);
          __publicField$m(_this, "_selectionCountStatus", false);
          __publicField$m(_this, "_randomizeChildren", false);
          // Randomization Controls
          __publicField$m(_this, "_randomizationTiming", "never" /* NEVER */ );
          __publicField$m(_this, "_reorderChildren", false);
          // Auto-completion/satisfaction controls
          __publicField$m(_this, "_completionSetByContent", false);
          __publicField$m(_this, "_objectiveSetByContent", false);
          // Delivery Controls
          __publicField$m(_this, "_tracked", true);
          return _this;
      }
      _create_class$p(SequencingControls, [
          {
              /**
     * Reset the sequencing controls to their default values
     */ key: "reset",
              value: function reset() {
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
                  this._selectionTiming = "never" /* NEVER */ ;
                  this._selectCount = null;
                  this._selectionCountStatus = false;
                  this._randomizeChildren = false;
                  this._randomizationTiming = "never" /* NEVER */ ;
                  this._reorderChildren = false;
                  this._completionSetByContent = false;
                  this._objectiveSetByContent = false;
                  this._tracked = true;
              }
          },
          {
              key: "enabled",
              get: /**
     * Getter for enabled
     * @return {boolean}
     */ function get() {
                  return this._enabled;
              },
              set: /**
     * Setter for enabled
     * @param {boolean} enabled
     */ function set(enabled) {
                  this._enabled = enabled;
              }
          },
          {
              key: "choice",
              get: /**
     * Getter for choice
     * @return {boolean}
     */ function get() {
                  return this._choice;
              },
              set: /**
     * Setter for choice
     * @param {boolean} choice
     */ function set(choice) {
                  this._choice = choice;
              }
          },
          {
              key: "choiceExit",
              get: /**
     * Getter for choiceExit
     * @return {boolean}
     */ function get() {
                  return this._choiceExit;
              },
              set: /**
     * Setter for choiceExit
     * @param {boolean} choiceExit
     */ function set(choiceExit) {
                  this._choiceExit = choiceExit;
              }
          },
          {
              key: "flow",
              get: /**
     * Getter for flow
     * @return {boolean}
     */ function get() {
                  return this._flow;
              },
              set: /**
     * Setter for flow
     * @param {boolean} flow
     */ function set(flow) {
                  this._flow = flow;
              }
          },
          {
              key: "forwardOnly",
              get: /**
     * Getter for forwardOnly
     * @return {boolean}
     */ function get() {
                  return this._forwardOnly;
              },
              set: /**
     * Setter for forwardOnly
     * @param {boolean} forwardOnly
     */ function set(forwardOnly) {
                  this._forwardOnly = forwardOnly;
              }
          },
          {
              key: "useCurrentAttemptObjectiveInfo",
              get: /**
     * Getter for useCurrentAttemptObjectiveInfo
     * @return {boolean}
     */ function get() {
                  return this._useCurrentAttemptObjectiveInfo;
              },
              set: /**
     * Setter for useCurrentAttemptObjectiveInfo
     * @param {boolean} useCurrentAttemptObjectiveInfo
     */ function set(useCurrentAttemptObjectiveInfo) {
                  this._useCurrentAttemptObjectiveInfo = useCurrentAttemptObjectiveInfo;
              }
          },
          {
              key: "useCurrentAttemptProgressInfo",
              get: /**
     * Getter for useCurrentAttemptProgressInfo
     * @return {boolean}
     */ function get() {
                  return this._useCurrentAttemptProgressInfo;
              },
              set: /**
     * Setter for useCurrentAttemptProgressInfo
     * @param {boolean} useCurrentAttemptProgressInfo
     */ function set(useCurrentAttemptProgressInfo) {
                  this._useCurrentAttemptProgressInfo = useCurrentAttemptProgressInfo;
              }
          },
          {
              key: "preventActivation",
              get: /**
     * Getter for preventActivation
     * @return {boolean}
     */ function get() {
                  return this._preventActivation;
              },
              set: /**
     * Setter for preventActivation
     * @param {boolean} preventActivation
     */ function set(preventActivation) {
                  this._preventActivation = preventActivation;
              }
          },
          {
              key: "constrainChoice",
              get: /**
     * Getter for constrainChoice
     * @return {boolean}
     */ function get() {
                  return this._constrainChoice;
              },
              set: /**
     * Setter for constrainChoice
     * @param {boolean} constrainChoice
     */ function set(constrainChoice) {
                  this._constrainChoice = constrainChoice;
              }
          },
          {
              key: "stopForwardTraversal",
              get: /**
     * Getter for stopForwardTraversal
     * @return {boolean}
     */ function get() {
                  return this._stopForwardTraversal;
              },
              set: /**
     * Setter for stopForwardTraversal
     * @param {boolean} stopForwardTraversal
     */ function set(stopForwardTraversal) {
                  this._stopForwardTraversal = stopForwardTraversal;
              }
          },
          {
              key: "rollupObjectiveSatisfied",
              get: /**
     * Getter for rollupObjectiveSatisfied
     * @return {boolean}
     */ function get() {
                  return this._rollupObjectiveSatisfied;
              },
              set: /**
     * Setter for rollupObjectiveSatisfied
     * @param {boolean} rollupObjectiveSatisfied
     */ function set(rollupObjectiveSatisfied) {
                  this._rollupObjectiveSatisfied = rollupObjectiveSatisfied;
              }
          },
          {
              key: "rollupProgressCompletion",
              get: /**
     * Getter for rollupProgressCompletion
     * @return {boolean}
     */ function get() {
                  return this._rollupProgressCompletion;
              },
              set: /**
     * Setter for rollupProgressCompletion
     * @param {boolean} rollupProgressCompletion
     */ function set(rollupProgressCompletion) {
                  this._rollupProgressCompletion = rollupProgressCompletion;
              }
          },
          {
              key: "objectiveMeasureWeight",
              get: /**
     * Getter for objectiveMeasureWeight
     * @return {number}
     */ function get() {
                  return this._objectiveMeasureWeight;
              },
              set: /**
     * Setter for objectiveMeasureWeight
     * @param {number} objectiveMeasureWeight
     */ function set(objectiveMeasureWeight) {
                  if (objectiveMeasureWeight >= 0) {
                      this._objectiveMeasureWeight = objectiveMeasureWeight;
                  }
              }
          },
          {
              /**
     * Check if choice navigation is allowed
     * @return {boolean} - True if choice navigation is allowed, false otherwise
     */ key: "isChoiceNavigationAllowed",
              value: function isChoiceNavigationAllowed() {
                  return this._enabled && !this._constrainChoice;
              }
          },
          {
              /**
     * Check if flow navigation is allowed
     * @return {boolean} - True if flow navigation is allowed, false otherwise
     */ key: "isFlowNavigationAllowed",
              value: function isFlowNavigationAllowed() {
                  return this._enabled && this._flow;
              }
          },
          {
              /**
     * Check if forward navigation is allowed
     * @return {boolean} - True if forward navigation is allowed, false otherwise
     */ key: "isForwardNavigationAllowed",
              value: function isForwardNavigationAllowed() {
                  return this._enabled && this._flow;
              }
          },
          {
              /**
     * Check if backward navigation is allowed
     * @return {boolean} - True if backward navigation is allowed, false otherwise
     */ key: "isBackwardNavigationAllowed",
              value: function isBackwardNavigationAllowed() {
                  return this._enabled && this._flow && !this._forwardOnly;
              }
          },
          {
              key: "selectionTiming",
              get: /**
     * Getter for selectionTiming
     * @return {SelectionTiming}
     */ function get() {
                  return this._selectionTiming;
              },
              set: /**
     * Setter for selectionTiming
     * @param {SelectionTiming} selectionTiming
     */ function set(selectionTiming) {
                  this._selectionTiming = selectionTiming;
              }
          },
          {
              key: "selectCount",
              get: /**
     * Getter for selectCount
     * @return {number | null}
     */ function get() {
                  return this._selectCount;
              },
              set: /**
     * Setter for selectCount
     * @param {number | null} selectCount
     */ function set(selectCount) {
                  if (selectCount === null || selectCount > 0) {
                      this._selectCount = selectCount;
                  }
              }
          },
          {
              key: "selectionCountStatus",
              get: /**
     * Getter for selectionCountStatus
     * @return {boolean}
     */ function get() {
                  return this._selectionCountStatus;
              },
              set: /**
     * Setter for selectionCountStatus
     * @param {boolean} selectionCountStatus
     */ function set(selectionCountStatus) {
                  this._selectionCountStatus = selectionCountStatus;
              }
          },
          {
              key: "randomizeChildren",
              get: /**
     * Getter for randomizeChildren
     * @return {boolean}
     */ function get() {
                  return this._randomizeChildren;
              },
              set: /**
     * Setter for randomizeChildren
     * @param {boolean} randomizeChildren
     */ function set(randomizeChildren) {
                  this._randomizeChildren = randomizeChildren;
              }
          },
          {
              key: "randomizationTiming",
              get: /**
     * Getter for randomizationTiming
     * @return {RandomizationTiming}
     */ function get() {
                  return this._randomizationTiming;
              },
              set: /**
     * Setter for randomizationTiming
     * @param {RandomizationTiming} randomizationTiming
     */ function set(randomizationTiming) {
                  this._randomizationTiming = randomizationTiming;
              }
          },
          {
              key: "reorderChildren",
              get: /**
     * Getter for reorderChildren
     * @return {boolean}
     */ function get() {
                  return this._reorderChildren;
              },
              set: /**
     * Setter for reorderChildren
     * @param {boolean} reorderChildren
     */ function set(reorderChildren) {
                  this._reorderChildren = reorderChildren;
              }
          },
          {
              key: "completionSetByContent",
              get: /**
     * Getter for completionSetByContent
     * @return {boolean}
     */ function get() {
                  return this._completionSetByContent;
              },
              set: /**
     * Setter for completionSetByContent
     * @param {boolean} completionSetByContent
     */ function set(completionSetByContent) {
                  this._completionSetByContent = completionSetByContent;
              }
          },
          {
              key: "objectiveSetByContent",
              get: /**
     * Getter for objectiveSetByContent
     * @return {boolean}
     */ function get() {
                  return this._objectiveSetByContent;
              },
              set: /**
     * Setter for objectiveSetByContent
     * @param {boolean} objectiveSetByContent
     */ function set(objectiveSetByContent) {
                  this._objectiveSetByContent = objectiveSetByContent;
              }
          },
          {
              key: "tracked",
              get: /**
     * Getter for tracked
     * @return {boolean}
     */ function get() {
                  return this._tracked;
              },
              set: /**
     * Setter for tracked
     * @param {boolean} tracked
     */ function set(tracked) {
                  this._tracked = tracked;
              }
          },
          {
              /**
     * toJSON for SequencingControls
     * @return {object}
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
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
      ]);
      return SequencingControls;
  }(BaseCMI);

  function isTimeLimitExceeded(activity, now, getElapsedSeconds) {
      var limit = activity.timeLimitDuration;
      if (!limit && activity.attemptAbsoluteDurationLimit) {
          limit = activity.attemptAbsoluteDurationLimit;
      }
      if (!limit) {
          return false;
      }
      var limitSeconds = getDurationAsSeconds(limit, scorm2004_regex.CMITimespan);
      if (limitSeconds <= 0) {
          return false;
      }
      var elapsedSeconds = 0;
      var hasHookValue = false;
      if (getElapsedSeconds) {
          try {
              var hookResult = getElapsedSeconds(activity);
              if (typeof hookResult === "number" && !Number.isNaN(hookResult) && hookResult >= 0) {
                  elapsedSeconds = hookResult;
                  hasHookValue = true;
              }
          } catch (unused) {
              elapsedSeconds = 0;
          }
      }
      if (!hasHookValue && elapsedSeconds === 0 && activity.attemptExperiencedDuration) {
          var attemptDurationSeconds = getDurationAsSeconds(activity.attemptExperiencedDuration, scorm2004_regex.CMITimespan);
          if (attemptDurationSeconds > 0) {
              elapsedSeconds = attemptDurationSeconds;
          }
      }
      if (!hasHookValue && elapsedSeconds === 0 && activity.attemptAbsoluteStartTime) {
          try {
              var start = new Date(activity.attemptAbsoluteStartTime).getTime();
              var nowMs = now().getTime();
              if (!Number.isNaN(start) && !Number.isNaN(nowMs) && nowMs >= start) {
                  elapsedSeconds = (nowMs - start) / 1e3;
              }
          } catch (unused) {
              elapsedSeconds = 0;
          }
      }
      return elapsedSeconds > limitSeconds;
  }
  function isOutsideAvailableTimeRange(activity, clock) {
      var beginTime = activity.beginTimeLimit;
      var endTime = activity.endTimeLimit;
      if (!beginTime && !endTime) {
          return false;
      }
      var now = clock();
      if (beginTime) {
          var beginDate = new Date(beginTime);
          if (now < beginDate) {
              return true;
          }
      }
      if (endTime) {
          var endDate = new Date(endTime);
          if (now > endDate) {
              return true;
          }
      }
      return false;
  }

  function _assert_this_initialized$c(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$c(_this, derived, args) {
      derived = _get_prototype_of$c(derived);
      return _possible_constructor_return$c(_this, _is_native_reflect_construct$c() ? Reflect.construct(derived, args || [], _get_prototype_of$c(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$o(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$o(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$o(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$o(Constructor.prototype, protoProps);
      if (staticProps) _defineProperties$o(Constructor, staticProps);
      return Constructor;
  }
  function _get_prototype_of$c(o) {
      _get_prototype_of$c = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$c(o);
  }
  function _inherits$c(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$c(subClass, superClass);
  }
  function _instanceof$9(left, right) {
      "@swc/helpers - instanceof";
      if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
          return !!right[Symbol.hasInstance](left);
      } else return left instanceof right;
  }
  function _is_native_reflect_construct$c() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$c = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$c(self, call) {
      if (call && (_type_of$l(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$c(self);
  }
  function _set_prototype_of$c(o, p) {
      _set_prototype_of$c = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$c(o, p);
  }
  function _type_of$l(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$l = Object.defineProperty;
  var __defNormalProp$l = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$l(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$l = function __publicField(obj, key, value) {
      return __defNormalProp$l(obj, (typeof key === "undefined" ? "undefined" : _type_of$l(key)) !== "symbol" ? key + "" : key, value);
  };
  var TRACKING_CONDITIONS = /* @__PURE__ */ new Set([
      "satisfied" /* SATISFIED */ ,
      "objectiveSatisfied" /* OBJECTIVE_SATISFIED */ ,
      "objectiveStatusKnown" /* OBJECTIVE_STATUS_KNOWN */ ,
      "objectiveMeasureKnown" /* OBJECTIVE_MEASURE_KNOWN */ ,
      "objectiveMeasureGreaterThan" /* OBJECTIVE_MEASURE_GREATER_THAN */ ,
      "objectiveMeasureLessThan" /* OBJECTIVE_MEASURE_LESS_THAN */ ,
      "completed" /* COMPLETED */ ,
      "activityCompleted" /* ACTIVITY_COMPLETED */ ,
      "progressKnown" /* PROGRESS_KNOWN */ ,
      "activityProgressKnown" /* ACTIVITY_PROGRESS_KNOWN */ 
  ]);
  function isProgressKnown(status) {
      return status !== CompletionStatus.UNKNOWN && status !== "not attempted";
  }
  function deferMeasureStatus(activity) {
      return activity.isActive && !activity.rollupConsiderations.measureSatisfactionIfActive;
  }
  function deferCompletion(activity) {
      var objective = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : null;
      return activity.completedByMeasure && (!objective || objective === activity.primaryObjective) && deferMeasureStatus(activity);
  }
  function deferSatisfaction(activity) {
      var objective = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : null;
      var _activity_primaryObjective;
      return ((_activity_primaryObjective = activity.primaryObjective) === null || _activity_primaryObjective === void 0 ? void 0 : _activity_primaryObjective.satisfiedByMeasure) === true && (!objective || objective === activity.primaryObjective) && deferMeasureStatus(activity);
  }
  function kleeneNot(value) {
      if (value === "unknown") {
          return "unknown";
      }
      return !value;
  }
  function kleeneAnd(values) {
      var hasUnknown = false;
      var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
      try {
          for(var _iterator = values[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
              var value = _step.value;
              if (value === false) {
                  return false;
              }
              if (value === "unknown") {
                  hasUnknown = true;
              }
          }
      } catch (err) {
          _didIteratorError = true;
          _iteratorError = err;
      } finally{
          try {
              if (!_iteratorNormalCompletion && _iterator.return != null) {
                  _iterator.return();
              }
          } finally{
              if (_didIteratorError) {
                  throw _iteratorError;
              }
          }
      }
      return hasUnknown ? "unknown" : true;
  }
  function kleeneOr(values) {
      var hasUnknown = false;
      var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
      try {
          for(var _iterator = values[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
              var value = _step.value;
              if (value === true) {
                  return true;
              }
              if (value === "unknown") {
                  hasUnknown = true;
              }
          }
      } catch (err) {
          _didIteratorError = true;
          _iteratorError = err;
      } finally{
          try {
              if (!_iteratorNormalCompletion && _iterator.return != null) {
                  _iterator.return();
              }
          } finally{
              if (_didIteratorError) {
                  throw _iteratorError;
              }
          }
      }
      return hasUnknown ? "unknown" : false;
  }
  function combineRuleConditionResults(values, conditionCombination) {
      if (values.length === 0) {
          return false;
      }
      if (conditionCombination === "all" || conditionCombination === "and" /* AND */ ) {
          return kleeneAnd(values);
      }
      if (conditionCombination === "any" || conditionCombination === "or" /* OR */ ) {
          return kleeneOr(values);
      }
      return false;
  }
  var _RuleCondition = /*#__PURE__*/ function(BaseCMI) {
      _inherits$c(_RuleCondition, BaseCMI);
      function _RuleCondition() {
          var condition = arguments.length > 0 && arguments[0] !== void 0 /* ALWAYS */  ? arguments[0] : "always", operator = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : null, parameters = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : /* @__PURE__ */ new Map();
          _class_call_check$o(this, _RuleCondition);
          var _this;
          _this = _call_super$c(this, _RuleCondition, [
              "ruleCondition"
          ]);
          __publicField$l(_this, "_condition", "always" /* ALWAYS */ );
          __publicField$l(_this, "_operator", null);
          __publicField$l(_this, "_parameters", /* @__PURE__ */ new Map());
          __publicField$l(_this, "_referencedObjective", null);
          _this._condition = condition;
          _this._operator = operator;
          _this._parameters = parameters;
          return _this;
      }
      _create_class$o(_RuleCondition, [
          {
              /**
     * Called when the API needs to be reset
     */ key: "reset",
              value: function reset() {
                  this._initialized = false;
                  this._condition = "always" /* ALWAYS */ ;
                  this._operator = null;
                  this._parameters = /* @__PURE__ */ new Map();
              }
          },
          {
              key: "condition",
              get: /**
     * Getter for condition
     * @return {RuleConditionType}
     */ function get() {
                  return this._condition;
              },
              set: /**
     * Setter for condition
     * @param {RuleConditionType} condition
     */ function set(condition) {
                  this._condition = condition;
              }
          },
          {
              key: "operator",
              get: /**
     * Getter for operator
     * @return {RuleConditionOperator | null}
     */ function get() {
                  return this._operator;
              },
              set: /**
     * Setter for operator
     * @param {RuleConditionOperator | null} operator
     */ function set(operator) {
                  this._operator = operator;
              }
          },
          {
              key: "parameters",
              get: /**
     * Getter for parameters
     * @return {Map<string, any>}
     */ function get() {
                  return this._parameters;
              },
              set: /**
     * Setter for parameters
     * @param {Map<string, any>} parameters
     */ function set(parameters) {
                  this._parameters = parameters;
              }
          },
          {
              key: "referencedObjective",
              get: function get() {
                  return this._referencedObjective;
              },
              set: function set(objectiveId) {
                  this._referencedObjective = objectiveId;
              }
          },
          {
              key: "resolveReferencedObjective",
              value: function resolveReferencedObjective(activity) {
                  var _this = this;
                  var _activity_primaryObjective;
                  if (!this._referencedObjective) {
                      return null;
                  }
                  if (((_activity_primaryObjective = activity.primaryObjective) === null || _activity_primaryObjective === void 0 ? void 0 : _activity_primaryObjective.id) === this._referencedObjective) {
                      return activity.primaryObjective;
                  }
                  var objectives = activity.objectives || [];
                  return objectives.find(function(obj) {
                      return obj.id === _this._referencedObjective;
                  }) || null;
              }
          },
          {
              /**
     * Evaluate the condition for an activity
     * @param {Activity} activity - The activity to evaluate the condition for
     * @return {RuleConditionEvaluation} - True, false, or unknown per SCORM 2004 4th Ed.
     */ // Explicit null suppresses the legacy static hook for per-process evaluation.
              key: "evaluate",
              value: function evaluate(activity) {
                  var now = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : _RuleCondition._now, getElapsedSeconds = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : _RuleCondition._getElapsedSecondsHook;
                  var _activity_sequencingControls;
                  var result;
                  var hasReferencedObjective = this._referencedObjective !== null;
                  var referencedObjective = this.resolveReferencedObjective(activity);
                  if (((_activity_sequencingControls = activity.sequencingControls) === null || _activity_sequencingControls === void 0 ? void 0 : _activity_sequencingControls.tracked) === false && TRACKING_CONDITIONS.has(this._condition)) {
                      result = "unknown";
                  } else switch(this._condition){
                      case "satisfied" /* SATISFIED */ :
                      case "objectiveSatisfied" /* OBJECTIVE_SATISFIED */ :
                          if (hasReferencedObjective && !referencedObjective) {
                              result = false;
                          } else if (deferSatisfaction(activity, referencedObjective)) {
                              result = "unknown";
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
                      case "objectiveStatusKnown" /* OBJECTIVE_STATUS_KNOWN */ :
                          result = hasReferencedObjective && !referencedObjective || deferSatisfaction(activity, referencedObjective) ? false : referencedObjective ? !!referencedObjective.satisfiedStatusKnown : !!activity.objectiveSatisfiedStatusKnown;
                          break;
                      case "objectiveMeasureKnown" /* OBJECTIVE_MEASURE_KNOWN */ :
                          result = hasReferencedObjective && !referencedObjective ? false : referencedObjective ? !!referencedObjective.measureStatus : !!activity.objectiveMeasureStatus;
                          break;
                      case "objectiveMeasureGreaterThan" /* OBJECTIVE_MEASURE_GREATER_THAN */ :
                          {
                              if (hasReferencedObjective && !referencedObjective) {
                                  result = false;
                                  break;
                              }
                              var greaterThanValue = this._parameters.get("threshold") || 0;
                              var measureStatus = referencedObjective ? referencedObjective.measureStatus : activity.objectiveMeasureStatus;
                              var measureValue = referencedObjective ? referencedObjective.normalizedMeasure : activity.objectiveNormalizedMeasure;
                              result = measureStatus ? compareMeasure(measureValue, greaterThanValue) > 0 : "unknown";
                              break;
                          }
                      case "objectiveMeasureLessThan" /* OBJECTIVE_MEASURE_LESS_THAN */ :
                          {
                              if (hasReferencedObjective && !referencedObjective) {
                                  result = false;
                                  break;
                              }
                              var lessThanValue = this._parameters.get("threshold") || 0;
                              var measureStatus1 = referencedObjective ? referencedObjective.measureStatus : activity.objectiveMeasureStatus;
                              var measureValue1 = referencedObjective ? referencedObjective.normalizedMeasure : activity.objectiveNormalizedMeasure;
                              result = measureStatus1 ? compareMeasure(measureValue1, lessThanValue) < 0 : "unknown";
                              break;
                          }
                      case "completed" /* COMPLETED */ :
                      case "activityCompleted" /* ACTIVITY_COMPLETED */ :
                          if (hasReferencedObjective && !referencedObjective) {
                              result = false;
                          } else {
                              var status = deferCompletion(activity, referencedObjective) ? CompletionStatus.UNKNOWN : (referencedObjective !== null && referencedObjective !== void 0 ? referencedObjective : activity).completionStatus;
                              result = isProgressKnown(status) ? status === CompletionStatus.COMPLETED : "unknown";
                          }
                          break;
                      case "progressKnown" /* PROGRESS_KNOWN */ :
                      case "activityProgressKnown" /* ACTIVITY_PROGRESS_KNOWN */ :
                          if (hasReferencedObjective && !referencedObjective) {
                              result = false;
                          } else {
                              result = !deferCompletion(activity, referencedObjective) && isProgressKnown((referencedObjective !== null && referencedObjective !== void 0 ? referencedObjective : activity).completionStatus);
                          }
                          break;
                      case "attempted" /* ATTEMPTED */ :
                          result = activity.attemptCount > 0;
                          break;
                      case "attemptLimitExceeded" /* ATTEMPT_LIMIT_EXCEEDED */ :
                          result = activity.hasAttemptLimitExceeded();
                          break;
                      case "timeLimitExceeded" /* TIME_LIMIT_EXCEEDED */ :
                          result = isTimeLimitExceeded(activity, now, getElapsedSeconds);
                          break;
                      case "outsideAvailableTimeRange" /* OUTSIDE_AVAILABLE_TIME_RANGE */ :
                          result = isOutsideAvailableTimeRange(activity, now);
                          break;
                      case "always" /* ALWAYS */ :
                          result = true;
                          break;
                      case "never" /* NEVER */ :
                          result = false;
                          break;
                      default:
                          result = false;
                          break;
                  }
                  if (this._operator === "not" /* NOT */ ) {
                      result = kleeneNot(result);
                  }
                  return result;
              }
          },
          {
              /**
     * toJSON for RuleCondition
     * @return {object}
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      condition: this._condition,
                      operator: this._operator,
                      parameters: Object.fromEntries(this._parameters)
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ], [
          {
              key: "setNowProvider",
              value: /**
     * Allow integrators to override the clock used for time-based rules.
     */ function setNowProvider(now) {
                  if (typeof now === "function") {
                      _RuleCondition._now = now;
                  }
              }
          },
          {
              key: "setElapsedSecondsHook",
              value: /**
     * Allow integrators to set an elapsed seconds hook for time limit calculations
     */ function setElapsedSecondsHook(hook) {
                  _RuleCondition._getElapsedSecondsHook = hook;
              }
          }
      ]);
      return _RuleCondition;
  }(BaseCMI);
  // Optional, overridable provider for current time (LMS may set via SequencingService)
  __publicField$l(_RuleCondition, "_now", function() {
      return /* @__PURE__ */ new Date();
  });
  // Optional, overridable hook for getting elapsed seconds
  __publicField$l(_RuleCondition, "_getElapsedSecondsHook");
  var RuleCondition = _RuleCondition;
  var SequencingRule = /*#__PURE__*/ function(BaseCMI) {
      _inherits$c(SequencingRule, BaseCMI);
      function SequencingRule() {
          var action = arguments.length > 0 && arguments[0] !== void 0 /* SKIP */  ? arguments[0] : "skip", conditionCombination = arguments.length > 1 && arguments[1] !== void 0 /* AND */  ? arguments[1] : "and";
          _class_call_check$o(this, SequencingRule);
          var _this;
          _this = _call_super$c(this, SequencingRule, [
              "sequencingRule"
          ]);
          __publicField$l(_this, "_conditions", []);
          __publicField$l(_this, "_action", "skip" /* SKIP */ );
          __publicField$l(_this, "_conditionCombination", "and" /* AND */ );
          _this._action = action;
          _this._conditionCombination = conditionCombination;
          return _this;
      }
      _create_class$o(SequencingRule, [
          {
              /**
     * Called when the API needs to be reset
     */ key: "reset",
              value: function reset() {
                  this._initialized = false;
                  this._conditions = [];
                  this._action = "skip" /* SKIP */ ;
                  this._conditionCombination = "and" /* AND */ ;
              }
          },
          {
              key: "conditions",
              get: /**
     * Getter for conditions
     * @return {RuleCondition[]}
     */ function get() {
                  return this._conditions;
              }
          },
          {
              /**
     * Add a condition to the rule
     * @param {RuleCondition} condition - The condition to add
     */ key: "addCondition",
              value: function addCondition(condition) {
                  if (!_instanceof$9(condition, RuleCondition)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".conditions", scorm2004_errors.TYPE_MISMATCH);
                  }
                  if (!this._conditions.includes(condition)) {
                      this._conditions.push(condition);
                  }
              }
          },
          {
              /**
     * Remove a condition from the rule
     * @param {RuleCondition} condition - The condition to remove
     * @return {boolean} - True if the condition was removed, false otherwise
     */ key: "removeCondition",
              value: function removeCondition(condition) {
                  if (!_instanceof$9(condition, RuleCondition)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".conditions", scorm2004_errors.TYPE_MISMATCH);
                  }
                  var index = this._conditions.indexOf(condition);
                  if (index !== -1) {
                      this._conditions.splice(index, 1);
                      return true;
                  }
                  return false;
              }
          },
          {
              key: "action",
              get: /**
     * Getter for action
     * @return {RuleActionType}
     */ function get() {
                  return this._action;
              },
              set: /**
     * Setter for action
     * @param {RuleActionType} action
     */ function set(action) {
                  this._action = action;
              }
          },
          {
              key: "conditionCombination",
              get: /**
     * Getter for conditionCombination
     * @return {string | RuleConditionOperator}
     */ function get() {
                  return this._conditionCombination;
              },
              set: /**
     * Setter for conditionCombination
     * @param {string | RuleConditionOperator} conditionCombination
     */ function set(conditionCombination) {
                  this._conditionCombination = conditionCombination;
              }
          },
          {
              /**
     * Evaluate the rule for an activity
     * @param {Activity} activity - The activity to evaluate the rule for
     * @return {boolean} - True if the rule conditions are met, false otherwise
     */ key: "evaluate",
              value: function evaluate(activity, now, getElapsedSeconds) {
                  return combineRuleConditionResults(this._conditions.map(function(condition) {
                      return condition.evaluate(activity, now, getElapsedSeconds);
                  }), this._conditionCombination) === true;
              }
          },
          {
              /**
     * toJSON for SequencingRule
     * @return {object}
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      conditions: this._conditions,
                      action: this._action,
                      conditionCombination: this._conditionCombination
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return SequencingRule;
  }(BaseCMI);
  var SequencingRules = /*#__PURE__*/ function(BaseCMI) {
      _inherits$c(SequencingRules, BaseCMI);
      function SequencingRules() {
          _class_call_check$o(this, SequencingRules);
          var _this;
          _this = _call_super$c(this, SequencingRules, [
              "sequencingRules"
          ]);
          __publicField$l(_this, "_preConditionRules", []);
          __publicField$l(_this, "_exitConditionRules", []);
          __publicField$l(_this, "_postConditionRules", []);
          return _this;
      }
      _create_class$o(SequencingRules, [
          {
              /**
     * Called when the API needs to be reset
     */ key: "reset",
              value: function reset() {
                  this._initialized = false;
                  this._preConditionRules = [];
                  this._exitConditionRules = [];
                  this._postConditionRules = [];
              }
          },
          {
              key: "preConditionRules",
              get: /**
     * Getter for preConditionRules
     * @return {SequencingRule[]}
     */ function get() {
                  return this._preConditionRules;
              }
          },
          {
              /**
     * Add a pre-condition rule
     * @param {SequencingRule} rule - The rule to add
     */ key: "addPreConditionRule",
              value: function addPreConditionRule(rule) {
                  if (!_instanceof$9(rule, SequencingRule)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".preConditionRules", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._preConditionRules.push(rule);
              }
          },
          {
              key: "exitConditionRules",
              get: /**
     * Getter for exitConditionRules
     * @return {SequencingRule[]}
     */ function get() {
                  return this._exitConditionRules;
              }
          },
          {
              /**
     * Add an exit condition rule
     * @param {SequencingRule} rule - The rule to add
     */ key: "addExitConditionRule",
              value: function addExitConditionRule(rule) {
                  if (!_instanceof$9(rule, SequencingRule)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".exitConditionRules", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._exitConditionRules.push(rule);
              }
          },
          {
              key: "postConditionRules",
              get: /**
     * Getter for postConditionRules
     * @return {SequencingRule[]}
     */ function get() {
                  return this._postConditionRules;
              }
          },
          {
              /**
     * Add a post-condition rule
     * @param {SequencingRule} rule - The rule to add
     */ key: "addPostConditionRule",
              value: function addPostConditionRule(rule) {
                  if (!_instanceof$9(rule, SequencingRule)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".postConditionRules", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._postConditionRules.push(rule);
              }
          },
          {
              /**
     * Evaluate pre-condition rules for an activity
     * @param {Activity} activity - The activity to evaluate the rules for
     * @return {RuleActionType | null} - The action to take, or null if no rules are met
     */ key: "evaluatePreConditionRules",
              value: function evaluatePreConditionRules(activity, now, getElapsedSeconds) {
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = this._preConditionRules[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var rule = _step.value;
                          if (rule.evaluate(activity, now, getElapsedSeconds)) {
                              return rule.action;
                          }
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  return null;
              }
          },
          {
              /**
     * Evaluate exit condition rules for an activity
     * @param {Activity} activity - The activity to evaluate the rules for
     * @return {RuleActionType | null} - The action to take, or null if no rules are met
     */ key: "evaluateExitConditionRules",
              value: function evaluateExitConditionRules(activity, now, getElapsedSeconds) {
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = this._exitConditionRules[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var rule = _step.value;
                          if (rule.evaluate(activity, now, getElapsedSeconds)) {
                              return rule.action;
                          }
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  return null;
              }
          },
          {
              /**
     * Evaluate post-condition rules for an activity
     * @param {Activity} activity - The activity to evaluate the rules for
     * @return {RuleActionType | null} - The action to take, or null if no rules are met
     */ key: "evaluatePostConditionRules",
              value: function evaluatePostConditionRules(activity, now, getElapsedSeconds) {
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = this._postConditionRules[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var rule = _step.value;
                          if (rule.evaluate(activity, now, getElapsedSeconds)) {
                              return rule.action;
                          }
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  return null;
              }
          },
          {
              /**
     * toJSON for SequencingRules
     * @return {object}
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      preConditionRules: this._preConditionRules,
                      exitConditionRules: this._exitConditionRules,
                      postConditionRules: this._postConditionRules
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return SequencingRules;
  }(BaseCMI);

  function _assert_this_initialized$b(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$b(_this, derived, args) {
      derived = _get_prototype_of$b(derived);
      return _possible_constructor_return$b(_this, _is_native_reflect_construct$b() ? Reflect.construct(derived, args || [], _get_prototype_of$b(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$n(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$n(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$n(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$n(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get_prototype_of$b(o) {
      _get_prototype_of$b = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$b(o);
  }
  function _inherits$b(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$b(subClass, superClass);
  }
  function _instanceof$8(left, right) {
      "@swc/helpers - instanceof";
      if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
          return !!right[Symbol.hasInstance](left);
      } else return left instanceof right;
  }
  function _is_native_reflect_construct$b() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$b = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$b(self, call) {
      if (call && (_type_of$k(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$b(self);
  }
  function _set_prototype_of$b(o, p) {
      _set_prototype_of$b = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$b(o, p);
  }
  function _type_of$k(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$k = Object.defineProperty;
  var __defNormalProp$k = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$k(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$k = function __publicField(obj, key, value) {
      return __defNormalProp$k(obj, (typeof key === "undefined" ? "undefined" : _type_of$k(key)) !== "symbol" ? key + "" : key, value);
  };
  function normalizeMinimumPercent(minimumPercent) {
      return minimumPercent > 1 ? minimumPercent / 100 : minimumPercent;
  }
  var RollupCondition = /*#__PURE__*/ function(BaseCMI) {
      _inherits$b(RollupCondition, BaseCMI);
      function RollupCondition() {
          var condition = arguments.length > 0 && arguments[0] !== void 0 /* ALWAYS */  ? arguments[0] : "always", parameters = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : /* @__PURE__ */ new Map(), operator = arguments.length > 2 && arguments[2] !== void 0 /* NO_OP */  ? arguments[2] : "noOp";
          _class_call_check$n(this, RollupCondition);
          var _this;
          _this = _call_super$b(this, RollupCondition, [
              "rollupCondition"
          ]);
          __publicField$k(_this, "_condition", "always" /* ALWAYS */ );
          __publicField$k(_this, "_parameters", /* @__PURE__ */ new Map());
          __publicField$k(_this, "_operator", "noOp" /* NO_OP */ );
          _this._condition = condition;
          _this._parameters = parameters;
          _this._operator = operator;
          return _this;
      }
      _create_class$n(RollupCondition, [
          {
              /**
     * Called when the API needs to be reset
     */ key: "reset",
              value: function reset() {
                  this._initialized = false;
              }
          },
          {
              key: "condition",
              get: /**
     * Getter for condition
     * @return {RollupConditionType}
     */ function get() {
                  return this._condition;
              },
              set: /**
     * Setter for condition
     * @param {RollupConditionType} condition
     */ function set(condition) {
                  this._condition = condition;
              }
          },
          {
              key: "parameters",
              get: /**
     * Getter for parameters
     * @return {Map<string, any>}
     */ function get() {
                  return this._parameters;
              },
              set: /**
     * Setter for parameters
     * @param {Map<string, any>} parameters
     */ function set(parameters) {
                  this._parameters = parameters;
              }
          },
          {
              key: "operator",
              get: /**
     * Getter for the condition operator
     * @return {RollupConditionOperator}
     */ function get() {
                  return this._operator;
              },
              set: /**
     * Setter for the condition operator
     * @param {RollupConditionOperator} operator
     */ function set(operator) {
                  this._operator = operator;
              }
          },
          {
              /**
     * Evaluate the condition for an activity
     * @param {Activity} activity - The activity to evaluate the condition for
     * @param {() => Date} [now] - The clock of the evaluating process (time-based conditions)
     * @param {AttemptElapsedSecondsHook | null} [getElapsedSeconds] - Elapsed-time hook (timeLimitExceeded)
     * @return {boolean} - True if the condition is met, false otherwise
     */ key: "evaluate",
              value: function evaluate(activity) {
                  var now = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : function() {
                      return /* @__PURE__ */ new Date();
                  }, getElapsedSeconds = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : null;
                  return this.evaluateThreeValued(activity, now, getElapsedSeconds) === true;
              }
          },
          {
              /**
     * Evaluate without collapsing unknown tracking information to false.
     * @spec SCORM 2004 4th Ed. SN RB.1.4.1
     */ key: "evaluateThreeValued",
              value: function evaluateThreeValued(activity) {
                  var now = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : function() {
                      return /* @__PURE__ */ new Date();
                  }, getElapsedSeconds = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : null;
                  var objectiveInfoAvailable = activity.objectiveInfoAvailableInCurrentParentAttempt !== false;
                  var progressInfoAvailable = activity.progressInfoAvailableInCurrentParentAttempt !== false;
                  var result;
                  switch(this._condition){
                      case "satisfied" /* SATISFIED */ :
                          if (!objectiveInfoAvailable || deferSatisfaction(activity)) {
                              result = "unknown";
                          } else if (activity.objectiveSatisfiedStatusKnown) {
                              result = activity.objectiveSatisfiedStatus === true;
                          } else if (!activity.primaryObjective && activity.successStatus !== SuccessStatus.UNKNOWN) {
                              result = activity.successStatus === SuccessStatus.PASSED;
                          } else {
                              result = "unknown";
                          }
                          break;
                      case "objectiveStatusKnown" /* OBJECTIVE_STATUS_KNOWN */ :
                          result = objectiveInfoAvailable && !deferSatisfaction(activity) && activity.objectiveSatisfiedStatusKnown;
                          break;
                      case "objectiveMeasureKnown" /* OBJECTIVE_MEASURE_KNOWN */ :
                          result = objectiveInfoAvailable && activity.objectiveMeasureStatus;
                          break;
                      case "objectiveMeasureGreaterThan" /* OBJECTIVE_MEASURE_GREATER_THAN */ :
                          {
                              var greaterThanValue = this._parameters.get("threshold") || 0;
                              result = objectiveInfoAvailable && activity.objectiveMeasureStatus ? compareMeasure(activity.objectiveNormalizedMeasure, greaterThanValue) > 0 : "unknown";
                              break;
                          }
                      case "objectiveMeasureLessThan" /* OBJECTIVE_MEASURE_LESS_THAN */ :
                          {
                              var lessThanValue = this._parameters.get("threshold") || 0;
                              result = objectiveInfoAvailable && activity.objectiveMeasureStatus ? compareMeasure(activity.objectiveNormalizedMeasure, lessThanValue) < 0 : "unknown";
                              break;
                          }
                      case "completed" /* COMPLETED */ :
                          result = progressInfoAvailable && !deferCompletion(activity) && isProgressKnown(activity.completionStatus) ? activity.isCompleted : "unknown";
                          break;
                      case "progressKnown" /* PROGRESS_KNOWN */ :
                      case "activityProgressKnown" /* ACTIVITY_PROGRESS_KNOWN */ :
                          result = progressInfoAvailable && !deferCompletion(activity) && isProgressKnown(activity.completionStatus);
                          break;
                      case "attempted" /* ATTEMPTED */ :
                          result = progressInfoAvailable && activity.attemptCount > 0;
                          break;
                      case "attemptLimitExceeded" /* ATTEMPT_LIMIT_EXCEEDED */ :
                          result = activity.hasAttemptLimitExceeded();
                          break;
                      case "timeLimitExceeded" /* TIME_LIMIT_EXCEEDED */ :
                          result = isTimeLimitExceeded(activity, now, getElapsedSeconds);
                          break;
                      case "outsideAvailableTimeRange" /* OUTSIDE_AVAILABLE_TIME_RANGE */ :
                          result = isOutsideAvailableTimeRange(activity, now);
                          break;
                      case "notAttempted" /* NOT_ATTEMPTED */ :
                          result = !progressInfoAvailable || activity.attemptCount === 0;
                          break;
                      case "always" /* ALWAYS */ :
                          result = true;
                          break;
                      default:
                          result = false;
                  }
                  return this._operator === "not" /* NOT */  ? kleeneNot(result) : result;
              }
          },
          {
              /**
     * toJSON for RollupCondition
     * @return {object}
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      condition: this._condition,
                      operator: this._operator,
                      parameters: Object.fromEntries(this._parameters)
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return RollupCondition;
  }(BaseCMI);
  var RollupRule = /*#__PURE__*/ function(BaseCMI) {
      _inherits$b(RollupRule, BaseCMI);
      function RollupRule() {
          var action = arguments.length > 0 && arguments[0] !== void 0 /* SATISFIED */  ? arguments[0] : "satisfied", consideration = arguments.length > 1 && arguments[1] !== void 0 /* ALL */  ? arguments[1] : "all", minimumCount = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : 0, minimumPercent = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : 0, conditionCombination = arguments.length > 4 && arguments[4] !== void 0 /* ANY */  ? arguments[4] : "any";
          _class_call_check$n(this, RollupRule);
          var _this;
          _this = _call_super$b(this, RollupRule, [
              "rollupRule"
          ]);
          __publicField$k(_this, "_conditions", []);
          __publicField$k(_this, "_action", "satisfied" /* SATISFIED */ );
          __publicField$k(_this, "_consideration", "all" /* ALL */ );
          __publicField$k(_this, "_minimumCount", 0);
          __publicField$k(_this, "_minimumPercent", 0);
          __publicField$k(_this, "conditionCombination", "any" /* ANY */ );
          _this._action = action;
          _this._consideration = consideration;
          _this._minimumCount = minimumCount;
          _this._minimumPercent = minimumPercent;
          _this.conditionCombination = conditionCombination;
          return _this;
      }
      _create_class$n(RollupRule, [
          {
              /**
     * Called when the API needs to be reset
     */ key: "reset",
              value: function reset() {
                  this._initialized = false;
                  this._conditions = [];
              }
          },
          {
              key: "conditions",
              get: /**
     * Getter for conditions
     * @return {RollupCondition[]}
     */ function get() {
                  return this._conditions;
              }
          },
          {
              /**
     * Add a condition to the rule
     * @param {RollupCondition} condition - The condition to add
     */ key: "addCondition",
              value: function addCondition(condition) {
                  if (!_instanceof$8(condition, RollupCondition)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".conditions", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._conditions.push(condition);
              }
          },
          {
              /**
     * Remove a condition from the rule
     * @param {RollupCondition} condition - The condition to remove
     * @return {boolean} - True if the condition was removed, false otherwise
     */ key: "removeCondition",
              value: function removeCondition(condition) {
                  var index = this._conditions.indexOf(condition);
                  if (index !== -1) {
                      this._conditions.splice(index, 1);
                      return true;
                  }
                  return false;
              }
          },
          {
              key: "action",
              get: /**
     * Getter for action
     * @return {RollupActionType}
     */ function get() {
                  return this._action;
              },
              set: /**
     * Setter for action
     * @param {RollupActionType} action
     */ function set(action) {
                  this._action = action;
              }
          },
          {
              key: "consideration",
              get: /**
     * Getter for consideration
     * @return {RollupConsiderationType}
     */ function get() {
                  return this._consideration;
              },
              set: /**
     * Setter for consideration
     * @param {RollupConsiderationType} consideration
     */ function set(consideration) {
                  this._consideration = consideration;
              }
          },
          {
              key: "minimumCount",
              get: /**
     * Getter for minimumCount
     * @return {number}
     */ function get() {
                  return this._minimumCount;
              },
              set: /**
     * Setter for minimumCount
     * @param {number} minimumCount
     */ function set(minimumCount) {
                  if (minimumCount >= 0) {
                      this._minimumCount = minimumCount;
                  }
              }
          },
          {
              key: "minimumPercent",
              get: /**
     * Getter for minimumPercent
     * @return {number}
     */ function get() {
                  return this._minimumPercent;
              },
              set: /**
     * Setter for minimumPercent
     * @param {number} minimumPercent
     */ function set(minimumPercent) {
                  if (minimumPercent >= 0 && minimumPercent <= 100) {
                      this._minimumPercent = minimumPercent;
                  }
              }
          },
          {
              /**
     * Evaluate the rule for a set of child activities
     * @param {Activity[]} children - The child activities to evaluate the rule for
     * @param {() => Date} [now] - The clock of the evaluating process (time-based conditions)
     * @param {AttemptElapsedSecondsHook | null} [getElapsedSeconds] - Elapsed-time hook (timeLimitExceeded)
     * @return {boolean} - True if the rule conditions are met, false otherwise
     */ key: "evaluate",
              value: function evaluate(children, now, getElapsedSeconds) {
                  if (children.length === 0) {
                      return false;
                  }
                  var satisfied = 0;
                  var unknown = 0;
                  var combine = this.conditionCombination === "all" /* ALL */  ? kleeneAnd : kleeneOr;
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      var _this, _loop = function() {
                          var child = _step.value;
                          var results = _this._conditions.map(function(condition) {
                              return condition.evaluateThreeValued(child, now, getElapsedSeconds);
                          });
                          var result = results.length === 0 || combine(results);
                          if (result === true) satisfied++;
                          else if (result === "unknown") unknown++;
                      };
                      for(var _iterator = children[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true)_this = this, _loop();
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  var n = children.length;
                  switch(this._consideration){
                      case "all" /* ALL */ :
                          return satisfied === n;
                      case "any" /* ANY */ :
                          return satisfied > 0;
                      case "none" /* NONE */ :
                          return satisfied === 0 && unknown === 0;
                      case "atLeastCount" /* AT_LEAST_COUNT */ :
                          return unknown < n && satisfied >= this._minimumCount;
                      case "atLeastPercent" /* AT_LEAST_PERCENT */ :
                          return unknown < n && satisfied / n >= normalizeMinimumPercent(this._minimumPercent);
                      default:
                          return false;
                  }
              }
          },
          {
              /**
     * toJSON for RollupRule
     * @return {object}
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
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
      ]);
      return RollupRule;
  }(BaseCMI);
  var RollupRules = /*#__PURE__*/ function(BaseCMI) {
      _inherits$b(RollupRules, BaseCMI);
      function RollupRules() {
          _class_call_check$n(this, RollupRules);
          var _this;
          _this = _call_super$b(this, RollupRules, [
              "rollupRules"
          ]);
          __publicField$k(_this, "_rules", []);
          return _this;
      }
      _create_class$n(RollupRules, [
          {
              /**
     * Called when the API needs to be reset
     */ key: "reset",
              value: function reset() {
                  this._initialized = false;
                  this._rules = [];
              }
          },
          {
              key: "rules",
              get: /**
     * Getter for rules
     * @return {RollupRule[]}
     */ function get() {
                  return this._rules;
              }
          },
          {
              /**
     * Add a rule
     * @param {RollupRule} rule - The rule to add
     */ key: "addRule",
              value: function addRule(rule) {
                  if (!_instanceof$8(rule, RollupRule)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".rules", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._rules.push(rule);
              }
          },
          {
              /**
     * Remove a rule
     * @param {RollupRule} rule - The rule to remove
     * @return {boolean} - True if the rule was removed, false otherwise
     */ key: "removeRule",
              value: function removeRule(rule) {
                  var index = this._rules.indexOf(rule);
                  if (index !== -1) {
                      this._rules.splice(index, 1);
                      return true;
                  }
                  return false;
              }
          },
          {
              /**
     * Process rollup for an activity
     * @param {Activity} activity - The activity to process rollup for
     */ key: "processRollup",
              value: function processRollup(activity) {
                  if (!activity || activity.children.length === 0) {
                      return;
                  }
                  var children = activity.getAvailableChildren();
                  var completionRollup = false;
                  var successRollup = false;
                  if (activity.sequencingControls.rollupObjectiveSatisfied) {
                      var measureRollupResult = this._objectiveRollupUsingMeasure(activity, children);
                      if (measureRollupResult !== null) {
                          successRollup = true;
                      }
                  }
                  if (!successRollup) {
                      var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                      try {
                          for(var _iterator = this._rules[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                              var rule = _step.value;
                              if (rule.evaluate(children)) {
                                  switch(rule.action){
                                      case "satisfied" /* SATISFIED */ :
                                          activity.successStatus = SuccessStatus.PASSED;
                                          successRollup = true;
                                          break;
                                      case "notSatisfied" /* NOT_SATISFIED */ :
                                          activity.successStatus = SuccessStatus.FAILED;
                                          successRollup = true;
                                          break;
                                      case "completed" /* COMPLETED */ :
                                          activity.completionStatus = CompletionStatus.COMPLETED;
                                          activity.isCompleted = true;
                                          completionRollup = true;
                                          break;
                                      case "incomplete" /* INCOMPLETE */ :
                                          activity.completionStatus = CompletionStatus.INCOMPLETE;
                                          activity.isCompleted = false;
                                          completionRollup = true;
                                          break;
                                  }
                              }
                          }
                      } catch (err) {
                          _didIteratorError = true;
                          _iteratorError = err;
                      } finally{
                          try {
                              if (!_iteratorNormalCompletion && _iterator.return != null) {
                                  _iterator.return();
                              }
                          } finally{
                              if (_didIteratorError) {
                                  throw _iteratorError;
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
          },
          {
              /**
     * Default completion rollup
     * @param {Activity} activity - The activity to process rollup for
     * @param {Activity[]} children - The child activities
     * @private
     */ key: "_defaultCompletionRollup",
              value: function _defaultCompletionRollup(activity, children) {
                  var allCompleted = children.every(function(child) {
                      return !deferCompletion(child) && child.isCompleted;
                  });
                  if (allCompleted) {
                      activity.completionStatus = CompletionStatus.COMPLETED;
                      activity.isCompleted = true;
                  } else {
                      var anyIncomplete = children.some(function(child) {
                          return !deferCompletion(child) && child.completionStatus === CompletionStatus.INCOMPLETE;
                      });
                      if (anyIncomplete) {
                          activity.completionStatus = CompletionStatus.INCOMPLETE;
                          activity.isCompleted = false;
                      }
                  }
              }
          },
          {
              /**
     * Objective Rollup Using Measure Process (RB.1.2.a)
     * @param {Activity} activity - The activity to process rollup for
     * @param {Activity[]} children - The child activities
     * @return {boolean | null} - True if satisfied, false if not satisfied, null if measure rollup not applicable
     * @private
     */ key: "_objectiveRollupUsingMeasure",
              value: function _objectiveRollupUsingMeasure(activity, children) {
                  var _activity_primaryObjective;
                  if (!((_activity_primaryObjective = activity.primaryObjective) === null || _activity_primaryObjective === void 0 ? void 0 : _activity_primaryObjective.satisfiedByMeasure) || activity.scaledPassingScore === null) {
                      return null;
                  }
                  var objectiveMeasureWeight = activity.sequencingControls.objectiveMeasureWeight;
                  if (objectiveMeasureWeight <= 0) {
                      return null;
                  }
                  var totalWeight = 0;
                  var weightedSum = 0;
                  var hasValidMeasures = false;
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = children[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var child = _step.value;
                          if (!child.sequencingControls.rollupObjectiveSatisfied) {
                              continue;
                          }
                          if (child.objectiveMeasureStatus && child.objectiveMeasureStatus === true) {
                              var childWeight = child.sequencingControls.objectiveMeasureWeight;
                              if (childWeight > 0) {
                                  weightedSum += child.objectiveNormalizedMeasure * childWeight;
                                  totalWeight += childWeight;
                                  hasValidMeasures = true;
                              }
                          }
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  if (!hasValidMeasures || totalWeight === 0) {
                      return null;
                  }
                  var normalizedMeasure = weightedSum / totalWeight;
                  activity.objectiveNormalizedMeasure = normalizedMeasure;
                  activity.objectiveMeasureStatus = true;
                  if (compareMeasure(normalizedMeasure, activity.scaledPassingScore) >= 0) {
                      activity.successStatus = SuccessStatus.PASSED;
                      activity.objectiveSatisfiedStatus = true;
                      return true;
                  } else {
                      activity.successStatus = SuccessStatus.FAILED;
                      activity.objectiveSatisfiedStatus = false;
                      return false;
                  }
              }
          },
          {
              /**
     * Default success rollup
     * @param {Activity} activity - The activity to process rollup for
     * @param {Activity[]} children - The child activities
     * @private
     */ key: "_defaultSuccessRollup",
              value: function _defaultSuccessRollup(activity, children) {
                  var allSatisfied = children.every(function(child) {
                      return !deferSatisfaction(child) && child.successStatus === SuccessStatus.PASSED;
                  });
                  if (allSatisfied) {
                      activity.successStatus = SuccessStatus.PASSED;
                  } else {
                      var anyNotSatisfied = children.some(function(child) {
                          return !deferSatisfaction(child) && child.successStatus === SuccessStatus.FAILED;
                      });
                      if (anyNotSatisfied) {
                          activity.successStatus = SuccessStatus.FAILED;
                      }
                  }
              }
          },
          {
              /**
     * toJSON for RollupRules
     * @return {object}
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      rules: this._rules
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return RollupRules;
  }(BaseCMI);

  function _array_like_to_array$6(arr, len) {
      if (len == null || len > arr.length) len = arr.length;
      for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
      return arr2;
  }
  function _array_without_holes$4(arr) {
      if (Array.isArray(arr)) return _array_like_to_array$6(arr);
  }
  function _assert_this_initialized$a(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$a(_this, derived, args) {
      derived = _get_prototype_of$a(derived);
      return _possible_constructor_return$a(_this, _is_native_reflect_construct$a() ? Reflect.construct(derived, args || [], _get_prototype_of$a(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$m(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$m(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$m(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$m(Constructor.prototype, protoProps);
      if (staticProps) _defineProperties$m(Constructor, staticProps);
      return Constructor;
  }
  function _define_property$6(obj, key, value) {
      if (key in obj) {
          Object.defineProperty(obj, key, {
              value: value,
              enumerable: true,
              configurable: true,
              writable: true
          });
      } else obj[key] = value;
      return obj;
  }
  function _get$5(target, property, receiver) {
      if (typeof Reflect !== "undefined" && Reflect.get) _get$5 = Reflect.get;
      else {
          _get$5 = function get(target, property, receiver) {
              var base = _super_prop_base$5(target, property);
              if (!base) return;
              var desc = Object.getOwnPropertyDescriptor(base, property);
              if (desc.get) return desc.get.call(receiver || target);
              return desc.value;
          };
      }
      return _get$5(target, property, receiver || target);
  }
  function _get_prototype_of$a(o) {
      _get_prototype_of$a = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$a(o);
  }
  function _inherits$a(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$a(subClass, superClass);
  }
  function _instanceof$7(left, right) {
      "@swc/helpers - instanceof";
      if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
          return !!right[Symbol.hasInstance](left);
      } else return left instanceof right;
  }
  function _is_native_reflect_construct$a() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$a = function() {
          return !!result;
      })();
  }
  function _iterable_to_array$4(iter) {
      if (typeof Symbol !== "undefined" && iter[Symbol.iterator] != null || iter["@@iterator"] != null) {
          return Array.from(iter);
      }
  }
  function _non_iterable_spread$4() {
      throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _object_spread$6(target) {
      for(var i = 1; i < arguments.length; i++){
          var source = arguments[i] != null ? arguments[i] : {};
          var ownKeys = Object.keys(source);
          if (typeof Object.getOwnPropertySymbols === "function") {
              ownKeys = ownKeys.concat(Object.getOwnPropertySymbols(source).filter(function(sym) {
                  return Object.getOwnPropertyDescriptor(source, sym).enumerable;
              }));
          }
          ownKeys.forEach(function(key) {
              _define_property$6(target, key, source[key]);
          });
      }
      return target;
  }
  function ownKeys$4(object, enumerableOnly) {
      var keys = Object.keys(object);
      if (Object.getOwnPropertySymbols) {
          var symbols = Object.getOwnPropertySymbols(object);
          keys.push.apply(keys, symbols);
      }
      return keys;
  }
  function _object_spread_props$4(target, source) {
      source = source != null ? source : {};
      if (Object.getOwnPropertyDescriptors) Object.defineProperties(target, Object.getOwnPropertyDescriptors(source));
      else {
          ownKeys$4(Object(source)).forEach(function(key) {
              Object.defineProperty(target, key, Object.getOwnPropertyDescriptor(source, key));
          });
      }
      return target;
  }
  function _possible_constructor_return$a(self, call) {
      if (call && (_type_of$j(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$a(self);
  }
  function _set_prototype_of$a(o, p) {
      _set_prototype_of$a = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$a(o, p);
  }
  function _super_prop_base$5(object, property) {
      while(!Object.prototype.hasOwnProperty.call(object, property)){
          object = _get_prototype_of$a(object);
          if (object === null) break;
      }
      return object;
  }
  function _to_consumable_array$4(arr) {
      return _array_without_holes$4(arr) || _iterable_to_array$4(arr) || _unsupported_iterable_to_array$6(arr) || _non_iterable_spread$4();
  }
  function _type_of$j(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  function _unsupported_iterable_to_array$6(o, minLen) {
      if (!o) return;
      if (typeof o === "string") return _array_like_to_array$6(o, minLen);
      var n = Object.prototype.toString.call(o).slice(8, -1);
      if (n === "Object" && o.constructor) n = o.constructor.name;
      if (n === "Map" || n === "Set") return Array.from(o);
      if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array$6(o, minLen);
  }
  var __defProp$j = Object.defineProperty;
  var __defNormalProp$j = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$j(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$j = function __publicField(obj, key, value) {
      return __defNormalProp$j(obj, (typeof key === "undefined" ? "undefined" : _type_of$j(key)) !== "symbol" ? key + "" : key, value);
  };
  var ActivityObjective = /*#__PURE__*/ function() {
      function ActivityObjective(id) {
          var options = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
          _class_call_check$m(this, ActivityObjective);
          var _options_description, _options_satisfiedByMeasure, _options_minNormalizedMeasure, _options_isPrimary;
          __publicField$j(this, "_id");
          __publicField$j(this, "_description");
          __publicField$j(this, "_satisfiedByMeasure");
          __publicField$j(this, "_minNormalizedMeasure");
          __publicField$j(this, "_mapInfo");
          __publicField$j(this, "_isPrimary");
          __publicField$j(this, "_satisfiedStatus", false);
          __publicField$j(this, "_satisfiedStatusKnown", false);
          // Note: measureStatus has no dirty flag because it is not synchronized to global
          // objectives. It serves as a validity gate for other synced properties.
          __publicField$j(this, "_measureStatus", false);
          __publicField$j(this, "_normalizedMeasure", 0);
          __publicField$j(this, "_rawScore", "");
          __publicField$j(this, "_rawScoreKnown", false);
          __publicField$j(this, "_minScore", "");
          __publicField$j(this, "_minScoreKnown", false);
          __publicField$j(this, "_maxScore", "");
          __publicField$j(this, "_maxScoreKnown", false);
          __publicField$j(this, "_progressMeasure", 0);
          __publicField$j(this, "_progressMeasureStatus", false);
          __publicField$j(this, "_completionStatus", CompletionStatus.UNKNOWN);
          __publicField$j(this, "_progressStatus", false);
          // SN 4.2.1.7: an unknown shared value invalidates only a previous read copy.
          __publicField$j(this, "_mappedSatisfaction", false);
          __publicField$j(this, "_sharedSatisfactionWithdrawn", false);
          __publicField$j(this, "_mappedMeasure", false);
          __publicField$j(this, "_mappedProgress", false);
          // Dirty flags for tracking which properties have been modified locally
          __publicField$j(this, "_satisfiedStatusDirty", false);
          __publicField$j(this, "_normalizedMeasureDirty", false);
          __publicField$j(this, "_completionStatusDirty", false);
          __publicField$j(this, "_progressMeasureDirty", false);
          __publicField$j(this, "_rawScoreDirty", false);
          __publicField$j(this, "_minScoreDirty", false);
          __publicField$j(this, "_maxScoreDirty", false);
          this._id = id;
          this._description = (_options_description = options.description) !== null && _options_description !== void 0 ? _options_description : null;
          this._satisfiedByMeasure = (_options_satisfiedByMeasure = options.satisfiedByMeasure) !== null && _options_satisfiedByMeasure !== void 0 ? _options_satisfiedByMeasure : false;
          this._minNormalizedMeasure = (_options_minNormalizedMeasure = options.minNormalizedMeasure) !== null && _options_minNormalizedMeasure !== void 0 ? _options_minNormalizedMeasure : null;
          this._mapInfo = options.mapInfo ? _to_consumable_array$4(options.mapInfo) : [];
          this._isPrimary = (_options_isPrimary = options.isPrimary) !== null && _options_isPrimary !== void 0 ? _options_isPrimary : false;
      }
      _create_class$m(ActivityObjective, [
          {
              key: "id",
              get: function get() {
                  return this._id;
              }
          },
          {
              key: "description",
              get: function get() {
                  return this._description;
              }
          },
          {
              key: "satisfiedByMeasure",
              get: function get() {
                  return this._satisfiedByMeasure;
              },
              set: function set(value) {
                  this._satisfiedByMeasure = value;
              }
          },
          {
              key: "minNormalizedMeasure",
              get: function get() {
                  return this._minNormalizedMeasure;
              },
              set: function set(value) {
                  this._minNormalizedMeasure = value;
              }
          },
          {
              key: "mapInfo",
              get: function get() {
                  return this._mapInfo;
              },
              set: function set(mapInfo) {
                  this._mapInfo = _to_consumable_array$4(mapInfo);
              }
          },
          {
              key: "isPrimary",
              get: function get() {
                  return this._isPrimary;
              },
              set: function set(value) {
                  this._isPrimary = value;
              }
          },
          {
              key: "satisfiedStatus",
              get: function get() {
                  return this._satisfiedStatus;
              },
              set: function set(value) {
                  if (this._satisfiedStatus !== value) {
                      this._mappedSatisfaction = false;
                      this._satisfiedStatus = value;
                      this._satisfiedStatusDirty = true;
                      this._satisfiedStatusKnown = true;
                      this._progressStatus = true;
                  }
              }
          },
          {
              key: "satisfiedStatusKnown",
              get: function get() {
                  return this._satisfiedStatusKnown;
              },
              set: function set(value) {
                  if (this._satisfiedStatusKnown !== value) this._mappedSatisfaction = false;
                  this._satisfiedStatusKnown = value;
              }
          },
          {
              key: "sharedSatisfactionWithdrawn",
              get: /** Another activity set the shared status this objective was showing back to unknown. */ function get() {
                  return this._sharedSatisfactionWithdrawn;
              },
              set: function set(value) {
                  this._sharedSatisfactionWithdrawn = value;
              }
          },
          {
              key: "measureStatus",
              get: function get() {
                  return this._measureStatus;
              },
              set: function set(value) {
                  if (this._measureStatus !== value) this._mappedMeasure = false;
                  this._measureStatus = value;
              }
          },
          {
              key: "normalizedMeasure",
              get: function get() {
                  return this._normalizedMeasure;
              },
              set: function set(value) {
                  if (this._normalizedMeasure !== value) {
                      this._mappedMeasure = false;
                      this._normalizedMeasure = value;
                      this._normalizedMeasureDirty = true;
                  }
              }
          },
          {
              key: "rawScore",
              get: /**
     * Return the known raw score value held for ADLSEQ objective score mapping.
     *
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw score mapInfo
     */ function get() {
                  return this._rawScore;
              },
              set: /**
     * Store the RTE raw score associated with this objective.
     *
     * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - raw score mapInfo
     */ function set(value) {
                  if (this._rawScore !== value) {
                      this._rawScore = value;
                      this._rawScoreDirty = true;
                  }
                  this._rawScoreKnown = value !== "";
              }
          },
          {
              key: "rawScoreKnown",
              get: /**
     * Return whether this objective's raw score is known.
     *
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw score known state
     */ function get() {
                  return this._rawScoreKnown;
              },
              set: /**
     * Set whether this objective's raw score is known.
     *
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw score known state
     */ function set(value) {
                  this._rawScoreKnown = value;
              }
          },
          {
              key: "minScore",
              get: /**
     * Return the known minimum score value held for ADLSEQ objective score mapping.
     *
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - min score mapInfo
     */ function get() {
                  return this._minScore;
              },
              set: /**
     * Store the RTE minimum score associated with this objective.
     *
     * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - min score mapInfo
     */ function set(value) {
                  if (this._minScore !== value) {
                      this._minScore = value;
                      this._minScoreDirty = true;
                  }
                  this._minScoreKnown = value !== "";
              }
          },
          {
              key: "minScoreKnown",
              get: /**
     * Return whether this objective's minimum score is known.
     *
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - min score known state
     */ function get() {
                  return this._minScoreKnown;
              },
              set: /**
     * Set whether this objective's minimum score is known.
     *
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - min score known state
     */ function set(value) {
                  this._minScoreKnown = value;
              }
          },
          {
              key: "maxScore",
              get: /**
     * Return the known maximum score value held for ADLSEQ objective score mapping.
     *
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - max score mapInfo
     */ function get() {
                  return this._maxScore;
              },
              set: /**
     * Store the RTE maximum score associated with this objective.
     *
     * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - max score mapInfo
     */ function set(value) {
                  if (this._maxScore !== value) {
                      this._maxScore = value;
                      this._maxScoreDirty = true;
                  }
                  this._maxScoreKnown = value !== "";
              }
          },
          {
              key: "maxScoreKnown",
              get: /**
     * Return whether this objective's maximum score is known.
     *
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - max score known state
     */ function get() {
                  return this._maxScoreKnown;
              },
              set: /**
     * Set whether this objective's maximum score is known.
     *
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - max score known state
     */ function set(value) {
                  this._maxScoreKnown = value;
              }
          },
          {
              key: "progressMeasure",
              get: function get() {
                  return this._progressMeasure;
              },
              set: function set(value) {
                  if (this._progressMeasure !== value) {
                      this._mappedProgress = false;
                      this._progressMeasure = value;
                      this._progressMeasureDirty = true;
                  }
              }
          },
          {
              key: "progressMeasureStatus",
              get: function get() {
                  return this._progressMeasureStatus;
              },
              set: function set(value) {
                  if (this._progressMeasureStatus !== value) this._mappedProgress = false;
                  this._progressMeasureStatus = value;
              }
          },
          {
              key: "completionStatus",
              get: function get() {
                  return this._completionStatus;
              },
              set: function set(value) {
                  if (this._completionStatus !== value) {
                      this._completionStatus = value;
                      this._completionStatusDirty = true;
                  }
              }
          },
          {
              key: "progressStatus",
              get: function get() {
                  return this._progressStatus;
              },
              set: function set(value) {
                  this._progressStatus = value;
              }
          },
          {
              /**
     * Report whether a local objective field has changed since the last global write.
     *
     * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - write maps use known local objective data
     */ key: "isDirty",
              value: function isDirty(property) {
                  switch(property){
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
          },
          {
              /**
     * Clear a local objective dirty flag after a successful global write.
     *
     * @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension - write maps update global objective state
     */ key: "clearDirty",
              value: function clearDirty(property) {
                  switch(property){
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
          },
          {
              /**
     * Clear all write-map dirty flags for this objective.
     *
     * @spec SCORM 2004 4th Ed. SN 3.10.3 - objective mapInfo writes are field-specific
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score mapInfo writes are field-specific
     */ key: "clearAllDirty",
              value: function clearAllDirty() {
                  this._satisfiedStatusDirty = false;
                  this._normalizedMeasureDirty = false;
                  this._completionStatusDirty = false;
                  this._progressMeasureDirty = false;
                  this._rawScoreDirty = false;
                  this._minScoreDirty = false;
                  this._maxScoreDirty = false;
              }
          },
          {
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
     */ key: "initializeFromCMI",
              value: function initializeFromCMI(satisfiedStatus, normalizedMeasure, measureStatus) {
                  var wroteStatus = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : true, wroteMeasure = arguments.length > 4 && arguments[4] !== void 0 ? arguments[4] : true;
                  if (wroteStatus) this._mappedSatisfaction = false;
                  if (wroteMeasure) this._mappedMeasure = false;
                  this._satisfiedStatus = satisfiedStatus;
                  if (wroteStatus) this._satisfiedStatusDirty = true;
                  this._normalizedMeasure = normalizedMeasure;
                  if (wroteMeasure) this._normalizedMeasureDirty = true;
                  this._measureStatus = measureStatus;
              }
          },
          {
              // A local result can equal the last shared value.
              key: "markLocal",
              value: function markLocal(field) {
                  if (field === "completionStatus") this._completionStatusDirty = true;
                  if (field === "satisfiedStatus") this._mappedSatisfaction = false;
                  if (field === "normalizedMeasure") this._mappedMeasure = false;
                  if (field === "progressMeasure") {
                      this._mappedProgress = false;
                      this._progressMeasureDirty = true;
                  }
              }
          },
          {
              /**
     * Record a content-written unknown satisfied status for objective-map transfer.
     *
     * @spec SCORM 2004 4th Ed. RTE 4.2.17 / SN 3.10.3 - Objective Progress
     *   Status is independent from Objective Measure Status, and a mapped unknown
     *   satisfaction value replaces a previously known value.
     */ key: "initializeUnknownSatisfiedStatusFromCMI",
              value: function initializeUnknownSatisfiedStatusFromCMI() {
                  this._mappedSatisfaction = false;
                  this._satisfiedStatus = false;
                  this._satisfiedStatusKnown = false;
                  this._progressStatus = false;
                  this._satisfiedStatusDirty = true;
              }
          },
          {
              /**
     * Record a content-written unknown completion status for objective-map transfer.
     *
     * A fresh attempt's local objective is already unknown, so the normal setter
     * cannot distinguish that default from content explicitly clearing a known
     * read-mapped value exposed through the RTE.
     *
     * @spec SCORM 2004 4th Ed. RTE 4.2.17 / SN 3.10.3 - an explicit
     *   objective completion status of unknown replaces mapped global state.
     */ key: "initializeUnknownCompletionStatusFromCMI",
              value: function initializeUnknownCompletionStatusFromCMI() {
                  this._completionStatus = CompletionStatus.UNKNOWN;
                  this._completionStatusDirty = true;
              }
          },
          {
              /**
     * Initialize raw/min/max objective score values from RTE data transfer.
     *
     * @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - objective score transfer
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score mapInfo writes
     */ key: "initializeScoreFromCMI",
              value: function initializeScoreFromCMI(score) {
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
          },
          {
              /**
     * Apply read-mapped global objective state without marking the values dirty.
     *
     * @spec SCORM 2004 4th Ed. SN 3.10.3 - read maps provide access to global objective state
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score read maps are access-only
     */ key: "applyReadMappedState",
              value: function applyReadMappedState(state) {
                  if (state.satisfiedStatus !== void 0) {
                      this._mappedSatisfaction = true;
                      this._satisfiedStatus = state.satisfiedStatus;
                      this._satisfiedStatusKnown = true;
                      this._progressStatus = true;
                  } else if (this._satisfiedByMeasure ? state.normalizedMeasureKnown === false && this._mappedMeasure : state.satisfiedStatusKnown === false && this._mappedSatisfaction) {
                      this._sharedSatisfactionWithdrawn = !this._satisfiedByMeasure;
                      this._mappedSatisfaction = false;
                      this._satisfiedStatus = false;
                      this._satisfiedStatusKnown = false;
                      this._progressStatus = false;
                  }
                  if (state.normalizedMeasure !== void 0) {
                      this._mappedMeasure = true;
                      this._normalizedMeasure = state.normalizedMeasure;
                      this._measureStatus = true;
                  } else if (state.normalizedMeasureKnown === false && this._mappedMeasure) {
                      this._mappedMeasure = false;
                      this._normalizedMeasure = 0;
                      this._measureStatus = false;
                  }
                  if (state.completionStatus !== void 0) {
                      this._completionStatus = state.completionStatus;
                  }
                  if (state.progressMeasure !== void 0) {
                      this._mappedProgress = true;
                      this._progressMeasure = state.progressMeasure;
                      this._progressMeasureStatus = true;
                  } else if (state.progressMeasureKnown === false && this._mappedProgress) {
                      this._mappedProgress = false;
                      this._progressMeasure = 0;
                      this._progressMeasureStatus = false;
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
          },
          {
              /**
     * Reset local objective state for a fresh activity attempt.
     *
     * @spec SCORM 2004 4th Ed. SN 3.10 Objective Description - unknown objective state before tracking data exists
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score map fields are unknown until transferred or read
     */ key: "resetState",
              value: function resetState() {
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
          },
          {
              /**
     * Copy primary activity objective state back into the primary objective model.
     *
     * @spec SCORM 2004 4th Ed. RTE-to-SN Data Transfer - primary objective state is available to sequencing
     */ key: "updateFromActivity",
              value: function updateFromActivity(activity) {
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
                      this._completionStatus = activity.completionStatus;
                      if (activity.completionStatus !== "not attempted") this._completionStatusDirty = true;
                  }
              }
          },
          {
              /**
     * Apply primary objective state to the owning activity for sequencing rules and rollup.
     *
     * @spec SCORM 2004 4th Ed. SN 3.10 Objective Description - primary objective contributes activity state
     */ key: "applyToActivity",
              value: function applyToActivity(activity) {
                  if (!this._isPrimary) {
                      return;
                  }
                  activity.setPrimaryObjectiveState(this._satisfiedStatus, this._measureStatus, this._normalizedMeasure, this._progressMeasure, this._progressMeasureStatus, this._completionStatus, this._progressStatus || this._satisfiedStatusKnown);
              }
          }
      ]);
      return ActivityObjective;
  }();
  var Activity = /*#__PURE__*/ function(BaseCMI) {
      _inherits$a(Activity, BaseCMI);
      function Activity() {
          var id = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : "", title = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : "";
          _class_call_check$m(this, Activity);
          var _this;
          _this = _call_super$a(this, Activity, [
              "activity"
          ]);
          __publicField$j(_this, "_id", "");
          __publicField$j(_this, "_title", "");
          __publicField$j(_this, "_children", []);
          __publicField$j(_this, "_parent", null);
          __publicField$j(_this, "_isVisible", true);
          __publicField$j(_this, "_isActive", false);
          __publicField$j(_this, "_isSuspended", false);
          // Transient delivery context. This is deliberately excluded from persisted activity state.
          __publicField$j(_this, "_deliveryWasResumed", false);
          __publicField$j(_this, "_statusHeldBack", false);
          __publicField$j(_this, "_isCompleted", false);
          __publicField$j(_this, "_completionStatus", CompletionStatus.UNKNOWN);
          __publicField$j(_this, "_successStatus", SuccessStatus.UNKNOWN);
          __publicField$j(_this, "_attemptCount", 0);
          __publicField$j(_this, "_objectiveInfoAvailableInCurrentParentAttempt", true);
          __publicField$j(_this, "_progressInfoAvailableInCurrentParentAttempt", true);
          __publicField$j(_this, "_attemptCompletionAmount", 0);
          __publicField$j(_this, "_attemptAbsoluteDuration", "PT0H0M0S");
          __publicField$j(_this, "_attemptExperiencedDuration", "PT0H0M0S");
          __publicField$j(_this, "_activityAbsoluteDuration", "PT0H0M0S");
          __publicField$j(_this, "_activityExperiencedDuration", "PT0H0M0S");
          // Duration tracking fields (separate from limits) - actual calculated values
          __publicField$j(_this, "_attemptAbsoluteDurationValue", "PT0H0M0S");
          __publicField$j(_this, "_attemptExperiencedDurationValue", "PT0H0M0S");
          __publicField$j(_this, "_activityAbsoluteDurationValue", "PT0H0M0S");
          __publicField$j(_this, "_activityExperiencedDurationValue", "PT0H0M0S");
          // Timestamp tracking for duration calculation
          __publicField$j(_this, "_activityStartTimestampUtc", null);
          __publicField$j(_this, "_attemptStartTimestampUtc", null);
          __publicField$j(_this, "_activityEndedDate", null);
          __publicField$j(_this, "_objectiveSatisfiedStatus", false);
          __publicField$j(_this, "_objectiveSatisfiedStatusKnown", false);
          __publicField$j(_this, "_objectiveMeasureStatus", false);
          __publicField$j(_this, "_objectiveNormalizedMeasure", 0);
          __publicField$j(_this, "_scaledPassingScore", 1);
          // SCORM default minimum normalized measure
          // Dirty flags for tracking which activity-level objective properties have been modified locally
          __publicField$j(_this, "_objectiveSatisfiedStatusDirty", false);
          __publicField$j(_this, "_objectiveNormalizedMeasureDirty", false);
          __publicField$j(_this, "_objectiveMeasureStatusDirty", false);
          __publicField$j(_this, "_progressMeasure", 0);
          __publicField$j(_this, "_progressMeasureStatus", false);
          __publicField$j(_this, "_location", "");
          __publicField$j(_this, "_attemptAbsoluteStartTime", "");
          __publicField$j(_this, "_learnerPrefs", null);
          __publicField$j(_this, "_activityAttemptActive", false);
          __publicField$j(_this, "_isHiddenFromChoice", false);
          __publicField$j(_this, "_isAvailable", true);
          // The LMS settings, kept apart from the flags that selection changes.
          __publicField$j(_this, "configuredAvailable", true);
          __publicField$j(_this, "configuredHidden", false);
          __publicField$j(_this, "_hideLmsUi", []);
          __publicField$j(_this, "_auxiliaryResources", []);
          __publicField$j(_this, "_sharedDataMaps", []);
          __publicField$j(_this, "_attemptLimit", null);
          __publicField$j(_this, "_attemptAbsoluteDurationLimit", null);
          __publicField$j(_this, "_activityAbsoluteDurationLimit", null);
          __publicField$j(_this, "_timeLimitAction", null);
          __publicField$j(_this, "_timeLimitDuration", null);
          __publicField$j(_this, "_beginTimeLimit", null);
          __publicField$j(_this, "_endTimeLimit", null);
          __publicField$j(_this, "_launchData", "");
          __publicField$j(_this, "_credit", "credit");
          __publicField$j(_this, "_maxTimeAllowed", "");
          __publicField$j(_this, "_completionThreshold", "");
          __publicField$j(_this, "_sequencingControls");
          __publicField$j(_this, "_sequencingRules");
          __publicField$j(_this, "_rollupRules");
          __publicField$j(_this, "_processedChildren", null);
          __publicField$j(_this, "_isNewAttempt", false);
          __publicField$j(_this, "_primaryObjective", null);
          __publicField$j(_this, "_objectives", []);
          __publicField$j(_this, "_rollupConsiderations", {
              requiredForSatisfied: "always",
              requiredForNotSatisfied: "always",
              requiredForCompleted: "always",
              requiredForIncomplete: "always",
              measureSatisfactionIfActive: true
          });
          __publicField$j(_this, "_wasSkipped", false);
          __publicField$j(_this, "_attemptProgressStatus", false);
          __publicField$j(_this, "_wasAutoCompleted", false);
          __publicField$j(_this, "_wasAutoSatisfied", false);
          __publicField$j(_this, "_completedByMeasure", false);
          __publicField$j(_this, "_minProgressMeasure", 1);
          __publicField$j(_this, "_progressWeight", 1);
          __publicField$j(_this, "_attemptCompletionAmountStatus", false);
          _this._id = id;
          _this._title = title;
          _this._sequencingControls = new SequencingControls();
          _this._sequencingRules = new SequencingRules();
          _this._rollupRules = new RollupRules();
          _this._primaryObjective = null;
          _this._objectives = [];
          return _this;
      }
      _create_class$m(Activity, [
          {
              /**
     * Called when the API has been initialized after the CMI has been created
     */ key: "initialize",
              value: function initialize() {
                  _get$5(_get_prototype_of$a(Activity.prototype), "initialize", this).call(this);
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = this._children[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var child = _step.value;
                          child.initialize();
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
              }
          },
          {
              /**
     * Called when the API needs to be reset
     */ key: "reset",
              value: function reset() {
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
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = this._objectives[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var objective = _step.value;
                          objective.resetState();
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  var _iteratorNormalCompletion1 = true, _didIteratorError1 = false, _iteratorError1 = undefined;
                  try {
                      for(var _iterator1 = this._children[Symbol.iterator](), _step1; !(_iteratorNormalCompletion1 = (_step1 = _iterator1.next()).done); _iteratorNormalCompletion1 = true){
                          var child = _step1.value;
                          child.reset();
                      }
                  } catch (err) {
                      _didIteratorError1 = true;
                      _iteratorError1 = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion1 && _iterator1.return != null) {
                              _iterator1.return();
                          }
                      } finally{
                          if (_didIteratorError1) {
                              throw _iteratorError1;
                          }
                      }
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
          },
          {
              key: "id",
              get: /**
     * Getter for id
     * @return {string}
     */ function get() {
                  return this._id;
              },
              set: /**
     * Setter for id
     * @param {string} id
     */ function set(id) {
                  if (check2004ValidFormat(this._cmi_element + ".id", id, scorm2004_regex.CMILongIdentifier)) {
                      this._id = id;
                  }
              }
          },
          {
              key: "title",
              get: /**
     * Getter for title
     * @return {string}
     */ function get() {
                  return this._title;
              },
              set: /**
     * Setter for title
     * @param {string} title
     */ function set(title) {
                  if (check2004ValidFormat(this._cmi_element + ".title", title, scorm2004_regex.CMILangString250)) {
                      this._title = title;
                  }
              }
          },
          {
              key: "children",
              get: /**
     * Getter for children
     * @return {Activity[]}
     */ function get() {
                  return this._children;
              }
          },
          {
              /**
     * Add a child activity to this activity
     * @param {Activity} child - The child activity to add
     */ key: "addChild",
              value: function addChild(child) {
                  if (!_instanceof$7(child, Activity)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".children", scorm2004_errors.TYPE_MISMATCH);
                  }
                  child._parent = this;
                  this._children.push(child);
              }
          },
          {
              /**
     * Reorder child activities based on provided identifier order
     * @param {string[]} order - Ordered list of child activity IDs
     */ key: "setChildOrder",
              value: function setChildOrder(order) {
                  if (order.length === 0) {
                      return;
                  }
                  var childMap = new Map(this._children.map(function(child) {
                      return [
                          child.id,
                          child
                      ];
                  }));
                  var reordered = [];
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = order[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var id = _step.value;
                          var child = childMap.get(id);
                          if (child) {
                              reordered.push(child);
                              childMap.delete(id);
                          }
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  if (childMap.size > 0) {
                      var _iteratorNormalCompletion1 = true, _didIteratorError1 = false, _iteratorError1 = undefined;
                      try {
                          for(var _iterator1 = this._children[Symbol.iterator](), _step1; !(_iteratorNormalCompletion1 = (_step1 = _iterator1.next()).done); _iteratorNormalCompletion1 = true){
                              var child1 = _step1.value;
                              if (childMap.has(child1.id)) {
                                  reordered.push(child1);
                                  childMap.delete(child1.id);
                              }
                          }
                      } catch (err) {
                          _didIteratorError1 = true;
                          _iteratorError1 = err;
                      } finally{
                          try {
                              if (!_iteratorNormalCompletion1 && _iterator1.return != null) {
                                  _iterator1.return();
                              }
                          } finally{
                              if (_didIteratorError1) {
                                  throw _iteratorError1;
                              }
                          }
                      }
                  }
                  if (reordered.length === this._children.length) {
                      var _this__children;
                      (_this__children = this._children).splice.apply(_this__children, [
                          0,
                          this._children.length
                      ].concat(_to_consumable_array$4(reordered)));
                  }
              }
          },
          {
              /**
     * Remove a child activity from this activity
     * @param {Activity} child - The child activity to remove
     * @return {boolean} - True if the child was removed, false otherwise
     */ key: "removeChild",
              value: function removeChild(child) {
                  var index = this._children.indexOf(child);
                  if (index !== -1) {
                      this._children.splice(index, 1);
                      child._parent = null;
                      return true;
                  }
                  return false;
              }
          },
          {
              key: "parent",
              get: /**
     * Getter for parent
     * @return {Activity | null}
     */ function get() {
                  return this._parent;
              }
          },
          {
              key: "isVisible",
              get: /**
     * Getter for isVisible
     * @return {boolean}
     */ function get() {
                  return this._isVisible;
              },
              set: /**
     * Setter for isVisible
     * @param {boolean} isVisible
     */ function set(isVisible) {
                  this._isVisible = isVisible;
              }
          },
          {
              key: "isActive",
              get: /**
     * Getter for isActive
     * @return {boolean}
     */ function get() {
                  return this._isActive;
              },
              set: /**
     * Setter for isActive
     * @param {boolean} isActive
     */ function set(isActive) {
                  this._isActive = isActive;
              }
          },
          {
              key: "isSuspended",
              get: /**
     * Getter for isSuspended
     * @return {boolean}
     */ function get() {
                  return this._isSuspended;
              },
              set: /**
     * Setter for isSuspended
     * @param {boolean} isSuspended
     */ function set(isSuspended) {
                  this._isSuspended = isSuspended;
              }
          },
          {
              key: "deliveryWasResumed",
              get: /** Whether the current delivery resumed this activity's suspended attempt. */ function get() {
                  return this._deliveryWasResumed;
              },
              set: function set(deliveryWasResumed) {
                  this._deliveryWasResumed = deliveryWasResumed;
              }
          },
          {
              key: "statusHeldBack",
              get: /** Whether Suspend All left a status that depends on the score unpublished until the attempt ends. */ function get() {
                  return this._statusHeldBack;
              },
              set: function set(statusHeldBack) {
                  this._statusHeldBack = statusHeldBack;
              }
          },
          {
              key: "isCompleted",
              get: /**
     * Getter for isCompleted
     * @return {boolean}
     */ function get() {
                  return this._isCompleted;
              },
              set: /**
     * Setter for isCompleted
     * @param {boolean} isCompleted
     */ function set(isCompleted) {
                  this._isCompleted = isCompleted;
                  if (isCompleted) {
                      this._completionStatus = CompletionStatus.COMPLETED;
                  } else {
                      this._completionStatus = CompletionStatus.INCOMPLETE;
                  }
              }
          },
          {
              key: "completionStatus",
              get: /**
     * Getter for completionStatus
     * @return {CompletionStatus}
     */ function get() {
                  return this._completionStatus;
              },
              set: /**
     * Setter for completionStatus
     * @param {CompletionStatus} completionStatus
     */ function set(completionStatus) {
                  this._completionStatus = completionStatus;
                  this._isCompleted = completionStatus === CompletionStatus.COMPLETED;
                  this.updatePrimaryObjectiveFromActivity();
              }
          },
          {
              key: "successStatus",
              get: /**
     * Getter for successStatus
     * @return {SuccessStatus}
     */ function get() {
                  return this._successStatus;
              },
              set: /**
     * Setter for successStatus
     * @param {SuccessStatus} successStatus
     */ function set(successStatus) {
                  this._successStatus = successStatus;
              }
          },
          {
              key: "attemptCount",
              get: /**
     * Getter for attemptCount
     * @return {number}
     */ function get() {
                  return this._attemptCount;
              },
              set: /**
     * Setter for attemptCount
     * @param {number} value
     */ function set(value) {
                  this._attemptCount = value;
              }
          },
          {
              key: "objectiveInfoAvailableInCurrentParentAttempt",
              get: /**
     * Whether this activity's objective tracking belongs to its parent's current attempt.
     *
     * @spec SCORM 2004 SN 4th Ed. SM.1 useCurrentAttemptObjectiveInfo
     */ function get() {
                  return this._objectiveInfoAvailableInCurrentParentAttempt;
              },
              set: function set(value) {
                  this._objectiveInfoAvailableInCurrentParentAttempt = value;
              }
          },
          {
              key: "progressInfoAvailableInCurrentParentAttempt",
              get: /**
     * Whether this activity's progress tracking belongs to its parent's current attempt.
     *
     * @spec SCORM 2004 SN 4th Ed. SM.1 useCurrentAttemptProgressInfo
     */ function get() {
                  return this._progressInfoAvailableInCurrentParentAttempt;
              },
              set: function set(value) {
                  this._progressInfoAvailableInCurrentParentAttempt = value;
              }
          },
          {
              key: "attemptCompletionAmount",
              get: /**
     * Getter for attemptCompletionAmount
     * @return {number}
     */ function get() {
                  return this._attemptCompletionAmount;
              },
              set: /**
     * Setter for attemptCompletionAmount
     * @param {number} value
     */ function set(value) {
                  this._attemptCompletionAmount = value;
              }
          },
          {
              /**
     * Increment the attempt count
     */ key: "incrementAttemptCount",
              value: function incrementAttemptCount() {
                  this._attemptCount++;
                  this._isNewAttempt = true;
                  var controls = this._sequencingControls;
                  if (controls.selectionTiming === "onEachNewAttempt" || controls.randomizationTiming === "onEachNewAttempt") {
                      this._processedChildren = null;
                  }
              }
          },
          {
              /**
     * Initialize the objective progress information for a new activity attempt.
     * Activity progress information, such as the cumulative attempt count, is retained.
     *
     * @spec SCORM 2004 SN 4th Ed. DB.2 step 5.1.1.2.2
     * @spec SCORM 2004 SN 4th Ed. TM.1.1
     */ key: "initializeObjectiveProgressForNewAttempt",
              value: function initializeObjectiveProgressForNewAttempt() {
                  var _this__primaryObjective;
                  this._objectiveSatisfiedStatus = false;
                  this._objectiveSatisfiedStatusKnown = false;
                  this._objectiveMeasureStatus = false;
                  this._objectiveNormalizedMeasure = 0;
                  this._successStatus = SuccessStatus.UNKNOWN;
                  (_this__primaryObjective = this._primaryObjective) === null || _this__primaryObjective === void 0 ? void 0 : _this__primaryObjective.resetState();
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = this._objectives[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var objective = _step.value;
                          objective.resetState();
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  this.clearAllObjectiveDirty();
              }
          },
          {
              /**
     * Initialize the attempt progress information for a new activity attempt.
     * Definition-model controls and cumulative activity duration remain unchanged.
     *
     * @spec SCORM 2004 SN 4th Ed. DB.2 step 5.1.1.2.2
     * @spec SCORM 2004 SN 4th Ed. TM.1.2.2
     */ key: "initializeAttemptProgressForNewAttempt",
              value: function initializeAttemptProgressForNewAttempt() {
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
          },
          {
              /**
     * Initialize all tracking information scoped to a new activity attempt.
     *
     * @spec SCORM 2004 SN 4th Ed. DB.2 step 5.1.1.2.2
     */ key: "initializeTrackingForNewAttempt",
              value: function initializeTrackingForNewAttempt() {
                  this.initializeObjectiveProgressForNewAttempt();
                  this.initializeAttemptProgressForNewAttempt();
              }
          },
          {
              key: "objectiveSatisfiedStatus",
              get: /**
     * Getter for objectiveSatisfiedStatus
     * @return {boolean}
     */ function get() {
                  return this._objectiveSatisfiedStatus;
              },
              set: /**
     * Setter for objectiveSatisfiedStatus
     * @param {boolean} objectiveSatisfiedStatus
     */ function set(objectiveSatisfiedStatus) {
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
          },
          {
              key: "objectiveSatisfiedStatusKnown",
              get: /**
     * Getter for objectiveSatisfiedStatusKnown
     * Indicates whether the objective satisfied status has been explicitly set
     * @return {boolean}
     */ function get() {
                  return this._objectiveSatisfiedStatusKnown;
              },
              set: /**
     * Setter for objectiveSatisfiedStatusKnown
     * @param {boolean} value
     */ function set(value) {
                  this._objectiveSatisfiedStatusKnown = value;
              }
          },
          {
              key: "objectiveMeasureStatus",
              get: /**
     * Getter for objectiveMeasureStatus
     * @return {boolean}
     */ function get() {
                  return this._objectiveMeasureStatus;
              },
              set: /**
     * Setter for objectiveMeasureStatus
     * @param {boolean} objectiveMeasureStatus
     */ function set(objectiveMeasureStatus) {
                  if (this._objectiveMeasureStatus !== objectiveMeasureStatus) {
                      this._objectiveMeasureStatus = objectiveMeasureStatus;
                      this._objectiveMeasureStatusDirty = true;
                  }
                  this.updatePrimaryObjectiveFromActivity();
              }
          },
          {
              key: "objectiveNormalizedMeasure",
              get: /**
     * Getter for objectiveNormalizedMeasure
     * @return {number}
     */ function get() {
                  return this._objectiveNormalizedMeasure;
              },
              set: /**
     * Setter for objectiveNormalizedMeasure
     * @param {number} objectiveNormalizedMeasure
     */ function set(objectiveNormalizedMeasure) {
                  if (this._objectiveNormalizedMeasure !== objectiveNormalizedMeasure) {
                      this._objectiveNormalizedMeasure = objectiveNormalizedMeasure;
                      this._objectiveNormalizedMeasureDirty = true;
                  }
                  this.updatePrimaryObjectiveFromActivity();
              }
          },
          {
              key: "scaledPassingScore",
              get: /**
     * Getter for scaledPassingScore
     * @return {number}
     */ function get() {
                  return this._scaledPassingScore;
              },
              set: /**
     * Setter for scaledPassingScore
     * @param {number} scaledPassingScore
     */ function set(scaledPassingScore) {
                  if (scaledPassingScore >= -1 && scaledPassingScore <= 1) {
                      this._scaledPassingScore = scaledPassingScore;
                  }
              }
          },
          {
              key: "progressMeasure",
              get: /**
     * Getter for progressMeasure
     * @return {number}
     */ function get() {
                  return this._progressMeasure;
              },
              set: /**
     * Setter for progressMeasure
     * @param {number} progressMeasure
     */ function set(progressMeasure) {
                  this._progressMeasure = progressMeasure;
                  this.updatePrimaryObjectiveFromActivity();
              }
          },
          {
              key: "progressMeasureStatus",
              get: /**
     * Getter for progressMeasureStatus
     * @return {boolean}
     */ function get() {
                  return this._progressMeasureStatus;
              },
              set: /**
     * Setter for progressMeasureStatus
     * @param {boolean} progressMeasureStatus
     */ function set(progressMeasureStatus) {
                  this._progressMeasureStatus = progressMeasureStatus;
                  this.updatePrimaryObjectiveFromActivity();
              }
          },
          {
              key: "location",
              get: /**
     * Getter for location
     * @return {string}
     */ function get() {
                  return this._location;
              },
              set: /**
     * Setter for location
     * @param {string} location
     */ function set(location) {
                  this._location = location;
              }
          },
          {
              key: "attemptAbsoluteStartTime",
              get: /**
     * Getter for attemptAbsoluteStartTime
     * @return {string}
     */ function get() {
                  return this._attemptAbsoluteStartTime;
              },
              set: /**
     * Setter for attemptAbsoluteStartTime
     * @param {string} attemptAbsoluteStartTime
     */ function set(attemptAbsoluteStartTime) {
                  this._attemptAbsoluteStartTime = attemptAbsoluteStartTime;
              }
          },
          {
              key: "learnerPrefs",
              get: /**
     * Getter for learnerPrefs
     * @return {any}
     */ function get() {
                  return this._learnerPrefs;
              },
              set: /**
     * Setter for learnerPrefs
     * @param {any} learnerPrefs
     */ function set(learnerPrefs) {
                  this._learnerPrefs = learnerPrefs;
              }
          },
          {
              key: "activityAttemptActive",
              get: /**
     * Getter for activityAttemptActive
     * @return {boolean}
     */ function get() {
                  return this._activityAttemptActive;
              },
              set: /**
     * Setter for activityAttemptActive
     * @param {boolean} activityAttemptActive
     */ function set(activityAttemptActive) {
                  this._activityAttemptActive = activityAttemptActive;
              }
          },
          {
              key: "isHiddenFromChoice",
              get: /**
     * Getter for isHiddenFromChoice
     * @return {boolean}
     */ function get() {
                  return this._isHiddenFromChoice;
              },
              set: /**
     * Setter for isHiddenFromChoice
     * @param {boolean} isHiddenFromChoice
     */ function set(isHiddenFromChoice) {
                  this._isHiddenFromChoice = isHiddenFromChoice;
              }
          },
          {
              key: "isSwitchedOff",
              get: /** True if the LMS switched off this activity or a cluster around it. */ function get() {
                  var _ref;
                  var _this_parent;
                  return !this.configuredAvailable || ((_ref = (_this_parent = this.parent) === null || _this_parent === void 0 ? void 0 : _this_parent.isSwitchedOff) !== null && _ref !== void 0 ? _ref : false);
              }
          },
          {
              key: "isAvailable",
              get: /**
     * Getter for isAvailable
     * @return {boolean}
     */ function get() {
                  return this._isAvailable;
              },
              set: /**
     * Setter for isAvailable
     * @param {boolean} isAvailable
     */ function set(isAvailable) {
                  this._isAvailable = isAvailable;
              }
          },
          {
              key: "attemptLimit",
              get: /**
     * Getter for attemptLimit
     * @return {number | null}
     */ function get() {
                  return this._attemptLimit;
              },
              set: /**
     * Setter for attemptLimit
     * @param {number | null} attemptLimit
     */ function set(attemptLimit) {
                  this._attemptLimit = attemptLimit;
              }
          },
          {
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
     */ key: "hasAttemptLimitExceeded",
              value: function hasAttemptLimitExceeded() {
                  if (this._attemptLimit === null) {
                      return false;
                  }
                  if (this._isSuspended) {
                      return false;
                  }
                  return this._attemptCount >= this._attemptLimit;
              }
          },
          {
              key: "timeLimitDuration",
              get: /**
     * Getter for timeLimitDuration
     * @return {string | null}
     */ function get() {
                  return this._timeLimitDuration;
              },
              set: /**
     * Setter for timeLimitDuration
     * @param {string | null} timeLimitDuration
     */ function set(timeLimitDuration) {
                  this._timeLimitDuration = timeLimitDuration;
              }
          },
          {
              key: "timeLimitAction",
              get: /**
     * Getter for timeLimitAction
     * @return {string | null}
     */ function get() {
                  return this._timeLimitAction;
              },
              set: /**
     * Setter for timeLimitAction
     * @param {string | null} timeLimitAction
     */ function set(timeLimitAction) {
                  this._timeLimitAction = timeLimitAction;
              }
          },
          {
              key: "beginTimeLimit",
              get: /**
     * Getter for beginTimeLimit
     * @return {string | null}
     */ function get() {
                  return this._beginTimeLimit;
              },
              set: /**
     * Setter for beginTimeLimit
     * @param {string | null} beginTimeLimit
     */ function set(beginTimeLimit) {
                  this._beginTimeLimit = beginTimeLimit;
              }
          },
          {
              key: "endTimeLimit",
              get: /**
     * Getter for endTimeLimit
     * @return {string | null}
     */ function get() {
                  return this._endTimeLimit;
              },
              set: /**
     * Setter for endTimeLimit
     * @param {string | null} endTimeLimit
     */ function set(endTimeLimit) {
                  this._endTimeLimit = endTimeLimit;
              }
          },
          {
              key: "attemptAbsoluteDurationLimit",
              get: /**
     * Getter for attemptAbsoluteDurationLimit
     * @return {string | null}
     */ function get() {
                  return this._attemptAbsoluteDurationLimit;
              },
              set: /**
     * Setter for attemptAbsoluteDurationLimit
     * @param {string | null} attemptAbsoluteDurationLimit
     */ function set(attemptAbsoluteDurationLimit) {
                  if (attemptAbsoluteDurationLimit !== null) {
                      if (!validateISO8601Duration(attemptAbsoluteDurationLimit, scorm2004_regex.CMITimespan)) {
                          throw new Scorm2004ValidationError(this._cmi_element + ".attemptAbsoluteDurationLimit", scorm2004_errors.TYPE_MISMATCH);
                      }
                  }
                  this._attemptAbsoluteDurationLimit = attemptAbsoluteDurationLimit;
              }
          },
          {
              key: "attemptExperiencedDuration",
              get: /**
     * Getter for attemptExperiencedDuration
     * @return {string}
     */ function get() {
                  return this._attemptExperiencedDuration;
              },
              set: /**
     * Setter for attemptExperiencedDuration
     * @param {string} attemptExperiencedDuration
     */ function set(attemptExperiencedDuration) {
                  if (!validateISO8601Duration(attemptExperiencedDuration, scorm2004_regex.CMITimespan)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".attemptExperiencedDuration", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._attemptExperiencedDuration = attemptExperiencedDuration;
              }
          },
          {
              key: "activityAbsoluteDurationLimit",
              get: /**
     * Getter for activityAbsoluteDurationLimit
     * @return {string | null}
     */ function get() {
                  return this._activityAbsoluteDurationLimit;
              },
              set: /**
     * Setter for activityAbsoluteDurationLimit
     * @param {string | null} activityAbsoluteDurationLimit
     */ function set(activityAbsoluteDurationLimit) {
                  if (activityAbsoluteDurationLimit !== null) {
                      if (!validateISO8601Duration(activityAbsoluteDurationLimit, scorm2004_regex.CMITimespan)) {
                          throw new Scorm2004ValidationError(this._cmi_element + ".activityAbsoluteDurationLimit", scorm2004_errors.TYPE_MISMATCH);
                      }
                  }
                  this._activityAbsoluteDurationLimit = activityAbsoluteDurationLimit;
              }
          },
          {
              key: "activityExperiencedDuration",
              get: /**
     * Getter for activityExperiencedDuration
     * @return {string}
     */ function get() {
                  return this._activityExperiencedDuration;
              },
              set: /**
     * Setter for activityExperiencedDuration
     * @param {string} activityExperiencedDuration
     */ function set(activityExperiencedDuration) {
                  if (!validateISO8601Duration(activityExperiencedDuration, scorm2004_regex.CMITimespan)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".activityExperiencedDuration", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._activityExperiencedDuration = activityExperiencedDuration;
              }
          },
          {
              key: "attemptAbsoluteDuration",
              get: /**
     * Getter for attemptAbsoluteDuration (alias for actual calculated duration)
     * @return {string}
     */ function get() {
                  return this._attemptAbsoluteDurationValue;
              },
              set: /**
     * Setter for attemptAbsoluteDuration (actual calculated duration)
     * @param {string} duration
     */ function set(duration) {
                  this.attemptAbsoluteDurationValue = duration;
              }
          },
          {
              key: "activityAbsoluteDuration",
              get: /**
     * Getter for activityAbsoluteDuration (alias for actual calculated duration)
     * @return {string}
     */ function get() {
                  return this._activityAbsoluteDurationValue;
              },
              set: /**
     * Setter for activityAbsoluteDuration (actual calculated duration)
     * @param {string} duration
     */ function set(duration) {
                  this.activityAbsoluteDurationValue = duration;
              }
          },
          {
              key: "attemptAbsoluteDurationValue",
              get: /**
     * Getter for attemptAbsoluteDurationValue (actual calculated duration)
     * @return {string}
     */ function get() {
                  return this._attemptAbsoluteDurationValue;
              },
              set: /**
     * Setter for attemptAbsoluteDurationValue
     * @param {string} duration
     */ function set(duration) {
                  if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".attemptAbsoluteDurationValue", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._attemptAbsoluteDurationValue = duration;
              }
          },
          {
              key: "attemptExperiencedDurationValue",
              get: /**
     * Getter for attemptExperiencedDurationValue (actual calculated duration)
     * @return {string}
     */ function get() {
                  return this._attemptExperiencedDurationValue;
              },
              set: /**
     * Setter for attemptExperiencedDurationValue
     * @param {string} duration
     */ function set(duration) {
                  if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".attemptExperiencedDurationValue", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._attemptExperiencedDurationValue = duration;
              }
          },
          {
              key: "activityAbsoluteDurationValue",
              get: /**
     * Getter for activityAbsoluteDurationValue (actual calculated duration)
     * @return {string}
     */ function get() {
                  return this._activityAbsoluteDurationValue;
              },
              set: /**
     * Setter for activityAbsoluteDurationValue
     * @param {string} duration
     */ function set(duration) {
                  if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".activityAbsoluteDurationValue", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._activityAbsoluteDurationValue = duration;
              }
          },
          {
              key: "activityExperiencedDurationValue",
              get: /**
     * Getter for activityExperiencedDurationValue (actual calculated duration)
     * @return {string}
     */ function get() {
                  return this._activityExperiencedDurationValue;
              },
              set: /**
     * Setter for activityExperiencedDurationValue
     * @param {string} duration
     */ function set(duration) {
                  if (!validateISO8601Duration(duration, scorm2004_regex.CMITimespan)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".activityExperiencedDurationValue", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._activityExperiencedDurationValue = duration;
              }
          },
          {
              key: "activityStartTimestampUtc",
              get: /**
     * Getter for activityStartTimestampUtc
     * @return {string | null}
     */ function get() {
                  return this._activityStartTimestampUtc;
              },
              set: /**
     * Setter for activityStartTimestampUtc
     * @param {string | null} timestamp
     */ function set(timestamp) {
                  this._activityStartTimestampUtc = timestamp;
              }
          },
          {
              key: "attemptStartTimestampUtc",
              get: /**
     * Getter for attemptStartTimestampUtc
     * @return {string | null}
     */ function get() {
                  return this._attemptStartTimestampUtc;
              },
              set: /**
     * Setter for attemptStartTimestampUtc
     * @param {string | null} timestamp
     */ function set(timestamp) {
                  this._attemptStartTimestampUtc = timestamp;
              }
          },
          {
              key: "activityEndedDate",
              get: /**
     * Getter for activityEndedDate
     * @return {Date | null}
     */ function get() {
                  return this._activityEndedDate;
              },
              set: /**
     * Setter for activityEndedDate
     * @param {Date | null} date
     */ function set(date) {
                  this._activityEndedDate = date;
              }
          },
          {
              key: "sequencingControls",
              get: /**
     * Getter for sequencingControls
     * @return {SequencingControls}
     */ function get() {
                  return this._sequencingControls;
              },
              set: /**
     * Setter for sequencingControls
     * @param {SequencingControls} sequencingControls
     */ function set(sequencingControls) {
                  this._sequencingControls = sequencingControls;
              }
          },
          {
              key: "sequencingRules",
              get: /**
     * Getter for sequencingRules
     * @return {SequencingRules}
     */ function get() {
                  return this._sequencingRules;
              },
              set: /**
     * Setter for sequencingRules
     * @param {SequencingRules} sequencingRules
     */ function set(sequencingRules) {
                  this._sequencingRules = sequencingRules;
              }
          },
          {
              key: "rollupRules",
              get: /**
     * Getter for rollupRules
     * @return {RollupRules}
     */ function get() {
                  return this._rollupRules;
              },
              set: /**
     * Setter for rollupRules
     * @param {RollupRules} rollupRules
     */ function set(rollupRules) {
                  this._rollupRules = rollupRules;
              }
          },
          {
              key: "rollupConsiderations",
              get: function get() {
                  return _object_spread$6({}, this._rollupConsiderations);
              },
              set: function set(config) {
                  this._rollupConsiderations = _object_spread$6({}, config);
              }
          },
          {
              key: "applyRollupConsiderations",
              value: function applyRollupConsiderations(settings) {
                  this._rollupConsiderations = _object_spread$6({}, this._rollupConsiderations, settings);
              }
          },
          {
              key: "requiredForSatisfied",
              get: /**
     * Individual rollup consideration getters/setters (RB.1.4.2)
     * These control when THIS activity is included in parent rollup
     */ function get() {
                  return this._rollupConsiderations.requiredForSatisfied;
              },
              set: function set(value) {
                  this._rollupConsiderations.requiredForSatisfied = value;
              }
          },
          {
              key: "requiredForNotSatisfied",
              get: function get() {
                  return this._rollupConsiderations.requiredForNotSatisfied;
              },
              set: function set(value) {
                  this._rollupConsiderations.requiredForNotSatisfied = value;
              }
          },
          {
              key: "requiredForCompleted",
              get: function get() {
                  return this._rollupConsiderations.requiredForCompleted;
              },
              set: function set(value) {
                  this._rollupConsiderations.requiredForCompleted = value;
              }
          },
          {
              key: "requiredForIncomplete",
              get: function get() {
                  return this._rollupConsiderations.requiredForIncomplete;
              },
              set: function set(value) {
                  this._rollupConsiderations.requiredForIncomplete = value;
              }
          },
          {
              key: "wasSkipped",
              get: function get() {
                  return this._wasSkipped;
              },
              set: function set(value) {
                  this._wasSkipped = value;
              }
          },
          {
              key: "attemptProgressStatus",
              get: function get() {
                  return this._attemptProgressStatus;
              },
              set: function set(value) {
                  this._attemptProgressStatus = value;
              }
          },
          {
              key: "wasAutoCompleted",
              get: function get() {
                  return this._wasAutoCompleted;
              },
              set: function set(value) {
                  this._wasAutoCompleted = value;
              }
          },
          {
              key: "wasAutoSatisfied",
              get: function get() {
                  return this._wasAutoSatisfied;
              },
              set: function set(value) {
                  this._wasAutoSatisfied = value;
              }
          },
          {
              key: "completedByMeasure",
              get: function get() {
                  return this._completedByMeasure;
              },
              set: function set(value) {
                  this._completedByMeasure = value;
              }
          },
          {
              key: "minProgressMeasure",
              get: function get() {
                  return this._minProgressMeasure;
              },
              set: function set(value) {
                  if (value < 0 || value > 1) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".minProgressMeasure", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._minProgressMeasure = value;
              }
          },
          {
              key: "progressWeight",
              get: function get() {
                  return this._progressWeight;
              },
              set: function set(value) {
                  if (value < 0) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".progressWeight", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._progressWeight = value;
              }
          },
          {
              key: "attemptCompletionAmountStatus",
              get: function get() {
                  return this._attemptCompletionAmountStatus;
              },
              set: function set(value) {
                  this._attemptCompletionAmountStatus = value;
              }
          },
          {
              key: "primaryObjective",
              get: /**
     * Getter for primary objective
     * @return {ActivityObjective | null}
     */ function get() {
                  return this._primaryObjective;
              },
              set: /**
     * Setter for primary objective
     * @param {ActivityObjective | null} objective
     */ function set(objective) {
                  this._primaryObjective = objective;
                  if (this._primaryObjective) {
                      this._primaryObjective.isPrimary = true;
                      if (this._primaryObjective.minNormalizedMeasure !== null) {
                          var _this__primaryObjective_minNormalizedMeasure;
                          this._scaledPassingScore = (_this__primaryObjective_minNormalizedMeasure = this._primaryObjective.minNormalizedMeasure) !== null && _this__primaryObjective_minNormalizedMeasure !== void 0 ? _this__primaryObjective_minNormalizedMeasure : this._scaledPassingScore;
                      }
                      this._primaryObjective.updateFromActivity(this);
                  }
                  this.syncPrimaryObjectiveCollection();
              }
          },
          {
              key: "objectives",
              get: /**
     * Get additional objectives (excludes primary objective)
     * @return {ActivityObjective[]}
     */ function get() {
                  var _this = this;
                  return this._objectives.filter(function(obj) {
                      var _this__primaryObjective;
                      return obj.id !== ((_this__primaryObjective = _this._primaryObjective) === null || _this__primaryObjective === void 0 ? void 0 : _this__primaryObjective.id);
                  });
              },
              set: /**
     * Replace objectives collection
     * @param {ActivityObjective[]} objectives
     */ function set(objectives) {
                  this._objectives = _to_consumable_array$4(objectives);
                  this.syncPrimaryObjectiveCollection();
              }
          },
          {
              /**
     * Add an objective
     * @param {ActivityObjective} objective
     */ key: "addObjective",
              value: function addObjective(objective) {
                  if (!this._objectives.find(function(obj) {
                      return obj.id === objective.id;
                  })) {
                      this._objectives.push(objective);
                  }
              }
          },
          {
              /**
     * Ensure the primary objective is represented within the objectives collection.
     */ key: "syncPrimaryObjectiveCollection",
              value: function syncPrimaryObjectiveCollection() {
                  var _this = this;
                  if (!this._primaryObjective) {
                      this._objectives = this._objectives.filter(function(objective) {
                          return !objective.isPrimary;
                      });
                      return;
                  }
                  var existingIndex = this._objectives.findIndex(function(objective) {
                      var _this__primaryObjective;
                      return objective.id === ((_this__primaryObjective = _this._primaryObjective) === null || _this__primaryObjective === void 0 ? void 0 : _this__primaryObjective.id);
                  });
                  if (existingIndex >= 0) {
                      this._objectives[existingIndex] = this._primaryObjective;
                      return;
                  }
                  this._objectives = [
                      this._primaryObjective
                  ].concat(_to_consumable_array$4(this._objectives));
              }
          },
          {
              /**
     * Get objective by ID
     * @param {string} objectiveId
     * @return {{ objective: ActivityObjective, isPrimary: boolean } | null}
     */ key: "getObjectiveById",
              value: function getObjectiveById(objectiveId) {
                  var _this__primaryObjective;
                  if (((_this__primaryObjective = this._primaryObjective) === null || _this__primaryObjective === void 0 ? void 0 : _this__primaryObjective.id) === objectiveId) {
                      return {
                          objective: this._primaryObjective,
                          isPrimary: true
                      };
                  }
                  var additional = this._objectives.find(function(obj) {
                      return obj.id === objectiveId;
                  });
                  if (additional) {
                      return {
                          objective: additional,
                          isPrimary: false
                      };
                  }
                  return null;
              }
          },
          {
              /**
     * Get all objectives including primary
     * @return {ActivityObjective[]}
     */ key: "getAllObjectives",
              value: function getAllObjectives() {
                  var _this = this;
                  var objectives = [];
                  if (this._primaryObjective) {
                      objectives.push(this._primaryObjective);
                  }
                  var additionalObjectives = this._objectives.filter(function(obj) {
                      var _this__primaryObjective;
                      return obj !== _this._primaryObjective && obj.id !== ((_this__primaryObjective = _this._primaryObjective) === null || _this__primaryObjective === void 0 ? void 0 : _this__primaryObjective.id);
                  });
                  return objectives.concat(additionalObjectives);
              }
          },
          {
              /**
     * Copy only the state that objective read maps can change during rule evaluation.
     * Tree links and rule definitions remain shared and read-only in this view.
     * @spec SCORM 2004 SN 4th Ed. SB.2.2 / SB.2.9 / SM.7 - speculative reads must not change live tracking or dirty flags.
     */ key: "createObjectiveEvaluationView",
              value: function createObjectiveEvaluationView() {
                  var _this = this;
                  var view = Object.assign(Object.create(Activity.prototype), this);
                  var copyObjective = function copyObjective(objective) {
                      return Object.assign(Object.create(ActivityObjective.prototype), objective);
                  };
                  view._primaryObjective = this._primaryObjective ? copyObjective(this._primaryObjective) : null;
                  view._objectives = this._objectives.map(function(objective) {
                      return objective === _this._primaryObjective ? view._primaryObjective : copyObjective(objective);
                  });
                  return view;
              }
          },
          {
              key: "updatePrimaryObjectiveFromActivity",
              value: function updatePrimaryObjectiveFromActivity() {
                  if (this._primaryObjective) {
                      this._primaryObjective.updateFromActivity(this);
                  }
              }
          },
          {
              key: "isObjectiveDirty",
              value: function isObjectiveDirty(property) {
                  switch(property){
                      case "satisfiedStatus":
                          return this._objectiveSatisfiedStatusDirty;
                      case "normalizedMeasure":
                          return this._objectiveNormalizedMeasureDirty;
                      case "measureStatus":
                          return this._objectiveMeasureStatusDirty;
                  }
              }
          },
          {
              key: "clearObjectiveDirty",
              value: function clearObjectiveDirty(property) {
                  switch(property){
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
          },
          {
              key: "clearAllObjectiveDirty",
              value: function clearAllObjectiveDirty() {
                  this._objectiveSatisfiedStatusDirty = false;
                  this._objectiveNormalizedMeasureDirty = false;
                  this._objectiveMeasureStatusDirty = false;
              }
          },
          {
              key: "setPrimaryObjectiveState",
              value: function setPrimaryObjectiveState(satisfiedStatus, measureStatus, normalizedMeasure, progressMeasure, progressMeasureStatus, completionStatus) {
                  var objectiveProgressStatus = arguments.length > 6 && arguments[6] !== void 0 ? arguments[6] : true;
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
                  var retainEndedCompletion = !this.isActive && this.attemptCount > 0;
                  this._completionStatus = this.completedByMeasure ? progressMeasureStatus ? compareMeasure(progressMeasure, this.minProgressMeasure) >= 0 ? CompletionStatus.COMPLETED : CompletionStatus.INCOMPLETE : retainEndedCompletion ? this._completionStatus : CompletionStatus.UNKNOWN : completionStatus;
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
          },
          {
              /**
     * Snapshot objective state for sequencing persistence.
     *
     * @spec SCORM 2004 4th Ed. SN 3.10 Objective Description - objective state persists across attempts
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - score-map state persists with objective state
     */ key: "getObjectiveStateSnapshot",
              value: function getObjectiveStateSnapshot() {
                  var _this_progressMeasure;
                  var primarySnapshot = this._primaryObjective ? _object_spread_props$4(_object_spread$6({
                      id: this._primaryObjective.id,
                      satisfiedStatus: this.objectiveSatisfiedStatus
                  }, this._primaryObjective.sharedSatisfactionWithdrawn && {
                      sharedSatisfactionWithdrawn: true
                  }), {
                      measureStatus: this.objectiveMeasureStatus,
                      normalizedMeasure: this.objectiveNormalizedMeasure,
                      rawScore: this._primaryObjective.rawScore,
                      rawScoreKnown: this._primaryObjective.rawScoreKnown,
                      minScore: this._primaryObjective.minScore,
                      minScoreKnown: this._primaryObjective.minScoreKnown,
                      maxScore: this._primaryObjective.maxScore,
                      maxScoreKnown: this._primaryObjective.maxScoreKnown,
                      progressMeasure: (_this_progressMeasure = this.progressMeasure) !== null && _this_progressMeasure !== void 0 ? _this_progressMeasure : 0,
                      progressMeasureStatus: this.progressMeasureStatus,
                      progressStatus: this._primaryObjective.progressStatus,
                      completionStatus: this._primaryObjective.completionStatus,
                      satisfiedByMeasure: this._primaryObjective.satisfiedByMeasure,
                      minNormalizedMeasure: this._primaryObjective.minNormalizedMeasure
                  }) : null;
                  var additionalSnapshots = this._objectives.map(function(objective) {
                      return _object_spread_props$4(_object_spread$6({
                          id: objective.id,
                          satisfiedStatus: objective.satisfiedStatus
                      }, objective.sharedSatisfactionWithdrawn && {
                          sharedSatisfactionWithdrawn: true
                      }), {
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
                      });
                  });
                  return {
                      primary: primarySnapshot,
                      objectives: additionalSnapshots,
                      activityCompletionStatus: this.completionStatus
                  };
              }
          },
          {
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
     */ key: "applyObjectiveStateSnapshot",
              value: function applyObjectiveStateSnapshot(snapshot) {
                  if (snapshot.primary) {
                      var primary = this.getObjectiveById(snapshot.primary.id);
                      if (primary && primary.isPrimary) {
                          var _state_satisfiedByMeasure, _state_sharedSatisfactionWithdrawn;
                          var state = snapshot.primary;
                          primary.objective.satisfiedByMeasure = (_state_satisfiedByMeasure = state.satisfiedByMeasure) !== null && _state_satisfiedByMeasure !== void 0 ? _state_satisfiedByMeasure : primary.objective.satisfiedByMeasure;
                          primary.objective.minNormalizedMeasure = state.minNormalizedMeasure !== void 0 ? state.minNormalizedMeasure : primary.objective.minNormalizedMeasure;
                          this.setPrimaryObjectiveState(state.satisfiedStatus, state.measureStatus, state.normalizedMeasure, state.progressMeasure, state.progressMeasureStatus, state.completionStatus, state.progressStatus);
                          if (snapshot.activityCompletionStatus !== void 0) {
                              this._completionStatus = snapshot.activityCompletionStatus;
                              this._isCompleted = this._completionStatus === CompletionStatus.COMPLETED;
                          }
                          this.applyObjectiveScoreSnapshot(primary.objective, state);
                          primary.objective.sharedSatisfactionWithdrawn = (_state_sharedSatisfactionWithdrawn = state.sharedSatisfactionWithdrawn) !== null && _state_sharedSatisfactionWithdrawn !== void 0 ? _state_sharedSatisfactionWithdrawn : false;
                          primary.objective.clearAllDirty();
                      }
                  }
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = snapshot.objectives[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var state1 = _step.value;
                          var match = this.getObjectiveById(state1.id);
                          if (match && !match.isPrimary) {
                              var _state_satisfiedByMeasure1, _state_sharedSatisfactionWithdrawn1;
                              var objective = match.objective;
                              objective.satisfiedStatus = state1.satisfiedStatus;
                              objective.measureStatus = state1.measureStatus;
                              objective.normalizedMeasure = state1.normalizedMeasure;
                              objective.progressMeasure = state1.progressMeasure;
                              objective.progressMeasureStatus = state1.progressMeasureStatus;
                              objective.completionStatus = state1.completionStatus;
                              this.applyObjectiveScoreSnapshot(objective, state1);
                              objective.satisfiedByMeasure = (_state_satisfiedByMeasure1 = state1.satisfiedByMeasure) !== null && _state_satisfiedByMeasure1 !== void 0 ? _state_satisfiedByMeasure1 : objective.satisfiedByMeasure;
                              objective.minNormalizedMeasure = state1.minNormalizedMeasure !== void 0 ? state1.minNormalizedMeasure : objective.minNormalizedMeasure;
                              objective.sharedSatisfactionWithdrawn = (_state_sharedSatisfactionWithdrawn1 = state1.sharedSatisfactionWithdrawn) !== null && _state_sharedSatisfactionWithdrawn1 !== void 0 ? _state_sharedSatisfactionWithdrawn1 : false;
                              objective.clearAllDirty();
                          }
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
              }
          },
          {
              /**
     * Restore known raw/min/max score fields from an objective state snapshot.
     *
     * @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max score known flags restore independently
     */ key: "applyObjectiveScoreSnapshot",
              value: function applyObjectiveScoreSnapshot(objective, state) {
                  var scoreState = {};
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
          },
          {
              /**
     * Get available children with selection and randomization applied
     * @return {Activity[]}
     */ key: "getAvailableChildren",
              value: function getAvailableChildren() {
                  if (this._children.length === 0) {
                      return [];
                  }
                  if (this._processedChildren !== null) {
                      return this._processedChildren;
                  }
                  return this._children;
              }
          },
          {
              /**
     * Set the processed children (called by SelectionRandomization)
     * @param {Activity[]} processedChildren
     */ key: "setProcessedChildren",
              value: function setProcessedChildren(processedChildren) {
                  this._processedChildren = processedChildren;
              }
          },
          {
              /**
     * Reset processed children (used when configuration changes)
     */ key: "resetProcessedChildren",
              value: function resetProcessedChildren() {
                  this._processedChildren = null;
              }
          },
          {
              key: "isNewAttempt",
              get: /**
     * Get whether this is a new attempt
     * @return {boolean}
     */ function get() {
                  return this._isNewAttempt;
              },
              set: /**
     * Set whether this is a new attempt
     * @param {boolean} isNewAttempt
     */ function set(isNewAttempt) {
                  this._isNewAttempt = isNewAttempt;
              }
          },
          {
              key: "launchData",
              get: /**
     * Getter for launchData
     * @return {string}
     */ function get() {
                  return this._launchData;
              },
              set: /**
     * Setter for launchData
     * @param {string} launchData
     */ function set(launchData) {
                  this._launchData = launchData;
              }
          },
          {
              key: "credit",
              get: /**
     * Getter for credit
     * @return {string}
     */ function get() {
                  return this._credit;
              },
              set: /**
     * Setter for credit
     * @param {string} credit
     */ function set(credit) {
                  this._credit = credit;
              }
          },
          {
              key: "maxTimeAllowed",
              get: /**
     * Getter for maxTimeAllowed
     * @return {string}
     */ function get() {
                  return this._maxTimeAllowed;
              },
              set: /**
     * Setter for maxTimeAllowed
     * @param {string} maxTimeAllowed
     */ function set(maxTimeAllowed) {
                  this._maxTimeAllowed = maxTimeAllowed;
              }
          },
          {
              key: "completionThreshold",
              get: /**
     * Getter for completionThreshold
     * @return {string}
     */ function get() {
                  return this._completionThreshold;
              },
              set: /**
     * Setter for completionThreshold
     * @param {string} completionThreshold
     */ function set(completionThreshold) {
                  this._completionThreshold = completionThreshold;
              }
          },
          {
              /**
     * Get suspension state for this activity and its descendants
     * Captures all state needed to restore activity tree after suspend/resume
     * @return {object} - Complete suspension state
     */ key: "getSuspensionState",
              value: function getSuspensionState() {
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
                      rollupConsiderations: _object_spread$6({}, this._rollupConsiderations),
                      wasSkipped: this._wasSkipped,
                      attemptProgressStatus: this._attemptProgressStatus,
                      wasAutoCompleted: this._wasAutoCompleted,
                      wasAutoSatisfied: this._wasAutoSatisfied,
                      completedByMeasure: this._completedByMeasure,
                      minProgressMeasure: this._minProgressMeasure,
                      progressWeight: this._progressWeight,
                      attemptCompletionAmountStatus: this._attemptCompletionAmountStatus,
                      // Selection/randomization state preservation
                      processedChildren: this._processedChildren ? this._processedChildren.map(function(c) {
                          return c.id;
                      }) : null,
                      isNewAttempt: this._isNewAttempt,
                      selectionCountStatus: this._sequencingControls.selectionCountStatus,
                      reorderChildren: this._sequencingControls.reorderChildren,
                      // Objective state preservation
                      primaryObjective: this._primaryObjective ? _object_spread_props$4(_object_spread$6({
                          id: this._primaryObjective.id,
                          satisfiedStatus: this._primaryObjective.satisfiedStatus,
                          satisfiedStatusKnown: this._primaryObjective.satisfiedStatusKnown
                      }, this._primaryObjective.sharedSatisfactionWithdrawn && {
                          sharedSatisfactionWithdrawn: true
                      }), {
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
                      }) : null,
                      objectives: this._objectives.map(function(obj) {
                          return _object_spread_props$4(_object_spread$6({
                              id: obj.id,
                              satisfiedStatus: obj.satisfiedStatus,
                              satisfiedStatusKnown: obj.satisfiedStatusKnown
                          }, obj.sharedSatisfactionWithdrawn && {
                              sharedSatisfactionWithdrawn: true
                          }), {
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
                          });
                      }),
                      // Recursively save children state
                      children: this._children.map(function(child) {
                          return child.getSuspensionState();
                      })
                  };
              }
          },
          {
              /**
     * Restore suspension state for this activity and its descendants
     * Restores all state needed to resume from suspended state
     * @param {any} state - Suspension state to restore
     */ key: "restoreSuspensionState",
              value: function restoreSuspensionState(state) {
                  var _state_isVisible, _state_isActive, _state_isSuspended, _state_isCompleted, _state_completionStatus, _state_successStatus, _state_attemptCount, _state_objectiveInfoAvailableInCurrentParentAttempt, _state_progressInfoAvailableInCurrentParentAttempt, _state_attemptCompletionAmount, _state_attemptAbsoluteDuration, _state_attemptExperiencedDuration, _state_activityAbsoluteDuration, _state_activityExperiencedDuration, _state_attemptAbsoluteDurationValue, _state_attemptExperiencedDurationValue, _state_activityAbsoluteDurationValue, _state_activityExperiencedDurationValue, _state_activityStartTimestampUtc, _state_attemptStartTimestampUtc, _state_objectiveSatisfiedStatus, _state_objectiveSatisfiedStatusKnown, _state_objectiveMeasureStatus, _state_objectiveNormalizedMeasure, _state_scaledPassingScore, _state_progressMeasure, _state_progressMeasureStatus, _state_location, _state_attemptAbsoluteStartTime, _state_activityAttemptActive, _state_isHiddenFromChoice, _state_isAvailable, _state_wasSkipped, _state_attemptProgressStatus, _state_wasAutoCompleted, _state_wasAutoSatisfied, _state_completedByMeasure, _state_minProgressMeasure, _state_progressWeight, _state_attemptCompletionAmountStatus, _state_isNewAttempt;
                  if (!state) return;
                  this._isVisible = (_state_isVisible = state.isVisible) !== null && _state_isVisible !== void 0 ? _state_isVisible : this._isVisible;
                  this._isActive = (_state_isActive = state.isActive) !== null && _state_isActive !== void 0 ? _state_isActive : this._isActive;
                  this._isSuspended = (_state_isSuspended = state.isSuspended) !== null && _state_isSuspended !== void 0 ? _state_isSuspended : this._isSuspended;
                  this._isCompleted = (_state_isCompleted = state.isCompleted) !== null && _state_isCompleted !== void 0 ? _state_isCompleted : this._isCompleted;
                  this._completionStatus = (_state_completionStatus = state.completionStatus) !== null && _state_completionStatus !== void 0 ? _state_completionStatus : this._completionStatus;
                  this._successStatus = (_state_successStatus = state.successStatus) !== null && _state_successStatus !== void 0 ? _state_successStatus : this._successStatus;
                  this._attemptCount = (_state_attemptCount = state.attemptCount) !== null && _state_attemptCount !== void 0 ? _state_attemptCount : this._attemptCount;
                  this._objectiveInfoAvailableInCurrentParentAttempt = (_state_objectiveInfoAvailableInCurrentParentAttempt = state.objectiveInfoAvailableInCurrentParentAttempt) !== null && _state_objectiveInfoAvailableInCurrentParentAttempt !== void 0 ? _state_objectiveInfoAvailableInCurrentParentAttempt : this._objectiveInfoAvailableInCurrentParentAttempt;
                  this._progressInfoAvailableInCurrentParentAttempt = (_state_progressInfoAvailableInCurrentParentAttempt = state.progressInfoAvailableInCurrentParentAttempt) !== null && _state_progressInfoAvailableInCurrentParentAttempt !== void 0 ? _state_progressInfoAvailableInCurrentParentAttempt : this._progressInfoAvailableInCurrentParentAttempt;
                  this._attemptCompletionAmount = (_state_attemptCompletionAmount = state.attemptCompletionAmount) !== null && _state_attemptCompletionAmount !== void 0 ? _state_attemptCompletionAmount : this._attemptCompletionAmount;
                  this._attemptAbsoluteDuration = (_state_attemptAbsoluteDuration = state.attemptAbsoluteDuration) !== null && _state_attemptAbsoluteDuration !== void 0 ? _state_attemptAbsoluteDuration : this._attemptAbsoluteDuration;
                  this._attemptExperiencedDuration = (_state_attemptExperiencedDuration = state.attemptExperiencedDuration) !== null && _state_attemptExperiencedDuration !== void 0 ? _state_attemptExperiencedDuration : this._attemptExperiencedDuration;
                  this._activityAbsoluteDuration = (_state_activityAbsoluteDuration = state.activityAbsoluteDuration) !== null && _state_activityAbsoluteDuration !== void 0 ? _state_activityAbsoluteDuration : this._activityAbsoluteDuration;
                  this._activityExperiencedDuration = (_state_activityExperiencedDuration = state.activityExperiencedDuration) !== null && _state_activityExperiencedDuration !== void 0 ? _state_activityExperiencedDuration : this._activityExperiencedDuration;
                  this._attemptAbsoluteDurationValue = (_state_attemptAbsoluteDurationValue = state.attemptAbsoluteDurationValue) !== null && _state_attemptAbsoluteDurationValue !== void 0 ? _state_attemptAbsoluteDurationValue : this._attemptAbsoluteDurationValue;
                  this._attemptExperiencedDurationValue = (_state_attemptExperiencedDurationValue = state.attemptExperiencedDurationValue) !== null && _state_attemptExperiencedDurationValue !== void 0 ? _state_attemptExperiencedDurationValue : this._attemptExperiencedDurationValue;
                  this._activityAbsoluteDurationValue = (_state_activityAbsoluteDurationValue = state.activityAbsoluteDurationValue) !== null && _state_activityAbsoluteDurationValue !== void 0 ? _state_activityAbsoluteDurationValue : this._activityAbsoluteDurationValue;
                  this._activityExperiencedDurationValue = (_state_activityExperiencedDurationValue = state.activityExperiencedDurationValue) !== null && _state_activityExperiencedDurationValue !== void 0 ? _state_activityExperiencedDurationValue : this._activityExperiencedDurationValue;
                  this._activityStartTimestampUtc = (_state_activityStartTimestampUtc = state.activityStartTimestampUtc) !== null && _state_activityStartTimestampUtc !== void 0 ? _state_activityStartTimestampUtc : this._activityStartTimestampUtc;
                  this._attemptStartTimestampUtc = (_state_attemptStartTimestampUtc = state.attemptStartTimestampUtc) !== null && _state_attemptStartTimestampUtc !== void 0 ? _state_attemptStartTimestampUtc : this._attemptStartTimestampUtc;
                  this._objectiveSatisfiedStatus = (_state_objectiveSatisfiedStatus = state.objectiveSatisfiedStatus) !== null && _state_objectiveSatisfiedStatus !== void 0 ? _state_objectiveSatisfiedStatus : this._objectiveSatisfiedStatus;
                  this._objectiveSatisfiedStatusKnown = (_state_objectiveSatisfiedStatusKnown = state.objectiveSatisfiedStatusKnown) !== null && _state_objectiveSatisfiedStatusKnown !== void 0 ? _state_objectiveSatisfiedStatusKnown : this._objectiveSatisfiedStatusKnown;
                  this._objectiveMeasureStatus = (_state_objectiveMeasureStatus = state.objectiveMeasureStatus) !== null && _state_objectiveMeasureStatus !== void 0 ? _state_objectiveMeasureStatus : this._objectiveMeasureStatus;
                  this._objectiveNormalizedMeasure = (_state_objectiveNormalizedMeasure = state.objectiveNormalizedMeasure) !== null && _state_objectiveNormalizedMeasure !== void 0 ? _state_objectiveNormalizedMeasure : this._objectiveNormalizedMeasure;
                  this._scaledPassingScore = (_state_scaledPassingScore = state.scaledPassingScore) !== null && _state_scaledPassingScore !== void 0 ? _state_scaledPassingScore : this._scaledPassingScore;
                  this._progressMeasure = (_state_progressMeasure = state.progressMeasure) !== null && _state_progressMeasure !== void 0 ? _state_progressMeasure : this._progressMeasure;
                  this._progressMeasureStatus = (_state_progressMeasureStatus = state.progressMeasureStatus) !== null && _state_progressMeasureStatus !== void 0 ? _state_progressMeasureStatus : this._progressMeasureStatus;
                  this._location = (_state_location = state.location) !== null && _state_location !== void 0 ? _state_location : this._location;
                  this._attemptAbsoluteStartTime = (_state_attemptAbsoluteStartTime = state.attemptAbsoluteStartTime) !== null && _state_attemptAbsoluteStartTime !== void 0 ? _state_attemptAbsoluteStartTime : this._attemptAbsoluteStartTime;
                  this._activityAttemptActive = (_state_activityAttemptActive = state.activityAttemptActive) !== null && _state_activityAttemptActive !== void 0 ? _state_activityAttemptActive : this._activityAttemptActive;
                  this._isHiddenFromChoice = (_state_isHiddenFromChoice = state.isHiddenFromChoice) !== null && _state_isHiddenFromChoice !== void 0 ? _state_isHiddenFromChoice : this._isHiddenFromChoice;
                  this._isAvailable = (_state_isAvailable = state.isAvailable) !== null && _state_isAvailable !== void 0 ? _state_isAvailable : this._isAvailable;
                  if (state.rollupConsiderations) {
                      this._rollupConsiderations = _object_spread$6({}, state.rollupConsiderations);
                  }
                  this._wasSkipped = (_state_wasSkipped = state.wasSkipped) !== null && _state_wasSkipped !== void 0 ? _state_wasSkipped : this._wasSkipped;
                  this._attemptProgressStatus = (_state_attemptProgressStatus = state.attemptProgressStatus) !== null && _state_attemptProgressStatus !== void 0 ? _state_attemptProgressStatus : this._attemptProgressStatus;
                  this._wasAutoCompleted = (_state_wasAutoCompleted = state.wasAutoCompleted) !== null && _state_wasAutoCompleted !== void 0 ? _state_wasAutoCompleted : this._wasAutoCompleted;
                  this._wasAutoSatisfied = (_state_wasAutoSatisfied = state.wasAutoSatisfied) !== null && _state_wasAutoSatisfied !== void 0 ? _state_wasAutoSatisfied : this._wasAutoSatisfied;
                  this._completedByMeasure = (_state_completedByMeasure = state.completedByMeasure) !== null && _state_completedByMeasure !== void 0 ? _state_completedByMeasure : this._completedByMeasure;
                  this._minProgressMeasure = (_state_minProgressMeasure = state.minProgressMeasure) !== null && _state_minProgressMeasure !== void 0 ? _state_minProgressMeasure : this._minProgressMeasure;
                  this._progressWeight = (_state_progressWeight = state.progressWeight) !== null && _state_progressWeight !== void 0 ? _state_progressWeight : this._progressWeight;
                  this._attemptCompletionAmountStatus = (_state_attemptCompletionAmountStatus = state.attemptCompletionAmountStatus) !== null && _state_attemptCompletionAmountStatus !== void 0 ? _state_attemptCompletionAmountStatus : this._attemptCompletionAmountStatus;
                  this._isNewAttempt = (_state_isNewAttempt = state.isNewAttempt) !== null && _state_isNewAttempt !== void 0 ? _state_isNewAttempt : this._isNewAttempt;
                  if (state.selectionCountStatus !== void 0) {
                      this._sequencingControls.selectionCountStatus = state.selectionCountStatus;
                  }
                  if (state.reorderChildren !== void 0) {
                      this._sequencingControls.reorderChildren = state.reorderChildren;
                  }
                  if (state.processedChildren) {
                      var childMap = new Map(this._children.map(function(c) {
                          return [
                              c.id,
                              c
                          ];
                      }));
                      this._processedChildren = state.processedChildren.map(function(id) {
                          return childMap.get(id);
                      }).filter(function(c) {
                          return c !== void 0;
                      });
                  } else {
                      this._processedChildren = null;
                  }
                  if (state.primaryObjective && this._primaryObjective) {
                      var _objectiveState_satisfiedStatus, _objectiveState_satisfiedStatusKnown, _objectiveState_measureStatus, _objectiveState_normalizedMeasure, _objectiveState_progressMeasure, _objectiveState_progressMeasureStatus, _objectiveState_completionStatus, _objectiveState_progressStatus, _objectiveState_sharedSatisfactionWithdrawn;
                      var objective = this._primaryObjective;
                      var objectiveState = state.primaryObjective;
                      objective.satisfiedStatus = (_objectiveState_satisfiedStatus = objectiveState.satisfiedStatus) !== null && _objectiveState_satisfiedStatus !== void 0 ? _objectiveState_satisfiedStatus : objective.satisfiedStatus;
                      objective.satisfiedStatusKnown = (_objectiveState_satisfiedStatusKnown = objectiveState.satisfiedStatusKnown) !== null && _objectiveState_satisfiedStatusKnown !== void 0 ? _objectiveState_satisfiedStatusKnown : objective.satisfiedStatusKnown;
                      objective.measureStatus = (_objectiveState_measureStatus = objectiveState.measureStatus) !== null && _objectiveState_measureStatus !== void 0 ? _objectiveState_measureStatus : objective.measureStatus;
                      objective.normalizedMeasure = (_objectiveState_normalizedMeasure = objectiveState.normalizedMeasure) !== null && _objectiveState_normalizedMeasure !== void 0 ? _objectiveState_normalizedMeasure : objective.normalizedMeasure;
                      objective.progressMeasure = (_objectiveState_progressMeasure = objectiveState.progressMeasure) !== null && _objectiveState_progressMeasure !== void 0 ? _objectiveState_progressMeasure : objective.progressMeasure;
                      objective.progressMeasureStatus = (_objectiveState_progressMeasureStatus = objectiveState.progressMeasureStatus) !== null && _objectiveState_progressMeasureStatus !== void 0 ? _objectiveState_progressMeasureStatus : objective.progressMeasureStatus;
                      objective.completionStatus = (_objectiveState_completionStatus = objectiveState.completionStatus) !== null && _objectiveState_completionStatus !== void 0 ? _objectiveState_completionStatus : objective.completionStatus;
                      objective.progressStatus = (_objectiveState_progressStatus = objectiveState.progressStatus) !== null && _objectiveState_progressStatus !== void 0 ? _objectiveState_progressStatus : objective.progressStatus;
                      if (objectiveState.rawScore !== void 0) {
                          var _objectiveState_rawScoreKnown;
                          objective.rawScore = objectiveState.rawScore;
                          objective.rawScoreKnown = (_objectiveState_rawScoreKnown = objectiveState.rawScoreKnown) !== null && _objectiveState_rawScoreKnown !== void 0 ? _objectiveState_rawScoreKnown : objectiveState.rawScore !== "";
                      }
                      if (objectiveState.minScore !== void 0) {
                          var _objectiveState_minScoreKnown;
                          objective.minScore = objectiveState.minScore;
                          objective.minScoreKnown = (_objectiveState_minScoreKnown = objectiveState.minScoreKnown) !== null && _objectiveState_minScoreKnown !== void 0 ? _objectiveState_minScoreKnown : objectiveState.minScore !== "";
                      }
                      if (objectiveState.maxScore !== void 0) {
                          var _objectiveState_maxScoreKnown;
                          objective.maxScore = objectiveState.maxScore;
                          objective.maxScoreKnown = (_objectiveState_maxScoreKnown = objectiveState.maxScoreKnown) !== null && _objectiveState_maxScoreKnown !== void 0 ? _objectiveState_maxScoreKnown : objectiveState.maxScore !== "";
                      }
                      objective.sharedSatisfactionWithdrawn = (_objectiveState_sharedSatisfactionWithdrawn = objectiveState.sharedSatisfactionWithdrawn) !== null && _objectiveState_sharedSatisfactionWithdrawn !== void 0 ? _objectiveState_sharedSatisfactionWithdrawn : false;
                      objective.clearAllDirty();
                  }
                  if (state.objectives) {
                      var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                      try {
                          var _this, _loop = function() {
                              var objState = _step.value;
                              var objective = _this._objectives.find(function(o) {
                                  return o.id === objState.id;
                              });
                              if (objective) {
                                  var _objState_satisfiedStatus, _objState_satisfiedStatusKnown, _objState_measureStatus, _objState_normalizedMeasure, _objState_progressMeasure, _objState_progressMeasureStatus, _objState_completionStatus, _objState_progressStatus, _objState_sharedSatisfactionWithdrawn;
                                  objective.satisfiedStatus = (_objState_satisfiedStatus = objState.satisfiedStatus) !== null && _objState_satisfiedStatus !== void 0 ? _objState_satisfiedStatus : objective.satisfiedStatus;
                                  objective.satisfiedStatusKnown = (_objState_satisfiedStatusKnown = objState.satisfiedStatusKnown) !== null && _objState_satisfiedStatusKnown !== void 0 ? _objState_satisfiedStatusKnown : objective.satisfiedStatusKnown;
                                  objective.measureStatus = (_objState_measureStatus = objState.measureStatus) !== null && _objState_measureStatus !== void 0 ? _objState_measureStatus : objective.measureStatus;
                                  objective.normalizedMeasure = (_objState_normalizedMeasure = objState.normalizedMeasure) !== null && _objState_normalizedMeasure !== void 0 ? _objState_normalizedMeasure : objective.normalizedMeasure;
                                  objective.progressMeasure = (_objState_progressMeasure = objState.progressMeasure) !== null && _objState_progressMeasure !== void 0 ? _objState_progressMeasure : objective.progressMeasure;
                                  objective.progressMeasureStatus = (_objState_progressMeasureStatus = objState.progressMeasureStatus) !== null && _objState_progressMeasureStatus !== void 0 ? _objState_progressMeasureStatus : objective.progressMeasureStatus;
                                  objective.completionStatus = (_objState_completionStatus = objState.completionStatus) !== null && _objState_completionStatus !== void 0 ? _objState_completionStatus : objective.completionStatus;
                                  objective.progressStatus = (_objState_progressStatus = objState.progressStatus) !== null && _objState_progressStatus !== void 0 ? _objState_progressStatus : objective.progressStatus;
                                  if (objState.rawScore !== void 0) {
                                      var _objState_rawScoreKnown;
                                      objective.rawScore = objState.rawScore;
                                      objective.rawScoreKnown = (_objState_rawScoreKnown = objState.rawScoreKnown) !== null && _objState_rawScoreKnown !== void 0 ? _objState_rawScoreKnown : objState.rawScore !== "";
                                  }
                                  if (objState.minScore !== void 0) {
                                      var _objState_minScoreKnown;
                                      objective.minScore = objState.minScore;
                                      objective.minScoreKnown = (_objState_minScoreKnown = objState.minScoreKnown) !== null && _objState_minScoreKnown !== void 0 ? _objState_minScoreKnown : objState.minScore !== "";
                                  }
                                  if (objState.maxScore !== void 0) {
                                      var _objState_maxScoreKnown;
                                      objective.maxScore = objState.maxScore;
                                      objective.maxScoreKnown = (_objState_maxScoreKnown = objState.maxScoreKnown) !== null && _objState_maxScoreKnown !== void 0 ? _objState_maxScoreKnown : objState.maxScore !== "";
                                  }
                                  objective.sharedSatisfactionWithdrawn = (_objState_sharedSatisfactionWithdrawn = objState.sharedSatisfactionWithdrawn) !== null && _objState_sharedSatisfactionWithdrawn !== void 0 ? _objState_sharedSatisfactionWithdrawn : false;
                                  objective.clearAllDirty();
                              }
                          };
                          for(var _iterator = state.objectives[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true)_this = this, _loop();
                      } catch (err) {
                          _didIteratorError = true;
                          _iteratorError = err;
                      } finally{
                          try {
                              if (!_iteratorNormalCompletion && _iterator.return != null) {
                                  _iterator.return();
                              }
                          } finally{
                              if (_didIteratorError) {
                                  throw _iteratorError;
                              }
                          }
                      }
                  }
                  if (state.children && Array.isArray(state.children)) {
                      var _this1, _loop1 = function(i) {
                          var childState = state.children[i];
                          var child = _this1._children.find(function(c) {
                              return c.id === childState.id;
                          });
                          if (child) {
                              child.restoreSuspensionState(childState);
                          }
                      };
                      this.setChildOrder(state.children.map(function(childState) {
                          return childState.id;
                      }));
                      for(var i = 0; i < state.children.length && i < this._children.length; i++)_this1 = this, _loop1(i);
                  }
              }
          },
          {
              /**
     * toJSON for Activity
     * @return {object}
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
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
                      rollupConsiderations: _object_spread$6({}, this._rollupConsiderations),
                      wasSkipped: this._wasSkipped,
                      completedByMeasure: this._completedByMeasure,
                      minProgressMeasure: this._minProgressMeasure,
                      progressWeight: this._progressWeight,
                      attemptCompletionAmountStatus: this._attemptCompletionAmountStatus,
                      hideLmsUi: _to_consumable_array$4(this._hideLmsUi),
                      auxiliaryResources: this._auxiliaryResources.map(function(resource) {
                          return _object_spread$6({}, resource);
                      }),
                      sharedDataMaps: this.sharedDataMaps,
                      children: this._children.map(function(child) {
                          return child.toJSON();
                      })
                  };
                  this.jsonString = false;
                  return result;
              }
          },
          {
              key: "auxiliaryResources",
              get: function get() {
                  return this._auxiliaryResources.map(function(resource) {
                      return _object_spread$6({}, resource);
                  });
              },
              set: function set(resources) {
                  var sanitized = [];
                  var seen = /* @__PURE__ */ new Set();
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = (resources || [])[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var resource = _step.value;
                          if (!resource) continue;
                          var resourceId = typeof resource.resourceId === "string" ? resource.resourceId.trim() : "";
                          var purpose = typeof resource.purpose === "string" ? resource.purpose.trim() : "";
                          if (!resourceId || seen.has(resourceId)) {
                              continue;
                          }
                          seen.add(resourceId);
                          sanitized.push({
                              resourceId: resourceId,
                              purpose: purpose
                          });
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  this._auxiliaryResources = sanitized;
              }
          },
          {
              key: "sharedDataMaps",
              get: /** SCORM 2004 shared-data bucket mappings for this activity. */ function get() {
                  return this._sharedDataMaps.map(function(map) {
                      return _object_spread$6({}, map);
                  });
              },
              set: function set(maps) {
                  this._sharedDataMaps = (maps || []).filter(function(map) {
                      return map && typeof map.targetID === "string" && map.targetID.length > 0;
                  }).map(function(map) {
                      return {
                          targetID: map.targetID,
                          readSharedData: map.readSharedData,
                          writeSharedData: map.writeSharedData
                      };
                  });
              }
          },
          {
              key: "addAuxiliaryResource",
              value: function addAuxiliaryResource(resource) {
                  this.auxiliaryResources = _to_consumable_array$4(this._auxiliaryResources).concat([
                      resource
                  ]);
              }
          },
          {
              /**
     * Capture current rollup status for comparison
     * Used by Overall Rollup Process (RB.1.5) to identify affected activities
     * @return {RollupStatusSnapshot} - Snapshot of current rollup-relevant status
     */ key: "captureRollupStatus",
              value: function captureRollupStatus() {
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
          },
          {
              key: "hideLmsUi",
              get: /**
     * Getter for hideLmsUi directives
     * @return {HideLmsUiItem[]}
     */ function get() {
                  return _to_consumable_array$4(this._hideLmsUi);
              },
              set: /**
     * Setter for hideLmsUi directives
     * @param {HideLmsUiItem[]} hideLmsUi
     */ function set(hideLmsUi) {
                  var valid = new Set(HIDE_LMS_UI_TOKENS);
                  var seen = /* @__PURE__ */ new Set();
                  var sanitized = [];
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = hideLmsUi[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var directive = _step.value;
                          if (valid.has(directive) && !seen.has(directive)) {
                              seen.add(directive);
                              sanitized.push(directive);
                          }
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  this._hideLmsUi = sanitized;
              }
          }
      ], [
          {
              key: "compareRollupStatus",
              value: /**
     * Compare two rollup status snapshots for equality
     * Uses epsilon comparison for floating point normalizedMeasure
     * @param {RollupStatusSnapshot} prior - Previous status snapshot
     * @param {RollupStatusSnapshot} current - Current status snapshot
     * @return {boolean} - True if statuses are equal (no change), false if different
     */ function compareRollupStatus(prior, current) {
                  var EPSILON = 1e-4;
                  return prior.measureStatus === current.measureStatus && Math.abs(prior.normalizedMeasure - current.normalizedMeasure) < EPSILON && prior.objectiveProgressStatus === current.objectiveProgressStatus && prior.objectiveSatisfiedStatus === current.objectiveSatisfiedStatus && prior.attemptProgressStatus === current.attemptProgressStatus && prior.attemptCompletionStatus === current.attemptCompletionStatus && prior.attemptCompletionAmount === current.attemptCompletionAmount && prior.attemptCompletionAmountStatus === current.attemptCompletionAmountStatus;
              }
          }
      ]);
      return Activity;
  }(BaseCMI);

  function _array_like_to_array$5(arr, len) {
      if (len == null || len > arr.length) len = arr.length;
      for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
      return arr2;
  }
  function _array_without_holes$3(arr) {
      if (Array.isArray(arr)) return _array_like_to_array$5(arr);
  }
  function _class_call_check$l(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$l(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$l(Constructor, protoProps, staticProps) {
      if (staticProps) _defineProperties$l(Constructor, staticProps);
      return Constructor;
  }
  function _iterable_to_array$3(iter) {
      if (typeof Symbol !== "undefined" && iter[Symbol.iterator] != null || iter["@@iterator"] != null) {
          return Array.from(iter);
      }
  }
  function _non_iterable_spread$3() {
      throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _to_consumable_array$3(arr) {
      return _array_without_holes$3(arr) || _iterable_to_array$3(arr) || _unsupported_iterable_to_array$5(arr) || _non_iterable_spread$3();
  }
  function _unsupported_iterable_to_array$5(o, minLen) {
      if (!o) return;
      if (typeof o === "string") return _array_like_to_array$5(o, minLen);
      var n = Object.prototype.toString.call(o).slice(8, -1);
      if (n === "Object" && o.constructor) n = o.constructor.name;
      if (n === "Map" || n === "Set") return Array.from(o);
      if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array$5(o, minLen);
  }
  var SelectionRandomization = /*#__PURE__*/ function() {
      function SelectionRandomization() {
          _class_call_check$l(this, SelectionRandomization);
      }
      _create_class$l(SelectionRandomization, null, [
          {
              key: "selectChildrenProcess",
              value: /**
     * Select Children Process (SR.1)
     * Selects a subset of child activities based on selection controls
     * @param {Activity} activity - The parent activity whose children need to be selected
     * @return {Activity[]} - The selected child activities
     */ function selectChildrenProcess(activity, required) {
                  var controls = activity.sequencingControls;
                  var children = controls.selectionTiming !== SelectionTiming.NEVER ? activity.children.filter(function(child) {
                      return child.configuredAvailable;
                  }) : _to_consumable_array$3(activity.children);
                  if (controls.selectionTiming === SelectionTiming.NEVER) {
                      return children;
                  }
                  if (controls.selectionTiming === SelectionTiming.ONCE && controls.selectionCountStatus) {
                      return children;
                  }
                  if (controls.selectionTiming !== SelectionTiming.ONCE && !controls.selectionCountStatus) {
                      return children;
                  }
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = activity.children[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var child = _step.value;
                          child.isAvailable = child.configuredAvailable;
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  var selectCount = controls.selectCount;
                  if (selectCount === null || selectCount >= children.length) {
                      if (controls.selectionTiming === SelectionTiming.ONCE) {
                          controls.selectionCountStatus = true;
                      }
                      return children;
                  }
                  var selectedChildren = [];
                  var availableIndices = children.map(function(_, index) {
                      return index;
                  });
                  if (required && selectCount > 0 && children.includes(required)) {
                      selectedChildren.push(required);
                      availableIndices.splice(children.indexOf(required), 1);
                  }
                  for(var i = selectedChildren.length; i < selectCount; i++){
                      if (availableIndices.length === 0) break;
                      var randomIndex = Math.floor(Math.random() * availableIndices.length);
                      var childIndex = availableIndices[randomIndex];
                      if (childIndex !== void 0 && children[childIndex]) {
                          selectedChildren.push(children[childIndex]);
                      }
                      availableIndices.splice(randomIndex, 1);
                  }
                  if (controls.selectionTiming === SelectionTiming.ONCE) {
                      controls.selectionCountStatus = true;
                  }
                  var _iteratorNormalCompletion1 = true, _didIteratorError1 = false, _iteratorError1 = undefined;
                  try {
                      for(var _iterator1 = children[Symbol.iterator](), _step1; !(_iteratorNormalCompletion1 = (_step1 = _iterator1.next()).done); _iteratorNormalCompletion1 = true){
                          var child1 = _step1.value;
                          if (!selectedChildren.includes(child1)) {
                              child1.isHiddenFromChoice = true;
                              child1.isAvailable = false;
                          }
                      }
                  } catch (err) {
                      _didIteratorError1 = true;
                      _iteratorError1 = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion1 && _iterator1.return != null) {
                              _iterator1.return();
                          }
                      } finally{
                          if (_didIteratorError1) {
                              throw _iteratorError1;
                          }
                      }
                  }
                  return selectedChildren;
              }
          },
          {
              key: "randomizeChildrenProcess",
              value: /**
     * Randomize Children Process (SR.2)
     * Randomizes the order of child activities based on randomization controls
     * @param {Activity} activity - The parent activity whose children need to be randomized
     * @return {Activity[]} - The randomized child activities
     */ function randomizeChildrenProcess(activity) {
                  var _activity_children;
                  var controls = activity.sequencingControls;
                  var children = _to_consumable_array$3(activity.children);
                  if (controls.randomizationTiming === RandomizationTiming.NEVER) {
                      return children;
                  }
                  if (controls.randomizationTiming === RandomizationTiming.ONCE && controls.reorderChildren) {
                      return children;
                  }
                  if (!controls.randomizeChildren) {
                      return children;
                  }
                  var randomizedChildren = _to_consumable_array$3(children);
                  for(var i = randomizedChildren.length - 1; i > 0; i--){
                      var j = Math.floor(Math.random() * (i + 1));
                      var tempI = randomizedChildren[i];
                      var tempJ = randomizedChildren[j];
                      if (tempI && tempJ) {
                          randomizedChildren[i] = tempJ;
                          randomizedChildren[j] = tempI;
                      }
                  }
                  if (controls.randomizationTiming === RandomizationTiming.ONCE) {
                      controls.reorderChildren = true;
                  }
                  activity.children.length = 0;
                  (_activity_children = activity.children).push.apply(_activity_children, _to_consumable_array$3(randomizedChildren));
                  return randomizedChildren;
              }
          },
          {
              key: "applySelectionAndRandomization",
              value: /**
     * Apply selection and randomization to an activity
     * This combines both SR.1 and SR.2 processes
     * @param {Activity} activity - The parent activity
     * @param {boolean} isNewAttempt - Whether this is a new attempt on the activity
     * @return {Activity[]} - The processed child activities
     */ function applySelectionAndRandomization(activity) {
                  var isNewAttempt = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : false, required = arguments.length > 2 ? arguments[2] : void 0;
                  var controls = activity.sequencingControls;
                  if (!isNewAttempt && (activity.isActive || activity.isSuspended)) {
                      if (controls.selectionTiming === SelectionTiming.NEVER) {
                          var processedChildren2 = activity.getAvailableChildren();
                          var childIds = new Set(activity.children.map(function(child) {
                              return child.id;
                          }));
                          var processedIds = new Set(processedChildren2.map(function(child) {
                              return child.id;
                          }));
                          if (processedChildren2.length !== activity.children.length || processedIds.size !== childIds.size || _to_consumable_array$3(childIds).some(function(id) {
                              return !processedIds.has(id);
                          })) {
                              activity.setProcessedChildren(_to_consumable_array$3(activity.children));
                          }
                      }
                      return activity.getAvailableChildren();
                  }
                  var shouldApplySelection = false;
                  var shouldApplyRandomization = false;
                  if (controls.selectionTiming === SelectionTiming.ON_EACH_NEW_ATTEMPT) {
                      shouldApplySelection = isNewAttempt;
                      if (isNewAttempt) {
                          if (controls.selectionCountStatus) {
                              var previous = new Set(activity.getAvailableChildren());
                              var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                              try {
                                  for(var _iterator = activity.children[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                                      var child = _step.value;
                                      if (!previous.has(child) && child.isHiddenFromChoice && !child.isAvailable) {
                                          child.isHiddenFromChoice = child.configuredHidden;
                                          child.isAvailable = child.configuredAvailable;
                                      }
                                  }
                              } catch (err) {
                                  _didIteratorError = true;
                                  _iteratorError = err;
                              } finally{
                                  try {
                                      if (!_iteratorNormalCompletion && _iterator.return != null) {
                                          _iterator.return();
                                      }
                                  } finally{
                                      if (_didIteratorError) {
                                          throw _iteratorError;
                                      }
                                  }
                              }
                          }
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
                      this.selectChildrenProcess(activity, required);
                  }
                  if (shouldApplyRandomization) {
                      this.randomizeChildrenProcess(activity);
                  }
                  var processedChildren;
                  if (controls.selectionTiming === SelectionTiming.NEVER) {
                      if (isNewAttempt || shouldApplyRandomization) {
                          processedChildren = _to_consumable_array$3(activity.children);
                      } else {
                          processedChildren = activity.getAvailableChildren();
                      }
                  } else {
                      processedChildren = activity.children.filter(function(child) {
                          return child.isAvailable;
                      });
                  }
                  activity.setProcessedChildren(processedChildren);
                  return processedChildren;
              }
          },
          {
              key: "isSelectionNeeded",
              value: /**
     * Check if selection is needed for an activity
     * @param {Activity} activity - The activity to check
     * @return {boolean} - True if selection is needed
     */ function isSelectionNeeded(activity) {
                  var controls = activity.sequencingControls;
                  if (controls.selectionTiming === SelectionTiming.NEVER) {
                      return false;
                  }
                  if (controls.selectionTiming === SelectionTiming.ONCE && controls.selectionCountStatus) {
                      return false;
                  }
                  return controls.selectCount !== null && controls.selectCount < activity.children.length;
              }
          },
          {
              key: "isRandomizationNeeded",
              value: /**
     * Check if randomization is needed for an activity
     * @param {Activity} activity - The activity to check
     * @return {boolean} - True if randomization is needed
     */ function isRandomizationNeeded(activity) {
                  var controls = activity.sequencingControls;
                  if (controls.randomizationTiming === RandomizationTiming.NEVER) {
                      return false;
                  }
                  if (controls.randomizationTiming === RandomizationTiming.ONCE && controls.reorderChildren) {
                      return false;
                  }
                  return controls.randomizeChildren;
              }
          }
      ]);
      return SelectionRandomization;
  }();

  function asyncGeneratorStep$1(gen, resolve, reject, _next, _throw, key, arg) {
      try {
          var info = gen[key](arg);
          var value = info.value;
      } catch (error) {
          reject(error);
          return;
      }
      if (info.done) resolve(value);
      else Promise.resolve(value).then(_next, _throw);
  }
  function _async_to_generator$1(fn) {
      return function() {
          var self = this, args = arguments;
          return new Promise(function(resolve, reject) {
              var gen = fn.apply(self, args);
              function _next(value) {
                  asyncGeneratorStep$1(gen, resolve, reject, _next, _throw, "next", value);
              }
              function _throw(err) {
                  asyncGeneratorStep$1(gen, resolve, reject, _next, _throw, "throw", err);
              }
              _next(undefined);
          });
      };
  }
  function _class_call_check$k(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$k(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$k(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$k(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _define_property$5(obj, key, value) {
      if (key in obj) {
          Object.defineProperty(obj, key, {
              value: value,
              enumerable: true,
              configurable: true,
              writable: true
          });
      } else obj[key] = value;
      return obj;
  }
  function _instanceof$6(left, right) {
      "@swc/helpers - instanceof";
      if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
          return !!right[Symbol.hasInstance](left);
      } else return left instanceof right;
  }
  function _object_spread$5(target) {
      for(var i = 1; i < arguments.length; i++){
          var source = arguments[i] != null ? arguments[i] : {};
          var ownKeys = Object.keys(source);
          if (typeof Object.getOwnPropertySymbols === "function") {
              ownKeys = ownKeys.concat(Object.getOwnPropertySymbols(source).filter(function(sym) {
                  return Object.getOwnPropertyDescriptor(source, sym).enumerable;
              }));
          }
          ownKeys.forEach(function(key) {
              _define_property$5(target, key, source[key]);
          });
      }
      return target;
  }
  function ownKeys$3(object, enumerableOnly) {
      var keys = Object.keys(object);
      if (Object.getOwnPropertySymbols) {
          var symbols = Object.getOwnPropertySymbols(object);
          keys.push.apply(keys, symbols);
      }
      return keys;
  }
  function _object_spread_props$3(target, source) {
      source = source != null ? source : {};
      if (Object.getOwnPropertyDescriptors) Object.defineProperties(target, Object.getOwnPropertyDescriptors(source));
      else {
          ownKeys$3(Object(source)).forEach(function(key) {
              Object.defineProperty(target, key, Object.getOwnPropertyDescriptor(source, key));
          });
      }
      return target;
  }
  function _ts_generator$1(thisArg, body) {
      var f, y, t, _ = {
          label: 0,
          sent: function() {
              if (t[0] & 1) throw t[1];
              return t[1];
          },
          trys: [],
          ops: []
      }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
      return d(g, "next", {
          value: verb(0)
      }), d(g, "throw", {
          value: verb(1)
      }), d(g, "return", {
          value: verb(2)
      }), typeof Symbol === "function" && d(g, Symbol.iterator, {
          value: function() {
              return this;
          }
      }), g;
      function verb(n) {
          return function(v) {
              return step([
                  n,
                  v
              ]);
          };
      }
      function step(op) {
          if (f) throw new TypeError("Generator is already executing.");
          while(g && (g = 0, op[0] && (_ = 0)), _)try {
              if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
              if (y = 0, t) op = [
                  op[0] & 2,
                  t.value
              ];
              switch(op[0]){
                  case 0:
                  case 1:
                      t = op;
                      break;
                  case 4:
                      _.label++;
                      return {
                          value: op[1],
                          done: false
                      };
                  case 5:
                      _.label++;
                      y = op[1];
                      op = [
                          0
                      ];
                      continue;
                  case 7:
                      op = _.ops.pop();
                      _.trys.pop();
                      continue;
                  default:
                      if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                          _ = 0;
                          continue;
                      }
                      if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                          _.label = op[1];
                          break;
                      }
                      if (op[0] === 6 && _.label < t[1]) {
                          _.label = t[1];
                          t = op;
                          break;
                      }
                      if (t && _.label < t[2]) {
                          _.label = t[2];
                          _.ops.push(op);
                          break;
                      }
                      if (t[2]) _.ops.pop();
                      _.trys.pop();
                      continue;
              }
              op = body.call(thisArg, _);
          } catch (e) {
              op = [
                  6,
                  e
              ];
              y = 0;
          } finally{
              f = t = 0;
          }
          if (op[0] & 5) throw op[1];
          return {
              value: op[0] ? op[1] : void 0,
              done: true
          };
      }
  }
  function _type_of$i(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$i = Object.defineProperty;
  var __defNormalProp$i = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$i(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$i = function __publicField(obj, key, value) {
      return __defNormalProp$i(obj, (typeof key === "undefined" ? "undefined" : _type_of$i(key)) !== "symbol" ? key + "" : key, value);
  };
  var AsynchronousHttpService = /*#__PURE__*/ function() {
      function AsynchronousHttpService(settings, error_codes) {
          _class_call_check$k(this, AsynchronousHttpService);
          __publicField$i(this, "reportsRequestCompletion", true);
          __publicField$i(this, "settings");
          __publicField$i(this, "error_codes");
          this.settings = settings;
          this.error_codes = error_codes;
      }
      _create_class$k(AsynchronousHttpService, [
          {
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
     */ key: "processHttpRequest",
              value: function processHttpRequest(url, params) {
                  var immediate = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : false, apiLog = arguments.length > 3 ? arguments[3] : void 0, processListeners = arguments.length > 4 ? arguments[4] : void 0, metadata = arguments.length > 5 ? arguments[5] : void 0, onRequestComplete = arguments.length > 6 ? arguments[6] : void 0;
                  void this._performAsyncRequest(url, params, immediate, apiLog, processListeners, metadata, onRequestComplete);
                  return {
                      result: global_constants.SCORM_TRUE,
                      errorCode: 0
                  };
              }
          },
          {
              key: "_performAsyncRequest",
              value: /**
     * Performs the async request in the background
     * @param {string} url - The URL to send the request to
     * @param {CommitObject|StringKeyMap|Array} params - The parameters to include in the request
     * @param {boolean} immediate - Whether this is an immediate request
     * @param apiLog - Function to log API messages
     * @param {Function} processListeners - Function to process event listeners
     * @param {CommitMetadata} metadata - Metadata describing the captured commit
     * @param {Function} onRequestComplete - Callback invoked after the request settles
     * @private
     */ function _performAsyncRequest(url, params, immediate, apiLog, processListeners, metadata, onRequestComplete) {
                  return _async_to_generator$1(function() {
                      var handledParams, processedParams, response, result, e, message;
                      return _ts_generator$1(this, function(_state) {
                          switch(_state.label){
                              case 0:
                                  _state.trys.push([
                                      0,
                                      6,
                                      7,
                                      8
                                  ]);
                                  handledParams = metadata === void 0 ? this.settings.requestHandler(params) : this.settings.requestHandler(params, metadata);
                                  processedParams = handledParams;
                                  if (!(immediate && this.settings.asyncModeBeaconBehavior !== "never")) return [
                                      3,
                                      2
                                  ];
                                  return [
                                      4,
                                      this.performBeacon(url, processedParams)
                                  ];
                              case 1:
                                  response = _state.sent();
                                  return [
                                      3,
                                      4
                                  ];
                              case 2:
                                  return [
                                      4,
                                      this.performFetch(url, processedParams)
                                  ];
                              case 3:
                                  response = _state.sent();
                                  _state.label = 4;
                              case 4:
                                  return [
                                      4,
                                      this.transformResponse(response, processListeners)
                                  ];
                              case 5:
                                  result = _state.sent();
                                  if (this._isSuccessResponse(response, result)) {
                                      processListeners("CommitSuccess");
                                  } else {
                                      processListeners("CommitError", void 0, result.errorCode);
                                  }
                                  return [
                                      3,
                                      8
                                  ];
                              case 6:
                                  e = _state.sent();
                                  message = _instanceof$6(e, Error) ? e.message : String(e);
                                  apiLog("processHttpRequest", "Async request failed: ".concat(message), LogLevelEnum.ERROR);
                                  processListeners("CommitError", void 0, this.error_codes.GENERAL_COMMIT_FAILURE || 391);
                                  return [
                                      3,
                                      8
                                  ];
                              case 7:
                                  onRequestComplete === null || onRequestComplete === void 0 ? void 0 : onRequestComplete();
                                  return [
                                      7
                                  ];
                              case 8:
                                  return [
                                      2
                                  ];
                          }
                      });
                  }).call(this);
              }
          },
          {
              /**
     * Prepares the request body and content type based on params type
     * @param {CommitObject|StringKeyMap|Array} params - The parameters to include in the request
     * @return {Object} - Object containing body and contentType
     * @private
     */ key: "_prepareRequestBody",
              value: function _prepareRequestBody(params) {
                  var body = _instanceof$6(params, Array) ? params.join("&") : JSON.stringify(params);
                  var contentType = _instanceof$6(params, Array) ? "application/x-www-form-urlencoded" : this.settings.commitRequestDataType;
                  return {
                      body: body,
                      contentType: contentType
                  };
              }
          },
          {
              key: "performFetch",
              value: /**
     * Perform the fetch request to the LMS
     * @param {string} url - The URL to send the request to
     * @param {StringKeyMap|Array} params - The parameters to include in the request
     * @return {Promise<Response>} - The response from the LMS
     * @private
     */ function performFetch(url, params) {
                  return _async_to_generator$1(function() {
                      return _ts_generator$1(this, function(_state) {
                          if (this.settings.asyncModeBeaconBehavior === "always") {
                              return [
                                  2,
                                  this.performBeacon(url, params)
                              ];
                          }
                          return [
                              2,
                              this._sendFetch(url, params)
                          ];
                      });
                  }).call(this);
              }
          },
          {
              /**
     * Send the request to the LMS with fetch
     * @param {string} url - The URL to send the request to
     * @param {StringKeyMap|Array} params - The parameters to include in the request
     * @return {Promise<Response>} - The response from the LMS
     * @private
     */ key: "_sendFetch",
              value: function _sendFetch(url, params) {
                  var _this__prepareRequestBody = this._prepareRequestBody(params), body = _this__prepareRequestBody.body, contentType = _this__prepareRequestBody.contentType;
                  var init = {
                      method: "POST",
                      mode: this.settings.fetchMode,
                      body: body,
                      headers: _object_spread_props$3(_object_spread$5({}, this.settings.xhrHeaders), {
                          "Content-Type": contentType
                      }),
                      keepalive: true
                  };
                  if (this.settings.xhrWithCredentials) {
                      init.credentials = "include";
                  }
                  return fetch(url, init);
              }
          },
          {
              key: "performBeacon",
              value: /**
     * Perform the beacon request to the LMS
     * @param {string} url - The URL to send the request to
     * @param {StringKeyMap|Array} params - The parameters to include in the request
     * @return {Promise<Response>} - A promise that resolves with a mock Response object
     * @private
     */ function performBeacon(url, params) {
                  return _async_to_generator$1(function() {
                      var _this, _this__prepareRequestBody, body, contentType, beaconContentType, beaconSuccess;
                      return _ts_generator$1(this, function(_state) {
                          _this = this;
                          if (typeof navigator === "undefined" || typeof navigator.sendBeacon !== "function") {
                              return [
                                  2,
                                  this._sendFetch(url, params)
                              ];
                          }
                          _this__prepareRequestBody = this._prepareRequestBody(params), body = _this__prepareRequestBody.body, contentType = _this__prepareRequestBody.contentType;
                          beaconContentType = Array.isArray(params) ? contentType : this.settings.terminationCommitContentType;
                          this._warnIfBeaconContentTypeUnsafe(url, beaconContentType);
                          beaconSuccess = navigator.sendBeacon(url, new Blob([
                              body
                          ], {
                              type: beaconContentType
                          }));
                          return [
                              2,
                              Promise.resolve({
                                  status: beaconSuccess ? 200 : 0,
                                  ok: beaconSuccess,
                                  json: function json() {
                                      return _async_to_generator$1(function() {
                                          return _ts_generator$1(this, function(_state) {
                                              return [
                                                  2,
                                                  {
                                                      result: beaconSuccess ? "true" : "false",
                                                      errorCode: beaconSuccess ? 0 : this.error_codes.GENERAL_COMMIT_FAILURE || 391
                                                  }
                                              ];
                                          });
                                      }).call(_this);
                                  },
                                  text: function text() {
                                      return _async_to_generator$1(function() {
                                          return _ts_generator$1(this, function(_state) {
                                              return [
                                                  2,
                                                  JSON.stringify({
                                                      result: beaconSuccess ? "true" : "false",
                                                      errorCode: beaconSuccess ? 0 : this.error_codes.GENERAL_COMMIT_FAILURE || 391
                                                  })
                                              ];
                                          });
                                      }).call(_this);
                                  }
                              })
                          ];
                      });
                  }).call(this);
              }
          },
          {
              key: "_warnIfBeaconContentTypeUnsafe",
              value: function _warnIfBeaconContentTypeUnsafe(url, contentType) {
                  if (isCrossOriginUrl(url) && !isCorsSafelistedContentType(contentType)) {
                      var _this_settings_onLogMessage, _this_settings;
                      (_this_settings_onLogMessage = (_this_settings = this.settings).onLogMessage) === null || _this_settings_onLogMessage === void 0 ? void 0 : _this_settings_onLogMessage.call(_this_settings, LogLevelEnum.WARN, 'sendBeacon to cross-origin URL with non-CORS-safelisted Content-Type "'.concat(contentType, '" may be silently dropped by the browser (Beacon cannot preflight). Use fetch (useAsynchronousCommits + asyncModeBeaconBehavior:"never") for cross-origin JSON/auth on terminate.'));
                  }
              }
          },
          {
              key: "transformResponse",
              value: /**
     * Transforms the response from the LMS to a ResultObject
     * @param {Response} response - The response from the LMS
     * @param {Function} processListeners - Function to process event listeners
     * @return {Promise<ResultObject>} - The transformed response
     * @private
     */ function transformResponse(response, processListeners) {
                  return _async_to_generator$1(function() {
                      var result, _tmp, parseError, responseText;
                      return _ts_generator$1(this, function(_state) {
                          switch(_state.label){
                              case 0:
                                  _state.trys.push([
                                      0,
                                      5,
                                      ,
                                      7
                                  ]);
                                  if (!(typeof this.settings.responseHandler === "function")) return [
                                      3,
                                      2
                                  ];
                                  return [
                                      4,
                                      this.settings.responseHandler(response)
                                  ];
                              case 1:
                                  _tmp = _state.sent();
                                  return [
                                      3,
                                      4
                                  ];
                              case 2:
                                  return [
                                      4,
                                      response.json()
                                  ];
                              case 3:
                                  _tmp = _state.sent();
                                  _state.label = 4;
                              case 4:
                                  result = _tmp;
                                  return [
                                      3,
                                      7
                                  ];
                              case 5:
                                  parseError = _state.sent();
                                  return [
                                      4,
                                      response.text().catch(function() {
                                          return "Unable to read response text";
                                      })
                                  ];
                              case 6:
                                  responseText = _state.sent();
                                  return [
                                      2,
                                      {
                                          result: global_constants.SCORM_FALSE,
                                          errorCode: this.error_codes.GENERAL_COMMIT_FAILURE || 391,
                                          errorMessage: "Failed to parse LMS response: ".concat(_instanceof$6(parseError, Error) ? parseError.message : String(parseError)),
                                          errorDetails: JSON.stringify({
                                              status: response.status,
                                              statusText: response.statusText,
                                              url: response.url,
                                              responseText: responseText.substring(0, 500),
                                              // Limit response text to avoid huge logs
                                              parseError: _instanceof$6(parseError, Error) ? parseError.message : String(parseError)
                                          })
                                      }
                                  ];
                              case 7:
                                  if (!Object.hasOwnProperty.call(result, "errorCode")) {
                                      result.errorCode = this._isSuccessResponse(response, result) ? 0 : this.error_codes.GENERAL_COMMIT_FAILURE || 391;
                                  }
                                  if (!this._isSuccessResponse(response, result)) {
                                      result.errorDetails = _object_spread$5({
                                          status: response.status,
                                          statusText: response.statusText,
                                          url: response.url
                                      }, result.errorDetails);
                                  }
                                  return [
                                      2,
                                      result
                                  ];
                          }
                      });
                  }).call(this);
              }
          },
          {
              /**
     * Determines if a response is successful based on status code and result
     * @param {Response} response - The HTTP response
     * @param {ResultObject} result - The parsed result object
     * @return {boolean} - Whether the response is successful
     * @private
     */ key: "_isSuccessResponse",
              value: function _isSuccessResponse(response, result) {
                  var value = result.result;
                  return response.status >= 200 && response.status <= 299 && (value === true || value === "true" || value === global_constants.SCORM_TRUE);
              }
          },
          {
              /**
     * Updates the service settings
     * @param {Settings} settings - The new settings
     */ key: "updateSettings",
              value: function updateSettings(settings) {
                  this.settings = settings;
              }
          }
      ]);
      return AsynchronousHttpService;
  }();

  function _class_call_check$j(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$j(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$j(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$j(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _instanceof$5(left, right) {
      "@swc/helpers - instanceof";
      if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
          return !!right[Symbol.hasInstance](left);
      } else return left instanceof right;
  }
  function _type_of$h(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$h = Object.defineProperty;
  var __defNormalProp$h = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$h(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$h = function __publicField(obj, key, value) {
      return __defNormalProp$h(obj, (_type_of$h(key)) !== "symbol" ? key + "" : key, value);
  };
  function getErrorCode(errorCodes, key) {
      var code = errorCodes[key];
      if (code === void 0) {
          var _errorCodes_GENERAL;
          if (typeof console !== "undefined" && console.warn) {
              console.warn("CMIValueAccessService: Unknown error code key: ".concat(key));
          }
          return (_errorCodes_GENERAL = errorCodes["GENERAL"]) !== null && _errorCodes_GENERAL !== void 0 ? _errorCodes_GENERAL : 0;
      }
      return code;
  }
  var CMIValueAccessService = /*#__PURE__*/ function() {
      function CMIValueAccessService(context) {
          _class_call_check$j(this, CMIValueAccessService);
          __publicField$h(this, "context");
          this.context = context;
      }
      _create_class$j(CMIValueAccessService, [
          {
              /**
     * Gets the appropriate error code for undefined data model elements.
     * Both SCORM 2004 and SCORM 1.2 use UNDEFINED_DATA_MODEL (401): an
     * unrecognized element is "Not implemented", not a general exception. SCORM
     * 1.2 previously returned GENERAL (101) here, which is non-conformant — the
     * ADL 1.2 CTS and the SCORM 1.2 RTE spec expect 401 for an unknown element.
     */ key: "getUndefinedDataModelErrorCode",
              value: function getUndefinedDataModelErrorCode() {
                  return getErrorCode(this.context.errorCodes, "UNDEFINED_DATA_MODEL");
              }
          },
          {
              /**
     * Sets a value on a CMI element path
     *
     * @param {string} methodName - The API method name for logging
     * @param {boolean} scorm2004 - Whether this is SCORM 2004
     * @param {string} CMIElement - The CMI element path
     * @param {string} value - The value to set (all SCORM values are strings)
     * @return {string} "true" or "false"
     */ key: "setCMIValue",
              value: function setCMIValue(methodName, scorm2004, CMIElement, value) {
                  if (!CMIElement || CMIElement === "") {
                      if (scorm2004) {
                          this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "GENERAL_SET_FAILURE"), "The data model element was not specified");
                      }
                      return global_constants.SCORM_FALSE;
                  }
                  this.context.setLastErrorCode("0");
                  var structure = splitCMIElement(CMIElement);
                  var refObject = this.context.getDataModel();
                  var returnValue = global_constants.SCORM_FALSE;
                  var foundFirstIndex = false;
                  var invalidErrorMessage = "The data model element passed to ".concat(methodName, " (").concat(CMIElement, ") is not a valid SCORM data model element.");
                  var invalidErrorCode = this.getUndefinedDataModelErrorCode();
                  var createdEntries = [];
                  try {
                      for(var idx = 0; idx < structure.length; idx++){
                          var attribute = structure[idx];
                          if (idx === structure.length - 1) {
                              returnValue = this.setFinalAttribute(refObject, attribute, value, CMIElement, scorm2004, invalidErrorCode, invalidErrorMessage);
                              break;
                          } else {
                              var traverseResult = this.traverseToNextLevel(refObject, structure, idx, value, CMIElement, scorm2004, foundFirstIndex, invalidErrorCode, invalidErrorMessage, createdEntries);
                              if (traverseResult.error) {
                                  break;
                              }
                              refObject = traverseResult.refObject;
                              idx = traverseResult.idx;
                              foundFirstIndex = traverseResult.foundFirstIndex;
                          }
                      }
                  } finally{
                      if (returnValue !== global_constants.SCORM_TRUE && this.context.isInitialized()) {
                          var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                          try {
                              for(var _iterator = createdEntries.reverse()[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                                  var collection = _step.value;
                                  collection.childArray.pop();
                              }
                          } catch (err) {
                              _didIteratorError = true;
                              _iteratorError = err;
                          } finally{
                              try {
                                  if (!_iteratorNormalCompletion && _iterator.return != null) {
                                      _iterator.return();
                                  }
                              } finally{
                                  if (_didIteratorError) {
                                      throw _iteratorError;
                                  }
                              }
                          }
                      }
                  }
                  if (returnValue === global_constants.SCORM_FALSE) {
                      this.context.apiLog(methodName, "There was an error setting the value for: ".concat(CMIElement, ", value of: ").concat(value), LogLevelEnum.WARN);
                  }
                  return returnValue;
              }
          },
          {
              /**
     * Gets a value from a CMI element path
     *
     * @param {string} methodName - The API method name for logging
     * @param {boolean} scorm2004 - Whether this is SCORM 2004
     * @param {string} CMIElement - The CMI element path
     * @return The value at the element path, or empty string on error (per SCORM spec)
     */ key: "getCMIValue",
              value: function getCMIValue(methodName, scorm2004, CMIElement) {
                  if (!CMIElement || CMIElement === "") {
                      if (scorm2004) {
                          this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "GENERAL_GET_FAILURE"), "The data model element was not specified");
                      }
                      return "";
                  }
                  if (scorm2004 && CMIElement.endsWith("._version") && CMIElement !== "cmi._version") {
                      this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "GENERAL_GET_FAILURE"), "The _version keyword was used incorrectly");
                      return "";
                  }
                  this.context.setLastErrorCode("0");
                  var structure = splitCMIElement(CMIElement);
                  var refObject = this.context.getDataModel();
                  var attribute = null;
                  var foundFirstIndex = false;
                  var uninitializedErrorMessage = "The data model element passed to ".concat(methodName, " (").concat(CMIElement, ") has not been initialized.");
                  var invalidErrorMessage = "The data model element passed to ".concat(methodName, " (").concat(CMIElement, ") is not a valid SCORM data model element.");
                  var invalidErrorCode = this.getUndefinedDataModelErrorCode();
                  for(var idx = 0; idx < structure.length; idx++){
                      attribute = structure[idx];
                      var validationResult = this.validateGetAttribute(refObject, attribute, CMIElement, scorm2004, invalidErrorCode, invalidErrorMessage, idx === structure.length - 1);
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
                      if (_instanceof$5(refObject, CMIArray)) {
                          var arrayResult = this.handleGetArrayAccess(refObject, structure, idx, CMIElement, scorm2004, foundFirstIndex, uninitializedErrorMessage);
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
                              this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "CHILDREN_ERROR"), void 0);
                          } else if (attribute === "_count") {
                              this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "COUNT_ERROR"), void 0);
                          }
                      }
                      return "";
                  }
                  return refObject;
              }
          },
          {
              /**
     * Sets the final attribute value in the CMI path
     */ key: "setFinalAttribute",
              value: function setFinalAttribute(refObject, attribute, value, CMIElement, scorm2004, invalidErrorCode, invalidErrorMessage) {
                  if (scorm2004 && (attribute === null || attribute === void 0 ? void 0 : attribute.startsWith(TARGET_ATTRIBUTE_PREFIX))) {
                      if (this.context.isInitialized()) {
                          this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "READ_ONLY_ELEMENT"));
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
                          this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "TYPE_MISMATCH"));
                          return global_constants.SCORM_FALSE;
                      }
                  }
                  if (!scorm2004 || this.context.getLastErrorCode() === "0") {
                      if (typeof attribute === "undefined" || attribute === "__proto__" || attribute === "constructor") {
                          this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
                          return global_constants.SCORM_FALSE;
                      }
                      if (scorm2004 && attribute === "id" && this.context.isInitialized()) {
                          var duplicateError = this.context.checkForDuplicateId(CMIElement, value);
                          if (duplicateError) {
                              this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "GENERAL_SET_FAILURE"));
                              return global_constants.SCORM_FALSE;
                          }
                      }
                      refObject[attribute] = value;
                      return global_constants.SCORM_TRUE;
                  }
                  return global_constants.SCORM_FALSE;
              }
          },
          {
              /**
     * Traverses to the next level in the CMI path
     */ key: "traverseToNextLevel",
              value: function traverseToNextLevel(refObject, structure, idx, value, CMIElement, scorm2004, foundFirstIndex, invalidErrorCode, invalidErrorMessage, createdEntries) {
                  var attribute = structure[idx];
                  if (typeof attribute === "undefined" || !this.context.checkObjectHasProperty(refObject, attribute)) {
                      this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
                      return {
                          refObject: refObject,
                          idx: idx,
                          foundFirstIndex: foundFirstIndex,
                          error: true
                      };
                  }
                  refObject = refObject[attribute];
                  if (!refObject) {
                      this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
                      return {
                          refObject: refObject,
                          idx: idx,
                          foundFirstIndex: foundFirstIndex,
                          error: true
                      };
                  }
                  if (_instanceof$5(refObject, CMIArray)) {
                      var arrayResult = this.handleSetArrayAccess(refObject, structure, idx, value, CMIElement, scorm2004, foundFirstIndex, invalidErrorCode, invalidErrorMessage, createdEntries);
                      if (arrayResult.error) {
                          return {
                              refObject: refObject,
                              idx: idx,
                              foundFirstIndex: foundFirstIndex,
                              error: true
                          };
                      }
                      return arrayResult;
                  }
                  return {
                      refObject: refObject,
                      idx: idx,
                      foundFirstIndex: foundFirstIndex,
                      error: false
                  };
              }
          },
          {
              /**
     * Handles array access during set operations
     */ key: "handleSetArrayAccess",
              value: function handleSetArrayAccess(refObject, structure, idx, value, CMIElement, scorm2004, foundFirstIndex, invalidErrorCode, invalidErrorMessage, createdEntries) {
                  var _structure_;
                  var index = writeTraversalIndex((_structure_ = structure[idx + 1]) !== null && _structure_ !== void 0 ? _structure_ : "", scorm2004, refObject.childArray.length);
                  if (index === null) {
                      this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, scorm2004 ? "GENERAL_SET_FAILURE" : "ARGUMENT_ERROR"));
                      return {
                          refObject: refObject,
                          idx: idx,
                          foundFirstIndex: foundFirstIndex,
                          error: true
                      };
                  }
                  if (!isNaN(index)) {
                      var item = refObject.childArray[index];
                      if (item) {
                          return {
                              refObject: item,
                              idx: idx + 1,
                              foundFirstIndex: true,
                              error: false
                          };
                      } else {
                          if (index > refObject.childArray.length) {
                              var errorCode = scorm2004 ? getErrorCode(this.context.errorCodes, "GENERAL_SET_FAILURE") : getErrorCode(this.context.errorCodes, "ARGUMENT_ERROR");
                              this.context.throwSCORMError(CMIElement, errorCode, "Cannot set array element at index ".concat(index, ". Array indices must be sequential. Current array length is ").concat(refObject.childArray.length, ", expected index ").concat(refObject.childArray.length, "."));
                              return {
                                  refObject: refObject,
                                  idx: idx,
                                  foundFirstIndex: foundFirstIndex,
                                  error: true
                              };
                          }
                          var newChild = this.context.getChildElement(CMIElement, value, foundFirstIndex);
                          if (!newChild) {
                              if (this.context.getLastErrorCode() === "0") {
                                  this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
                              }
                              return {
                                  refObject: refObject,
                                  idx: idx,
                                  foundFirstIndex: foundFirstIndex,
                                  error: true
                              };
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
                  return {
                      refObject: refObject,
                      idx: idx,
                      foundFirstIndex: foundFirstIndex,
                      error: false
                  };
              }
          },
          {
              /**
     * Validates an attribute during get operations
     */ key: "validateGetAttribute",
              value: function validateGetAttribute(refObject, attribute, CMIElement, scorm2004, invalidErrorCode, invalidErrorMessage, isFinalAttribute) {
                  if (!scorm2004) {
                      if (isFinalAttribute) {
                          if (typeof attribute === "undefined" || !this.context.checkObjectHasProperty(refObject, attribute)) {
                              if (attribute === "_children") {
                                  this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "CHILDREN_ERROR"));
                              } else if (attribute === "_count") {
                                  this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "COUNT_ERROR"));
                              } else {
                                  this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
                              }
                              return {
                                  error: true
                              };
                          }
                      }
                  } else {
                      var attrStr = String(attribute);
                      if (attrStr.startsWith(TARGET_ATTRIBUTE_PREFIX) && typeof refObject._isTargetValid == "function") {
                          var target = attrStr.substring(TARGET_ATTRIBUTE_PREFIX.length, attrStr.length - 1);
                          return {
                              error: false,
                              returnValue: refObject._isTargetValid(target)
                          };
                      } else if (typeof attribute === "undefined" || !this.context.checkObjectHasProperty(refObject, attribute)) {
                          if (attribute === "_children") {
                              this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "GENERAL_GET_FAILURE"), "The data model element does not have children");
                              return {
                                  error: true
                              };
                          } else if (attribute === "_count") {
                              this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "GENERAL_GET_FAILURE"), "The data model element is not a collection and therefore does not have a count");
                              return {
                                  error: true
                              };
                          }
                          this.context.throwSCORMError(CMIElement, invalidErrorCode, invalidErrorMessage);
                          return {
                              error: true
                          };
                      }
                  }
                  return {
                      error: false
                  };
              }
          },
          {
              /**
     * Handles array access during get operations
     */ key: "handleGetArrayAccess",
              value: function handleGetArrayAccess(refObject, structure, idx, CMIElement, scorm2004, foundFirstIndex, uninitializedErrorMessage) {
                  var _structure_;
                  var index = readTraversalIndex((_structure_ = structure[idx + 1]) !== null && _structure_ !== void 0 ? _structure_ : "");
                  if (!isNaN(index)) {
                      var item = refObject.childArray[index];
                      if (index < refObject.childArray.length && item) {
                          return {
                              refObject: item,
                              idx: idx + 1,
                              foundFirstIndex: true,
                              error: false
                          };
                      } else if (scorm2004) {
                          this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, "GENERAL_GET_FAILURE"), uninitializedErrorMessage);
                          return {
                              refObject: refObject,
                              idx: idx,
                              foundFirstIndex: foundFirstIndex,
                              error: true
                          };
                      } else {
                          var collectionPath = structure.slice(0, idx + 1).join(".");
                          var interactionSubcollectionCount = collectionPath === "cmi.interactions" && index === refObject.childArray.length && /^cmi\.interactions\.\d+\.(objectives|correct_responses)\._count$/.test(CMIElement);
                          if (interactionSubcollectionCount) {
                              var child = this.context.getChildElement(CMIElement, "", foundFirstIndex);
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
                          var interactionCollection = collectionPath === "cmi.interactions" || /^cmi\.interactions\.\d+\.(objectives|correct_responses)$/.test(collectionPath);
                          this.context.throwSCORMError(CMIElement, getErrorCode(this.context.errorCodes, interactionCollection ? "WRITE_ONLY_ELEMENT" : "ARGUMENT_ERROR"));
                          return {
                              refObject: refObject,
                              idx: idx,
                              foundFirstIndex: foundFirstIndex,
                              error: true
                          };
                      }
                  }
                  return {
                      refObject: refObject,
                      idx: idx,
                      foundFirstIndex: foundFirstIndex,
                      error: false
                  };
              }
          }
      ]);
      return CMIValueAccessService;
  }();

  function _class_call_check$i(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$i(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$i(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$i(Constructor.prototype, protoProps);
      if (staticProps) _defineProperties$i(Constructor, staticProps);
      return Constructor;
  }
  function _type_of$g(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$g = Object.defineProperty;
  var __defNormalProp$g = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$g(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$g = function __publicField(obj, key, value) {
      return __defNormalProp$g(obj, (typeof key === "undefined" ? "undefined" : _type_of$g(key)) !== "symbol" ? key + "" : key, value);
  };
  var _LoggingService = /*#__PURE__*/ function() {
      function _LoggingService() {
          _class_call_check$i(this, _LoggingService);
          __publicField$g(this, "_logLevel", LogLevelEnum.ERROR);
          __publicField$g(this, "_logHandler");
          this._logHandler = defaultLogHandler;
      }
      _create_class$i(_LoggingService, [
          {
              /**
     * Set the log level
     *
     * @param {LogLevel} level - The log level to set
     */ key: "setLogLevel",
              value: function setLogLevel(level) {
                  this._logLevel = level;
              }
          },
          {
              /**
     * Get the current log level
     *
     * @returns {LogLevel} The current log level
     */ key: "getLogLevel",
              value: function getLogLevel() {
                  return this._logLevel;
              }
          },
          {
              /**
     * Set a custom log handler
     *
     * @param {Function} handler - The function to handle log messages
     */ key: "setLogHandler",
              value: function setLogHandler(handler) {
                  this._logHandler = handler;
              }
          },
          {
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
     */ key: "log",
              value: function log(messageLevel, logMessage) {
                  if (this.shouldLog(messageLevel)) {
                      this._logHandler(messageLevel, logMessage);
                  }
              }
          },
          {
              /**
     * Log a message at ERROR level
     *
     * @param {string} logMessage - The message to log
     */ key: "error",
              value: function error(logMessage) {
                  this.log(LogLevelEnum.ERROR, logMessage);
              }
          },
          {
              /**
     * Log a message at WARN level
     *
     * @param {string} logMessage - The message to log
     */ key: "warn",
              value: function warn(logMessage) {
                  this.log(LogLevelEnum.WARN, logMessage);
              }
          },
          {
              /**
     * Log a message at INFO level
     *
     * @param {string} logMessage - The message to log
     */ key: "info",
              value: function info(logMessage) {
                  this.log(LogLevelEnum.INFO, logMessage);
              }
          },
          {
              /**
     * Log a message at DEBUG level
     *
     * @param {string} logMessage - The message to log
     */ key: "debug",
              value: function debug(logMessage) {
                  this.log(LogLevelEnum.DEBUG, logMessage);
              }
          },
          {
              /**
     * Determine if a message should be logged based on its level and the current log level
     *
     * @param {LogLevel} messageLevel - The level of the message
     * @returns {boolean} Whether the message should be logged
     */ key: "shouldLog",
              value: function shouldLog(messageLevel) {
                  var numericMessageLevel = this.getNumericLevel(messageLevel);
                  var numericLogLevel = this.getNumericLevel(this._logLevel);
                  return numericMessageLevel >= numericLogLevel;
              }
          },
          {
              /**
     * Convert a log level to its numeric value
     *
     * @param {LogLevel} level - The log level to convert
     * @returns {number} The numeric value of the log level
     */ key: "getNumericLevel",
              value: function getNumericLevel(level) {
                  if (level === void 0) return LogLevelEnum.NONE;
                  if (typeof level === "number") return level;
                  var normalized = typeof level === "string" ? level.toUpperCase() : level;
                  switch(normalized){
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
      ], [
          {
              key: "getInstance",
              value: /**
     * Get the singleton instance of LoggingService
     *
     * @returns {LoggingService} The singleton instance
     */ function getInstance() {
                  if (!_LoggingService._instance) {
                      _LoggingService._instance = new _LoggingService();
                  }
                  return _LoggingService._instance;
              }
          }
      ]);
      return _LoggingService;
  }();
  __publicField$g(_LoggingService, "_instance");
  var LoggingService = _LoggingService;
  function getLoggingService() {
      return LoggingService.getInstance();
  }

  function _class_call_check$h(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$h(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$h(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$h(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _instanceof$4(left, right) {
      "@swc/helpers - instanceof";
      if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
          return !!right[Symbol.hasInstance](left);
      } else return left instanceof right;
  }
  function _type_of$f(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$f = Object.defineProperty;
  var __defNormalProp$f = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$f(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$f = function __publicField(obj, key, value) {
      return __defNormalProp$f(obj, (typeof key === "undefined" ? "undefined" : _type_of$f(key)) !== "symbol" ? key + "" : key, value);
  };
  var ErrorHandlingService = /*#__PURE__*/ function() {
      function ErrorHandlingService(errorCodes, apiLog, getLmsErrorMessageDetails, loggingService) {
          _class_call_check$h(this, ErrorHandlingService);
          __publicField$f(this, "_lastErrorCode", "0");
          __publicField$f(this, "_lastDiagnostic", "");
          __publicField$f(this, "_errorCodes");
          __publicField$f(this, "_apiLog");
          __publicField$f(this, "_getLmsErrorMessageDetails");
          __publicField$f(this, "_loggingService");
          this._errorCodes = errorCodes;
          this._apiLog = apiLog;
          this._getLmsErrorMessageDetails = getLmsErrorMessageDetails;
          this._loggingService = loggingService || getLoggingService();
      }
      _create_class$h(ErrorHandlingService, [
          {
              key: "lastErrorCode",
              get: /**
     * Get the last error code
     *
     * @return {string} - The last error code
     */ function get() {
                  return this._lastErrorCode;
              },
              set: /**
     * Set the last error code
     *
     * @param {string} errorCode - The error code to set
     */ function set(errorCode) {
                  this._lastErrorCode = errorCode;
              }
          },
          {
              key: "lastDiagnostic",
              get: /**
     * Get the last custom diagnostic message
     *
     * @return {string} - The last custom diagnostic message, or empty string if none
     */ function get() {
                  return this._lastDiagnostic;
              }
          },
          {
              /**
     * Throws a SCORM error
     *
     * @param {string} CMIElement
     * @param {number} errorNumber - The error number
     * @param {string} message - The error message
     * @throws {ValidationError} - If throwException is true, throws a ValidationError
     */ key: "throwSCORMError",
              value: function throwSCORMError(CMIElement, errorNumber, message) {
                  var messageLevel = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : LogLevelEnum.ERROR;
                  this._lastDiagnostic = message || "";
                  if (!message) {
                      message = this._getLmsErrorMessageDetails(errorNumber, true);
                  }
                  var formattedMessage = "SCORM Error ".concat(errorNumber, ": ").concat(message).concat(CMIElement ? " [Element: ".concat(CMIElement, "]") : "");
                  this._apiLog("throwSCORMError", errorNumber + ": " + message, messageLevel, CMIElement);
                  this._loggingService.log(messageLevel, formattedMessage);
                  this._lastErrorCode = String(errorNumber);
              }
          },
          {
              /**
     * Clears the last SCORM error code on success.
     *
     * @param {string} success - Whether the operation was successful
     */ key: "clearSCORMError",
              value: function clearSCORMError(success) {
                  if (success !== void 0 && success !== global_constants.SCORM_FALSE) {
                      this._lastErrorCode = "0";
                  }
              }
          },
          {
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
     */ key: "handleValueAccessException",
              value: function handleValueAccessException(CMIElement, e, returnValue) {
                  if (_instanceof$4(e, ValidationError)) {
                      var validationError = e;
                      this._lastErrorCode = String(validationError.errorCode);
                      this._lastDiagnostic = "";
                      var errorMessage = "Validation Error ".concat(validationError.errorCode, ": ").concat(validationError.message, " [Element: ").concat(CMIElement, "]");
                      this._loggingService.warn(errorMessage);
                      returnValue = global_constants.SCORM_FALSE;
                  } else if (_instanceof$4(e, Error)) {
                      var errorType = e.constructor.name;
                      var errorMessage1 = "".concat(errorType, ": ").concat(e.message, " [Element: ").concat(CMIElement, "]");
                      var stackTrace = e.stack || "";
                      this._loggingService.error("".concat(errorMessage1, "\n").concat(stackTrace));
                      this.throwSCORMError(CMIElement, this._errorCodes.GENERAL, "".concat(errorType, ": ").concat(e.message));
                      returnValue = global_constants.SCORM_FALSE;
                  } else {
                      var errorMessage2 = "Unknown error occurred while accessing [Element: ".concat(CMIElement, "]");
                      this._loggingService.error(errorMessage2);
                      try {
                          var errorDetails = JSON.stringify(e);
                          this._loggingService.error("Error details: ".concat(errorDetails));
                      } catch (jsonError) {
                          this._loggingService.error("Could not stringify error object for details");
                      }
                      this.throwSCORMError(CMIElement, this._errorCodes.GENERAL, "Unknown error");
                      returnValue = global_constants.SCORM_FALSE;
                  }
                  return returnValue;
              }
          },
          {
              key: "errorCodes",
              get: /**
     * Get the error codes object
     *
     * @return {ErrorCode} - The error codes object
     */ function get() {
                  return this._errorCodes;
              }
          }
      ]);
      return ErrorHandlingService;
  }();
  function createErrorHandlingService(errorCodes, apiLog, getLmsErrorMessageDetails, loggingService) {
      return new ErrorHandlingService(errorCodes, apiLog, getLmsErrorMessageDetails, loggingService);
  }

  function _class_call_check$g(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$g(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$g(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$g(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _type_of$e(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$e = Object.defineProperty;
  var __defNormalProp$e = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$e(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$e = function __publicField(obj, key, value) {
      return __defNormalProp$e(obj, (typeof key === "undefined" ? "undefined" : _type_of$e(key)) !== "symbol" ? key + "" : key, value);
  };
  var EventService = /*#__PURE__*/ function() {
      function EventService(apiLog) {
          _class_call_check$g(this, EventService);
          // Map of function names to listeners for faster lookups
          __publicField$e(this, "listenerMap", /* @__PURE__ */ new Map());
          // Total count of listeners for logging
          __publicField$e(this, "listenerCount", 0);
          // Function to log API messages
          __publicField$e(this, "apiLog");
          this.apiLog = apiLog;
      }
      _create_class$g(EventService, [
          {
              /**
     * Parses a listener name into its components
     *
     * @param {string} listenerName - The name of the listener
     * @returns {ParsedListener|null} - The parsed listener information or null if invalid
     */ key: "parseListenerName",
              value: function parseListenerName(listenerName) {
                  if (!listenerName) return null;
                  var listenerSplit = listenerName.split(".");
                  var functionName = listenerSplit[0];
                  var CMIElement = null;
                  if (listenerSplit.length > 1) {
                      CMIElement = listenerName.replace("".concat(functionName, "."), "");
                  }
                  return {
                      functionName: functionName !== null && functionName !== void 0 ? functionName : listenerName,
                      CMIElement: CMIElement
                  };
              }
          },
          {
              /**
     * Provides a mechanism for attaching to a specific SCORM event
     *
     * @param {string} listenerName - The name of the listener
     * @param {Function} callback - The callback function to execute when the event occurs
     */ key: "on",
              value: function on(listenerName, callback) {
                  if (!callback) return;
                  var listenerFunctions = listenerName.split(" ");
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = listenerFunctions[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var listenerFunction = _step.value;
                          var _this_listenerMap_get;
                          var parsedListener = this.parseListenerName(listenerFunction);
                          if (!parsedListener) continue;
                          var functionName = parsedListener.functionName, CMIElement = parsedListener.CMIElement;
                          var listeners = (_this_listenerMap_get = this.listenerMap.get(functionName)) !== null && _this_listenerMap_get !== void 0 ? _this_listenerMap_get : [];
                          listeners.push({
                              functionName: functionName,
                              CMIElement: CMIElement,
                              callback: callback
                          });
                          this.listenerMap.set(functionName, listeners);
                          this.listenerCount++;
                          this.apiLog("on", "Added event listener: ".concat(this.listenerCount), LogLevelEnum.INFO, functionName);
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
              }
          },
          {
              /**
     * Provides a mechanism for detaching a specific SCORM event listener
     *
     * @param {string} listenerName - The name of the listener to remove
     * @param {Function} callback - The callback function to remove
     */ key: "off",
              value: function off(listenerName, callback) {
                  if (!callback) return;
                  var listenerFunctions = listenerName.split(" ");
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      var _this, _loop = function() {
                          var listenerFunction = _step.value;
                          var parsedListener = _this.parseListenerName(listenerFunction);
                          if (!parsedListener) return "continue";
                          var functionName = parsedListener.functionName, CMIElement = parsedListener.CMIElement;
                          var listeners = _this.listenerMap.get(functionName);
                          if (!listeners) return "continue";
                          var removeIndex = listeners.findIndex(function(obj) {
                              return obj.CMIElement === CMIElement && obj.callback === callback;
                          });
                          if (removeIndex !== -1) {
                              listeners.splice(removeIndex, 1);
                              _this.listenerCount--;
                              if (listeners.length === 0) {
                                  _this.listenerMap.delete(functionName);
                              }
                              _this.apiLog("off", "Removed event listener: ".concat(_this.listenerCount), LogLevelEnum.INFO, functionName);
                          }
                      };
                      for(var _iterator = listenerFunctions[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true)_this = this, _loop();
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
              }
          },
          {
              /**
     * Provides a mechanism for clearing all listeners from a specific SCORM event
     *
     * Note: clear() differs from off() in CMIElement matching behavior:
     * - clear() with CMIElement=null removes ALL listeners for the function
     * - off() requires exact CMIElement match AND callback match
     * This allows clear() to remove all listeners at once, while off() is surgical.
     *
     * @param {string} listenerName - The name of the listener to clear
     */ key: "clear",
              value: function clear(listenerName) {
                  var listenerFunctions = listenerName.split(" ");
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      var _this, _loop = function() {
                          var listenerFunction = _step.value;
                          var parsedListener = _this.parseListenerName(listenerFunction);
                          if (!parsedListener) return "continue";
                          var functionName = parsedListener.functionName, CMIElement = parsedListener.CMIElement;
                          if (_this.listenerMap.has(functionName)) {
                              var listeners = _this.listenerMap.get(functionName);
                              var newListeners = CMIElement === null ? [] : listeners.filter(function(obj) {
                                  return obj.CMIElement !== CMIElement;
                              });
                              _this.listenerCount -= listeners.length - newListeners.length;
                              if (newListeners.length === 0) {
                                  _this.listenerMap.delete(functionName);
                              } else {
                                  _this.listenerMap.set(functionName, newListeners);
                              }
                          }
                      };
                      for(var _iterator = listenerFunctions[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true)_this = this, _loop();
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
              }
          },
          {
              /**
     * Processes any 'on' listeners that have been created
     *
     * @param {string} functionName - The name of the function that triggered the event
     * @param {string} CMIElement - The CMI element that was affected
     * @param {any} value - The value that was set
     * @param {CommitEventContext} context - Optional context for commit lifecycle events
     */ key: "processListeners",
              value: function processListeners(functionName, CMIElement, value, context) {
                  this.apiLog(functionName, value, LogLevelEnum.INFO, CMIElement);
                  var listeners = this.listenerMap.get(functionName);
                  if (!listeners) return;
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = listeners[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var listener = _step.value;
                          var listenerHasCMIElement = !!listener.CMIElement;
                          var CMIElementsMatch = false;
                          if (CMIElement && listener.CMIElement) {
                              if (listener.CMIElement.endsWith("*")) {
                                  var prefix = listener.CMIElement.slice(0, -1);
                                  CMIElementsMatch = CMIElement.startsWith(prefix);
                              } else {
                                  CMIElementsMatch = listener.CMIElement === CMIElement;
                              }
                          }
                          if (!listenerHasCMIElement || CMIElementsMatch) {
                              this.apiLog("processListeners", "Processing listener: ".concat(listener.functionName), LogLevelEnum.DEBUG, CMIElement);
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
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
              }
          },
          {
              /**
     * Resets the event service by clearing all listeners
     */ key: "reset",
              value: function reset() {
                  this.listenerMap.clear();
                  this.listenerCount = 0;
              }
          }
      ]);
      return EventService;
  }();

  function _array_like_to_array$4(arr, len) {
      if (len == null || len > arr.length) len = arr.length;
      for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
      return arr2;
  }
  function _array_with_holes$3(arr) {
      if (Array.isArray(arr)) return arr;
  }
  function _class_call_check$f(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$f(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$f(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$f(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _define_property$4(obj, key, value) {
      if (key in obj) {
          Object.defineProperty(obj, key, {
              value: value,
              enumerable: true,
              configurable: true,
              writable: true
          });
      } else obj[key] = value;
      return obj;
  }
  function _instanceof$3(left, right) {
      "@swc/helpers - instanceof";
      if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
          return !!right[Symbol.hasInstance](left);
      } else return left instanceof right;
  }
  function _iterable_to_array_limit$3(arr, i) {
      var _i = arr == null ? null : typeof Symbol !== "undefined" && arr[Symbol.iterator] || arr["@@iterator"];
      if (_i == null) return;
      var _arr = [];
      var _n = true;
      var _d = false;
      var _s, _e;
      try {
          for(_i = _i.call(arr); !(_n = (_s = _i.next()).done); _n = true){
              _arr.push(_s.value);
              if (i && _arr.length === i) break;
          }
      } catch (err) {
          _d = true;
          _e = err;
      } finally{
          try {
              if (!_n && _i["return"] != null) _i["return"]();
          } finally{
              if (_d) throw _e;
          }
      }
      return _arr;
  }
  function _non_iterable_rest$3() {
      throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _object_spread$4(target) {
      for(var i = 1; i < arguments.length; i++){
          var source = arguments[i] != null ? arguments[i] : {};
          var ownKeys = Object.keys(source);
          if (typeof Object.getOwnPropertySymbols === "function") {
              ownKeys = ownKeys.concat(Object.getOwnPropertySymbols(source).filter(function(sym) {
                  return Object.getOwnPropertyDescriptor(source, sym).enumerable;
              }));
          }
          ownKeys.forEach(function(key) {
              _define_property$4(target, key, source[key]);
          });
      }
      return target;
  }
  function _sliced_to_array$3(arr, i) {
      return _array_with_holes$3(arr) || _iterable_to_array_limit$3(arr, i) || _unsupported_iterable_to_array$4(arr, i) || _non_iterable_rest$3();
  }
  function _type_of$d(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  function _unsupported_iterable_to_array$4(o, minLen) {
      if (!o) return;
      if (typeof o === "string") return _array_like_to_array$4(o, minLen);
      var n = Object.prototype.toString.call(o).slice(8, -1);
      if (n === "Object" && o.constructor) n = o.constructor.name;
      if (n === "Map" || n === "Set") return Array.from(o);
      if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array$4(o, minLen);
  }
  var __defProp$d = Object.defineProperty;
  var __defNormalProp$d = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$d(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$d = function __publicField(obj, key, value) {
      return __defNormalProp$d(obj, (typeof key === "undefined" ? "undefined" : _type_of$d(key)) !== "symbol" ? key + "" : key, value);
  };
  var SynchronousHttpService = /*#__PURE__*/ function() {
      function SynchronousHttpService(settings, error_codes) {
          _class_call_check$f(this, SynchronousHttpService);
          __publicField$d(this, "settings");
          __publicField$d(this, "error_codes");
          this.settings = settings;
          this.error_codes = error_codes;
      }
      _create_class$f(SynchronousHttpService, [
          {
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
     */ key: "processHttpRequest",
              value: function processHttpRequest(url, params) {
                  var immediate = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : false, metadata = arguments.length > 5 ? arguments[5] : void 0;
                  if (immediate) {
                      return this._handleImmediateRequest(url, params, metadata);
                  }
                  return this._performSyncXHR(url, params, metadata);
              }
          },
          {
              /**
     * Handles an immediate request using sendBeacon, or a synchronous XHR when sendBeacon is missing
     * @param {string} url - The URL to send the request to
     * @param {CommitObject|StringKeyMap|Array} params - The parameters to include in the request
     * @param {CommitMetadata} metadata - Metadata describing the captured commit
     * @return {ResultObject} - The result based on beacon success
     * @private
     */ key: "_handleImmediateRequest",
              value: function _handleImmediateRequest(url, params, metadata) {
                  if (typeof navigator === "undefined" || typeof navigator.sendBeacon !== "function") {
                      return this._performSyncXHR(url, params, metadata);
                  }
                  var handledPayload = metadata === void 0 ? this.settings.requestHandler(params) : this.settings.requestHandler(params, metadata);
                  var requestPayload = handledPayload !== null && handledPayload !== void 0 ? handledPayload : params;
                  var body = this._prepareRequestBody(requestPayload).body;
                  var beaconContentType = this.settings.terminationCommitContentType;
                  this._warnIfBeaconContentTypeUnsafe(url, beaconContentType);
                  var beaconSuccess = navigator.sendBeacon(url, new Blob([
                      body
                  ], {
                      type: beaconContentType
                  }));
                  return {
                      result: beaconSuccess ? "true" : "false",
                      errorCode: beaconSuccess ? 0 : this.error_codes.GENERAL_COMMIT_FAILURE || 391
                  };
              }
          },
          {
              key: "_warnIfBeaconContentTypeUnsafe",
              value: function _warnIfBeaconContentTypeUnsafe(url, contentType) {
                  if (isCrossOriginUrl(url) && !isCorsSafelistedContentType(contentType)) {
                      var _this_settings_onLogMessage, _this_settings;
                      (_this_settings_onLogMessage = (_this_settings = this.settings).onLogMessage) === null || _this_settings_onLogMessage === void 0 ? void 0 : _this_settings_onLogMessage.call(_this_settings, LogLevelEnum.WARN, 'sendBeacon to cross-origin URL with non-CORS-safelisted Content-Type "'.concat(contentType, '" may be silently dropped by the browser (Beacon cannot preflight). Use fetch (useAsynchronousCommits + asyncModeBeaconBehavior:"never") for cross-origin JSON/auth on terminate.'));
                  }
              }
          },
          {
              /**
     * Performs a synchronous XMLHttpRequest
     * @param {string} url - The URL to send the request to
     * @param {CommitObject|StringKeyMap|Array} params - The parameters to include in the request
     * @param {CommitMetadata} metadata - Metadata describing the captured commit
     * @return {ResultObject} - The result of the request
     * @private
     */ key: "_performSyncXHR",
              value: function _performSyncXHR(url, params, metadata) {
                  var handledPayload = metadata === void 0 ? this.settings.requestHandler(params) : this.settings.requestHandler(params, metadata);
                  var requestPayload = handledPayload !== null && handledPayload !== void 0 ? handledPayload : params;
                  var _this__prepareRequestBody = this._prepareRequestBody(requestPayload), body = _this__prepareRequestBody.body, contentType = _this__prepareRequestBody.contentType;
                  var xhr = new XMLHttpRequest();
                  xhr.open("POST", url, false);
                  xhr.setRequestHeader("Content-Type", contentType);
                  Object.entries(this.settings.xhrHeaders).forEach(function(param) {
                      var _param = _sliced_to_array$3(param, 2), key = _param[0], value = _param[1];
                      xhr.setRequestHeader(key, String(value));
                  });
                  if (this.settings.xhrWithCredentials) {
                      xhr.withCredentials = true;
                  }
                  try {
                      xhr.send(body);
                      return this.settings.xhrResponseHandler(xhr);
                  } catch (e) {
                      var message = _instanceof$3(e, Error) ? e.message : String(e);
                      return {
                          result: global_constants.SCORM_FALSE,
                          errorCode: this.error_codes.GENERAL_COMMIT_FAILURE || 391,
                          errorMessage: message
                      };
                  }
              }
          },
          {
              key: "performAsyncRequest",
              value: function performAsyncRequest(url, params, metadata) {
                  var _this = this;
                  return new Promise(function(resolve) {
                      var failure = function failure(error) {
                          return resolve(_object_spread$4({
                              result: global_constants.SCORM_FALSE,
                              errorCode: _this.error_codes.GENERAL_COMMIT_FAILURE || 391
                          }, _instanceof$3(error, Error) ? {
                              errorMessage: error.message
                          } : {}));
                      };
                      try {
                          var handledPayload = metadata === void 0 ? _this.settings.requestHandler(params) : _this.settings.requestHandler(params, metadata);
                          var requestPayload = handledPayload !== null && handledPayload !== void 0 ? handledPayload : params;
                          var _this__prepareRequestBody = _this._prepareRequestBody(requestPayload), body = _this__prepareRequestBody.body, contentType = _this__prepareRequestBody.contentType;
                          var xhr = new XMLHttpRequest();
                          xhr.open("POST", url, true);
                          xhr.setRequestHeader("Content-Type", contentType);
                          Object.entries(_this.settings.xhrHeaders).forEach(function(param) {
                              var _param = _sliced_to_array$3(param, 2), key = _param[0], value = _param[1];
                              xhr.setRequestHeader(key, String(value));
                          });
                          if (_this.settings.xhrWithCredentials) {
                              xhr.withCredentials = true;
                          }
                          xhr.onload = function() {
                              try {
                                  resolve(_this.settings.xhrResponseHandler(xhr));
                              } catch (error) {
                                  failure(error);
                              }
                          };
                          xhr.onerror = function() {
                              return failure();
                          };
                          xhr.ontimeout = function() {
                              return failure();
                          };
                          xhr.send(body);
                      } catch (error) {
                          failure(error);
                      }
                  });
              }
          },
          {
              /**
     * Prepares the request body and content type based on params type
     * @param {CommitObject|StringKeyMap|Array} params - The parameters to include in the request
     * @return {Object} - Object containing body and contentType
     * @private
     */ key: "_prepareRequestBody",
              value: function _prepareRequestBody(params) {
                  var body = _instanceof$3(params, Array) ? params.join("&") : JSON.stringify(params);
                  var contentType = _instanceof$3(params, Array) ? "application/x-www-form-urlencoded" : this.settings.commitRequestDataType;
                  return {
                      body: body,
                      contentType: contentType
                  };
              }
          },
          {
              /**
     * Updates the service settings
     * @param {InternalSettings} settings - The new settings
     */ key: "updateSettings",
              value: function updateSettings(settings) {
                  this.settings = settings;
              }
          }
      ]);
      return SynchronousHttpService;
  }();

  function _array_like_to_array$3(arr, len) {
      if (len == null || len > arr.length) len = arr.length;
      for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
      return arr2;
  }
  function _array_without_holes$2(arr) {
      if (Array.isArray(arr)) return _array_like_to_array$3(arr);
  }
  function asyncGeneratorStep(gen, resolve, reject, _next, _throw, key, arg) {
      try {
          var info = gen[key](arg);
          var value = info.value;
      } catch (error) {
          reject(error);
          return;
      }
      if (info.done) resolve(value);
      else Promise.resolve(value).then(_next, _throw);
  }
  function _async_to_generator(fn) {
      return function() {
          var self = this, args = arguments;
          return new Promise(function(resolve, reject) {
              var gen = fn.apply(self, args);
              function _next(value) {
                  asyncGeneratorStep(gen, resolve, reject, _next, _throw, "next", value);
              }
              function _throw(err) {
                  asyncGeneratorStep(gen, resolve, reject, _next, _throw, "throw", err);
              }
              _next(undefined);
          });
      };
  }
  function _class_call_check$e(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$e(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$e(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$e(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _define_property$3(obj, key, value) {
      if (key in obj) {
          Object.defineProperty(obj, key, {
              value: value,
              enumerable: true,
              configurable: true,
              writable: true
          });
      } else obj[key] = value;
      return obj;
  }
  function _instanceof$2(left, right) {
      "@swc/helpers - instanceof";
      if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
          return !!right[Symbol.hasInstance](left);
      } else return left instanceof right;
  }
  function _iterable_to_array$2(iter) {
      if (typeof Symbol !== "undefined" && iter[Symbol.iterator] != null || iter["@@iterator"] != null) {
          return Array.from(iter);
      }
  }
  function _non_iterable_spread$2() {
      throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _object_spread$3(target) {
      for(var i = 1; i < arguments.length; i++){
          var source = arguments[i] != null ? arguments[i] : {};
          var ownKeys = Object.keys(source);
          if (typeof Object.getOwnPropertySymbols === "function") {
              ownKeys = ownKeys.concat(Object.getOwnPropertySymbols(source).filter(function(sym) {
                  return Object.getOwnPropertyDescriptor(source, sym).enumerable;
              }));
          }
          ownKeys.forEach(function(key) {
              _define_property$3(target, key, source[key]);
          });
      }
      return target;
  }
  function ownKeys$2(object, enumerableOnly) {
      var keys = Object.keys(object);
      if (Object.getOwnPropertySymbols) {
          var symbols = Object.getOwnPropertySymbols(object);
          keys.push.apply(keys, symbols);
      }
      return keys;
  }
  function _object_spread_props$2(target, source) {
      source = source != null ? source : {};
      if (Object.getOwnPropertyDescriptors) Object.defineProperties(target, Object.getOwnPropertyDescriptors(source));
      else {
          ownKeys$2(Object(source)).forEach(function(key) {
              Object.defineProperty(target, key, Object.getOwnPropertyDescriptor(source, key));
          });
      }
      return target;
  }
  function _to_consumable_array$2(arr) {
      return _array_without_holes$2(arr) || _iterable_to_array$2(arr) || _unsupported_iterable_to_array$3(arr) || _non_iterable_spread$2();
  }
  function _ts_generator(thisArg, body) {
      var f, y, t, _ = {
          label: 0,
          sent: function() {
              if (t[0] & 1) throw t[1];
              return t[1];
          },
          trys: [],
          ops: []
      }, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype), d = Object.defineProperty;
      return d(g, "next", {
          value: verb(0)
      }), d(g, "throw", {
          value: verb(1)
      }), d(g, "return", {
          value: verb(2)
      }), typeof Symbol === "function" && d(g, Symbol.iterator, {
          value: function() {
              return this;
          }
      }), g;
      function verb(n) {
          return function(v) {
              return step([
                  n,
                  v
              ]);
          };
      }
      function step(op) {
          if (f) throw new TypeError("Generator is already executing.");
          while(g && (g = 0, op[0] && (_ = 0)), _)try {
              if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
              if (y = 0, t) op = [
                  op[0] & 2,
                  t.value
              ];
              switch(op[0]){
                  case 0:
                  case 1:
                      t = op;
                      break;
                  case 4:
                      _.label++;
                      return {
                          value: op[1],
                          done: false
                      };
                  case 5:
                      _.label++;
                      y = op[1];
                      op = [
                          0
                      ];
                      continue;
                  case 7:
                      op = _.ops.pop();
                      _.trys.pop();
                      continue;
                  default:
                      if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) {
                          _ = 0;
                          continue;
                      }
                      if (op[0] === 3 && (!t || op[1] > t[0] && op[1] < t[3])) {
                          _.label = op[1];
                          break;
                      }
                      if (op[0] === 6 && _.label < t[1]) {
                          _.label = t[1];
                          t = op;
                          break;
                      }
                      if (t && _.label < t[2]) {
                          _.label = t[2];
                          _.ops.push(op);
                          break;
                      }
                      if (t[2]) _.ops.pop();
                      _.trys.pop();
                      continue;
              }
              op = body.call(thisArg, _);
          } catch (e) {
              op = [
                  6,
                  e
              ];
              y = 0;
          } finally{
              f = t = 0;
          }
          if (op[0] & 5) throw op[1];
          return {
              value: op[0] ? op[1] : void 0,
              done: true
          };
      }
  }
  function _type_of$c(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  function _unsupported_iterable_to_array$3(o, minLen) {
      if (!o) return;
      if (typeof o === "string") return _array_like_to_array$3(o, minLen);
      var n = Object.prototype.toString.call(o).slice(8, -1);
      if (n === "Object" && o.constructor) n = o.constructor.name;
      if (n === "Map" || n === "Set") return Array.from(o);
      if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array$3(o, minLen);
  }
  var __defProp$c = Object.defineProperty;
  var __defNormalProp$c = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$c(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$c = function __publicField(obj, key, value) {
      return __defNormalProp$c(obj, (typeof key === "undefined" ? "undefined" : _type_of$c(key)) !== "symbol" ? key + "" : key, value);
  };
  var OfflineStorageService = /*#__PURE__*/ function() {
      function OfflineStorageService(settings, error_codes, apiLog, httpService) {
          var getLearnerId = arguments.length > 4 && arguments[4] !== void 0 ? arguments[4] : function() {
              return "";
          }, processListeners = arguments.length > 5 && arguments[5] !== void 0 ? arguments[5] : function() {};
          _class_call_check$e(this, OfflineStorageService);
          __publicField$c(this, "apiLog", apiLog);
          __publicField$c(this, "httpService", httpService);
          __publicField$c(this, "getLearnerId", getLearnerId);
          __publicField$c(this, "processListeners", processListeners);
          __publicField$c(this, "settings");
          __publicField$c(this, "error_codes");
          __publicField$c(this, "storeName", "scorm_again_offline_data");
          __publicField$c(this, "syncQueue", "scorm_again_sync_queue");
          __publicField$c(this, "isOnline", navigator.onLine);
          __publicField$c(this, "syncInProgress", false);
          __publicField$c(this, "boundOnlineStatusChangeHandler");
          __publicField$c(this, "boundCustomNetworkStatusHandler");
          this.settings = settings;
          this.error_codes = error_codes;
          this.boundOnlineStatusChangeHandler = this.handleOnlineStatusChange.bind(this);
          this.boundCustomNetworkStatusHandler = this.handleCustomNetworkStatus.bind(this);
          window.addEventListener("online", this.boundOnlineStatusChangeHandler);
          window.addEventListener("offline", this.boundOnlineStatusChangeHandler);
          window.addEventListener("scorm-again:network-status", this.boundCustomNetworkStatusHandler);
      }
      _create_class$e(OfflineStorageService, [
          {
              /**
     * Handle changes in online status
     */ key: "handleOnlineStatusChange",
              value: function handleOnlineStatusChange() {
                  var wasOnline = this.isOnline;
                  this.isOnline = navigator.onLine;
                  if (!wasOnline && this.isOnline) {
                      this.syncAfterReconnect();
                  } else if (wasOnline && !this.isOnline) {
                      this.apiLog("OfflineStorageService", "Device is offline, data will be stored locally", LogLevelEnum.INFO);
                  }
              }
          },
          {
              /**
     * Handle custom network status events from external code
     * This allows mobile apps or other external code to programmatically update network status
     * @param {Event} event - The custom event containing network status
     */ key: "handleCustomNetworkStatus",
              value: function handleCustomNetworkStatus(event) {
                  if (!_instanceof$2(event, CustomEvent)) {
                      this.apiLog("OfflineStorageService", "Invalid network status event received", LogLevelEnum.WARN);
                      return;
                  }
                  var online = event.detail.online;
                  if (typeof online !== "boolean") {
                      this.apiLog("OfflineStorageService", "Invalid online status value in custom event", LogLevelEnum.WARN);
                      return;
                  }
                  var wasOnline = this.isOnline;
                  this.isOnline = online;
                  this.apiLog("OfflineStorageService", "Network status updated via custom event: ".concat(online ? "online" : "offline"), LogLevelEnum.INFO);
                  if (!wasOnline && this.isOnline) {
                      this.syncAfterReconnect();
                  } else if (wasOnline && !this.isOnline) {
                      this.apiLog("OfflineStorageService", "Device is offline, data will be stored locally", LogLevelEnum.INFO);
                  }
              }
          },
          {
              /**
     * Sync queued data when the device comes back online.
     */ key: "syncAfterReconnect",
              value: function syncAfterReconnect() {
                  var _this = this;
                  if (!this.hasQueuedData(this.settings.courseId)) {
                      this.apiLog("OfflineStorageService", "Device is back online, nothing to sync", LogLevelEnum.INFO);
                      return;
                  }
                  this.apiLog("OfflineStorageService", "Device is back online, attempting to sync...", LogLevelEnum.INFO);
                  this.syncOfflineData().then(function(success) {
                      if (success) {
                          _this.apiLog("OfflineStorageService", "Sync completed successfully", LogLevelEnum.INFO);
                      } else {
                          _this.apiLog("OfflineStorageService", "Sync failed", LogLevelEnum.ERROR);
                      }
                  }, function(error) {
                      _this.apiLog("OfflineStorageService", "Error during sync: ".concat(error), LogLevelEnum.ERROR);
                  });
              }
          },
          {
              /**
     * Store commit data offline
     * @param {string} courseId - Identifier for the course
     * @param {CommitObject} commitData - The data to store offline
     * @param {OfflineCommitMetadata} metadata - Metadata captured with the original commit
     * @returns {ResultObject} - Result of the storage operation
     */ key: "storeOffline",
              value: function storeOffline(courseId, commitData, metadata) {
                  try {
                      var _ref;
                      var queueItem = _object_spread$3(_object_spread_props$2(_object_spread$3({
                          id: "".concat(courseId, "_").concat(Date.now(), "_").concat(Math.random().toString(36).substring(2, 9)),
                          courseId: courseId,
                          learnerId: (_ref = metadata === null || metadata === void 0 ? void 0 : metadata.learnerId) !== null && _ref !== void 0 ? _ref : this.getLearnerId()
                      }, (metadata === null || metadata === void 0 ? void 0 : metadata.writableSharedData) && {
                          writableSharedData: metadata.writableSharedData
                      }), {
                          timestamp: Date.now(),
                          data: commitData,
                          syncAttempts: 0
                      }), (metadata === null || metadata === void 0 ? void 0 : metadata.isTerminateCommit) !== void 0 ? {
                          isTerminateCommit: metadata.isTerminateCommit
                      } : {}, (metadata === null || metadata === void 0 ? void 0 : metadata.sequence) !== void 0 ? {
                          sequence: metadata.sequence
                      } : {});
                      var currentQueue = this.getFromStorage(this.syncQueue) || [];
                      currentQueue.push(queueItem);
                      this.saveToStorage(this.syncQueue, currentQueue);
                      this.saveToStorage("".concat(this.storeName, "_").concat(courseId), commitData);
                      this.apiLog("OfflineStorageService", "Stored data offline for course ".concat(courseId), LogLevelEnum.INFO);
                      return {
                          result: global_constants.SCORM_TRUE,
                          errorCode: 0
                      };
                  } catch (error) {
                      var _this_error_codes_GENERAL;
                      var errorMessage = _instanceof$2(error, Error) ? error.message : String(error);
                      var isQuotaError = errorMessage.includes("storage quota");
                      this.apiLog("OfflineStorageService", isQuotaError ? "storage quota exceeded - cannot store offline data for course ".concat(courseId) : "Error storing offline data: ".concat(error), LogLevelEnum.ERROR);
                      return {
                          result: global_constants.SCORM_FALSE,
                          errorCode: (_this_error_codes_GENERAL = this.error_codes.GENERAL) !== null && _this_error_codes_GENERAL !== void 0 ? _this_error_codes_GENERAL : 0
                      };
                  }
              }
          },
          {
              key: "getOfflineData",
              value: /**
     * Get the stored offline data for a course
     * @param {string} courseId - Identifier for the course
     * @returns {Promise<CommitObject|null>} - The stored data or null if not found
     */ function getOfflineData(courseId) {
                  return _async_to_generator(function() {
                      var data;
                      return _ts_generator(this, function(_state) {
                          try {
                              data = this.getFromStorage("".concat(this.storeName, "_").concat(courseId));
                              return [
                                  2,
                                  data || null
                              ];
                          } catch (error) {
                              this.apiLog("OfflineStorageService", "Error retrieving offline data: ".concat(error), LogLevelEnum.ERROR);
                              return [
                                  2,
                                  null
                              ];
                          }
                          return [
                              2
                          ];
                      });
                  }).call(this);
              }
          },
          {
              key: "getPendingOfflineData",
              value: function getPendingOfflineData(courseId, learnerId) {
                  var queue = this.getFromStorage(this.syncQueue) || [];
                  return queue.filter(function(item) {
                      return item.courseId === courseId && item.learnerId === learnerId;
                  }).map(function(param) {
                      var data = param.data, writableSharedData = param.writableSharedData;
                      return writableSharedData === void 0 || Array.isArray(data) ? data : _object_spread_props$2(_object_spread$3({}, data), {
                          sharedData: writableSharedData
                      });
                  });
              }
          },
          {
              key: "syncOfflineData",
              value: /**
     * Synchronize offline data with the LMS when connection is available
     * @returns {Promise<boolean>} - Success status of synchronization
     */ function syncOfflineData() {
                  return _async_to_generator(function() {
                      var _this, started, success, _remainingQueue, syncQueue, learnerId, matches, matchingCount, allAccepted, remainingQueue, _iteratorNormalCompletion, _didIteratorError, _iteratorError, _iterator, _step, item, _this_settings_maxSyncAttempts, maxAttempts, syncResult, error, err, syncedCount, seenIds, currentQueue, _iteratorNormalCompletion1, _didIteratorError1, _iteratorError1, _this1, _loop, _iterator1, _step1, error1;
                      return _ts_generator(this, function(_state) {
                          switch(_state.label){
                              case 0:
                                  _this = this;
                                  if (this.syncInProgress || !this.isOnline) {
                                      return [
                                          2,
                                          false
                                      ];
                                  }
                                  this.syncInProgress = true;
                                  started = false;
                                  success = false;
                                  _state.label = 1;
                              case 1:
                                  _state.trys.push([
                                      1,
                                      12,
                                      13,
                                      14
                                  ]);
                                  syncQueue = this.getFromStorage(this.syncQueue) || [];
                                  learnerId = this.getLearnerId();
                                  matches = function matches(item) {
                                      return item.courseId === _this.settings.courseId && (item.learnerId === void 0 || item.learnerId === learnerId);
                                  };
                                  matchingCount = syncQueue.filter(matches).length;
                                  if (matchingCount === 0) {
                                      return [
                                          2,
                                          false
                                      ];
                                  }
                                  started = true;
                                  this.processListeners("OfflineDataSyncing");
                                  allAccepted = true;
                                  this.apiLog("OfflineStorageService", "Found ".concat(matchingCount, " items to sync"), LogLevelEnum.INFO);
                                  remainingQueue = [];
                                  _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                                  _state.label = 2;
                              case 2:
                                  _state.trys.push([
                                      2,
                                      9,
                                      10,
                                      11
                                  ]);
                                  _iterator = syncQueue[Symbol.iterator]();
                                  _state.label = 3;
                              case 3:
                                  if (!!(_iteratorNormalCompletion = (_step = _iterator.next()).done)) return [
                                      3,
                                      8
                                  ];
                                  item = _step.value;
                                  if (!matches(item)) {
                                      remainingQueue.push(item);
                                      return [
                                          3,
                                          7
                                      ];
                                  }
                                  maxAttempts = (_this_settings_maxSyncAttempts = this.settings.maxSyncAttempts) !== null && _this_settings_maxSyncAttempts !== void 0 ? _this_settings_maxSyncAttempts : 5;
                                  if (item.syncAttempts >= maxAttempts) {
                                      this.apiLog("OfflineStorageService", "Removing abandoned item ".concat(item.id, " after ").concat(maxAttempts, " failed sync attempts"), LogLevelEnum.WARN);
                                      allAccepted = false;
                                      return [
                                          3,
                                          7
                                      ];
                                  }
                                  _state.label = 4;
                              case 4:
                                  _state.trys.push([
                                      4,
                                      6,
                                      ,
                                      7
                                  ]);
                                  return [
                                      4,
                                      this.sendDataToLMS(item.data, _object_spread$3({}, item.isTerminateCommit !== void 0 ? {
                                          isTerminateCommit: item.isTerminateCommit
                                      } : {}, item.sequence !== void 0 ? {
                                          sequence: item.sequence
                                      } : {}))
                                  ];
                              case 5:
                                  syncResult = _state.sent();
                                  if (syncResult.result === true || syncResult.result === global_constants.SCORM_TRUE) {
                                      this.apiLog("OfflineStorageService", "Successfully synced item ".concat(item.id), LogLevelEnum.INFO);
                                  } else {
                                      allAccepted = false;
                                      item.syncAttempts++;
                                      remainingQueue.push(item);
                                      this.apiLog("OfflineStorageService", "Failed to sync item ".concat(item.id, ", attempt #").concat(item.syncAttempts), LogLevelEnum.WARN);
                                  }
                                  return [
                                      3,
                                      7
                                  ];
                              case 6:
                                  error = _state.sent();
                                  allAccepted = false;
                                  item.syncAttempts++;
                                  remainingQueue.push(item);
                                  this.apiLog("OfflineStorageService", "Error syncing item ".concat(item.id, ": ").concat(error), LogLevelEnum.ERROR);
                                  return [
                                      3,
                                      7
                                  ];
                              case 7:
                                  _iteratorNormalCompletion = true;
                                  return [
                                      3,
                                      3
                                  ];
                              case 8:
                                  return [
                                      3,
                                      11
                                  ];
                              case 9:
                                  err = _state.sent();
                                  _didIteratorError = true;
                                  _iteratorError = err;
                                  return [
                                      3,
                                      11
                                  ];
                              case 10:
                                  try {
                                      if (!_iteratorNormalCompletion && _iterator.return != null) {
                                          _iterator.return();
                                      }
                                  } finally{
                                      if (_didIteratorError) {
                                          throw _iteratorError;
                                      }
                                  }
                                  return [
                                      7
                                  ];
                              case 11:
                                  syncedCount = syncQueue.length - remainingQueue.length;
                                  seenIds = new Set(syncQueue.map(function(item) {
                                      return item.id;
                                  }));
                                  currentQueue = this.getFromStorage(this.syncQueue) || [];
                                  (_remainingQueue = remainingQueue).push.apply(_remainingQueue, _to_consumable_array$2(currentQueue.filter(function(item) {
                                      return !seenIds.has(item.id);
                                  })));
                                  this.saveToStorage(this.syncQueue, remainingQueue);
                                  _iteratorNormalCompletion1 = true, _didIteratorError1 = false, _iteratorError1 = undefined;
                                  try {
                                      _loop = function() {
                                          var courseId = _step1.value;
                                          if (!remainingQueue.some(function(item) {
                                              return item.courseId === courseId;
                                          })) {
                                              _this1.removeFromStorage("".concat(_this1.storeName, "_").concat(courseId));
                                          }
                                      };
                                      for(_iterator1 = new Set(syncQueue.filter(matches).map(function(item) {
                                          return item.courseId;
                                      }))[Symbol.iterator](); !(_iteratorNormalCompletion1 = (_step1 = _iterator1.next()).done); _iteratorNormalCompletion1 = true)_this1 = this, _loop();
                                  } catch (err) {
                                      _didIteratorError1 = true;
                                      _iteratorError1 = err;
                                  } finally{
                                      try {
                                          if (!_iteratorNormalCompletion1 && _iterator1.return != null) {
                                              _iterator1.return();
                                          }
                                      } finally{
                                          if (_didIteratorError1) {
                                              throw _iteratorError1;
                                          }
                                      }
                                  }
                                  this.apiLog("OfflineStorageService", "Sync completed. ".concat(syncedCount, " items synced, ").concat(remainingQueue.length, " items remaining"), LogLevelEnum.INFO);
                                  success = allAccepted;
                                  return [
                                      2,
                                      success
                                  ];
                              case 12:
                                  error1 = _state.sent();
                                  if (!started) {
                                      started = true;
                                      this.processListeners("OfflineDataSyncing");
                                  }
                                  this.apiLog("OfflineStorageService", "Error during sync process: ".concat(error1), LogLevelEnum.ERROR);
                                  return [
                                      2,
                                      false
                                  ];
                              case 13:
                                  this.syncInProgress = false;
                                  if (started) {
                                      this.processListeners(success ? "OfflineDataSynced" : "OfflineDataSyncFailed");
                                  }
                                  return [
                                      7
                                  ];
                              case 14:
                                  return [
                                      2
                                  ];
                          }
                      });
                  }).call(this);
              }
          },
          {
              key: "sendDataToLMS",
              value: /**
     * Send data to the LMS when online
     * @param {CommitObject} data - The data to send to the LMS
     * @param {OfflineCommitMetadata} metadata - Metadata captured with the original commit
     * @returns {Promise<ResultObject>} - Result of the sync operation
     */ function sendDataToLMS(data, metadata) {
                  return _async_to_generator(function() {
                      var _this, configuredCommitUrl, _ref, _this_settings_requestHandler, lmsCommitUrl, requestUrl, commitMetadata, httpService, processedData, init, response, result, _tmp, error;
                      return _ts_generator(this, function(_state) {
                          switch(_state.label){
                              case 0:
                                  _this = this;
                                  configuredCommitUrl = this.settings.lmsCommitUrl;
                                  if (!configuredCommitUrl) {
                                      return [
                                          2,
                                          {
                                              result: global_constants.SCORM_FALSE,
                                              errorCode: this.error_codes.GENERAL || 101
                                          }
                                      ];
                                  }
                                  _state.label = 1;
                              case 1:
                                  _state.trys.push([
                                      1,
                                      11,
                                      ,
                                      12
                                  ]);
                                  lmsCommitUrl = String(configuredCommitUrl);
                                  requestUrl = (metadata === null || metadata === void 0 ? void 0 : metadata.isTerminateCommit) && this.settings.terminateCommitParam ? appendQueryParam(lmsCommitUrl, this.settings.terminateCommitParam, "true") : lmsCommitUrl;
                                  commitMetadata = _object_spread$3({
                                      isTerminateCommit: (_ref = metadata === null || metadata === void 0 ? void 0 : metadata.isTerminateCommit) !== null && _ref !== void 0 ? _ref : false,
                                      trigger: "offline-replay"
                                  }, (metadata === null || metadata === void 0 ? void 0 : metadata.sequence) !== void 0 ? {
                                      sequence: metadata.sequence
                                  } : {});
                                  httpService = this.httpService;
                                  if (!(_instanceof$2(httpService, SynchronousHttpService) && !("reportsRequestCompletion" in httpService && httpService.reportsRequestCompletion))) return [
                                      3,
                                      3
                                  ];
                                  return [
                                      4,
                                      httpService.performAsyncRequest(requestUrl, data, commitMetadata)
                                  ];
                              case 2:
                                  return [
                                      2,
                                      _state.sent()
                                  ];
                              case 3:
                                  if (!httpService) return [
                                      3,
                                      5
                                  ];
                                  return [
                                      4,
                                      new Promise(function(resolve, reject) {
                                          try {
                                              var result2 = httpService.processHttpRequest(requestUrl, data, false, _this.apiLog, function(event, _element, errorCode) {
                                                  if (event === "CommitSuccess") resolve({
                                                      result: "true",
                                                      errorCode: 0
                                                  });
                                                  if (event === "CommitError") resolve({
                                                      result: "false",
                                                      errorCode: errorCode
                                                  });
                                              }, commitMetadata, // A deferring service settles each request through this callback. If it sent
                                              // no commit event first, the replay counts as failed and stays queued.
                                              function() {
                                                  return resolve({
                                                      result: "false",
                                                      errorCode: _this.error_codes.GENERAL_COMMIT_FAILURE || 391
                                                  });
                                              });
                                              if (!httpService.reportsRequestCompletion) resolve(result2);
                                          } catch (error) {
                                              reject(error);
                                          }
                                      })
                                  ];
                              case 4:
                                  return [
                                      2,
                                      _state.sent()
                                  ];
                              case 5:
                                  processedData = (_this_settings_requestHandler = this.settings.requestHandler(data, commitMetadata)) !== null && _this_settings_requestHandler !== void 0 ? _this_settings_requestHandler : data;
                                  init = {
                                      method: "POST",
                                      mode: this.settings.fetchMode,
                                      body: Array.isArray(processedData) ? processedData.join("&") : JSON.stringify(processedData),
                                      headers: _object_spread_props$2(_object_spread$3({}, this.settings.xhrHeaders), {
                                          "Content-Type": Array.isArray(processedData) ? "application/x-www-form-urlencoded" : this.settings.commitRequestDataType
                                      })
                                  };
                                  if (this.settings.xhrWithCredentials) {
                                      init.credentials = "include";
                                  }
                                  return [
                                      4,
                                      fetch(requestUrl, init)
                                  ];
                              case 6:
                                  response = _state.sent();
                                  if (!(typeof this.settings.responseHandler === "function")) return [
                                      3,
                                      8
                                  ];
                                  return [
                                      4,
                                      this.settings.responseHandler(response)
                                  ];
                              case 7:
                                  _tmp = _state.sent();
                                  return [
                                      3,
                                      10
                                  ];
                              case 8:
                                  return [
                                      4,
                                      response.json()
                                  ];
                              case 9:
                                  _tmp = _state.sent();
                                  _state.label = 10;
                              case 10:
                                  result = _tmp;
                                  if (response.status >= 200 && response.status <= 299 && (result.result === true || result.result === global_constants.SCORM_TRUE)) {
                                      if (!Object.hasOwnProperty.call(result, "errorCode")) {
                                          result.errorCode = 0;
                                      }
                                      return [
                                          2,
                                          result
                                      ];
                                  } else {
                                      if (!Object.hasOwnProperty.call(result, "errorCode")) {
                                          result.errorCode = this.error_codes.GENERAL;
                                      }
                                      return [
                                          2,
                                          result
                                      ];
                                  }
                              case 11:
                                  error = _state.sent();
                                  this.apiLog("OfflineStorageService", "Error sending data to LMS: ".concat(error), LogLevelEnum.ERROR);
                                  return [
                                      2,
                                      {
                                          result: global_constants.SCORM_FALSE,
                                          errorCode: this.error_codes.GENERAL || 101
                                      }
                                  ];
                              case 12:
                                  return [
                                      2
                                  ];
                          }
                      });
                  }).call(this);
              }
          },
          {
              /**
     * Check if the device is currently online
     * @returns {boolean} - Online status
     */ key: "isDeviceOnline",
              value: function isDeviceOnline() {
                  return this.isOnline;
              }
          },
          {
              // noinspection JSValidateJSDoc
              /**
     * Get item from localStorage
     * @param {string} key - The key to retrieve
     * @returns {T|null} - The retrieved data
     */ key: "getFromStorage",
              value: function getFromStorage(key) {
                  var storedData = localStorage.getItem(key);
                  if (storedData) {
                      try {
                          return JSON.parse(storedData);
                      } catch (e) {
                          return null;
                      }
                  }
                  return null;
              }
          },
          {
              /**
     * Save item to localStorage
     * @param {string} key - The key to store under
     * @param {any} data - The data to store
     * @returns {void}
     * @throws {Error} Re-throws QuotaExceededError for handling upstream
     */ key: "saveToStorage",
              value: function saveToStorage(key, data) {
                  try {
                      localStorage.setItem(key, JSON.stringify(data));
                  } catch (error) {
                      if (_instanceof$2(error, DOMException) && error.name === "QuotaExceededError") {
                          throw new Error("storage quota exceeded - localStorage is full", {
                              cause: error
                          });
                      }
                      throw error;
                  }
              }
          },
          {
              key: "removeFromStorage",
              value: function removeFromStorage(key) {
                  try {
                      localStorage.removeItem(key);
                  } catch (error) {
                      if (_instanceof$2(error, DOMException) && error.name === "QuotaExceededError") {
                          throw new Error("storage quota exceeded - localStorage is full", {
                              cause: error
                          });
                      }
                      throw error;
                  }
              }
          },
          {
              key: "hasPendingOfflineData",
              value: /**
     * Check if there is pending offline data for a course
     * @param {string} courseId - Identifier for the course
     * @returns {Promise<boolean>} - Whether there is pending data
     */ function hasPendingOfflineData(courseId) {
                  return _async_to_generator(function() {
                      return _ts_generator(this, function(_state) {
                          return [
                              2,
                              this.hasQueuedData(courseId)
                          ];
                      });
                  }).call(this);
              }
          },
          {
              /**
     * Check for queued data matching the course and current learner.
     */ key: "hasQueuedData",
              value: function hasQueuedData(courseId) {
                  var queue = this.getFromStorage(this.syncQueue) || [];
                  var learnerId = this.getLearnerId();
                  return queue.some(function(item) {
                      return item.courseId === courseId && (item.learnerId === void 0 || item.learnerId === learnerId);
                  });
              }
          },
          {
              /**
     * Update the service settings
     * @param {Settings} settings - The new settings
     */ key: "updateSettings",
              value: function updateSettings(settings) {
                  this.settings = settings;
              }
          },
          {
              /**
     * Clean up event listeners
     * Should be called when the service is no longer needed
     */ key: "destroy",
              value: function destroy() {
                  window.removeEventListener("online", this.boundOnlineStatusChangeHandler);
                  window.removeEventListener("offline", this.boundOnlineStatusChangeHandler);
                  window.removeEventListener("scorm-again:network-status", this.boundCustomNetworkStatusHandler);
              }
          }
      ]);
      return OfflineStorageService;
  }();

  function _array_like_to_array$2(arr, len) {
      if (len == null || len > arr.length) len = arr.length;
      for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
      return arr2;
  }
  function _array_with_holes$2(arr) {
      if (Array.isArray(arr)) return arr;
  }
  function _array_without_holes$1(arr) {
      if (Array.isArray(arr)) return _array_like_to_array$2(arr);
  }
  function _class_call_check$d(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$d(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$d(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$d(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _define_property$2(obj, key, value) {
      if (key in obj) {
          Object.defineProperty(obj, key, {
              value: value,
              enumerable: true,
              configurable: true,
              writable: true
          });
      } else obj[key] = value;
      return obj;
  }
  function _iterable_to_array$1(iter) {
      if (typeof Symbol !== "undefined" && iter[Symbol.iterator] != null || iter["@@iterator"] != null) {
          return Array.from(iter);
      }
  }
  function _iterable_to_array_limit$2(arr, i) {
      var _i = arr == null ? null : typeof Symbol !== "undefined" && arr[Symbol.iterator] || arr["@@iterator"];
      if (_i == null) return;
      var _arr = [];
      var _n = true;
      var _d = false;
      var _s, _e;
      try {
          for(_i = _i.call(arr); !(_n = (_s = _i.next()).done); _n = true){
              _arr.push(_s.value);
              if (i && _arr.length === i) break;
          }
      } catch (err) {
          _d = true;
          _e = err;
      } finally{
          try {
              if (!_n && _i["return"] != null) _i["return"]();
          } finally{
              if (_d) throw _e;
          }
      }
      return _arr;
  }
  function _non_iterable_rest$2() {
      throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _non_iterable_spread$1() {
      throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _object_spread$2(target) {
      for(var i = 1; i < arguments.length; i++){
          var source = arguments[i] != null ? arguments[i] : {};
          var ownKeys = Object.keys(source);
          if (typeof Object.getOwnPropertySymbols === "function") {
              ownKeys = ownKeys.concat(Object.getOwnPropertySymbols(source).filter(function(sym) {
                  return Object.getOwnPropertyDescriptor(source, sym).enumerable;
              }));
          }
          ownKeys.forEach(function(key) {
              _define_property$2(target, key, source[key]);
          });
      }
      return target;
  }
  function _sliced_to_array$2(arr, i) {
      return _array_with_holes$2(arr) || _iterable_to_array_limit$2(arr, i) || _unsupported_iterable_to_array$2(arr, i) || _non_iterable_rest$2();
  }
  function _to_consumable_array$1(arr) {
      return _array_without_holes$1(arr) || _iterable_to_array$1(arr) || _unsupported_iterable_to_array$2(arr) || _non_iterable_spread$1();
  }
  function _type_of$b(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  function _unsupported_iterable_to_array$2(o, minLen) {
      if (!o) return;
      if (typeof o === "string") return _array_like_to_array$2(o, minLen);
      var n = Object.prototype.toString.call(o).slice(8, -1);
      if (n === "Object" && o.constructor) n = o.constructor.name;
      if (n === "Map" || n === "Set") return Array.from(o);
      if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array$2(o, minLen);
  }
  var __defProp$b = Object.defineProperty;
  var __defNormalProp$b = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$b(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$b = function __publicField(obj, key, value) {
      return __defNormalProp$b(obj, (typeof key === "undefined" ? "undefined" : _type_of$b(key)) !== "symbol" ? key + "" : key, value);
  };
  var DeliveryRequest = function DeliveryRequest() {
      var valid = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : false, targetActivity = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : null, exception = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : null;
      _class_call_check$d(this, DeliveryRequest);
      __publicField$b(this, "valid");
      __publicField$b(this, "targetActivity");
      __publicField$b(this, "exception");
      this.valid = valid;
      this.targetActivity = targetActivity;
      this.exception = exception;
  };
  var _DeliveryHandler = /*#__PURE__*/ function() {
      function _DeliveryHandler(activityTree, rollupProcess, globalObjectiveMap) {
          var adlNav = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : null, eventCallback = arguments.length > 4 && arguments[4] !== void 0 ? arguments[4] : null, options = arguments.length > 5 ? arguments[5] : void 0;
          _class_call_check$d(this, _DeliveryHandler);
          __publicField$b(this, "activityTree");
          __publicField$b(this, "rollupProcess");
          __publicField$b(this, "globalObjectiveMap");
          __publicField$b(this, "adlNav");
          __publicField$b(this, "eventCallback");
          __publicField$b(this, "now");
          __publicField$b(this, "defaultHideLmsUi");
          __publicField$b(this, "defaultAuxiliaryResources");
          __publicField$b(this, "_deliveryInProgress", false);
          __publicField$b(this, "contentDelivered", false);
          __publicField$b(this, "endAttemptCallback", null);
          __publicField$b(this, "checkActivityCallback", null);
          __publicField$b(this, "updateNavigationValidityCallback", null);
          __publicField$b(this, "clearSuspendedActivityCallback", null);
          this.activityTree = activityTree;
          this.rollupProcess = rollupProcess;
          this.globalObjectiveMap = globalObjectiveMap;
          this.adlNav = adlNav;
          this.eventCallback = eventCallback;
          this.now = (options === null || options === void 0 ? void 0 : options.now) || function() {
              return /* @__PURE__ */ new Date();
          };
          this.defaultHideLmsUi = (options === null || options === void 0 ? void 0 : options.defaultHideLmsUi) ? _to_consumable_array$1(options.defaultHideLmsUi) : [];
          this.defaultAuxiliaryResources = (options === null || options === void 0 ? void 0 : options.defaultAuxiliaryResources) ? options.defaultAuxiliaryResources.map(function(resource) {
              return _object_spread$2({}, resource);
          }) : [];
      }
      _create_class$d(_DeliveryHandler, [
          {
              /**
     * Set the navigation model for the current activity tree.
     * @param {ADLNav | null} adlNav Replacement navigation model
     */ key: "setAdlNav",
              value: function setAdlNav(adlNav) {
                  this.adlNav = adlNav;
              }
          },
          {
              /** @spec SCORM 2004 SN 4th Ed. DB.2 / UP.4 - commit departed attempts through the coordinator. */ key: "setEndAttemptCallback",
              value: function setEndAttemptCallback(callback) {
                  this.endAttemptCallback = callback;
              }
          },
          {
              /**
     * End active attempts on the path from current to common ancestor, exclusive.
     * @spec SCORM 2004 SN 4th Ed. UP.3 - end the old path bottom-up, excluding the common ancestor.
     * @param {Activity} currentActivity - The already-terminated current activity
     * @param {Activity} commonAncestor - The ancestor whose attempt remains active
     */ key: "terminateDescendentAttemptsProcess",
              value: function terminateDescendentAttemptsProcess(currentActivity, commonAncestor) {
                  if (currentActivity === commonAncestor) {
                      return;
                  }
                  var activity = currentActivity.parent;
                  while(activity && activity !== commonAncestor){
                      var parent = activity.parent;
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
          },
          {
              /**
     * Set callback to check activity validity
     */ key: "setCheckActivityCallback",
              value: function setCheckActivityCallback(callback) {
                  this.checkActivityCallback = callback;
              }
          },
          {
              /**
     * Set callback to update navigation validity
     */ key: "setUpdateNavigationValidityCallback",
              value: function setUpdateNavigationValidityCallback(callback) {
                  this.updateNavigationValidityCallback = callback;
              }
          },
          {
              /**
     * Set callback to clear suspended activity
     */ key: "setClearSuspendedActivityCallback",
              value: function setClearSuspendedActivityCallback(callback) {
                  this.clearSuspendedActivityCallback = callback;
              }
          },
          {
              /**
     * Check if content delivery is currently in progress
     * Used to prevent re-entrant termination requests during delivery
     */ key: "isDeliveryInProgress",
              value: function isDeliveryInProgress() {
                  return this._deliveryInProgress;
              }
          },
          {
              /**
     * Check if content has been delivered
     */ key: "hasContentBeenDelivered",
              value: function hasContentBeenDelivered() {
                  return this.contentDelivered;
              }
          },
          {
              /**
     * Reset content delivered flag
     */ key: "resetContentDelivered",
              value: function resetContentDelivered() {
                  this.contentDelivered = false;
              }
          },
          {
              /**
     * Set content delivered flag
     * @param {boolean} value - The value to set
     */ key: "setContentDelivered",
              value: function setContentDelivered(value) {
                  this.contentDelivered = value;
              }
          },
          {
              /**
     * Delivery Request Process
     * Validates if an activity can be delivered
     * @spec SN Book: DB.1.1 (Delivery Request Process)
     * @param {Activity} activity - The activity to deliver
     * @return {DeliveryRequest} - The delivery validation result
     */ key: "processDeliveryRequest",
              value: function processDeliveryRequest(activity) {
                  this.fireEvent("onDeliveryRequestProcessing", {
                      activity: activity.id,
                      timestamp: (/* @__PURE__ */ new Date()).toISOString()
                  });
                  if (activity.children.length > 0) {
                      return new DeliveryRequest(false, null, "DB.1.1-1");
                  }
                  var activityPath = this.getActivityPath(activity, true);
                  if (activityPath.length === 0) {
                      return new DeliveryRequest(false, null, "DB.1.1-2");
                  }
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = activityPath[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var pathActivity = _step.value;
                          var checkResult = this.checkActivityCallback ? this.checkActivityCallback(pathActivity, activity) : true;
                          if (!checkResult) {
                              return new DeliveryRequest(false, null, "DB.1.1-3");
                          }
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  return new DeliveryRequest(true, activity);
              }
          },
          {
              /**
     * Content Delivery Environment Process
     * Handles the delivery of content to the learner
     * @spec SN Book: DB.2 (Content Delivery Environment Process)
     * @param {Activity} activity - The activity to deliver
     */ key: "contentDeliveryEnvironmentProcess",
              value: function contentDeliveryEnvironmentProcess(activity, draws) {
                  var targetId = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : null;
                  this._deliveryInProgress = true;
                  try {
                      var _this_rollupProcess;
                      var currentActivity = this.activityTree.currentActivity;
                      if (currentActivity) {
                          var commonAncestor = new ActivityTreeQueries(this.activityTree).findCommonAncestor(currentActivity, activity);
                          this.terminateDescendentAttemptsProcess(currentActivity, commonAncestor);
                      }
                      (_this_rollupProcess = this.rollupProcess) === null || _this_rollupProcess === void 0 ? void 0 : _this_rollupProcess.processGlobalObjectiveMapping(activity, this.globalObjectiveMap);
                      var isResuming = activity.isSuspended;
                      var activityPath = this.getActivityPath(activity, true);
                      var suspendedPathActivities = new Set(activityPath.filter(function(pathActivity) {
                          return pathActivity.isSuspended;
                      }));
                      activity.deliveryWasResumed = isResuming;
                      activity.statusHeldBack = isResuming && activity === this.activityTree.suspendedActivity && !activity.rollupConsiderations.measureSatisfactionIfActive;
                      if (this.activityTree.suspendedActivity) {
                          if (this.clearSuspendedActivityCallback) {
                              this.clearSuspendedActivityCallback();
                          }
                      }
                      var newAttemptActivities = [];
                      var targetIndex = activityPath.findIndex(function(node) {
                          return node.id === targetId;
                      });
                      var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                      try {
                          for(var _iterator = activityPath.entries()[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                              var _step_value = _sliced_to_array$2(_step.value, 2), index = _step_value[0], pathActivity = _step_value[1];
                              if (!pathActivity.isActive) {
                                  var isPathActivityResuming = isResuming || suspendedPathActivities.has(pathActivity);
                                  if (isPathActivityResuming) {
                                      pathActivity.isSuspended = false;
                                  } else {
                                      pathActivity.incrementAttemptCount();
                                      pathActivity.initializeTrackingForNewAttempt();
                                      newAttemptActivities.push(pathActivity);
                                      pathActivity.objectiveInfoAvailableInCurrentParentAttempt = true;
                                      pathActivity.progressInfoAvailableInCurrentParentAttempt = true;
                                      var _iteratorNormalCompletion1 = true, _didIteratorError1 = false, _iteratorError1 = undefined;
                                      try {
                                          for(var _iterator1 = pathActivity.children[Symbol.iterator](), _step1; !(_iteratorNormalCompletion1 = (_step1 = _iterator1.next()).done); _iteratorNormalCompletion1 = true){
                                              var child = _step1.value;
                                              if (pathActivity.sequencingControls.useCurrentAttemptObjectiveInfo) {
                                                  child.objectiveInfoAvailableInCurrentParentAttempt = this.hasKnownReadMappedObjective(child);
                                              }
                                              if (pathActivity.sequencingControls.useCurrentAttemptProgressInfo) {
                                                  child.progressInfoAvailableInCurrentParentAttempt = false;
                                              }
                                          }
                                      } catch (err) {
                                          _didIteratorError1 = true;
                                          _iteratorError1 = err;
                                      } finally{
                                          try {
                                              if (!_iteratorNormalCompletion1 && _iterator1.return != null) {
                                                  _iterator1.return();
                                              }
                                          } finally{
                                              if (_didIteratorError1) {
                                                  throw _iteratorError1;
                                              }
                                          }
                                      }
                                  }
                                  pathActivity.isActive = true;
                                  var drawn = draws === null || draws === void 0 ? void 0 : draws.get(pathActivity);
                                  if (drawn) {
                                      pathActivity.setProcessedChildren(drawn);
                                  } else {
                                      SelectionRandomization.applySelectionAndRandomization(pathActivity, !isPathActivityResuming, index < targetIndex ? activityPath[index + 1] : void 0);
                                  }
                              }
                          }
                      } catch (err) {
                          _didIteratorError = true;
                          _iteratorError = err;
                      } finally{
                          try {
                              if (!_iteratorNormalCompletion && _iterator.return != null) {
                                  _iterator.return();
                              }
                          } finally{
                              if (_didIteratorError) {
                                  throw _iteratorError;
                              }
                          }
                      }
                      var _iteratorNormalCompletion2 = true, _didIteratorError2 = false, _iteratorError2 = undefined;
                      try {
                          for(var _iterator2 = newAttemptActivities[Symbol.iterator](), _step2; !(_iteratorNormalCompletion2 = (_step2 = _iterator2.next()).done); _iteratorNormalCompletion2 = true){
                              var pathActivity1 = _step2.value;
                              var _this_rollupProcess1;
                              (_this_rollupProcess1 = this.rollupProcess) === null || _this_rollupProcess1 === void 0 ? void 0 : _this_rollupProcess1.syncActivityObjectivesFromGlobals(pathActivity1, this.globalObjectiveMap);
                          }
                      } catch (err) {
                          _didIteratorError2 = true;
                          _iteratorError2 = err;
                      } finally{
                          try {
                              if (!_iteratorNormalCompletion2 && _iterator2.return != null) {
                                  _iterator2.return();
                              }
                          } finally{
                              if (_didIteratorError2) {
                                  throw _iteratorError2;
                              }
                          }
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
                  } finally{
                      this._deliveryInProgress = false;
                  }
              }
          },
          {
              key: "hasKnownReadMappedObjective",
              value: function hasKnownReadMappedObjective(activity) {
                  var _this = this;
                  var primaryObjective = activity.primaryObjective;
                  if (!primaryObjective) {
                      return false;
                  }
                  return primaryObjective.mapInfo.some(function(mapInfo) {
                      var targetId = mapInfo.targetObjectiveID || primaryObjective.id;
                      var globalObjective = _this.globalObjectiveMap.get(targetId);
                      return mapInfo.readSatisfiedStatus !== false && (globalObjective === null || globalObjective === void 0 ? void 0 : globalObjective.satisfiedStatusKnown) === true || mapInfo.readNormalizedMeasure !== false && (globalObjective === null || globalObjective === void 0 ? void 0 : globalObjective.normalizedMeasureKnown) === true;
                  });
              }
          },
          {
              /**
     * Initialize Activity For Delivery (DB.2.2)
     * Set up initial tracking states for a delivered activity
     * @param {Activity} activity - The activity being delivered
     */ key: "initializeForDelivery",
              value: function initializeForDelivery(activity) {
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
          },
          {
              /**
     * Setup Activity Attempt Tracking
     * Initialize attempt tracking information per SCORM 2004 4th Edition
     * @param {Activity} activity - The activity being delivered
     */ key: "setupAttemptTracking",
              value: function setupAttemptTracking(activity) {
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
          },
          {
              /**
     * Fire Activity Delivery Event
     * Notify listeners that an activity has been delivered
     * @param {Activity} activity - The activity that was delivered
     */ key: "fireDeliveryEvent",
              value: function fireDeliveryEvent(activity) {
                  try {
                      if (this.eventCallback) {
                          this.eventCallback("onActivityDelivery", activity);
                      }
                      console.debug("Activity delivered: ".concat(activity.id, " - ").concat(activity.title));
                  } catch (error) {
                      console.warn("Failed to fire activity delivery event: ".concat(error));
                  }
              }
          },
          {
              /**
     * Get effective hideLmsUi for an activity
     * Merges default and activity-specific hideLmsUi directives
     * @param {Activity | null} activity - The activity
     * @return {HideLmsUiItem[]} - Ordered list of hideLmsUi directives
     */ key: "getEffectiveHideLmsUi",
              value: function getEffectiveHideLmsUi(activity) {
                  var seen = /* @__PURE__ */ new Set();
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = this.defaultHideLmsUi[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var directive = _step.value;
                          seen.add(directive);
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  var current = activity;
                  while(current){
                      var _iteratorNormalCompletion1 = true, _didIteratorError1 = false, _iteratorError1 = undefined;
                      try {
                          for(var _iterator1 = current.hideLmsUi[Symbol.iterator](), _step1; !(_iteratorNormalCompletion1 = (_step1 = _iterator1.next()).done); _iteratorNormalCompletion1 = true){
                              var directive1 = _step1.value;
                              seen.add(directive1);
                          }
                      } catch (err) {
                          _didIteratorError1 = true;
                          _iteratorError1 = err;
                      } finally{
                          try {
                              if (!_iteratorNormalCompletion1 && _iterator1.return != null) {
                                  _iterator1.return();
                              }
                          } finally{
                              if (_didIteratorError1) {
                                  throw _iteratorError1;
                              }
                          }
                      }
                      current = current.parent;
                  }
                  return _DeliveryHandler.HIDE_LMS_UI_ORDER.filter(function(directive) {
                      return seen.has(directive);
                  });
              }
          },
          {
              /**
     * Get effective auxiliary resources for an activity
     * Merges default and activity-specific resources
     * @param {Activity | null} activity - The activity
     * @return {AuxiliaryResource[]} - Merged auxiliary resources
     */ key: "getEffectiveAuxiliaryResources",
              value: function getEffectiveAuxiliaryResources(activity) {
                  var merged = /* @__PURE__ */ new Map();
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = this.defaultAuxiliaryResources[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var resource = _step.value;
                          if (resource.resourceId) {
                              merged.set(resource.resourceId, _object_spread$2({}, resource));
                          }
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  var lineage = [];
                  var current = activity;
                  while(current){
                      lineage.push(current);
                      current = current.parent;
                  }
                  var _iteratorNormalCompletion1 = true, _didIteratorError1 = false, _iteratorError1 = undefined;
                  try {
                      for(var _iterator1 = lineage.reverse()[Symbol.iterator](), _step1; !(_iteratorNormalCompletion1 = (_step1 = _iterator1.next()).done); _iteratorNormalCompletion1 = true){
                          var node = _step1.value;
                          var _iteratorNormalCompletion2 = true, _didIteratorError2 = false, _iteratorError2 = undefined;
                          try {
                              for(var _iterator2 = node.auxiliaryResources[Symbol.iterator](), _step2; !(_iteratorNormalCompletion2 = (_step2 = _iterator2.next()).done); _iteratorNormalCompletion2 = true){
                                  var resource1 = _step2.value;
                                  if (resource1.resourceId) {
                                      merged.set(resource1.resourceId, _object_spread$2({}, resource1));
                                  }
                              }
                          } catch (err) {
                              _didIteratorError2 = true;
                              _iteratorError2 = err;
                          } finally{
                              try {
                                  if (!_iteratorNormalCompletion2 && _iterator2.return != null) {
                                      _iterator2.return();
                                  }
                              } finally{
                                  if (_didIteratorError2) {
                                      throw _iteratorError2;
                                  }
                              }
                          }
                      }
                  } catch (err) {
                      _didIteratorError1 = true;
                      _iteratorError1 = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion1 && _iterator1.return != null) {
                              _iterator1.return();
                          }
                      } finally{
                          if (_didIteratorError1) {
                              throw _iteratorError1;
                          }
                      }
                  }
                  return Array.from(merged.values());
              }
          },
          {
              /**
     * Get content activity data for a delivered activity
     * @param {Activity} activity - The activity
     * @return {ContentActivityData} - Content activity data
     */ key: "getContentActivityData",
              value: function getContentActivityData(activity) {
                  var _activity_completionThreshold;
                  return {
                      hideLmsUi: this.getEffectiveHideLmsUi(activity),
                      auxiliaryResources: this.getEffectiveAuxiliaryResources(activity),
                      location: activity.location || "",
                      credit: activity.credit || "credit",
                      launchData: activity.launchData || "",
                      maxTimeAllowed: activity.attemptAbsoluteDurationLimit || "",
                      completionThreshold: ((_activity_completionThreshold = activity.completionThreshold) === null || _activity_completionThreshold === void 0 ? void 0 : _activity_completionThreshold.toString()) || "",
                      timeLimitAction: activity.timeLimitAction || "continue,no message"
                  };
              }
          },
          {
              /**
     * Get Activity Path (Helper for DB.1.1)
     * Forms the activity path from root to target activity, inclusive
     * @param {Activity} activity - The target activity
     * @param {boolean} includeActivity - Whether to include the target in the path
     * @return {Activity[]} - Array of activities from root to target
     */ key: "getActivityPath",
              value: function getActivityPath(activity) {
                  var includeActivity = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : true;
                  var path = [];
                  var current = activity;
                  while(current !== null){
                      path.unshift(current);
                      current = current.parent;
                  }
                  if (!includeActivity && path.length > 0) {
                      path.pop();
                  }
                  return path;
              }
          },
          {
              /**
     * Fire a sequencing event
     * @param {string} eventType - The type of event
     * @param {any} data - Event data
     */ key: "fireEvent",
              value: function fireEvent(eventType, data) {
                  try {
                      if (this.eventCallback) {
                          this.eventCallback(eventType, data);
                      }
                  } catch (error) {
                      console.warn("Failed to fire sequencing event ".concat(eventType, ": ").concat(error));
                  }
              }
          }
      ]);
      return _DeliveryHandler;
  }();
  __publicField$b(_DeliveryHandler, "HIDE_LMS_UI_ORDER", _to_consumable_array$1(HIDE_LMS_UI_TOKENS));

  function _assert_this_initialized$9(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$9(_this, derived, args) {
      derived = _get_prototype_of$9(derived);
      return _possible_constructor_return$9(_this, _is_native_reflect_construct$9() ? Reflect.construct(derived, args || [], _get_prototype_of$9(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$c(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$c(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$c(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$c(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get$4(target, property, receiver) {
      if (typeof Reflect !== "undefined" && Reflect.get) _get$4 = Reflect.get;
      else {
          _get$4 = function get(target, property, receiver) {
              var base = _super_prop_base$4(target, property);
              if (!base) return;
              var desc = Object.getOwnPropertyDescriptor(base, property);
              if (desc.get) return desc.get.call(receiver || target);
              return desc.value;
          };
      }
      return _get$4(target, property, receiver || target);
  }
  function _get_prototype_of$9(o) {
      _get_prototype_of$9 = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$9(o);
  }
  function _inherits$9(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$9(subClass, superClass);
  }
  function _instanceof$1(left, right) {
      "@swc/helpers - instanceof";
      if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
          return !!right[Symbol.hasInstance](left);
      } else return left instanceof right;
  }
  function _is_native_reflect_construct$9() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$9 = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$9(self, call) {
      if (call && (_type_of$a(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$9(self);
  }
  function _set_prototype_of$9(o, p) {
      _set_prototype_of$9 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$9(o, p);
  }
  function _super_prop_base$4(object, property) {
      while(!Object.prototype.hasOwnProperty.call(object, property)){
          object = _get_prototype_of$9(object);
          if (object === null) break;
      }
      return object;
  }
  function _type_of$a(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$a = Object.defineProperty;
  var __defNormalProp$a = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$a(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$a = function __publicField(obj, key, value) {
      return __defNormalProp$a(obj, (typeof key === "undefined" ? "undefined" : _type_of$a(key)) !== "symbol" ? key + "" : key, value);
  };
  var ActivityTree = /*#__PURE__*/ function(BaseCMI) {
      _inherits$9(ActivityTree, BaseCMI);
      function ActivityTree(root) {
          _class_call_check$c(this, ActivityTree);
          var _this;
          _this = _call_super$9(this, ActivityTree, [
              "activityTree"
          ]);
          __publicField$a(_this, "_root", null);
          __publicField$a(_this, "_currentActivity", null);
          __publicField$a(_this, "_suspendedActivity", null);
          __publicField$a(_this, "_activities", /* @__PURE__ */ new Map());
          if (root) {
              _this.root = root;
          }
          return _this;
      }
      _create_class$c(ActivityTree, [
          {
              /**
     * Called when the API has been initialized after the CMI has been created
     */ key: "initialize",
              value: function initialize() {
                  _get$4(_get_prototype_of$9(ActivityTree.prototype), "initialize", this).call(this);
                  if (this._root) {
                      this._root.initialize();
                  }
              }
          },
          {
              /**
     * Called when the API needs to be reset
     */ key: "reset",
              value: function reset() {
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
          },
          {
              key: "root",
              get: /**
     * Getter for root
     * @return {Activity | null}
     */ function get() {
                  return this._root;
              },
              set: /**
     * Setter for root
     * @param {Activity} root
     */ function set(root) {
                  if (root !== null && !_instanceof$1(root, Activity)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".root", scorm2004_errors.TYPE_MISMATCH);
                  }
                  this._activities.clear();
                  this._root = root;
                  if (root) {
                      this._activities.set(root.id, root);
                      this._addActivitiesToMap(root);
                  }
              }
          },
          {
              /**
     * Recursively add activities to the activities map
     * @param {Activity} activity
     * @private
     */ key: "_addActivitiesToMap",
              value: function _addActivitiesToMap(activity) {
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = activity.children[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var child = _step.value;
                          this._activities.set(child.id, child);
                          this._addActivitiesToMap(child);
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
              }
          },
          {
              key: "currentActivity",
              get: /**
     * Getter for currentActivity
     * @return {Activity | null}
     */ function get() {
                  return this._currentActivity;
              },
              set: /**
     * Setter for currentActivity
     * @param {Activity | null} activity
     */ function set(activity) {
                  if (activity !== null && !_instanceof$1(activity, Activity)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".currentActivity", scorm2004_errors.TYPE_MISMATCH);
                  }
                  if (this._currentActivity) {
                      this._currentActivity.isActive = false;
                      var ancestor = this._currentActivity.parent;
                      while(ancestor){
                          ancestor.isActive = false;
                          ancestor = ancestor.parent;
                      }
                  }
                  this._currentActivity = activity;
                  if (activity) {
                      activity.isActive = true;
                      var ancestor1 = activity.parent;
                      while(ancestor1){
                          ancestor1.isActive = true;
                          ancestor1 = ancestor1.parent;
                      }
                  }
              }
          },
          {
              /**
     * Set current activity without activating it
     * This method is used when the sequencing process needs to update the current activity
     * pointer without triggering the automatic activation behavior (e.g., after termination).
     * Unlike the normal setter, this method only deactivates the old current activity (and
     * non-shared ancestors) WITHOUT activating the new current activity.
     * @param {Activity | null} activity - The activity to set as current
     */ key: "setCurrentActivityWithoutActivation",
              value: function setCurrentActivityWithoutActivation(activity) {
                  if (activity !== null && !_instanceof$1(activity, Activity)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".currentActivity", scorm2004_errors.TYPE_MISMATCH);
                  }
                  if (this._currentActivity) {
                      var activitiesToPreserve = /* @__PURE__ */ new Set();
                      if (activity) {
                          activitiesToPreserve.add(activity);
                          var ancestor2 = activity.parent;
                          while(ancestor2){
                              activitiesToPreserve.add(ancestor2);
                              ancestor2 = ancestor2.parent;
                          }
                      }
                      this._currentActivity.isActive = false;
                      var ancestor = this._currentActivity.parent;
                      while(ancestor){
                          if (!activitiesToPreserve.has(ancestor)) {
                              ancestor.isActive = false;
                          }
                          ancestor = ancestor.parent;
                      }
                  }
                  this._currentActivity = activity;
              }
          },
          {
              key: "suspendedActivity",
              get: /**
     * Getter for suspendedActivity
     * @return {Activity | null}
     */ function get() {
                  return this._suspendedActivity;
              },
              set: /**
     * Setter for suspendedActivity
     * @param {Activity | null} activity
     */ function set(activity) {
                  if (activity !== null && !_instanceof$1(activity, Activity)) {
                      throw new Scorm2004ValidationError(this._cmi_element + ".suspendedActivity", scorm2004_errors.TYPE_MISMATCH);
                  }
                  if (this._suspendedActivity) {
                      this._suspendedActivity.isSuspended = false;
                      var ancestor = this._suspendedActivity.parent;
                      while(ancestor){
                          ancestor.isSuspended = false;
                          ancestor = ancestor.parent;
                      }
                  }
                  this._suspendedActivity = activity;
                  if (activity) {
                      activity.isSuspended = true;
                      var ancestor1 = activity.parent;
                      while(ancestor1){
                          ancestor1.isSuspended = true;
                          ancestor1 = ancestor1.parent;
                      }
                  }
              }
          },
          {
              /**
     * Get an activity by ID
     * @param {string} id - The ID of the activity to get
     * @return {Activity | null} - The activity with the given ID, or null if not found
     */ key: "getActivity",
              value: function getActivity(id) {
                  return this._activities.get(id) || null;
              }
          },
          {
              /**
     * Get all activities in the tree
     * @return {Activity[]} - An array of all activities in the tree
     */ key: "getAllActivities",
              value: function getAllActivities() {
                  return Array.from(this._activities.values());
              }
          },
          {
              /**
     * Get the parent of an activity
     * @param {Activity} activity - The activity to get the parent of
     * @return {Activity | null} - The parent of the activity, or null if it has no parent
     */ key: "getParent",
              value: function getParent(activity) {
                  return activity.parent;
              }
          },
          {
              /**
     * Get the children of an activity
     * @param {Activity} activity - The activity to get the children of
     * @param {boolean} useAvailableChildren - Whether to use available children (with selection/randomization)
     * @return {Activity[]} - An array of the activity's children
     */ key: "getChildren",
              value: function getChildren(activity) {
                  var useAvailableChildren = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : true;
                  return useAvailableChildren ? activity.getAvailableChildren() : activity.children;
              }
          },
          {
              /**
     * Get the siblings of an activity
     * @param {Activity} activity - The activity to get the siblings of
     * @return {Activity[]} - An array of the activity's siblings
     */ key: "getSiblings",
              value: function getSiblings(activity) {
                  if (!activity.parent) {
                      return [];
                  }
                  return activity.parent.children.filter(function(child) {
                      return child !== activity;
                  });
              }
          },
          {
              /**
     * Get the next sibling of an activity
     * @param {Activity} activity - The activity to get the next sibling of
     * @param {boolean} useAvailableChildren - Whether to use available children (with selection/randomization)
     * @return {Activity | null} - The next sibling of the activity, or null if it has no next sibling
     */ key: "getNextSibling",
              value: function getNextSibling(activity) {
                  var useAvailableChildren = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : true;
                  var _siblings_;
                  var _siblings_1;
                  if (!activity.parent) {
                      return null;
                  }
                  var siblings = useAvailableChildren ? activity.parent.getAvailableChildren() : activity.parent.children;
                  var index = siblings.indexOf(activity);
                  if (index === -1 && useAvailableChildren) {
                      siblings = activity.parent.children;
                      index = siblings.indexOf(activity);
                  }
                  if (index === -1 || index === siblings.length - 1) {
                      return null;
                  }
                  while(useAvailableChildren && ((_siblings_1 = siblings[index + 1]) === null || _siblings_1 === void 0 ? void 0 : _siblings_1.isSwitchedOff)){
                      index++;
                  }
                  return (_siblings_ = siblings[index + 1]) !== null && _siblings_ !== void 0 ? _siblings_ : null;
              }
          },
          {
              /**
     * Get the previous sibling of an activity
     * @param {Activity} activity - The activity to get the previous sibling of
     * @param {boolean} useAvailableChildren - Whether to use available children (with selection/randomization)
     * @return {Activity | null} - The previous sibling of the activity, or null if it has no previous sibling
     */ key: "getPreviousSibling",
              value: function getPreviousSibling(activity) {
                  var useAvailableChildren = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : true;
                  var _siblings_;
                  var _siblings_1;
                  if (!activity.parent) {
                      return null;
                  }
                  var siblings = useAvailableChildren ? activity.parent.getAvailableChildren() : activity.parent.children;
                  var index = siblings.indexOf(activity);
                  if (index === -1 && useAvailableChildren) {
                      siblings = activity.parent.children;
                      index = siblings.indexOf(activity);
                  }
                  if (index <= 0) {
                      return null;
                  }
                  while(useAvailableChildren && ((_siblings_1 = siblings[index - 1]) === null || _siblings_1 === void 0 ? void 0 : _siblings_1.isSwitchedOff)){
                      index--;
                  }
                  return (_siblings_ = siblings[index - 1]) !== null && _siblings_ !== void 0 ? _siblings_ : null;
              }
          },
          {
              /**
     * Check Forward Only at each level that Previous climbs to before it finds an earlier sibling.
     * @spec SN NB.2.1 step 4.2.1 and SB.2.1 step 4.2.1.1
     */ key: "isPreviousBlockedByForwardOnly",
              value: function isPreviousBlockedByForwardOnly(activity) {
                  var current = activity;
                  while(current.parent){
                      if (current.parent.sequencingControls.forwardOnly) return true;
                      if (this.getPreviousSibling(current)) return false;
                      current = current.parent;
                  }
                  return false;
              }
          },
          {
              /**
     * Get the first child of an activity
     * @param {Activity} activity - The activity to get the first child of
     * @param {boolean} useAvailableChildren - Whether to use available children (with selection/randomization)
     * @return {Activity | null} - The first child of the activity, or null if it has no children
     */ key: "getFirstChild",
              value: function getFirstChild(activity) {
                  var useAvailableChildren = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : true;
                  var _children_;
                  var children = useAvailableChildren ? activity.getAvailableChildren() : activity.children;
                  if (children.length === 0) {
                      return null;
                  }
                  return (_children_ = children[0]) !== null && _children_ !== void 0 ? _children_ : null;
              }
          },
          {
              /**
     * Get the last child of an activity
     * @param {Activity} activity - The activity to get the last child of
     * @param {boolean} useAvailableChildren - Whether to use available children (with selection/randomization)
     * @return {Activity | null} - The last child of the activity, or null if it has no children
     */ key: "getLastChild",
              value: function getLastChild(activity) {
                  var useAvailableChildren = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : true;
                  var _children_;
                  var children = useAvailableChildren ? activity.getAvailableChildren() : activity.children;
                  if (children.length === 0) {
                      return null;
                  }
                  return (_children_ = children[children.length - 1]) !== null && _children_ !== void 0 ? _children_ : null;
              }
          },
          {
              /**
     * Get the common ancestor of two activities
     * @param {Activity} activity1 - The first activity
     * @param {Activity} activity2 - The second activity
     * @return {Activity | null} - The common ancestor of the two activities, or null if they have no common ancestor
     */ key: "getCommonAncestor",
              value: function getCommonAncestor(activity1, activity2) {
                  var path1 = [];
                  var current = activity1;
                  while(current){
                      path1.unshift(current);
                      current = current.parent;
                  }
                  current = activity2;
                  while(current){
                      if (path1.includes(current)) {
                          return current;
                      }
                      current = current.parent;
                  }
                  return null;
              }
          },
          {
              /**
     * toJSON for ActivityTree
     * @return {object}
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      root: this._root,
                      currentActivity: this._currentActivity ? this._currentActivity.id : null,
                      suspendedActivity: this._suspendedActivity ? this._suspendedActivity.id : null
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return ActivityTree;
  }(BaseCMI);

  /* @__PURE__ */ new Set([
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

  function _class_call_check$b(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$b(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$b(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$b(Constructor.prototype, protoProps);
      return Constructor;
  }
  var SerializationService = /*#__PURE__*/ function() {
      function SerializationService() {
          _class_call_check$b(this, SerializationService);
      }
      _create_class$b(SerializationService, [
          {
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
     */ key: "loadFromFlattenedJSON",
              value: function loadFromFlattenedJSON(json) {
                  var _this = this;
                  var CMIElement = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : "", setCMIValue = arguments.length > 2 ? arguments[2] : void 0, isNotInitialized = arguments.length > 3 ? arguments[3] : void 0, setStartingData = arguments.length > 4 ? arguments[4] : void 0, onInvalidValue = arguments.length > 5 ? arguments[5] : void 0;
                  if (!isNotInitialized()) {
                      console.error("loadFromFlattenedJSON can only be called before the call to lmsInitialize.");
                      return;
                  }
                  var int_pattern = /^(cmi\.interactions\.)(\d+)\.(.*)$/;
                  var obj_pattern = /^(cmi\.objectives\.)(\d+)\.(.*)$/;
                  var interactions = [];
                  var objectives = [];
                  var others = [];
                  for(var key in json){
                      if (Object.prototype.hasOwnProperty.call(json, key)) {
                          var intMatch = key.match(int_pattern);
                          if (intMatch) {
                              interactions.push({
                                  key: key,
                                  value: json[key],
                                  index: Number(intMatch[2]),
                                  field: intMatch[3] || ""
                              });
                              continue;
                          }
                          var objMatch = key.match(obj_pattern);
                          if (objMatch) {
                              objectives.push({
                                  key: key,
                                  value: json[key],
                                  index: Number(objMatch[2]),
                                  field: objMatch[3] || ""
                              });
                              continue;
                          }
                          others.push({
                              key: key,
                              value: json[key]
                          });
                      }
                  }
                  interactions.sort(function(a, b) {
                      if (a.index !== b.index) {
                          return a.index - b.index;
                      }
                      if (a.field === "id") return -1;
                      if (b.field === "id") return 1;
                      if (a.field === "type") return -1;
                      if (b.field === "type") return 1;
                      return a.field.localeCompare(b.field, void 0, {
                          numeric: true
                      });
                  });
                  objectives.sort(function(a, b) {
                      if (a.index !== b.index) {
                          return a.index - b.index;
                      }
                      if (a.field === "id") return -1;
                      if (b.field === "id") return 1;
                      return a.field.localeCompare(b.field, void 0, {
                          numeric: true
                      });
                  });
                  others.sort(function(a, b) {
                      return a.key.localeCompare(b.key, void 0, {
                          numeric: true
                      });
                  });
                  var processItems = function processItems(items) {
                      items.forEach(function(item) {
                          var obj = {};
                          obj[item.key] = item.value;
                          _this.loadFromJSON(// unflatten drops empty segments. Keep a key with an empty index, so it is refused.
                          /\.\.\d/.test(item.key) ? obj : unflatten(obj), CMIElement, setCMIValue, isNotInitialized, setStartingData, onInvalidValue);
                      });
                  };
                  processItems(interactions);
                  processItems(objectives);
                  processItems(others);
              }
          },
          {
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
     */ key: "loadFromJSON",
              value: function loadFromJSON(json) {
                  var CMIElement = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : "", setCMIValue = arguments.length > 2 ? arguments[2] : void 0, isNotInitialized = arguments.length > 3 ? arguments[3] : void 0, setStartingData = arguments.length > 4 ? arguments[4] : void 0, onInvalidValue = arguments.length > 5 ? arguments[5] : void 0;
                  if (!isNotInitialized()) {
                      console.error("loadFromJSON can only be called before the call to lmsInitialize.");
                      return;
                  }
                  CMIElement = CMIElement !== void 0 ? CMIElement : "cmi";
                  setStartingData(json);
                  var setLeaf = function setLeaf(element, value) {
                      try {
                          setCMIValue(element, value);
                      } catch (error) {
                          if (onInvalidValue === void 0) {
                              throw error;
                          }
                          onInvalidValue(element, error);
                      }
                  };
                  for(var key in json){
                      if (Object.prototype.hasOwnProperty.call(json, key) && json[key]) {
                          var currentCMIElement = (CMIElement ? CMIElement + "." : "") + key;
                          var value = json[key];
                          if (value.constructor === Array) {
                              for(var i = 0; i < value.length; i++){
                                  if (value[i]) {
                                      var item = value[i];
                                      var tempCMIElement = "".concat(currentCMIElement, ".").concat(i);
                                      if (item.constructor === Object) {
                                          this.loadFromJSON(item, tempCMIElement, setCMIValue, isNotInitialized, setStartingData, onInvalidValue);
                                      } else {
                                          setLeaf(tempCMIElement, item);
                                      }
                                  }
                              }
                          } else if (value.constructor === Object) {
                              this.loadFromJSON(value, currentCMIElement, setCMIValue, isNotInitialized, setStartingData, onInvalidValue);
                          } else {
                              setLeaf(currentCMIElement, value);
                          }
                      }
                  }
              }
          },
          {
              /**
     * Render the CMI object to JSON for sending to an LMS.
     *
     * @param {BaseCMI|StringKeyMap} cmi - The CMI object
     * @param {boolean} sendFullCommit - Whether to send the full commit
     * @return {string}
     */ key: "renderCMIToJSONString",
              value: function renderCMIToJSONString(cmi, sendFullCommit) {
                  if (sendFullCommit) {
                      return JSON.stringify({
                          cmi: cmi
                      });
                  }
                  return JSON.stringify({
                      cmi: cmi
                  }, function(k, v) {
                      return v === void 0 ? null : v;
                  }, 2);
              }
          },
          {
              /**
     * Returns a JS object representing the current cmi
     * @param {BaseCMI|StringKeyMap} cmi - The CMI object
     * @param {boolean} sendFullCommit - Whether to send the full commit
     * @return {object}
     */ key: "renderCMIToJSONObject",
              value: function renderCMIToJSONObject(cmi, sendFullCommit) {
                  return JSON.parse(this.renderCMIToJSONString(cmi, sendFullCommit));
              }
          },
          {
              /**
     * Builds the commit object to be sent to the LMS
     * @param {boolean} terminateCommit - Whether this is a termination commit
     * @param {boolean} alwaysSendTotalTime - Whether to always send total time
     * @param {boolean|Function} renderCommonCommitFields - Whether to render common commit fields
     * @param {Function} renderCommitObject - Function to render commit object
     * @param {Function} renderCommitCMI - Function to render commit CMI
     * @param {LogLevel} apiLogLevel - The API log level
     * @return {CommitObject|StringKeyMap|Array<any>}
     */ key: "getCommitObject",
              value: function getCommitObject(terminateCommit, alwaysSendTotalTime, renderCommonCommitFields, renderCommitObject, renderCommitCMI, apiLogLevel) {
                  var includeTotalTime = alwaysSendTotalTime || terminateCommit;
                  var commitObject = renderCommonCommitFields ? renderCommitObject(terminateCommit, includeTotalTime) : renderCommitCMI(terminateCommit, includeTotalTime);
                  if ([
                      LogLevelEnum.DEBUG,
                      "1",
                      1,
                      "DEBUG"
                  ].includes(apiLogLevel)) {
                      console.debug("Commit (terminated: " + (terminateCommit ? "yes" : "no") + "): ");
                      console.debug(commitObject);
                  }
                  return commitObject;
              }
          }
      ]);
      return SerializationService;
  }();

  function check12ValidFormat(CMIElement, value, regexPattern, allowEmptyString) {
      return checkValidFormat(CMIElement, value, regexPattern, scorm12_errors.TYPE_MISMATCH, Scorm12ValidationError, allowEmptyString);
  }
  function check12ValidRange(CMIElement, value, rangePattern, allowEmptyString) {
      if (value === "") {
          {
              throw new Scorm12ValidationError(CMIElement, scorm12_errors.VALUE_OUT_OF_RANGE);
          }
      }
      return checkValidRange(CMIElement, value, rangePattern, scorm12_errors.VALUE_OUT_OF_RANGE, Scorm12ValidationError);
  }

  function _class_call_check$a(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$a(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$a(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$a(Constructor.prototype, protoProps);
      return Constructor;
  }
  var ValidationService = /*#__PURE__*/ function() {
      function ValidationService() {
          _class_call_check$a(this, ValidationService);
      }
      _create_class$a(ValidationService, [
          {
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
     */ key: "validateScore",
              value: function validateScore(CMIElement, value, decimalRegex, scoreRange, invalidTypeCode, invalidRangeCode, errorClass) {
                  var allowEmptyString = arguments.length > 7 && arguments[7] !== void 0 ? arguments[7] : false;
                  if (allowEmptyString && value === "") {
                      return true;
                  }
                  return checkValidFormat(CMIElement, value, decimalRegex, invalidTypeCode, errorClass) && (!scoreRange || checkValidRange(CMIElement, value, scoreRange, invalidRangeCode, errorClass));
              }
          },
          {
              /**
     * Validates a SCORM 1.2 audio property
     *
     * @spec SCORM 1.2 RTE 3.4.2.3.1 - Audio preference validation
     * @param {string} CMIElement
     * @param {string} value - The value to validate
     * @return {boolean} - True if validation passes, throws an error otherwise
     */ key: "validateScorm12Audio",
              value: function validateScorm12Audio(CMIElement, value) {
                  return check12ValidFormat(CMIElement, value, scorm12_regex.CMISInteger) && check12ValidRange(CMIElement, value, scorm12_regex.audio_range);
              }
          },
          {
              /**
     * Validates a SCORM 1.2 language property
     *
     * @spec SCORM 1.2 RTE 3.4.2.3.2 - Language preference validation
     * @param {string} CMIElement
     * @param {string} value - The value to validate
     * @return {boolean} - True if validation passes, throws an error otherwise
     */ key: "validateScorm12Language",
              value: function validateScorm12Language(CMIElement, value) {
                  if (value === "") {
                      return true;
                  }
                  return check12ValidFormat(CMIElement, value, scorm12_regex.CMIString256);
              }
          },
          {
              /**
     * Validates a SCORM 1.2 speed property
     *
     * @spec SCORM 1.2 RTE 3.4.2.3.3 - Speed preference validation
     * @param {string} CMIElement
     * @param {string} value - The value to validate
     * @return {boolean} - True if validation passes, throws an error otherwise
     */ key: "validateScorm12Speed",
              value: function validateScorm12Speed(CMIElement, value) {
                  return check12ValidFormat(CMIElement, value, scorm12_regex.CMISInteger) && check12ValidRange(CMIElement, value, scorm12_regex.speed_range);
              }
          },
          {
              /**
     * Validates a SCORM 1.2 text property
     *
     * @spec SCORM 1.2 RTE 3.4.2.3.4 - Text preference validation
     * @param {string} CMIElement
     * @param {string} value - The value to validate
     * @return {boolean} - True if validation passes, throws an error otherwise
     */ key: "validateScorm12Text",
              value: function validateScorm12Text(CMIElement, value) {
                  return check12ValidFormat(CMIElement, value, scorm12_regex.CMISInteger) && check12ValidRange(CMIElement, value, scorm12_regex.text_range);
              }
          },
          {
              /**
     * Validates if a property is read-only
     *
     * @param {string} CMIElement
     * @param {boolean} initialized - Whether the object is initialized
     * @throws {BaseScormValidationError} - Throws an error if the object is initialized
     */ key: "validateReadOnly",
              value: function validateReadOnly(CMIElement, initialized) {
                  if (initialized) {
                      throw new Scorm12ValidationError(CMIElement, scorm12_errors.READ_ONLY_ELEMENT);
                  }
              }
          }
      ]);
      return ValidationService;
  }();
  var validationService = new ValidationService();

  function _array_like_to_array$1(arr, len) {
      if (len == null || len > arr.length) len = arr.length;
      for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
      return arr2;
  }
  function _array_with_holes$1(arr) {
      if (Array.isArray(arr)) return arr;
  }
  function _array_without_holes(arr) {
      if (Array.isArray(arr)) return _array_like_to_array$1(arr);
  }
  function _class_call_check$9(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$9(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$9(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$9(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _define_property$1(obj, key, value) {
      if (key in obj) {
          Object.defineProperty(obj, key, {
              value: value,
              enumerable: true,
              configurable: true,
              writable: true
          });
      } else obj[key] = value;
      return obj;
  }
  function _instanceof(left, right) {
      "@swc/helpers - instanceof";
      if (right != null && typeof Symbol !== "undefined" && right[Symbol.hasInstance]) {
          return !!right[Symbol.hasInstance](left);
      } else return left instanceof right;
  }
  function _iterable_to_array(iter) {
      if (typeof Symbol !== "undefined" && iter[Symbol.iterator] != null || iter["@@iterator"] != null) {
          return Array.from(iter);
      }
  }
  function _iterable_to_array_limit$1(arr, i) {
      var _i = arr == null ? null : typeof Symbol !== "undefined" && arr[Symbol.iterator] || arr["@@iterator"];
      if (_i == null) return;
      var _arr = [];
      var _n = true;
      var _d = false;
      var _s, _e;
      try {
          for(_i = _i.call(arr); !(_n = (_s = _i.next()).done); _n = true){
              _arr.push(_s.value);
              if (i && _arr.length === i) break;
          }
      } catch (err) {
          _d = true;
          _e = err;
      } finally{
          try {
              if (!_n && _i["return"] != null) _i["return"]();
          } finally{
              if (_d) throw _e;
          }
      }
      return _arr;
  }
  function _non_iterable_rest$1() {
      throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _non_iterable_spread() {
      throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _object_spread$1(target) {
      for(var i = 1; i < arguments.length; i++){
          var source = arguments[i] != null ? arguments[i] : {};
          var ownKeys = Object.keys(source);
          if (typeof Object.getOwnPropertySymbols === "function") {
              ownKeys = ownKeys.concat(Object.getOwnPropertySymbols(source).filter(function(sym) {
                  return Object.getOwnPropertyDescriptor(source, sym).enumerable;
              }));
          }
          ownKeys.forEach(function(key) {
              _define_property$1(target, key, source[key]);
          });
      }
      return target;
  }
  function ownKeys$1(object, enumerableOnly) {
      var keys = Object.keys(object);
      if (Object.getOwnPropertySymbols) {
          var symbols = Object.getOwnPropertySymbols(object);
          keys.push.apply(keys, symbols);
      }
      return keys;
  }
  function _object_spread_props$1(target, source) {
      source = source != null ? source : {};
      if (Object.getOwnPropertyDescriptors) Object.defineProperties(target, Object.getOwnPropertyDescriptors(source));
      else {
          ownKeys$1(Object(source)).forEach(function(key) {
              Object.defineProperty(target, key, Object.getOwnPropertyDescriptor(source, key));
          });
      }
      return target;
  }
  function _sliced_to_array$1(arr, i) {
      return _array_with_holes$1(arr) || _iterable_to_array_limit$1(arr, i) || _unsupported_iterable_to_array$1(arr, i) || _non_iterable_rest$1();
  }
  function _to_consumable_array(arr) {
      return _array_without_holes(arr) || _iterable_to_array(arr) || _unsupported_iterable_to_array$1(arr) || _non_iterable_spread();
  }
  function _type_of$9(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  function _unsupported_iterable_to_array$1(o, minLen) {
      if (!o) return;
      if (typeof o === "string") return _array_like_to_array$1(o, minLen);
      var n = Object.prototype.toString.call(o).slice(8, -1);
      if (n === "Object" && o.constructor) n = o.constructor.name;
      if (n === "Map" || n === "Set") return Array.from(o);
      if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array$1(o, minLen);
  }
  var __defProp$9 = Object.defineProperty;
  var __defNormalProp$9 = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$9(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$9 = function __publicField(obj, key, value) {
      return __defNormalProp$9(obj, (typeof key === "undefined" ? "undefined" : _type_of$9(key)) !== "symbol" ? key + "" : key, value);
  };
  var BaseAPI = /*#__PURE__*/ function _target() {
      function BaseAPI(error_codes, settings, httpService, eventService, serializationService, cmiDataService, errorHandlingService, loggingService, offlineStorageService) {
          var _this = this;
          _class_call_check$9(this, BaseAPI);
          __publicField$9(this, "_timeout");
          __publicField$9(this, "_error_codes");
          __publicField$9(this, "_settings", _object_spread$1({}, DefaultSettings));
          __publicField$9(this, "_httpService");
          __publicField$9(this, "_eventService");
          __publicField$9(this, "_serializationService");
          __publicField$9(this, "_errorHandlingService");
          __publicField$9(this, "_loggingService");
          __publicField$9(this, "_offlineStorageService");
          __publicField$9(this, "_cmiValueAccessService");
          __publicField$9(this, "_courseId", "");
          __publicField$9(this, "_pendingCommitCount", 0);
          /**
       * Monotonic sequence for commits captured by this API instance. It is
       * intentionally not reset by reset().
       */ __publicField$9(this, "_commitSequence", 0);
          __publicField$9(this, "_commitSettleWaiters", []);
          /**
       * Canonical paths of every CMI element that has been explicitly assigned a
       * value via SetValue / loadFromJSON (both funnel through _commonSetCMIValue).
       * Used by standards that must tell "implemented but never set" apart from a
       * legitimately empty value when answering GetValue (SCORM 2004 error 403).
       * Cleared on reset so a fresh SCO attempt starts with nothing "set".
       */ __publicField$9(this, "_setCMIElements", /* @__PURE__ */ new Set());
          __publicField$9(this, "startingData");
          __publicField$9(this, "currentState");
          if ((_instanceof(this, BaseAPI) ? this.constructor : void 0) === BaseAPI) {
              throw new TypeError("Cannot construct BaseAPI instances directly");
          }
          this.currentState = global_constants.STATE_NOT_INITIALIZED;
          this._error_codes = error_codes;
          if (settings) {
              this.settings = _object_spread$1({}, DefaultSettings, settings);
          }
          if ((settings === null || settings === void 0 ? void 0 : settings.asyncCommit) !== void 0 && settings.useAsynchronousCommits === void 0 && settings.throttleCommits === void 0) {
              console.warn("DEPRECATED: 'asyncCommit' setting is deprecated and will be removed in a future version. Use 'useAsynchronousCommits: true' and 'throttleCommits: true' instead.");
              if (settings.asyncCommit) {
                  this.settings.useAsynchronousCommits = true;
                  this.settings.throttleCommits = true;
              }
          }
          if (!this.settings.useAsynchronousCommits && this.settings.throttleCommits) {
              console.warn("throttleCommits cannot be used with synchronous commits. Setting throttleCommits to false.");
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
                  console.warn("WARNING: useAsynchronousCommits=true is not SCORM compliant. Commit failures will not be reported to the SCO, which may cause data loss. This setting should only be used for specific legacy compatibility cases.");
                  this._httpService = new AsynchronousHttpService(this.settings, this._error_codes);
              } else {
                  this._httpService = new SynchronousHttpService(this.settings, this._error_codes);
              }
          }
          this._eventService = eventService || new EventService(function(functionName, message, level, element) {
              return _this.apiLog(functionName, message, level, element);
          });
          this._serializationService = serializationService || new SerializationService();
          this._errorHandlingService = errorHandlingService || createErrorHandlingService(this._error_codes, function(functionName, message, level, element) {
              return _this.apiLog(functionName, message, level || LogLevelEnum.ERROR, element);
          }, function(errorNumber, detail) {
              return _this.getLmsErrorMessageDetails(errorNumber, detail);
          });
          if (this.settings.enableOfflineSupport) {
              this._offlineStorageService = offlineStorageService || new OfflineStorageService(this.settings, this._error_codes, function(functionName, message, level, element) {
                  return _this.apiLog(functionName, message, level, element);
              }, this._httpService, function() {
                  return _this.getOfflineLearnerId();
              }, function(event) {
                  return _this.processListeners(event);
              });
              if (this.settings.courseId) {
                  this._courseId = this.settings.courseId;
              }
              if (this.settings.syncOnTerminate) {
                  this._eventService.on("BeforeTerminate", function() {
                      var _this__offlineStorageService;
                      if (((_this__offlineStorageService = _this._offlineStorageService) === null || _this__offlineStorageService === void 0 ? void 0 : _this__offlineStorageService.isDeviceOnline()) && _this._courseId) {
                          _this._offlineStorageService.hasPendingOfflineData(_this._courseId).then(function(hasPendingData) {
                              if (hasPendingData) {
                                  var _this__offlineStorageService;
                                  _this.apiLog("BeforeTerminate", "Syncing pending offline data before termination", LogLevelEnum.INFO);
                                  return (_this__offlineStorageService = _this._offlineStorageService) === null || _this__offlineStorageService === void 0 ? void 0 : _this__offlineStorageService.syncOfflineData();
                              }
                          }).catch(function(error) {
                              _this.apiLog("BeforeTerminate", "Error syncing offline data: ".concat(error), LogLevelEnum.ERROR);
                          });
                      }
                  });
              }
          }
          var cmiValueAccessContext = {
              errorCodes: this._error_codes,
              getLastErrorCode: function getLastErrorCode() {
                  return _this.lastErrorCode;
              },
              setLastErrorCode: function setLastErrorCode(errorCode) {
                  _this.lastErrorCode = errorCode;
              },
              throwSCORMError: function throwSCORMError(element, errorCode, message) {
                  return _this.throwSCORMError(element, errorCode, message);
              },
              isInitialized: function isInitialized() {
                  return _this.isInitialized();
              },
              validateCorrectResponse: function validateCorrectResponse(CMIElement, value) {
                  return _this.validateCorrectResponse(CMIElement, value);
              },
              checkForDuplicateId: function checkForDuplicateId(CMIElement, value) {
                  return _this._checkForDuplicateId(CMIElement, value);
              },
              getChildElement: function getChildElement(CMIElement, value, foundFirstIndex) {
                  return _this.getChildElement(CMIElement, value, foundFirstIndex);
              },
              apiLog: function apiLog(methodName, message, level) {
                  return _this.apiLog(methodName, message, level);
              },
              checkObjectHasProperty: function checkObjectHasProperty(obj, attr) {
                  return _this._checkObjectHasProperty(obj, attr);
              },
              getDataModel: function getDataModel() {
                  return _this;
              }
          };
          this._cmiValueAccessService = new CMIValueAccessService(cmiValueAccessContext);
      }
      _create_class$9(BaseAPI, [
          {
              key: "lastErrorCode",
              get: /**
     * Get the last error code
     * @return {string}
     */ function get() {
                  var _ref;
                  var _this__errorHandlingService;
                  return (_ref = (_this__errorHandlingService = this._errorHandlingService) === null || _this__errorHandlingService === void 0 ? void 0 : _this__errorHandlingService.lastErrorCode) !== null && _ref !== void 0 ? _ref : "0";
              },
              set: /**
     * Set the last error code
     * @param {string} errorCode
     */ function set(errorCode) {
                  if (this._errorHandlingService) {
                      this._errorHandlingService.lastErrorCode = errorCode;
                  }
              }
          },
          {
              key: "eventService",
              get: /**
     * Protected getter for eventService
     * @return {IEventService}
     */ function get() {
                  return this._eventService;
              }
          },
          {
              key: "loggingService",
              get: /**
     * Protected getter for loggingService
     * @return {ILoggingService}
     */ function get() {
                  return this._loggingService;
              }
          },
          {
              /**
     * Common reset method for all APIs. New settings are merged with the existing settings.
     * @param {Settings} settings
     * @param {ResetOptions} options
     * @protected
     */ key: "commonReset",
              value: function commonReset(settings, options) {
                  this.apiLog("reset", "Called", LogLevelEnum.INFO);
                  this.settings = _object_spread$1({}, this.settings, settings);
                  this.clearScheduledCommit();
                  this.currentState = global_constants.STATE_NOT_INITIALIZED;
                  this.lastErrorCode = "0";
                  if ((options === null || options === void 0 ? void 0 : options.preserveListeners) !== true) {
                      this._eventService.reset();
                  }
                  this.startingData = {};
                  this._setCMIElements.clear();
                  if (this._offlineStorageService) {
                      this._offlineStorageService.updateSettings(this.settings);
                      if (settings === null || settings === void 0 ? void 0 : settings.courseId) {
                          this._courseId = settings.courseId;
                      }
                  }
              }
          },
          {
              key: "getOfflineLearnerId",
              value: function getOfflineLearnerId() {
                  return this.getCMIValue("core" in this.cmi ? "cmi.core.student_id" : "cmi.learner_id") || "";
              }
          },
          {
              /** Restores one value of an offline snapshot. */ key: "restoreOfflineValue",
              value: function restoreOfflineValue(element, value) {
                  this.setCMIValue(element, value);
              }
          },
          {
              key: "restoreOfflineData",
              value: function restoreOfflineData() {
                  var _this = this;
                  if (!this.settings.enableOfflineSupport || !this._courseId || !this.isNotInitialized()) {
                      return;
                  }
                  try {
                      var _ref;
                      var _this__offlineStorageService_getPendingOfflineData, _this__offlineStorageService;
                      var pending = (_ref = (_this__offlineStorageService = this._offlineStorageService) === null || _this__offlineStorageService === void 0 ? void 0 : (_this__offlineStorageService_getPendingOfflineData = _this__offlineStorageService.getPendingOfflineData) === null || _this__offlineStorageService_getPendingOfflineData === void 0 ? void 0 : _this__offlineStorageService_getPendingOfflineData.call(_this__offlineStorageService, this._courseId, this.getOfflineLearnerId())) !== null && _ref !== void 0 ? _ref : [];
                      if (pending.length) this.cmi.initialize();
                      var restoreValue = function restoreValue(element, value) {
                          if (!/^cmi\.(core\.)?(session_time|exit)$/.test(element) && !/^cmi\.comments_from_lms(\.|$)/.test(element)) {
                              try {
                                  _this.restoreOfflineValue(element, value);
                              } catch (unused) {}
                          }
                      };
                      var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                      try {
                          for(var _iterator = pending[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                              var data = _step.value;
                              try {
                                  var _data_runtimeData;
                                  var runtimeData = Array.isArray(data) ? data : (_data_runtimeData = data.runtimeData) !== null && _data_runtimeData !== void 0 ? _data_runtimeData : data;
                                  if (Array.isArray(runtimeData)) {
                                      this.apiLog("Initialize", "Skipping restore of params payload", LogLevelEnum.WARN);
                                  } else if (runtimeData.cmi) {
                                      this._serializationService.loadFromFlattenedJSON(flatten({
                                          cmi: runtimeData.cmi
                                      }), "", restoreValue, function() {
                                          return true;
                                      }, function() {});
                                  } else {
                                      var cmiData = Object.fromEntries(Object.entries(runtimeData).filter(function(param) {
                                          var _param = _sliced_to_array$1(param, 1), key = _param[0];
                                          return key.startsWith("cmi.");
                                      }));
                                      this._serializationService.loadFromFlattenedJSON(cmiData, "", restoreValue, function() {
                                          return true;
                                      }, function() {});
                                  }
                                  if (!Array.isArray(runtimeData) && !Array.isArray(data)) {
                                      var _this_restoreOfflineExtensions, _this1;
                                      (_this_restoreOfflineExtensions = (_this1 = this).restoreOfflineExtensions) === null || _this_restoreOfflineExtensions === void 0 ? void 0 : _this_restoreOfflineExtensions.call(_this1, runtimeData, data.sharedData);
                                  }
                              } catch (error) {
                                  this.apiLog("Initialize", "Error restoring offline data: ".concat(error), LogLevelEnum.ERROR);
                              }
                          }
                      } catch (err) {
                          _didIteratorError = true;
                          _iteratorError = err;
                      } finally{
                          try {
                              if (!_iteratorNormalCompletion && _iterator.return != null) {
                                  _iterator.return();
                              }
                          } finally{
                              if (_didIteratorError) {
                                  throw _iteratorError;
                              }
                          }
                      }
                  } catch (error) {
                      this.apiLog("Initialize", "Error restoring offline data: ".concat(error), LogLevelEnum.ERROR);
                  }
              }
          },
          {
              /**
     * Initialize the API
     * @param {string} callbackName
     * @param {string} initializeMessage
     * @param {string} terminationMessage
     * @return {string}
     */ key: "initialize",
              value: function initialize(callbackName, initializeMessage, terminationMessage) {
                  var _this = this;
                  var returnValue = global_constants.SCORM_FALSE;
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
                          void this._offlineStorageService.hasPendingOfflineData(this._courseId).then(function(hasPendingData) {
                              if (hasPendingData) {
                                  var _this__offlineStorageService;
                                  _this.apiLog(callbackName, "Syncing pending offline data on initialization", LogLevelEnum.INFO);
                                  void ((_this__offlineStorageService = _this._offlineStorageService) === null || _this__offlineStorageService === void 0 ? void 0 : _this__offlineStorageService.syncOfflineData().then(function(syncSuccess) {
                                      if (syncSuccess) {
                                          _this.apiLog(callbackName, "Successfully synced offline data", LogLevelEnum.INFO);
                                      }
                                  }));
                              }
                          });
                      }
                  }
                  this.apiLog(callbackName, "returned: " + returnValue, LogLevelEnum.INFO);
                  this.clearSCORMError(returnValue);
                  return returnValue;
              }
          },
          {
              /**
     * Logging for all SCORM actions
     *
     * @param {string} functionName
     * @param {string} logMessage
     * @param {number} messageLevel
     * @param {string} CMIElement
     */ key: "apiLog",
              value: function apiLog(functionName, logMessage, messageLevel, CMIElement) {
                  logMessage = formatMessage(functionName, logMessage, CMIElement);
                  this._loggingService.log(messageLevel, logMessage);
              }
          },
          {
              key: "settings",
              get: /**
     * Getter for _settings
     * @return {InternalSettings}
     */ function get() {
                  return this._settings;
              },
              set: /**
     * Setter for _settings
     * @param {Settings} settings
     */ function set(settings) {
                  var _this__httpService;
                  var previousSettings = this._settings;
                  this._settings = _object_spread$1({}, this._settings, settings);
                  (_this__httpService = this._httpService) === null || _this__httpService === void 0 ? void 0 : _this__httpService.updateSettings(this._settings);
                  if (settings.logLevel !== void 0 && settings.logLevel !== previousSettings.logLevel) {
                      var _this__loggingService;
                      (_this__loggingService = this._loggingService) === null || _this__loggingService === void 0 ? void 0 : _this__loggingService.setLogLevel(settings.logLevel);
                  }
                  if (settings.onLogMessage !== void 0 && settings.onLogMessage !== previousSettings.onLogMessage) {
                      var _this__loggingService1;
                      (_this__loggingService1 = this._loggingService) === null || _this__loggingService1 === void 0 ? void 0 : _this__loggingService1.setLogHandler(settings.onLogMessage);
                  }
              }
          },
          {
              key: "pendingCommitCount",
              get: /**
     * Gets the number of captured commit requests that have not yet settled.
     *
     * @return {number} The number of in-flight commits
     */ function get() {
                  return this._pendingCommitCount;
              }
          },
          {
              /**
     * Resolves when all currently in-flight commits have settled. A timeout is
     * best-effort: the promise resolves when it elapses even if commits remain,
     * and callers can inspect pendingCommitCount afterward to detect that case.
     *
     * @param {Object} [options] - Settle options
     * @param {number} [options.timeoutMs] - Maximum time to wait in milliseconds
     * @return {Promise<void>} A promise that resolves after the drain or timeout
     */ key: "whenCommitsSettled",
              value: function whenCommitsSettled(options) {
                  var _this = this;
                  if (this._pendingCommitCount === 0) {
                      return Promise.resolve();
                  }
                  return new Promise(function(resolve) {
                      var waiter = {
                          resolve: resolve
                      };
                      if ((options === null || options === void 0 ? void 0 : options.timeoutMs) !== void 0) {
                          waiter.timeoutId = setTimeout(function() {
                              var waiterIndex = _this._commitSettleWaiters.indexOf(waiter);
                              if (waiterIndex === -1) {
                                  return;
                              }
                              _this._commitSettleWaiters.splice(waiterIndex, 1);
                              resolve();
                          }, options.timeoutMs);
                      }
                      _this._commitSettleWaiters.push(waiter);
                  });
              }
          },
          {
              /** Resolve and clear every waiter after the pending count reaches zero. */ key: "_flushCommitSettleWaiters",
              value: function _flushCommitSettleWaiters() {
                  var waiters = this._commitSettleWaiters.splice(0);
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = waiters[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var waiter = _step.value;
                          if (waiter.timeoutId !== void 0) {
                              clearTimeout(waiter.timeoutId);
                          }
                          waiter.resolve();
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
              }
          },
          {
              /**
     * Terminates the current run of the API
     * @param {string} callbackName
     * @param {boolean} checkTerminated
     * @return {string}
     */ key: "terminate",
              value: function terminate(callbackName, checkTerminated) {
                  var returnValue = global_constants.SCORM_TRUE;
                  var stateCheckPassed = false;
                  if (this.isNotInitialized()) {
                      var _this__error_codes_TERMINATION_BEFORE_INIT;
                      var errorCode = (_this__error_codes_TERMINATION_BEFORE_INIT = this._error_codes.TERMINATION_BEFORE_INIT) !== null && _this__error_codes_TERMINATION_BEFORE_INIT !== void 0 ? _this__error_codes_TERMINATION_BEFORE_INIT : 0;
                      this.throwSCORMError("api", errorCode);
                      returnValue = global_constants.SCORM_FALSE;
                  } else if (checkTerminated && this.isTerminated()) {
                      var _this__error_codes_MULTIPLE_TERMINATION;
                      var errorCode1 = (_this__error_codes_MULTIPLE_TERMINATION = this._error_codes.MULTIPLE_TERMINATION) !== null && _this__error_codes_MULTIPLE_TERMINATION !== void 0 ? _this__error_codes_MULTIPLE_TERMINATION : 0;
                      this.throwSCORMError("api", errorCode1);
                      if (errorCode1 === 113) returnValue = global_constants.SCORM_FALSE;
                  } else {
                      var _result_errorCode;
                      stateCheckPassed = true;
                      this.processListeners("BeforeTerminate");
                      var result = this.storeData(true, "terminate");
                      if (((_result_errorCode = result.errorCode) !== null && _result_errorCode !== void 0 ? _result_errorCode : 0) > 0) {
                          var _result_errorCode1;
                          if (result.errorMessage) {
                              this.apiLog("terminate", "Terminate failed with error: ".concat(result.errorMessage), LogLevelEnum.ERROR);
                          }
                          if (result.errorDetails) {
                              this.apiLog("terminate", "Error details: ".concat(JSON.stringify(result.errorDetails)), LogLevelEnum.DEBUG);
                          }
                          this.throwSCORMError("api", (_result_errorCode1 = result.errorCode) !== null && _result_errorCode1 !== void 0 ? _result_errorCode1 : 0);
                          returnValue = global_constants.SCORM_FALSE;
                      } else {
                          var _ref;
                          this.currentState = global_constants.STATE_TERMINATED;
                          if (checkTerminated) this.lastErrorCode = "0";
                          var resultValue = (_ref = result === null || result === void 0 ? void 0 : result.result) !== null && _ref !== void 0 ? _ref : global_constants.SCORM_TRUE;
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
          },
          {
              /**
     * Public Get/Set calls may name only SCORM data model elements. Host loading uses
     * getCMIValue and setCMIValue directly, so it is not affected. A missing or empty
     * name keeps its own error code. Any other value must be a primitive string.
     */ key: "checkElementAccess",
              value: function checkElementAccess(method, element) {
                  var _this__error_codes_UNDEFINED_DATA_MODEL;
                  if (element === void 0 || element === null || element === "") return true;
                  if (typeof element === "string" && isDataModelElement(element, this.scorm2004)) return true;
                  var name = typeof element === "string" ? element : typeof element === "undefined" ? "undefined" : _type_of$9(element);
                  this.throwSCORMError(name, (_this__error_codes_UNDEFINED_DATA_MODEL = this._error_codes.UNDEFINED_DATA_MODEL) !== null && _this__error_codes_UNDEFINED_DATA_MODEL !== void 0 ? _this__error_codes_UNDEFINED_DATA_MODEL : 401, "The data model element passed to ".concat(method, " (").concat(name, ") is not a valid SCORM data model element."));
                  return false;
              }
          },
          {
              /**
     * Get the value of the CMIElement.
     *
     * @param {string} callbackName
     * @param {boolean} checkTerminated
     * @param {string} CMIElement
     * @return {string}
     */ key: "getValue",
              value: function getValue(callbackName, checkTerminated, CMIElement) {
                  var _this__error_codes_RETRIEVE_BEFORE_INIT, _this__error_codes_RETRIEVE_AFTER_TERM;
                  var returnValue = "";
                  if (this.checkState(checkTerminated, (_this__error_codes_RETRIEVE_BEFORE_INIT = this._error_codes.RETRIEVE_BEFORE_INIT) !== null && _this__error_codes_RETRIEVE_BEFORE_INIT !== void 0 ? _this__error_codes_RETRIEVE_BEFORE_INIT : 0, (_this__error_codes_RETRIEVE_AFTER_TERM = this._error_codes.RETRIEVE_AFTER_TERM) !== null && _this__error_codes_RETRIEVE_AFTER_TERM !== void 0 ? _this__error_codes_RETRIEVE_AFTER_TERM : 0)) {
                      try {
                          if (this.checkElementAccess(callbackName, CMIElement)) {
                              returnValue = this.getCMIValue(CMIElement);
                              if (returnValue !== null && (typeof returnValue === "undefined" ? "undefined" : _type_of$9(returnValue)) === "object") {
                                  var _this__error_codes_UNDEFINED_DATA_MODEL;
                                  this.throwSCORMError(CMIElement, (_this__error_codes_UNDEFINED_DATA_MODEL = this._error_codes.UNDEFINED_DATA_MODEL) !== null && _this__error_codes_UNDEFINED_DATA_MODEL !== void 0 ? _this__error_codes_UNDEFINED_DATA_MODEL : 401);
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
                  var rawReturn = returnValue;
                  if (typeof rawReturn === "number" || typeof rawReturn === "boolean") {
                      return String(rawReturn);
                  }
                  return returnValue;
              }
          },
          {
              /**
     * Sets the value of the CMIElement.
     *
     * @param {string} callbackName
     * @param {string} commitCallback
     * @param {boolean} checkTerminated
     * @param {string} CMIElement
     * @param {*} value
     * @return {string}
     */ key: "setValue",
              value: function setValue(callbackName, commitCallback, checkTerminated, CMIElement, value) {
                  var _this__error_codes_STORE_BEFORE_INIT, _this__error_codes_STORE_AFTER_TERM;
                  if (value !== void 0) {
                      value = String(value);
                  }
                  var returnValue = global_constants.SCORM_FALSE;
                  if (this.checkState(checkTerminated, (_this__error_codes_STORE_BEFORE_INIT = this._error_codes.STORE_BEFORE_INIT) !== null && _this__error_codes_STORE_BEFORE_INIT !== void 0 ? _this__error_codes_STORE_BEFORE_INIT : 0, (_this__error_codes_STORE_AFTER_TERM = this._error_codes.STORE_AFTER_TERM) !== null && _this__error_codes_STORE_AFTER_TERM !== void 0 ? _this__error_codes_STORE_AFTER_TERM : 0)) {
                      try {
                          if (this.checkElementAccess(callbackName, CMIElement)) {
                              if (this.isContainerElement(CMIElement)) {
                                  var _this__error_codes_UNDEFINED_DATA_MODEL;
                                  this.throwSCORMError(CMIElement, (_this__error_codes_UNDEFINED_DATA_MODEL = this._error_codes.UNDEFINED_DATA_MODEL) !== null && _this__error_codes_UNDEFINED_DATA_MODEL !== void 0 ? _this__error_codes_UNDEFINED_DATA_MODEL : 401);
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
                  this.apiLog(callbackName, ": " + value + ": result: " + returnValue, LogLevelEnum.INFO, CMIElement);
                  if (this.lastErrorCode === "0") {
                      this.clearSCORMError(returnValue);
                  }
                  return returnValue;
              }
          },
          {
              /**
     * Inspect stored model objects without invoking leaf getters (which may be
     * write-only). This public SetValue guard must not affect LMS loading or the
     * internal value-access service. Missing rows are inspected using detached children.
     */ key: "isContainerElement",
              value: function isContainerElement(element) {
                  var target = this;
                  var foundFirstIndex = false;
                  var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                  try {
                      for(var _iterator = element.split(".")[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                          var attribute = _step.value;
                          if (target === null || (typeof target === "undefined" ? "undefined" : _type_of$9(target)) !== "object") return false;
                          if (_instanceof(target, CMIArray)) {
                              var index = parseInt(attribute || "0", 10);
                              if (!isNaN(index)) {
                                  var _target_childArray_index;
                                  if (index > target.childArray.length) return false;
                                  target = (_target_childArray_index = target.childArray[index]) !== null && _target_childArray_index !== void 0 ? _target_childArray_index : this.getChildElement(element, "", foundFirstIndex, true);
                                  foundFirstIndex = true;
                                  continue;
                              }
                          }
                          var descriptor = Object.getOwnPropertyDescriptor(target, attribute);
                          if (!descriptor || !("value" in descriptor)) return false;
                          target = descriptor.value;
                      }
                  } catch (err) {
                      _didIteratorError = true;
                      _iteratorError = err;
                  } finally{
                      try {
                          if (!_iteratorNormalCompletion && _iterator.return != null) {
                              _iterator.return();
                          }
                      } finally{
                          if (_didIteratorError) {
                              throw _iteratorError;
                          }
                      }
                  }
                  return target !== null && (typeof target === "undefined" ? "undefined" : _type_of$9(target)) === "object";
              }
          },
          {
              /**
     * Orders LMS to store all content parameters
     * @param {string} callbackName
     * @param {boolean} checkTerminated
     * @param {CommitTrigger} trigger - What initiated the commit
     * @return {string}
     */ key: "commit",
              value: function commit(callbackName) {
                  var _this = this;
                  var checkTerminated = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : false, trigger = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : "manual";
                  this.clearScheduledCommit();
                  var returnValue = global_constants.SCORM_TRUE;
                  if (this.isNotInitialized()) {
                      var _this__error_codes_COMMIT_BEFORE_INIT;
                      var errorCode = (_this__error_codes_COMMIT_BEFORE_INIT = this._error_codes.COMMIT_BEFORE_INIT) !== null && _this__error_codes_COMMIT_BEFORE_INIT !== void 0 ? _this__error_codes_COMMIT_BEFORE_INIT : 0;
                      this.throwSCORMError("api", errorCode);
                      returnValue = global_constants.SCORM_FALSE;
                  } else if (checkTerminated && this.isTerminated()) {
                      var _this__error_codes_COMMIT_AFTER_TERM;
                      var errorCode1 = (_this__error_codes_COMMIT_AFTER_TERM = this._error_codes.COMMIT_AFTER_TERM) !== null && _this__error_codes_COMMIT_AFTER_TERM !== void 0 ? _this__error_codes_COMMIT_AFTER_TERM : 0;
                      this.throwSCORMError("api", errorCode1);
                      if (errorCode1 === 143) returnValue = global_constants.SCORM_FALSE;
                  } else {
                      var _result_errorCode, _ref;
                      var result = this.storeData(false, trigger);
                      var errorCode2 = (_result_errorCode = result.errorCode) !== null && _result_errorCode !== void 0 ? _result_errorCode : 0;
                      if (errorCode2 > 0) {
                          if (result.errorMessage) {
                              this.apiLog("commit", "Commit failed with error: ".concat(result.errorMessage), LogLevelEnum.ERROR);
                          }
                          if (result.errorDetails) {
                              this.apiLog("commit", "Error details: ".concat(JSON.stringify(result.errorDetails)), LogLevelEnum.DEBUG);
                          }
                          this.throwSCORMError("api", errorCode2);
                      }
                      var resultValue = (_ref = result === null || result === void 0 ? void 0 : result.result) !== null && _ref !== void 0 ? _ref : global_constants.SCORM_FALSE;
                      returnValue = typeof resultValue === "boolean" ? String(resultValue) : resultValue;
                      this.apiLog(callbackName, " Result: " + returnValue, LogLevelEnum.DEBUG, "HttpRequest");
                      if (checkTerminated && errorCode2 === 0) this.lastErrorCode = "0";
                      this.processListeners(callbackName);
                      if (this.settings.enableOfflineSupport && this._offlineStorageService && this._offlineStorageService.isDeviceOnline() && this._courseId) {
                          void this._offlineStorageService.hasPendingOfflineData(this._courseId).then(function(hasPendingData) {
                              if (hasPendingData) {
                                  var _this__offlineStorageService;
                                  _this.apiLog(callbackName, "Syncing pending offline data", LogLevelEnum.INFO);
                                  void ((_this__offlineStorageService = _this._offlineStorageService) === null || _this__offlineStorageService === void 0 ? void 0 : _this__offlineStorageService.syncOfflineData().then(function(syncSuccess) {
                                      if (syncSuccess) {
                                          _this.apiLog(callbackName, "Successfully synced offline data", LogLevelEnum.INFO);
                                      } else {
                                          _this.apiLog(callbackName, "Failed to sync some offline data", LogLevelEnum.WARN);
                                      }
                                  }));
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
          },
          {
              /**
     * Returns last error code
     * @param {string} callbackName
     * @return {string}
     */ key: "getLastError",
              value: function getLastError(callbackName) {
                  var returnValue = String(this.lastErrorCode);
                  this.processListeners(callbackName);
                  this.apiLog(callbackName, "returned: " + returnValue, LogLevelEnum.INFO);
                  return returnValue;
              }
          },
          {
              /**
     * Returns the errorNumber error description
     *
     * @param {string} callbackName
     * @param {(string|number)} CMIErrorCode
     * @return {string} - Error description string (max 255 chars per spec)
     */ key: "getErrorString",
              value: function getErrorString(callbackName, CMIErrorCode) {
                  var returnValue = "";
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
          },
          {
              /**
     * Returns a comprehensive description of the errorNumber error.
     *
     * @param {string} callbackName
     * @param {(string|number)} CMIErrorCode
     * @return {string}
     */ key: "getDiagnostic",
              value: function getDiagnostic(callbackName, CMIErrorCode) {
                  var returnValue = "";
                  var errorCode = CMIErrorCode === "" ? String(this.lastErrorCode) : CMIErrorCode;
                  if (errorCode !== null && errorCode !== "") {
                      var customDiagnostic = this._errorHandlingService.lastDiagnostic;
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
          },
          {
              /**
     * Checks the LMS state and ensures it has been initialized.
     *
     * @param {boolean} checkTerminated
     * @param {number} beforeInitError
     * @param {number} afterTermError
     * @return {boolean}
     */ key: "checkState",
              value: function checkState(checkTerminated, beforeInitError, afterTermError) {
                  if (this.isNotInitialized()) {
                      this.throwSCORMError("api", beforeInitError);
                      return false;
                  } else if (checkTerminated && this.isTerminated()) {
                      this.throwSCORMError("api", afterTermError);
                      return false;
                  }
                  return true;
              }
          },
          {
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
     */ key: "_checkForDuplicateId",
              value: function _checkForDuplicateId(CMIElement, value) {
                  var getCMIArrayProperty = function getCMIArrayProperty(obj, prop) {
                      if (obj && (typeof obj === "undefined" ? "undefined" : _type_of$9(obj)) === "object" && prop in obj) {
                          var value2 = obj[prop];
                          return _instanceof(value2, CMIArray) ? value2 : void 0;
                      }
                      return void 0;
                  };
                  var hasDuplicateId = function hasDuplicateId(array, currentIndex, idValue) {
                      for(var i = 0; i < array.childArray.length; i++){
                          if (i !== currentIndex) {
                              var child = array.childArray[i];
                              if (child && (typeof child === "undefined" ? "undefined" : _type_of$9(child)) === "object" && "id" in child && child.id === idValue) {
                                  return true;
                              }
                          }
                      }
                      return false;
                  };
                  var objectivesMatch = CMIElement.match(/^cmi\.objectives\.(\d+)\.id$/);
                  if (objectivesMatch && objectivesMatch[1]) {
                      var currentIndex = parseInt(objectivesMatch[1], 10);
                      var objectives = getCMIArrayProperty(this.cmi, "objectives");
                      if (objectives) {
                          return hasDuplicateId(objectives, currentIndex, value);
                      }
                      return false;
                  }
                  var interactionObjectivesMatch = CMIElement.match(/^cmi\.interactions\.(\d+)\.objectives\.(\d+)\.id$/);
                  if (interactionObjectivesMatch && interactionObjectivesMatch[1] && interactionObjectivesMatch[2]) {
                      var interactionIndex = parseInt(interactionObjectivesMatch[1], 10);
                      var currentObjIndex = parseInt(interactionObjectivesMatch[2], 10);
                      var interactions = getCMIArrayProperty(this.cmi, "interactions");
                      if (interactions) {
                          var interaction = interactions.childArray[interactionIndex];
                          if (interaction) {
                              var objectives1 = getCMIArrayProperty(interaction, "objectives");
                              if (objectives1) {
                                  return hasDuplicateId(objectives1, currentObjIndex, value);
                              }
                          }
                      }
                      return false;
                  }
                  return false;
              }
          },
          {
              /**
     * Returns the message that corresponds to errorNumber
     * APIs that inherit BaseAPI should override this function
     *
     * @param {(string|number)} _errorNumber
     * @param {boolean} _detail
     * @return {string}
     * @abstract
     */ key: "getLmsErrorMessageDetails",
              value: function getLmsErrorMessageDetails(_errorNumber) {
                  throw new Error("The getLmsErrorMessageDetails method has not been implemented");
              }
          },
          {
              /**
     * Gets the value for the specific element.
     * APIs that inherit BaseAPI should override this function
     *
     * @param {string} _CMIElement
     * @return {string}
     * @abstract
     */ key: "getCMIValue",
              value: function getCMIValue(_CMIElement) {
                  throw new Error("The getCMIValue method has not been implemented");
              }
          },
          {
              /**
     * Sets the value for the specific element.
     * APIs that inherit BaseAPI should override this function
     *
     * @param {string} _CMIElement
     * @param {any} _value
     * @return {string}
     * @abstract
     */ key: "setCMIValue",
              value: function setCMIValue(_CMIElement, _value) {
                  throw new Error("The setCMIValue method has not been implemented");
              }
          },
          {
              /**
     * Shared API method to set a value for a given element.
     * Delegates to CMIValueAccessService for the complex traversal logic.
     *
     * @param {string} methodName
     * @param {boolean} scorm2004
     * @param {string} CMIElement
     * @param {any} value
     * @return {string}
     */ key: "_commonSetCMIValue",
              value: function _commonSetCMIValue(methodName, scorm2004, CMIElement, value) {
                  var result = this._cmiValueAccessService.setCMIValue(methodName, scorm2004, CMIElement, value);
                  if (result === global_constants.SCORM_TRUE) {
                      this._setCMIElements.add(CMIElement);
                  }
                  return result;
              }
          },
          {
              /**
     * Gets a value from the CMI Object.
     * Delegates to CMIValueAccessService for the complex traversal logic.
     *
     * @param {string} methodName
     * @param {boolean} scorm2004
     * @param {string} CMIElement
     * @return {any}
     */ key: "_commonGetCMIValue",
              value: function _commonGetCMIValue(methodName, scorm2004, CMIElement) {
                  return this._cmiValueAccessService.getCMIValue(methodName, scorm2004, CMIElement);
              }
          },
          {
              /**
     * Hook invoked by getValue after a successful resolution. Standards that must
     * distinguish "implemented but never set, no default value" from a
     * legitimately empty value override this to raise VALUE_NOT_INITIALIZED.
     * Default is a no-op, so SCORM 1.2 / AICC keep returning "" with code 0.
     *
     * @param {string} _CMIElement - the element that was read
     * @param {any} _returnValue - the value getCMIValue resolved
     * @protected
     */ key: "checkUninitializedGet",
              value: function checkUninitializedGet(_CMIElement, _returnValue) {}
          },
          {
              /**
     * Returns true if the API's current state is STATE_INITIALIZED
     *
     * @return {boolean}
     */ key: "isInitialized",
              value: function isInitialized() {
                  return this.currentState === global_constants.STATE_INITIALIZED;
              }
          },
          {
              /**
     * Returns true if the API's current state is STATE_NOT_INITIALIZED
     *
     * @return {boolean}
     */ key: "isNotInitialized",
              value: function isNotInitialized() {
                  return this.currentState === global_constants.STATE_NOT_INITIALIZED;
              }
          },
          {
              /**
     * Returns true if the API's current state is STATE_TERMINATED
     *
     * @return {boolean}
     */ key: "isTerminated",
              value: function isTerminated() {
                  return this.currentState === global_constants.STATE_TERMINATED;
              }
          },
          {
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
     */ key: "on",
              value: function on(listenerName, callback) {
                  this._eventService.on(listenerName, callback);
              }
          },
          {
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
     */ key: "off",
              value: function off(listenerName, callback) {
                  this._eventService.off(listenerName, callback);
              }
          },
          {
              /**
     * Provides a mechanism for clearing all listeners from a specific SCORM event.
     * This method removes all callbacks registered for the specified event.
     *
     * @param {string} listenerName - The name of the event to clear all listeners for
     * @example
     * // Remove all listeners for the Initialize event
     * api.clear("Initialize");
     */ key: "clear",
              value: function clear(listenerName) {
                  this._eventService.clear(listenerName);
              }
          },
          {
              /**
     * Processes any 'on' listeners that have been created for a specific event.
     * This method is called internally when SCORM events occur to notify all registered listeners.
     * It triggers all callback functions registered for the specified event.
     *
     * @param {string} functionName - The name of the function/event that occurred
     * @param {string} CMIElement - Optional CMI element involved in the event
     * @param {any} value - Optional value associated with the event
     * @param {CommitEventContext} context - Optional context for commit lifecycle events
     */ key: "processListeners",
              value: function processListeners(functionName, CMIElement, value, context) {
                  if (context !== void 0) {
                      this._eventService.processListeners(functionName, CMIElement, value, context);
                  } else {
                      this._eventService.processListeners(functionName, CMIElement, value);
                  }
              }
          },
          {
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
     */ key: "throwSCORMError",
              value: function throwSCORMError(CMIElement, errorNumber, message, messageLevel) {
                  this._errorHandlingService.throwSCORMError(CMIElement, errorNumber !== null && errorNumber !== void 0 ? errorNumber : 0, message, messageLevel);
              }
          },
          {
              /**
     * Clears the last SCORM error code when an operation succeeds.
     * This method is typically called after successful API operations to reset the error state.
     * It only clears the error if the success parameter is "true".
     *
     * @param {string} success - A string indicating whether the operation succeeded ("true" or "false")
     * @example
     * // Clear error after successful operation
     * this.clearSCORMError("true");
     */ key: "clearSCORMError",
              value: function clearSCORMError(success) {
                  this._errorHandlingService.clearSCORMError(success);
              }
          },
          {
              /**
     * Sets one value during loadFromJSON / loadFromFlattenedJSON. Throws when the
     * value is rejected so the loader can skip it, and leaves lastErrorCode as it
     * was before the call either way.
     */ key: "loadCMIValue",
              value: function loadCMIValue(CMIElement, value) {
                  var previousErrorCode = this.lastErrorCode;
                  this.lastErrorCode = "0";
                  try {
                      this.setCMIValue(CMIElement, value);
                      if (this.lastErrorCode !== "0") {
                          throw new Error("SCORM error ".concat(this.lastErrorCode));
                      }
                  } finally{
                      this.lastErrorCode = previousErrorCode;
                  }
              }
          },
          {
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
     */ key: "loadFromFlattenedJSON",
              value: function loadFromFlattenedJSON(json, CMIElement) {
                  var _this = this;
                  if (!CMIElement) {
                      CMIElement = "";
                  }
                  this._serializationService.loadFromFlattenedJSON(json, CMIElement, function(CMIElement2, value) {
                      return _this.loadCMIValue(CMIElement2, value);
                  }, function() {
                      return _this.isNotInitialized();
                  }, function(data) {
                      _this.startingData = data;
                  }, function(element, error) {
                      _this.apiLog("loadFromJSON", "Skipped invalid value for ".concat(element, ": ").concat(String(error)), LogLevelEnum.WARN);
                  });
              }
          },
          {
              /**
     * Returns a flattened JSON object representing the current CMI data.
     */ key: "getFlattenedCMI",
              value: function getFlattenedCMI() {
                  var snapshot = flatten(this.renderCMIToJSONObject());
                  var addKeywords = function addKeywords1(model, path) {
                      var _ref;
                      var _model_toJSON;
                      for(var _i = 0, _iter = [
                          "_version",
                          "_children",
                          "_count"
                      ]; _i < _iter.length; _i++){
                          var keyword = _iter[_i];
                          if (keyword in model) {
                              snapshot["".concat(path, ".").concat(keyword)] = String(model[keyword]);
                          }
                      }
                      var _iteratorNormalCompletion = true, _didIteratorError = false, _iteratorError = undefined;
                      try {
                          for(var _iterator = Object.entries((_ref = (_model_toJSON = model.toJSON) === null || _model_toJSON === void 0 ? void 0 : _model_toJSON.call(model)) !== null && _ref !== void 0 ? _ref : {})[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true){
                              var _step_value = _sliced_to_array$1(_step.value, 2), name = _step_value[0], child = _step_value[1];
                              if (_instanceof(child, BaseCMI)) addKeywords(child, "".concat(path, ".").concat(name));
                          }
                      } catch (err) {
                          _didIteratorError = true;
                          _iteratorError = err;
                      } finally{
                          try {
                              if (!_iteratorNormalCompletion && _iterator.return != null) {
                                  _iterator.return();
                              }
                          } finally{
                              if (_didIteratorError) {
                                  throw _iteratorError;
                              }
                          }
                      }
                  };
                  addKeywords(this.cmi, "cmi");
                  return snapshot;
              }
          },
          {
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
     */ key: "loadFromJSON",
              value: function loadFromJSON(json) {
                  var _this = this;
                  var CMIElement = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : "";
                  if ((!CMIElement || CMIElement === "") && !Object.hasOwnProperty.call(json, "cmi") && !Object.hasOwnProperty.call(json, "adl")) {
                      CMIElement = "cmi";
                  }
                  this._serializationService.loadFromJSON(json, CMIElement, function(CMIElement2, value) {
                      return _this.loadCMIValue(CMIElement2, value);
                  }, function() {
                      return _this.isNotInitialized();
                  }, function(data) {
                      _this.startingData = data;
                  }, function(element, error) {
                      _this.apiLog("loadFromJSON", "Skipped invalid value for ".concat(element, ": ").concat(String(error)), LogLevelEnum.WARN);
                  });
              }
          },
          {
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
     */ key: "renderCMIToJSONString",
              value: function renderCMIToJSONString() {
                  return this._serializationService.renderCMIToJSONString(this.cmi, this.settings.sendFullCommit);
              }
          },
          {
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
     */ key: "renderCMIToJSONObject",
              value: function renderCMIToJSONObject() {
                  return this._serializationService.renderCMIToJSONObject(this.cmi, this.settings.sendFullCommit);
              }
          },
          {
              /**
     * Process an HTTP request
     *
     * @param {string} url - The URL to send the request to
     * @param {CommitObject | StringKeyMap | Array<any>} params - The parameters to send
     * @param {boolean} immediate - Whether to send the request immediately without waiting
     * @param {CommitTrigger} [trigger] - What initiated the commit
     * @returns {ResultObject} - The result of the request
     */ key: "processHttpRequest",
              value: function processHttpRequest(url, params) {
                  var _this = this;
                  var immediate = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : false, trigger = arguments.length > 3 ? arguments[3] : void 0;
                  var sequence = ++this._commitSequence;
                  this._pendingCommitCount += 1;
                  var settled = false;
                  var completionDeferred = false;
                  var settle = function settle() {
                      if (settled) {
                          return;
                      }
                      settled = true;
                      _this._pendingCommitCount -= 1;
                      if (_this._pendingCommitCount === 0) {
                          _this._flushCommitSettleWaiters();
                      }
                  };
                  try {
                      var resolvedTrigger = trigger !== null && trigger !== void 0 ? trigger : immediate ? "terminate" : "manual";
                      var finalParams = params;
                      if (immediate && this.settings.terminateCommitPayloadField) {
                          var field = this.settings.terminateCommitPayloadField;
                          if (Array.isArray(finalParams)) {
                              finalParams = _to_consumable_array(finalParams).concat([
                                  "".concat(encodeURIComponent(field), "=true")
                              ]);
                          } else if (finalParams && (typeof finalParams === "undefined" ? "undefined" : _type_of$9(finalParams)) === "object") {
                              finalParams = _object_spread_props$1(_object_spread$1({}, finalParams), _define_property$1({}, field, true));
                          }
                      }
                      if (this.settings.includeCommitSequence === true) {
                          if (Array.isArray(finalParams)) {
                              finalParams = _to_consumable_array(finalParams).concat([
                                  "commitSequence=".concat(sequence)
                              ]);
                          } else if (finalParams && (typeof finalParams === "undefined" ? "undefined" : _type_of$9(finalParams)) === "object") {
                              finalParams = _object_spread_props$1(_object_spread$1({}, finalParams), {
                                  commitSequence: sequence
                              });
                          }
                      }
                      var finalUrl = immediate && this.settings.terminateCommitParam ? appendQueryParam(url, this.settings.terminateCommitParam, "true") : url;
                      var metadata = {
                          isTerminateCommit: immediate,
                          trigger: resolvedTrigger,
                          sequence: sequence
                      };
                      var context = {
                          url: finalUrl,
                          trigger: resolvedTrigger,
                          isTerminateCommit: immediate,
                          sequence: sequence
                      };
                      if (this.settings.enableOfflineSupport && this._offlineStorageService && !this._offlineStorageService.isDeviceOnline() && this._courseId) {
                          this.apiLog("processHttpRequest", "Device is offline, storing data locally", LogLevelEnum.INFO);
                          return this._offlineStorageService.storeOffline(this._courseId, finalParams, _object_spread_props$1(_object_spread$1({
                              learnerId: this.getOfflineLearnerId()
                          }, this.captureOfflineSharedData && {
                              writableSharedData: this.captureOfflineSharedData()
                          }), {
                              isTerminateCommit: immediate,
                              sequence: sequence
                          }));
                      }
                      var apiLog = function apiLog(functionName, message, level, element) {
                          return _this.apiLog(functionName, message, level, element);
                      };
                      var processListeners = function processListeners(functionName, CMIElement, value) {
                          if (functionName === "CommitSuccess" || functionName === "CommitError") {
                              if (functionName === "CommitError" && typeof value === "number") {
                                  context.errorCode = value;
                              }
                              settle();
                              _this.processListeners(functionName, CMIElement, value, context);
                          } else {
                              _this.processListeners(functionName, CMIElement, value);
                          }
                      };
                      var result = this._httpService.processHttpRequest(finalUrl, finalParams, immediate, apiLog, processListeners, metadata, settle);
                      completionDeferred = this._httpService.reportsRequestCompletion === true;
                      return result;
                  } finally{
                      if (!completionDeferred) {
                          settle();
                      }
                  }
              }
          },
          {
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
     */ key: "scheduleCommit",
              value: function scheduleCommit(when, callback) {
                  if (!this._timeout) {
                      this._timeout = new ScheduledCommit(this, when, callback);
                      this.apiLog("scheduleCommit", "scheduled", LogLevelEnum.DEBUG, "");
                  }
              }
          },
          {
              /**
     * Clears and cancels any currently scheduled commits.
     * This method is typically called when an explicit commit is performed
     * or when the API is terminated, to prevent redundant commits.
     *
     * @example
     * // Cancel any pending scheduled commits
     * api.clearScheduledCommit();
     */ key: "clearScheduledCommit",
              value: function clearScheduledCommit() {
                  if (this._timeout) {
                      this._timeout.cancel();
                      this._timeout = void 0;
                      this.apiLog("clearScheduledCommit", "cleared", LogLevelEnum.DEBUG, "");
                  }
              }
          },
          {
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
     */ key: "_checkObjectHasProperty",
              value: function _checkObjectHasProperty(obj, attribute) {
                  if (obj === null || obj === void 0 || (typeof obj === "undefined" ? "undefined" : _type_of$9(obj)) !== "object") {
                      return false;
                  }
                  return Object.hasOwnProperty.call(obj, attribute) || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(obj), attribute) != null || attribute in obj;
              }
          },
          {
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
     */ key: "handleValueAccessException",
              value: function handleValueAccessException(CMIElement, e, returnValue) {
                  if (_instanceof(e, ValidationError)) {
                      this.lastErrorCode = String(e.errorCode);
                      if (returnValue !== "") {
                          returnValue = global_constants.SCORM_FALSE;
                      }
                      this.throwSCORMError(CMIElement, e.errorCode, e.errorMessage);
                  } else {
                      if (_instanceof(e, Error) && e.message) {
                          this.throwSCORMError(CMIElement, this._error_codes.GENERAL, e.message);
                      } else {
                          this.throwSCORMError(CMIElement, this._error_codes.GENERAL, "Unknown error");
                      }
                  }
                  return returnValue;
              }
          },
          {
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
     */ key: "getCommitObject",
              value: function getCommitObject(terminateCommit) {
                  var _this = this;
                  return this._serializationService.getCommitObject(terminateCommit, this.settings.alwaysSendTotalTime, this.settings.renderCommonCommitFields, function(terminateCommit2, includeTotalTime) {
                      return _this.renderCommitObject(terminateCommit2, includeTotalTime);
                  }, function(terminateCommit2, includeTotalTime) {
                      return _this.renderCommitCMI(terminateCommit2, includeTotalTime);
                  }, this.settings.logLevel);
              }
          }
      ]);
      return BaseAPI;
  }();

  function _assert_this_initialized$8(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$8(_this, derived, args) {
      derived = _get_prototype_of$8(derived);
      return _possible_constructor_return$8(_this, _is_native_reflect_construct$8() ? Reflect.construct(derived, args || [], _get_prototype_of$8(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$8(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$8(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$8(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$8(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get_prototype_of$8(o) {
      _get_prototype_of$8 = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$8(o);
  }
  function _inherits$8(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$8(subClass, superClass);
  }
  function _is_native_reflect_construct$8() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$8 = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$8(self, call) {
      if (call && (_type_of$8(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$8(self);
  }
  function _set_prototype_of$8(o, p) {
      _set_prototype_of$8 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$8(o, p);
  }
  function _type_of$8(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$8 = Object.defineProperty;
  var __defNormalProp$8 = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$8(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$8 = function __publicField(obj, key, value) {
      return __defNormalProp$8(obj, (typeof key === "undefined" ? "undefined" : _type_of$8(key)) !== "symbol" ? key + "" : key, value);
  };
  var CMIScore = /*#__PURE__*/ function(BaseCMI) {
      _inherits$8(CMIScore, BaseCMI);
      function CMIScore(params) {
          _class_call_check$8(this, CMIScore);
          var _this;
          var _params_allowEmptyString;
          _this = _call_super$8(this, CMIScore, [
              params.CMIElement
          ]);
          __publicField$8(_this, "__children");
          /**
       * Score range validation pattern (e.g., "0#100" for SCORM 1.2).
       * Set to `false` to disable range validation (e.g., for SCORM 2004 where scores have no upper bound).
       * This property is intentionally unused in the base class but provides subclass flexibility.
       */ __publicField$8(_this, "__score_range");
          __publicField$8(_this, "__invalid_error_code");
          __publicField$8(_this, "__invalid_type_code");
          __publicField$8(_this, "__invalid_range_code");
          __publicField$8(_this, "__decimal_regex");
          __publicField$8(_this, "__error_class");
          /**
       * When true, an empty string is a valid value (clears the element). SCORM 1.2
       * score elements may be blank per the ADL 1.2 CTS; SCORM 2004 leaves this off.
       */ __publicField$8(_this, "__allow_empty_string");
          __publicField$8(_this, "_raw", "");
          __publicField$8(_this, "_min", "");
          __publicField$8(_this, "_max");
          __publicField$8(_this, "_defaultMax");
          _this.__children = params.score_children || scorm12_constants.score_children;
          _this.__score_range = !params.score_range ? false : scorm12_regex.score_range;
          _this._max = params.max || params.max === "" ? params.max : "100";
          _this._defaultMax = _this._max;
          _this.__invalid_error_code = params.invalidErrorCode || scorm12_errors.INVALID_SET_VALUE;
          _this.__invalid_type_code = params.invalidTypeCode || scorm12_errors.TYPE_MISMATCH;
          _this.__invalid_range_code = params.invalidRangeCode || scorm12_errors.VALUE_OUT_OF_RANGE;
          _this.__decimal_regex = params.decimalRegex || scorm12_regex.CMIDecimal;
          _this.__error_class = params.errorClass;
          _this.__allow_empty_string = (_params_allowEmptyString = params.allowEmptyString) !== null && _params_allowEmptyString !== void 0 ? _params_allowEmptyString : false;
          return _this;
      }
      _create_class$8(CMIScore, [
          {
              /**
     * Clear raw and min and restore the constructor default for max.
     */ key: "reset",
              value: function reset() {
                  this._initialized = false;
                  this._raw = "";
                  this._min = "";
                  this._max = this._defaultMax;
              }
          },
          {
              key: "_children",
              get: /**
     * Getter for _children
     * @return {string}
     */ function get() {
                  return this.__children;
              },
              set: /**
     * Setter for _children. Just throws an error.
     * @param {string} _children
     */ function set(_children) {
                  throw new this.__error_class(this._cmi_element + "._children", this.__invalid_error_code);
              }
          },
          {
              key: "raw",
              get: /**
     * Getter for _raw
     * @return {string}
     */ function get() {
                  return this._raw;
              },
              set: /**
     * Setter for _raw
     * @param {string} raw
     */ function set(raw) {
                  if (validationService.validateScore(this._cmi_element + ".raw", raw, this.__decimal_regex, this.__score_range, this.__invalid_type_code, this.__invalid_range_code, this.__error_class, this.__allow_empty_string)) {
                      this._raw = raw;
                  }
              }
          },
          {
              key: "min",
              get: /**
     * Getter for _min
     * @return {string}
     */ function get() {
                  return this._min;
              },
              set: /**
     * Setter for _min
     * @param {string} min
     */ function set(min) {
                  if (validationService.validateScore(this._cmi_element + ".min", min, this.__decimal_regex, this.__score_range, this.__invalid_type_code, this.__invalid_range_code, this.__error_class, this.__allow_empty_string)) {
                      this._min = min;
                  }
              }
          },
          {
              key: "max",
              get: /**
     * Getter for _max
     * @return {string}
     */ function get() {
                  return this._max;
              },
              set: /**
     * Setter for _max
     * @param {string} max
     */ function set(max) {
                  if (validationService.validateScore(this._cmi_element + ".max", max, this.__decimal_regex, this.__score_range, this.__invalid_type_code, this.__invalid_range_code, this.__error_class, this.__allow_empty_string)) {
                      this._max = max;
                  }
              }
          },
          {
              /**
     * Gets score object with numeric values
     * @return {ScoreObject}
     */ key: "getScoreObject",
              value: function getScoreObject() {
                  var scoreObject = {};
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
          },
          {
              /**
     * toJSON for *.score
     * @return {
     *    {
     *      min: string,
     *      max: string,
     *      raw: string
     *    }
     *    }
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      raw: this.raw,
                      min: this.min,
                      max: this.max
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return CMIScore;
  }(BaseCMI);

  function _assert_this_initialized$7(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$7(_this, derived, args) {
      derived = _get_prototype_of$7(derived);
      return _possible_constructor_return$7(_this, _is_native_reflect_construct$7() ? Reflect.construct(derived, args || [], _get_prototype_of$7(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$7(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$7(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$7(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$7(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get$3(target, property, receiver) {
      if (typeof Reflect !== "undefined" && Reflect.get) _get$3 = Reflect.get;
      else {
          _get$3 = function get(target, property, receiver) {
              var base = _super_prop_base$3(target, property);
              if (!base) return;
              var desc = Object.getOwnPropertyDescriptor(base, property);
              if (desc.get) return desc.get.call(receiver || target);
              return desc.value;
          };
      }
      return _get$3(target, property, receiver || target);
  }
  function _get_prototype_of$7(o) {
      _get_prototype_of$7 = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$7(o);
  }
  function _inherits$7(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$7(subClass, superClass);
  }
  function _is_native_reflect_construct$7() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$7 = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$7(self, call) {
      if (call && (_type_of$7(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$7(self);
  }
  function _set_prototype_of$7(o, p) {
      _set_prototype_of$7 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$7(o, p);
  }
  function _super_prop_base$3(object, property) {
      while(!Object.prototype.hasOwnProperty.call(object, property)){
          object = _get_prototype_of$7(object);
          if (object === null) break;
      }
      return object;
  }
  function _type_of$7(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$7 = Object.defineProperty;
  var __defNormalProp$7 = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$7(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$7 = function __publicField(obj, key, value) {
      return __defNormalProp$7(obj, (typeof key === "undefined" ? "undefined" : _type_of$7(key)) !== "symbol" ? key + "" : key, value);
  };
  var CMICore = /*#__PURE__*/ function(BaseCMI) {
      _inherits$7(CMICore, BaseCMI);
      function CMICore() {
          _class_call_check$7(this, CMICore);
          var _this;
          _this = _call_super$7(this, CMICore, [
              "cmi.core"
          ]);
          __publicField$7(_this, "score");
          __publicField$7(_this, "__children", scorm12_constants.core_children);
          __publicField$7(_this, "_student_id", "");
          __publicField$7(_this, "_student_name", "");
          __publicField$7(_this, "_lesson_location", "");
          __publicField$7(_this, "_credit", "");
          __publicField$7(_this, "_lesson_status", "not attempted");
          __publicField$7(_this, "_entry", "");
          __publicField$7(_this, "_total_time", "");
          __publicField$7(_this, "_lesson_mode", "normal");
          __publicField$7(_this, "_exit", "");
          __publicField$7(_this, "_session_time", "00:00:00");
          __publicField$7(_this, "_suspend_data", "");
          _this.score = new CMIScore({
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
          return _this;
      }
      _create_class$7(CMICore, [
          {
              /**
     * Called when the API has been initialized after the CMI has been created
     */ key: "initialize",
              value: function initialize() {
                  var _this_score;
                  _get$3(_get_prototype_of$7(CMICore.prototype), "initialize", this).call(this);
                  (_this_score = this.score) === null || _this_score === void 0 ? void 0 : _this_score.initialize();
              }
          },
          {
              /**
     * Called when the API has been reset
     */ key: "reset",
              value: function reset() {
                  var _this_score;
                  this._initialized = false;
                  this._lesson_location = "";
                  this._lesson_status = "not attempted";
                  this._suspend_data = "";
                  this._exit = "";
                  this._entry = "";
                  this._session_time = "00:00:00";
                  (_this_score = this.score) === null || _this_score === void 0 ? void 0 : _this_score.reset();
              }
          },
          {
              key: "_children",
              get: /**
     * Getter for __children
     * @return {string}
     * @private
     */ function get() {
                  return this.__children;
              },
              set: /**
     * Setter for __children. Just throws an error.
     * @param {string} _children
     * @private
     */ function set(_children) {
                  throw new Scorm12ValidationError(this._cmi_element + "._children", scorm12_errors.INVALID_SET_VALUE);
              }
          },
          {
              key: "student_id",
              get: /**
     * Getter for _student_id
     * @return {string}
     */ function get() {
                  return this._student_id;
              },
              set: /**
     * Setter for _student_id. Can only be called before  initialization.
     * @param {string} student_id
     */ function set(student_id) {
                  if (this.initialized) {
                      throw new Scorm12ValidationError(this._cmi_element + ".student_id", scorm12_errors.READ_ONLY_ELEMENT);
                  } else {
                      this._student_id = student_id;
                  }
              }
          },
          {
              key: "student_name",
              get: /**
     * Getter for _student_name
     * @return {string}
     */ function get() {
                  return this._student_name;
              },
              set: /**
     * Setter for _student_name. Can only be called before  initialization.
     * @param {string} student_name
     */ function set(student_name) {
                  if (this.initialized) {
                      throw new Scorm12ValidationError(this._cmi_element + ".student_name", scorm12_errors.READ_ONLY_ELEMENT);
                  } else {
                      this._student_name = student_name;
                  }
              }
          },
          {
              key: "lesson_location",
              get: /**
     * Getter for _lesson_location
     * @return {string}
     */ function get() {
                  return this._lesson_location;
              },
              set: /**
     * Setter for _lesson_location
     * @param {string} lesson_location
     */ function set(lesson_location) {
                  if (check12ValidFormat(this._cmi_element + ".lesson_location", lesson_location, scorm12_regex.CMIString256, true)) {
                      this._lesson_location = lesson_location;
                  }
              }
          },
          {
              key: "credit",
              get: /**
     * Getter for _credit
     * @return {string}
     */ function get() {
                  return this._credit;
              },
              set: /**
     * Setter for _credit. Can only be called before  initialization.
     * @param {string} credit
     */ function set(credit) {
                  if (this.initialized) {
                      throw new Scorm12ValidationError(this._cmi_element + ".credit", scorm12_errors.READ_ONLY_ELEMENT);
                  } else {
                      if (check12ValidFormat(this._cmi_element + ".credit", credit, scorm12_regex.CMICredit, true)) {
                          this._credit = credit;
                      }
                  }
              }
          },
          {
              key: "lesson_status",
              get: /**
     * Getter for _lesson_status
     * @spec RTE 3.4.2.1.7 - cmi.core.lesson_status
     * @return {string}
     */ function get() {
                  return this._lesson_status;
              },
              set: /**
     * Setter for _lesson_status
     * @spec RTE 3.4.2.1.7 - cmi.core.lesson_status
     * @param {string} lesson_status
     */ function set(lesson_status) {
                  if (this.initialized) {
                      if (check12ValidFormat(this._cmi_element + ".lesson_status", lesson_status, scorm12_regex.CMIStatus)) {
                          this._lesson_status = lesson_status;
                      }
                  } else {
                      if (check12ValidFormat(this._cmi_element + ".lesson_status", lesson_status, scorm12_regex.CMIStatus2)) {
                          this._lesson_status = lesson_status;
                      }
                  }
              }
          },
          {
              key: "entry",
              get: /**
     * Getter for _entry
     * @return {string}
     */ function get() {
                  return this._entry;
              },
              set: /**
     * Setter for _entry. Can only be called before  initialization.
     * @param {string} entry
     */ function set(entry) {
                  if (this.initialized) {
                      throw new Scorm12ValidationError(this._cmi_element + ".entry", scorm12_errors.READ_ONLY_ELEMENT);
                  } else {
                      if (check12ValidFormat(this._cmi_element + ".entry", entry, scorm12_regex.CMIEntry, true)) {
                          this._entry = entry;
                      }
                  }
              }
          },
          {
              key: "total_time",
              get: /**
     * Getter for _total_time
     * @spec RTE p. 3-58 - cmi.core.total_time
     * @return {string}
     */ function get() {
                  return this._total_time;
              },
              set: /**
     * Setter for _total_time. Can only be called before  initialization.
     * @spec RTE p. 3-58 - cmi.core.total_time
     * @param {string} total_time
     */ function set(total_time) {
                  if (this.initialized) {
                      throw new Scorm12ValidationError(this._cmi_element + ".total_time", scorm12_errors.READ_ONLY_ELEMENT);
                  } else {
                      if (check12ValidFormat(this._cmi_element + ".total_time", total_time, scorm12_regex.CMITimespan, true)) {
                          if (total_time) {
                              var totalSeconds = getTimeAsSeconds(total_time, scorm12_regex.CMITimespan);
                              this._total_time = getSecondsAsHHMMSS(totalSeconds);
                          } else {
                              this._total_time = total_time;
                          }
                      }
                  }
              }
          },
          {
              key: "lesson_mode",
              get: /**
     * Getter for _lesson_mode
     * @return {string}
     */ function get() {
                  return this._lesson_mode;
              },
              set: /**
     * Setter for _lesson_mode. Can only be called before  initialization.
     * @param {string} lesson_mode
     */ function set(lesson_mode) {
                  if (this.initialized) {
                      throw new Scorm12ValidationError(this._cmi_element + ".lesson_mode", scorm12_errors.READ_ONLY_ELEMENT);
                  } else {
                      if (check12ValidFormat(this._cmi_element + ".lesson_mode", lesson_mode, scorm12_regex.CMILessonMode)) {
                          this._lesson_mode = lesson_mode;
                      }
                  }
              }
          },
          {
              key: "exit",
              get: /**
     * Getter for _exit. Should only be called during JSON export.
     * @return {string}
     */ function get() {
                  if (!this.jsonString) {
                      throw new Scorm12ValidationError(this._cmi_element + ".exit", scorm12_errors.WRITE_ONLY_ELEMENT);
                  }
                  return this._exit;
              },
              set: /**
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
     */ function set(exit) {
                  if (exit === "normal") {
                      console.warn("SCORM 1.2: Received non-standard value 'normal' for cmi.core.exit; normalizing to empty string.");
                      exit = "";
                  }
                  if (check12ValidFormat(this._cmi_element + ".exit", exit, scorm12_regex.CMIExit, true)) {
                      this._exit = exit;
                  }
              }
          },
          {
              key: "session_time",
              get: /**
     * Getter for _session_time. Should only be called during JSON export.
     * @return {string}
     */ function get() {
                  if (!this.jsonString) {
                      throw new Scorm12ValidationError(this._cmi_element + ".session_time", scorm12_errors.WRITE_ONLY_ELEMENT);
                  }
                  return this._session_time;
              },
              set: /**
     * Setter for _session_time
     * @param {string} session_time
     */ function set(session_time) {
                  if (session_time === "") {
                      return;
                  }
                  if (check12ValidFormat(this._cmi_element + ".session_time", session_time, scorm12_regex.CMITimespan)) {
                      var totalSeconds = getTimeAsSeconds(session_time, scorm12_regex.CMITimespan);
                      this._session_time = getSecondsAsHHMMSS(totalSeconds);
                  }
              }
          },
          {
              key: "suspend_data",
              get: /**
     * Getter for _suspend_data
     * @return {string}
     */ function get() {
                  return this._suspend_data;
              },
              set: /**
     * Setter for _suspend_data
     *
     * SPEC COMPLIANCE NOTE:
     * Uses CMIString64000 (64000 char limit) instead of spec-defined CMIString4096.
     * See scorm12_regex.CMIString64000 documentation for rationale.
     *
     * @param {string} suspend_data
     */ function set(suspend_data) {
                  if (check12ValidFormat(this._cmi_element + ".suspend_data", suspend_data, scorm12_regex.CMIString64000, true)) {
                      this._suspend_data = suspend_data;
                  }
              }
          },
          {
              /**
     * Adds the current session time to the existing total time.
     * @param {number} start_time
     * @return {string}
     */ key: "getCurrentTotalTime",
              value: function getCurrentTotalTime(start_time) {
                  var sessionTime = this._session_time;
                  if (typeof start_time !== "undefined") {
                      var seconds = (/* @__PURE__ */ new Date()).getTime() - start_time;
                      sessionTime = getSecondsAsHHMMSS(seconds / 1e3);
                  }
                  return addHHMMSSTimeStrings(this._total_time, sessionTime, new RegExp(scorm12_regex.CMITimespan));
              }
          },
          {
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
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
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
      ]);
      return CMICore;
  }(BaseCMI);

  function _assert_this_initialized$6(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$6(_this, derived, args) {
      derived = _get_prototype_of$6(derived);
      return _possible_constructor_return$6(_this, _is_native_reflect_construct$6() ? Reflect.construct(derived, args || [], _get_prototype_of$6(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$6(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$6(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$6(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$6(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get_prototype_of$6(o) {
      _get_prototype_of$6 = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$6(o);
  }
  function _inherits$6(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$6(subClass, superClass);
  }
  function _is_native_reflect_construct$6() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$6 = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$6(self, call) {
      if (call && (_type_of$6(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$6(self);
  }
  function _set_prototype_of$6(o, p) {
      _set_prototype_of$6 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$6(o, p);
  }
  function _type_of$6(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$6 = Object.defineProperty;
  var __defNormalProp$6 = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$6(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$6 = function __publicField(obj, key, value) {
      return __defNormalProp$6(obj, (typeof key === "undefined" ? "undefined" : _type_of$6(key)) !== "symbol" ? key + "" : key, value);
  };
  var CMIObjectives = /*#__PURE__*/ function(CMIArray) {
      _inherits$6(CMIObjectives, CMIArray);
      function CMIObjectives() {
          _class_call_check$6(this, CMIObjectives);
          return _call_super$6(this, CMIObjectives, [
              {
                  CMIElement: "cmi.objectives",
                  children: scorm12_constants.objectives_children,
                  errorCode: scorm12_errors.INVALID_SET_VALUE,
                  errorClass: Scorm12ValidationError
              }
          ]);
      }
      return CMIObjectives;
  }(CMIArray);
  var CMIObjectivesObject = /*#__PURE__*/ function(BaseCMI) {
      _inherits$6(CMIObjectivesObject, BaseCMI);
      function CMIObjectivesObject() {
          _class_call_check$6(this, CMIObjectivesObject);
          var _this;
          _this = _call_super$6(this, CMIObjectivesObject, [
              "cmi.objectives.n"
          ]);
          __publicField$6(_this, "score");
          __publicField$6(_this, "_id", "");
          __publicField$6(_this, "_status", "");
          _this.score = new CMIScore({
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
          return _this;
      }
      _create_class$6(CMIObjectivesObject, [
          {
              /**
     * Called when the API has been reset
     */ key: "reset",
              value: function reset() {
                  var _this_score;
                  this._initialized = false;
                  this._id = "";
                  this._status = "";
                  (_this_score = this.score) === null || _this_score === void 0 ? void 0 : _this_score.reset();
              }
          },
          {
              key: "id",
              get: /**
     * Getter for _id
     * @spec RTE p. 3-58 - cmi.objectives.n.id
     * @return {string}
     */ function get() {
                  return this._id;
              },
              set: /**
     * Setter for _id
     * @spec RTE p. 3-58 - cmi.objectives.n.id
     * @param {string} id
     */ function set(id) {
                  if (check12ValidFormat(this._cmi_element + ".id", id, scorm12_regex.CMIIdentifier)) {
                      this._id = id;
                  }
              }
          },
          {
              key: "status",
              get: /**
     * Getter for _status
     * @spec RTE 3.4.2.6.3 - cmi.objectives.n.status
     * @return {string}
     */ function get() {
                  return this._status;
              },
              set: /**
     * Setter for _status
     * @spec RTE 3.4.2.6.3 - cmi.objectives.n.status
     * @param {string} status
     */ function set(status) {
                  if (check12ValidFormat(this._cmi_element + ".status", status, scorm12_regex.CMIStatus2)) {
                      this._status = status;
                  }
              }
          },
          {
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
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      id: this.id,
                      status: this.status,
                      score: this.score
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return CMIObjectivesObject;
  }(BaseCMI);

  function _assert_this_initialized$5(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$5(_this, derived, args) {
      derived = _get_prototype_of$5(derived);
      return _possible_constructor_return$5(_this, _is_native_reflect_construct$5() ? Reflect.construct(derived, args || [], _get_prototype_of$5(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$5(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$5(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$5(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$5(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get_prototype_of$5(o) {
      _get_prototype_of$5 = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$5(o);
  }
  function _inherits$5(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$5(subClass, superClass);
  }
  function _is_native_reflect_construct$5() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$5 = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$5(self, call) {
      if (call && (_type_of$5(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$5(self);
  }
  function _set_prototype_of$5(o, p) {
      _set_prototype_of$5 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$5(o, p);
  }
  function _type_of$5(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$5 = Object.defineProperty;
  var __defNormalProp$5 = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$5(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$5 = function __publicField(obj, key, value) {
      return __defNormalProp$5(obj, (typeof key === "undefined" ? "undefined" : _type_of$5(key)) !== "symbol" ? key + "" : key, value);
  };
  function parseTimeAllowed(value, fieldName) {
      try {
          check12ValidFormat(fieldName, value, scorm12_regex.CMITimespan, true);
          var totalSeconds = getTimeAsSeconds(value, scorm12_regex.CMITimespan);
          return getSecondsAsHHMMSS(totalSeconds);
      } catch (e) {}
      try {
          check12ValidFormat(fieldName, value, scorm2004_regex.CMITimespan, true);
          var totalSeconds1 = getDurationAsSeconds(value, scorm2004_regex.CMITimespan);
          return getSecondsAsHHMMSS(totalSeconds1);
      } catch (e) {}
      throw new Scorm12ValidationError(fieldName, scorm12_errors.TYPE_MISMATCH);
  }
  var CMIStudentData = /*#__PURE__*/ function(BaseCMI) {
      _inherits$5(CMIStudentData, BaseCMI);
      function CMIStudentData(student_data_children) {
          _class_call_check$5(this, CMIStudentData);
          var _this;
          _this = _call_super$5(this, CMIStudentData, [
              "cmi.student_data"
          ]);
          __publicField$5(_this, "__children");
          __publicField$5(_this, "_mastery_score", "");
          __publicField$5(_this, "_max_time_allowed", "");
          __publicField$5(_this, "_time_limit_action", "continue,no message");
          _this.__children = student_data_children ? student_data_children : scorm12_constants.student_data_children;
          return _this;
      }
      _create_class$5(CMIStudentData, [
          {
              /**
     * Called when the API has been reset
     */ key: "reset",
              value: function reset() {
                  var clearLaunchData = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : false;
                  this._initialized = false;
                  if (clearLaunchData) {
                      this._mastery_score = "";
                      this._max_time_allowed = "";
                      this._time_limit_action = "continue,no message";
                  }
              }
          },
          {
              key: "_children",
              get: /**
     * Getter for __children
     * @return {string}
     * @private
     */ function get() {
                  return this.__children;
              },
              set: /**
     * Setter for __children. Just throws an error.
     * @param {string} _children
     * @private
     */ function set(_children) {
                  throw new Scorm12ValidationError(this._cmi_element + "._children", scorm12_errors.INVALID_SET_VALUE);
              }
          },
          {
              key: "mastery_score",
              get: /**
     * Getter for _mastery_score
     * @return {string}
     */ function get() {
                  return this._mastery_score;
              },
              set: /**
     * Setter for _mastery_score. Can only be called before initialization.
     * @param {string} mastery_score
     */ function set(mastery_score) {
                  validationService.validateReadOnly(this._cmi_element + ".mastery_score", this.initialized);
                  if (mastery_score === void 0 || mastery_score === null) {
                      return;
                  }
                  var normalizedMasteryScore = mastery_score;
                  if (typeof normalizedMasteryScore !== "string") {
                      normalizedMasteryScore = String(normalizedMasteryScore);
                  }
                  if (normalizedMasteryScore === "") {
                      this._mastery_score = mastery_score;
                      return;
                  }
                  if (check12ValidFormat(this._cmi_element + ".mastery_score", normalizedMasteryScore, scorm12_regex.CMIDecimal) && check12ValidRange(this._cmi_element + ".mastery_score", normalizedMasteryScore, scorm12_regex.score_range)) {
                      this._mastery_score = normalizedMasteryScore;
                  }
              }
          },
          {
              key: "max_time_allowed",
              get: /**
     * Getter for _max_time_allowed
     * @return {string}
     */ function get() {
                  return this._max_time_allowed;
              },
              set: /**
     * Setter for _max_time_allowed. Can only be called before initialization.
     * @param {string} max_time_allowed
     */ function set(max_time_allowed) {
                  validationService.validateReadOnly(this._cmi_element + ".max_time_allowed", this.initialized);
                  if (max_time_allowed === void 0 || max_time_allowed === null) {
                      return;
                  }
                  var normalizedValue = typeof max_time_allowed === "string" ? max_time_allowed : String(max_time_allowed);
                  if (normalizedValue === "") {
                      this._max_time_allowed = "";
                      return;
                  }
                  this._max_time_allowed = parseTimeAllowed(normalizedValue, this._cmi_element + ".max_time_allowed");
              }
          },
          {
              key: "time_limit_action",
              get: /**
     * Getter for _time_limit_action
     * @return {string}
     */ function get() {
                  return this._time_limit_action;
              },
              set: /**
     * Setter for _time_limit_action. Can only be called before initialization.
     * @param {string} time_limit_action
     */ function set(time_limit_action) {
                  validationService.validateReadOnly(this._cmi_element + ".time_limit_action", this.initialized);
                  if (time_limit_action === void 0 || time_limit_action === null) {
                      return;
                  }
                  var normalizedValue = typeof time_limit_action === "string" ? time_limit_action : String(time_limit_action);
                  if (check12ValidFormat(this._cmi_element + ".time_limit_action", normalizedValue, scorm12_regex.CMITimeLimitAction, true)) {
                      this._time_limit_action = normalizedValue;
                  }
              }
          },
          {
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
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      mastery_score: this.mastery_score,
                      max_time_allowed: this.max_time_allowed,
                      time_limit_action: this.time_limit_action
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return CMIStudentData;
  }(BaseCMI);

  function _assert_this_initialized$4(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$4(_this, derived, args) {
      derived = _get_prototype_of$4(derived);
      return _possible_constructor_return$4(_this, _is_native_reflect_construct$4() ? Reflect.construct(derived, args || [], _get_prototype_of$4(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$4(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$4(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$4(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$4(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get_prototype_of$4(o) {
      _get_prototype_of$4 = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$4(o);
  }
  function _inherits$4(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$4(subClass, superClass);
  }
  function _is_native_reflect_construct$4() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$4 = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$4(self, call) {
      if (call && (_type_of$4(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$4(self);
  }
  function _set_prototype_of$4(o, p) {
      _set_prototype_of$4 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$4(o, p);
  }
  function _type_of$4(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$4 = Object.defineProperty;
  var __defNormalProp$4 = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$4(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$4 = function __publicField(obj, key, value) {
      return __defNormalProp$4(obj, (typeof key === "undefined" ? "undefined" : _type_of$4(key)) !== "symbol" ? key + "" : key, value);
  };
  var CMIStudentPreference = /*#__PURE__*/ function(BaseCMI) {
      _inherits$4(CMIStudentPreference, BaseCMI);
      function CMIStudentPreference(student_preference_children) {
          _class_call_check$4(this, CMIStudentPreference);
          var _this;
          _this = _call_super$4(this, CMIStudentPreference, [
              "cmi.student_preference"
          ]);
          __publicField$4(_this, "__children");
          __publicField$4(_this, "_audio", "");
          __publicField$4(_this, "_language", "");
          __publicField$4(_this, "_speed", "");
          __publicField$4(_this, "_text", "");
          _this.__children = student_preference_children ? student_preference_children : scorm12_constants.student_preference_children;
          return _this;
      }
      _create_class$4(CMIStudentPreference, [
          {
              /**
     * Called when the API has been reset
     */ key: "reset",
              value: function reset() {
                  this._initialized = false;
              }
          },
          {
              key: "_children",
              get: /**
     * Getter for __children
     * @return {string}
     * @private
     */ function get() {
                  return this.__children;
              },
              set: /**
     * Setter for __children. Just throws an error.
     * @param {string} _children
     * @private
     */ function set(_children) {
                  throw new Scorm12ValidationError(this._cmi_element + "._children", scorm12_errors.INVALID_SET_VALUE);
              }
          },
          {
              key: "audio",
              get: /**
     * Getter for _audio
     * @spec RTE 3.4.2.3.1 - cmi.student_preference.audio
     * @return {string}
     */ function get() {
                  return this._audio;
              },
              set: /**
     * Setter for _audio
     * @spec RTE 3.4.2.3.1 - cmi.student_preference.audio
     * @param {string} audio
     */ function set(audio) {
                  if (validationService.validateScorm12Audio(this._cmi_element + ".audio", audio)) {
                      this._audio = audio;
                  }
              }
          },
          {
              key: "language",
              get: /**
     * Getter for _language
     * @spec RTE 3.4.2.3.2 - cmi.student_preference.language
     * @return {string}
     */ function get() {
                  return this._language;
              },
              set: /**
     * Setter for _language
     * @spec RTE 3.4.2.3.2 - cmi.student_preference.language
     * @param {string} language
     */ function set(language) {
                  if (validationService.validateScorm12Language(this._cmi_element + ".language", language)) {
                      this._language = language;
                  }
              }
          },
          {
              key: "speed",
              get: /**
     * Getter for _speed
     * @spec RTE 3.4.2.3.3 - cmi.student_preference.speed
     * @return {string}
     */ function get() {
                  return this._speed;
              },
              set: /**
     * Setter for _speed
     * @spec RTE 3.4.2.3.3 - cmi.student_preference.speed
     * @param {string} speed
     */ function set(speed) {
                  if (validationService.validateScorm12Speed(this._cmi_element + ".speed", speed)) {
                      this._speed = speed;
                  }
              }
          },
          {
              key: "text",
              get: /**
     * Getter for _text
     * @spec RTE 3.4.2.3.4 - cmi.student_preference.text
     * @return {string}
     */ function get() {
                  return this._text;
              },
              set: /**
     * Setter for _text
     * @spec RTE 3.4.2.3.4 - cmi.student_preference.text
     * @param {string} text
     */ function set(text) {
                  if (validationService.validateScorm12Text(this._cmi_element + ".text", text)) {
                      this._text = text;
                  }
              }
          },
          {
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
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      audio: this.audio,
                      language: this.language,
                      speed: this.speed,
                      text: this.text
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return CMIStudentPreference;
  }(BaseCMI);

  function _assert_this_initialized$3(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$3(_this, derived, args) {
      derived = _get_prototype_of$3(derived);
      return _possible_constructor_return$3(_this, _is_native_reflect_construct$3() ? Reflect.construct(derived, args || [], _get_prototype_of$3(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$3(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$3(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$3(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$3(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get$2(target, property, receiver) {
      if (typeof Reflect !== "undefined" && Reflect.get) _get$2 = Reflect.get;
      else {
          _get$2 = function get(target, property, receiver) {
              var base = _super_prop_base$2(target, property);
              if (!base) return;
              var desc = Object.getOwnPropertyDescriptor(base, property);
              if (desc.get) return desc.get.call(receiver || target);
              return desc.value;
          };
      }
      return _get$2(target, property, receiver || target);
  }
  function _get_prototype_of$3(o) {
      _get_prototype_of$3 = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$3(o);
  }
  function _inherits$3(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$3(subClass, superClass);
  }
  function _is_native_reflect_construct$3() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$3 = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$3(self, call) {
      if (call && (_type_of$3(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$3(self);
  }
  function _set_prototype_of$3(o, p) {
      _set_prototype_of$3 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$3(o, p);
  }
  function _super_prop_base$2(object, property) {
      while(!Object.prototype.hasOwnProperty.call(object, property)){
          object = _get_prototype_of$3(object);
          if (object === null) break;
      }
      return object;
  }
  function _type_of$3(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$3 = Object.defineProperty;
  var __defNormalProp$3 = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$3(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$3 = function __publicField(obj, key, value) {
      return __defNormalProp$3(obj, (typeof key === "undefined" ? "undefined" : _type_of$3(key)) !== "symbol" ? key + "" : key, value);
  };
  var CMIInteractions = /*#__PURE__*/ function(CMIArray) {
      _inherits$3(CMIInteractions, CMIArray);
      function CMIInteractions() {
          _class_call_check$3(this, CMIInteractions);
          return _call_super$3(this, CMIInteractions, [
              {
                  CMIElement: "cmi.interactions",
                  children: scorm12_constants.interactions_children,
                  errorCode: scorm12_errors.INVALID_SET_VALUE,
                  errorClass: Scorm12ValidationError
              }
          ]);
      }
      return CMIInteractions;
  }(CMIArray);
  var CMIInteractionsObject = /*#__PURE__*/ function(BaseCMI) {
      _inherits$3(CMIInteractionsObject, BaseCMI);
      function CMIInteractionsObject() {
          _class_call_check$3(this, CMIInteractionsObject);
          var _this;
          _this = _call_super$3(this, CMIInteractionsObject, [
              "cmi.interactions.n"
          ]);
          __publicField$3(_this, "objectives");
          __publicField$3(_this, "correct_responses");
          __publicField$3(_this, "_id", "");
          __publicField$3(_this, "_time", "");
          __publicField$3(_this, "_type", "");
          __publicField$3(_this, "_weighting", "");
          __publicField$3(_this, "_student_response", "");
          __publicField$3(_this, "_result", "");
          __publicField$3(_this, "_latency", "");
          _this.objectives = new CMIArray({
              CMIElement: "cmi.interactions.n.objectives",
              errorCode: scorm12_errors.INVALID_SET_VALUE,
              errorClass: Scorm12ValidationError,
              children: scorm12_constants.objectives_children
          });
          _this.correct_responses = new CMIArray({
              CMIElement: "cmi.interactions.correct_responses",
              errorCode: scorm12_errors.INVALID_SET_VALUE,
              errorClass: Scorm12ValidationError,
              children: scorm12_constants.correct_responses_children
          });
          return _this;
      }
      _create_class$3(CMIInteractionsObject, [
          {
              /**
     * Called when the API has been initialized after the CMI has been created
     */ key: "initialize",
              value: function initialize() {
                  var _this_objectives, _this_correct_responses;
                  _get$2(_get_prototype_of$3(CMIInteractionsObject.prototype), "initialize", this).call(this);
                  (_this_objectives = this.objectives) === null || _this_objectives === void 0 ? void 0 : _this_objectives.initialize();
                  (_this_correct_responses = this.correct_responses) === null || _this_correct_responses === void 0 ? void 0 : _this_correct_responses.initialize();
              }
          },
          {
              /**
     * Called when the API has been reset
     */ key: "reset",
              value: function reset() {
                  var _this_objectives, _this_correct_responses;
                  this._initialized = false;
                  this._id = "";
                  this._time = "";
                  this._type = "";
                  this._weighting = "";
                  this._student_response = "";
                  this._result = "";
                  this._latency = "";
                  (_this_objectives = this.objectives) === null || _this_objectives === void 0 ? void 0 : _this_objectives.reset();
                  (_this_correct_responses = this.correct_responses) === null || _this_correct_responses === void 0 ? void 0 : _this_correct_responses.reset();
              }
          },
          {
              key: "id",
              get: /**
     * Getter for _id. Should only be called during JSON export.
     * @return {string}
     */ function get() {
                  if (!this.jsonString) {
                      throw new Scorm12ValidationError(this._cmi_element + ".id", scorm12_errors.WRITE_ONLY_ELEMENT);
                  }
                  return this._id;
              },
              set: /**
     * Setter for _id
     * @param {string} id
     */ function set(id) {
                  if (check12ValidFormat(this._cmi_element + ".id", id, scorm12_regex.CMIIdentifier)) {
                      this._id = id;
                  }
              }
          },
          {
              key: "time",
              get: /**
     * Getter for _time. Should only be called during JSON export.
     * @return {string}
     */ function get() {
                  if (!this.jsonString) {
                      throw new Scorm12ValidationError(this._cmi_element + ".time", scorm12_errors.WRITE_ONLY_ELEMENT);
                  }
                  return this._time;
              },
              set: /**
     * Setter for _time
     * @param {string} time
     */ function set(time) {
                  if (check12ValidFormat(this._cmi_element + ".time", time, scorm12_regex.CMITime)) {
                      this._time = time;
                  }
              }
          },
          {
              key: "type",
              get: /**
     * Getter for _type. Should only be called during JSON export.
     * @return {string}
     */ function get() {
                  if (!this.jsonString) {
                      throw new Scorm12ValidationError(this._cmi_element + ".type", scorm12_errors.WRITE_ONLY_ELEMENT);
                  }
                  return this._type;
              },
              set: /**
     * Setter for _type
     * @param {string} type
     */ function set(type) {
                  if (check12ValidFormat(this._cmi_element + ".type", type, scorm12_regex.CMIType)) {
                      this._type = type;
                  }
              }
          },
          {
              key: "weighting",
              get: /**
     * Getter for _weighting. Should only be called during JSON export.
     * @return {string}
     */ function get() {
                  if (!this.jsonString) {
                      throw new Scorm12ValidationError(this._cmi_element + ".weighting", scorm12_errors.WRITE_ONLY_ELEMENT);
                  }
                  return this._weighting;
              },
              set: /**
     * Setter for _weighting
     * @param {string} weighting
     */ function set(weighting) {
                  if (check12ValidFormat(this._cmi_element + ".weighting", weighting, scorm12_regex.CMIDecimal, true)) {
                      this._weighting = weighting;
                  }
              }
          },
          {
              key: "student_response",
              get: /**
     * Getter for _student_response. Should only be called during JSON export.
     * @return {string}
     */ function get() {
                  if (!this.jsonString) {
                      throw new Scorm12ValidationError(this._cmi_element + ".student_response", scorm12_errors.WRITE_ONLY_ELEMENT);
                  }
                  return this._student_response;
              },
              set: /**
     * Setter for _student_response
     * @param {string} student_response
     */ function set(student_response) {
                  if (check12ValidFormat(this._cmi_element + ".student_response", student_response, scorm12_regex.CMIFeedback, true)) {
                      this._student_response = student_response;
                  }
              }
          },
          {
              key: "result",
              get: /**
     * Getter for _result. Should only be called during JSON export.
     * @return {string}
     */ function get() {
                  if (!this.jsonString) {
                      throw new Scorm12ValidationError(this._cmi_element + ".result", scorm12_errors.WRITE_ONLY_ELEMENT);
                  }
                  return this._result;
              },
              set: /**
     * Setter for _result
     * @spec RTE pp. 3-56 and 3-59 - cmi.interactions.n.result
     * Per SCORM 1.2 spec, valid values are "correct", "wrong", "unanticipated", "neutral", or a numeric score.
     * The spec requires "wrong" not "incorrect" for failed interactions.
     * @param {string} result
     */ function set(result) {
                  var normalizedResult = result;
                  if (result === "incorrect") {
                      normalizedResult = "wrong";
                      console.warn("SCORM 1.2: Received non-standard value 'incorrect' for cmi.interactions.n.result; normalizing to 'wrong'.");
                  }
                  if (check12ValidFormat(this._cmi_element + ".result", normalizedResult, scorm12_regex.CMIResult, // ADL's 1.2 CTS checks the numeric form with checkDecimal, which accepts blank
                  true)) {
                      this._result = normalizedResult;
                  }
              }
          },
          {
              key: "latency",
              get: /**
     * Getter for _latency. Should only be called during JSON export.
     * @return {string}
     */ function get() {
                  if (!this.jsonString) {
                      throw new Scorm12ValidationError(this._cmi_element + ".latency", scorm12_errors.WRITE_ONLY_ELEMENT);
                  }
                  return this._latency;
              },
              set: /**
     * Setter for _latency
     * @param {string} latency
     */ function set(latency) {
                  if (check12ValidFormat(this._cmi_element + ".latency", latency, scorm12_regex.CMITimespan)) {
                      var totalSeconds = getTimeAsSeconds(latency, scorm12_regex.CMITimespan);
                      this._latency = getSecondsAsHHMMSS(totalSeconds);
                  }
              }
          },
          {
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
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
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
      ]);
      return CMIInteractionsObject;
  }(BaseCMI);
  var CMIInteractionsObjectivesObject = /*#__PURE__*/ function(BaseCMI) {
      _inherits$3(CMIInteractionsObjectivesObject, BaseCMI);
      function CMIInteractionsObjectivesObject() {
          _class_call_check$3(this, CMIInteractionsObjectivesObject);
          var _this;
          _this = _call_super$3(this, CMIInteractionsObjectivesObject, [
              "cmi.interactions.n.objectives.n"
          ]);
          __publicField$3(_this, "_id", "");
          return _this;
      }
      _create_class$3(CMIInteractionsObjectivesObject, [
          {
              /**
     * Called when the API has been reset
     */ key: "reset",
              value: function reset() {
                  this._initialized = false;
                  this._id = "";
              }
          },
          {
              key: "id",
              get: /**
     * Getter for _id. Should only be called during JSON export.
     * @return {string}
     */ function get() {
                  if (!this.jsonString) {
                      throw new Scorm12ValidationError(this._cmi_element + ".id", scorm12_errors.WRITE_ONLY_ELEMENT);
                  }
                  return this._id;
              },
              set: /**
     * Setter for _id
     * @param {string} id
     */ function set(id) {
                  if (check12ValidFormat(this._cmi_element + ".id", id, scorm12_regex.CMIIdentifier)) {
                      this._id = id;
                  }
              }
          },
          {
              /**
     * toJSON for cmi.interactions.n.objectives.n
     * @return {
     *    {
     *      id: string
     *    }
     *  }
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      id: this.id
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return CMIInteractionsObjectivesObject;
  }(BaseCMI);
  var CMIInteractionsCorrectResponsesObject = /*#__PURE__*/ function(BaseCMI) {
      _inherits$3(CMIInteractionsCorrectResponsesObject, BaseCMI);
      function CMIInteractionsCorrectResponsesObject() {
          _class_call_check$3(this, CMIInteractionsCorrectResponsesObject);
          var _this;
          _this = _call_super$3(this, CMIInteractionsCorrectResponsesObject, [
              "cmi.interactions.correct_responses.n"
          ]);
          __publicField$3(_this, "_pattern", "");
          return _this;
      }
      _create_class$3(CMIInteractionsCorrectResponsesObject, [
          {
              /**
     * Called when the API has been reset
     */ key: "reset",
              value: function reset() {
                  this._initialized = false;
                  this._pattern = "";
              }
          },
          {
              key: "pattern",
              get: /**
     * Getter for _pattern
     * @return {string}
     */ function get() {
                  if (!this.jsonString) {
                      throw new Scorm12ValidationError(this._cmi_element + ".pattern", scorm12_errors.WRITE_ONLY_ELEMENT);
                  }
                  return this._pattern;
              },
              set: /**
     * Setter for _pattern
     * @param {string} pattern
     */ function set(pattern) {
                  if (check12ValidFormat(this._cmi_element + ".pattern", pattern, scorm12_regex.CMIFeedback, true)) {
                      this._pattern = pattern;
                  }
              }
          },
          {
              /**
     * toJSON for cmi.interactions.correct_responses.n
     * @return {
     *    {
     *      pattern: string
     *    }
     *  }
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      pattern: this._pattern
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return CMIInteractionsCorrectResponsesObject;
  }(BaseCMI);

  function _assert_this_initialized$2(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$2(_this, derived, args) {
      derived = _get_prototype_of$2(derived);
      return _possible_constructor_return$2(_this, _is_native_reflect_construct$2() ? Reflect.construct(derived, args || [], _get_prototype_of$2(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$2(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$2(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$2(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$2(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get$1(target, property, receiver) {
      if (typeof Reflect !== "undefined" && Reflect.get) _get$1 = Reflect.get;
      else {
          _get$1 = function get(target, property, receiver) {
              var base = _super_prop_base$1(target, property);
              if (!base) return;
              var desc = Object.getOwnPropertyDescriptor(base, property);
              if (desc.get) return desc.get.call(receiver || target);
              return desc.value;
          };
      }
      return _get$1(target, property, receiver || target);
  }
  function _get_prototype_of$2(o) {
      _get_prototype_of$2 = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$2(o);
  }
  function _inherits$2(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$2(subClass, superClass);
  }
  function _is_native_reflect_construct$2() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$2 = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$2(self, call) {
      if (call && (_type_of$2(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$2(self);
  }
  function _set_prototype_of$2(o, p) {
      _set_prototype_of$2 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$2(o, p);
  }
  function _super_prop_base$1(object, property) {
      while(!Object.prototype.hasOwnProperty.call(object, property)){
          object = _get_prototype_of$2(object);
          if (object === null) break;
      }
      return object;
  }
  function _type_of$2(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$2 = Object.defineProperty;
  var __defNormalProp$2 = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$2(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$2 = function __publicField(obj, key, value) {
      return __defNormalProp$2(obj, (typeof key === "undefined" ? "undefined" : _type_of$2(key)) !== "symbol" ? key + "" : key, value);
  };
  var CMI = /*#__PURE__*/ function(BaseRootCMI) {
      _inherits$2(CMI, BaseRootCMI);
      function CMI(cmi_children, student_data, initialized) {
          _class_call_check$2(this, CMI);
          var _this;
          _this = _call_super$2(this, CMI, [
              "cmi"
          ]);
          __publicField$2(_this, "__children", "");
          __publicField$2(_this, "__version", "3.4");
          __publicField$2(_this, "_launch_data", "");
          __publicField$2(_this, "_comments", "");
          __publicField$2(_this, "_comments_from_lms", "");
          __publicField$2(_this, "core");
          __publicField$2(_this, "objectives");
          __publicField$2(_this, "student_data");
          __publicField$2(_this, "student_preference");
          __publicField$2(_this, "interactions");
          if (initialized) _this.initialize();
          _this.__children = cmi_children ? cmi_children : scorm12_constants.cmi_children;
          _this.core = new CMICore();
          _this.objectives = new CMIObjectives();
          _this.student_data = student_data ? student_data : new CMIStudentData();
          _this.student_preference = new CMIStudentPreference();
          _this.interactions = new CMIInteractions();
          return _this;
      }
      _create_class$2(CMI, [
          {
              /**
     * Called when the API has been reset
     *
     * CMI-03: Uses consistent ?.reset() pattern for all child objects.
     * Objectives and interactions use reset(true) to clear arrays completely.
     */ key: "reset",
              value: function reset() {
                  var _this_core, _this_objectives, _this_interactions, _this_student_data, _this_student_preference;
                  this._initialized = false;
                  this._start_time = void 0;
                  this._launch_data = "";
                  this._comments = "";
                  (_this_core = this.core) === null || _this_core === void 0 ? void 0 : _this_core.reset();
                  (_this_objectives = this.objectives) === null || _this_objectives === void 0 ? void 0 : _this_objectives.reset(true);
                  (_this_interactions = this.interactions) === null || _this_interactions === void 0 ? void 0 : _this_interactions.reset(true);
                  (_this_student_data = this.student_data) === null || _this_student_data === void 0 ? void 0 : _this_student_data.reset();
                  (_this_student_preference = this.student_preference) === null || _this_student_preference === void 0 ? void 0 : _this_student_preference.reset();
              }
          },
          {
              /**
     * Called when the API has been initialized after the CMI has been created
     */ key: "initialize",
              value: function initialize() {
                  var _this_core, _this_objectives, _this_student_data, _this_student_preference, _this_interactions;
                  _get$1(_get_prototype_of$2(CMI.prototype), "initialize", this).call(this);
                  (_this_core = this.core) === null || _this_core === void 0 ? void 0 : _this_core.initialize();
                  (_this_objectives = this.objectives) === null || _this_objectives === void 0 ? void 0 : _this_objectives.initialize();
                  (_this_student_data = this.student_data) === null || _this_student_data === void 0 ? void 0 : _this_student_data.initialize();
                  (_this_student_preference = this.student_preference) === null || _this_student_preference === void 0 ? void 0 : _this_student_preference.initialize();
                  (_this_interactions = this.interactions) === null || _this_interactions === void 0 ? void 0 : _this_interactions.initialize();
              }
          },
          {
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
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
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
          },
          {
              key: "_version",
              get: /**
     * Getter for __version
     * @return {string}
     */ function get() {
                  return this.__version;
              },
              set: /**
     * Setter for __version. Just throws an error.
     * @param {string} _version
     */ function set(_version) {
                  throw new Scorm12ValidationError(this._cmi_element + "._version", scorm12_errors.INVALID_SET_VALUE);
              }
          },
          {
              key: "_children",
              get: /**
     * Getter for __children
     * @return {string}
     */ function get() {
                  return this.__children;
              },
              set: /**
     * Setter for __version. Just throws an error.
     * @param {string} _children
     */ function set(_children) {
                  throw new Scorm12ValidationError(this._cmi_element + "._children", scorm12_errors.INVALID_SET_VALUE);
              }
          },
          {
              key: "suspend_data",
              get: /**
     * Getter for _suspend_data
     * @return {string}
     */ function get() {
                  var _this_core;
                  return (_this_core = this.core) === null || _this_core === void 0 ? void 0 : _this_core.suspend_data;
              },
              set: /**
     * Setter for _suspend_data
     * @param {string} suspend_data
     */ function set(suspend_data) {
                  if (this.core) {
                      this.core.suspend_data = suspend_data;
                  }
              }
          },
          {
              key: "launch_data",
              get: /**
     * Getter for _launch_data
     * @return {string}
     */ function get() {
                  return this._launch_data;
              },
              set: /**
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
     */ function set(launch_data) {
                  if (this.initialized) {
                      throw new Scorm12ValidationError(this._cmi_element + ".launch_data", scorm12_errors.READ_ONLY_ELEMENT);
                  } else {
                      this._launch_data = launch_data;
                  }
              }
          },
          {
              key: "comments",
              get: /**
     * Getter for _comments
     * @return {string}
     */ function get() {
                  return this._comments;
              },
              set: /**
     * Setter for _comments
     *
     * SCORM 1.2 RTE 3.4.2.6: once the SCO is running, each call appends to the existing
     * comments instead of overwriting them. Before initialization the LMS loads the stored
     * comments, and that replaces the value. The size limit applies to the combined text.
     *
     * @param {string} comments
     */ function set(comments) {
                  var appends = this.initialized && comments !== void 0;
                  this.replaceComments(appends ? this._comments + comments : comments);
              }
          },
          {
              /**
     * Replaces the stored comments, also after initialization. An offline snapshot already
     * holds the combined text, so it must not be appended to the comments loaded by the LMS.
     *
     * @param {string} comments
     */ key: "replaceComments",
              value: function replaceComments(comments) {
                  if (check12ValidFormat(this._cmi_element + ".comments", comments, scorm12_regex.CMIString4096, true)) {
                      this._comments = comments;
                  }
              }
          },
          {
              key: "comments_from_lms",
              get: /**
     * Getter for _comments_from_lms
     * @return {string}
     */ function get() {
                  return this._comments_from_lms;
              },
              set: /**
     * Setter for _comments_from_lms. Can only be called before  initialization.
     * @param {string} comments_from_lms
     */ function set(comments_from_lms) {
                  if (this.initialized) {
                      throw new Scorm12ValidationError(this._cmi_element + ".comments_from_lms", scorm12_errors.READ_ONLY_ELEMENT);
                  } else {
                      this._comments_from_lms = comments_from_lms;
                  }
              }
          },
          {
              /**
     * Adds the current session time to the existing total time.
     *
     * @return {string}
     */ key: "getCurrentTotalTime",
              value: function getCurrentTotalTime() {
                  return this.core.getCurrentTotalTime(this.start_time);
              }
          }
      ]);
      return CMI;
  }(BaseRootCMI);

  function _assert_this_initialized$1(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super$1(_this, derived, args) {
      derived = _get_prototype_of$1(derived);
      return _possible_constructor_return$1(_this, _is_native_reflect_construct$1() ? Reflect.construct(derived, args || [], _get_prototype_of$1(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check$1(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties$1(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class$1(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties$1(Constructor.prototype, protoProps);
      return Constructor;
  }
  function _get_prototype_of$1(o) {
      _get_prototype_of$1 = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of$1(o);
  }
  function _inherits$1(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of$1(subClass, superClass);
  }
  function _is_native_reflect_construct$1() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct$1 = function() {
          return !!result;
      })();
  }
  function _possible_constructor_return$1(self, call) {
      if (call && (_type_of$1(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized$1(self);
  }
  function _set_prototype_of$1(o, p) {
      _set_prototype_of$1 = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of$1(o, p);
  }
  function _type_of$1(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  var __defProp$1 = Object.defineProperty;
  var __defNormalProp$1 = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp$1(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField$1 = function __publicField(obj, key, value) {
      return __defNormalProp$1(obj, (_type_of$1(key)) !== "symbol" ? key + "" : key, value);
  };
  var NAV = /*#__PURE__*/ function(BaseCMI) {
      _inherits$1(NAV, BaseCMI);
      function NAV() {
          _class_call_check$1(this, NAV);
          var _this;
          _this = _call_super$1(this, NAV, [
              "cmi.nav"
          ]);
          __publicField$1(_this, "_event", "");
          return _this;
      }
      _create_class$1(NAV, [
          {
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
     */ key: "reset",
              value: function reset() {
                  this._event = "";
                  this._initialized = false;
              }
          },
          {
              key: "event",
              get: /**
     * Getter for _event
     * @return {string}
     */ function get() {
                  return this._event;
              },
              set: /**
     * Setter for _event
     * @param {string} event
     */ function set(event) {
                  if (event === "" || check12ValidFormat(this._cmi_element + ".event", event, scorm12_regex.NAVEvent)) {
                      this._event = event;
                  }
              }
          },
          {
              /**
     * toJSON for nav object
     * @return {
     *    {
     *      event: string
     *    }
     *  }
     */ key: "toJSON",
              value: function toJSON() {
                  this.jsonString = true;
                  var result = {
                      event: this.event
                  };
                  this.jsonString = false;
                  return result;
              }
          }
      ]);
      return NAV;
  }(BaseCMI);

  function _array_like_to_array(arr, len) {
      if (len == null || len > arr.length) len = arr.length;
      for(var i = 0, arr2 = new Array(len); i < len; i++)arr2[i] = arr[i];
      return arr2;
  }
  function _array_with_holes(arr) {
      if (Array.isArray(arr)) return arr;
  }
  function _assert_this_initialized(self) {
      if (self === void 0) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
      return self;
  }
  function _call_super(_this, derived, args) {
      derived = _get_prototype_of(derived);
      return _possible_constructor_return(_this, _is_native_reflect_construct() ? Reflect.construct(derived, args || [], _get_prototype_of(_this).constructor) : derived.apply(_this, args));
  }
  function _class_call_check(instance, Constructor) {
      if (!(instance instanceof Constructor)) throw new TypeError("Cannot call a class as a function");
  }
  function _defineProperties(target, props) {
      for(var i = 0; i < props.length; i++){
          var descriptor = props[i];
          descriptor.enumerable = descriptor.enumerable || false;
          descriptor.configurable = true;
          if ("value" in descriptor) descriptor.writable = true;
          Object.defineProperty(target, descriptor.key, descriptor);
      }
  }
  function _create_class(Constructor, protoProps, staticProps) {
      if (protoProps) _defineProperties(Constructor.prototype, protoProps);
      if (staticProps) _defineProperties(Constructor, staticProps);
      return Constructor;
  }
  function _define_property(obj, key, value) {
      if (key in obj) {
          Object.defineProperty(obj, key, {
              value: value,
              enumerable: true,
              configurable: true,
              writable: true
          });
      } else obj[key] = value;
      return obj;
  }
  function _get(target, property, receiver) {
      if (typeof Reflect !== "undefined" && Reflect.get) _get = Reflect.get;
      else {
          _get = function get(target, property, receiver) {
              var base = _super_prop_base(target, property);
              if (!base) return;
              var desc = Object.getOwnPropertyDescriptor(base, property);
              if (desc.get) return desc.get.call(receiver || target);
              return desc.value;
          };
      }
      return _get(target, property, receiver || target);
  }
  function _get_prototype_of(o) {
      _get_prototype_of = Object.setPrototypeOf ? Object.getPrototypeOf : function getPrototypeOf(o) {
          return o.__proto__ || Object.getPrototypeOf(o);
      };
      return _get_prototype_of(o);
  }
  function _inherits(subClass, superClass) {
      if (typeof superClass !== "function" && superClass !== null) {
          throw new TypeError("Super expression must either be null or a function");
      }
      subClass.prototype = Object.create(superClass && superClass.prototype, {
          constructor: {
              value: subClass,
              writable: true,
              configurable: true
          }
      });
      if (superClass) _set_prototype_of(subClass, superClass);
  }
  function _is_native_reflect_construct() {
      try {
          var result = !Boolean.prototype.valueOf.call(Reflect.construct(Boolean, [], function() {}));
      } catch (_) {}
      return (_is_native_reflect_construct = function() {
          return !!result;
      })();
  }
  function _iterable_to_array_limit(arr, i) {
      var _i = arr == null ? null : typeof Symbol !== "undefined" && arr[Symbol.iterator] || arr["@@iterator"];
      if (_i == null) return;
      var _arr = [];
      var _n = true;
      var _d = false;
      var _s, _e;
      try {
          for(_i = _i.call(arr); !(_n = (_s = _i.next()).done); _n = true){
              _arr.push(_s.value);
              if (i && _arr.length === i) break;
          }
      } catch (err) {
          _d = true;
          _e = err;
      } finally{
          try {
              if (!_n && _i["return"] != null) _i["return"]();
          } finally{
              if (_d) throw _e;
          }
      }
      return _arr;
  }
  function _non_iterable_rest() {
      throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  function _object_spread(target) {
      for(var i = 1; i < arguments.length; i++){
          var source = arguments[i] != null ? arguments[i] : {};
          var ownKeys = Object.keys(source);
          if (typeof Object.getOwnPropertySymbols === "function") {
              ownKeys = ownKeys.concat(Object.getOwnPropertySymbols(source).filter(function(sym) {
                  return Object.getOwnPropertyDescriptor(source, sym).enumerable;
              }));
          }
          ownKeys.forEach(function(key) {
              _define_property(target, key, source[key]);
          });
      }
      return target;
  }
  function ownKeys(object, enumerableOnly) {
      var keys = Object.keys(object);
      if (Object.getOwnPropertySymbols) {
          var symbols = Object.getOwnPropertySymbols(object);
          keys.push.apply(keys, symbols);
      }
      return keys;
  }
  function _object_spread_props(target, source) {
      source = source != null ? source : {};
      if (Object.getOwnPropertyDescriptors) Object.defineProperties(target, Object.getOwnPropertyDescriptors(source));
      else {
          ownKeys(Object(source)).forEach(function(key) {
              Object.defineProperty(target, key, Object.getOwnPropertyDescriptor(source, key));
          });
      }
      return target;
  }
  function _possible_constructor_return(self, call) {
      if (call && (_type_of(call) === "object" || typeof call === "function")) return call;
      return _assert_this_initialized(self);
  }
  function _set_prototype_of(o, p) {
      _set_prototype_of = Object.setPrototypeOf || function setPrototypeOf(o, p) {
          o.__proto__ = p;
          return o;
      };
      return _set_prototype_of(o, p);
  }
  function _sliced_to_array(arr, i) {
      return _array_with_holes(arr) || _iterable_to_array_limit(arr, i) || _unsupported_iterable_to_array(arr, i) || _non_iterable_rest();
  }
  function _super_prop_base(object, property) {
      while(!Object.prototype.hasOwnProperty.call(object, property)){
          object = _get_prototype_of(object);
          if (object === null) break;
      }
      return object;
  }
  function _type_of(obj) {
      "@swc/helpers - typeof";
      return obj && typeof Symbol !== "undefined" && obj.constructor === Symbol ? "symbol" : typeof obj;
  }
  function _unsupported_iterable_to_array(o, minLen) {
      if (!o) return;
      if (typeof o === "string") return _array_like_to_array(o, minLen);
      var n = Object.prototype.toString.call(o).slice(8, -1);
      if (n === "Object" && o.constructor) n = o.constructor.name;
      if (n === "Map" || n === "Set") return Array.from(o);
      if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _array_like_to_array(o, minLen);
  }
  var __defProp = Object.defineProperty;
  var __defNormalProp = function __defNormalProp(obj, key, value) {
      return key in obj ? __defProp(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: value
      }) : obj[key] = value;
  };
  var __publicField = function __publicField(obj, key, value) {
      return __defNormalProp(obj, (typeof key === "undefined" ? "undefined" : _type_of(key)) !== "symbol" ? key + "" : key, value);
  };
  var _Scorm12API = /*#__PURE__*/ function(BaseAPI) {
      _inherits(_Scorm12API, BaseAPI);
      function _Scorm12API(settings, httpService) {
          _class_call_check(this, _Scorm12API);
          var _this;
          var settingsCopy = _object_spread({}, settings);
          if (settingsCopy.mastery_override === void 0) {
              settingsCopy.mastery_override = true;
          }
          _this = _call_super(this, _Scorm12API, [
              scorm12_errors,
              settingsCopy,
              httpService
          ]);
          __publicField(_this, "statusSetByModule", false);
          __publicField(_this, "protectedResult");
          __publicField(_this, "cmi");
          __publicField(_this, "nav");
          __publicField(_this, "LMSInitialize");
          __publicField(_this, "LMSFinish");
          __publicField(_this, "LMSGetValue");
          __publicField(_this, "LMSSetValue");
          __publicField(_this, "LMSCommit");
          __publicField(_this, "LMSGetLastError");
          __publicField(_this, "LMSGetErrorString");
          __publicField(_this, "LMSGetDiagnostic");
          _this.cmi = new CMI();
          _this.nav = new NAV();
          if (_this.settings.globalStudentPreferences && _Scorm12API._globalLearnerPrefs) {
              if (_Scorm12API._globalLearnerPrefs.audio !== "") {
                  _this.cmi.student_preference.audio = _Scorm12API._globalLearnerPrefs.audio;
              }
              if (_Scorm12API._globalLearnerPrefs.language !== "") {
                  _this.cmi.student_preference.language = _Scorm12API._globalLearnerPrefs.language;
              }
              if (_Scorm12API._globalLearnerPrefs.speed !== "") {
                  _this.cmi.student_preference.speed = _Scorm12API._globalLearnerPrefs.speed;
              }
              if (_Scorm12API._globalLearnerPrefs.text !== "") {
                  _this.cmi.student_preference.text = _Scorm12API._globalLearnerPrefs.text;
              }
          }
          _this.LMSInitialize = _this.lmsInitialize;
          _this.LMSFinish = _this.lmsFinish;
          _this.LMSGetValue = _this.lmsGetValue;
          _this.LMSSetValue = _this.lmsSetValue;
          _this.LMSCommit = _this.lmsCommit;
          _this.LMSGetLastError = _this.lmsGetLastError;
          _this.LMSGetErrorString = _this.lmsGetErrorString;
          _this.LMSGetDiagnostic = _this.lmsGetDiagnostic;
          return _this;
      }
      _create_class(_Scorm12API, [
          {
              key: "scorm2004",
              get: function get() {
                  return false;
              }
          },
          {
              /**
     * Called when the API needs to be reset
     * @param {Settings} settings - Optional new settings to merge with existing settings
     * @param {ResetOptions} options - Behavior for this reset only
     */ key: "reset",
              value: function reset(settings, options) {
                  var _this_cmi, _this_nav;
                  this.commonReset(settings, options);
                  delete this.protectedResult;
                  (_this_cmi = this.cmi) === null || _this_cmi === void 0 ? void 0 : _this_cmi.reset();
                  if ((options === null || options === void 0 ? void 0 : options.clearLaunchData) === true) {
                      this.cmi.student_data.reset(true);
                  }
                  if ((options === null || options === void 0 ? void 0 : options.resetTotalTime) === true) {
                      this.cmi.core.total_time = "00:00:00";
                  }
                  (_this_nav = this.nav) === null || _this_nav === void 0 ? void 0 : _this_nav.reset();
                  this.statusSetByModule = false;
              }
          },
          {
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
     */ key: "lmsInitialize",
              value: function lmsInitialize() {
                  var parameter = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : "";
                  if (parameter !== "") {
                      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
                      return global_constants.SCORM_FALSE;
                  }
                  this.restoreOfflineData();
                  if (this.isNotInitialized()) {
                      var _this_cmi_core = this.cmi.core, credit = _this_cmi_core.credit, lesson_status = _this_cmi_core.lesson_status, score = _this_cmi_core.score;
                      if (credit === "no-credit" && [
                          "passed",
                          "failed",
                          "completed",
                          "browsed"
                      ].includes(lesson_status)) {
                          this.protectedResult = {
                              lesson_status: lesson_status,
                              score: score.toJSON(),
                              numericScore: score.getScoreObject()
                          };
                      }
                  }
                  this.cmi.initialize();
                  return this.initialize("LMSInitialize", "LMS was already initialized!", "LMS is already finished!");
              }
          },
          {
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
     */ key: "lmsFinish",
              value: function lmsFinish() {
                  var parameter = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : "";
                  if (parameter !== "") {
                      this.throwSCORMError("api", this._error_codes.ARGUMENT_ERROR);
                      return global_constants.SCORM_FALSE;
                  }
                  var result = this.terminate("LMSFinish", true);
                  if (result === global_constants.SCORM_TRUE) {
                      var event = this.nav.event;
                      if (event === "continue" || event === "_continue" || event === "" && this.settings.autoProgress) {
                          this.processListeners("SequenceNext");
                      } else if (event === "previous" || event === "_previous") {
                          this.processListeners("SequencePrevious");
                      } else if (event !== "" && event !== "_none_") {
                          this.apiLog("lmsFinish", 'Ignoring unsupported nav.event "'.concat(event, '"'), LogLevelEnum.WARN);
                      }
                  }
                  return result;
              }
          },
          {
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
     */ key: "lmsGetValue",
              value: function lmsGetValue(CMIElement) {
                  return this.getValue("LMSGetValue", false, CMIElement);
              }
          },
          {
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
     */ key: "lmsSetValue",
              value: function lmsSetValue(CMIElement, value) {
                  var result = this.setValue("LMSSetValue", "LMSCommit", false, CMIElement, value);
                  if (CMIElement === "cmi.core.lesson_status" && result === global_constants.SCORM_TRUE) {
                      this.statusSetByModule = true;
                  }
                  return result;
              }
          },
          {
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
     */ key: "lmsCommit",
              value: function lmsCommit() {
                  var parameter = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : "";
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
          },
          {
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
     */ key: "lmsGetLastError",
              value: function lmsGetLastError() {
                  return this.getLastError("LMSGetLastError");
              }
          },
          {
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
     */ key: "lmsGetErrorString",
              value: function lmsGetErrorString(CMIErrorCode) {
                  return this.getErrorString("LMSGetErrorString", CMIErrorCode);
              }
          },
          {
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
     */ key: "lmsGetDiagnostic",
              value: function lmsGetDiagnostic(CMIErrorCode) {
                  return this.getDiagnostic("LMSGetDiagnostic", CMIErrorCode);
              }
          },
          {
              /** The snapshot holds the combined comments: replace them instead of appending again. */ key: "restoreOfflineValue",
              value: function restoreOfflineValue(element, value) {
                  if (element === "cmi.comments") {
                      this.cmi.replaceComments(value);
                  } else {
                      _get(_get_prototype_of(_Scorm12API.prototype), "restoreOfflineValue", this).call(this, element, value);
                  }
              }
          },
          {
              /**
     * Sets a value on the CMI Object
     *
     * @param {string} CMIElement
     * @param {*} value
     * @return {string}
     */ key: "setCMIValue",
              value: function setCMIValue(CMIElement, value) {
                  var result = this._commonSetCMIValue("LMSSetValue", false, CMIElement, value);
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
          },
          {
              /**
     * Updates a specific field in the global learner preferences storage
     * @param {string} field - The preference field to update
     * @param {string} value - The value to set
     * @private
     */ key: "_updateGlobalPreference",
              value: function _updateGlobalPreference(field, value) {
                  if (!_Scorm12API._globalLearnerPrefs) {
                      _Scorm12API._globalLearnerPrefs = {
                          audio: "",
                          language: "",
                          speed: "",
                          text: ""
                      };
                  }
                  _Scorm12API._globalLearnerPrefs[field] = value;
              }
          },
          {
              /**
     * Gets a value from the CMI Object
     *
     * @param {string} CMIElement
     * @return {*}
     */ key: "getCMIValue",
              value: function getCMIValue(CMIElement) {
                  return this._commonGetCMIValue("getCMIValue", false, CMIElement);
              }
          },
          {
              /**
     * Gets or builds a new child element to add to the array.
     *
     * @param {string} CMIElement
     * @param {*} _value
     * @param {boolean} foundFirstIndex
     * @return {BaseCMI|null}
     */ key: "getChildElement",
              value: function getChildElement(CMIElement, _value, foundFirstIndex) {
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
          },
          {
              /**
     * Validates Correct Response values
     *
     * @param {string} _CMIElement
     * @param {*} _value
     */ key: "validateCorrectResponse",
              value: function validateCorrectResponse(_CMIElement, _value) {}
          },
          {
              /**
     * Returns the message that corresponds to errorNumber.
     *
     * @param {number|string} errorNumber
     * @param {boolean} detail
     * @return {string}
     */ key: "getLmsErrorMessageDetails",
              value: function getLmsErrorMessageDetails(errorNumber, detail) {
                  var basicMessage = "No Error";
                  var detailMessage = "No Error";
                  errorNumber = String(errorNumber);
                  if (scorm12_constants.error_descriptions[errorNumber]) {
                      var _scorm12_constants_error_descriptions_errorNumber, _scorm12_constants_error_descriptions_errorNumber1;
                      basicMessage = ((_scorm12_constants_error_descriptions_errorNumber = scorm12_constants.error_descriptions[errorNumber]) === null || _scorm12_constants_error_descriptions_errorNumber === void 0 ? void 0 : _scorm12_constants_error_descriptions_errorNumber.basicMessage) || basicMessage;
                      detailMessage = ((_scorm12_constants_error_descriptions_errorNumber1 = scorm12_constants.error_descriptions[errorNumber]) === null || _scorm12_constants_error_descriptions_errorNumber1 === void 0 ? void 0 : _scorm12_constants_error_descriptions_errorNumber1.detailMessage) || detailMessage;
                  }
                  return detail ? detailMessage : basicMessage;
              }
          },
          {
              /**
     * Replace the whole API with another
     *
     * @param {Scorm12API} newAPI
     */ key: "replaceWithAnotherScormAPI",
              value: function replaceWithAnotherScormAPI(newAPI) {
                  if (newAPI === this) return;
                  this.cmi = newAPI.cmi;
                  delete this.protectedResult;
                  if (newAPI.protectedResult) this.protectedResult = newAPI.protectedResult;
              }
          },
          {
              /**
     * Returns a flattened JSON object representing the current CMI data.
     *
     * CMICore.toJSON leaves out total_time because commits add it only when it is
     * due. Cross-frame readers need the stored value that LMSGetValue returns.
     */ key: "getFlattenedCMI",
              value: function getFlattenedCMI() {
                  return _object_spread_props(_object_spread({}, _get(_get_prototype_of(_Scorm12API.prototype), "getFlattenedCMI", this).call(this)), {
                      "cmi.core.total_time": this.cmi.core.total_time
                  });
              }
          },
          {
              /**
     * Render the cmi object to the proper format for LMS commit
     *
     * @param {boolean} terminateCommit - Whether this is a termination commit
     * @param {boolean} includeTotalTime - Whether to include total time in the commit data
     * @return {object|Array}
     */ key: "renderCommitCMI",
              value: function renderCommitCMI(terminateCommit) {
                  var includeTotalTime = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : false;
                  var cmiExport = this.renderCMIToJSONObject();
                  var core = cmiExport.cmi.core;
                  if (this.protectedResult) {
                      core.lesson_status = this.protectedResult.lesson_status;
                      core.score = _object_spread({}, this.protectedResult.score);
                  }
                  if (terminateCommit || includeTotalTime) {
                      core.total_time = this.cmi.getCurrentTotalTime();
                  }
                  var flattened = flatten(cmiExport);
                  switch(this.settings.dataCommitFormat){
                      case "flattened":
                          return flattened;
                      case "params":
                          return Object.entries(flattened).map(function(param) {
                              var _param = _sliced_to_array(param, 2), item = _param[0], value = _param[1];
                              return "".concat(item, "=").concat(value);
                          });
                      case "json":
                      default:
                          return cmiExport;
                  }
              }
          },
          {
              /**
     * Render the cmi object to the proper format for LMS commit
     * @param {boolean} terminateCommit - Whether this is a termination commit
     * @param {boolean} includeTotalTime - Whether to include total time in the commit data
     * @return {CommitObject}
     */ key: "renderCommitObject",
              value: function renderCommitObject(terminateCommit) {
                  var includeTotalTime = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : false;
                  var _ref;
                  var _this_protectedResult, _this_cmi_core_score, _this_cmi_core, _this_cmi;
                  var cmiExport = this.renderCommitCMI(terminateCommit, includeTotalTime);
                  var calculateTotalTime = terminateCommit || includeTotalTime;
                  var totalTimeHHMMSS = calculateTotalTime ? this.cmi.getCurrentTotalTime() : "";
                  var totalTimeSeconds = getTimeAsSeconds(totalTimeHHMMSS, scorm12_regex.CMITimespan);
                  var lessonStatus = (_ref = (_this_protectedResult = this.protectedResult) === null || _this_protectedResult === void 0 ? void 0 : _this_protectedResult.lesson_status) !== null && _ref !== void 0 ? _ref : this.cmi.core.lesson_status;
                  var completionStatus = CompletionStatus.UNKNOWN;
                  var successStatus = SuccessStatus.UNKNOWN;
                  if (lessonStatus) {
                      completionStatus = lessonStatus === "completed" || lessonStatus === "passed" ? CompletionStatus.COMPLETED : CompletionStatus.INCOMPLETE;
                      if (lessonStatus === "passed") {
                          successStatus = SuccessStatus.PASSED;
                      } else if (lessonStatus === "failed") {
                          successStatus = SuccessStatus.FAILED;
                      }
                  }
                  var scoreObject = this.protectedResult ? _object_spread({}, this.protectedResult.numericScore) : ((_this_cmi = this.cmi) === null || _this_cmi === void 0 ? void 0 : (_this_cmi_core = _this_cmi.core) === null || _this_cmi_core === void 0 ? void 0 : (_this_cmi_core_score = _this_cmi_core.score) === null || _this_cmi_core_score === void 0 ? void 0 : _this_cmi_core_score.getScoreObject()) || {};
                  var commitObject = {
                      successStatus: successStatus,
                      completionStatus: completionStatus,
                      runtimeData: cmiExport,
                      totalTimeSeconds: totalTimeSeconds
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
          },
          {
              /**
     * Attempts to store the data to the LMS
     *
     * @param {boolean} terminateCommit
     * @param {CommitTrigger} [trigger] - What initiated the commit
     * @return {ResultObject}
     */ key: "storeData",
              value: function storeData(terminateCommit, trigger) {
                  if (terminateCommit) {
                      var core = this.cmi.core;
                      if (core.lesson_mode === "browse") {
                          var _this_startingData_cmi_core, _this_startingData_cmi, _this_startingData;
                          var startingStatus = ((_this_startingData = this.startingData) === null || _this_startingData === void 0 ? void 0 : (_this_startingData_cmi = _this_startingData.cmi) === null || _this_startingData_cmi === void 0 ? void 0 : (_this_startingData_cmi_core = _this_startingData_cmi.core) === null || _this_startingData_cmi_core === void 0 ? void 0 : _this_startingData_cmi_core.lesson_status) || "";
                          if (startingStatus === "" && core.lesson_status === "not attempted") {
                              core.lesson_status = "browsed";
                          }
                          return this.processCommitData(terminateCommit, trigger);
                      }
                      var unreported = !this.statusSetByModule && core.lesson_status === "not attempted";
                      if (unreported && core.credit !== "no-credit") {
                          core.lesson_status = this.settings.autoCompleteLessonStatus ? "completed" : "incomplete";
                      }
                      if (core.lesson_mode === "normal" && core.credit === "credit" && (unreported || this.settings.mastery_override || this.settings.score_overrides_status) && this.cmi.student_data.mastery_score !== "" && core.score.raw !== "") {
                          var rawScore = parseFloat(core.score.raw);
                          var masteryScore = parseFloat(this.cmi.student_data.mastery_score);
                          if (!isNaN(rawScore) && !isNaN(masteryScore)) {
                              core.lesson_status = rawScore >= masteryScore ? "passed" : "failed";
                          }
                      }
                  }
                  return this.processCommitData(terminateCommit, trigger);
              }
          },
          {
              key: "processCommitData",
              value: function processCommitData(terminateCommit, trigger) {
                  var commitObject = this.getCommitObject(terminateCommit);
                  var result = typeof this.settings.lmsCommitUrl === "string" ? this.processHttpRequest(this.settings.lmsCommitUrl, commitObject, terminateCommit, trigger) : {
                      result: global_constants.SCORM_TRUE,
                      errorCode: 0
                  };
                  if (terminateCommit && this.protectedResult && !result.errorCode && String(result.result) === global_constants.SCORM_TRUE) {
                      this.cmi.core.lesson_status = this.protectedResult.lesson_status;
                      Object.assign(this.cmi.core.score, this.protectedResult.score);
                  }
                  return result;
              }
          }
      ], [
          {
              key: "clearGlobalPreferences",
              value: /**
     * Clear the global learner preferences storage
     * @public
     */ function clearGlobalPreferences() {
                  _Scorm12API._globalLearnerPrefs = null;
              }
          }
      ]);
      return _Scorm12API;
  }(BaseAPI);
  /**
   * Static global storage for learner preferences
   * When globalStudentPreferences is enabled, preferences persist across SCO instances
   * @private
   */ __publicField(_Scorm12API, "_globalLearnerPrefs", null);
  var Scorm12API = _Scorm12API;

  return Scorm12API;

})();
//# sourceMappingURL=scorm12.js.map
