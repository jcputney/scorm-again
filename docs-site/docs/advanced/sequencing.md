---
sidebar_position: 2
title: Sequencing Configuration
description: Configure SCORM 2004 sequencing rules, navigation, and activity tree behavior
---

# SCORM 2004 Sequencing Configuration

This document explains how to configure SCORM 2004 sequencing in the scorm-again library.

## Overview

SCORM 2004 sequencing allows you to control the flow of content in a SCORM package. It defines how
learners navigate between activities, how activities are ordered, and how the status of activities
is determined based on the status of their children.

The scorm-again library provides a comprehensive implementation of SCORM 2004 sequencing that follows 
the IMS Simple Sequencing Specification and SCORM 2004 Sequencing and Navigation book. The implementation 
includes:

- Complete activity tree management with hierarchical activities
- All navigation request types (start, continue, previous, choice, jump, exit, suspend, etc.)
- Sequencing rules (pre-condition, post-condition, and exit rules)
- Rollup rules for propagating status from child to parent activities
- Full sequencing process implementation including all subprocesses
- Time-based sequencing features (time limits, tracked time, etc.)
- Navigation request validation through `adl.nav.request_valid`

## Configuration

To configure SCORM 2004 sequencing, you need to provide a `sequencing` object in the settings when
creating a SCORM 2004 API instance:

```javascript
import { Scorm2004API } from "scorm-again";

const api = new Scorm2004API({
   // Other settings...
   sequencing: {
      // Sequencing configuration...
   },
});
```

The `sequencing` object can contain the following properties:

- `activityTree`: Configures the activity tree, which defines the hierarchy of activities in the
  SCORM package.
- `sequencingRules`: Configures the sequencing rules, which define how navigation between activities
  is controlled.
- `sequencingControls`: Configures the sequencing controls, which define general behavior for
  sequencing.
- `rollupRules`: Configures the rollup rules, which define how the status of parent activities is
  determined based on the status of their children.
- `collections`: Reusable manifest sequencing collections, supplied as a keyed record or an array whose entries have `id`.
- `hideLmsUi` and `auxiliaryResources`: Package-level delivery UI data.
- `autoRollupOnCMIChange`: Compatibility behavior for immediate rollup. Leave `false` for SCORM-conforming end-attempt transfer.
- `getAttemptElapsedSeconds`: Optional `(activity) => number` that returns the seconds elapsed in the activity's current attempt. `timeLimitExceeded` rule and rollup conditions and limit checks use it, including a result of `0`, instead of `attemptExperiencedDuration` or `attemptAbsoluteStartTime`. A thrown error or a negative or non-numeric result falls back to those values.
- `eventListeners`: Sequencing lifecycle callbacks such as `onActivityDelivery`, `onRollupComplete`, and `onNavigationValidityUpdate`.

### Configuration Hooks

You can supply event listeners under `sequencing` to receive delivery and navigation-validity updates:

```javascript
const api = new Scorm2004API({
  sequencing: {
    activityTree: {/* ... */},

    eventListeners: {
      onActivityDelivery: (activity) => launchSco(activity.id),
      onNavigationValidityUpdate: (validity) => updateNavUI(validity),
    }
  }
});
```

### Activity Tree

The activity tree defines the hierarchy of activities in the SCORM package. Each activity has an ID,
a title, and can have child activities.

```javascript
sequencing: {
  activityTree: {
    id: 'root',
    title: 'Course',
    children: [
      {
        id: 'module1',
        title: 'Module 1',
        children: [
          {
            id: 'lesson1',
            title: 'Lesson 1'
          },
          {
            id: 'lesson2',
            title: 'Lesson 2'
          }
        ]
      },
      {
        id: 'module2',
        title: 'Module 2',
        children: [
          {
            id: 'lesson3',
            title: 'Lesson 3'
          },
          {
            id: 'lesson4',
            title: 'Lesson 4'
          }
        ]
      }
    ]
  }
}
```

Each activity can also have the following properties:

- `isVisible`: Whether the activity is visible to the learner (default: true)
- `isActive`: Whether the activity is currently active
- `isSuspended`: Whether the activity is suspended
- `attemptAbsoluteDurationLimit`: Maximum time allowed for an attempt (ISO 8601 duration)
- `activityAbsoluteDurationLimit`: Maximum time allowed for the activity (ISO 8601 duration)
- `beginTimeLimit`: Time window start for availability (ISO 8601 datetime)
- `endTimeLimit`: Time window end for availability (ISO 8601 datetime)
- `sequencingControls`: Activity-specific sequencing controls (overrides global controls)
- `sequencingRules`: Activity-specific sequencing rules
- `primaryObjective`, `objectives`: Learning objectives with satisfaction, measure, and map tracking
- `sequencingCollectionRefs`, `sequencingIdRef`: One or more reusable sequencing collection IDs

### Sequencing Rules

Sequencing rules define how navigation between activities is controlled. There are three types of
sequencing rules:

- `preConditionRules`: Rules that are evaluated before an activity is attempted.
- `exitConditionRules`: Rules that are evaluated when an activity is exited.
- `postConditionRules`: Rules that are evaluated after an activity is completed. They do not run
  while the activity is suspended, such as after the SCO sets `cmi.exit` to `suspend`.

