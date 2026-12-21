import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";

const write = {
  targetObjectiveID: "shared",
  readSatisfiedStatus: false,
  readNormalizedMeasure: false,
  readCompletionStatus: false,
  readProgressMeasure: false,
  writeSatisfiedStatus: true,
  writeNormalizedMeasure: true,
  writeCompletionStatus: true,
  writeProgressMeasure: true,
  writeRawScore: true,
  writeMinScore: true,
  writeMaxScore: true,
};
function create({
  content = true,
  byMeasure = false,
  secondary = false,
  tracked = true,
  statusAtEnd = false,
} = {}) {
  const objective = {
    objectiveID: "result",
    satisfiedByMeasure: byMeasure,
    minNormalizedMeasure: 0.8,
    mapInfo: [write],
  };
  const sco = (id: string) => ({
    id,
    title: id,
    deliveryControls: {
      tracked: id !== "a" || tracked,
      objectiveSetByContent: id !== "a" || content,
      completionSetByContent: id !== "a" || content,
    },
    primaryObjective: secondary ? { objectiveID: "main" } : objective,
    objectives: secondary ? [objective] : [],
    rollupConsiderations: { measureSatisfactionIfActive: !statusAtEnd },
  });
  return new Scorm2004API({
    logLevel: LogLevelEnum.NONE,
    sequencing: {
      activityTree: {
        id: "root",
        title: "root",
        sequencingControls: { flow: true, choice: true },
        children: [sco("a"), sco("b"), { id: "end", title: "end" }],
      },
    },
  });
}
function launch(api: Scorm2004API, id: string) {
  api.reset();
  expect(api.Initialize("")).toBe("true");
  expect(api.getSequencingState().currentActivity.id).toBe(id);
}
function start(options?: Parameters<typeof create>[0]) {
  const api = create(options);
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  return api;
}
function set(api: Scorm2004API, key: string, value: string) {
  expect(api.SetValue(key, value), key).toBe("true");
}
function finish(api: Scorm2004API, request = "{target=end}choice") {
  set(api, "adl.nav.request", request);
  expect(api.Terminate("")).toBe("true");
}
const shared = (api: Scorm2004API) =>
  api.adl.sequencing.overallSequencingProcess!.getGlobalObjectiveMap().get("shared");
const first = {
  satisfiedStatusKnown: true,
  satisfiedStatus: true,
  normalizedMeasureKnown: true,
  normalizedMeasure: 0.9,
  completionStatusKnown: true,
  completionStatus: "completed",
  progressMeasureKnown: true,
  progressMeasure: 0.8,
  rawScoreKnown: true,
  rawScore: "90",
  minScoreKnown: true,
  minScore: "0",
  maxScoreKnown: true,
  maxScore: "100",
};
const newer = {
  ...first,
  satisfiedStatus: false,
  normalizedMeasure: 0.1,
  completionStatus: "incomplete",
  progressMeasure: 0.2,
  rawScore: "11",
  minScore: "1",
  maxScore: "101",
};
function report(api: Scorm2004API, result: typeof first, secondary = false) {
  const prefix = secondary ? "cmi.objectives.1" : "cmi";
  if (secondary) expect(api.GetValue(prefix + ".id")).toBe("result");
  set(api, prefix + ".success_status", result.satisfiedStatus ? "passed" : "failed");
  set(api, prefix + ".score.scaled", String(result.normalizedMeasure));
  set(api, prefix + ".completion_status", result.completionStatus);
  set(api, prefix + ".progress_measure", String(result.progressMeasure));
  set(api, prefix + ".score.raw", result.rawScore);
  set(api, prefix + ".score.min", result.minScore);
  set(api, prefix + ".score.max", result.maxScore);
}
function resume(options: Parameters<typeof create>[0] = {}, restore = false) {
  let api = start(options);
  if (options.content !== false) report(api, first, options.secondary);
  set(api, "cmi.exit", "suspend");
  finish(api, "continue");
  if (options.content !== false) expect(shared(api)).toMatchObject(first);
  if (restore) {
    const saved = api.serializeSequencingState();
    api = create(options);
    expect(api.deserializeSequencingState(saved)).toBe(true);
  }
  launch(api, "b");
  report(api, newer, options.secondary);
  finish(api, "{target=a}choice");
  expect(shared(api)).toMatchObject(newer);
  launch(api, "a");
  return api;
}

