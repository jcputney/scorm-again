---
sidebar_position: 6
title: LMS Data Requirements
description: What data your LMS must store and provide for each SCORM scenario
---

# LMS Data Requirements Quick Reference

A condensed reference for what data your LMS must store and provide for each SCORM scenario.

---

## SCORM 1.2

Hosts must load `cmi.core.credit` as `no-credit` to protect an earlier result. It defaults to blank.
A loaded `passed`, `failed`, `completed` or `browsed` preserves the lesson status and the whole score
on every commit and in the model after a successful finish. If the host omits the score, raw and
minimum stay blank and maximum defaults to `100`.

### Data the LMS Provides at Launch

```
Required at every launch:
├── cmi.core.student_id          ← Learner ID from your system
├── cmi.core.student_name        ← Format: "Last, First"
├── cmi.core.lesson_mode         ← "normal" | "browse" | "review"
├── cmi.core.credit              ← "credit" | "no-credit"
└── cmi.core.entry               ← "ab-initio" | "resume"

From previous attempt (if resuming):
├── cmi.core.lesson_status       ← "not attempted" | "incomplete" | "completed" | "passed" | "failed" | "browsed"
├── cmi.core.lesson_location     ← Bookmark string (max 255 chars)
├── cmi.core.total_time          ← Format: HHHH:MM:SS.SS
├── cmi.core.score.raw           ← Number as string (0-100 range)
├── cmi.core.score.min           ← Number as string (0-100 range)
├── cmi.core.score.max           ← Number as string (0-100 range)
├── cmi.suspend_data             ← State data (max 64000 UTF-16 code units)
├── cmi.comments                 ← Learner feedback (max 4096 chars)
├── cmi.objectives.*             ← Previous objective data
└── cmi.student_preference.*     ← audio (-1 to 100), language, speed (-100 to 100), text (-1 to 1)

From manifest (read-only, set once):
├── cmi.launch_data              ← <adlcp:datafromlms> content
├── cmi.comments_from_lms        ← Read-only LMS comments (max 4096 chars)
├── cmi.student_data.mastery_score     ← Score threshold for "passed" (0-100)
├── cmi.student_data.max_time_allowed  ← Time limit (HHHH:MM:SS.SS)
└── cmi.student_data.time_limit_action ← "exit,message" | "exit,no message" | "continue,message" | "continue,no message" (default)
```

**Important Notes:**
- All scores must be 0-100 range per SCORM 1.2 specification
- Exit values: `""` (empty), `"suspend"`, `"logout"`, `"time-out"`
- `session_time` is calculated by the library - only persist `total_time`
- A blank `cmi.core.session_time` is accepted and keeps the session time already recorded
- `cmi.interactions.n.weighting` accepts a decimal with at least one digit and up to 10 integer digits (SCORM 1.2 sets no range), or `""`
- `cmi.interactions.n.result` accepts `correct`, `wrong`, `unanticipated`, `neutral`, a decimal with at least one digit and up to 10 integer digits (a minus sign is allowed), or `""`; `incorrect` is stored as `wrong`

### Data the LMS Receives (Commit)

```
From commit endpoint, extract and store:
├── cmi.core.lesson_status       → Status tracking
├── cmi.core.lesson_location     → Bookmark for resume
├── cmi.core.score.*             → Score data (raw, min, max)
├── cmi.core.session_time        → Add to total_time (don't persist directly)
├── cmi.core.exit                → Determines next entry mode
├── cmi.suspend_data             → State for resume
├── cmi.comments                 → Learner feedback
├── cmi.objectives.*             → Per-objective tracking
├── cmi.interactions.*           → Question/response data
└── cmi.student_preference.*     → Learner preferences
```

### Minimum Storage Schema (SCORM 1.2)

```
ScoAttemptState:
├── scoId: string
├── learnerId: string
├── lessonStatus: string
├── location: string (max 255)
├── suspendData: string (max 64000 UTF-16 code units)
├── comments: string (max 4096)
├── scoreRaw: number | null (0-100)
├── scoreMin: number | null (0-100)
├── scoreMax: number | null (0-100)
├── totalTimeSeconds: number
├── exitMode: string ("" | "suspend" | "logout" | "time-out")
├── objectives: JSON/structured data
├── interactions: JSON/structured data (optional)
├── learnerPreferences: { audio, language, speed, text }
└── lastUpdated: timestamp
```

