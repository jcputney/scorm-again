import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";
import { Settings } from "../../src/types/api_types";

// replaceWithAnotherScormAPI is for the same learner and attempt (SN 4.2.1), so
// this API keeps its activity tree. SN 4.2.1.1: the tree must follow what the SCO
// reports, which after the replacement is the new API's cmi and adl.
const launch = (scos: string[], settings: Settings = {}) => {
  const api = new Scorm2004API({
    ...settings,
    logLevel: LogLevelEnum.NONE,
    sequencing: {
      activityTree: {
        id: "root",
        sequencingControls: { flow: true },
        children: scos.map((id) => ({ id })),
      },
    },
  });
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  return api;
};

const report = (api: Scorm2004API, completion: string, success: string, scaled: string) => {
  expect(api.SetValue("cmi.completion_status", completion)).toBe("true");
  expect(api.SetValue("cmi.success_status", success)).toBe("true");
  expect(api.SetValue("cmi.score.scaled", scaled)).toBe("true");
};

describe("replaceWithAnotherScormAPI with an activity tree", () => {
  it("rolls up and commits what the SCO reports after the replacement", () => {
    const api = launch(["sco"]);
    report(api, "incomplete", "failed", "0.2");
    const replacement = launch(["sco"]);
    report(replacement, "completed", "passed", "0.9");

    api.replaceWithAnotherScormAPI(replacement);
    expect(api.SetValue("cmi.score.scaled", "0.95")).toBe("true");
    expect(api.Terminate("")).toBe("true");

    const sco = api.getSequencingState().rootActivity?.children[0];
    expect([sco?.completionStatus, sco?.successStatus]).toEqual(["completed", "passed"]);
    expect(api.renderCommitObject(true)).toMatchObject({
      completionStatus: "completed",
      successStatus: "passed",
      score: { scaled: 0.95 },
    });
  });

  it("reports navigation validity from this API's tree in the new adl.nav", () => {
    const api = launch(["sco1", "sco2", "sco3"]);
    expect(api.SetValue("adl.nav.request", "continue")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    api.reset();
    expect(api.Initialize("")).toBe("true");
    expect(api.GetValue("adl.nav.request_valid.previous")).toBe("true");

    // The replacement's own tree is at its first activity, where previous is not valid.
    api.replaceWithAnotherScormAPI(launch(["only"]));
    expect(api.getSequencingState().currentActivity?.id).toBe("sco2");
    expect(api.GetValue("adl.nav.request_valid.previous")).toBe("true");
    expect(api.SetValue("adl.nav.request", "previous")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    expect(api.getSequencingState().currentActivity?.id).toBe("sco1");
  });

  it("uses the replacement's record of what the SCO set", () => {
    const api = launch(["sco"]);
    const replacement = launch(["sco"]);
    expect(replacement.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(replacement.SetValue("cmi.success_status", "unknown")).toBe("true");

    api.replaceWithAnotherScormAPI(replacement);
    expect(api.Terminate("")).toBe("true");

    // The SCO set success_status, so the LMS must not mark the activity satisfied.
    expect(api.getSequencingState().rootActivity?.children[0]?.successStatus).toBe("unknown");
  });

  it("records writes made through either API after the replacement", () => {
    const api = launch(["sco"]);
    const replacement = launch(["sco"]);
    api.replaceWithAnotherScormAPI(replacement);

    // Both APIs now share one cmi, so a write through either one counts.
    expect(replacement.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(replacement.SetValue("cmi.success_status", "unknown")).toBe("true");
    expect(api.Terminate("")).toBe("true");

    expect(api.getSequencingState().rootActivity?.children[0]?.successStatus).toBe("unknown");
  });

  it("shows listeners the replacement's no-credit result during the replacement", () => {
    const seen: unknown[] = [];
    const build = (listen: boolean) =>
      new Scorm2004API({
        logLevel: LogLevelEnum.NONE,
        sequencing: {
          activityTree: {
            id: "root",
            sequencingControls: { flow: true },
            children: [{ id: "sco1" }, { id: "sco2" }],
          },
          ...(listen && {
            eventListeners: {
              onNavigationValidityUpdate: () =>
                seen.push(api.renderCommitObject(false).runtimeData.cmi.score.raw),
            },
          }),
        },
      });
    const api = build(true);
    api.loadFromJSON({
      cmi: { credit: "no-credit", success_status: "passed", score: { raw: "80" } },
    });
    const replacement = build(false);
    for (const target of [api, replacement]) {
      expect(target.processNavigationRequest("start")).toBe(true);
      expect(target.Initialize("")).toBe("true");
      expect(target.SetValue("cmi.score.raw", "30")).toBe("true");
    }

    seen.length = 0;
    api.replaceWithAnotherScormAPI(replacement);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((raw) => Number(raw) === 30)).toBe(true);
    expect(Number(api.renderCommitObject(false).runtimeData.cmi.score.raw)).toBe(30);
  });

  it("saves the new adl.nav with the sequencing state", async () => {
    let saved = "";
    const api = launch(["sco1", "sco2"], {
      sequencingStatePersistence: {
        persistence: {
          saveState: async (state: string) => {
            saved = state;
            return true;
          },
          loadState: async () => null,
        },
        autoLoadOnInitialize: false,
        autoSaveOn: "never",
        compress: false,
      },
    });
    api.replaceWithAnotherScormAPI(launch(["sco1", "sco2"]));
    expect(api.SetValue("adl.nav.request", "continue")).toBe("true");

    await expect(api.saveSequencingState()).resolves.toBe(true);
    expect(JSON.parse(saved).adlNavState.request).toBe("continue");
  });
});
