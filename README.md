# scorm-again

A modern, fully tested JavaScript runtime for SCORM 1.2 and SCORM 2004.

[![Github Actions](https://img.shields.io/github/actions/workflow/status/jcputney/scorm-again/main.yml?style=for-the-badge "Build Status")](https://github.com/jcputney/scorm-again/actions)
[![Codecov](https://img.shields.io/codecov/c/github/jcputney/scorm-again?style=for-the-badge "Code Coverage")](https://codecov.io/gh/jcputney/scorm-again)
![jsDelivr hits (npm)](https://img.shields.io/jsdelivr/npm/hy/scorm-again?style=for-the-badge&label=jsDelivr%20Downloads)
![NPM Downloads](https://img.shields.io/npm/dy/scorm-again?style=for-the-badge&label=npm%20Downloads)
![npm bundle size](https://img.shields.io/bundlephobia/min/scorm-again?style=for-the-badge)
[![npm](https://img.shields.io/npm/v/scorm-again?color=%2344cc11&style=for-the-badge)](https://www.npmjs.com/package/scorm-again)
![GitHub License](https://img.shields.io/github/license/jcputney/scorm-again?style=for-the-badge)
[![donate](https://img.shields.io/badge/paypal-donate-success?style=for-the-badge)](https://www.paypal.com/cgi-bin/webscr?cmd=_s-xclick&hosted_button_id=NF5MPZJAV26LE)

SCORM content looks for a JavaScript API in the page that launches it. scorm-again is that API. Add it to your LMS or course player, and it validates what the content reports, keeps the learner's data, and sends that data to a URL you choose.

It works with any LMS. If you don't set a URL, it sends nothing, so you can also run content without a server.

**[Install](#install)** · **[Quick start](#quick-start)** · **[Settings](#available-settings)** · **[Full documentation](https://jcputney.github.io/scorm-again/docs/getting-started/introduction)** · **[Upgrading](#upgrading)**

## What it does

- Implements the SCORM 1.2 and SCORM 2004 run-time APIs and data models, with the error codes from the specifications.
- Commits synchronously by default, so the content learns whether the LMS really saved its data.
- Runs SCORM 2004 sequencing and navigation: activity trees, sequencing rules, rollup and global objectives.
- Works across frames, so content can run in a sandboxed or cross-origin iframe.
- Stores commits while the learner is offline and sends them later.
- Reports every API call through event listeners, which you can use to build a player UI.
- Includes TypeScript types.

It supports SCORM only. AICC, xAPI and cmi5 are not supported, although xAPI and cmi5 may come later.

It is not an LMS, and it does not upload, check or unpack SCORM packages. To read a package's manifest in Java, see [elearning-module-parser](https://github.com/jcputney/elearning-module-parser), which I also maintain.

## Install

```sh
npm install scorm-again
```

Import only what you need. This helps most with SCORM 1.2, whose build is far smaller than the full library:

| Import | Contains |
|---|---|
| `scorm-again/scorm12` | `Scorm12API` |
| `scorm-again/scorm2004` | `Scorm2004API` |
| `scorm-again` | Both APIs and the cross-frame classes |
| `scorm-again/cross-frame-lms` | `CrossFrameLMS`, for the page that hosts the content |
| `scorm-again/cross-frame-api` | `CrossFrameAPI`, for the content's frame |

Add `/min` to any of these paths for the minified build, for example `scorm-again/scorm12/min`. `require()` works with the same paths.

Two helpers for LMS players have their own paths, with no `/min` build: `scorm-again/utilities/scorm12-lms-helpers` for [SCORM 1.2 multi-SCO courses](https://jcputney.github.io/scorm-again/docs/lms-integration/multi-sco-support) and `scorm-again/utilities/PlayerEventAdapter` for [player UI callbacks](https://jcputney.github.io/scorm-again/docs/lms-integration/player-event-adapter).

Without a bundler, load a script from a CDN. It adds `Scorm12API` or `Scorm2004API` to the page:

```html
<script src="https://cdn.jsdelivr.net/npm/scorm-again@3/dist/scorm12.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/scorm-again@3/dist/scorm2004.min.js"></script>
```

`@3` follows the latest 3.x release. In production, use an exact version and add an `integrity` hash.

## Quick start

Create the API before the content loads, and attach it to `window` under the name that the content looks for.

SCORM 1.2 content looks for `window.API`:

```javascript
import { Scorm12API } from "scorm-again/scorm12";

window.API = new Scorm12API({
  lmsCommitUrl: "https://lms.example.com/scorm/commit",
  autocommit: true,
});
```

SCORM 2004 content looks for `window.API_1484_11`:

```javascript
import { Scorm2004API } from "scorm-again/scorm2004";

window.API_1484_11 = new Scorm2004API({
  lmsCommitUrl: "https://lms.example.com/scorm/commit",
  autocommit: true,
});
```

Then load the content in an iframe on that page, or in a window that the page opens. The content finds the API by searching its parent and opener windows.

If the content can't find the API, check first that it is on `window` under the right name, and that both pages have the same origin. If the origins differ, use [cross-frame communication](#cross-frame-communication). The [quick start guide](https://jcputney.github.io/scorm-again/docs/getting-started/quick-start#api-discovery-pattern) says more about API discovery.

### What the LMS receives and returns

At each commit, scorm-again sends the data to `lmsCommitUrl` in a POST request. Your LMS answers with JSON, and the content gets that result:

```json
{ "result": true, "errorCode": 0 }
```

`errorCode` is optional. If your LMS uses another format, translate it with [`xhrResponseHandler`](#change-requests-and-responses).

In SCORM 2004, the LMS can add [`navRequest`](https://jcputney.github.io/scorm-again/docs/api-reference/scorm2004-api#navigation-in-the-lms-commit-response) to its answer to move the learner.

The final commit, at `LMSFinish` or `Terminate`, uses `navigator.sendBeacon` so that it survives the page closing. It is sent as `text/plain` by default, and scorm-again can't read the answer to it.

## Initial values

Load the learner's saved data before the content starts. After the content initializes the API, read-only values can't be changed.

Set single values on the CMI object:

```javascript
window.API_1484_11.cmi.learner_id = "123";
```

Or load many at once, from an object or from flattened keys. You can leave out any values you don't have:

```javascript
window.API_1484_11.loadFromJSON(json);
window.API_1484_11.loadFromFlattenedJSON(flattenedJson);
```

<details>
  <summary>Example object</summary>

```javascript
const json = {
  learner_id: "123",
  learner_name: "Bob The Builder",
  suspend_data: "viewed=1,2,3|lastviewedslide=3",
  interactions: {
    0: {
      id: "Question14_1",
      type: "choice",
      timestamp: "2018-08-26T11:05:21",
      weighting: "1",
      learner_response: "HTH",
      result: "incorrect",
      latency: "PT2M30S",
      objectives: {
        0: { id: "Question14_1" },
      },
      correct_responses: {
        0: { pattern: "CPR" },
      },
    },
  },
};
```

</details>

<details>
  <summary>Example with flattened keys</summary>

```javascript
const flattenedJson = {
  "cmi.learner_id": "123",
  "cmi.learner_name": "Bob The Builder",
  "cmi.suspend_data": "viewed=1,2,3|lastviewedslide=3",
  "cmi.interactions.0.id": "Question14_1",
  "cmi.interactions.0.type": "choice",
  "cmi.interactions.0.timestamp": "2018-08-26T11:05:21",
  "cmi.interactions.0.weighting": "1",
  "cmi.interactions.0.learner_response": "HTH",
  "cmi.interactions.0.result": "incorrect",
  "cmi.interactions.0.latency": "PT2M30S",
  "cmi.interactions.0.objectives.0.id": "Question14_1",
  "cmi.interactions.0.correct_responses.0.pattern": "CPR",
};
```

</details>

Collection indexes must contain only digits. `loadFromFlattenedJSON` accepts leading zeros and skips keys with other indexes: `cmi.objectives.00.id` sets entry 0, while `cmi.objectives.0x.id` is ignored.

### Accessing CMI data

You can read the current data from the same object:

```javascript
const studentName = window.API.cmi.core.student_name;
```

`cmi.getCurrentTotalTime()` returns the total time including the current session, in the format of the edition you use:

```javascript
const totalTime = window.API.cmi.getCurrentTotalTime(); // SCORM 1.2: "00:01:30"
```

## Available settings

Pass settings to the constructor. The tables list the settings most hosts need. Offline settings are in [Offline support](#offline-support), and the [settings reference](https://jcputney.github.io/scorm-again/docs/configuration/settings-reference) has examples.

### Commits

| Setting | Default | Values | Description |
|---|---|---|---|
| `lmsCommitUrl` | `false` | url | The LMS URL that receives commits. Without it, content runs as usual and no data is sent. |
| `autocommit` | `false` | boolean | Schedule a commit to the LMS after a value is set. |
| `autocommitSeconds` | `10` | int | Number of seconds from the first change to the autocommit. Later changes don't restart the timer. |
| `dataCommitFormat` | `json` | `json`, `flattened`, `params` | `json` sends a nested object, such as `{"cmi": {"core": {...}}}`.<br>`flattened` sends one key for each element, such as `{"cmi.core.exit": "suspend"}`.<br>`params` sends a query string, such as `cmi.core.exit=suspend&cmi.core.mode=normal`. |
| `sendFullCommit` | `true` | boolean | Send the full CMI object in each commit. With `false`, only the fields that contain values are sent. |
| `renderCommonCommitFields` | `false` | boolean | Determines whether the API renders a structured commit object with `successStatus`, `completionStatus`, `totalTimeSeconds`, `score`, and `runtimeData`. SCORM 2004 structured commits also include the sequencing `globalObjectives` snapshot. |
| `includeCommitSequence` | `false` | boolean | Add a `commitSequence` number to every commit. It increases with each commit, and commits that are stored offline keep their number, so your server can spot commits that arrive out of order. Each new API object starts again at 1, so don't use the number alone to compare commits from different sessions. |
| `terminateCommitParam` | `undefined` | string | When set, the terminate-time commit's URL gets `?<name>=true` appended (or `&<name>=true` if `lmsCommitUrl` already has a query string), letting the server distinguish the final commit from heartbeat commits. Applies to normal terminate commits, sendBeacon terminate commits, and offline replays of a terminate commit. |
| `terminateCommitPayloadField` | `undefined` | string | When set, the terminate-time commit's payload gets `<name>: true` added (object formats) or `<name>=true` appended (`params` format). Independent of `terminateCommitParam`; either or both may be used. |
| `requestHandler` | function | `(commitObject, metadata?) => object` | Changes the commit object before it is sent. `metadata` is `{ isTerminateCommit, trigger, sequence }`. By default the object is sent as it is. |
| `xhrResponseHandler` | function | `(xhr) => ResultObject` | Turns the LMS response into a result object. Used by the default synchronous commits. |

### Requests

| Setting | Default | Values | Description |
|---|---|---|---|
| `xhrHeaders` | `{}` | Object | Extra headers for requests to the LMS, as names and values. |
| `xhrWithCredentials` | `false` | boolean | Set `withCredentials` on requests to the LMS. |
| `commitRequestDataType` | `application/json;charset=UTF-8` | string | The content type of commits, in case your LMS expects a different type or character set. |
| `terminationCommitContentType` | `text/plain;charset=UTF-8` | string | The content type of commits sent with `navigator.sendBeacon`. On a cross-origin commit URL, the browser may silently drop any type other than a CORS-safelisted one, because Beacon cannot preflight. For cross-origin JSON or custom headers, use `useAsynchronousCommits` with `asyncModeBeaconBehavior: "never"`. |
| `useAsynchronousCommits` | `false` | boolean | Send commits with asynchronous requests (legacy behavior). **Not SCORM compliant**, and data can be lost. Use it only when you must. |
| `throttleCommits` | `false` | boolean | Delay commits by 500 ms, so that rapid changes go out in one commit. Works only with `useAsynchronousCommits: true`. |
| `asyncModeBeaconBehavior` | `never` | `always`, `on-terminate`, `never` | With `useAsynchronousCommits: true`, when to use `sendBeacon` instead of fetch: for all commits, only for the final one, or never. |
| `fetchMode` | `cors` | `cors`, `no-cors`, `same-origin`, `navigate` | The fetch mode of asynchronous commits. |
| `responseHandler` | function | `async (response) => ResultObject` | Turns the LMS response into a result object when `useAsynchronousCommits` is `true`. Gets a fetch `Response`. |
| `httpService` | `null` | IHttpService | Advanced: your own HTTP service. Overrides `useAsynchronousCommits`. |

### Status and time

| Setting | Default | Values | Description |
|---|---|---|---|
| `mastery_override` | `true` | boolean | (SCORM 1.2) In normal mode, when `cmi.core.credit` is `credit`, the API can override `cmi.core.lesson_status` at finish, whether the SCO or the host set it. If both scores are present, it sets `passed` when `cmi.core.score.raw` meets or exceeds `cmi.student_data.mastery_score` and `failed` otherwise. If the SCO reports no status and `lesson_status` remains `not attempted`, the API also compares the scores with `mastery_override: false`. |
| `score_overrides_status` | `false` | boolean | (SCORM 1.2) When enabled, `LMSFinish` can override `cmi.core.lesson_status`, whatever its value is. This requires normal mode, `cmi.core.credit` set to `credit`, and both scores. The result is `passed` if the raw score meets or exceeds the mastery score, otherwise `failed`. |
| `autoCompleteLessonStatus` | `false` | boolean | (SCORM 1.2) At `LMSFinish`, if the SCO reports no status and `lesson_status` is still `not attempted`, use `completed` when true or `incomplete` when false. This includes suspended attempts. Browse mode and `no-credit` skip this rule. A mastery result takes precedence. |
| `selfReportSessionTime` | `false` | boolean | Measure the session time in the API instead of using the `session_time` that the content reports. Useful when content does not report time properly. |
| `alwaysSendTotalTime` | `false` | boolean | Send `total_time` in every commit. |
| `accumulateSessionTimeOnTerminate` | `false` | boolean | After a successful SCORM 2004 Terminate, fold the completed session into `cmi.total_time` on the API instance so a later read or commit reports the cumulative total. Always on for sequenced courses; off by default elsewhere. |
| `exitAllOnTimeOut` | `false` | boolean | On SCORM 2004 Terminate or LMS navigation with `cmi.exit` set to `"time-out"`, process Exit All in place of any pending navigation request. |

### Navigation and sequencing

| Setting | Default | Values | Description |
|---|---|---|---|
| `autoProgress` | `false` | boolean | Fire `SequenceNext` after a successful `LMSFinish` or `Terminate` if the content made no navigation request. It has no effect when you configure an activity tree. |
| `sequencing` | `undefined` | SequencingSettings | (SCORM 2004) The activity tree, sequencing rules, controls and rollup rules. **The LMS must read this data from the package's `imsmanifest.xml`.** See [Sequencing](https://jcputney.github.io/scorm-again/docs/advanced/sequencing). |
| `sequencingStatePersistence` | `undefined` | SequencingStatePersistenceConfig | (SCORM 2004) Persistence callbacks and options for activity tracking state. Set `autoLoadOnInitialize: false` when the LMS explicitly awaits `loadSequencingState()` before initial delivery. |
| `scoItemIds` | `[]` | string[] | Valid SCO IDs for choice and jump requests. With an activity tree in `sequencing`, the API fills this list from the tree. |
| `scoItemIdValidator` | `false` | `false` or function | A function that decides whether a SCO ID is valid in choice and jump requests, for example by asking your server. |
| `globalObjectiveIds` | `[]` | string[] | (SCORM 2004) Host-defined objective IDs exposed directly as global CMI rows. Manifest `<imsss:mapInfo>` targets are discovered from the sequencing activity tree and should not be duplicated here. |
| `allowDynamicSharedDataStores` | `true` | boolean | (SCORM 2004) By default, `SetValue` can append an `adl.data.n.store` entry at `_count` and logs a warning when it does. With an activity tree, other activities cannot read the entry. Without one, it stays in `adl.data` after `reset()` and the next SCO can read it. Set this to `false` to reject creation with error 351. Configured stores remain writable according to their maps. The default will become `false` in the next major version. |

### Logging

| Setting | Default | Values | Description |
|---|---|---|---|
| `logLevel` | `4` | `1` or `DEBUG`<br>`2` or `INFO`<br>`3` or `WARN`<br>`4` or `ERROR`<br>`5` or `NONE` | The least serious level that is logged. By default, only errors are logged. |
| `uninitializedGetLogLevel` | `3` | same as `logLevel` | (SCORM 2004) Log level for error 403, which `GetValue` returns for an element that has no value yet. SCOs often cause it on purpose, for example by reading `cmi.suspend_data` to detect a resumed session. Defaults to WARN, so it is hidden under the default `logLevel` of ERROR. Set it to `4` or `ERROR` to log these as errors. Does not change the error returned to the SCO. |
| `onLogMessage` | function | `(level, message) => void` | Called for every logged message. By default, messages go to the console. |

### Change requests and responses

`requestHandler` changes each commit before it is sent. Its optional second argument describes the commit:

```javascript
const settings = {
  requestHandler: function (commitObject, metadata) {
    // trigger is "manual", "autocommit", "terminate" or "offline-replay"
    if (metadata && metadata.isTerminateCommit) {
      commitObject.final = true;
    }
    return commitObject;
  },
};
```

`xhrResponseHandler` turns the LMS's answer into the result that the content gets:

```javascript
const settings = {
  xhrResponseHandler: function (xhr) {
    const answer = JSON.parse(xhr.responseText);
    return { result: answer.success, errorCode: answer.success ? 0 : 101 };
  },
};
```

With `useAsynchronousCommits: true`, use `responseHandler` instead. It gets a fetch `Response` and returns a promise. [Data formats](https://jcputney.github.io/scorm-again/docs/configuration/data-formats) has more examples.

### Wait for commits to finish

By default, a commit is finished when the call returns. With `useAsynchronousCommits: true`, the API fires `CommitSuccess` or `CommitError` later, and a player can wait for open commits before it closes the content:

```javascript
await api.whenCommitsSettled({ timeoutMs: 4000 });
console.log(api.pendingCommitCount); // more than 0 if the time ran out
```

See [draining commits before teardown](https://jcputney.github.io/scorm-again/docs/lms-integration/api-events-reference#draining-commits-before-teardown).

## Event listeners

Both APIs let you listen for calls that the content makes. You can listen for a method, for one element, or for a group of elements with a wildcard:

```javascript
window.API.on("LMSInitialize", function () {
  // the content started
});

window.API.on("LMSSetValue.cmi.core.lesson_status", function (CMIElement, value) {
  // the status changed
});

window.API.on("LMSSetValue.cmi.*", function (CMIElement, value) {
  // any cmi element changed
});
```

Remove one listener with `off`, or all listeners for an event with `clear`:

```javascript
window.API.off("LMSInitialize", callback);
window.API.clear("LMSInitialize");
```

### SCORM 1.2 listeners

`LMSInitialize`, `LMSFinish`, `LMSGetValue`, `LMSSetValue`, `LMSCommit`, `LMSGetLastError`, `LMSGetErrorString`, `LMSGetDiagnostic`, `SequenceNext` and `SequencePrevious`.

After a successful `LMSFinish`, scorm-again checks `nav.event`, an extension to SCORM 1.2:

| `nav.event` | What happens |
|---|---|
| `continue` or `_continue` | `SequenceNext` fires |
| `previous` or `_previous` | `SequencePrevious` fires |
| empty | `SequenceNext` fires only with `autoProgress: true` |
| `_none_` | nothing |
| any other accepted value, such as `exit` | nothing, and a warning is logged |

### SCORM 2004 listeners

`Initialize`, `Terminate`, `GetValue`, `SetValue`, `Commit`, `GetLastError`, `GetErrorString` and `GetDiagnostic`.

If the content sets `adl.nav.request` and you haven't configured an activity tree, `Terminate` fires the matching event: `SequenceNext`, `SequencePrevious`, `SequenceChoice`, `SequenceJump`, `SequenceExit`, `SequenceExitAll`, `SequenceAbandon` or `SequenceAbandonAll`. The listeners for `SequenceChoice` and `SequenceJump` get the target ID.

With an activity tree, scorm-again handles the request itself and fires `ActivityDelivery` when an activity is ready to launch. Its listeners get the activity ID and the activity. You can also use the callbacks in [`sequencing.eventListeners`](#sequencing).

See [event listeners](https://jcputney.github.io/scorm-again/docs/configuration/event-listeners) for more examples, and the [API events reference](https://jcputney.github.io/scorm-again/docs/lms-integration/api-events-reference) for commit events and sequencing callbacks.

## Sequencing

For a SCORM 2004 course with several activities, pass the activity tree and its rules in `sequencing`. Your LMS reads them from the package's `imsmanifest.xml`:

```javascript
import { Scorm2004API } from "scorm-again/scorm2004";

const api = new Scorm2004API({
  sequencing: {
    activityTree: {
      id: "root",
      title: "Course",
      children: [
        { id: "lesson1", title: "Lesson 1" },
        { id: "lesson2", title: "Lesson 2" },
      ],
    },
    eventListeners: {
      onActivityDelivery: (activity) => {
        // launch the SCO for activity.id
      },
    },
  },
});
```

scorm-again decides which activity comes next. Your LMS launches it, and must save and reload the global objectives, the sequencing state and each SCO's data. The [sequencing guide](https://jcputney.github.io/scorm-again/docs/advanced/sequencing) covers the rules, the data to store and what to do between SCOs.

For SCORM 1.2 courses with several SCOs, see [multi-SCO support](https://jcputney.github.io/scorm-again/docs/lms-integration/multi-sco-support).

## Cross-frame communication

Use this when the content runs in a sandboxed iframe or on another origin, where it can't reach the API directly. `CrossFrameLMS` runs in the page that hosts the content, next to the real API. `CrossFrameAPI` runs in the content's frame and takes the place of the API there.

In the host page:

```javascript
import { CrossFrameLMS } from "scorm-again/cross-frame-lms";
import { Scorm12API } from "scorm-again/scorm12";

const api = new Scorm12API({ lmsCommitUrl: "https://lms.example.com/scorm/commit" });

// Load the learner's saved data from your LMS
api.loadFromFlattenedJSON({
  "cmi.core.lesson_location": "page-4",
  "cmi.core.total_time": "00:10:00",
});

// Accept messages only from the content's origin
new CrossFrameLMS(api, "https://content.example.com");

// Send these values to the content's page when you launch it
const initialValues = api.getFlattenedCMI();
```

In the content's frame:

```javascript
import { CrossFrameAPI } from "scorm-again/cross-frame-api";

// The values that the host page sent
const initialValues = {
  "cmi.core.lesson_location": "page-4",
  "cmi.core.total_time": "00:10:00",
};

// Send messages only to the host's origin
window.API = new CrossFrameAPI("https://lms.example.com", window.parent, {
  initialValues,
  scormVersion: "1.2",
});
```

For SCORM 2004, use `Scorm2004API` in the host page. In the content's frame, set `scormVersion` to `"2004"` and use `window.API_1484_11`.

Always set both origins. The default is `"*"`, which accepts any origin.

`CrossFrameAPI` answers from a cache in the content's frame and updates it with messages to the host page. Without `initialValues`, that cache is empty at launch, so content that resumes from saved data may not find it. The [cross-frame guide](https://jcputney.github.io/scorm-again/docs/lms-integration/cross-frame-communication) explains the cache, the sandbox attributes you need, and the limits.

## Offline support

With offline support on, the API stores commits in the browser while there is no connection, and sends them when the connection is back:

```javascript
import { Scorm12API } from "scorm-again/scorm12";

const api = new Scorm12API({
  lmsCommitUrl: "https://lms.example.com/scorm/commit",
  enableOfflineSupport: true, // default: false
  courseId: "COURSE-12345", // required: identifies the course
  syncOnInitialize: true, // default: true
  syncOnTerminate: true, // default: true
  maxSyncAttempts: 5, // default: 5
});
```

The [offline guide](https://jcputney.github.io/scorm-again/docs/advanced/offline-support) covers this in detail, with examples for React Native, Flutter, iOS, Android, .NET MAUI and Kotlin Multiplatform.

## Completion and credit

The API works out the final status from what the content reports, the scores and the lesson mode. For SCORM 1.2, the [status settings](#status-and-time) change how this works.

### No-credit sessions

Load `no-credit` and the earlier result before initialization. Browse or review mode alone does
not protect a result. The API includes results restored from offline storage, except commits in
the `params` format, which are never restored. It protects each commit before sending or queuing
it. The SCO still reads its own changes during the session.

- **SCORM 1.2** hosts must set `cmi.core.credit` to `no-credit`. It defaults to blank.
  A loaded `passed`, `failed`, `completed` or `browsed` preserves the lesson status and the
  entire score. A successful `LMSFinish` also restores them in `api.cmi`.
- **SCORM 2004** hosts set `cmi.credit` to `no-credit`. Commits keep a loaded `completed`
  status. A loaded `passed`, `failed` or any score field preserves success and the entire
  score. The model and sequencing still use the SCO's changes. Common fields in sequenced
  courses still report the root activity's result. Until the root activity has a score, the common
  score is the protected score, or the SCO's score if you loaded no success status or score.

A no-credit retake does not improve a stored failure, and it does not replace a SCORM 1.2 `browsed`
result. Without an earlier result, commits report the SCO's values.

## Compatibility

- Browsers: current versions of Chrome, Firefox, Safari and Edge.
- Internet Explorer 11: needs polyfills that you load first, and cross-frame mode does not work there. See [Internet Explorer 11 support](https://jcputney.github.io/scorm-again/docs/getting-started/installation#internet-explorer-11-support).
- Node.js: the APIs also run without a browser, for tests or server-side processing.
- Content: scorm-again accepts some values that strict SCORM does not allow, so that existing courses keep working. The [compatibility page](https://jcputney.github.io/scorm-again/docs/scorm-standards/compatibility) lists them, with the reasons.

## Upgrading

- From 2.x: follow the [migration guide](MIGRATION.md).
- Between 3.x releases: read the release notes on the [releases page](https://github.com/jcputney/scorm-again/releases).

## Security considerations

- Check data from other sources before you pass it to the API.
- `suspend_data` can contain sensitive information. Treat it that way when you store or log it.
- Use HTTPS for all requests to the LMS.
- Review your `xhrHeaders` and response handlers. They control what you send to the LMS and which answers the content gets.

To report a vulnerability, follow the [security policy](.github/SECURITY.md). Please don't open a public issue.

### Network Access & Data Flow

Supply-chain scanners (e.g. Socket) flag scorm-again as having "network access" because it
references `fetch` and `XMLHttpRequest`. This is expected: committing learner tracking data to an
LMS is the library's core function. To be clear about what that access does and does not include:

- **No hardcoded endpoints.** scorm-again never contacts any server of its own. Data is only ever
  sent to the URL you provide via the `lmsCommitUrl` setting.
- **Silent by default.** `lmsCommitUrl` defaults to `false`. With no commit URL configured, the
  library makes no network requests at all.
- **You control the payload and headers.** Outgoing requests can be inspected and rewritten via
  `requestHandler`, and `xhrHeaders` / `xhrWithCredentials` govern what is attached to them.
- **No telemetry or analytics.** The library does not phone home, collect usage data, or contact
  any third party.

## Documentation

| | |
|---|---|
| **Start here** | [Installation](https://jcputney.github.io/scorm-again/docs/getting-started/installation) · [Quick start](https://jcputney.github.io/scorm-again/docs/getting-started/quick-start) |
| **Build an LMS or player** | [LMS integration guide](https://jcputney.github.io/scorm-again/docs/lms-integration/integration-guide) · [Player wrapper guide](https://jcputney.github.io/scorm-again/docs/lms-integration/player-wrapper-guide) · [API events](https://jcputney.github.io/scorm-again/docs/lms-integration/api-events-reference) |
| **API reference** | [SCORM 1.2](https://jcputney.github.io/scorm-again/docs/api-reference/scorm12-api) · [SCORM 2004](https://jcputney.github.io/scorm-again/docs/api-reference/scorm2004-api) · [Settings](https://jcputney.github.io/scorm-again/docs/configuration/settings-reference) · [Data formats](https://jcputney.github.io/scorm-again/docs/configuration/data-formats) |
| **Examples** | [SCORM 1.2](https://jcputney.github.io/scorm-again/docs/scorm-standards/scorm12-guide) · [SCORM 2004](https://jcputney.github.io/scorm-again/docs/scorm-standards/scorm2004-guide) · [Common use cases](https://jcputney.github.io/scorm-again/docs/guides/common-use-cases) · [Troubleshooting](https://jcputney.github.io/scorm-again/docs/guides/troubleshooting) |

## Community and support

- Questions: use [GitHub Discussions](https://github.com/jcputney/scorm-again/discussions).
- Bugs and feature requests: open a [GitHub issue](https://github.com/jcputney/scorm-again/issues).

## Contributing

I welcome any and all feedback and contributions. You need Node.js 20.19 or later:

```sh
npm install
npm test
npm run lint:fix   # run this before you open a pull request
npm run build:all
```

Don't include changes to `dist/` in a pull request. CI builds that folder, and a required check rejects pull requests that change it. After a local build, `npm run dev:dist:ignore` hides those changes from Git.

More detail is in [CONTRIBUTING.md](CONTRIBUTING.md), the [development workflow](https://jcputney.github.io/scorm-again/docs/developer/development-workflow), the [testing guide](https://jcputney.github.io/scorm-again/docs/developer/testing), the [method standards](docs/method_standards.md) and the [TypeScript style guide](typescript_guidelines.md).

## Credits and thanks

This project was heavily influenced by [simplify-scorm](https://github.com/gabrieldoty/simplify-scorm) by @gabrieldoty, but ended up being pretty much a ground-up rewrite. The biggest idea it took from that project is the event listeners.

I also drew from the [Moodle SCORM module](https://github.com/moodle/moodle/tree/main/public/mod/scorm), but avoided directly copying its code.

## License

scorm-again is released under the MIT License. See the [LICENSE](LICENSE) file for details.