---

## SCORM 2004

Load `cmi.credit` as `no-credit` to keep a loaded `completed` status in commits. A loaded `passed`,
`failed` or any score field also protects success and the scaled, raw, minimum and maximum scores.
The model and sequencing still use the SCO's values. Common fields still report the root activity's
result in sequenced courses. Until the root activity has a score, the common score is the protected
score, or the SCO's score if you loaded no success status or score.

### Data the LMS Provides at Launch

```
Required at every launch:
├── cmi.learner_id               ← Learner ID from your system
├── cmi.learner_name             ← Any name format (LangString)
├── cmi.mode                     ← "normal" | "browse" | "review"
├── cmi.credit                   ← "credit" | "no-credit"
└── cmi.entry                    ← "ab-initio" | "resume" | "" (empty for review)

From previous attempt (if resuming):
├── cmi.completion_status        ← "unknown" | "not attempted" | "incomplete" | "completed"
├── cmi.success_status           ← "unknown" | "passed" | "failed"
├── cmi.location                 ← Bookmark (SPM 1000 chars)
├── cmi.suspend_data             ← State data (SPM 64000 chars)
├── cmi.total_time               ← ISO 8601 Duration (PTnHnMnS)
├── cmi.progress_measure         ← 0.0 to 1.0
├── cmi.score.scaled             ← -1.0 to 1.0
├── cmi.score.raw                ← Number
├── cmi.score.min                ← Number
├── cmi.score.max                ← Number
├── cmi.objectives.*             ← All objective data (ID is immutable once set)
├── cmi.interactions.*           ← All interaction data (optional)
├── cmi.comments_from_learner.*  ← Learner comments array
└── cmi.learner_preference.*     ← See defaults below

From manifest (read-only, set once):
├── cmi.launch_data              ← <adlcp:dataFromLMS> content
├── cmi.max_time_allowed         ← ISO 8601 Duration
├── cmi.time_limit_action        ← Action on time exceeded
├── cmi.comments_from_lms.*      ← Read-only LMS comments array
├── cmi.completion_threshold     ← 0.0-1.0, triggers auto-completion
└── cmi.scaled_passing_score     ← -1.0 to 1.0, triggers auto-pass/fail
```

### Learner Preference Defaults (SCORM 2004)

```javascript
{
  audio_level: "1",         // 0.0+ (default: 1.0)
  audio_captioning: "0",    // -1 = no preference, 0 = off, 1 = on (default: 0)
  delivery_speed: "1",      // 0.0+ (default: 1.0)
  language: ""              // ISO language code (default: "")
}
```

### Auto-Evaluation Behavior

**Important:** SCORM 2004 auto-evaluates status based on thresholds:

| Threshold Set | Condition | Result |
|---------------|-----------|--------|
| `completion_threshold` | `progress_measure >= threshold` | `completion_status = "completed"` |
| `completion_threshold` | `progress_measure < threshold` | `completion_status = "incomplete"` |
| `scaled_passing_score` | `score.scaled >= threshold` | `success_status = "passed"` |
| `scaled_passing_score` | `score.scaled < threshold` | `success_status = "failed"` |

The commit data will contain these auto-evaluated values.

### Data the LMS Receives (Commit)

```
From commit endpoint, extract and store:
├── cmi.completion_status        → Completion tracking (may be auto-evaluated)
├── cmi.success_status           → Pass/fail tracking (may be auto-evaluated)
├── cmi.location                 → Bookmark for resume
├── cmi.suspend_data             → State for resume
├── cmi.progress_measure         → Progress (0.0-1.0)
├── cmi.score.*                  → All score fields
├── cmi.session_time             → Add to total_time (ISO 8601)
├── cmi.exit                     → Determines next entry mode
├── cmi.objectives.*             → Per-objective tracking
├── cmi.interactions.*           → Question/response data
├── cmi.comments_from_learner.*  → Learner comments array
└── cmi.learner_preference.*     → Preferences

For sequenced courses using renderCommonCommitFields: true, also extract:
└── globalObjectives             → Registration-scoped sequencing objective snapshot
```

