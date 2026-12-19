---
sidebar_position: 1
title: "Settings Reference"
description: "Complete reference for all SCORM API configuration settings"
---

# Settings Reference

The APIs include several settings to customize the functionality of each API. Settings are passed when creating a new API instance.

## Basic Usage

```javascript
const settings = {
  autocommit: true,
  lmsCommitUrl: 'https://your-lms.com/api/scorm/commit',
  logLevel: 'DEBUG'
};

// SCORM 1.2
window.API = new Scorm12API(settings);

// SCORM 2004
window.API_1484_11 = new Scorm2004API(settings);
```

## Settings Table

### General Settings

| Setting | Default | Type | Description |
|---------|---------|------|-------------|
| `autocommit` | `false` | boolean | Determines whether the API schedules an autocommit to the LMS after setting a value. |
| `autocommitSeconds` | `10` | number | Number of seconds from the first change to the autocommit. Later changes don't restart the timer. |
| `sendFullCommit` | `true` | boolean | Determines whether the API sends the full CMI object as part of the commit, or if it only sends the fields that actually contain values. |
| `renderCommonCommitFields` | `false` | boolean | Emits a structured commit object with summary fields and `runtimeData`. SCORM 2004 structured commits also include the sequencing `globalObjectives` snapshot. |
| `selfReportSessionTime` | `false` | boolean | Measures elapsed time from `Initialize()` and uses it instead of relying on SCO-reported `session_time`. |
| `alwaysSendTotalTime` | `false` | boolean | Should the API always send `total_time` when committing to the LMS. |
| `accumulateSessionTimeOnTerminate` | `false` | boolean | After a successful SCORM 2004 Terminate, fold the completed session into `cmi.total_time` on the API instance. Enable when later reads or commits need the accumulated total. Forced on when sequencing is active. |
| `exitAllOnTimeOut` | `false` | boolean | When enabled, SCORM 2004 Terminate or LMS navigation with `cmi.exit` set to `"time-out"` ends the course session with Exit All, overriding any pending navigation request as required by RTE 4.2.8. It is off by default because courses that currently continue after a time-out would end. |

### HTTP/Network Settings

| Setting | Default | Type | Description |
|---------|---------|------|-------------|
| `lmsCommitUrl` | `false` | string \| false | The URL endpoint of the LMS where data should be sent upon commit. If no value is provided, modules will run as usual, but all method calls will be logged to the console. |
| `throttleCommits` | `false` | boolean | When enabled, throttles commit requests by delaying them 500ms, allowing rapid changes to be batched into a single commit. Only works when `useAsynchronousCommits=true`. Cannot be used with synchronous commits. |
| `useAsynchronousCommits` | `false` | boolean | Use async HTTP requests (legacy behavior). **Not SCORM compliant.** May cause data loss. Only use for specific legacy use cases. |
| `commitRequestDataType` | `'application/json;charset=UTF-8'` | string | This setting is provided in case your LMS expects a different content type or character set. |
| `fetchMode` | `'cors'` | string | The fetch mode to use when sending requests to the LMS. Options: `'cors'`, `'no-cors'`, `'same-origin'`, `'navigate'`. |
| `asyncModeBeaconBehavior` | `'never'` | string | In asynchronous mode, controls when to use Beacon instead of fetch: `'always'`, `'on-terminate'`, or `'never'`. Synchronous mode always uses Beacon for termination commits. |
| `xhrWithCredentials` | `false` | boolean | Sets the withCredentials flag on the request to the LMS. |
| `xhrHeaders` | `{}` | object | This allows setting of additional headers on the request to the LMS where the key should be the header name and the value is the value of the header you want to send. |
| `httpService` | `null` | IHttpService \| null | Advanced: Inject custom HTTP service implementation. Overrides `useAsynchronousCommits`. |
| `terminateCommitParam` | `undefined` | string | When set, the terminate-time commit's URL gets `?<name>=true` appended (or `&<name>=true` if `lmsCommitUrl` already has a query string), letting the server distinguish the final commit from heartbeat commits. Applies to normal terminate commits, sendBeacon terminate commits, and offline replays of a terminate commit. |
| `terminateCommitPayloadField` | `undefined` | string | When set, the terminate-time commit's payload gets `<name>: true` added (object formats) or `<name>=true` appended (`params` format). Independent of `terminateCommitParam`; either or both may be used. |
| `terminationCommitContentType` | `'text/plain;charset=UTF-8'` | string | Content type for Beacon termination commits. Use asynchronous fetch with `asyncModeBeaconBehavior: 'never'` for cross-origin JSON or custom authorization headers. |
| `includeCommitSequence` | `false` | boolean | When enabled, every commit payload includes a `commitSequence` field with a number that increases with each commit. Commits that are stored offline keep their number, so your server can spot commits that arrive out of order. Each new API object starts again at 1, so don't use the number alone to compare commits from different sessions. |

