import { afterEach, describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";
import { IHttpService } from "../../src/interfaces/services";
import { LogLevel, SequencingStateMetadata, Settings } from "../../src/types/api_types";

const sequencing = {
  activityTree: {
    id: "course",
    sequencingControls: { flow: true },
    children: [{ id: "sco1" }, { id: "sco2" }],
  },
};

const navigationSaveWarning = "Failed to auto-save sequencing state";

function hasWarning(logs: [LogLevel, string][], source: string, message: string): boolean {
  return logs.some(
    ([level, text]) =>
      level === LogLevelEnum.WARN && text.includes(source) && text.includes(message),
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe("SCORM 2004 sequencing persistence", () => {
  it("saves and restores tracking when persistence is configured after construction", async () => {
    let storedState: string | null = null;
    const saveState = vi.fn(async (state: string) => {
      storedState = state;
      return true;
    });
    const loadState = vi.fn(async () => storedState);
    const settings: Settings = {
      sequencingStatePersistence: {
        persistence: { saveState, loadState },
        autoLoadOnInitialize: false,
        autoSaveOn: "never",
      },
    };
    const metadata: SequencingStateMetadata = {
      learnerId: "learner",
      courseId: "course",
      attemptNumber: 2,
    };

    const source = new Scorm2004API({ sequencing, logLevel: LogLevelEnum.NONE });
    source.settings = settings;
    expect(source.processNavigationRequest("start")).toBe(true);
    expect(source.Initialize("")).toBe("true");
    expect(source.SetValue("cmi.progress_measure", "0.5")).toBe("true");
    expect(source.SetValue("cmi.score.scaled", "0")).toBe("true");
    expect(source.SetValue("cmi.exit", "suspend")).toBe("true");
    expect(source.SetValue("adl.nav.request", "suspendAll")).toBe("true");
    expect(source.Terminate("")).toBe("true");
    await expect(source.saveSequencingState(metadata)).resolves.toBe(true);
    expect(saveState).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      expect.objectContaining(metadata),
    );

    const onActivityDelivery = vi.fn();
    const restored = new Scorm2004API({
      sequencing: { ...sequencing, eventListeners: { onActivityDelivery } },
      logLevel: LogLevelEnum.NONE,
    });
    restored.settings = settings;
    expect(restored.getActivityTrackingData("sco1")?.score).toBeNull();
    await expect(restored.loadSequencingState(metadata)).resolves.toBe(true);
    expect(loadState).toHaveBeenCalledExactlyOnceWith(expect.objectContaining(metadata));
    expect(restored.getActivityTrackingData("sco1")).toMatchObject({
      progressMeasure: 0.5,
      attemptCompletionAmount: 0.5,
      attemptCompletionAmountStatus: true,
      score: 0,
    });
    expect(restored.processNavigationRequest("resumeAll")).toBe(true);
    expect(onActivityDelivery).toHaveBeenCalledWith(expect.objectContaining({ id: "sco1" }));
  });

  it("returns false and names the operation in each missing-configuration warning", async () => {
    const onLogMessage = vi.fn<(level: LogLevel, message: string) => void>();
    const api = new Scorm2004API({ logLevel: LogLevelEnum.WARN, onLogMessage });

    await expect(api.saveSequencingState()).resolves.toBe(false);
    await expect(api.loadSequencingState()).resolves.toBe(false);

    for (const operation of ["saveSequencingState", "loadSequencingState"]) {
      expect(
        hasWarning(onLogMessage.mock.calls, operation, "No persistence configuration provided"),
      ).toBe(true);
    }
  });

  it.each(["saved", "refused", "rejected"])(
    "snapshots direct navigation with a %s persistence result",
    async (outcome) => {
      vi.useFakeTimers();
      const onLogMessage = vi.fn<(level: LogLevel, message: string) => void>();
      const saveState = vi.fn(async (_state: string) => {
        if (outcome === "rejected") throw new Error("Storage unavailable");
        return outcome === "saved";
      });
      const api = new Scorm2004API({
        sequencing,
        logLevel: LogLevelEnum.WARN,
        onLogMessage,
        sequencingStatePersistence: {
          persistence: { saveState, loadState: vi.fn().mockResolvedValue(null) },
          compress: false,
          autoSaveOn: "navigate",
        },
      });

      expect(api.processNavigationRequest("choice", "missing")).toBe(false);
      expect(saveState).not.toHaveBeenCalled();
      expect(api.processNavigationRequest("start")).toBe(true);
      await vi.advanceTimersByTimeAsync(0);

      expect(saveState).toHaveBeenCalledOnce();
      expect(JSON.parse(saveState.mock.calls[0]![0])).toMatchObject({
        currentActivityId: "sco1",
      });
      expect(
        hasWarning(onLogMessage.mock.calls, "processNavigationRequest", navigationSaveWarning),
      ).toBe(outcome !== "saved");
    },
  );

  it("auto-saves successful sequencing writes and leaves unrelated or rejected writes alone", () => {
    const saveState = vi.fn().mockResolvedValue(true);
    const api = new Scorm2004API({
      sequencing,
      logLevel: LogLevelEnum.NONE,
      sequencingStatePersistence: {
        persistence: { saveState, loadState: vi.fn().mockResolvedValue(null) },
        autoLoadOnInitialize: false,
        autoSaveOn: "setValue",
      },
    });

    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.location", "page-2")).toBe("true");
    expect(api.SetValue("cmi.completion_status", "invalid")).toBe("false");
    expect(saveState).not.toHaveBeenCalled();

    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    expect(saveState).toHaveBeenCalledOnce();
    expect(api.GetValue("cmi.completion_status")).toBe("completed");
  });

  it.each([
    { autoSaveOn: undefined, saves: 1 },
    { autoSaveOn: "commit", saves: 1 },
    { autoSaveOn: "never", saves: 0 },
  ] as const)(
    "honors persistence mode $autoSaveOn when Commit is throttled",
    ({ autoSaveOn, saves }) => {
      vi.useFakeTimers();
      const saveState = vi.fn().mockResolvedValue(true);
      const api = new Scorm2004API({
        sequencing,
        logLevel: LogLevelEnum.NONE,
        sequencingStatePersistence: {
          persistence: { saveState, loadState: vi.fn().mockResolvedValue(null) },
          autoLoadOnInitialize: false,
          ...(autoSaveOn === undefined ? {} : { autoSaveOn }),
        },
      });
      api.settings = { throttleCommits: true, useAsynchronousCommits: true };

      try {
        expect(api.Initialize("")).toBe("true");
        expect(api.Commit("")).toBe("true");
        expect(saveState).toHaveBeenCalledTimes(saves);
        expect(vi.getTimerCount()).toBe(1);
      } finally {
        api.clearScheduledCommit();
      }
    },
  );

  it("rolls back prepared navigation when the termination commit fails", () => {
    const onActivityDelivery = vi.fn();
    const service: IHttpService = {
      processHttpRequest: vi
        .fn<IHttpService["processHttpRequest"]>()
        .mockReturnValueOnce({ result: "false", errorCode: 111 })
        .mockReturnValue({ result: "true" }),
      updateSettings: vi.fn(),
    };
    const api = new Scorm2004API(
      {
        sequencing: { ...sequencing, eventListeners: { onActivityDelivery } },
        logLevel: LogLevelEnum.NONE,
        lmsCommitUrl: "/commit",
      },
      service,
    );

    expect(api.processNavigationRequest("start")).toBe(true);
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.progress_measure", "0.5")).toBe("true");
    expect(api.SetValue("adl.nav.request", "continue")).toBe("true");
    const beforeTerminate = api.getActivityTrackingData("sco1");

    expect(api.Terminate("")).toBe("false");
    expect(api.GetLastError()).toBe("111");
    expect(api.getActivityTrackingData("sco1")).toEqual(beforeTerminate);
    expect(onActivityDelivery).toHaveBeenCalledOnce();

    expect(api.Terminate("")).toBe("true");
    expect(onActivityDelivery).toHaveBeenNthCalledWith(2, expect.objectContaining({ id: "sco2" }));
    expect(api.getActivityTrackingData("sco1")?.attemptCompletionAmount).toBe(0.5);
  });

  it("round-trips Unicode snapshot data with a configured persistence codec", () => {
    const api = new Scorm2004API({
      logLevel: LogLevelEnum.NONE,
      sequencingStatePersistence: {
        persistence: { saveState: vi.fn(), loadState: vi.fn() },
      },
    });
    const snapshot = '{"title":"Café 東京"}';
    const encoded = api.compressStateData(snapshot);

    expect(encoded).not.toBe(snapshot);
    expect(api.decompressStateData(encoded)).toBe(snapshot);
  });

  it("clears activity tracking while keeping the tree after sequencing reset", () => {
    const api = new Scorm2004API({ sequencing, logLevel: LogLevelEnum.NONE });
    expect(api.processNavigationRequest("start")).toBe(true);
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.progress_measure", "0.7")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    expect(api.getActivityTrackingData("sco1")).toMatchObject({
      progressMeasure: 0.7,
      attemptCompletionAmountStatus: true,
    });

    api.resetSequencingState();

    expect(api.getActivityTrackingData("sco1")).toMatchObject({
      progressMeasure: 0,
      attemptCompletionAmountStatus: false,
    });
    expect(api.getSequencingState().currentActivity).toBeNull();
  });
});