```javascript
sequencing: {
  sequencingRules: {
    preConditionRules: [
      {
        action: 'skip',
        conditionCombination: 'all',
        conditions: [
          {
            condition: 'completed',
            operator: 'not'
          }
        ]
      }
    ],
    exitConditionRules: [
      {
        action: 'exitParent',
        conditions: [
          {
            condition: 'completed'
          }
        ]
      }
    ],
    postConditionRules: [
      {
        action: 'continue',
        conditions: [
          {
            condition: 'completed'
          }
        ]
      }
    ]
  }
}
```

Each rule has an `action`, an optional `conditionCombination` (which can be `all` or `any`), and an
array of `conditions`. Each condition has a `condition` type, an optional `operator` (which can be
`not`), and optional `parameters`.

When an `exitParent` rule applies to an activity directly below the root, the session ends, unless a
post-condition rule on the root says `retry` or `retryAll`.

### Sequencing Controls

Sequencing controls define general behavior for sequencing. These can be set globally or per-activity.

```javascript
sequencing: {
  sequencingControls: {
    choice: true,                          // Allow choice navigation requests
    choiceExit: true,                      // Allow choice requests to exit the current activity
    flow: false,                           // Enable automatic flow to next activity
    forwardOnly: false,                    // Restrict navigation to forward only
    useCurrentAttemptObjectiveInfo: true,  // Use current attempt's objective info
    useCurrentAttemptProgressInfo: true,   // Use current attempt's progress info
    preventActivation: false,              // Prevent activation of descendant activities
    constrainChoice: false,                // Constrain choice navigation
    randomizationTiming: 'never',          // When to randomize: 'never', 'once', 'onEachNewAttempt'
    selectCount: null,                     // Number of children to select (null = all)
    reorderChildren: false,                // Allow reordering of child activities
    selectionTiming: 'never',              // When to select: 'never', 'once', 'onEachNewAttempt'
    tracked: true,                         // Track activity attempt data
    completionSetByContent: false,         // Completion status set by content
    objectiveSetByContent: false           // Objective status set by content
  }
}
```

`forwardOnly` applies to a cluster's own children. In a forward-only course, Previous works
inside an ordinary module, but learners cannot go back to an earlier module.

When an attempt ends and `completionSetByContent` is `false`, a SCO that has not reported
completion counts as completed, unless it is suspended. The library sets no other default, so an
`unknown` completion stays `unknown` when the attempt ends. A SCO that completes by progress amount
(`completedByMeasure`) and reports no `cmi.progress_measure` in its attempt has an `unknown`
completion. It keeps that value when `completionSetByContent` is `true` or when the SCO is
suspended. A cluster that rolls up from it can stay `unknown` too. Saved state from an earlier
version keeps the completion it stored.
Sequencing rules see its progress as unknown: `activityProgressKnown` is false, and a `completed`
condition, with or without `not`, is unknown and does not match. A rule that combines it with `all`
does not fire. A rule that combines it with `any` fires if another of its conditions is true.

A SCO that has opened but reported no completion has unknown progress in the same way, in
sequencing rules and in rollup rules, as it had before it opened. This holds while it is open, after
it is suspended, and after its attempt ends when `completionSetByContent` is `true`.

A SCO can report its result in two places: in `cmi.success_status`, `cmi.completion_status`,
`cmi.score.*` and `cmi.progress_measure`, and in the `cmi.objectives` row of its primary objective.
When they disagree, each field comes from the `cmi.*` element if the SCO set that element in the
current session, whatever the order of the writes (SCORM 2004 SN 4.5.4). This includes an explicit
`unknown`. The score components `scaled`, `raw`, `min` and `max` are decided one by one. A field
the SCO set only in the row comes from the row. A value restored from saved data on resume does not
count as set. With `satisfiedByMeasure` or `completedByMeasure`, the winning score or progress
decides the status. The values the SCO reads back from `cmi.objectives` do not change.
Before 3.9.2 the row won. Content that sets `cmi.success_status` to `failed` or
`cmi.completion_status` to `incomplete` when it starts, and later marks only the primary objective
row `passed` or `completed`, now ends `failed` or `incomplete`.

With `onEachNewAttempt`, the children are selected and shuffled before the first one is delivered, and
the list stays the same for that attempt. Selection never includes children that have
`isAvailable: false` in the activity tree settings.

Start, Continue, Previous and retries pass over activities with `isAvailable: false`, and over
everything inside a cluster with that setting. Choice and Jump cannot open them. If the LMS switches
off an activity after the learner suspended in it, the learner can still resume it. When the learner
leaves it without suspending, it is switched off again.

Status rollup leaves out an activity with `isAvailable: false`, and a cluster whose SCOs the LMS has
all switched off, also through nested clusters, so the course status comes from the rest. A cluster
with no children still counts. The score rollup leaves the same activities out, whatever the
parent's `selectionTiming`.

If exactly one child of the root is left on and it is a SCO, Start opens it directly, as in a course
with only one SCO. This also works with Flow off, and a Skip rule on that SCO does not apply at Start.

