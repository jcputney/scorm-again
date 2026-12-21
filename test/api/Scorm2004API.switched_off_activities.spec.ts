import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import {
  RuleActionType,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";
import type { ActivitySettings } from "../../src/types/sequencing_types";
import { LogLevelEnum } from "../../src/constants/enums";

const a = { id: "a", title: "A" };
const b = { id: "b", title: "B" };
const off = { id: "off", title: "Off", isAvailable: false };
function cluster(id: string, children: ActivitySettings[]): ActivitySettings {
  return { id, title: id, sequencingControls: { flow: true, choice: true }, children };
}

function create(children: ActivitySettings[], flow = true) {
  const delivered: string[] = [];
  const api = new Scorm2004API({
    logLevel: LogLevelEnum.NONE,
    sequencing: {
      activityTree: { ...cluster("root", children), sequencingControls: { flow, choice: true } },
      eventListeners: {
        onActivityDelivery: (activity) => {
          delivered.push(activity.id);
        },
      },
    },
  });
  return { api, delivered };
}

function finish(api: Scorm2004API, request: string) {
  expect(api.SetValue("adl.nav.request", request)).toBe("true");
  expect(api.Terminate("")).toBe("true");
}

function blockedChoice(api: Scorm2004API, target: string) {
  const prediction = api.GetValue(`adl.nav.request_valid.choice.{target=${target}}`);
  finish(api, `{target=${target}}choice`);
  expect.soft(prediction).toBe("false");
}

describe("LMS switched-off activities", () => {
  const bank = cluster("bank", [off, { ...b, isAvailable: false }]);
  it.each([
    ["a bank with all children off", bank, "completed", "passed"],
    ["a nested bank with all children off", cluster("outer", [bank]), "completed", "passed"],
    ["a cluster without children", cluster("empty", []), "unknown", "unknown"],
  ] as const)("rolls up a alongside %s", (_, other, completionStatus, successStatus) => {
    const { api } = create([a, other]);
    expect(api.processNavigationRequest("start")).toBe(true);
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
    finish(api, "exitAll");
    const root = api.adl.sequencing.activityTree.root!;
    expect([root.completionStatus, root.successStatus]).toEqual([completionStatus, successStatus]);
  });

  it("omits a bank with no enabled leaves from both measure denominators", () => {
    const { api } = create([a, bank]);
    api.processNavigationRequest("start");
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.score.scaled", "0.8")).toBe("true");
    expect(api.SetValue("cmi.progress_measure", "0.6")).toBe("true");
    finish(api, "exitAll");
    const root = api.adl.sequencing.activityTree.root!;
    expect([root.objectiveNormalizedMeasure, root.attemptCompletionAmount]).toEqual([0.8, 0.6]);
  });

  it.each(["never", "once"] as const)(
    "omits a switched-off SCO from the score with selectionTiming %s",
    (selectionTiming) => {
      const api = new Scorm2004API({
        logLevel: LogLevelEnum.NONE,
        sequencing: {
          activityTree: {
            ...cluster("root", [a, off]),
            sequencingControls: { flow: true, choice: true, selectionTiming },
          },
        },
      });
      expect(api.processNavigationRequest("start")).toBe(true);
      expect(api.Initialize("")).toBe("true");
      expect(api.SetValue("cmi.score.scaled", "0.8")).toBe("true");
      expect(api.SetValue("cmi.progress_measure", "0.6")).toBe("true");
      finish(api, "exitAll");
      const root = api.adl.sequencing.activityTree.root!;
      expect([root.objectiveNormalizedMeasure, root.attemptCompletionAmount]).toEqual([0.8, 0.6]);
    },
  );

  it("starts the second SCO with Flow off when the first is switched off", () => {
    const { api, delivered } = create([off, a], false);
    api.processNavigationRequest("start");
    expect(delivered).toEqual(["a"]);
  });

  it("bypasses Skip for the only enabled SCO", () => {
    const { api, delivered } = create([
      off,
      {
        ...a,
        sequencingRules: {
          preConditionRules: [
            { action: RuleActionType.SKIP, conditions: [{ condition: RuleConditionType.ALWAYS }] },
          ],
        },
      },
    ]);
    api.processNavigationRequest("start");
    expect(delivered).toEqual(["a"]);
  });

  it("still requires Flow for a lone enabled cluster", () => {
    const { api, delivered } = create([off, cluster("bank", [a])], false);
    api.processNavigationRequest("start");
    expect(delivered).toEqual([]);
  });

  describe.each(["a", "bank"])("after switching off %s", (target) => {
    it.each(["restoreSequencingState", "deserializeSequencingState"])(
      "allows only resume via %s",
      (method) => {
        const first = target === "a" ? a : cluster("bank", [a]);
        const saved = create([first, b]).api;
        saved.processNavigationRequest("start");
        expect(saved.Initialize("")).toBe("true");
        finish(saved, "suspendAll");

        const { api, delivered } = create([{ ...first, isAvailable: false }, b]);
        if (method === "restoreSequencingState") {
          const state = saved.adl.sequencing.overallSequencingProcess!.getSequencingState();
          expect(
            api.adl.sequencing.overallSequencingProcess!.restoreSequencingState(
              JSON.parse(JSON.stringify(state)),
            ),
          ).toBe(true);
        } else {
          expect(api.deserializeSequencingState(saved.serializeSequencingState())).toBe(true);
        }
        api.processNavigationRequest("resumeAll");
        expect(api.Initialize("")).toBe("true");
        expect(delivered).toEqual(["a"]);
        finish(api, "continue");
        api.reset();
        expect(api.Initialize("")).toBe("true");
        expect(delivered).toEqual(["a", "b"]);
        expect.soft(api.adl.sequencing.activityTree.getActivity(target)?.isAvailable).toBe(false);
        blockedChoice(api, "a");
        expect(delivered).toEqual(["a", "b"]);
      },
    );
  });

  it.each(["bank", "a", "b"])("blocks Choice to %s in a switched-off bank", (target) => {
    const { api, delivered } = create([
      { id: "intro", title: "Intro" },
      { ...cluster("bank", [a, cluster("nested", [b])]), isAvailable: false },
    ]);
    api.processNavigationRequest("start");
    expect(api.Initialize("")).toBe("true");
    blockedChoice(api, target);
    expect(delivered).toEqual(["intro"]);
  });
});