/** @spec SCORM 2004 SN 4th Ed. SM.7, TB.2.3 and UP.4 */
describe("shared results on a resumed attempt", () => {
  it("keeps the newer scaled score and statuses after a silent resume", () => {
    const api = start();
    set(api, "cmi.success_status", "passed");
    set(api, "cmi.score.scaled", "0.9");
    set(api, "cmi.completion_status", "completed");
    set(api, "cmi.exit", "suspend");
    finish(api, "continue");
    launch(api, "b");
    set(api, "cmi.success_status", "failed");
    set(api, "cmi.score.scaled", "0.1");
    set(api, "cmi.completion_status", "incomplete");
    finish(api, "{target=a}choice");
    launch(api, "a");
    finish(api);
    expect(shared(api)).toMatchObject({
      satisfiedStatus: false,
      normalizedMeasure: 0.1,
      completionStatus: "incomplete",
    });
  });
  it.each([false, true])("keeps the newer result on a silent resume (restore=%s)", (restore) => {
    const api = resume({}, restore);
    finish(api);
    expect(shared(api)).toMatchObject(newer);
  });
  it("keeps a secondary objective's newer result", () => {
    const api = resume({ secondary: true });
    finish(api);
    expect(shared(api)).toMatchObject(newer);
  });
  it("publishes only the repeated score", () => {
    const api = resume();
    set(api, "cmi.score.scaled", "0.9");
    finish(api);
    expect(shared(api)).toMatchObject({ ...newer, normalizedMeasure: 0.9 });
  });
  it("publishes repeated progress and raw score independently", () => {
    const api = resume();
    set(api, "cmi.progress_measure", "0.8");
    set(api, "cmi.score.raw", "90");
    finish(api);
    expect(shared(api)).toMatchObject({ ...newer, progressMeasure: 0.8, rawScore: "90" });
  });
  it("publishes only the repeated statuses", () => {
    const api = resume();
    set(api, "cmi.success_status", "passed");
    set(api, "cmi.completion_status", "completed");
    finish(api);
    expect(shared(api)).toMatchObject({
      ...newer,
      satisfiedStatus: true,
      completionStatus: "completed",
    });
  });
  it.each([false, true])("derives satisfaction only from a reported score (report=%s)", (score) => {
    const api = resume({ byMeasure: true });
    if (score) set(api, "cmi.score.scaled", "0.9");
    finish(api);
    expect(shared(api)).toMatchObject(
      score ? { ...newer, satisfiedStatus: true, normalizedMeasure: 0.9 } : newer,
    );
  });
  it("publishes default completion when a silent resumed SCO retries Terminate", () => {
    const api = start({ content: false });
    set(api, "cmi.exit", "suspend");
    finish(api, "continue");
    launch(api, "b");
    set(api, "cmi.exit", "suspend");
    finish(api, "{target=a}choice");
    launch(api, "a");
    set(api, "adl.nav.request", "{target=end}choice");
    vi.spyOn(api, "storeData").mockReturnValueOnce({ result: "false", errorCode: 391 });
    expect(api.Terminate("")).toBe("false");
    expect(api.Terminate("")).toBe("true");
    expect(shared(api)).toMatchObject({
      satisfiedStatusKnown: true,
      satisfiedStatus: true,
      completionStatusKnown: true,
      completionStatus: "completed",
    });
  });
  it("publishes automatic defaults after a silent suspension", () => {
    const api = resume({ content: false });
    finish(api);
    expect(shared(api)).toMatchObject({
      ...newer,
      satisfiedStatus: true,
      completionStatus: "completed",
    });
  });
  it.each(["continue", "suspendAll"])(
    "clears the shared statuses when a resumed SCO without a result reports unknown (%s)",
    (request) => {
      const api = start();
      set(api, "cmi.exit", "suspend");
      finish(api, "continue");
      launch(api, "b");
      report(api, newer);
      finish(api, "{target=a}choice");
      launch(api, "a");
      set(api, "cmi.success_status", "unknown");
      set(api, "cmi.completion_status", "unknown");
      finish(api, request);
      expect(shared(api)).toMatchObject({
        ...newer,
        satisfiedStatusKnown: false,
        completionStatusKnown: false,
        completionStatus: "unknown",
      });
    },
  );
  it.each([false, true])("publishes every field at Suspend All (secondary=%s)", (secondary) => {
    const api = start({ secondary });
    report(api, first, secondary);
    finish(api, "suspendAll");
    expect(shared(api)).toMatchObject(first);
    const restored = create({ secondary });
    expect(restored.deserializeSequencingState(api.serializeSequencingState())).toBe(true);
    expect(shared(restored)).toMatchObject(first);
  });
  it("keeps every field when the host initializes the same player after Suspend All", () => {
    const api = start();
    report(api, first);
    finish(api, "suspendAll");
    launch(api, "a");
    expect(shared(api)).toMatchObject(first);
  });
  it.each([false, true])(
    "publishes a status held back at Suspend All when the attempt ends (secondary=%s)",
    (secondary) => {
      const options = { byMeasure: true, statusAtEnd: true, secondary };
      let api = start(options);
      set(api, secondary ? "cmi.objectives.1.score.scaled" : "cmi.score.scaled", "0.9");
      for (let session = 0; session < 2; session++) {
        finish(api, "suspendAll");
        expect(shared(api)).toMatchObject({ normalizedMeasure: 0.9, satisfiedStatusKnown: false });
        const saved = api.serializeSequencingState();
        api = create(options);
        expect(api.deserializeSequencingState(saved)).toBe(true);
        expect(api.processNavigationRequest("resumeAll")).toBe(true);
        launch(api, "a");
      }
      finish(api);
      expect(shared(api)).toMatchObject({ satisfiedStatusKnown: true, satisfiedStatus: true });
    },
  );
  it("publishes a held back status after the LMS suspends and resumes in the same player", () => {
    const api = start({ byMeasure: true, statusAtEnd: true });
    set(api, "cmi.score.scaled", "0.9");
    expect(api.processNavigationRequest("suspendAll")).toBe(true);
    expect(api.Terminate("")).toBe("true");
    expect(shared(api)?.satisfiedStatusKnown).toBe(false);
    expect(api.processNavigationRequest("resumeAll")).toBe(true);
    launch(api, "a");
    finish(api);
    expect(shared(api)).toMatchObject({ satisfiedStatusKnown: true, satisfiedStatus: true });
  });
  it.each(["sequencing state only", "complete state"])(
    "publishes a held back status when the final commit fails once (%s)",
    (kind) => {
      const options = { byMeasure: true, statusAtEnd: true };
      const suspended = start(options);
      set(suspended, "cmi.score.scaled", "0.9");
      finish(suspended, "suspendAll");
      const api = create(options);
      if (kind === "complete state") {
        const saved = suspended.serializeSequencingState();
        expect(api.deserializeSequencingState(saved)).toBe(true);
      } else {
        const saved = suspended.adl.sequencing.overallSequencingProcess!.getSequencingState();
        const process = api.adl.sequencing.overallSequencingProcess!;
        expect(process.restoreSequencingState(JSON.parse(JSON.stringify(saved)))).toBe(true);
      }
      expect(api.processNavigationRequest("resumeAll")).toBe(true);
      launch(api, "a");
      vi.spyOn(api, "storeData").mockReturnValueOnce({ result: "false", errorCode: 391 });
      set(api, "adl.nav.request", "{target=end}choice");
      expect(api.Terminate("")).toBe("false");
      expect(shared(api)?.satisfiedStatusKnown).toBe(false);
      finish(api);
      expect(shared(api)).toMatchObject({ satisfiedStatusKnown: true, satisfiedStatus: true });
    },
  );
  it("ignores untracked results at Suspend All", () => {
    const api = start({ tracked: false });
    report(api, first);
    finish(api, "suspendAll");
    expect(shared(api)?.normalizedMeasureKnown).toBeFalsy();
    expect(shared(api)?.completionStatusKnown).toBeFalsy();
  });
});

