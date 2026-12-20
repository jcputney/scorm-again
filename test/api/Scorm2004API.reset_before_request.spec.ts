import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";

function ended(shared: boolean, suspend = false, onDelivery?: (api: Scorm2004API) => void) {
  const api: Scorm2004API = new Scorm2004API({
    logLevel: LogLevelEnum.NONE,
    sequencing: {
      activityTree: {
        id: "root",
        title: "Root",
        sequencingControls: { flow: true, choice: true },
        children: ["a", "b"].map((id) => ({
          id,
          title: id,
          deliveryControls: { objectiveSetByContent: true },
          primaryObjective: {
            objectiveID: "obj-" + id,
            mapInfo: shared
              ? [
                  {
                    targetObjectiveID: "G",
                    writeSatisfiedStatus: true,
                    writeNormalizedMeasure: true,
                  },
                ]
              : [],
          },
          completionThreshold: {
            completedByMeasure: true,
            minProgressMeasure: id === "a" ? 0.4 : 0.8,
          },
          sharedDataMaps: [
            { targetID: "urn:store:" + id, readSharedData: true, writeSharedData: true },
          ],
        })),
      },
      eventListeners: {
        onActivityDelivery: (activity) => {
          if (activity.id === "b") onDelivery?.(api);
        },
      },
    },
  });
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
  expect(api.SetValue("cmi.score.scaled", "0.9")).toBe("true");
  expect(api.SetValue("cmi.objectives.0.success_status", "passed")).toBe("true");
  if (suspend) expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
  expect(api.Terminate("")).toBe("true");
  return api;
}

function rows(api: Scorm2004API) {
  expect(api.Initialize("")).toBe("true");
  const count = api.GetValue("cmi.objectives._count");
  return {
    count,
    objectives: Array.from({ length: Number(count) }, (_, i) => {
      const get = (field: string) => api.GetValue(`cmi.objectives.${i}.${field}`);
      return {
        id: get("id"),
        success: get("success_status"),
        score: get("score.scaled"),
        completion: get("completion_status"),
        progress: get("progress_measure"),
      };
    }),
  };
}

describe.each([false, true])("reset around navigation (shared=%s)", (shared) => {
  it.each(["b", "a", "resume"])("shows the same objectives in either order for %s", (target) => {
    const resume = target === "resume";
    function launch(resetFirst: boolean) {
      const api = ended(shared, resume);
      if (resetFirst) api.reset();
      expect(api.processNavigationRequest("choice", resume ? "a" : target)).toBe(true);
      if (!resetFirst) api.reset();
      return rows(api);
    }
    const expected = launch(false);
    expect(expected).toMatchObject({
      count: "1",
      objectives: [
        {
          id: target === "b" ? "obj-b" : "obj-a",
          success: resume || shared ? "passed" : "unknown",
          score: shared ? "0.9" : "",
        },
      ],
    });
    expect(launch(true)).toEqual(expected);
  });

  it("ends a silent new attempt with the same result in either order", () => {
    const [before, after] = [true, false].map((resetFirst) => {
      const api = ended(shared);
      if (resetFirst) api.reset();
      expect(api.processNavigationRequest("choice", "a")).toBe(true);
      if (!resetFirst) api.reset();
      expect(api.Initialize("")).toBe("true");
      expect(api.Terminate("")).toBe("true");
      return api.getActivityTrackingData("a")?.successStatus;
    });
    expect(before).toBe(after);
    if (!shared) expect(before).toBe("unknown");
  });
});

it("resets inside delivery while the new activity is active", () => {
  let active;
  const api = ended(false, false, (player) => {
    active = player.getSequencingState().currentActivity.isActive;
    player.reset(undefined, { preserveListeners: true, resetTotalTime: true });
  });
  expect(api.processNavigationRequest("choice", "b")).toBe(true);
  expect(active).toBe(true);
  expect(rows(api)).toMatchObject({ count: "1", objectives: [{ id: "obj-b" }] });
});

it("keeps objectives loaded by the host between reset and delivery", () => {
  const api = ended(false);
  api.reset();
  api.loadFromJSON({ objectives: [{ id: "host", success_status: "failed" }] });
  expect(api.processNavigationRequest("choice", "b")).toBe(true);
  expect(rows(api)).toMatchObject({
    count: "2",
    objectives: [{ id: "host", success: "failed" }, { id: "obj-b" }],
  });
});

it("restores the current objective on Initialize without navigation", () => {
  const api = ended(false);
  api.reset();
  expect(rows(api)).toEqual({
    count: "1",
    objectives: [
      { id: "obj-a", success: "passed", score: "", completion: "unknown", progress: "" },
    ],
  });
});

it("replaces the outgoing threshold and shared data maps on delivery", () => {
  const api = ended(false);
  api.reset();
  expect(api.processNavigationRequest("choice", "b")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  expect(api.GetValue("cmi.completion_threshold")).toBe("0.8");
  expect(api.GetValue("adl.data._count")).toBe("1");
  expect(api.GetValue("adl.data.0.id")).toBe("urn:store:b");
});