`adl.nav.request` is processed by scorm-again when the SCO calls `Terminate()`; it is not a
separate field in the structured commit object. A normal `Commit()` checkpoints runtime data but
does not end the activity attempt or execute the navigation request.

### ADL Navigation Requests

```
adl.nav.request values:
├── "continue"                   → Move to next activity
├── "previous"                   → Move to previous activity
├── "{target=<id>}choice"        → Navigate to specific activity
├── "exit"                       → Exit current activity
├── "exitAll"                    → Exit all, end session
├── "abandon"                    → Abandon current activity
├── "abandonAll"                 → Abandon all activities
├── "suspendAll"                 → Suspend all activities
├── "jump"                       → Jump navigation (4th edition)
└── "_none_"                     → No navigation request
```

### Minimum Storage Schema (SCORM 2004)

```
ScoAttemptState:
├── scoId: string
├── learnerId: string
├── completionStatus: string
├── successStatus: string
├── location: string (SPM 1000)
├── suspendData: string (SPM 64000)
├── progressMeasure: number | null (0.0-1.0)
├── scoreScaled: number | null (-1.0 to 1.0)
├── scoreRaw: number | null
├── scoreMin: number | null
├── scoreMax: number | null
├── totalTimeSeconds: number
├── exitMode: string ("" | "suspend" | "logout" | "time-out" | "normal")
├── objectives: JSON/structured data
├── interactions: JSON/structured data
├── commentsFromLearner: JSON/structured data
├── learnerPreferences: JSON/structured data
└── lastUpdated: timestamp
```

### Additional Storage for Sequenced Courses

```
GlobalObjectiveState (per course attempt):
├── objectiveId: string
├── successStatus: string | null
├── completionStatus: string | null
├── progressMeasure: number | null
├── scoreScaled: number | null
├── scoreRaw: number | null
├── scoreMin: number | null
├── scoreMax: number | null
└── lastUpdated: timestamp

SequencingState (per course attempt):
├── currentActivityId: string | null
├── suspendedActivityId: string | null
├── serializedState: string (from library)
└── activityStates: [per-activity tracking]
```

---

## Entry Mode Decision

```
                    ┌──────────────────────────────┐
                    │   Is there previous state?   │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────┴───────────────┐
                    ▼                              ▼
               No previous                    Has previous
                    │                              │
                    ▼                              ▼
            entry = "ab-initio"        ┌───────────────────────┐
                                       │ Was exit = "suspend"? │
                                       └───────────┬───────────┘
                                                   │
                                    ┌──────────────┴──────────────┐
                                    ▼                             ▼
                                   Yes                           No
                                    │                             │
                                    ▼                             ▼
                            entry = "resume"            entry = "ab-initio"
                                                        (or "" for SCORM 2004 review)
```

---

## Time Format Reference

### SCORM 1.2
- Format: `HHHH:MM:SS.SS`
- Example: `0001:30:45.50` = 1 hour, 30 minutes, 45.5 seconds
- Range: 0000:00:00.00 to 9999:99:99.99
- Values built from a number of seconds are rounded to hundredths first, so a fraction carries into the seconds (`30.999` s gives `00:00:31`, `59.996` s gives `00:01:00`); the result does not depend on the local time zone.

### SCORM 2004
- Format: ISO 8601 Duration
- Example: `PT1H30M45.5S` = 1 hour, 30 minutes, 45.5 seconds
- Components: P[n]Y[n]M[n]DT[n]H[n]M[n]S

---

## Commit Object Structure

