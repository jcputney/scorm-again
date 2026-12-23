import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";
import type { ActivitySettings } from "../../src/types/sequencing_types";

const row = "cmi.objectives.0.success_status";
const leaf = (id: string): ActivitySettings => ({ id, title: id });
const writer = (id: string): ActivitySettings => ({
  ...leaf(id),
  deliveryControls: { objectiveSetByContent: true },
  primaryObjective: {
    objectiveID: id + "-result",
    mapInfo: [
      { targetObjectiveID: "shared", readSatisfiedStatus: false, writeSatisfiedStatus: true },
    ],
  },
});
const activity = (api: Scorm2004API) => api.adl.sequencing.activityTree.getActivity("reader")!;
const local = (api: Scorm2004API) => activity(api).getObjectiveById("result")!.objective;
const shared = (api: Scorm2004API, id = "shared") =>
  api.adl.sequencing.overallSequencingProcess!.getGlobalObjectiveMap().get(id);

function initialize(api: Scorm2004API, id: string) {
  expect(api.Initialize("")).toBe("true");
  expect(api.adl.sequencing.activityTree.currentActivity?.id).toBe(id);
}

function finish(api: Scorm2004API, request: string, exit = "normal") {
  expect(api.SetValue("cmi.exit", exit)).toBe("true");
  expect(api.SetValue("adl.nav.request", request)).toBe("true");
  expect(api.Terminate("")).toBe("true");
}

function savedRows(api: Scorm2004API) {
  const snapshot = api.renderCMIToJSONObject();
  const { objectives } = structuredClone(snapshot.cmi ?? snapshot) as Record<string, unknown>;
  return { cmi: { entry: "resume", objectives } };
}

interface History {
  primary?: boolean;
  writes?: boolean;
  initial?: "passed" | "failed" | null;
  update?: "unknown" | "failed" | null;
  tracked?: boolean;
  suspend?: boolean;
  restore?: "state" | "reset" | "rows only" | "no rows" | "rows first" | "after choice";
  listener?: boolean;
  extraRows?: boolean;
  separateTarget?: boolean;
  omit?: "sequencing" | "suspensionState" | "sharedSatisfactionWithdrawn";
  crash?: boolean;
  reloadAtCommit?: "passed" | "unknown";
  lateLoad?: boolean;
  stopBeforeInitialize?: boolean;
  choiceWhileRunning?: boolean;
  measured?: boolean;
  laterFailure?: boolean;
}