If a learner opens one question directly with Choice or Jump, the new list always includes that
question. The other places are filled at random.

If a cluster around the current activity has `constrainChoice`, Choice can leave that cluster only
for the activity just before or just after it. When the parent selects activities, before and after
follow the list that was drawn, in its order. Activities the draw left out do not count.

### Rollup Rules

Rollup rules define how the status of parent activities is determined based on the status of their
children.

Without its own rules, a course or cluster uses the default rules. Its status stays unknown until
the status of every child that counts is known. It is then `passed` if all of them passed, and
`failed` if not. In the same way, it is `completed` if all of them are completed, and `incomplete`
if not. A known status stays until a rule changes it.

A child can count for one status and not for another. The `requiredForSatisfied`,
`requiredForNotSatisfied`, `requiredForCompleted` and `requiredForIncomplete` settings in its
`rollupConsiderations` decide this. Set `requiredForSatisfied` and `requiredForNotSatisfied`
together, and do the same for the two completion settings. For example, if a suspended child without
a result has only `requiredForNotSatisfied: "ifNotSuspended"`, the course is `failed` even if all
other children passed.

With `ifAttempted`, a child counts as soon as its first attempt starts. A SCO that has not reported
completion or success yet can therefore keep the status of the course unknown. `ifNotSuspended` works
in the same way, but leaves out suspended children.

```javascript
sequencing: {
   rollupRules: {
      rules: [
         {
            action: "completed",
            consideration: "all",
            conditions: [
               {
                  condition: "completed",
               },
            ],
         },
         {
            action: "satisfied",
            consideration: "all",
            conditions: [
               {
                  condition: "satisfied",
               },
            ],
         },
      ],
   },
};
```

To report a failure as soon as one SCO fails, add a `notSatisfied` rule. A `satisfied` or
`notSatisfied` rule replaces both default rules for success, so keep the `satisfied` rule too.
`completed` and `incomplete` rules work in the same way.

```javascript
rules: [
   {
      action: "notSatisfied",
      consideration: "any",
      conditions: [{ condition: "satisfied", operator: "not" }],
   },
   {
      action: "satisfied",
      consideration: "all",
      conditions: [{ condition: "satisfied" }],
   },
];
```

Each rule has an `action`, a `consideration` (which can be `all`, `any`, `none`, `atLeastCount`, or
`atLeastPercent`), optional `minimumCount` and `minimumPercent` values (for `atLeastCount` and
`atLeastPercent` considerations), and an array of `conditions`. Each condition has a `condition`
type and optional `parameters`.
`minimumPercent` takes a manifest fraction from 0 to 1; values above 1 are read as whole percents.

A condition can be undecided for a child: for example, `satisfied` when the child's satisfaction
status is unknown. Conditions that ask whether something is known, such as `progressKnown`, are
always true or false. A `none` rule does not apply while the conditions are undecided for any child
that counts. `atLeastCount` and `atLeastPercent` do not apply when they are undecided for every child
that counts, even with a minimum of 0. In the rollup the library runs, a child counts only when its
`requiredFor…` settings include it: for example, an unattempted child with
`requiredForNotSatisfied: "ifAttempted"` does not count for a `notSatisfied` rule.
`api.adl.sequencing.processRollup()` counts every available child.

A rolled-up score or completion amount that equals its threshold meets it. Differences of up to
`0.000000001` count as equal, because averages of decimal scores can carry a tiny rounding error.

## Example

Here's a complete example of configuring SCORM 2004 sequencing:

```javascript
import { Scorm2004API } from "scorm-again";

const api = new Scorm2004API({
   // Other settings...
   sequencing: {
      activityTree: {
         id: "root",
         title: "Course",
         children: [
            {
               id: "module1",
               title: "Module 1",
               children: [
                  {
                     id: "lesson1",
                     title: "Lesson 1",
                  },
                  {
                     id: "lesson2",
                     title: "Lesson 2",
                  },
               ],
            },
            {
               id: "module2",
               title: "Module 2",
               children: [
                  {
                     id: "lesson3",
                     title: "Lesson 3",
                  },
                  {
                     id: "lesson4",
                     title: "Lesson 4",
                  },
               ],
            },
         ],
      },
      sequencingRules: {
         preConditionRules: [
            {
               action: "skip",
               conditionCombination: "all",
               conditions: [
                  {
                     condition: "completed",
                     operator: "not",
                  },
               ],
            },
         ],
         exitConditionRules: [
            {
               action: "exitParent",
               conditions: [
                  {
                     condition: "completed",
                  },
               ],
            },
         ],
         postConditionRules: [
            {
               action: "continue",
               conditions: [
                  {
                     condition: "completed",
                  },
               ],
            },
         ],
      },
      sequencingControls: {
         enabled: true,
         choiceExit: true,
         flow: true,
         forwardOnly: false,
         useCurrentAttemptObjectiveInfo: true,
         useCurrentAttemptProgressInfo: true,
         preventActivation: false,
         constrainChoice: false,
         rollupObjectiveSatisfied: true,
         rollupProgressCompletion: true,
         objectiveMeasureWeight: 1.0,
      },
      rollupRules: {
         rules: [
            {
               action: "completed",
               consideration: "all",
               conditions: [
                  {
                     condition: "completed",
                  },
               ],
            },
            {
               action: "satisfied",
               consideration: "all",
               conditions: [
                  {
                     condition: "satisfied",
                  },
               ],
            },
         ],
      },
   },
});
```