```typescript
interface CommitObject {
  // Summary fields (when renderCommonCommitFields: true)
  successStatus: "passed" | "failed" | "unknown";
  completionStatus: "completed" | "incomplete" | "not attempted" | "unknown";
  totalTimeSeconds: number;

  // Score summary
  score?: {
    raw?: number;
    min?: number;
    max?: number;
    scaled?: number;  // SCORM 2004 only
  };

  // Full runtime data tree
  runtimeData: {
    cmi: { /* all CMI data */ };
  };

  // SCORM 2004 sequencing state (when renderCommonCommitFields: true)
  globalObjectives?: Record<string, GlobalObjectiveMapEntry>;

  // Optional metadata (when autoPopulateCommitMetadata: true)
  courseId?: string;
  scoId?: string;
  learnerId?: string;
  learnerName?: string;
  activityId?: string;
  commitSequence?: number; // when includeCommitSequence: true
}
```

### Commit Data Formats

| Format | Setting | Content-Type | Example |
|--------|---------|--------------|---------|
| JSON | `"json"` | `application/json` | `{"cmi":{"completion_status":"completed"}}` |
| Flattened | `"flattened"` | `application/json` | `{"cmi.completion_status":"completed"}` |
| Params | `"params"` | `application/x-www-form-urlencoded` | `cmi.completion_status=completed` |

---

## Multi-SCO State Tracking

### Per-Course Storage
```
CourseRegistration:
├── courseId
├── learnerId
├── currentScoId              ← Which SCO is active/last
├── overallStatus             ← Rolled-up status
├── overallScore              ← Calculated from SCO scores
├── totalTimeSeconds          ← Sum of all SCO times
└── scoStates[]               ← Array of ScoAttemptState
```

### Rollup Calculation Example
```javascript
// Completion: All SCOs must be completed
const allCompleted = scoStates.every(s =>
  ['completed', 'passed'].includes(s.status)
);

// Score: Average of SCO scores
const avgScore = scoStates
  .filter(s => s.scoreRaw != null)
  .reduce((sum, s) => sum + s.scoreRaw, 0) / scoStates.length;

// Status: Derive from completion and scores
let overallStatus = 'in_progress';
if (allCompleted) {
  overallStatus = avgScore >= passingScore ? 'passed' : 'completed';
}
```

---

## Common Settings Reference

### SCORM 1.2

```javascript
new Scorm12API({
  // Required
  lmsCommitUrl: "/api/scorm/commit",

  // Auto-commit
  autocommit: true,
  autocommitSeconds: 60,

  // Behavior
  mastery_override: true,              // Compare scores in normal mode for credit
  score_overrides_status: false,       // Compare scores even with mastery_override off
  autoCompleteLessonStatus: true,      // Complete attempts still "not attempted" at finish, including suspend

  // Multi-SCO
  globalStudentPreferences: true,      // Share prefs across SCOs

  // HTTP options
  xhrHeaders: { "X-Custom": "value" },
  xhrWithCredentials: false,

  // Logging
  logLevel: 4,                         // 1=DEBUG, 4=ERROR, 5=NONE
});
```

### SCORM 2004

```javascript
new Scorm2004API({
  // Required
  lmsCommitUrl: "/api/scorm/commit",

  // Auto-commit
  autocommit: true,
  autocommitSeconds: 60,

  // Behavior
  autoProgress: false,                 // Auto-progress on completion
  selfReportSessionTime: true,         // Measure time in the API instead of trusting SCO data

  // Beacon behavior
  useAsynchronousCommits: true,
  asyncModeBeaconBehavior: "on-terminate", // "always" | "on-terminate" | "never"

  // Commit metadata
  renderCommonCommitFields: true,      // Includes globalObjectives for sequenced courses
  autoPopulateCommitMetadata: true,
  courseId: "course-123",
  scoId: "sco-456",

  // Navigation validation
  scoItemIds: ["sco1", "sco2"],        // Valid navigation targets
  // Optional host-defined global rows. Manifest mapInfo targets come from the tree.
  globalObjectiveIds: ["host-global-obj"],

  // Sequencing (for sequenced courses)
  sequencing: {
    activityTree: {...},
    autoRollupOnCMIChange: false,       // Transfer SCO data when the attempt ends
    eventListeners: {
      onActivityDelivery: (activity) => launchContent(activity),
      onNavigationValidityUpdate: (data) => updateNavUI(data),
      onRollupComplete: (activity) => updateStatus(activity)
    }
  }
});
```