/** SN-4-19 note: a SCO writes only what it reports. Without a progress amount it reports no completion. */
describe("Suspend All in a SCO that completes by progress amount", () => {
  it.each([
    [true, false, undefined, "completed"],
    [false, false, undefined, "completed"],
    [true, true, undefined, "completed"],
    [false, true, undefined, "completed"],
    [true, false, "0.3", "incomplete"],
    [true, true, "0.3", "incomplete"],
    [true, false, "0.9", "completed"],
  ])(
    "content=%s reads=%s progress %s leaves the shared completion %s",
    (content, reads, progress, expected) => {
      const api = new Scorm2004API({
        logLevel: LogLevelEnum.NONE,
        sequencing: {
          activityTree: {
            id: "root",
            title: "root",
            sequencingControls: { flow: true, choice: true },
            children: [
              { id: "x", title: "x", primaryObjective: { objectiveID: "x", mapInfo: [write] } },
              {
                id: "a",
                title: "a",
                completionThreshold: { completedByMeasure: true, minProgressMeasure: 0.8 },
                deliveryControls: { completionSetByContent: content },
                primaryObjective: {
                  objectiveID: "a",
                  mapInfo: [{ ...write, readCompletionStatus: reads }],
                },
              },
            ],
          },
        },
      });
      expect(api.processNavigationRequest("start")).toBe(true);
      expect(api.Initialize("")).toBe("true");
      set(api, "cmi.completion_status", "completed");
      finish(api, "continue");
      launch(api, "a");
      if (reads) expect(api.GetValue("cmi.objectives.0.completion_status")).toBe("completed");
      if (progress) set(api, "cmi.progress_measure", progress);
      finish(api, "suspendAll");
      expect(shared(api)).toMatchObject({
        completionStatusKnown: true,
        completionStatus: expected,
      });
    },
  );
});