function resume({
  primary = false,
  writes = false,
  initial = "passed",
  update = "unknown",
  tracked = true,
  suspend = true,
  restore = "state",
  listener = false,
  extraRows = false,
  separateTarget = false,
  omit,
  crash = false,
  reloadAtCommit,
  lateLoad = false,
  stopBeforeInitialize = false,
  choiceWhileRunning = false,
  measured = false,
  laterFailure = false,
}: History = {}) {
  const objective = {
    objectiveID: "result",
    satisfiedByMeasure: measured,
    mapInfo: [
      { targetObjectiveID: "shared", readSatisfiedStatus: true, writeSatisfiedStatus: writes },
    ],
  };
  const first = writer("first");
  if (separateTarget) {
    const target = {
      targetObjectiveID: "other",
      readSatisfiedStatus: false,
      writeSatisfiedStatus: true,
    };
    first.primaryObjective!.mapInfo!.push(target);
    objective.mapInfo.push(target);
  }
  const reader: ActivitySettings = {
    ...leaf("reader"),
    deliveryControls: { objectiveSetByContent: true, tracked },
    ...(primary ? { primaryObjective: objective } : { objectives: [objective] }),
  };
  if (extraRows) reader.objectives!.push({ objectiveID: "unmapped" });
  const create = () =>
    new Scorm2004API({
      logLevel: LogLevelEnum.NONE,
      sequencing: {
        activityTree: {
          ...leaf("root"),
          sequencingControls: { flow: true, choice: true },
          children: [first, reader, writer("second"), leaf("last")],
        },
      },
    });
  let api = create();
  expect(api.processNavigationRequest("start")).toBe(true);
  initialize(api, "first");
  if (initial) expect(api.SetValue("cmi.success_status", initial)).toBe("true");
  finish(api, "continue");

  api.reset();
  initialize(api, "reader");
  expect(api.GetValue("cmi.objectives.0.id")).toBe("result");
  if (measured) expect(api.GetValue(row)).toBe("unknown");
  if ((!initial || measured) && !crash) expect(api.SetValue(row, "passed")).toBe("true");
  expect(api.GetValue(row)).toBe(crash && !initial ? "unknown" : (initial ?? "passed"));
  if (extraRows) {
    expect(api.SetValue("cmi.objectives.1.success_status", "passed")).toBe("true");
    expect(api.SetValue("cmi.objectives.2.id", "created")).toBe("true");
    expect(api.SetValue("cmi.objectives.2.success_status", "failed")).toBe("true");
  }
  let rows = savedRows(api);
  finish(api, "{target=second}choice", suspend ? "suspend" : "normal");

  api.reset();
  initialize(api, "second");
  if (update) expect(api.SetValue("cmi.success_status", update)).toBe("true");
  finish(api, "{target=last}choice");
  if (update === "unknown") expect(shared(api)).toMatchObject({ satisfiedStatusKnown: false });

  if (laterFailure) {
    api.reset();
    expect(api.processNavigationRequest("choice", "first")).toBe(true);
    initialize(api, "first");
    expect(api.SetValue("cmi.success_status", "failed")).toBe("true");
    finish(api, "{target=last}choice");
  }

  function restoreState(state = api.serializeSequencingState()) {
    if (omit) {
      const saved = JSON.parse(state);
      if (omit === "sequencing" && primary) {
        // The collection repeats the primary. Exercise only its dedicated field.
        const readerState = saved.suspensionState.activityTree.children.find(
          (child: ActivitySettings) => child.id === "reader",
        );
        readerState.objectives = [];
      }
      state = JSON.stringify(saved, (key, value) => (key === omit ? undefined : value));
    }
    api = create();
    expect(api.deserializeSequencingState(state)).toBe(true);
  }
  const load = () => api.loadFromJSON(rows);
  const beforeResume = api.serializeSequencingState();
  if (crash) {
    // Only the committed CMI rows reach storage before the browser closes.
    const suspended = api.serializeSequencingState();
    api.reset();
    expect(api.processNavigationRequest("choice", "reader")).toBe(true);
    load();
    initialize(api, "reader");
    expect(api.GetValue(row)).toBe("unknown");
    expect(api.SetValue(row, "passed")).toBe("true");
    expect(api.Commit("")).toBe("true");
    const committed = savedRows(api);
    if (initial) expect(committed).toEqual(rows);
    rows = committed;
    restoreState(suspended);
  } else if (restore === "reset") api.reset();
  else if (restore === "rows only") api = create();
  else restoreState();
  if (restore === "rows first") load();
  if (choiceWhileRunning) initialize(api, "last");
  expect(api.processNavigationRequest("choice", "reader")).toBe(true);
  if (choiceWhileRunning) {
    expect(api.isInitialized()).toBe(true);
    expect(api.deserializeSequencingState(api.serializeSequencingState())).toBe(true);
    api.reset();
  }
  if (restore === "after choice") {
    expect(activity(api).deliveryWasResumed).toBe(true);
    restoreState();
  }
  if (restore !== "rows first" && restore !== "no rows") load();
  if (stopBeforeInitialize) return api;
  if (listener)
    api.on("Initialize", () => {
      expect(api.SetValue(row, "failed")).toBe("true");
    });
  initialize(api, "reader");
  if (reloadAtCommit) {
    expect(api.GetValue(row)).toBe("unknown");
    if (lateLoad) expect(api.deserializeSequencingState(beforeResume)).toBe(true);
    if (reloadAtCommit === "passed") expect(api.SetValue(row, "passed")).toBe("true");
    expect(api.Commit("")).toBe("true");
    rows = savedRows(api);
    const state = api.serializeSequencingState();
    restoreState(state);
    if (lateLoad) expect(api.processNavigationRequest("choice", "reader")).toBe(true);
    load();
    initialize(api, "reader");
    expect.soft(state).not.toContain("sharedSatisfactionWithdrawn");
  }
  return api;
}

