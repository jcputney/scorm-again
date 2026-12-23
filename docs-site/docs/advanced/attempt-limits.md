---
sidebar_position: 3
title: Attempt Limits
description: How attempt limits, resume and duration accounting work in SCORM 2004 sequencing
---

# Attempt limits, resume and duration accounting

## Deciding whether another attempt can start

For SCORM 2004, omit `attemptLimit` or use `null` for unlimited attempts.
An explicit zero bars new tracked attempts, including the first. A positive
limit blocks a new attempt once the count reaches that limit. Hosts that used
zero for unlimited Jump requests should switch to `null`.

The [Sequencing and Navigation book](https://github.com/adaptlearning/scorm_docs/blob/master/SCORM%202004/4th%20Edition/SCORM_2004_4ED_v1_1_SN_20090814.pdf)
defines zero in Table 3.5.1a. Appendix C, UP.1 step 3 also mentions activity
progress status. For an explicit zero before the first attempt, we follow the
table and the [ADL Sample RTE comparison](https://github.com/adlnet/SCORM-2004-4ed-SampleRTE/blob/d22df2c4bc80836aefd99762edd99627bacd1cb7/src/org/adl/sequencer/ADLSequencer.java#L5956-L5968).

UP.1 exempts untracked activities and attempts already active or suspended.
The exemption covers duration and calendar checks too. Availability, manifest
rules and limits on other activities along the path still apply. Jump prediction
uses the delivery checks without emitting delivery or limit events.

Flow checks limits on the original activity before projecting objectives.
The built-in projection preserves limit inputs. During ordinary traversal,
Flow rechecks the result of a custom callback because it can change those
inputs even when it returns the same object.

Explicit cluster choice checks limits only on the original cluster. It ignores
the cluster's own Skip rule and evaluates only Disabled rules against the
callback result. Ordinary traversal checks resume when descending into children.

## Why the manifest condition stays separate

At attempt two of two, UP.1 permits continuation. The manifest condition
`attemptLimitExceeded` can still be true during the active attempt. Both
sequencing and rollup evaluate it through `Activity.hasAttemptLimitExceeded()`.
An omitted limit evaluates false. An ended attempt at its limit evaluates true.

For suspended attempts the library deliberately returns false. Tables 3.4.2a
and 3.7.2a describe a count comparison with progress and limit controls. The
[ADL sample condition](https://github.com/adlnet/SCORM-2004-4ed-SampleRTE/blob/d22df2c4bc80836aefd99762edd99627bacd1cb7/src/org/adl/sequencer/SeqConditionSet.java#L436-L463)
also compares the count while suspended. Adopting that comparison would break
Resume All for a Golf-style pre-test with one allowed attempt and a Disabled
rule on this condition. Delivery checks Disabled before UP.1, so a UP.1
exemption alone cannot rescue that attempt. Moving the exception to a resume
handler would also change rollup for suspended children.

Keep the exception until both effects have a deliberate compatibility policy.
See the sequencing tests in `attempt_limit_compatibility.spec.ts` and the
Resume All case in `content_delivery_activity_data.spec.ts`.

## Why duration checks remain separate

Section 3.5.2 makes enforcement optional. Both existing UP.1 paths enforce
positive attempt and activity duration limits at equality. They use different
measurements, so changing the inputs changes which activities are accessible.

| Path | Input and comparison |
| --- | --- |
| Flow, `rules/rule_evaluation_engine.ts` | Parses `attemptExperiencedDuration` and `activityExperiencedDuration` into milliseconds and compares them to the corresponding absolute limits. |
| Delivery and Jump, `validation/delivery_validator.ts` | Converts `attemptAbsoluteDurationValue` and `activityAbsoluteDurationValue` to seconds with `getDurationAsSeconds`. Also checks begin and end times against the process clock. |
| Manifest `timeLimitExceeded`, `time_conditions.ts` | Uses the elapsed-time hook, experienced duration or time since attempt start. It uses a strict greater-than comparison. |

For a 10-second limit, 9 seconds experienced and 10 seconds absolute, Flow
passes its limit check and delivery refuses. Swapping the measurements reverses
those decisions. The state persistence tests exercise both cases for both limits.

### Where the values come from

Paths below are relative to `src/cmi/scorm2004/sequencing/`.

- `activity.ts` resets duration values on reset. New-attempt initialization
  clears attempt measurements and start times while preserving cumulative
  activity values. `handlers/delivery_handler.ts` also clears the delivered
  leaf's experienced and absolute attempt durations for a new attempt.
  Resume preserves them and retains an existing `attemptAbsoluteStartTime`.
- `handlers/termination_handler.ts` transfers leaf data and processes rollup.
  Suspend All rolls up before marking the path suspended. Neither suspension
  nor end-attempt calculates leaf durations from that start time. Advancing
  the clock alone therefore does not populate the four UP.1 inputs.
- `rollup/duration_rollup.ts` uses child start timestamps and end dates to
  compute cluster wall-clock spans. It sums experienced seconds into separate
  `*ExperiencedDurationValue` fields when child start data is available.
  Flow reads the unsuffixed experienced fields. The two sets are independent.
- `state/sequencing_state_manager.ts` saves and restores the four UP.1 inputs
  and attempt start time. Its regular activity records omit the extra rolled-up
  experienced values. The suspension snapshot in `activity.ts` includes them.
  Definition limits come from the configured tree.

Before unifying these paths, define who supplies leaf measurements, how time
spent suspended counts, and how to preserve cluster values in both snapshot
formats. Until then, sharing the attempt decision preserves the existing
duration behavior without silently changing admission.
