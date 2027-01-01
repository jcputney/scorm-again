import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import {
  RuleActionType,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";
import {
  RollupActionType,
  RollupConditionType,
  RollupConditionCombination,
  RollupConsiderationType,
} from "../../src/cmi/scorm2004/sequencing/rollup_rules";
import type { ActivitySettings } from "../../src/types/sequencing_types";

const leaf = (id: string): ActivitySettings => ({ id, title: id });
const course = (...children: ActivitySettings[]): ActivitySettings => ({
  ...leaf("root"),
  sequencingControls: { flow: true, choice: true },
  children,
});
const always = (action: RuleActionType) => ({
  action,
  conditions: [{ condition: RuleConditionType.ALWAYS }],
});
const post = (action: RuleActionType) => ({ postConditionRules: [always(action)] });
const create = (activityTree: ActivitySettings, onNavigationValidityUpdate = vi.fn()) =>
  new Scorm2004API({
    logLevel: 5,
    sequencing: { activityTree, eventListeners: { onNavigationValidityUpdate } },
  });
function open(api = new Scorm2004API({ logLevel: 5 })) {
  expect(api.Initialize("")).toBe("true");
  return api;
}
function start(tree: ActivitySettings, update = vi.fn()) {
  const api = create(tree, update);
  expect(api.processNavigationRequest("start")).toBe(true);
  return open(api);
}
function finish(api: Scorm2004API, request?: string) {
  if (request) expect(api.SetValue("adl.nav.request", request)).toBe("true");
  expect(api.Terminate("")).toBe("true");
}
const nav = "adl.nav.request";
const valid = "adl.nav.request_valid.";

describe("SCO navigation vocabulary", () => {
  it.each(["choice", "jump", "start", "resumeAll", "retry", "retryAll"])(
    "rejects %s without replacing continue",
    (request) => {
      const api = open();
      expect(api.SetValue(nav, "continue")).toBe("true");
      for (const value of [request, "_" + request]) {
        expect(api.SetValue(nav, value)).toBe("false");
        expect(api.GetLastError()).toBe("406");
        expect(api.GetValue(nav)).toBe("continue");
      }
    },
  );
  it("accepts SCO requests and legacy prefixes", () => {
    const api = open();
    for (const value of [
      "continue",
      "previous",
      "exit",
      "exitAll",
      "abandon",
      "abandonAll",
      "suspendAll",
    ]) {
      expect(api.SetValue(nav, value)).toBe("true");
      expect(api.SetValue(nav, "_" + value)).toBe("true");
    }
    for (const value of ["{target=X}choice", "{target=X}jump", "_none_"])
      expect(api.SetValue(nav, value)).toBe("true");
  });
});

describe("jump validity syntax", () => {
  it.each(["jump", "jump.X", "jump.{target=X"])("reports 301 for %s", (suffix) => {
    const api = open();
    expect(api.GetValue(valid + suffix)).toBe("false");
    expect(api.GetLastError()).toBe("301");
  });
  it("accepts a complete target", () => {
    const api = open(new Scorm2004API({ scoItemIds: ["X"] }));
    expect(api.GetValue(valid + "jump.{target=X}")).toBe("true");
    expect(api.GetLastError()).toBe("0");
  });
});

describe("unevaluated targets", () => {
  it.each(["choice", "jump"])("returns unknown for %s without a source", (kind) => {
    const api = open();
    expect(api.GetValue(valid + kind + ".{target=x}")).toBe("unknown");
    expect(api.GetLastError()).toBe("0");
  });
  it.each(["choice", "jump"])("returns unknown for %s with empty sequencing settings", (kind) => {
    const api = open(new Scorm2004API({ sequencing: {} }));
    expect(api.GetValue(valid + kind + ".{target=x}")).toBe("unknown");
  });
  it.each([[], ["y"]].map((scoItemIds) => ({ scoItemIds })))(
    "rejects targets absent from the LMS list %j",
    ({ scoItemIds }) => {
      const api = open(new Scorm2004API({ scoItemIds }));
      expect(api.GetValue(valid + "choice.{target=x}")).toBe("false");
    },
  );
});

describe("hiddenFromChoice during Terminate", () => {
  const sequencingRules = { preConditionRules: [always(RuleActionType.HIDE_FROM_CHOICE)] };
  function tree(cluster: boolean) {
    return course(leaf("A"), {
      ...course({ ...leaf("E"), ...(!cluster && { sequencingRules }) }),
      id: "group",
      ...(cluster && { sequencingRules }),
    });
  }
  it.each([false, true])("ends A before refusing E (hidden cluster %s)", (cluster) => {
    const update = vi.fn();
    const api = start(tree(cluster), update);
    expect(api.GetValue(valid + "choice.{target=E}")).toBe("false");
    expect(update.mock.lastCall?.[0].choice.E).toBe("false");
    expect(api.SetValue("cmi.success_status", "failed")).toBe("true");
    finish(api, "{target=E}choice");
    expect(api.getSequencingState().currentActivity).toMatchObject({
      id: "A",
      isActive: false,
      objectiveSatisfiedStatusKnown: true,
      objectiveSatisfiedStatus: false,
    });
    expect(api.getSequencingState().rootActivity.isActive).toBe(true);
  });
  it("keeps A open on an LMS choice", () => {
    const api = start(tree(false));
    expect(api.processNavigationRequest("choice", "E")).toBe(false);
    expect(api.getSequencingState().currentActivity.isActive).toBe(true);
    expect(api.SetValue("cmi.location", "here")).toBe("true");
  });
  it.each(["unavailable", "choice off"])("keeps A active for %s", (reason) => {
    const tree = course(leaf("A"), { ...leaf("E"), isAvailable: reason !== "unavailable" });
    tree.sequencingControls!.choice = reason !== "choice off";
    const api = start(tree);
    finish(api, "{target=E}choice");
    expect(api.getSequencingState().currentActivity.isActive).toBe(true);
  });
  it("keeps A active when a Disabled rule follows the hide rule", () => {
    const rules = [always(RuleActionType.HIDE_FROM_CHOICE), always(RuleActionType.DISABLED)];
    const api = start(
      course({ ...leaf("A"), sequencingRules: post(RuleActionType.CONTINUE) }, leaf("B"), {
        ...leaf("E"),
        sequencingRules: { preConditionRules: rules },
      }),
    );
    finish(api, "{target=E}choice");
    expect(api.getSequencingState().currentActivity).toMatchObject({ id: "A", isActive: true });
  });
  it("keeps A active for a missing target", () => {
    const api = start(tree(false));
    finish(api, "{target=missing}choice");
    expect(api.getSequencingState().currentActivity.isActive).toBe(true);
  });
});

describe("single SCO root", () => {
  const actions = [
    RuleActionType.EXIT_PARENT,
    RuleActionType.EXIT_ALL,
    RuleActionType.CONTINUE,
    RuleActionType.PREVIOUS,
    "never",
    "none",
  ] as const;
  for (const request of [undefined, "exit"]) {
    it.each(request ? actions : [...actions, RuleActionType.RETRY, RuleActionType.RETRY_ALL])(
      "ends once for %s with " + (request || "no request"),
      (action) => {
        const onNavigationRequest = vi.fn(),
          onSequencingSessionEnd = vi.fn(),
          onActivityDelivery = vi.fn();
        const rules =
          action === "none"
            ? []
            : action === "never"
              ? [
                  {
                    action: RuleActionType.RETRY,
                    conditions: [{ condition: RuleConditionType.NEVER }],
                  },
                ]
              : [always(action)];
        const api = new Scorm2004API({
          logLevel: 5,
          sequencing: {
            activityTree: { ...leaf("root"), sequencingRules: { postConditionRules: rules } },
            eventListeners: { onNavigationRequest, onSequencingSessionEnd, onActivityDelivery },
          },
        });
        expect(api.processNavigationRequest("start")).toBe(true);
        open(api);
        onNavigationRequest.mockClear();
        finish(api, request);
        expect(onNavigationRequest.mock.calls).toEqual([["exit", undefined]]);
        expect(onSequencingSessionEnd.mock.calls).toEqual([
          [{ reason: "exit_all", navigationRequest: "exit" }],
        ]);
        expect(onActivityDelivery).toHaveBeenCalledTimes(1);
        expect(api.getSequencingState()).toMatchObject({
          isInitialized: true,
          isActive: false,
          currentActivity: null,
          rootActivity: { isActive: false, attemptCount: 1 },
        });
      },
    );
  }
  it.each([RuleActionType.RETRY, RuleActionType.RETRY_ALL])(
    "retries the root on exit with %s",
    (action) => {
      const api = start({ ...leaf("root"), sequencingRules: post(action) });
      finish(api, "exit");
      expect(api.getSequencingState().currentActivity).toMatchObject({
        id: "root",
        isActive: true,
        attemptCount: 2,
      });
    },
  );
  it("ends on exit without retry", () => {
    const api = start(leaf("root"));
    finish(api, "exit");
    expect(api.getSequencingState().currentActivity).toBeNull();
  });
});

describe("Terminate without navigation", () => {
  const tree = () =>
    course({ ...leaf("A"), sequencingRules: post(RuleActionType.CONTINUE) }, leaf("B"));
  it.each([undefined, "_none_"])("waits after request %s", (request) => {
    const api = start(tree());
    if (request) expect(api.SetValue(nav, "continue")).toBe("true");
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    finish(api, request);
    expect(api.getSequencingState().currentActivity).toMatchObject({
      id: "A",
      isActive: false,
      completionStatus: "completed",
    });
    expect(api.getSequencingState().rootActivity.isActive).toBe(true);
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(api.getSequencingState().currentActivity.id).toBe("B");
  });
  it("rolls up without running an ancestor exit rule", () => {
    const api = start({
      ...course(leaf("A")),
      sequencingRules: { exitConditionRules: [always(RuleActionType.EXIT)] },
    });
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    finish(api);
    expect(api.getSequencingState().rootActivity).toMatchObject({
      isActive: true,
      completionStatus: "completed",
    });
    expect(api.getSequencingState().currentActivity.id).toBe("A");
  });
  it.each([false, true])("runs deferred continue on LMS exit (reload %s)", (reload) => {
    let api = start(tree());
    finish(api);
    expect(api.getSequencingState().currentActivity.id).toBe("A");
    if (reload) {
      const saved = api.serializeSequencingState();
      api = create(tree());
      expect(api.deserializeSequencingState(saved)).toBe(true);
    }
    expect(api.processNavigationRequest("exit")).toBe(true);
    expect(api.getSequencingState().currentActivity.id).toBe("B");
  });
  it("applies deferred ancestor exit and previous after rollup", () => {
    const conditions = [{ condition: RuleConditionType.COMPLETED }];
    const cluster = {
      ...course(leaf("3"), leaf("4"), leaf("5")),
      id: "2",
      sequencingRules: {
        exitConditionRules: [{ action: RuleActionType.EXIT, conditions }],
        postConditionRules: [{ action: RuleActionType.PREVIOUS, conditions }],
      },
      rollupRules: {
        rules: [
          {
            action: RollupActionType.COMPLETED,
            consideration: RollupConsiderationType.AT_LEAST_PERCENT,
            minimumPercent: 0.5,
            conditionCombination: RollupConditionCombination.ANY,
            conditions: [
              { condition: RollupConditionType.COMPLETED },
              { condition: RollupConditionType.OBJECTIVE_MEASURE_KNOWN },
            ],
          },
        ],
      },
    };
    const api = start(course(leaf("1"), cluster, leaf("6")));
    const visits = [api.getSequencingState().currentActivity.id];
    for (let i = 0; i < 7; i++) {
      if (i) {
        api.reset();
        open(api);
      }
      if (i === 1 || i === 3)
        expect(api.SetValue("cmi.completion_status", "incomplete")).toBe("true");
      if (i === 2) expect(api.SetValue("cmi.success_status", "failed")).toBe("true");
      if (i === 6) expect(api.SetValue("cmi.score.scaled", "0.25")).toBe("true");
      expect(api.SetValue("cmi.exit", "normal")).toBe("true");
      finish(api);
      expect(api.processNavigationRequest(i < 4 ? "continue" : "previous")).toBe(true);
      visits.push(api.getSequencingState().currentActivity.id);
    }
    expect(visits).toEqual(["1", "3", "4", "5", "6", "5", "4", "1"]);
  });
  it.each(["previous", "choice", "jump"])(
    "preserves deferred rules through refusal and preview before %s",
    (request) => {
      const api = start(
        course(
          { ...leaf("A"), sequencingRules: post(RuleActionType.CONTINUE) },
          leaf("B"),
          leaf("C"),
        ),
      );
      finish(api);
      expect(api.processNavigationRequest("choice", "missing")).toBe(false);
      api.previewNavigationRequest("previous");
      api.refreshNavigationValidity();
      expect(api.processNavigationRequest(request, "C")).toBe(true);
      expect(api.getSequencingState().currentActivity.id).toBe("B");
    },
  );
  it("runs deferred rules once without replacing the first session result", () => {
    const api = start(tree());
    expect(api.SetValue("cmi.success_status", "failed")).toBe("true");
    finish(api);
    const first = api.getSequencingState().currentActivity;
    api.reset();
    open(api);
    expect(api.GetValue(valid + "choice.{target=B}")).toBe("true");
    expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
    finish(api, "exit");
    expect(api.getSequencingState().currentActivity.id).toBe("B");
    expect(first).toMatchObject({ objectiveSatisfiedStatus: false, attemptCount: 1 });
  });
  it.each([
    ["normal", "sco"],
    ["normal", "lms"],
    ["suspend", "sco"],
    ["suspend", "lms"],
  ])("records a second visit after a reload (exit %s, request from %s)", (exit, source) => {
    const first = start(tree());
    expect(first.SetValue("cmi.completion_status", "incomplete")).toBe("true");
    expect(first.SetValue("cmi.exit", exit)).toBe("true");
    finish(first);
    const api = create(tree());
    expect(api.deserializeSequencingState(first.serializeSequencingState())).toBe(true);
    open(api);
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(api.SetValue("cmi.exit", "normal")).toBe("true");
    finish(api, source === "sco" ? "continue" : undefined);
    if (source === "lms") expect(api.processNavigationRequest("continue")).toBe(true);
    const state = api.getSequencingState();
    expect(state.currentActivity.id).toBe("B");
    expect(state.rootActivity.children[0]).toMatchObject({
      completionStatus: "completed",
      attemptCount: 1,
    });
  });
  it.each(["exitAll", "abandon", "abandonAll", "suspendAll"])(
    "discards pending rules on %s",
    (request) => {
      const api = start(tree());
      finish(api);
      api.processNavigationRequest(request);
      expect(api.getSequencingState().currentActivity?.id).not.toBe("B");
    },
  );
  it("keeps deferred rules when a later termination commit fails", () => {
    let saved = true;
    const api = new Scorm2004API({
      logLevel: 5,
      lmsCommitUrl: "/commit",
      httpService: {
        processHttpRequest: () =>
          saved ? { result: "true", errorCode: 0 } : { result: "false", errorCode: 391 },
        updateSettings: () => undefined,
      },
      sequencing: { activityTree: tree() },
    });
    expect(api.processNavigationRequest("start")).toBe(true);
    open(api);
    finish(api);
    api.reset();
    open(api);
    expect(api.SetValue(nav, "exit")).toBe("true");
    saved = false;
    expect(api.Terminate("")).toBe("false");
    expect(api.getSequencingState().currentActivity.id).toBe("A");
    saved = true;
    expect(api.Terminate("")).toBe("true");
    expect(api.getSequencingState().currentActivity.id).toBe("B");
  });
  it("consumes a deferred exit once even without delivery", () => {
    const api = start(course(leaf("A"), leaf("B")));
    finish(api);
    expect(api.processNavigationRequest("exit")).toBe(true);
    expect(api.processNavigationRequest("exit")).toBe(false);
  });
  it("skips the locally suspended lesson's deferred postconditions", () => {
    const api = start(tree());
    expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
    finish(api);
    expect(api.processNavigationRequest("exit")).toBe(true);
    expect(api.getSequencingState().currentActivity.id).toBe("A");
  });
  it("runs continue on explicit exit", () => {
    const api = start(tree());
    finish(api, "exit");
    expect(api.getSequencingState().currentActivity.id).toBe("B");
  });
  it("preserves local suspension", () => {
    const api = start(tree());
    expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
    finish(api);
    expect(api.getSequencingState().currentActivity).toMatchObject({
      id: "A",
      isActive: false,
      isSuspended: true,
    });
  });
  it.each(["choice", "exit", "exitAll", "suspendAll"])("preserves later LMS %s", (request) => {
    const api = start(course(leaf("A"), leaf("B")));
    finish(api);
    const result = api.processNavigationRequest(request, request === "choice" ? "B" : undefined);
    expect(result).toBe(true);
    if (request === "choice") expect(api.getSequencingState().currentActivity.id).toBe("B");
    if (request === "suspendAll") {
      const restored = create(course(leaf("A"), leaf("B")));
      expect(restored.deserializeSequencingState(api.serializeSequencingState())).toBe(true);
      expect(restored.processNavigationRequest("resumeAll")).toBe(true);
      expect(restored.getSequencingState().currentActivity.id).toBe("A");
    }
  });
});

describe("shared objective changes during suspension", () => {
  const status = "cmi.objectives.0.success_status";
  const scaled = "cmi.objectives.0.score.scaled";
  const tree = () =>
    course(
      {
        ...leaf("writer"),
        primaryObjective: {
          objectiveID: "result",
          mapInfo: [
            {
              targetObjectiveID: "shared",
              readSatisfiedStatus: false,
              readNormalizedMeasure: false,
              writeSatisfiedStatus: true,
              writeNormalizedMeasure: true,
            },
          ],
        },
      },
      {
        ...leaf("reader"),
        objectives: [
          {
            objectiveID: "mapped",
            mapInfo: [
              {
                targetObjectiveID: "shared",
                readSatisfiedStatus: true,
                readNormalizedMeasure: true,
              },
            ],
          },
          { objectiveID: "local" },
        ],
      },
      leaf("last"),
    );
  function resume(request: string, clear: "status" | "measure" | "both" | "neither", all = false) {
    const api = start(tree());
    expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
    expect(api.SetValue("cmi.score.scaled", "0.8")).toBe("true");
    finish(api, "continue");
    api.reset();
    open(api);
    expect(api.GetValue(status)).toBe("passed");
    expect(api.GetValue(scaled)).toBe("0.8");
    expect(api.SetValue("cmi.objectives.1.success_status", "failed")).toBe("true");
    expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
    finish(api, request === "choice" ? "{target=last}choice" : "suspendAll");
    const saved = JSON.parse(api.serializeSequencingState());
    for (const map of all
      ? [
          saved.globalObjectiveMap,
          saved.sequencing.globalObjectiveMap,
          saved.suspensionState.globalObjectives,
        ]
      : [saved.globalObjectiveMap]) {
      map.shared.satisfiedStatusKnown = clear === "measure" || clear === "neither";
      map.shared.satisfiedStatus = false;
      map.shared.normalizedMeasureKnown = clear === "status" || clear === "neither";
      map.shared.normalizedMeasure = 0.4;
    }
    const restored = create(tree());
    expect(restored.deserializeSequencingState(JSON.stringify(saved))).toBe(true);
    expect(
      restored.processNavigationRequest(request, request === "choice" ? "reader" : undefined),
    ).toBe(true);
    return open(restored);
  }
  it.each(["choice", "resumeAll"])("drops withdrawn values on %s", (request) => {
    const api = resume(request, "both");
    expect.soft(api.GetValue(status)).toBe("unknown");
    expect.soft(api.GetValue(scaled)).toBe("");
    expect.soft(api.GetLastError()).toBe("403");
    expect(api.GetValue("cmi.objectives.1.success_status")).toBe("failed");
  });
  it("ignores a __proto__ id missing from the other saved maps", () => {
    const saved = JSON.parse(start(tree()).serializeSequencingState());
    Object.defineProperty(saved.globalObjectiveMap, "__proto__", {
      value: { satisfiedStatusKnown: false, normalizedMeasureKnown: false },
      enumerable: true,
    });
    try {
      create(tree()).deserializeSequencingState(JSON.stringify(saved));
      expect(Object.keys(Object.prototype)).toEqual([]);
    } finally {
      delete (Object.prototype as Record<string, unknown>).satisfiedStatusKnown;
      delete (Object.prototype as Record<string, unknown>).normalizedMeasureKnown;
    }
  });
  it("drops values cleared in every saved map", () => {
    const api = resume("choice", "both", true);
    expect.soft(api.GetValue(status)).toBe("unknown");
    expect(api.GetValue(scaled)).toBe("");
  });
  it("keeps a known measure when status is cleared", () => {
    const api = resume("choice", "status");
    expect(api.GetValue(status)).toBe("unknown");
    expect(api.GetValue(scaled)).toBe("0.4");
  });
  it("keeps a known status when measure is cleared", () => {
    const api = resume("resumeAll", "measure");
    expect(api.GetValue(status)).toBe("failed");
    expect(api.GetValue(scaled)).toBe("");
    expect(api.GetLastError()).toBe("403");
  });
  it("uses known shared values", () => {
    const api = resume("resumeAll", "neither");
    expect(api.GetValue(status)).toBe("failed");
    expect(api.GetValue(scaled)).toBe("0.4");
  });
});