This configuration creates a course with two modules, each with two lessons. It defines rules for
skipping completed activities, exiting to the parent when an activity is completed, and continuing
to the next activity when an activity is completed. It also defines rules for determining when a
parent activity is completed or satisfied based on its children.

## Navigation Requests

If the LMS calls `processNavigationRequest` while a SCO is open, the API follows the SCO's `cmi.exit`:

- `suspend` keeps the SCO's attempt, so the learner can return to it.
- `logout` ends the course session, whatever the LMS asked for.
- `time-out` ends the session only if `exitAllOnTimeOut` is on.

If the request opens another SCO or ends the session, a later `Terminate` from the old SCO commits its
data but does not navigate again. Call `reset()` before the next SCO starts.

With no navigation request (or `_none_`), `Terminate` records the lesson’s results and waits
to run its exit and post-condition rules until the next request that would exit the lesson.
A course whose only SCO is the root still ends at `Terminate`, as does a session when `cmi.exit` forces Exit All.

The following list includes LMS and rule actions. A SCO can write any of these to
`adl.nav.request` except `start`, `resumeAll`, `retry` and `retryAll`:

- `start` - Start the sequencing session from the root. If the root has only one child and it is a
  SCO, that SCO starts even when `flow` is `false`
- `resumeAll` - Resume a suspended session
- `continue` - Navigate to the next activity in the sequence
- `previous` - Navigate to the previous activity in the sequence. It passes over a cluster whose
  `skip` rule applies, even if the cluster has `forwardOnly: true`
- `choice` - Navigate to a specific activity (with `{target=<activityId>}` syntax). If a host sets
  the non-standard `mandatory: true` property on an activity that is not completed, it blocks a
  forward Choice past it, but only when the selection draw included it in this attempt and it has
  no `skip` pre-condition rule without conditions
- `jump` - Jump to a specific activity (with `{target=<activityId>}` syntax). The current attempt
  ends first, so its results count and its post-condition rules run
- `exit` - Exit the current activity
- `exitAll` - Exit all activities and end the session
- `abandon` - Abandon the current activity without recording results
- `abandonAll` - Abandon all activities
- `suspendAll` - Suspend all activities
- `retry` - Retry the current activity
- `retryAll` - Retry from the root activity
- `_none_` - No navigation request (default)

Example usage:
```javascript
// Simple navigation
api.SetValue("adl.nav.request", "continue");
api.Terminate("");

// Choice navigation with target
api.SetValue("adl.nav.request", "{target=lesson3}choice");
api.Terminate("");

// Check navigation validity
const canContinue = api.GetValue("adl.nav.request_valid.continue");
const canChooseLesson3 = api.GetValue("adl.nav.request_valid.choice.{target=lesson3}");
```

`Commit()` checkpoints SCO runtime data but does not end the activity attempt or process the
navigation request. Content-driven sequencing runs when the SCO calls `Terminate()`.

## Reading Course Progress

Use `getActivityTrackingData(rootActivityId).attemptCompletionAmount` to read the course's rolled-up
completion amount. Check `attemptCompletionAmountStatus` first: `false` means the amount is unknown,
while `true` with an amount of `0` means known zero progress.

```javascript
const course = api.getActivityTrackingData("course");
const progress = course?.attemptCompletionAmountStatus
  ? course.attemptCompletionAmount
  : null;
```

For example, child weights of `0.5`, `0.3`, `0.4`, `0.3`, and `0.1`, with the first two reporting
completion amounts of `1` and `0.5`, produce `(0.5 * 1 + 0.3 * 0.5) / 1.6 = 0.40625` at the root.
Tracked children with unknown completion amounts still contribute their weights to the denominator.
The accessor's existing `progressMeasure` field represents runtime progress and can remain `0` on a
cluster even when completion rollup is known. The new fields also work for individual SCO activities.

By default, read tracking after end-attempt processing, such as after `Terminate()`. `Commit()` and
the tracking accessor do not themselves trigger completion rollup. Restored sequencing snapshots
expose the same completion amount and status through the accessor.

## Closing and Resuming a Player

`cmi.exit = "suspend"` preserves a SCO attempt. Suspending the entire sequencing session also requires
the `suspendAll` navigation request. A snapshot saved after a SCO terminates without that request can
still have a current activity and no suspended activity. In that state, both `start` and `resumeAll`
are rejected.

When the host coordinates shutdown while the SCO's communication session is still open, have the
SCO save its current runtime data and then request suspension before terminating:

```javascript
api.SetValue("cmi.exit", "suspend");
api.SetValue("adl.nav.request", "suspendAll");
if (api.Terminate("") === "true") {
  const snapshot = api.serializeSequencingState();
  // Persist snapshot after Terminate has finished processing suspendAll.
}
```