describe("resumed objective success status (RTE 4.2.17.2)", () => {
  for (const primary of [false, true]) {
    it.each(["sequencing", "suspensionState"] as const)(
      `refreshes the ${primary ? "primary" : "secondary"} objective without %s`,
      (omit) => {
        expect(resume({ primary, omit }).GetValue(row)).toBe("unknown");
      },
    );
    it.each(["passed", "unknown"] as const)(
      `reloads the ${primary ? "primary" : "secondary"} objective at commit without another choice (%s)`,
      (reloadAtCommit) => {
        expect(resume({ primary, reloadAtCommit }).GetValue(row)).toBe(reloadAtCommit);
      },
    );
    it(`keeps a new ${primary ? "primary" : "secondary"} result when older state loads after Initialize`, () => {
      const api = resume({ primary, reloadAtCommit: "passed", lateLoad: true });
      expect(api.GetValue(row)).toBe("passed");
    });
    for (const writes of [false, true]) {
      describe(`${primary ? "primary" : "secondary"}, ${writes ? "read/write" : "read only"}`, () => {
        it("keeps committed rows after a crash when shared status was never known", () => {
          const api = resume({ primary, writes, initial: null, update: null, crash: true });
          expect(activity(api).deliveryWasResumed).toBe(true);
          expect(api.GetValue(row)).toBe("passed");
        });
        it.each(["passed", "failed"] as const)(
          "refreshes %s after an explicit unknown",
          (initial) => {
            const api = resume({ primary, writes, initial });
            expect(activity(api).deliveryWasResumed).toBe(true);
            expect(local(api).satisfiedStatusKnown).toBe(false);
            expect(api.GetValue(row)).toBe("unknown");
          },
        );
        it.each(["passed", "failed"] as const)(
          "does not transfer stale %s on silent exit",
          (initial) => {
            const api = resume({ primary, writes, initial });
            finish(api, "exit");
            expect(local(api).satisfiedStatusKnown).toBe(false);
            if (primary) expect(activity(api).objectiveSatisfiedStatusKnown).toBe(false);
            expect(shared(api)).toMatchObject({ satisfiedStatusKnown: false });
          },
        );
      });
    }
  }

  it("refreshes when state loads on the same player between the Choice and Initialize", () => {
    const api = resume({ restore: "reset", stopBeforeInitialize: true });
    expect(api.isInitialized()).toBe(false);
    expect(api.deserializeSequencingState(api.serializeSequencingState())).toBe(true);
    initialize(api, "reader");
    expect(api.GetValue(row)).toBe("unknown");
  });
  it.each([true, false])(
    "refreshes when state loads after a Choice while the previous SCO is initialized (primary=%s)",
    (primary) => {
      const api = resume({ primary, restore: "reset", choiceWhileRunning: true });
      expect(activity(api).deliveryWasResumed).toBe(true);
      expect(api.GetValue(row)).toBe("unknown");
    },
  );
  it("keeps the marker of a suspended SCO when state loads while another SCO runs", () => {
    const api = resume({ restore: "reset" });
    finish(api, "{target=second}choice", "suspend");
    api.reset();
    initialize(api, "second");
    const state = JSON.parse(api.serializeSequencingState());
    const reader = state.suspensionState.activityTree.children.find(
      (child: ActivitySettings) => child.id === "reader",
    );
    for (const objective of reader.objectives) objective.sharedSatisfactionWithdrawn = true;
    expect(api.deserializeSequencingState(JSON.stringify(state))).toBe(true);
    expect(local(api).sharedSatisfactionWithdrawn).toBe(true);
  });
  it("known limit: pre-resume state cannot distinguish identical old and newly committed rows", () => {
    expect(resume({ crash: true }).GetValue(row)).toBe("unknown");
  });

  it.each([
    { autoSaveOn: "commit" as const, expected: "passed" },
    { autoSaveOn: "navigate" as const, expected: "unknown" },
    { autoSaveOn: "never" as const, expected: "unknown" },
  ])(
    "known limit: a crash after commit keeps the new result only if state was saved with it (%j)",
    async ({ autoSaveOn, expected }) => {
      let stored: string | null = null;
      const persistence = {
        saveState: async (state: string) => {
          stored = state;
          return true;
        },
        loadState: async () => stored,
      };
      const reader: ActivitySettings = {
        ...leaf("reader"),
        deliveryControls: { objectiveSetByContent: true },
        objectives: [
          {
            objectiveID: "result",
            mapInfo: [
              {
                targetObjectiveID: "shared",
                readSatisfiedStatus: true,
                writeSatisfiedStatus: false,
              },
            ],
          },
        ],
      };
      const create = () =>
        new Scorm2004API({
          logLevel: LogLevelEnum.NONE,
          sequencingStatePersistence: { persistence, autoSaveOn, autoLoadOnInitialize: false },
          sequencing: {
            activityTree: {
              ...leaf("root"),
              sequencingControls: { flow: true, choice: true },
              children: [writer("first"), reader, writer("second"), leaf("last")],
            },
          },
        });
      let api = create();
      expect(api.processNavigationRequest("start")).toBe(true);
      initialize(api, "first");
      expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
      finish(api, "continue");
      api.reset();
      initialize(api, "reader");
      const rows = savedRows(api);
      finish(api, "{target=second}choice", "suspend");
      api.reset();
      initialize(api, "second");
      expect(api.SetValue("cmi.success_status", "unknown")).toBe("true");
      finish(api, "{target=last}choice");
      expect(await api.saveSequencingState()).toBe(true);

      api.reset();
      expect(api.processNavigationRequest("choice", "reader")).toBe(true);
      api.loadFromJSON(rows);
      initialize(api, "reader");
      expect(api.GetValue(row)).toBe("unknown");
      expect(api.SetValue(row, "passed")).toBe("true");
      expect(api.Commit("")).toBe("true");
      const committed = savedRows(api);
      await new Promise((resolve) => setTimeout(resolve, 0));

      api = create();
      expect(await api.loadSequencingState()).toBe(true);
      if (api.adl.sequencing.activityTree.currentActivity?.id !== "reader") {
        expect(api.processNavigationRequest("choice", "reader")).toBe(true);
      }
      api.loadFromJSON(committed);
      initialize(api, "reader");
      expect(api.GetValue(row)).toBe(expected);
    },
  );
  it("keeps a measure-based row when a cluster withdraws the mapped measure", () => {
    const map = { targetObjectiveID: "shared", readSatisfiedStatus: false };
    const api = new Scorm2004API({
      logLevel: LogLevelEnum.NONE,
      sequencing: {
        activityTree: {
          ...leaf("root"),
          sequencingControls: { flow: true, choice: true },
          children: [
            {
              ...leaf("cluster"),
              sequencingControls: { flow: true, choice: true },
              primaryObjective: {
                objectiveID: "score",
                mapInfo: [{ ...map, readNormalizedMeasure: false, writeNormalizedMeasure: true }],
              },
              children: [leaf("child")],
            },
            {
              ...leaf("reader"),
              objectives: [
                {
                  objectiveID: "result",
                  satisfiedByMeasure: true,
                  minNormalizedMeasure: 0.5,
                  mapInfo: [{ ...map, readNormalizedMeasure: true }],
                },
              ],
            },
            leaf("last"),
          ],
        },
      },
    });
    expect(api.serializeSequencingState()).not.toContain("sharedSatisfactionWithdrawn");
    expect(api.processNavigationRequest("start")).toBe(true);
    initialize(api, "child");
    expect(api.SetValue("cmi.score.scaled", "0.9")).toBe("true");
    finish(api, "{target=reader}choice");
    api.reset();
    initialize(api, "reader");
    expect(api.GetValue(row)).toBe("passed");
    const rows = savedRows(api);
    finish(api, "{target=child}choice", "suspend");
    api.reset();
    initialize(api, "child");
    finish(api, "{target=last}choice");
    expect(shared(api)).toMatchObject({ normalizedMeasureKnown: false });
    expect(local(api).satisfiedStatusKnown).toBe(false);
    api.reset();
    expect(api.processNavigationRequest("choice", "reader")).toBe(true);
    api.loadFromJSON(rows);
    initialize(api, "reader");
    expect(api.GetValue(row)).toBe("passed");
  });

  it("does not publish a seeded unknown to a separate write-only target", () => {
    const api = resume({ separateTarget: true });
    const passed = { satisfiedStatusKnown: true, satisfiedStatus: true };
    expect(shared(api, "other")).toMatchObject(passed);
    expect(api.GetValue(row)).toBe("unknown");
    finish(api, "exit");
    expect(shared(api, "other")).toMatchObject(passed);
  });

  it("records a fresh report after refresh", () => {
    const api = resume({ writes: true });
    expect(api.GetValue(row)).toBe("unknown");
    expect(api.SetValue(row, "passed")).toBe("true");
    finish(api, "exit");
    for (const value of [local(api), shared(api)]) {
      expect(value).toMatchObject({ satisfiedStatusKnown: true, satisfiedStatus: true });
    }
  });

  it.each(["reset", "rows first", "no rows"] as const)("refreshes with %s", (restore) => {
    expect(resume({ restore }).GetValue(row)).toBe("unknown");
  });
  it("refreshes when saved after choice and restored before Initialize", () => {
    expect(resume({ restore: "after choice" }).GetValue(row)).toBe("unknown");
  });
  it("keeps the row for legacy snapshots without a withdrawal marker", () => {
    expect(resume({ omit: "sharedSatisfactionWithdrawn" }).GetValue(row)).toBe("passed");
  });
  it("uses a later failed result after withdrawal", () => {
    expect(resume({ laterFailure: true }).GetValue(row)).toBe("failed");
  });
  it("keeps the reported row for a measure-based objective", () => {
    expect(resume({ measured: true }).GetValue(row)).toBe("passed");
  });
  it("keeps a fresh report across a second suspension", () => {
    const api = resume();
    expect(api.GetValue(row)).toBe("unknown");
    expect(api.SetValue(row, "passed")).toBe("true");
    const rows = savedRows(api);
    finish(api, "{target=last}choice", "suspend");
    api.reset();
    expect(api.processNavigationRequest("choice", "reader")).toBe(true);
    api.loadFromJSON(rows);
    initialize(api, "reader");
    expect(api.GetValue(row)).toBe("passed");
    expect(api.serializeSequencingState()).not.toContain("sharedSatisfactionWithdrawn");
  });
  it("keeps rows in a new attempt that follows a refreshed one", () => {
    const api = resume();
    finish(api, "{target=last}choice");
    api.reset();
    expect(api.processNavigationRequest("choice", "reader")).toBe(true);
    expect(activity(api).deliveryWasResumed).toBe(false);
    api.loadFromJSON({ cmi: { objectives: [{ id: "result", success_status: "passed" }] } });
    initialize(api, "reader");
    expect(api.GetValue(row)).toBe("passed");
    expect(api.serializeSequencingState()).not.toContain("sharedSatisfactionWithdrawn");
  });
  it.each([{ restore: "rows only" as const }, { suspend: false }])(
    "keeps rows outside a resumed attempt %j",
    (options) => {
      const api = resume(options);
      expect(activity(api).deliveryWasResumed).toBe(false);
      expect(api.GetValue(row)).toBe("passed");
    },
  );
  it.each(["failed", null] as const)(
    "preserves known shared status after update %s and silent exit",
    (update) => {
      const api = resume({ writes: true, update });
      expect(api.GetValue(row)).toBe(update ?? "passed");
      finish(api, "exit");
      expect(shared(api)).toMatchObject({
        satisfiedStatusKnown: true,
        satisfiedStatus: update === null,
      });
    },
  );
  it.each([true, false])(
    "keeps an own report when shared status was never written (tracked=%s)",
    (tracked) => {
      expect(resume({ tracked, initial: null, update: null }).GetValue(row)).toBe("passed");
    },
  );
  it("keeps unmapped and SCO-created rows", () => {
    const api = resume({ extraRows: true });
    expect(api.GetValue("cmi.objectives.1.id")).toBe("unmapped");
    expect(api.GetValue("cmi.objectives.1.success_status")).toBe("passed");
    expect(api.GetValue("cmi.objectives.2.id")).toBe("created");
    expect(api.GetValue("cmi.objectives.2.success_status")).toBe("failed");
  });
  it("keeps a report from an Initialize listener", () => {
    expect(resume({ listener: true }).GetValue(row)).toBe("failed");
  });
});