---

## Endpoint Response Format

### Success
```json
{ "result": "true" }
```

### Failure
```json
{
  "result": "false",
  "errorCode": 391,
  "errorMessage": "Optional description"
}
```

**Note:** HTTP status should still be 200. The `result` field indicates success/failure.

### Beacon Requests

On `Terminate()`/`LMSFinish()`:
- Synchronous mode (the default) uses `navigator.sendBeacon()` for the termination commit
- Asynchronous mode follows `asyncModeBeaconBehavior`; its default, `"never"`, uses `fetch()`
- Beacon delivery is fire-and-forget and survives page close; make the endpoint idempotent

---

## Complete Settings Reference

### Core Settings

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `lmsCommitUrl` | `string \| boolean` | `false` | URL for commit endpoint. Set to `false` to disable commits. |
| `autocommit` | `boolean` | `false` | Automatically commit after SetValue calls |
| `autocommitSeconds` | `number` | `10` | Seconds from the first change to the auto-commit. Later changes don't restart the timer. |
| `sendFullCommit` | `boolean` | `true` | Send all CMI data on commit vs only changed values |
| `dataCommitFormat` | `string` | `"json"` | Format: `"json"`, `"flattened"`, or `"params"` |
| `commitRequestDataType` | `string` | `"application/json;charset=UTF-8"` | Content-Type header for commits |
| `autoProgress` | `boolean` | `false` | Fire `SequenceNext` after termination if the content made no navigation request. No effect with an activity tree. |
| `logLevel` | `LogLevel` | `4` (ERROR) | Logging verbosity: 1=DEBUG, 2=INFO, 3=WARN, 4=ERROR, 5=NONE |

### HTTP Settings

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `xhrHeaders` | `object` | `{}` | Custom headers for XHR requests |
| `xhrWithCredentials` | `boolean` | `false` | Include cookies in cross-origin requests |
| `fetchMode` | `string` | `"cors"` | Fetch mode: `"cors"`, `"no-cors"`, `"same-origin"`, `"navigate"` |
| `asyncModeBeaconBehavior` | `string` | `"never"` | In asynchronous mode, use sendBeacon: `"always"`, `"on-terminate"`, or `"never"` |
| `useAsynchronousCommits` | `boolean` | `false` | Use async HTTP (not SCORM-compliant) |
| `throttleCommits` | `boolean` | `false` | Throttle rapid commits (only with async) |
| `httpService` | `IHttpService \| null` | `null` | Custom HTTP service implementation |

### Request/Response Handlers

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `requestHandler` | `function` | identity | Transform commit data before sending |
| `responseHandler` | `function` | JSON parser | Handle fetch Response objects |
| `xhrResponseHandler` | `function` | JSON parser | Handle XHR responses |
| `onLogMessage` | `function` | console methods | Custom log handler |

### Status Calculation Settings

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `mastery_override` | `boolean` | `true` | SCORM 1.2 only. In normal mode, when `cmi.core.credit` is `credit`, the API can override `cmi.core.lesson_status` at finish, whether the SCO or the host set it. If both scores are present, it sets `passed` when `cmi.core.score.raw` meets or exceeds `cmi.student_data.mastery_score` and `failed` otherwise. If the SCO reports no status and `lesson_status` remains `not attempted`, the API also compares the scores with `mastery_override: false`. |
| `score_overrides_status` | `boolean` | `false` | SCORM 1.2 only. When enabled, `LMSFinish` can override `cmi.core.lesson_status`, whatever its value is. This requires normal mode, `cmi.core.credit` set to `credit`, and both scores. The result is `passed` if the raw score meets or exceeds the mastery score, otherwise `failed`. |
| `autoCompleteLessonStatus` | `boolean` | `false` | At `LMSFinish`, if the SCO reports no status and `lesson_status` is still `not attempted`, use `completed` when true or `incomplete` when false. This includes suspended attempts. Browse mode and `no-credit` skip this rule. A mastery result takes precedence. |
| `selfReportSessionTime` | `boolean` | `false` | Measure elapsed time from `Initialize()` and use it instead of relying on SCO-reported `session_time` |
| `alwaysSendTotalTime` | `boolean` | `false` | Always include total_time in commits |