### Data Format Settings

| Setting | Default | Type | Description |
|---------|---------|------|-------------|
| `dataCommitFormat` | `'json'` | string | Format for sending data to the LMS. Options: `'json'`, `'flattened'`, `'params'`. See [Data Formats](./data-formats.md) for details. |
| `requestHandler` | function | function | A function to transform the commit object before sending it to `lmsCommitUrl`. Receives an optional second `CommitMetadata` argument (`{ isTerminateCommit, trigger, sequence }`); existing one-argument handlers keep working unchanged. By default it's the identity function (no transformation). |
| `responseHandler` | function | async function | Custom response handler for async fetch Response objects. Called when `useAsynchronousCommits=true`. The APIs expect the result from the LMS to be in the format: `{ "result": true, "errorCode": 0 }` (errorCode is optional). |
| `xhrResponseHandler` | function | function | Custom response handler for synchronous XMLHttpRequest responses. Called when `useAsynchronousCommits=false`. |

### Logging Settings

| Setting | Default | Type | Description |
|---------|---------|------|-------------|
| `logLevel` | `4` | number \| string | By default, the APIs only log error messages. Options: `1` or `'DEBUG'`, `2` or `'INFO'`, `3` or `'WARN'`, `4` or `'ERROR'`, `5` or `'NONE'`. |
| `uninitializedGetLogLevel` | `3` | number \| string | (SCORM 2004) Log level for error 403, which `GetValue` returns for an element that has no value yet. SCOs often cause it on purpose, for example by reading `cmi.suspend_data` to detect a resumed session. The default is WARN, so the default `logLevel` of ERROR hides it. Set it to `4` or `'ERROR'` to log these as errors. It does not change the error that the SCO gets. |
| `onLogMessage` | function | function | A function to be called whenever a message is logged. Defaults to `console.{error,warn,info,debug,log}`. |

### SCORM 1.2 Specific Settings

| Setting | Default | Type | Description |
|---------|---------|------|-------------|
| `mastery_override` | `true` | boolean | In normal mode, when `cmi.core.credit` is `credit`, the API can override `cmi.core.lesson_status` at finish, whether the SCO or the host set it. If both scores are present, it sets `passed` when `cmi.core.score.raw` meets or exceeds `cmi.student_data.mastery_score` and `failed` otherwise. If the SCO reports no status and `lesson_status` remains `not attempted`, the API also compares the scores with `mastery_override: false`. |
| `score_overrides_status` | `false` | boolean | When enabled, `LMSFinish` can override `cmi.core.lesson_status`, whatever its value is. This requires normal mode, `cmi.core.credit` set to `credit`, and both scores. The result is `passed` if the raw score meets or exceeds the mastery score, otherwise `failed`. |
| `autoCompleteLessonStatus` | `false` | boolean | At `LMSFinish`, if the SCO reports no status and `lesson_status` is still `not attempted`, use `completed` when true or `incomplete` when false. This includes suspended attempts. Browse mode and `no-credit` skip this rule. A mastery result takes precedence. |

### SCORM 2004 Specific Settings

