import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";
import type { ActivitySettings } from "../../src/types/sequencing_types";
import {
  RollupActionType,
  RollupConditionOperator,
  RollupConditionType,
  RollupConsiderationType,
} from "../../src/cmi/scorm2004/sequencing/rollup_rules";
import {
  RuleActionType,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";

const leaf = (id: string): ActivitySettings => ({ id, title: id });
const flow = { flow: true };
const launch = (
  children = ["a", "b", "c"].map(leaf),
  rollupRules?: ActivitySettings["rollupRules"],
) => {
  const api = new Scorm2004API({
    logLevel: LogLevelEnum.NONE,
    sequencing: {
      activityTree: { ...leaf("root"), sequencingControls: flow, children, rollupRules },
    },
  });
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  return api;
};

const finish = (api: Scorm2004API, status: string, request?: string) => {
  if (status !== "silent") {
    const completion = { passed: "completed", failed: "incomplete" }[status] ?? "unknown";
    expect(api.SetValue("cmi.completion_status", completion)).toBe("true");
    expect(api.SetValue("cmi.success_status", status)).toBe("true");
  }
  expect(api.Commit("")).toBe("true");
  if (request) {
    if (request !== "exitAll")
      expect(api.GetValue("adl.nav.request_valid." + request)).toBe("true");
    expect(api.SetValue("adl.nav.request", request)).toBe("true");
  }
  expect(api.Terminate("")).toBe("true");
  if (request && request !== "exitAll") {
    api.reset();
    expect(api.Initialize("")).toBe("true");
  }
};

const unknown = { completionStatus: "unknown", successStatus: "unknown" };
const passed = { completionStatus: "completed", successStatus: "passed" };
const failed = { completionStatus: "incomplete", successStatus: "failed" };

describe("default course rollup (SN RB.1.2 b and RB.1.3 b)", () => {
  it.each([
    { reports: ["failed"], expected: unknown },
    { reports: ["passed"], expected: unknown },
    { reports: ["passed", "failed"], expected: unknown },
    { reports: ["passed", "failed", "passed"], expected: failed },
    { reports: ["passed", "passed", "passed"], expected: passed },
  ])("commits $expected after $reports", ({ reports, expected }) => {
    const api = launch();
    reports.forEach((status, i) =>
      finish(api, status, i + 1 < reports.length ? "continue" : undefined),
    );
    expect(api.renderCommitObject(true)).toMatchObject(expected);
  });

  it("waits for a silent SCO when content controls both statuses", () => {
    const api = launch([
      leaf("a"),
      {
        ...leaf("b"),
        deliveryControls: { completionSetByContent: true, objectiveSetByContent: true },
      },
    ]);
    finish(api, "failed", "continue");
    finish(api, "silent");
    expect(api.renderCommitObject(true)).toMatchObject(unknown);
  });

  it("waits for the remaining child in a nested cluster", () => {
    const api = launch([
      { ...leaf("cluster"), sequencingControls: flow, children: ["a", "b"].map(leaf) },
    ]);
    finish(api, "failed");
    expect(api.renderCommitObject(true)).toMatchObject(unknown);
  });

  it("omits an unattempted optional child", () => {
    const api = launch([
      leaf("a"),
      {
        ...leaf("b"),
        rollupConsiderations: {
          requiredForSatisfied: "ifAttempted",
          requiredForNotSatisfied: "ifAttempted",
          requiredForCompleted: "ifAttempted",
          requiredForIncomplete: "ifAttempted",
        },
      },
    ]);
    finish(api, "failed");
    expect(api.renderCommitObject(true)).toMatchObject(failed);
  });

  it("omits an untracked child", () => {
    const api = launch([leaf("a"), { ...leaf("b"), deliveryControls: { tracked: false } }]);
    finish(api, "passed");
    expect(api.renderCommitObject(true)).toMatchObject(passed);
  });

  it("keeps both statuses unknown when the first SCO passes and requests exitAll", () => {
    const api = launch();
    finish(api, "passed", "exitAll");
    expect(api.renderCommitObject(true)).toMatchObject(unknown);
  });

  it("waits for content to report completion on the last silent SCO", () => {
    const api = launch([
      leaf("a"),
      { ...leaf("b"), deliveryControls: { completionSetByContent: true } },
    ]);
    finish(api, "passed", "continue");
    finish(api, "silent");
    expect(api.renderCommitObject(true).completionStatus).toBe("unknown");
  });

  it("leaves a cluster with an unopened child unknown and continues to the next SCO", () => {
    const api = launch([
      {
        ...leaf("cluster"),
        sequencingControls: flow,
        children: [
          leaf("a"),
          {
            ...leaf("b"),
            sequencingRules: {
              preConditionRules: [
                {
                  action: RuleActionType.SKIP,
                  conditions: [{ condition: RuleConditionType.ALWAYS }],
                },
              ],
            },
          },
        ],
      },
      leaf("c"),
    ]);
    finish(api, "passed", "continue");
    expect(api.getSequencingState().currentActivity.id).toBe("c");
    finish(api, "passed");
    expect(api.renderCommitObject(true)).toMatchObject(unknown);
  });

  it("keeps a legacy failure until every SCO reports after a retry", () => {
    const original = launch();
    finish(original, "failed", "continue");
    expect(original.renderCommitObject(false)).toMatchObject(unknown);
    // Older saves have only the flattened activity state and recorded a failure here.
    const state = JSON.parse(original.serializeSequencingState());
    delete state.suspensionState;
    Object.assign(state.sequencing.activityStates.root, failed, {
      objectiveSatisfiedStatusKnown: true,
      objectiveSatisfiedStatus: false,
    });
    const api = launch();
    expect(api.deserializeSequencingState(JSON.stringify(state))).toBe(true);
    expect(api.renderCommitObject(false)).toMatchObject(failed);
    finish(api, "passed", "previous");
    finish(api, "passed", "continue");
    expect(api.renderCommitObject(false)).toMatchObject(failed);
    finish(api, "passed", "continue");
    finish(api, "passed");
    expect(api.renderCommitObject(true)).toMatchObject(passed);
  });

  it.each([
    { reports: ["failed"], expected: failed },
    { reports: ["passed"], expected: unknown },
    { reports: ["passed", "passed", "passed"], expected: passed },
  ])("gives $expected after $reports with the documented early rules", ({ reports, expected }) => {
    const rule = (action: RollupActionType, early: boolean) => ({
      action,
      consideration: early ? RollupConsiderationType.ANY : RollupConsiderationType.ALL,
      conditions: [
        {
          condition:
            action === RollupActionType.SATISFIED || action === RollupActionType.NOT_SATISFIED
              ? RollupConditionType.SATISFIED
              : RollupConditionType.COMPLETED,
          ...(early ? { operator: RollupConditionOperator.NOT } : {}),
        },
      ],
    });
    const api = launch(undefined, {
      rules: [
        rule(RollupActionType.NOT_SATISFIED, true),
        rule(RollupActionType.SATISFIED, false),
        rule(RollupActionType.INCOMPLETE, true),
        rule(RollupActionType.COMPLETED, false),
      ],
    });
    reports.forEach((status, i) =>
      finish(api, status, i + 1 < reports.length ? "continue" : undefined),
    );
    expect(api.renderCommitObject(true)).toMatchObject(expected);
  });

  it("keeps the earlier pass when a sibling has unknown success on retry", () => {
    const api = launch();
    finish(api, "passed", "continue");
    finish(api, "passed", "continue");
    finish(api, "passed", "previous");
    expect(api.renderCommitObject(false)).toMatchObject(passed);
    finish(api, "unknown", "previous");
    expect(api.renderCommitObject(false)).toMatchObject(passed);
    finish(api, "failed");
    expect(api.renderCommitObject(true)).toMatchObject({
      completionStatus: "incomplete",
      successStatus: "passed",
    });
  });
});
