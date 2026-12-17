import { scorm2004_regex } from "./regex";

// Response strings and list counts have SPMs, so only format constraints apply.
const SHORT_IDENTIFIER = "^(?=.*\\w)[\\w\\-\\(\\)\\+\\.\\:\\=\\@\\;\\$\\_\\!\\*\\'\\%\\/\\#]+$";
const LONG_IDENTIFIER = "^(?:(?!urn:)\\S+|urn:[A-Za-z0-9-]{1,31}:\\S+|.+)$";

/**
 * SCORM 2004 `performance` interaction step patterns (RTE 4.2.9.1 / 4.2.9.7).
 *
 * A record is `<step_name>[.]<step_answer>`; either side is optional (but not
 * both). The reserved bracketed tokens `[,]` `[.]` `[:]` are the delimiters, so
 * a `step_answer` characterstring may not contain them - a bare `.` `,` `:` is
 * literal data. Spaces are valid characterstring content (SPM 250).
 */
// step_name: optional short_identifier_type
const PERFORMANCE_STEP_NAME = "^$|" + SHORT_IDENTIFIER;
// step_answer characterstring: nonempty, no reserved bracketed tokens
const PERFORMANCE_CHARACTERSTRING = "(?![\\s\\S]*(?:\\[,\\]|\\[\\.\\]|\\[:\\]))[\\s\\S]+";
// step_answer numeric range: <min>[:]<max>, with open-ended bounds allowed
const PERFORMANCE_NUMERIC_RANGE = "(?:-?\\d+(?:\\.\\d+)?)?\\[:\\](?:-?\\d+(?:\\.\\d+)?)?";
// correct_responses step_answer: empty | numeric range | characterstring
const CR_PERFORMANCE_STEP_ANSWER =
  "^(?:|" + PERFORMANCE_NUMERIC_RANGE + "|" + PERFORMANCE_CHARACTERSTRING + ")$";
// learner_response step_answer: empty | characterstring (a single real value is
// just a characterstring; learner responses have no numeric *range* per spec)
const LR_PERFORMANCE_STEP_ANSWER = "^(?:|" + PERFORMANCE_CHARACTERSTRING + ")$";

export const LearnerResponses: Responses = {
  "true-false": {
    format: "^true$|^false$",
    max: 1,
    delimiter: "",
    unique: false,
  },
  choice: {
    format: LONG_IDENTIFIER,
    max: Infinity,
    delimiter: "[,]",
    unique: true,
  },
  "fill-in": {
    // No 250-char cap: the RTE SPM is a floor, and a learner's free-text
    // answer may contain literal commas, so it is one item, not several.
    format: scorm2004_regex.CMILangString,
    max: Infinity,
    delimiter: "[,]",
    unique: false,
  },
  "long-fill-in": {
    format: scorm2004_regex.CMILangString,
    max: 1,
    delimiter: "",
    unique: false,
  },
  matching: {
    format: SHORT_IDENTIFIER,
    format2: SHORT_IDENTIFIER,
    max: Infinity,
    delimiter: "[,]",
    delimiter2: "[.]",
    unique: false,
  },
  performance: {
    format: PERFORMANCE_STEP_NAME,
    format2: LR_PERFORMANCE_STEP_ANSWER,
    max: Infinity,
    delimiter: "[,]",
    delimiter2: "[.]",
    unique: false,
  },
  sequencing: {
    format: SHORT_IDENTIFIER,
    max: Infinity,
    delimiter: "[,]",
    unique: false,
  },
  likert: {
    format: SHORT_IDENTIFIER,
    max: 1,
    delimiter: "",
    unique: false,
  },
  numeric: {
    format: scorm2004_regex.CMIDecimal,
    max: 1,
    delimiter: "",
    unique: false,
  },
  other: {
    format: scorm2004_regex.CMIString,
    max: 1,
    delimiter: "",
    unique: false,
  },
};
export const CorrectResponses: Responses = {
  "true-false": {
    max: 1,
    delimiter: "",
    unique: false,
    duplicate: false,
    format: "^true$|^false$",
    limit: 1,
  },
  choice: {
    max: Infinity,
    delimiter: "[,]",
    unique: true,
    duplicate: false,
    format: LONG_IDENTIFIER,
  },
  "fill-in": {
    max: Infinity,
    delimiter: "[,]",
    unique: false,
    duplicate: false,
    // stripCorrectResponsePrefixes validates complete language tags on each item.
    // The remaining text can start with an unclosed "{lang=" and exceed 250 characters.
    format: scorm2004_regex.CMIFeedback,
  },
  "long-fill-in": {
    max: 1,
    delimiter: "",
    unique: false,
    duplicate: true,
    // Property-looking text after {lang=...} is part of the response.
    format: scorm2004_regex.CMILangString,
  },
  matching: {
    max: Infinity,
    delimiter: "[,]",
    delimiter2: "[.]",
    unique: false,
    duplicate: false,
    format: SHORT_IDENTIFIER,
    format2: SHORT_IDENTIFIER,
  },
  performance: {
    max: Infinity,
    delimiter: "[,]",
    delimiter2: "[.]",
    unique: false,
    duplicate: false,
    // step_name: optional short_identifier_type
    format: PERFORMANCE_STEP_NAME,
    // step_answer: optional characterstring (spaces allowed) or numeric range
    format2: CR_PERFORMANCE_STEP_ANSWER,
  },
  sequencing: {
    max: Infinity,
    delimiter: "[,]",
    unique: false,
    duplicate: false,
    format: SHORT_IDENTIFIER,
  },
  likert: {
    max: 1,
    delimiter: "",
    unique: false,
    duplicate: false,
    format: SHORT_IDENTIFIER,
    limit: 1,
  },
  numeric: {
    max: 2,
    delimiter: "[:]",
    unique: false,
    duplicate: false,
    format: scorm2004_regex.CMIDecimal,
    limit: 1,
  },
  other: {
    max: 1,
    delimiter: "",
    unique: false,
    duplicate: false,
    format: scorm2004_regex.CMIString,
    limit: 1,
  },
};

export type ResponseType = {
  format: string;
  max: number;
  delimiter: string;
  unique: boolean;
  duplicate?: boolean;
  format2?: string;
  delimiter2?: string;
  limit?: number;
};

export type Responses = {
  [key: string]: ResponseType;
};