If the SCO already called `Terminate()` with `cmi.exit = "suspend"` and no navigation request, the
host can complete suspension with `api.processNavigationRequest("suspendAll")`. The following
`pagehide` handler assumes the host has coordinated that SCO termination first:

```javascript
const snapshotKey = `sequencing:${learnerId}:${courseId}:${attemptNumber}`;

window.addEventListener("pagehide", (event) => {
  if (event.persisted) return; // The live player may return from the back/forward cache.

  if (api.getSequencingState().currentActivity) {
    if (!api.processNavigationRequest("suspendAll")) return;
  }
  localStorage.setItem(snapshotKey, api.serializeSequencingState());
});
```

This example stores the sequencing snapshot synchronously in browser storage. Persist SCO-local
data such as `cmi.location` and `cmi.suspend_data` separately, under the delivered activity ID.
Coordinate shutdown in the host rather than relying on parent/iframe unload-handler order. Use
regular checkpoints as well: browser termination can prevent `pagehide` from running, and an
asynchronous save started during page exit may not finish.

On the next launch, create an API with the same tree, restore the snapshot, and request `resumeAll`
before launching content. Restore the delivered SCO's saved CMI data before it calls `Initialize()`.
If configured, set `sequencingStatePersistence.autoLoadOnInitialize: false` when preloading state
to prevent a second asynchronous restore during initialization.

For an older snapshot known to come from a closed player whose SCO terminated with
`cmi.exit = "suspend"` but without `suspendAll`, recover through public navigation methods:

```javascript
if (!api.deserializeSequencingState(savedSnapshot)) {
  throw new Error("Could not restore sequencing state");
}

// Apply this policy only to an interrupted session that the host intends to resume.
if (api.getSequencingState().currentActivity) {
  if (!api.processNavigationRequest("suspendAll")) {
    throw new Error("Could not suspend the interrupted session");
  }
}

if (!api.processNavigationRequest("resumeAll")) {
  throw new Error("Could not resume the suspended session");
}
```

This resumes the same activity attempt without rewriting the snapshot. Do not apply this recovery
policy to a live session or a completed registration; the host decides whether the learner should
resume or begin a new attempt.

## Implementation Details

The sequencing implementation follows the algorithms defined in the SCORM 2004 Sequencing and Navigation book:

- **Overall Sequencing Process (OP)** - Main entry point for all sequencing requests
- **Sequencing Request Process (SB.2.12)** - Validates and processes navigation requests
- **Flow Subprocess (SB.2)** - Handles flow traversal through the activity tree
- **Choice Sequencing Request Process (SB.2.9)** - Handles choice navigation
- **Sequencing Rules Check Process (UP.2)** - Evaluates sequencing rules
- **Rollup Process (RB.1.4)** - Propagates status from children to parents
- **Delivery Request Process (DB.1.1)** - Prepares activities for delivery

The implementation maintains full state tracking, supports all navigation modes, and properly validates all requests according to the SCORM 2004 specification.

## LMS Integration Requirements

### What the LMS Must Provide

To enable SCORM 2004 sequencing, the LMS must extract and provide the following data from the SCORM package's imsmanifest.xml file:

#### 1. Activity Tree Structure

The LMS must parse the `<organization>` element and its nested `<item>` elements to build the activity tree:

```xml
<!-- Example from imsmanifest.xml -->
<organization identifier="ORG-001">
  <title>Sample Course</title>
  <item identifier="ACT-001" identifierref="RES-001">
    <title>Module 1</title>
    <item identifier="ACT-002" identifierref="RES-002">
      <title>Lesson 1.1</title>
    </item>
    <item identifier="ACT-003" identifierref="RES-003">
      <title>Lesson 1.2</title>
    </item>
  </item>
</organization>
```

This should be converted to:
```javascript
activityTree: {
  id: 'ORG-001',
  title: 'Sample Course',
  children: [
    {
      id: 'ACT-001',
      title: 'Module 1',
      children: [
        {
          id: 'ACT-002',
          title: 'Lesson 1.1'
        },
        {
          id: 'ACT-003',
          title: 'Lesson 1.2'
        }
      ]
    }
  ]
}
```

#### 2. Sequencing Rules

The LMS must parse `<imsss:sequencing>` elements within each `<item>`:

```xml
<item identifier="ACT-001">
  <imsss:sequencing>
    <imsss:sequencingRules>
      <imsss:preConditionRule>
        <imsss:ruleConditions conditionCombination="all">
          <imsss:ruleCondition condition="satisfied" operator="not"/>
        </imsss:ruleConditions>
        <imsss:ruleAction action="skip"/>
      </imsss:preConditionRule>
    </imsss:sequencingRules>
  </imsss:sequencing>
</item>
```

#### 3. Sequencing Controls

Parse `<imsss:controlMode>` elements:

```xml
<imsss:controlMode 
  choice="true" 
  choiceExit="true" 
  flow="false" 
  forwardOnly="false"/>
```

#### 4. Rollup Rules

Parse `<imsss:rollupRules>` elements:

```xml
<imsss:rollupRules>
  <imsss:rollupRule childActivitySet="all">
    <imsss:rollupConditions conditionCombination="any">
      <imsss:rollupCondition condition="satisfied"/>
    </imsss:rollupConditions>
    <imsss:rollupAction action="satisfied"/>
  </imsss:rollupRule>
</imsss:rollupRules>
```