describe("attempt progress in saved sequencing state", () => {
  const make = () =>
    new Scorm2004API({
      logLevel: LogLevelEnum.NONE,
      sequencing: {
        activityTree: {
          id: "R",
          title: "R",
          sequencingControls: { flow: true, choice: true },
          children: ["a", "b"].map((id) => ({
            id,
            title: id,
            deliveryControls: { completionSetByContent: false },
          })),
        },
      },
    });

  it("keeps a reported incomplete after restoreSequencingState and a silent resume", () => {
    const first = make();
    expect(first.processNavigationRequest("start")).toBe(true);
    expect(first.Initialize("")).toBe("true");
    expect(first.SetValue("cmi.completion_status", "incomplete")).toBe("true");
    expect(first.SetValue("adl.nav.request", "suspendAll")).toBe("true");
    expect(first.Terminate("")).toBe("true");
    const saved = first.getSequencingService().getOverallSequencingProcess()!.getSequencingState();

    const next = make();
    expect(
      next
        .getSequencingService()
        .getOverallSequencingProcess()!
        .restoreSequencingState(JSON.parse(JSON.stringify(saved))),
    ).toBe(true);
    expect(next.processNavigationRequest("resumeAll")).toBe(true);
    expect(next.getSequencingState().currentActivity?.id).toBe("a");
    expect(next.Initialize("")).toBe("true");
    expect(next.SetValue("adl.nav.request", "continue")).toBe("true");
    expect(next.Terminate("")).toBe("true");
    expect(next.getSequencingState().currentActivity?.id).toBe("b");
    expect(next.adl.sequencing.activityTree.getActivity("a")!.completionStatus).toBe("incomplete");
  });
});