| Setting | Default | Type | Description |
|---------|---------|------|-------------|
| `autoProgress` | `false` | boolean | Fire `SequenceNext` after a successful `Terminate` if the content made no navigation request. It has no effect when you configure an activity tree. In SCORM 1.2, it fires after a successful `LMSFinish` if `nav.event` is empty. |
| `allowDynamicSharedDataStores` | `true` | boolean | SCORM 2004 only. By default, `SetValue` can append an `adl.data.n.store` entry at `_count` and logs a warning when it does. With an activity tree, other activities cannot read the entry. Without one, it stays in `adl.data` after `reset()` and the next SCO can read it. Set this to `false` to reject creation with error 351. Configured stores remain writable according to their maps. The default will become `false` in the next major version. |
| `scoItemIds` | `[]` | string[] | A list of valid SCO IDs to be used for choice/jump sequence validation. If a `sequencing` configuration is provided with an activity tree, this list will be automatically populated with all activity IDs from the tree. |
| `scoItemIdValidator` | `false` | false \| function | A function to be called during choice/jump sequence checks to determine if a SCO ID is valid. Could be used to call an API to check validity. |
| `globalObjectiveIds` | `[]` | string[] | Host-defined objective IDs exposed directly as global CMI rows. Manifest `<imsss:mapInfo>` targets are discovered from the activity tree and should not be duplicated here. |
| `sequencing` | `undefined` | SequencingSettings | Configuration for SCORM 2004 sequencing, including activity tree, sequencing rules, sequencing controls, and rollup rules. **This data must be extracted by the LMS from the package's imsmanifest.xml file.** See the [Sequencing Configuration documentation](../advanced/sequencing.md) for details on the required format and LMS integration requirements. |
| `sequencingStatePersistence` | `undefined` | SequencingStatePersistenceConfig | Callbacks and options for activity tracking state. Set `autoLoadOnInitialize: false` when the LMS explicitly awaits a preload before initial delivery. |

### Offline Support Settings

| Setting | Default | Type | Description |
|---------|---------|------|-------------|
| `enableOfflineSupport` | `false` | boolean | Enable offline support for storing and syncing data when offline. |
| `courseId` | `undefined` | string | Unique identifier for the course (required when offline support is enabled). |
| `syncOnInitialize` | `true` | boolean | Attempt to sync data when initializing API. |
| `syncOnTerminate` | `true` | boolean | Attempt to sync data when terminating API. |
| `maxSyncAttempts` | `5` | number | Maximum number of attempts to sync an item. |

## Setting Examples

### TypeScript Usage

```typescript
import { Scorm2004API, Settings } from 'scorm-again';

// Create an instance with typed settings
const settings: Settings = {
  autocommit: true,
  logLevel: 'DEBUG',
  lmsCommitUrl: 'https://your-lms.com/api/commit'
};

const api = new Scorm2004API(settings);
```

### Minimal Configuration

```javascript
// Run without LMS - all calls logged to console
const api = new Scorm12API({
  logLevel: 'DEBUG'
});
```

### Production Configuration

```javascript
const api = new Scorm2004API({
  lmsCommitUrl: 'https://your-lms.com/api/scorm/commit',
  autocommit: true,
  autocommitSeconds: 30,
  sendFullCommit: false,
  logLevel: 'ERROR',
  xhrHeaders: {
    'Authorization': 'Bearer YOUR_TOKEN'
  }
});
```

### Offline Support Configuration

```javascript
const api = new Scorm12API({
  lmsCommitUrl: 'https://your-lms.com/api/scorm/commit',
  autocommit: true,
  enableOfflineSupport: true,
  courseId: 'COURSE-12345',
  syncOnInitialize: true,
  syncOnTerminate: true,
  maxSyncAttempts: 5
});
```

### SCORM 2004 with Sequencing

```javascript
const api = new Scorm2004API({
  lmsCommitUrl: 'https://your-lms.com/api/scorm/commit',
  selfReportSessionTime: true,
  renderCommonCommitFields: true,
  sequencing: {
    autoRollupOnCMIChange: false,
    activityTree: {
      id: 'root',
      title: 'Course',
      children: [
        {
          id: 'module1',
          title: 'Module 1',
          children: [
            { id: 'lesson1', title: 'Lesson 1' },
            { id: 'lesson2', title: 'Lesson 2' }
          ]
        }
      ]
    }
  }
});
```

## Related Documentation

- [Data Formats](./data-formats.md) - Details on data commit formats
- [Event Listeners](./event-listeners.md) - Event system documentation
- [Sequencing Configuration](../advanced/sequencing.md) - SCORM 2004 sequencing setup
