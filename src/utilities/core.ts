import { scorm2004_regex } from "../constants/regex";

/**
 * Constants for time conversion calculations.
 * These are used throughout the codebase for converting between different time formats.
 */
export const SECONDS_PER_SECOND = 1.0;
export const SECONDS_PER_MINUTE = 60;
export const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;
export const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;

type Designation = {
  [key: string]: number;
};

/**
 * A record with string keys and unknown values.
 * This is a more type-safe alternative to using `any`.
 */
export type StringKeyMap = Record<string, unknown>;

const CORS_SAFELISTED_CONTENT_TYPES = [
  "text/plain",
  "application/x-www-form-urlencoded",
  "multipart/form-data",
];

export function isCorsSafelistedContentType(contentType: string): boolean {
  const essence = ((contentType || "").split(";")[0] ?? "").trim().toLowerCase();
  return CORS_SAFELISTED_CONTENT_TYPES.includes(essence);
}

export function isCrossOriginUrl(url: string): boolean {
  if (typeof location === "undefined" || !location || !location.origin) return false;
  try {
    return new URL(url, location.href).origin !== location.origin;
  } catch {
    return false;
  }
}

const designations: Designation = {
  D: SECONDS_PER_DAY,
  H: SECONDS_PER_HOUR,
  M: SECONDS_PER_MINUTE,
  S: SECONDS_PER_SECOND,
};

/**
 * Converts a number of seconds to a formatted time string in HH:MM:SS format.
 * This function handles decimal seconds and ensures proper formatting with leading zeros.
 *
 * @param {number|null} totalSeconds - The total number of seconds to convert. If null or negative, returns "00:00:00".
 * @return {string} A formatted time string in HH:MM:SS format, with up to 2 decimal places for seconds if applicable.
 *
 * @example
 * // Returns "01:30:45"
 * getSecondsAsHHMMSS(5445);
 *
 * @example
 * // Returns "00:00:30.5"
 * getSecondsAsHHMMSS(30.5);
 *
 * @example
 * // Returns "00:00:00"
 * getSecondsAsHHMMSS(null);
 */
