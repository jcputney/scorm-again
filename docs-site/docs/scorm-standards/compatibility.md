---
sidebar_position: 4
title: SCORM Compatibility
description: How scorm-again handles values that differ from SCORM 1.2 and SCORM 2004 conventions
---

# SCORM Compatibility

Use these tables to check which values scorm-again accepts and how it stores them. Page numbers refer to the SCORM 1.2 Run-Time Environment (RTE 1.2) and the SCORM 2004 4th Edition Run-Time Environment v1.1 (RTE 2004).

## SCORM 1.2 {#scorm-1-2}

| Strict rule | What scorm-again does | Why | Test |
| --- | --- | --- | --- |
| Limit `cmi.suspend_data` to 4,096 characters (RTE 1.2 p. 3-34). | Accepts up to 64,000 UTF-16 code units. Most emoji count as two. | Courses often need more space to save bookmarks and other learner state as JSON. | [Should accept suspend_data at exactly 64000 characters][bounds] |
| Limit `cmi.launch_data` to 4,096 characters (RTE 1.2 p. 3-34). | Sets no length limit on data the LMS supplies before initialization. | The LMS controls this read-only value. Courses need the full launch data. | [returns launch_data longer than 4096 characters][api12] |
| Use alphanumeric identifiers without whitespace (RTE 1.2 p. 3-58). | Accepts spaces, punctuation and newlines in IDs. | Older courses and LMSs use IDs such as `Unit 1.2`. | [preserves spaces, punctuation and newlines in objective IDs][api12] |
| Use two to four hour digits in a timespan (RTE 1.2 p. 3-58). | Accepts one or more digits, including `1:00:00` and `17496:00:00`. | This accepts unpadded hours and long durations that the library's own time formatter produces. | [Should accept single-digit hours (0-9)][bounds] and [Should accept 5-digit hours (lenient implementation)][bounds] |
| Use two digits each for minutes and seconds in a timespan. The rule gives no range (RTE 1.2 p. 3-58). | Accepts `00` through `99` in either field. | This preserves elapsed time even when a course reports 60 seconds as `00:00:60`. | [Should accept minutes >= 60 (lenient implementation)][bounds] and [Should accept seconds >= 60 (lenient implementation)][bounds] |
| Format feedback by interaction type (RTE 1.2 pp. 3-53 to 3-55 and 3-58). | Accepts `student_response` and `correct_responses.n.pattern` without checking the type's format. | Older courses use custom formats and evaluate the answers themselves. | [accepts free text for true-false feedback][feedback] |
| Set `cmi.core.exit` to `time-out`, `suspend`, `logout` or `""` (RTE 1.2 pp. 3-31 and 3-59). | Stores `normal` as `""`. | Some tools use the SCORM 2004 term for a regular exit. | [should normalize 'normal' exit value to empty string and log console warning][exit] |
| Use `wrong` for an incorrect interaction result (RTE 1.2 pp. 3-56 and 3-59). | Stores `incorrect` as `wrong`. | Some courses use the SCORM 2004 term for the same result. | [accepts result "incorrect"][decimal] |
| Start `score.max` at `""` (RTE 1.2 pp. 3-28, 3-29 and 3-40). | Defaults to `"100"` for core and objective scores. | Many courses assume a 0 to 100 scale and omit the maximum. | [defaults core and objective score.max to 100][api12] |
| Supply a timespan for `session_time` and a result keyword or decimal for `result` (RTE 1.2 pp. 3-56 and 3-58). | A blank time keeps the recorded time. A blank result stores `""`. | The ADL conformance tests accept blanks for timespans and decimals. | [preserves recorded session_time when a blank is set][decimal] and [accepts result ""][decimal] |
| The ban on leading zeros in indexes applies to SCORM 2004 (RTE 2004 p. RTE-4-7). | Accepts padded indexes in 1.2 too. A write to `000` updates entry `0`. | Courses can pad an index without creating a second entry. | [accepts a zero-padded objective index][api12] |

## SCORM 2004 {#scorm-2004}

| Strict rule | What scorm-again does | Why | Test |
| --- | --- | --- | --- |
| Use bracketed delimiters `[,]`, `[.]` and `[:]` in interaction patterns (RTE 2004 pp. RTE-4-12 and RTE-4-13). | Accepts bare separators in patterns such as `1.a,2.c` when no bracketed token appears. Bare commas in fill-in answers stay literal. | Older courses use plain separators. Bracketed patterns can still contain literal punctuation. | [plain matching][patterns], [plain choice][patterns] and [plain numeric range][patterns] |
| Use years 1970 to 2038 and at most two fractional second digits in timestamps, mark duration time components with `T` and use valid URNs for `urn:` IDs (RTE 2004 pp. RTE-4-15 to RTE-4-18). | Accepts years through 9999, up to six fractional second digits, durations such as `P1Y6M14D4H15M6.34S` and even `urn:` alone as a long ID. | Existing courses send these formats, including timestamps from JavaScript's `toISOString()`. | [accepts a loose URN, a future timestamp and a duration without T][arrays] |
| Omit leading zeros from indexes (RTE 2004 p. RTE-4-7). | Treats `01` and `1` as the same index. | Courses that pad indexes can read and update the same entry. | [reads zero-padded indexes as numbers for existing and next entries (#1836)][arrays] |

[bounds]: https://github.com/jcputney/scorm-again/blob/master/test/validation/boundary-values.spec.ts
[api12]: https://github.com/jcputney/scorm-again/blob/master/test/api/Scorm12API.additional.spec.ts
[feedback]: https://github.com/jcputney/scorm-again/blob/master/test/api/scorm12_interaction_values.spec.ts
[exit]: https://github.com/jcputney/scorm-again/blob/master/test/cmi/scorm12/core.spec.ts
[decimal]: https://github.com/jcputney/scorm-again/blob/master/test/api/scorm12_decimal_values.spec.ts
[patterns]: https://github.com/jcputney/scorm-again/blob/master/test/api/scorm2004_correct_responses_pattern.spec.ts
[arrays]: https://github.com/jcputney/scorm-again/blob/master/test/api/Scorm2004API.dmi-arrays.spec.ts