### Offline Support Settings

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `enableOfflineSupport` | `boolean` | `false` | Enable offline data storage |
| `courseId` | `string` | `""` | Course identifier for offline storage |
| `syncOnInitialize` | `boolean` | `true` | Sync offline data on Initialize |
| `syncOnTerminate` | `boolean` | `true` | Sync offline data on Terminate |
| `maxSyncAttempts` | `number` | `5` | Maximum sync retry attempts |

### Multi-SCO Settings

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `scoId` | `string` | `""` | SCO identifier for multi-SCO courses |
| `scoItemIds` | `string[]` | `[]` | Valid SCO item IDs for navigation validation |
| `scoItemIdValidator` | `function \| false` | `false` | Custom SCO ID validator, or `false` to disable |
| `globalObjectiveIds` | `string[]` | `[]` | Host-defined global rows; manifest mapInfo targets come from the activity tree |
| `globalStudentPreferences` | `boolean` | `false` | Share learner preferences across SCOs |

### Commit Metadata Settings

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `renderCommonCommitFields` | `boolean` | `false` | Emit the structured commit object; SCORM 2004 commits then include `globalObjectives` |
| `autoPopulateCommitMetadata` | `boolean` | `false` | Add courseId, scoId, learnerId, learnerName, and activityId to structured commits |

### Sequencing Settings (SCORM 2004)

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `sequencing` | `SequencingSettings` | `undefined` | Full sequencing configuration object |
| `sequencingStatePersistence` | `object` | `undefined` | State persistence callbacks and options |

#### Sequencing State Persistence Config

```javascript
{
  persistence: {
    saveState: async (stateData, metadata) => { /* save to DB */ return true; },
    loadState: async (metadata) => { /* load from DB */ return stateString; },
    clearState: async (metadata) => { /* delete from DB */ return true; }
  },
  autoLoadOnInitialize: true, // Set false when the LMS explicitly awaits a preload
  autoSaveOn: "commit",    // "commit" | "setValue" | "navigate" | "never"
  compress: true,          // Compress state data
  maxStateSize: 51200,     // Max 50KB
  stateVersion: "1.0",     // Version for compatibility
  debugPersistence: false  // Log persistence operations
}
```

For deterministic initial delivery, set `autoLoadOnInitialize: false`, call and await
`loadSequencingState(metadata)`, and restore the last structured commit's `globalObjectives` with
`restoreGlobalObjectiveSnapshot(snapshot)` before starting or resuming sequencing. `autoSaveOn`
defaults to `"commit"` and includes termination commits; `"navigate"` saves the post-navigation
state after either direct LMS navigation or content-driven `Terminate()` navigation. Check the
result of `loadSequencingState()`: it resolves `false` when the saved sequencing state was not restored
(see [the sequencing guide](/docs/lms-integration/sequencing-integration) for the cases).

---

## Interaction Response Formats

Each interaction type has specific format requirements for `learner_response` and `correct_responses`.

### Format Reference

| Type | learner_response Example | correct_responses Example | Notes |
|------|-------------------------|--------------------------|-------|
| `true-false` | `"true"` or `"false"` | `"true"` | Single response only |
| `choice` | `"a[,]b[,]c"` | `"a[,]b"` | Delimiter: `[,]` |
| `fill-in` | `"answer text"` | `"{case_matters=false}answer"` | Optional case flag |
| `long-fill-in` | `"long answer..."` | `"{case_matters=false}expected"` | Same as fill-in |
| `matching` | `"a[.]1[,]b[.]2"` | `"a[.]1[,]b[.]2"` | Source[.]target pairs |
| `performance` | `"step1[,]step2"` | `"step1[.]result[,]..."` | Step[.]result pairs |
| `sequencing` | `"a[,]b[,]c"` | `"a[,]b[,]c"` | Order matters |
| `likert` | `"strongly_agree"` | `"strongly_agree"` | Single value |
| `numeric` | `"42.5"` | `"40[:]50"` | Range with `[:]` |
| `other` | any string | any string | No validation |

