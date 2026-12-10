import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CourseRollupCalculator } from "../../../src/utilities/scorm12-lms-helpers/course_rollup_calculator";
import { ScoStateTracker } from "../../../src/utilities/scorm12-lms-helpers/sco_state_tracker";

describe("CourseRollupCalculator status and scores", () => {
  let tracker: ScoStateTracker;

  beforeEach(() => {
    tracker = new ScoStateTracker();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
  });

  afterEach(() => vi.useRealTimers());

  it("reports an empty course as incomplete and unpassed", () => {
    const calculator = new CourseRollupCalculator(tracker);

    expect(calculator.isCourseComplete()).toBe(false);
    expect(calculator.isCoursePassed()).toBe(false);
  });

  it("supports any-passed and completion-only checks on the same mixed course", () => {
    tracker.updateFromCmiData("passed-sco", { core: { lesson_status: "passed" } });
    tracker.updateFromCmiData("failed-sco", { core: { lesson_status: "failed" } });
    tracker.initializeSco("unattempted-sco", "Unattempted");
    const calculator = new CourseRollupCalculator(tracker, { statusMethod: "any_passed" });

    expect(calculator.isCoursePassed()).toBe(true);
    expect(calculator.calculate().status).toBe("passed");

    calculator.setOptions({ statusMethod: "completion_only" });
    expect(calculator.isCoursePassed()).toBe(false);
    expect(calculator.calculate().status).toBe("incomplete");

    tracker.updateFromCmiData("unattempted-sco", { core: { lesson_status: "completed" } });
    expect(calculator.isCoursePassed()).toBe(true);
    expect(calculator.calculate().status).toBe("completed");
  });

  it("uses the default passing score and leaves a below-threshold course incomplete until it finishes", () => {
    tracker.updateFromCmiData("lesson", { core: { lesson_status: "completed" } });
    tracker.initializeSco("assessment", "Assessment");
    const calculator = new CourseRollupCalculator(tracker, {
      statusMethod: "score_threshold",
    });

    expect(calculator.isCoursePassed()).toBe(false);
    tracker.updateFromCmiData("assessment", { core: { score: { raw: 79 } } });
    expect(calculator.isCoursePassed()).toBe(false);
    expect(calculator.calculate().status).toBe("incomplete");

    tracker.updateFromCmiData("assessment", { core: { lesson_status: "completed" } });
    expect(calculator.calculate().status).toBe("failed");
    tracker.updateFromCmiData("assessment", { core: { score: { raw: 80 } } });
    expect(calculator.isCoursePassed()).toBe(true);
    expect(calculator.calculate().status).toBe("passed");
  });

  it("reports a complete course with no passing SCO at the default percentage threshold", () => {
    tracker.updateFromCmiData("lesson", { core: { lesson_status: "completed" } });
    const calculator = new CourseRollupCalculator(tracker, {
      statusMethod: "any_passed",
      completionMethod: "percentage",
    });

    expect(calculator.isCourseComplete()).toBe(true);
    expect(calculator.isCoursePassed()).toBe(false);
    expect(calculator.calculateCompletionPercentage()).toBe(100);
    expect(calculator.calculate().status).toBe("completed");
  });

  it("reports completion when all SCOs finish without submitting a score", () => {
    tracker.updateFromCmiData("lesson", { core: { lesson_status: "completed" } });
    const calculator = new CourseRollupCalculator(tracker, { statusMethod: "score_threshold" });

    expect(calculator.calculate()).toMatchObject({ status: "completed", score: undefined });
    expect(calculator.isCoursePassed()).toBe(false);
  });

  it("scores a persisted raw-only result on its own scale and emits a percentage for scaled-only SCOs", () => {
    tracker.initializeSco("raw-only", "Raw");
    tracker.initializeSco("scaled-only", "Scaled");
    tracker.importState(
      tracker.exportState().map((state) => ({
        ...state,
        score: state.id === "raw-only" ? { raw: 50, min: 20, max: 60 } : { scaled: 0.5 },
      })),
    );
    const calculator = new CourseRollupCalculator(tracker, {
      scoreMethod: "weighted",
    });

    expect(calculator.calculate()).toMatchObject({
      score: 62.5,
      scoResults: [
        { id: "raw-only", score: 50 },
        { id: "scaled-only", score: 50 },
      ],
    });
  });

  it("uses a default scale for restored raw scores without bounds", () => {
    tracker.initializeSco("assessment", "Assessment");
    tracker.importState(tracker.exportState().map((state) => ({ ...state, score: { raw: 90 } })));

    expect(new CourseRollupCalculator(tracker).calculateScore()).toBe(90);
  });

  it("ignores persisted scores without access times when selecting the most recent score", () => {
    tracker.initializeSco("imported", "Imported");
    tracker.importState(tracker.exportState().map((state) => ({ ...state, score: { raw: 95 } })));
    const calculator = new CourseRollupCalculator(tracker, { scoreMethod: "last" });

    expect(calculator.calculateScore()).toBeUndefined();
    tracker.updateFromCmiData("assessment", {
      core: { lesson_status: "completed", score: { raw: 60 } },
    });
    vi.setSystemTime(new Date("2026-01-01T12:01:00Z"));
    tracker.updateFromCmiData("review", {
      core: { lesson_status: "completed", score: { raw: 75 } },
    });
    expect(calculator.calculateScore()).toBe(75);
  });
});
