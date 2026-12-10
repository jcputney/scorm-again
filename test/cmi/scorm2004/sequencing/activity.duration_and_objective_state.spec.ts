import { Activity, ActivityObjective } from "../../../../src/cmi/scorm2004/sequencing/activity";
import { CompletionStatus } from "../../../../src/constants/enums";
import { Scorm2004ValidationError } from "../../../../src/exceptions/scorm2004_exceptions";

describe("activity duration and objective state", () => {
  it.each([
    "attemptAbsoluteDurationLimit",
    "activityAbsoluteDurationLimit",
    "attemptExperiencedDuration",
    "activityExperiencedDuration",
    "attemptAbsoluteDurationValue",
    "attemptExperiencedDurationValue",
    "activityAbsoluteDurationValue",
    "activityExperiencedDurationValue",
  ] as const)("preserves %s when invalid duration data is rejected", (field) => {
    const activity = new Activity("lesson");
    activity[field] = "PT3M";
    expect(() => {
      activity[field] = "invalid-duration";
    }).toThrow(Scorm2004ValidationError);
    expect(activity[field]).toBe("PT3M");
  });

  it("restores known score fields for the primary and secondary objectives without marking them dirty", () => {
    const source = new Activity("lesson");
    source.primaryObjective = new ActivityObjective("primary");
    const secondary = new ActivityObjective("secondary", { description: "Practice score" });
    source.addObjective(secondary);
    source.primaryObjective.rawScore = "8";
    source.primaryObjective.minScore = "0";
    source.primaryObjective.maxScore = "10";
    secondary.rawScore = "6";
    secondary.minScore = "1";
    secondary.maxScore = "9";

    const restored = new Activity("lesson");
    const primary = new ActivityObjective("primary");
    const practice = new ActivityObjective("secondary");
    restored.primaryObjective = primary;
    restored.addObjective(practice);
    restored.applyObjectiveStateSnapshot(source.getObjectiveStateSnapshot());

    expect(secondary.description).toBe("Practice score");
    expect(restored.getObjectiveStateSnapshot()).toEqual(source.getObjectiveStateSnapshot());
    for (const objective of [primary, practice]) {
      expect(objective.isDirty("rawScore")).toBe(false);
      expect(objective.isDirty("minScore")).toBe(false);
      expect(objective.isDirty("maxScore")).toBe(false);
    }
  });

  it("restores legacy objective snapshots that omit optional activity and objective settings", () => {
    const activity = new Activity("lesson");
    const primary = new ActivityObjective("primary", {
      satisfiedByMeasure: true,
      minNormalizedMeasure: 0.7,
    });
    const secondary = new ActivityObjective("secondary", {
      satisfiedByMeasure: true,
      minNormalizedMeasure: 0.5,
    });
    activity.primaryObjective = primary;
    activity.addObjective(secondary);

    const result = {
      rawScore: "",
      rawScoreKnown: false,
      minScore: "",
      minScoreKnown: false,
      maxScore: "",
      maxScoreKnown: false,
      satisfiedStatus: true,
      measureStatus: true,
      normalizedMeasure: 0.8,
      progressMeasure: 1,
      progressMeasureStatus: true,
      completionStatus: CompletionStatus.COMPLETED,
      progressStatus: true,
    };
    activity.applyObjectiveStateSnapshot({
      primary: { id: primary.id, ...result },
      objectives: [
        { id: secondary.id, ...result },
        { id: "removed", ...result },
      ],
    });

    expect(activity.completionStatus).toBe(CompletionStatus.COMPLETED);
    expect(activity.objectiveNormalizedMeasure).toBe(0.8);
    expect(secondary.completionStatus).toBe(CompletionStatus.COMPLETED);
    expect(primary.minNormalizedMeasure).toBe(0.7);
    expect(secondary.minNormalizedMeasure).toBe(0.5);
    expect([primary.satisfiedByMeasure, secondary.satisfiedByMeasure]).toEqual([true, true]);
    expect(activity.getObjectiveById("removed")).toBeNull();
  });

  it("clears measure write flags independently of a pending satisfaction write", () => {
    const activity = new Activity("lesson");
    activity.objectiveSatisfiedStatus = true;
    activity.objectiveNormalizedMeasure = 0.8;
    activity.objectiveMeasureStatus = true;

    expect(activity.isObjectiveDirty("normalizedMeasure")).toBe(true);
    expect(activity.isObjectiveDirty("measureStatus")).toBe(true);
    activity.clearObjectiveDirty("normalizedMeasure");
    activity.clearObjectiveDirty("measureStatus");
    expect(activity.isObjectiveDirty("normalizedMeasure")).toBe(false);
    expect(activity.isObjectiveDirty("measureStatus")).toBe(false);
    expect(activity.isObjectiveDirty("satisfiedStatus")).toBe(true);
  });

  it("preserves manifest and objective data when restoring a partial suspension snapshot", () => {
    const cluster = new Activity("cluster");
    const lesson = new Activity("lesson");
    cluster.addChild(lesson);
    const primary = new ActivityObjective("primary");
    const practice = new ActivityObjective("practice");
    lesson.primaryObjective = primary;
    lesson.addObjective(practice);
    lesson.location = "lesson.html";
    lesson.attemptAbsoluteDuration = "PT4M";
    lesson.attemptLimit = 3;
    lesson.progressMeasure = 0.6;
    primary.rawScore = "7";
    practice.minScore = "0";

    cluster.restoreSuspensionState({
      isSuspended: true,
      children: [
        {
          id: "lesson",
          isSuspended: true,
          attemptCount: 2,
          primaryObjective: { normalizedMeasure: 0.7, measureStatus: true },
          objectives: [{ id: "practice", rawScore: "5" }, { id: "removed" }],
        },
      ],
    });

    expect(cluster.isSuspended).toBe(true);
    expect(lesson.isSuspended).toBe(true);
    expect(lesson.attemptCount).toBe(2);
    expect(lesson.location).toBe("lesson.html");
    expect(lesson.attemptLimit).toBe(3);
    expect(lesson.attemptAbsoluteDuration).toBe("PT4M");
    expect(lesson.progressMeasure).toBe(0.6);
    expect(primary).toMatchObject({
      rawScore: "7",
      rawScoreKnown: true,
      normalizedMeasure: 0.7,
      measureStatus: true,
    });
    expect(practice).toMatchObject({
      minScore: "0",
      minScoreKnown: true,
      rawScore: "5",
      rawScoreKnown: true,
    });
    expect(lesson.getObjectiveById("removed")).toBeNull();
  });

  it("replaces an objective with the same id when it becomes the primary objective", () => {
    const lesson = new Activity("lesson");
    const previous = new ActivityObjective("score");
    const practice = new ActivityObjective("practice");
    lesson.objectives = [previous, practice];
    const primary = new ActivityObjective("score", { minNormalizedMeasure: 0.75 });

    lesson.primaryObjective = primary;

    expect(lesson.getAllObjectives()).toEqual([primary, practice]);
    expect(lesson.objectives).toEqual([practice]);
    expect(lesson.getObjectiveById("score")?.objective).toBe(primary);
    expect(lesson.scaledPassingScore).toBe(0.75);

    lesson.primaryObjective = null;
    expect(lesson.getAllObjectives()).toEqual([practice]);
    expect(lesson.getObjectiveById("score")).toBeNull();
  });
});