### Data Flow

1. **Package Import**: When a SCORM 2004 package is imported, the LMS must:
   - Parse the imsmanifest.xml file
   - Extract the organization structure
   - Extract all sequencing information
   - Store this data in a format that can be provided to the API

2. **API Initialization**: When launching a SCO, the LMS must:
   - Retrieve the stored sequencing configuration
   - Restore persisted global objectives and sequencing state before exposing the API
   - Pass it to the Scorm2004API constructor via the `sequencing` setting
   - Optionally provide the list of valid SCO IDs via `scoItemIds`

3. **Runtime Navigation**: During execution:
   - The SCO sets `adl.nav.request` and calls `Terminate()`
   - The API ends the attempt, commits, processes sequencing, and emits `onActivityDelivery`
   - The LMS launches the delivered activity and resets SCO-local runtime data for the new SCO

### Example LMS Integration

```javascript
// 1. Parse manifest and extract sequencing data (done during package import)
const sequencingData = parseManifest(imsmanifestXML);

// 2. Initialize API with sequencing configuration
const api = new Scorm2004API({
  lmsCommitUrl: 'https://lms.example.com/api/commit',
  renderCommonCommitFields: true,
  
  // Provide the extracted sequencing configuration
  sequencing: {
    ...sequencingData,
    autoRollupOnCMIChange: false,
    eventListeners: {
      onActivityDelivery: (activity) => launchSco(activity.id),
      onActivityUnload: (activity) => unloadSco(activity.id),
      onNavigationValidityUpdate: (validity) => updateNavUI(validity),
    },
  },
  
  // Optional: provide list of valid SCO IDs for validation
  scoItemIds: extractScoIds(sequencingData),
  
  // Optional: provide runtime SCO validation
  scoItemIdValidator: (scoId) => {
    return lmsDatabase.validateScoId(scoId);
  }
});
```

### Endpoints Required

The normal `lmsCommitUrl` persists SCO runtime data and, with structured commits, the global-objective snapshot. An LMS that persists complete sequencing state also supplies the `sequencingStatePersistence` callbacks, typically backed by registration-scoped load/save/delete endpoints.

1. **Track Navigation Events**: Store navigation history for reporting
2. **Validate SCO Access**: Ensure learners can only access SCOs according to sequencing rules
3. **Update UI**: Reflect the current navigation state in the LMS interface

### Runtime Data Storage Considerations

#### Global Objectives

SCORM 2004 introduces the concept of **global objectives** - objectives that are shared across multiple SCOs within a package. The LMS must handle these specially:

1. **Identifying Global Objectives**: 
   - Global objectives are defined in the manifest with `<imsss:mapInfo>` elements
   - Map targets are discovered from `primaryObjective` and `objectives` in the activity tree
   - `globalObjectiveIds` is only for host-defined rows exposed directly to CMI outside manifest maps
   - When a SCO sets data for a global objective, it affects all SCOs that reference it
   - A write map changes a shared value only if the SCO reported that value, or if the LMS set it by default at the end of the attempt. A SCO that reports success or completion as `unknown` makes that value unknown, also if it was known before, and a write map clears the shared value. If `completionSetByContent` is `false`, the LMS still sets completion to completed when the attempt ends without suspension. With `satisfiedByMeasure`, the score sets the success status, and with `completedByMeasure`, `cmi.progress_measure` sets the completion. A reported `unknown` does not change those
   - Suspend All writes everything the SCO reported. If `measureSatisfactionIfActive` is `false`, a status that depends on the score is written when the attempt ends, also if the resumed SCO does not report it again
   - After a resume, the SCO writes only what it reports from then on and what the LMS sets when the attempt ends
   - A cluster always writes its rollup result, including unknown
   - A read map uses the shared value when it is known. Otherwise, the SCO's own value counts

2. **Storage Requirements**:
   ```javascript
   // Normal objective data is stored per SCO:
   {
     "scoId": "SCO-001",
     "cmi": {
       "objectives": {
         "0": {
           "id": "local-obj-1",
           "success_status": "passed",
           "score": { "scaled": 0.85 }
         }
       }
     }
   }
   
   // Global objectives must be stored separately and shared:
   {
     "courseId": "COURSE-001",
     "globalObjectives": {
       "global-obj-1": {
         "satisfiedStatus": true,
         "satisfiedStatusKnown": true,
         "normalizedMeasure": 0.85,
         "normalizedMeasureKnown": true
       }
     }
   }
   ```

3. **Implementation in scorm-again**:
   - The sequencing engine resolves manifest objective maps from the activity tree
   - End Attempt transfers SCO runtime data to activity tracking and writes eligible objective maps
   - With `renderCommonCommitFields: true`, every SCORM 2004 structured commit includes a top-level `globalObjectives` snapshot
   - Restore that snapshot with `restoreGlobalObjectiveSnapshot()` before initial delivery

#### Suspend Data and Location

For sequenced courses, suspend data handling requires special attention:

