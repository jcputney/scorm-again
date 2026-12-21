import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";

function create(onSequencingEnd?: () => void) {
  const sco = (id: string, write: boolean) => ({
    id,
    title: id,
    primaryObjective: {
      objectiveID: id,
      mapInfo: [
        {
          targetObjectiveID: "shared",
          readSatisfiedStatus: !write,
          readNormalizedMeasure: !write,
          writeSatisfiedStatus: write,
          writeNormalizedMeasure: write,
        },
      ],
    },
  });
  return new Scorm2004API({
    logLevel: LogLevelEnum.NONE,
    sequencing: {
      activityTree: {
        id: "root",
        title: "root",
        sequencingControls: { flow: true, choice: true },
        children: [sco("a", false), sco("b", true)],
      },
      eventListeners: { onSequencingEnd },
    },
  });
}

function suspend(api: Scorm2004API, source: string) {
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  expect(api.SetValue("adl.nav.request", "continue")).toBe("true");
  expect(api.Terminate("")).toBe("true");
  api.reset();
  expect(api.Initialize("")).toBe("true");
  expect(api.getSequencingState().currentActivity.id).toBe("b");
  expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
  expect(api.SetValue("cmi.score.scaled", "0.9")).toBe("true");
  if (source === "SCO") {
    expect(api.SetValue("adl.nav.request", "suspendAll")).toBe("true");
  } else {
    expect(api.processNavigationRequest("suspendAll")).toBe(true);
  }
  expect(api.Terminate("")).toBe("true");
}

function launch(api: Scorm2004API, resume: boolean) {
  if (resume) expect(api.processNavigationRequest("resumeAll")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  expect(api.getSequencingState().currentActivity.id).toBe(resume ? "b" : "a");
  const shared = api.adl.sequencing.overallSequencingProcess!.getGlobalObjectiveMap().get("shared");
  expect(shared).toMatchObject({
    satisfiedStatusKnown: true,
    satisfiedStatus: true,
    normalizedMeasureKnown: true,
    normalizedMeasure: 0.9,
  });
}

describe("Suspend All", () => {
  describe.each(["SCO", "LMS"])("requested by the %s", (source) => {
    it.each([true, false])("keeps the shared result on reuse (resumeAll=%s)", (resume) => {
      const api = create();
      suspend(api, source);
      api.reset();
      launch(api, resume);
    });
  });

  it("resumes a new player from state saved at onSequencingEnd after SCO suspension", () => {
    const save = vi.fn((): string => api.serializeSequencingState());
    const api = create(save);
    suspend(api, "SCO");
    expect(save).toHaveBeenCalledOnce();
    const restored = create();
    expect(restored.deserializeSequencingState(save.mock.results[0].value)).toBe(true);
    launch(restored, true);
  });
});
