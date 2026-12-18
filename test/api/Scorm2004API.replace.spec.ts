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
