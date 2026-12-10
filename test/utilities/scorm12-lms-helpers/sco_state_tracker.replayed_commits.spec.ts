import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScoStateTracker } from "../../../src/utilities/scorm12-lms-helpers/sco_state_tracker";

describe("ScoStateTracker repeated updates", () => {
  const firstAccess = new Date("2026-01-01T12:00:00Z");
  const nextAccess = new Date("2026-01-01T12:01:00Z");

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(firstAccess);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("does not count or notify the same commit twice, but refreshes last access", () => {
    const tracker = new ScoStateTracker();
    const listener = vi.fn();
    tracker.onStateChange(listener);
    const data = {
      core: {
        lesson_status: "completed",
        score: { raw: 80, min: 0, max: 100 },
        session_time: "0000:10:00.00",
        exit: "",
        lesson_location: "summary",
      },
      suspend_data: "checkpoint",
    };

    tracker.updateFromCmiData("lesson", data);
    vi.setSystemTime(nextAccess);
    tracker.updateFromCmiData("lesson", data);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(tracker.exportState()).toMatchObject([
      {
        lessonStatus: "completed",
        score: { raw: 80, min: 0, max: 100 },
        totalTime: "0000:10:00.00",
        firstLaunchTime: firstAccess,
        lastAccessTime: nextAccess,
      },
    ]);

    const restored = new ScoStateTracker();
    restored.importState(tracker.exportState());
    expect(restored.exportState()).toEqual(tracker.exportState());
  });

  it("reports an unknown SCO as unattempted and leaves tracking empty on launch", () => {
    const tracker = new ScoStateTracker();
    const listener = vi.fn();
    tracker.onStateChange(listener);

    tracker.markLaunched("unknown");

    expect(tracker.hasBeenAttempted("unknown")).toBe(false);
    expect(tracker.isCompleted("unknown")).toBe(false);
    expect(tracker.exportState()).toEqual([]);
    expect(listener).not.toHaveBeenCalled();
  });

  it("continues notifying listeners when an earlier listener throws", () => {
    const tracker = new ScoStateTracker();
    tracker.initializeSco("lesson", "Lesson");
    const error = new Error("listener failed");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const listener = vi.fn();
    tracker.onStateChange(() => {
      throw error;
    });
    tracker.onStateChange(listener);

    tracker.markLaunched("lesson");

    expect(log).toHaveBeenCalledWith("Error in state change listener:", error);
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({
        scoId: "lesson",
        currentState: expect.objectContaining({ attemptCount: 1 }),
      }),
    );
  });

  it("keeps an unknown incoming status at not attempted and records an explicit zero session", () => {
    const tracker = new ScoStateTracker();
    tracker.updateFromCmiData("lesson", {
      core: { lesson_status: "custom status", session_time: "00:00:00" },
    });

    expect(tracker.exportState()).toMatchObject([
      { lessonStatus: "not attempted", sessionTime: "00:00:00", totalTime: "0000:00:00.00" },
    ]);
  });
});