- **Suspend Data**: When a learner suspends a SCO, the `cmi.suspend_data` must be preserved
- **Location**: The `cmi.location` indicates where the learner left off
- **Entry State**: The `cmi.entry` value indicates if this is a new attempt or resume
- **Activity State**: The sequencing engine tracks which activities are suspended

#### Attempt Management

Sequenced courses track attempts at multiple levels:

1. **Course-level attempts**: Overall attempts at the entire course
2. **Activity-level attempts**: Individual attempts at each activity
3. **Objective attempts**: Attempts at satisfying objectives

The LMS should store:
- Attempt count per activity
- Attempt duration and absolute duration
- Success/completion status per attempt
- Whether an attempt is suspended or active

### LMS Commit Data Handling

When the API sends commit data to the LMS, sequenced courses require special handling:

#### 1. What Data is Sent

With `renderCommonCommitFields: true`, scorm-again sends a structured `CommitObject` that includes:

```typescript
{
  // Core commit data
  successStatus: SuccessStatus;      // Enumerated success status
  completionStatus: CompletionStatus; // Enumerated completion status
  totalTimeSeconds: number;          // Total time in seconds
  runtimeData: {                     // SCO-local CMI data
    cmi: { /* all CMI data */ }
  };
  globalObjectives: {                // Registration-scoped sequencing snapshot
    [objectiveId: string]: GlobalObjectiveMapEntry
  };
  score?: ScoreObject;               // Optional score data
  
  // Optional metadata (if provided by LMS)
  commitId?: string;
  courseId?: string;
  learnerId?: string;
  learnerName?: string;
  sessionId?: string;
  activityId?: string;
}
```

The commit object does not contain the complete activity tracking tree. Persist that through
`sequencingStatePersistence` or explicit `saveSequencingState()` calls. The sequencing snapshot includes:
- Current activity ID
- Activity states (suspended, attempted, whether attempt completion is known, etc.)
- Sequencing request results
- Navigation history

`adl.nav.request` is processed inside the API at `Terminate()` and is not a separate structured
commit field.

#### 2. Global Objectives Handling

The LMS must:
1. **Extract global objectives** from the commit data
2. **Store them separately** from SCO-specific data
3. **Make them available** to other SCOs that reference them
4. **Load them** when initializing any SCO that uses them

Example LMS implementation:
```javascript
async function handleScormCommit(commitData) {
  // 1. Save SCO-specific data
  await saveScoData(commitData.scoId, commitData.runtimeData.cmi);
  
  // 2. Store the synchronized global-objective snapshot as one registration value
  await saveGlobalObjectives(courseId, commitData.globalObjectives ?? {});
  
  // 3. Update sequencing state
  await updateSequencingState(courseId, commitData.scoId, {
    attemptCount: commitData.attempt,
    isSuspended: commitData.runtimeData.cmi.exit === "suspend",
    completionStatus: commitData.runtimeData.cmi.completion_status,
    successStatus: commitData.runtimeData.cmi.success_status
  });
}

// Before the first delivery, restore shared objectives directly into the API.
api.restoreGlobalObjectiveSnapshot(await loadGlobalObjectives(courseId));
```

#### 3. Sequencing State Persistence

Provide a `sequencingStatePersistence` adapter to store the engine snapshot. For deterministic
resume, set `autoLoadOnInitialize: false`, await `loadSequencingState(metadata)`, restore the last
commit's global-objective snapshot, and only then expose the API and start delivery:

```javascript
const api = new Scorm2004API({
  ...settings,
  sequencingStatePersistence: {
    persistence,
    autoLoadOnInitialize: false,
    autoSaveOn: "commit",
  },
});

api.restoreGlobalObjectiveSnapshot(persistedGlobalObjectives);
await api.loadSequencingState({ learnerId, courseId, attemptNumber });
window.API_1484_11 = api;
```

`autoSaveOn` defaults to `"commit"` and includes termination commits. Use `"navigate"` to save
post-navigation state, or `"never"` when the LMS controls every save explicitly.

A saved `adl.nav.request` is not restored, because SCORM 2004 4th Edition (SN 5.6.6) does not let a
request persist to the next learner session. Loading leaves the current request alone, so a request
that the SCO writes while the state is loading is kept. `adl.nav.request_valid` is restored. To
navigate after a load, call `api.processNavigationRequest(request, targetActivityId?)`.

### API Reset Between SCOs

After the SCO has terminated, you can call `reset()` before or after the navigation request that opens
the next SCO. Load data for the next SCO after both calls.

#### When to Reset the API

Each SCO needs a fresh SCORM communication session and SCO-local CMI model. A sequenced player may
keep one API instance and call `reset()` between delivered SCOs:

1. **Terminate the current SCO**: Call `Terminate()` which will commit any pending data
2. **Reset the API**: Call `api.reset(undefined, { preserveListeners: true, resetTotalTime: true })` to retain runtime event handlers and clear the outgoing SCO's total time
3. **Keep shared state**: `reset()` preserves the sequencing tree, tracking state, and global objectives
4. **Initialize the new SCO**: Load the new SCO's local runtime data, then let it call `Initialize()`

#### What Gets Reset

