import { flatten } from "../../src/utilities";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Scorm12API from "../../src/Scorm12API";
import Scorm2004API from "../../src/Scorm2004API";
import { AsynchronousHttpService } from "../../src/services/AsynchronousHttpService";
import { OfflineStorageService } from "../../src/services/OfflineStorageService";
import { Settings } from "../../src/types/api_types";

const queueKey = "scorm_again_sync_queue";
const snapshotKey = "scorm_again_offline_data_course";
const formats = ["json", "flattened", "params"] as const;

describe("Offline commit, restore and replay", () => {
  let online = false;
  let requests: { body: string; headers: Record<string, string>; async: boolean }[];
  let success = true;
  let xhrFailure: "onerror" | "ontimeout" | undefined;
  const apis: (Scorm12API | Scorm2004API)[] = [];
  const settings = (): Settings => ({
    enableOfflineSupport: true,
    courseId: "course",
    lmsCommitUrl: "https://example.com/commit",
    syncOnInitialize: false,
    syncOnTerminate: false,
    autocommit: false,
    logLevel: 5,
    xhrResponseHandler: () => ({
      result: success ? "true" : "false",
      errorCode: success ? 0 : 101,
    }),
  });
  const create = (version: string, extra: Settings = {}) => {
    const api =
      version === "1.2"
        ? new Scorm12API({ ...settings(), ...extra })
        : new Scorm2004API({ ...settings(), ...extra });
    apis.push(api);
    return api;
  };

  beforeEach(() => {
    localStorage.clear();
    online = false;
    success = true;
    xhrFailure = undefined;
    requests = [];
    vi.spyOn(navigator, "onLine", "get").mockImplementation(() => online);
    vi.stubGlobal(
      "XMLHttpRequest",
      class {
        headers: Record<string, string> = {};
        async = false;
        onload?: () => void;
        onerror?: () => void;
        ontimeout?: () => void;
        open(_method: string, _url: string, async: boolean) {
          this.async = async;
        }
        setRequestHeader(key: string, value: string) {
          this.headers[key] = value;
        }
        send(body: string) {
          requests.push({ body, headers: this.headers, async: this.async });
          if (this.async)
            queueMicrotask(() => (xhrFailure ? this[xhrFailure]?.() : this.onload?.()));
        }
      },
    );
  });

  afterEach(() => {
    for (const api of apis.splice(0)) (api as any)._offlineStorageService?.destroy();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("1.2: score_overrides_status applies to an offline lesson status", () => {
    const core = { student_id: "offline-id", credit: "credit" };
    const first = create("1.2") as Scorm12API;
    first.loadFromJSON({ cmi: { core } });
    expect(first.LMSInitialize("")).toBe("true");
    expect(first.LMSSetValue("cmi.core.lesson_status", "completed")).toBe("true");
    expect(first.LMSCommit("")).toBe("true");

    const restored = create("1.2", {
      mastery_override: false,
      score_overrides_status: true,
    }) as Scorm12API;
    restored.loadFromJSON({ cmi: { core, student_data: { mastery_score: "80" } } });
    expect(restored.LMSInitialize("")).toBe("true");
    expect(restored.LMSGetValue("cmi.core.lesson_status")).toBe("completed");
    expect(restored.statusSetByModule).toBe(false);
    expect(restored.LMSSetValue("cmi.core.score.raw", "75")).toBe("true");
    expect(restored.LMSFinish("")).toBe("true");
    expect(restored.cmi.core.lesson_status).toBe("failed");
  });

  describe("SCORM 2004 offline shared data", () => {
    const map = (targetID: string, writeSharedData = true) => ({
      targetID,
      readSharedData: true,
      writeSharedData,
    });
    const tree = (...activities: ReturnType<typeof map>[][]) => ({
      activityTree: {
        id: "course",
        title: "Course",
        sequencingControls: { flow: true },
        children: activities.map((sharedDataMaps, i) => ({
          id: "sco" + i,
          title: "SCO " + i,
          sharedDataMaps,
        })),
      },
    });
    const launch = (extra: Settings, host: Record<string, string> = {}) => {
      const api = create("2004", extra) as Scorm2004API;
      api.loadFromJSON({ cmi: { learner_id: "learner" } });
      api.restoreSharedDataSnapshot(host);
      expect(api.Initialize("")).toBe("true");
      return api;
    };
    const committedStore = (index: number) => {
      const data = JSON.parse(localStorage.getItem(queueKey)!).at(-1).data;
      const runtime = data.runtimeData ?? data;
      return runtime.adl?.data[index].store ?? runtime[`adl.data.${index}.store`];
    };

    for (const dataCommitFormat of ["json", "flattened"] as const) {
      for (const renderCommonCommitFields of [false, true]) {
        const format = { dataCommitFormat, renderCommonCommitFields };
        const label = `${dataCommitFormat}, common fields ${renderCommonCommitFields}`;

        it.each([true, false])(
          `${label}: restores anonymous stores by index with dynamic stores %s`,
          (allowDynamicSharedDataStores) => {
            const first = launch(format);
            expect(first.SetValue("adl.data.0.store", "one")).toBe("true");
            expect(first.SetValue("adl.data.1.store", "two")).toBe("true");
            expect(first.Commit("")).toBe("true");
            const restored = launch({ ...format, allowDynamicSharedDataStores });
            expect(restored.GetValue("adl.data.0.store")).toBe("one");
            expect(restored.GetValue("adl.data.1.store")).toBe("two");
            expect(restored.Commit("")).toBe("true");
            expect(committedStore(1)).toBe("two");
          },
        );

        it(`${label}: restores writable mapped stores by ID in queue order`, () => {
          const maps = [
            map("notes"),
            map("locked", false),
            map("unused"),
            map("seeded"),
            map("clear"),
          ];
          const first = launch({ ...format, sequencing: tree(maps) }, { locked: "old host" });
          expect(first.SetValue("adl.data.0.store", "old")).toBe("true");
          expect(first.SetValue("adl.data.4.store", "old")).toBe("true");
          expect(first.Commit("")).toBe("true");
          expect(first.SetValue("adl.data.0.store", "latest")).toBe("true");
          expect(first.SetValue("adl.data.4.store", "")).toBe("true");
          expect(first.Commit("")).toBe("true");

          const restored = launch(
            {
              ...format,
              sequencing: tree([...maps].reverse()),
              allowDynamicSharedDataStores: false,
            },
            { locked: "new host", seeded: "host" },
          );
          expect(restored.GetValue("adl.data.4.store")).toBe("latest");
          expect(restored.GetValue("adl.data.3.store")).toBe("new host");
          expect(restored.GetValue("adl.data.2.store")).toBe("");
          expect(restored.GetLastError()).toBe("403");
          expect(restored.GetValue("adl.data.1.store")).toBe("host");
          expect(restored.GetValue("adl.data.0.store")).toBe("");
          expect(restored.GetLastError()).toBe("0");
          expect(restored.Commit("")).toBe("true");
          expect(committedStore(4)).toBe("latest");
        });

        it(`${label}: restores a store longer than 64000 characters`, () => {
          const extra = { ...format, sequencing: tree([map("notes")]) };
          const value = "x".repeat(70000);
          const first = launch(extra);
          expect(first.SetValue("adl.data.0.store", value)).toBe("true");
          expect(first.Commit("")).toBe("true");
          expect(launch(extra).GetValue("adl.data.0.store")).toBe(value);
        });

        const mixed = {
          ...format,
          sequencing: tree(
            [map("locked", false), map("notes")],
            [map("locked"), map("notes", false)],
          ),
        };

        it.each(["Commit", "Terminate"] as const)(
          `${label}: restores only the writing activity's stores on %s`,
          (method) => {
            const first = launch(mixed, { locked: "old host" });
            expect(first.SetValue("adl.data.1.store", "saved")).toBe("true");
            if (method === "Terminate")
              expect(first.SetValue("adl.nav.request", "continue")).toBe("true");
            expect(first[method]("")).toBe("true");
            const restored = launch(mixed, { locked: "new host" });
            expect(restored.GetValue("adl.data.0.store")).toBe("new host");
            expect(restored.GetValue("adl.data.1.store")).toBe("saved");
          },
        );

        it(`${label}: restores legacy CMI and uses only payload sharedData for IDs`, () => {
          const extra = { ...format, sequencing: tree([map("notes")]) };
          const first = launch(extra);
          first.SetValue("cmi.location", "page");
          first.SetValue("adl.data.0.store", "saved");
          expect(first.Commit("")).toBe("true");
          const [item] = JSON.parse(localStorage.getItem(queueKey)!);
          delete item.writableSharedData;
          localStorage.setItem(queueKey, JSON.stringify([item]));
          const restored = launch(extra, { notes: "host" });
          expect(restored.GetValue("cmi.location")).toBe("page");
          expect(restored.GetValue("adl.data.0.store")).toBe(
            dataCommitFormat === "flattened" && !renderCommonCommitFields ? "host" : "saved",
          );
        });

        it(`${label}: keeps the writable snapshot out of sync requests`, async () => {
          const first = launch(mixed, { locked: "host" });
          first.SetValue("adl.data.1.store", "saved");
          expect(first.Commit("")).toBe("true");
          const [item] = JSON.parse(localStorage.getItem(queueKey)!);
          expect(item.writableSharedData).toEqual({ notes: "saved" });
          expect(item.data).not.toHaveProperty("writableSharedData");
          expect(item.data).toEqual(first.getCommitObject(false));
          online = true;
          const service = (first as any)._offlineStorageService as OfflineStorageService;
          (service as any).isOnline = true;
          await service.syncOfflineData();
          expect(requests).toHaveLength(1);
          expect(JSON.parse(requests[0].body)).toEqual(item.data);
        });

        it(`${label}: ignores an uninitialized snapshot after a saved value`, () => {
          const extra = { ...format, sequencing: tree([map("notes")]) };
          const first = launch(extra);
          first.SetValue("adl.data.0.store", "saved");
          first.Commit("");
          const empty = launch({ ...extra, courseId: "other" });
          expect(empty.Commit("")).toBe("true");
          const queue = JSON.parse(localStorage.getItem(queueKey)!);
          queue[1].courseId = "course";
          localStorage.setItem(queueKey, JSON.stringify(queue));
          expect(launch(extra).GetValue("adl.data.0.store")).toBe("saved");
        });
      }
    }

    it.each(["json", "flattened"] as const)(
      "%s: keeps newer in-memory writes and only exposes the next activity's maps",
      (dataCommitFormat) => {
        const extra = {
          dataCommitFormat,
          sequencing: tree(
            [map("private"), map("notes"), map("live")],
            [map("live"), map("notes", false)],
          ),
        };
        const first = launch(extra);
        first.SetValue("adl.data.0.store", "private");
        first.SetValue("adl.data.1.store", "old");
        first.SetValue("adl.data.2.store", "queued");
        first.SetValue("adl.data.3.store", "anonymous");
        first.Commit("");
        first.SetValue("adl.data.1.store", "latest");
        first.Commit("");

        online = true;
        const restored = launch(extra);
        expect(restored.GetValue("adl.data._count")).toBe("3");
        expect(restored.SetValue("adl.data.2.store", "live")).toBe("true");
        expect(restored.SetValue("adl.nav.request", "continue")).toBe("true");
        expect(restored.Terminate("")).toBe("true");
        expect(JSON.parse(localStorage.getItem(queueKey)!)).toHaveLength(2);
        restored.reset();
        restored.loadFromJSON({ cmi: { learner_id: "learner" } });
        expect(restored.Initialize("")).toBe("true");
        expect(restored.GetValue("adl.data._count")).toBe("2");
        expect(restored.GetValue("adl.data.0.id")).toBe("live");
        expect(restored.GetValue("adl.data.0.store")).toBe("live");
        expect(restored.GetValue("adl.data.1.id")).toBe("notes");
        expect(restored.GetValue("adl.data.1.store")).toBe("latest");
      },
    );

    it("requires the host to reload matching IDs without a tree", () => {
      const open = (id: string) => {
        const api = create("2004", { allowDynamicSharedDataStores: false }) as Scorm2004API;
        api.loadFromJSON({
          cmi: { learner_id: "learner" },
          adl: { data: [{ id, store: "host" }] },
        });
        expect(api.Initialize("")).toBe("true");
        return api;
      };
      const first = open("notes");
      expect(first.SetValue("adl.data.0.store", "saved")).toBe("true");
      expect(first.Commit("")).toBe("true");
      expect(open("other").GetValue("adl.data.0.store")).toBe("host");
      expect(open("notes").GetValue("adl.data.0.store")).toBe("saved");
    });

    it.each([true, false])(
      "checks sequencing state load order with auto-load %s",
      async (autoLoadOnInitialize) => {
        let state: string | null = null;
        const extra: Settings = {
          sequencing: tree([map("notes")]),
          sequencingStatePersistence: {
            persistence: {
              saveState: async (value) => {
                state = value;
                return true;
              },
              loadState: async () => state,
            },
            autoSaveOn: "never",
            autoLoadOnInitialize: false,
          },
        };
        const first = launch(extra);
        first.SetValue("adl.data.0.store", "previous");
        expect(await first.saveSequencingState()).toBe(true);
        first.SetValue("adl.data.0.store", "queued");
        expect(first.Commit("")).toBe("true");
        const restored = create("2004", {
          ...extra,
          sequencingStatePersistence: {
            ...extra.sequencingStatePersistence!,
            autoLoadOnInitialize,
          },
        }) as Scorm2004API;
        restored.loadFromJSON({ cmi: { learner_id: "learner" } });
        const load = vi.spyOn(restored, "loadSequencingState");
        if (!autoLoadOnInitialize) expect(await restored.loadSequencingState()).toBe(true);
        expect(restored.Initialize("")).toBe("true");
        expect(await load.mock.results[0].value).toBe(true);
        expect(restored.GetValue("adl.data.0.store")).toBe(
          autoLoadOnInitialize ? "previous" : "queued",
        );
      },
    );

    it("skips malformed entries and continues restoring shared data and CMI", () => {
      const data = [
        { sharedData: ["bad"], adl: { data: null } },
        { "adl.data.0.id": 1, "adl.data.0.store": "bad" },
        { "adl.data.0.id": "", "adl.data.0.store": "valid", "cmi.location": "page" },
        { "adl.data.0.id": "", "adl.data.0.store": {} },
      ];
      localStorage.setItem(
        queueKey,
        JSON.stringify(data.map((data) => ({ courseId: "course", learnerId: "learner", data }))),
      );
      const restored = launch({});
      expect(restored.GetValue("adl.data.0.store")).toBe("valid");
      expect(restored.GetValue("cmi.location")).toBe("page");
    });
  });

  for (const version of ["1.2", "2004"]) {
    it(`${version}: protects autocommit and termination beacon payloads`, () => {
      online = true;
      const legacy = version === "1.2";
      const raw = legacy ? "cmi.core.score.raw" : "cmi.score.raw";
      const beacon = vi.fn(() => true);
      const handler = vi.fn((payload) => payload);
      const api = create(version, {
        autocommit: true,
        autocommitSeconds: 1,
        requestHandler: handler,
        renderCommonCommitFields: true,
      });
      api.loadFromFlattenedJSON({
        [legacy ? "cmi.core.credit" : "cmi.credit"]: "no-credit",
        [legacy ? "cmi.core.lesson_status" : "cmi.success_status"]: "passed",
        [raw]: "80",
      });
      vi.useFakeTimers();
      try {
        expect(api.lmsInitialize()).toBe("true");
        expect(api.lmsSetValue(raw, "10")).toBe("true");
        vi.advanceTimersByTime(1000);
        expect(requests).toHaveLength(1);
        vi.stubGlobal("navigator", { onLine: true, sendBeacon: beacon });
        expect(api.lmsFinish("")).toBe("true");
        expect(beacon).toHaveBeenCalledOnce();
        expect(handler).toHaveBeenCalledTimes(2);
        for (const [payload] of handler.mock.calls) expect(payload.score.raw).toBe(80);
      } finally {
        vi.useRealTimers();
      }
    });
    for (const dataCommitFormat of formats) {
      for (const renderCommonCommitFields of [true, false]) {
        const prefix = version === "1.2" ? "cmi.core." : "cmi.";
        const status = prefix + (version === "1.2" ? "lesson_status" : "success_status");
        const raw = prefix + "score.raw";
        const identity = {
          [prefix + (version === "1.2" ? "student_id" : "learner_id")]: "student",
          [prefix + "credit"]: "no-credit",
        };
        const loaded = { ...identity, [status]: "passed", [raw]: "80" };
        const checkBody = (body: string) => {
          const payload =
            dataCommitFormat === "params" && !renderCommonCommitFields
              ? body.split("&")
              : JSON.parse(body);
          if (renderCommonCommitFields)
            expect(payload).toMatchObject({
              successStatus: "passed",
              completionStatus: version === "1.2" ? "completed" : "unknown",
              score: { raw: 80 },
            });
          const runtime = payload.runtimeData ?? payload;
          const flat =
            dataCommitFormat === "params"
              ? Object.fromEntries(runtime.map((pair: string) => pair.split("=")))
              : dataCommitFormat === "json"
                ? flatten(runtime)
                : runtime;
          expect(flat).toMatchObject({
            [status]: "passed",
            [raw]: "80",
            "cmi.suspend_data": "saved",
          });
        };
        for (const offline of [false, true]) {
          it(`${version}: no-credit ${dataCommitFormat}, common ${renderCommonCommitFields}, ${offline ? "offline replay" : "commit and finish"}`, async () => {
            online = !offline;
            const api = create(version, { dataCommitFormat, renderCommonCommitFields });
            api.loadFromFlattenedJSON(loaded);
            expect(api.lmsInitialize()).toBe("true");
            expect(api.lmsSetValue(status, "failed")).toBe("true");
            expect(api.lmsSetValue(raw, "10")).toBe("true");
            api.lmsSetValue("cmi.suspend_data", "saved");
            expect(api.lmsCommit()).toBe("true");
            if (offline) {
              expect(requests).toHaveLength(0);
              const queued = JSON.parse(localStorage.getItem(queueKey)!)[0].data;
              checkBody(Array.isArray(queued) ? queued.join("&") : JSON.stringify(queued));
              online = true;
              const service = (api as any)._offlineStorageService as OfflineStorageService;
              (service as any).isOnline = true;
              await service.syncOfflineData();
            } else {
              expect(api.lmsFinish("")).toBe("true");
            }
            expect(requests).toHaveLength(offline ? 1 : 2);
            for (const request of requests) checkBody(request.body);
          });
        }
        if (dataCommitFormat !== "params") {
          it(`${version}: protects restored ${dataCommitFormat}, common ${renderCommonCommitFields}`, () => {
            const first = create(version, { dataCommitFormat, renderCommonCommitFields });
            first.loadFromFlattenedJSON(loaded);
            first.lmsInitialize();
            first.lmsCommit();
            const restored = create(version, { dataCommitFormat, renderCommonCommitFields });
            restored.loadFromFlattenedJSON(identity);
            restored.lmsInitialize();
            expect(restored.lmsGetValue(raw)).toBe("80");
            restored.lmsSetValue(raw, "10");
            expect(restored.renderCommitObject(false).score?.raw).toBe(80);
          });
        }
        it(`${version}: stores and replays ${dataCommitFormat}, common fields ${renderCommonCommitFields}`, async () => {
          const extra = {
            dataCommitFormat,
            renderCommonCommitFields,
            xhrHeaders: { "X-Course": "course" },
            xhrWithCredentials: true,
          };
          const offlineApi = create(version, extra);
          expect(offlineApi.lmsInitialize()).toBe("true");
          offlineApi.lmsSetValue("cmi.suspend_data", "saved &= value");
          expect(offlineApi.lmsCommit()).toBe("true");
          const queued = JSON.parse(localStorage.getItem(queueKey)!);
          expect(queued).toHaveLength(1);
          expect(queued[0].data).toEqual(offlineApi.getCommitObject(false));
          expect(requests).toHaveLength(0);

          online = true;
          const liveApi = create(version, { ...extra, enableOfflineSupport: false });
          liveApi.loadFromJSON({ cmi: { suspend_data: "saved &= value" } });
          liveApi.lmsInitialize();
          expect(liveApi.lmsCommit()).toBe("true");
          const service = (offlineApi as any)._offlineStorageService as OfflineStorageService;
          (service as any).isOnline = true;
          await service.syncOfflineData();
          expect(requests).toHaveLength(2);
          expect(requests[0].async).toBe(false);
          expect(requests[1]).toEqual({ ...requests[0], async: true });
          expect(localStorage.getItem(snapshotKey)).toBeNull();
          expect(JSON.parse(localStorage.getItem(queueKey)!)).toEqual([]);
        });

        if (dataCommitFormat !== "params") {
          it(`${version}: restores ${dataCommitFormat}, common fields ${renderCommonCommitFields} with matching LMS identity`, () => {
            const extra = { dataCommitFormat, renderCommonCommitFields };
            const first = create(version, extra);
            const identity =
              version === "1.2"
                ? { core: { student_id: "offline-id" } }
                : { learner_id: "offline-id" };
            first.loadFromJSON({ cmi: { ...identity, suspend_data: "offline" } });
            first.lmsInitialize();
            first.lmsCommit();
            const restored = create(version, extra);
            restored.loadFromJSON({ cmi: { ...identity, suspend_data: "LMS" } });
            expect(restored.lmsInitialize()).toBe("true");
            expect(restored.lmsGetValue("cmi.suspend_data")).toBe("offline");
            expect(
              restored.lmsGetValue(version === "1.2" ? "cmi.core.student_id" : "cmi.learner_id"),
            ).toBe("offline-id");
          });
        }
      }
    }

    for (const scenario of [
      "other learner",
      "other course",
      "matching",
      "legacy",
      "empty learner",
    ]) {
      it(`${version}: isolates restore and replay for ${scenario}`, async () => {
        const identityKey = version === "1.2" ? "cmi.core.student_id" : "cmi.learner_id";
        const first = create(version);
        first.loadFromFlattenedJSON({ [identityKey]: "A" });
        first.lmsInitialize();
        first.lmsSetValue("cmi.suspend_data", "offline");
        first.lmsCommit();
        const queued = JSON.parse(localStorage.getItem(queueKey)!);
        expect(queued[0].learnerId).toBe("A");
        if (scenario === "legacy") {
          delete queued[0].learnerId;
          localStorage.setItem(queueKey, JSON.stringify(queued));
        }
        const restored = create(version, {
          courseId: scenario === "other course" ? "Y" : "course",
        });
        restored.loadFromFlattenedJSON({
          [identityKey]:
            scenario === "other learner" ? "B" : scenario === "empty learner" ? "" : "A",
          "cmi.suspend_data": "LMS",
        });
        expect(restored.lmsInitialize()).toBe("true");
        expect(restored.lmsGetValue("cmi.suspend_data")).toBe(
          scenario === "matching" ? "offline" : "LMS",
        );
        const service = (restored as any)._offlineStorageService as OfflineStorageService;
        (service as any).isOnline = true;
        const replayed = scenario === "matching" || scenario === "legacy";
        // A queue with nothing for this course and learner is a skipped run.
        expect(await service.syncOfflineData()).toBe(replayed);
        expect(requests).toHaveLength(replayed ? 1 : 0);
        expect(JSON.parse(localStorage.getItem(queueKey)!)).toEqual(replayed ? [] : queued);
        if (!replayed) expect(localStorage.getItem(snapshotKey)).not.toBeNull();
      });
    }

    it(`${version}: protects LMS and session values while restoring writable data`, () => {
      const core = version === "1.2" ? "cmi.core." : "cmi.";
      const identity = core + (version === "1.2" ? "student_id" : "learner_id");
      const fields: Record<string, string> = {
        [identity]: "A",
        [core + (version === "1.2" ? "student_name" : "learner_name")]: "LMS Name",
        [core + "credit"]: "credit",
        [core + (version === "1.2" ? "lesson_mode" : "mode")]: "normal",
        [core + "entry"]: "ab-initio",
        [core + "total_time"]: version === "1.2" ? "01:00:00" : "PT1H",
        "cmi.launch_data": "LMS launch",
        ...(version === "1.2"
          ? {
              "cmi.student_data.mastery_score": "80",
              "cmi.student_data.max_time_allowed": "01:00:00",
              "cmi.student_data.time_limit_action": "exit,message",
            }
          : {
              "cmi.completion_threshold": "0.8",
              "cmi.scaled_passing_score": "0.8",
              "cmi.max_time_allowed": "PT1H",
              "cmi.time_limit_action": "exit,message",
            }),
        ...(version === "1.2"
          ? { "cmi.comments_from_lms": "LMS comment" }
          : {
              "cmi.comments_from_lms.0.comment": "LMS comment",
              "cmi.comments_from_lms.0.location": "LMS location",
            }),
      };
      const first = create(version);
      first.loadFromFlattenedJSON(fields);
      first.lmsInitialize();
      first.lmsSetValue("cmi.suspend_data", "offline");
      first.lmsSetValue(core + (version === "1.2" ? "lesson_location" : "location"), "bookmark");
      first.lmsSetValue(
        core + (version === "1.2" ? "lesson_status" : "completion_status"),
        "completed",
      );
      first.lmsSetValue(core + "score.raw", "85");
      first.lmsSetValue("cmi.objectives.0.id", "objective");
      first.lmsSetValue("cmi.objectives.0.score.raw", "75");
      first.lmsSetValue("cmi.interactions.0.id", "interaction");
      first.lmsSetValue("cmi.interactions.0.type", "choice");
      first.lmsSetValue(core + "session_time", version === "1.2" ? "0000:05:00" : "PT5M");
      first.lmsSetValue(core + "exit", "suspend");
      if (version === "2004") {
        first.lmsSetValue("cmi.progress_measure", "1");
        first.lmsSetValue("cmi.score.scaled", "1");
        first.lmsSetValue("cmi.success_status", "passed");
      }
      first.lmsCommit();
      const lmsFields = Object.fromEntries(
        Object.entries(fields).map(([key, value]) => [
          key,
          key === identity
            ? value
            : key.includes("name") ||
                key.includes("launch_data") ||
                key.includes("comment") ||
                key.endsWith("location")
              ? "fresh LMS"
              : value,
        ]),
      );
      Object.assign(lmsFields, {
        [core + "credit"]: "no-credit",
        [core + (version === "1.2" ? "lesson_mode" : "mode")]: "review",
        [core + "entry"]: "resume",
        [core + "total_time"]: version === "1.2" ? "02:00:00" : "PT2H",
        ...(version === "1.2"
          ? {
              "cmi.student_data.mastery_score": "90",
              "cmi.student_data.max_time_allowed": "02:00:00",
              "cmi.student_data.time_limit_action": "continue,no message",
            }
          : {
              "cmi.completion_threshold": "0.9",
              "cmi.scaled_passing_score": "0.9",
              "cmi.max_time_allowed": "PT2H",
              "cmi.time_limit_action": "continue,no message",
            }),
      });
      const restored = create(version);
      restored.loadFromFlattenedJSON(lmsFields);
      expect(restored.lmsInitialize()).toBe("true");
      for (const [key, value] of Object.entries(lmsFields))
        expect(restored.getCMIValue(key)).toBe(value);
      const runtime = JSON.parse(JSON.stringify(restored.cmi));
      const session = version === "1.2" ? runtime.core : runtime;
      expect(session.session_time).toBe(version === "1.2" ? "00:00:00" : "PT0H0M0S");
      expect(session.exit).toBe("");
      expect(restored.lmsGetValue("cmi.suspend_data")).toBe("offline");
      expect(
        restored.lmsGetValue(core + (version === "1.2" ? "lesson_location" : "location")),
      ).toBe("bookmark");
      expect(
        restored.lmsGetValue(core + (version === "1.2" ? "lesson_status" : "completion_status")),
      ).toBe("completed");
      expect(restored.lmsGetValue(core + "score.raw")).toBe("85");
      expect(restored.getCMIValue("cmi.objectives.0.score.raw")).toBe("75");
      expect(runtime.interactions["0"].id).toBe("interaction");
      if (version === "2004") expect(restored.lmsGetValue("cmi.success_status")).toBe("passed");
    });

    for (const dataCommitFormat of ["json", "flattened"] as const) {
      it(`${version}: restores all partial ${dataCommitFormat} commits without metadata`, () => {
        const extra: Settings = {
          sendFullCommit: false,
          dataCommitFormat,
          includeCommitSequence: true,
          terminateCommitParam: "final",
        };
        const first = create(version, extra);
        first.lmsInitialize();
        first.lmsSetValue("cmi.suspend_data", "earlier");
        first.lmsCommit();
        if (version === "2004") {
          first.lmsSetValue("cmi.location", "later");
        }
        if (version === "1.2") {
          first.lmsSetValue("cmi.core.lesson_location", "later");
        }
        first.lmsCommit();
        const queue = JSON.parse(localStorage.getItem(queueKey)!);
        for (const item of queue) {
          item.data.final = true;
        }
        queue.unshift({ courseId: "course", learnerId: "", data: null });
        localStorage.setItem(queueKey, JSON.stringify(queue));
        const restored = create(version, extra);
        const log = vi.spyOn(restored, "apiLog");
        expect(restored.lmsInitialize()).toBe("true");
        expect(restored.lmsGetValue("cmi.suspend_data")).toBe("earlier");
        expect(
          restored.lmsGetValue(version === "1.2" ? "cmi.core.lesson_location" : "cmi.location"),
        ).toBe("later");
        const errors = log.mock.calls.filter((call) => call[2] === 4);
        expect(errors).toHaveLength(1);
        expect(errors[0][1]).toContain("Error restoring offline data");
      });
    }

    it(`${version}: ignores stale snapshots and other courses`, () => {
      localStorage.setItem(snapshotKey, JSON.stringify({ cmi: { suspend_data: "stale" } }));
      for (const queue of [[], [{ courseId: "other", data: {} }]]) {
        localStorage.setItem(queueKey, JSON.stringify(queue));
        const api = create(version);
        api.loadFromJSON({ cmi: { suspend_data: "LMS" } });
        expect(api.lmsInitialize()).toBe("true");
        expect(api.lmsGetValue("cmi.suspend_data")).toBe("LMS");
      }
    });

    it(`${version}: skips params restore without failing Initialize`, () => {
      const first = create(version, { dataCommitFormat: "params" });
      first.lmsInitialize();
      first.lmsSetValue("cmi.suspend_data", "offline");
      first.lmsCommit();
      const restored = create(version);
      restored.loadFromJSON({ cmi: { suspend_data: "LMS" } });
      expect(restored.lmsInitialize()).toBe("true");
      expect(restored.lmsGetValue("cmi.suspend_data")).toBe("LMS");
    });
  }

  it("2004: does not republish restored objectives to global objectives", () => {
    const sequencingStatePersistence = {
      persistence: { saveState: vi.fn(), loadState: vi.fn() },
      autoSaveOn: "never" as const,
      autoLoadOnInitialize: false,
    };
    const first = create("2004", { sequencingStatePersistence });
    first.lmsInitialize();
    first.lmsSetValue("cmi.objectives.0.id", "global-1");
    first.lmsSetValue("cmi.objectives.0.success_status", "passed");
    first.lmsCommit();
    const restored = create("2004", { sequencingStatePersistence }) as Scorm2004API;
    const manager = (restored as any)._globalObjectiveManager;
    vi.spyOn(manager, "isHostDeclaredGlobalObjectiveId").mockReturnValue(true);
    vi.spyOn(restored as any, "currentActivityAllowsGlobalObjectiveWrites").mockReturnValue(true);
    const publish = vi.spyOn(manager, "findOrCreateGlobalObjective");
    expect(restored.lmsInitialize()).toBe("true");
    expect(restored.lmsGetValue("cmi.objectives.0.success_status")).toBe("passed");
    expect(publish).not.toHaveBeenCalled();
  });

  for (const event of ["onerror", "ontimeout"] as const) {
    it(`returns commit failure for async XHR ${event}`, async () => {
      const api = create("2004");
      xhrFailure = event;
      const result = await (api as any)._httpService.performAsyncRequest(
        "https://example.com/commit",
        { cmi: { suspend_data: "saved" } },
      );
      expect(result).toEqual({ result: "false", errorCode: 391 });
    });
  }

  it("retains synchronous-service replay when xhrResponseHandler rejects the reply", async () => {
    const api = create("2004");
    api.lmsInitialize();
    api.lmsCommit();
    const service = (api as any)._offlineStorageService as OfflineStorageService;
    (service as any).isOnline = true;
    success = false;
    await service.syncOfflineData();
    expect(requests[0].async).toBe(true);
    expect(JSON.parse(localStorage.getItem(queueKey)!)).toHaveLength(1);
  });

  it("keeps async replay pending until the configured service emits completion", async () => {
    let complete!: (value: { result: string; errorCode: number }) => void;
    const responseHandler = vi.fn(
      () => new Promise<{ result: string; errorCode: number }>((resolve) => (complete = resolve)),
    );
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 200 }));
    const process = vi.spyOn(AsynchronousHttpService.prototype, "processHttpRequest");
    const api = create("2004", { useAsynchronousCommits: true, responseHandler });
    api.lmsInitialize();
    api.lmsCommit();
    const service = (api as any)._offlineStorageService as OfflineStorageService;
    (service as any).isOnline = true;
    let settled = false;
    const replay = service.syncOfflineData().then(() => (settled = true));
    await vi.waitFor(() => expect(responseHandler).toHaveBeenCalledOnce());
    expect(process).toHaveBeenCalledOnce();
    expect(settled).toBe(false);
    expect(JSON.parse(localStorage.getItem(queueKey)!)).toHaveLength(1);
    complete({ result: "true", errorCode: 0 });
    await replay;
    expect(JSON.parse(localStorage.getItem(queueKey)!)).toEqual([]);
  });

  it("waits for async replay results and retains failed commits", async () => {
    const requestHandler = vi.fn((data) => data);
    const responseHandler = vi.fn(async () => ({
      result: success ? "true" : "false",
      errorCode: 0,
    }));
    const fetchMock = vi.fn().mockResolvedValue({ status: 200 });
    vi.stubGlobal("fetch", fetchMock);
    const api = create("2004", { useAsynchronousCommits: true, requestHandler, responseHandler });
    api.lmsInitialize();
    api.lmsCommit();
    const service = (api as any)._offlineStorageService as OfflineStorageService;
    (service as any).isOnline = true;
    success = false;
    await service.syncOfflineData();
    expect(JSON.parse(localStorage.getItem(queueKey)!)).toHaveLength(1);
    expect(localStorage.getItem(snapshotKey)).not.toBeNull();
    success = true;
    await service.syncOfflineData();
    expect(JSON.parse(localStorage.getItem(queueKey)!)).toEqual([]);
    expect(localStorage.getItem(snapshotKey)).toBeNull();
    expect(responseHandler).toHaveBeenCalledTimes(2);
    expect(requestHandler).toHaveBeenCalledTimes(2);
    expect(requestHandler).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ trigger: "offline-replay" }),
    );
  });

  it("clears only snapshots for courses whose queues empty", async () => {
    const api = create("1.2");
    api.lmsInitialize();
    api.lmsCommit();
    const service = (api as any)._offlineStorageService as OfflineStorageService;
    service.storeOffline("other", { cmi: { suspend_data: "other" } });
    (service as any).isOnline = true;
    success = false;
    await service.syncOfflineData();
    expect(localStorage.getItem(snapshotKey)).not.toBeNull();
    expect(JSON.parse(localStorage.getItem(queueKey)!)).toHaveLength(2);
    let call = 0;
    api.settings = {
      xhrResponseHandler: () => ({ result: ++call === 1 ? "true" : "false", errorCode: 0 }),
    };
    await service.syncOfflineData();
    expect(localStorage.getItem(snapshotKey)).toBeNull();
    expect(localStorage.getItem("scorm_again_offline_data_other")).not.toBeNull();
    expect(JSON.parse(localStorage.getItem(queueKey)!)).toHaveLength(1);
  });
});