export const getSecondsAsHHMMSS = (totalSeconds: number | null): string => {
  // SCORM spec does not deal with negative durations, give zero back
  if (!totalSeconds || totalSeconds <= 0) {
    return "00:00:00";
  }

  // Round to hundredths first, so a fraction such as .999 carries into the
  // seconds instead of printing as ".00" after the floored second.
  totalSeconds = Math.round(totalSeconds * 100) / 100;

  // Plain arithmetic, not Date: getSeconds() is local time, and a zone whose
  // 1970 offset has seconds (Africa/Monrovia, UTC-0:44:30) shifted the result.
  const hours = Math.floor(totalSeconds / SECONDS_PER_HOUR);
  const minutes = Math.floor((totalSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const seconds = Math.floor(totalSeconds % SECONDS_PER_MINUTE);
  const ms = totalSeconds % 1.0;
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

/**
 * Converts a number of seconds to an ISO 8601 duration string (e.g., "PT1H30M45S").
 * This function handles the complexity of formatting according to the ISO 8601 standard,
 * including the proper placement of the "T" separator for time components.
 *
 * @param {number|null} seconds - The number of seconds to convert. If null or negative, returns "PT0S".
 * @return {string} An ISO 8601 formatted duration string.
 *
 * @example
 * // Returns "PT1H30M45S" (1 hour, 30 minutes, 45 seconds)
 * getSecondsAsISODuration(5445);
 *
 * @example
 * // Returns "PT30.5S" (30.5 seconds)
 * getSecondsAsISODuration(30.5);
 *
 * @example
 * // Returns "P1DT1H" (1 day, 1 hour)
 * getSecondsAsISODuration(90000);
 *
 * @example
 * // Returns "PT0S" (0 seconds)
 * getSecondsAsISODuration(null);
 */
export const getSecondsAsISODuration = (seconds: number | null): string => {
  // SCORM spec does not deal with negative durations, give zero back
  if (!seconds || seconds <= 0) {
    return "PT0S";
  }

  let duration = "P";
  let remainder = seconds;

  // Convert to array of entries and use functional methods
  const designationEntries = Object.entries(designations);

  // Process each time designation
  designationEntries.forEach(([designationsKey, current_seconds]) => {
    let value = Math.floor(remainder / current_seconds);
    remainder = remainder % current_seconds;

    // Limit decimal places
    if (countDecimals(remainder) > 2) {
      remainder = Number(Number(remainder).toFixed(2));
    }

    // If we have anything left in the remainder, and we're currently adding
    // seconds to the duration, go ahead and add the decimal to the seconds.
    // Round the sum, not just the remainder: adding a whole-number `value` to a
    // rounded-but-still-binary-imprecise `remainder` (e.g. 108 + 0.74) can itself
    // reintroduce floating-point noise (e.g. 108.74000000000001).
    if (designationsKey === "S" && remainder > 0) {
      value = Number((value + remainder).toFixed(2));
    }

    if (value) {
      // Add the 'T' separator for time components if needed
      const needsTimeSeparator =
        (duration.indexOf("D") > 0 || ["H", "M", "S"].includes(designationsKey)) &&
        duration.indexOf("T") === -1;

      if (needsTimeSeparator) {
        duration += "T";
      }

      duration += `${value}${designationsKey}`;
    }
  });

  return duration;
};

/**
 * Converts a time string in HH:MM:SS format to the equivalent number of seconds.
 * This function is flexible and can handle various input types, converting them to strings as needed.
 *
 * @param {string|number|boolean|null} timeString - The time string to convert, typically in HH:MM:SS format.
 *                                                 If not a string, it will be converted to one.
 *                                                 If null, invalid, or doesn't match the regex, returns 0.
 * @param {RegExp|string} timeRegex - The regular expression used to validate the time string format.
 *                                    If a string is provided, it will be converted to a RegExp.
 * @return {number} The total number of seconds represented by the time string.
 *
 * @example
 * // Returns 5445 (1 hour, 30 minutes, 45 seconds)
 * getTimeAsSeconds("01:30:45", /^(\d+):(\d+):(\d+)$/);
 *
 * @example
 * // Returns 0 (invalid format)
 * getTimeAsSeconds("invalid", /^(\d+):(\d+):(\d+)$/);
 *
 * @example
 * // Returns 30 (converts number to string "30" then parses as 0:0:30)
 * getTimeAsSeconds(30, /^(\d+):(\d+):(\d+)$/);
 */
export const getTimeAsSeconds = memoize(
  (timeString: string | number | boolean | null, timeRegex: RegExp | string): number => {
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
      // If the string represents a simple number, treat it as seconds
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
    const regexStr = typeof timeRegex === "string" ? timeRegex : (timeRegex?.toString() ?? "");
    return `${timeStr}:${regexStr}`;
  },
);

/**
 * Converts an ISO 8601 duration string (e.g., "PT1H30M45S") to the equivalent number of seconds.
 * This function parses the duration string using a regular expression to extract years, days,
 * hours, minutes, and seconds components.
 *
 * @param {string|null} duration - The ISO 8601 duration string to convert.
 *                                If null, invalid, or doesn't match the regex, returns 0.
 * @param {RegExp|string} durationRegex - The regular expression used to parse the duration components.
 *                                       If a string is provided, it will be converted to a RegExp.
 *                                       The regex should have capture groups for years, days, hours, minutes, and seconds.
 * @return {number} The total number of seconds represented by the duration string.
 *
 * @example
 * // Returns 5445 (1 hour, 30 minutes, 45 seconds)
 * getDurationAsSeconds("PT1H30M45S", /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/);
 *
 * @example
 * // Returns 90000 (1 day, 1 hour)
 * getDurationAsSeconds("P1DT1H", /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/);
 *
 * @example
 * // Returns 0 (invalid format)
 * getDurationAsSeconds("invalid", /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/);
 */
export const getDurationAsSeconds = memoize(
  (duration: string | null, durationRegex: RegExp | string): number => {
    if (typeof durationRegex === "string") {
      durationRegex = new RegExp(durationRegex);
    }

    if (!duration || !duration?.match?.(durationRegex)) {
      return 0;
    }

    // Extract all duration components from ISO 8601 format
    // Regex capture groups: [full, years, months, weeks, days, hours, minutes, seconds]
    const [, years, months, weeks, days, hours, minutes, seconds] =
      new RegExp(durationRegex).exec?.(duration) ?? [];

    let result = 0.0;
    result += Number(seconds) || 0.0;
    result += Number(minutes) * 60.0 || 0.0;
    result += Number(hours) * 3600.0 || 0.0;
    result += Number(days) * (60 * 60 * 24.0) || 0.0;
    result += Number(weeks) * (60 * 60 * 24 * 7.0) || 0.0;
    // Note: Months are approximate (30 days) as specified in SCORM 2004
    result += Number(months) * (60 * 60 * 24 * 30.0) || 0.0;
    result += Number(years) * (60 * 60 * 24 * 365.0) || 0.0;
    return result;
  },
  // Custom key function to handle RegExp objects which can't be stringified
  (duration, durationRegex) => {
    const durationStr = duration ?? "";
    const regexStr =
      typeof durationRegex === "string" ? durationRegex : (durationRegex?.toString() ?? "");
    return `${durationStr}:${regexStr}`;
  },
);

/**
 * Validates ISO 8601 duration format according to SCORM 2004 specification
 * @param {string} duration - The duration string to validate
 * @return {boolean} - True if valid ISO 8601 duration format
 */
export const validateISO8601Duration = memoize(
  (duration: string, durationRegex: RegExp | string): boolean => {
    if (typeof durationRegex === "string") {
      durationRegex = new RegExp(durationRegex);
    }

    return !(!duration || !duration?.match?.(durationRegex));
  },
);

/**
 * Adds together two ISO 8601 duration strings and returns the result as a new ISO 8601 duration string.
 * This function works by converting both durations to seconds, adding them together, and then
 * converting the result back to an ISO 8601 duration string.
 *
 * @param {string} first - The first ISO 8601 duration string.
 * @param {string} second - The second ISO 8601 duration string.
 * @param {RegExp|string} durationRegex - The regular expression used to parse the duration components.
 *                                       If a string is provided, it will be converted to a RegExp.
 * @return {string} A new ISO 8601 duration string representing the sum of the two input durations.
 *
 * @example
 * // Returns "PT2H" (1 hour + 1 hour = 2 hours)
 * addTwoDurations("PT1H", "PT1H", /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/);
 *
 * @example
 * // Returns "PT1H30M" (1 hour + 30 minutes = 1 hour and 30 minutes)
 * addTwoDurations("PT1H", "PT30M", /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/);
 *
 * @example
 * // Returns "P1DT1H30M" (1 day + 1 hour and 30 minutes = 1 day, 1 hour, and 30 minutes)
 * addTwoDurations("P1D", "PT1H30M", /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/);
 */
export function addTwoDurations(
  first: string,
  second: string,
  durationRegex: RegExp | string,
): string {
  const regex: RegExp =
    typeof durationRegex === "string" ? new RegExp(durationRegex) : durationRegex;
  return getSecondsAsISODuration(
    getDurationAsSeconds(first, regex) + getDurationAsSeconds(second, regex),
  );
}

/**
 * Adds together two time strings in HH:MM:SS format and returns the result as a new time string.
 * This function works by converting both time strings to seconds, adding them together, and then
 * converting the result back to an HH:MM:SS format.
 *
 * @param {string} first - The first time string in HH:MM:SS format.
 * @param {string} second - The second time string in HH:MM:SS format.
 * @param {RegExp|string} timeRegex - The regular expression used to validate and parse the time strings.
 *                                   If a string is provided, it will be converted to a RegExp.
 * @return {string} A new time string in HH:MM:SS format representing the sum of the two input times.
 *
 * @example
 * // Returns "02:00:00" (1 hour + 1 hour = 2 hours)
 * addHHMMSSTimeStrings("01:00:00", "01:00:00", /^(\d+):(\d+):(\d+)$/);
 *
 * @example
 * // Returns "01:30:00" (1 hour + 30 minutes = 1 hour and 30 minutes)
 * addHHMMSSTimeStrings("01:00:00", "00:30:00", /^(\d+):(\d+):(\d+)$/);
 *
 * @example
 * // Returns "01:30:45" (1 hour + 30 minutes and 45 seconds = 1 hour, 30 minutes, and 45 seconds)
 * addHHMMSSTimeStrings("01:00:00", "00:30:45", /^(\d+):(\d+):(\d+)$/);
 */
export function addHHMMSSTimeStrings(
  first: string,
  second: string,
  timeRegex: RegExp | string,
): string {
  if (typeof timeRegex === "string") {
    timeRegex = new RegExp(timeRegex);
  }
  return getSecondsAsHHMMSS(
    getTimeAsSeconds(first, timeRegex) + getTimeAsSeconds(second, timeRegex),
  );
}

/**
 * Flattens a nested JSON object into a flat object with dot notation for nested properties.
 * This function recursively traverses the object and creates new keys using dot notation
 * for nested objects and bracket notation for arrays.
 *
 * @param {StringKeyMap} data - The nested object to flatten.
 * @return {StringKeyMap} A flattened object where nested properties are represented with dot notation.
 *
 * @example
 * // Returns { "a": 1, "b.c": 2, "b.d": 3, "e[0]": 4, "e[1]": 5 }
 * flatten({
 *   a: 1,
 *   b: { c: 2, d: 3 },
 *   e: [4, 5]
 * });
 *
 * @example
 * // Returns { "": [] } for an empty array
 * flatten([]);
 *
 * @example
 * // Returns { "": {} } for an empty object
 * flatten({});
 */
export function flatten(data: StringKeyMap): StringKeyMap {
  const result: StringKeyMap = {};

  /**
   * Recurse through the object
   * @param {*} cur
   * @param {*} prop
   */
  function recurse(cur: any, prop: any) {
    if (Object(cur) !== cur) {
      result[prop] = cur;
    } else if (Array.isArray(cur)) {
      // Use forEach instead of for loop
      cur.forEach((item, i) => {
        recurse(item, `${prop}[${i}]`);
      });

      if (cur.length === 0) result[prop] = [];
    } else {
      const keys = Object.keys(cur).filter((p) => Object.prototype.hasOwnProperty.call(cur, p));

      const isEmpty = keys.length === 0;

      // Use forEach instead of for...in loop
      keys.forEach((p) => {
        recurse(cur[p], prop ? `${prop}.${p}` : p);
      });

      if (isEmpty && prop) result[prop] = {};
    }
  }

  recurse(data, "");
  return result;
}

/**
 * Converts a flattened object back into a nested object structure.
 * This function is the inverse of `flatten()`. It parses dot notation and bracket notation
 * in property names to recreate the original nested structure.
 *
 * @param {StringKeyMap} data - The flattened object to unflatten.
 * @return {object} A nested object recreated from the flattened structure.
 *
 * @example
 * // Returns { a: 1, b: { c: 2, d: 3 }, e: [4, 5] }
 * unflatten({
 *   "a": 1,
 *   "b.c": 2,
 *   "b.d": 3,
 *   "e[0]": 4,
 *   "e[1]": 5
 * });
 *
 * @example
 * // Handles array indices correctly
 * unflatten({
 *   "users[0].name": "John",
 *   "users[0].email": "john@example.com",
 *   "users[1].name": "Jane",
 *   "users[1].email": "jane@example.com"
 * });
 * // Returns:
 * // {
 * //   users: [
 * //     { name: "John", email: "john@example.com" },
 * //     { name: "Jane", email: "jane@example.com" }
 * //   ]
 * // }
 */
export function unflatten(data: StringKeyMap): object {
  "use strict";

  if (Object(data) !== data || Array.isArray(data)) return data;
  const result: StringKeyMap = {};

  // Regex pattern for parsing property paths
  const pattern = /\.?([^.[\]]+)|\[(\d+)]/g;

  // Get all own properties and process them
  Object.keys(data)
    .filter((p) => Object.prototype.hasOwnProperty.call(data, p))
    .forEach((p) => {
      let cur = result;
      let prop = "";

      // Create a new regex instance for each property to reset lastIndex
      const regex = new RegExp(pattern);

      // Process all matches in the property path
      Array.from({ length: p.match(new RegExp(pattern, "g"))?.length ?? 0 }, () =>
        regex.exec(p),
      ).forEach((m) => {
        if (m) {
          // Create array or object as needed
          cur = (cur[prop] ?? (cur[prop] = m[2] ? [] : ({} as StringKeyMap))) as StringKeyMap;
          prop = m[2] || m[1] || "";
        }
      });

      cur[prop] = data[p];
    });

  return (result[""] ?? result) as object;
}

/**
 * Counts the number of decimal places in a number.
 * This function handles both integer and floating-point numbers.
 *
 * @param {number} num - The number to analyze.
 * @return {number} The number of decimal places. Returns 0 for integers or if the number doesn't have a decimal point.
 *
 * @example
 * // Returns 0
 * countDecimals(42);
 *
 * @example
 * // Returns 2
 * countDecimals(3.14);
 *
 * @example
 * // Returns 5
 * countDecimals(1.23456);
 */
export function countDecimals(num: number): number {
  if (Math.floor(num) === num || String(num)?.indexOf?.(".") < 0) return 0;
  const parts = num.toString().split(".")?.[1];
  return parts?.length ?? 0;
}

/**
 * Formats SCORM messages for consistent and readable logging.
 * This function pads the function name and CMI element to create aligned log messages
 * that are easier to read in log files or console output.
 *
 * @param {string} functionName - The name of the function that generated the message.
 * @param {string} message - The message content to be logged.
 * @param {string} [CMIElement] - Optional. The CMI element related to the message.
 * @return {string} A formatted message string with consistent padding.
 *
 * @example
 * // Returns "initialize          : Successfully initialized"
 * formatMessage("initialize", "Successfully initialized");
 *
 * @example
 * // Returns "getValue            : cmi.core.student_id                                             : 12345"
 * formatMessage("getValue", "12345", "cmi.core.student_id");
 *
 * @example
 * // Returns "setValue            : cmi.core.lesson_status                                          : completed"
 * formatMessage("setValue", "completed", "cmi.core.lesson_status");
 */
export function formatMessage(functionName: string, message: string, CMIElement?: string): string {
  const baseLength = 20;

  // Use string padding instead of loops - handle undefined/null functionName
  let messageString = functionName ? `${String(functionName).padEnd(baseLength)}: ` : "";

  if (CMIElement) {
    const CMIElementBaseLength = 70;
    // Add CMIElement and pad to the required length
    messageString += CMIElement;
    messageString = messageString.padEnd(CMIElementBaseLength);
  }

  // Add the message (or empty string if null/undefined)
  messageString += message ?? "";

  return messageString;
}

/**
 * Checks if a string contains a specific pattern using regular expression matching.
 * This function is a wrapper around JavaScript's String.match() method that handles
 * null/undefined values gracefully.
 *
 * @param {string} str - The string to search within. If null or undefined, returns false.
 * @param {string} tester - The pattern to search for. Can be a regular expression pattern.
 * @return {boolean} True if the pattern is found in the string, false otherwise.
 *
 * @example
 * // Returns true
 * stringMatches("Hello, world!", "world");
 *
 * @example
 * // Returns true
 * stringMatches("The quick brown fox", "\\w+\\s+\\w+");
 *
 * @example
 * // Returns false
 * stringMatches("Hello, world!", "universe");
 *
 * @example
 * // Returns false (handles null gracefully)
 * stringMatches(null, "test");
 */
export function stringMatches(str: string | null | undefined, tester: string): boolean {
  if (typeof str !== "string") {
    return false;
  }
  return new RegExp(tester).test(str);
}

/**
 * Creates a memoized (cached) version of a function for performance optimization.
 * This function caches the results of previous calls with the same arguments,
 * avoiding redundant calculations for repeated calls with the same input.
 *
 * @template T - The type of the function to memoize
 * @param {T} fn - The function to memoize
 * @param {Function} [keyFn] - Optional function to generate a custom cache key.
 *                           Useful for functions with complex arguments that can't be serialized.
 * @param {Object} [options] - Optional cache bounds. `maxEntries` applies FIFO eviction,
 *                             while keys longer than `maxKeyLength` bypass the cache.
 * @return {T} A memoized version of the input function with the same signature
 *
 * @example
 * // Basic usage with a simple function
 * const memoizedAdd = memoize((a, b) => {
 *   console.log('Calculating...');
 *   return a + b;
 * });
 *
 * memoizedAdd(1, 2); // Logs "Calculating..." and returns 3
 * memoizedAdd(1, 2); // Returns 3 without logging (uses cached result)
 *
 * @example
 * // Using a custom key function for objects that can't be serialized
 * const memoizedProcessUser = memoize(
 *   (user) => {
 *     console.log('Processing user...');
 *     return { ...user, processed: true };
 *   },
 *   (user) => user.id // Use user.id as the cache key
 * );
 *
 * memoizedProcessUser({ id: 123, name: 'John' }); // Logs and processes
 * memoizedProcessUser({ id: 123, name: 'John' }); // Uses cached result
 */
export function memoize<T extends (...args: any[]) => any>(
  fn: T,
  keyFn?: (...args: Parameters<T>) => string,
  options?: { maxEntries?: number; maxKeyLength?: number },
): T {
  const cache = new Map<string, ReturnType<T>>();

  return ((...args: Parameters<T>): ReturnType<T> => {
    const key = keyFn ? keyFn(...args) : JSON.stringify(args);

    if (options?.maxKeyLength !== undefined && key.length > options.maxKeyLength) {
      return fn(...args);
    }

    return cache.has(key)
      ? (cache.get(key) as ReturnType<T>)
      : (() => {
          const result = fn(...args);
          if (options?.maxEntries !== undefined && cache.size >= options.maxEntries) {
            cache.delete(cache.keys().next().value as string);
          }
          cache.set(key, result);
          return result;
        })();
  }) as T;
}

/**
 * Represents a parsed navigation request from the LMS
 */
export type ParsedNavigationRequest = {
  /**
   * The navigation request type (one of the valid SCORM 2004 navigation commands)
   */
  command: string;
  /**
   * The target activity ID for choice/jump commands (null for other commands)
   */
  targetActivityId: string | null;
  /**
   * Whether the navigation request was valid
   */
  valid: boolean;
  /**
   * Error message if invalid
   */
  error?: string;
};

/**
 * Securely parses a navigation request string from the LMS into a validated command and target.
 * This function implements a whitelist-based approach to prevent code injection attacks.
 *
 * Valid SCORM 2004 navigation commands:
 * - start, resumeAll, continue, previous, exit, exitAll, abandon, abandonAll, suspendAll
 * - choice.{targetActivityId} - Navigate to specific activity
 * - jump.{targetActivityId} - Jump to specific activity
 * - _none_ - No navigation (special case)
 *
 * @param {string} navRequest - The navigation request string from the LMS
 * @return {ParsedNavigationRequest} Parsed command with validation status
 *
 * @example
 * // Simple navigation command
 * parseNavigationRequest("continue")
 * // => { command: "continue", targetActivityId: null, valid: true }
 *
 * @example
 * // Choice navigation with target
 * parseNavigationRequest("choice.activity_123")
 * // => { command: "choice", targetActivityId: "activity_123", valid: true }
 *
 * @example
 * // Invalid/malicious input
 * parseNavigationRequest("alert('XSS')")
 * // => { command: "_none_", targetActivityId: null, valid: false, error: "..." }
 */
export function parseNavigationRequest(navRequest: string): ParsedNavigationRequest {
  // Whitelist of valid navigation commands (SCORM 2004 spec)
  const validCommands = new Set([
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
    "_none_",
  ]);

  // Trim and handle empty strings
  const trimmed = navRequest.trim();
  if (!trimmed) {
    return {
      command: "_none_",
      targetActivityId: null,
      valid: false,
      error: "Empty navigation request",
    };
  }

  // Check for simple commands (no target)
  if (validCommands.has(trimmed)) {
    return {
      command: trimmed,
      targetActivityId: null,
      valid: true,
    };
  }

  const groups = trimmed.match(new RegExp(scorm2004_regex.NAVEvent))?.groups;
  const target = groups?.choice_target || groups?.jump_target;
  if (target) {
    return {
      command: groups?.choice_target ? "choice" : "jump",
      targetActivityId: target,
      valid: true,
    };
  }

  // Check for choice/jump commands with target (format: "choice.targetId" or "jump.targetId")
  const dotIndex = trimmed.indexOf(".");
  if (dotIndex > 0) {
    const command = trimmed.substring(0, dotIndex);
    const targetActivityId = trimmed.substring(dotIndex + 1);

    // Only "choice" and "jump" commands can have targets
    if ((command === "choice" || command === "jump") && targetActivityId) {
      // Validate target activity ID: alphanumeric, hyphens, underscores, dots only
      // This prevents injection via the target ID parameter
      if (/^[a-zA-Z0-9._-]+$/.test(targetActivityId)) {
        return {
          command,
          targetActivityId,
          valid: true,
        };
      } else {
        return {
          command: "_none_",
          targetActivityId: null,
          valid: false,
          error: `Invalid target activity ID: contains disallowed characters`,
        };
      }
    }
  }

  // If we get here, the navigation request is not recognized
  return {
    command: "_none_",
    targetActivityId: null,
    valid: false,
    error: `Unrecognized navigation command: "${trimmed}"`,
  };
}