When resetting with these options:
- SCO-local CMI and ADL data are cleared
- The API returns to the pre-initialize state for the next SCO
- Sequencing tracking and global objectives are preserved
- Sequencing callbacks configured through `sequencing.eventListeners` remain installed
- Runtime listeners registered with `api.on()` remain installed
- `cmi.total_time` starts at `PT0S`; load the incoming SCO's own saved total before `Initialize()` if it has prior runtime data

The options apply to one call only. With no options, `reset()` continues to clear runtime listeners and retain total time.

After Suspend All, whether the SCO or the LMS requested it, the same instance can resume the course.
Call `reset()`, then `processNavigationRequest("resumeAll")`, and load the suspended SCO's data before
it calls `Initialize()`. Shared objectives keep their values. You can also load the saved state into a
new API instance.

#### Recommended Implementation

```javascript
let hasDeliveredSco = false;

const eventListeners = {
  onActivityDelivery: async (activity) => {
    if (hasDeliveredSco) {
      // The prior SCO has terminated before subsequent delivery events.
      api.reset(undefined, { preserveListeners: true, resetTotalTime: true });
    }
    api.loadFromJSON(await loadScoData(activity.id));
    hasDeliveredSco = true;
    launchSco(activity.id);
  },
};
```

#### Alternative Approach: Multiple API Instances

Some LMS implementations maintain separate API instances for each SCO, but they must explicitly
share persisted sequencing state and global-objective snapshots between instances:

```javascript
// Create a new API instance for each SCO
const apis = {};

function getApiForSco(scoId) {
  if (!apis[scoId]) {
    apis[scoId] = new Scorm2004API({
      // ... settings ...
      sequencing,
      renderCommonCommitFields: true,
    });
  }
  return apis[scoId];
}
```

The single-instance `reset()` flow is usually simpler for a sequenced player.

### Important Notes

- The sequencing configuration must be provided when the API is initialized
- The API handles all sequencing logic internally based on the SCORM 2004 specification
- The LMS is responsible for actually launching/switching SCOs based on navigation events
- All navigation validation is handled by the API through `adl.nav.request_valid`
- Persist and restore the structured commit's `globalObjectives` snapshot across SCOs
- Persist the activity tracking tree through `sequencingStatePersistence`
- The API should be reset between SCO launches to ensure clean state

## Recent Enhancements (Sequencing)

- Per-target request validity:
  - The library computes per-target maps for `choice` and `jump` and emits `onNavigationValidityUpdate` with `{ continue, previous, choice, jump, hideLmsUi, auxiliaryResources }`.
  - A refused Continue before Start sends this event. So do `exitAll` and `suspendAll`. With no current SCO, `continue` and `previous` are both `false`. The `choice` and `jump` maps give `"true"` or `"false"` for each target. The UI directives and resources come from the course defaults.
  - The API stops taking navigation requests when `Terminate()` ends the session with `exitAll` or `abandonAll`. The same happens when a SCO ends the session by setting `cmi.exit` to `logout`. A final event reports every request as `false`. Calling `api.refreshNavigationValidity()` after that sends the same result.
  - Call `api.refreshNavigationValidity()` to populate a menu before Start. It recomputes validity, writes `adl.nav.request_valid.continue` and `.previous` where writable, and sends the event. Use the event for the target maps. The call does nothing without sequencing, or while a delivery is in progress. A successful delivery sends its own event.
  - Construction and state restore send no event. Neither does `reset()` without a delivered activity. `replaceWithAnotherScormAPI()` sends one. You can request a refresh after loading state or adding listeners.
  - `adl.nav.request_valid.choice.{target=ID}` is `true` when Choice can open the requested SCO or reach a deliverable SCO inside the requested cluster. It checks the path to that SCO and treats the current SCO as ended. It does not count status changes that ending the current SCO will cause, or a new selection or shuffle, so those can change the result. A stop rule, described below, is the exception. The `choice` map in the event payload gives the same answers. `forwardOnly` blocks only a backward Choice, so a forward Choice may pass siblings that are not completed.
  - `previous` is `true` when Previous would open an earlier activity. The search passes over skipped activities and climbs through the clusters. The value is `false` if the next earlier activity is disabled, cannot start another attempt, or is in a cluster with `flow` off. It is also `false` if the search would go back between the children of a `forwardOnly` cluster.
- New sequencing control:
  - `stopForwardTraversal` is honored when set (e.g., via a post-condition rule) to halt forward traversal through a cluster.
  - As a pre-condition rule action, `stopForwardTraversal` limits `choice` only. Learners cannot choose an activity past the stop. `continue` and `previous` ignore the rule.
  - A stop on the current SCO, or on a cluster around it, can depend on the status when the SCO ends. `adl.nav.request_valid.choice.{target=ID}` and the event payload count such a stop with the status that ending the SCO now would give. If a cluster shuffles its children (`randomizeChildren` with a `randomizationTiming` other than `never`) or selects some of them (a `selectCount` with a `selectionTiming` other than `never`), they use the current status instead. Opening a SCO sends two events. The first, sent during delivery, uses the current status. The second, sent when delivery finishes, counts the stop as described here and treats the new SCO as having reported nothing yet, even if the API still holds the previous SCO's data.