### Delimiters

| Delimiter | Usage |
|-----------|-------|
| `[,]` | Separate multiple items |
| `[.]` | Separate pairs (matching, performance) |
| `[:]` | Define ranges (numeric) |
| `{case_matters=true}` | Case-sensitive matching |
| `{order_matters=true}` | Order-sensitive matching |

---

## Objectives Constraints

### Initialization Order

**Critical:** Set the `id` property BEFORE any other objective properties.

```javascript
// CORRECT
api.SetValue("cmi.objectives.0.id", "obj_1");
api.SetValue("cmi.objectives.0.score.raw", "85");

// WRONG - will cause Error 408
api.SetValue("cmi.objectives.0.score.raw", "85");  // Error! ID not set
api.SetValue("cmi.objectives.0.id", "obj_1");
```

### Sequential Indexing

Create objectives in order, starting at 0. Both editions require digits only in collection indexes.
Leading zeros are allowed. For example, `00` selects entry 0. The API rejects `+0`, `-1`, `0x` and indexes with spaces.

```javascript
// CORRECT
api.SetValue("cmi.objectives.0.id", "obj_1");
api.SetValue("cmi.objectives.1.id", "obj_2");

// WRONG - index 2 without index 1
api.SetValue("cmi.objectives.0.id", "obj_1");
api.SetValue("cmi.objectives.2.id", "obj_3");  // Error!
```

### Status Vocabulary

Valid values for `cmi.objectives.n.success_status`:
- `"passed"`
- `"failed"`
- `"unknown"`

Valid values for `cmi.objectives.n.completion_status`:
- `"completed"`
- `"incomplete"`
- `"not attempted"`
- `"unknown"`

### SCORM 1.2 Objective Status

Valid values for `cmi.objectives.n.status`:
- `"passed"`
- `"completed"`
- `"failed"`
- `"incomplete"`
- `"browsed"`
- `"not attempted"`

---

## Field Size Limits

scorm-again is intentionally lenient with field sizes. These are the **actual enforced limits**. The library counts UTF-16 code units, like the `length` of a JavaScript string, so most emoji count as two:

| Field | Spec size | scorm-again Limit | Notes |
|-------|-----------|-------------------|-------|
| `cmi.suspend_data` | 4096 (1.2) / 64000 (2004) | 64000 (1.2) / No cap (2004) | |
| `cmi.core.lesson_location` (1.2) / `cmi.location` (2004) | 255 (1.2) / 1000 (2004) | 255 (1.2) / No cap (2004) | |
| `cmi.comments` (1.2) | 4096 | 4096 | Each `LMSSetValue` appends; the limit applies to the combined text |
| `cmi.objectives.n.id` | 255 (1.2) / 4000 (2004) | 255 (1.2) / 4000 (2004) | For a 2004 URN, the 4000 characters start after `urn:<namespace>:` |
| `cmi.interactions.n.id` | 255 (1.2) / 4000 (2004) | 255 (1.2) / 4000 (2004) | Same as for objectives |

**SCORM 2004:** The smallest permitted maximum (SPM) specifies the minimum capacity an LMS must support. Allow for longer bookmarks, suspend data, shared data, comments and comment locations. Interaction responses can also contain longer strings and more list items. Check fixed column sizes before upgrading.

---

## Time Format Reference

### SCORM 1.2 Time Format (CMITimespan)

Format: `HHHH:MM:SS.SS`

```
0000:00:00.00  - Zero time
0001:30:00.00  - 1 hour 30 minutes
0000:05:30.50  - 5 minutes 30.5 seconds
```

### SCORM 2004 Time Format (ISO 8601 Duration)

Format: `P[yY][mM][dD]T[hH][mM][sS]`

```
PT0S           - Zero time
PT1H30M        - 1 hour 30 minutes
PT5M30.5S      - 5 minutes 30.5 seconds
P1DT2H         - 1 day 2 hours
```

### Conversion

scorm-again handles conversion internally. For commit data:
- `totalTimeSeconds` is always provided as a number (total seconds)
- Original format preserved in `cmi.total_time` / `cmi.core.total_time`
