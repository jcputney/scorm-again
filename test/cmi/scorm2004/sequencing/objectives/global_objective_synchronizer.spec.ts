import { ObjectiveEvaluationContext } from "../../../../../src/cmi/scorm2004/sequencing/objectives/objective_evaluation_context";
import { ActivityTree } from "../../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GlobalObjective,
  GlobalObjectiveSynchronizer,
} from "../../../../../src/cmi/scorm2004/sequencing/objectives/global_objective_synchronizer";
import { Activity, ActivityObjective } from "../../../../../src/cmi/scorm2004/sequencing/activity";
import { CompletionStatus } from "../../../../../src/constants/enums";

function createGlobalObjective(overrides: Partial<GlobalObjective> = {}): GlobalObjective {
  return {
    id: "global-obj-1",
    satisfiedStatus: false,
    satisfiedStatusKnown: false,
    normalizedMeasure: 0,
    normalizedMeasureKnown: false,
    rawScore: "",
    rawScoreKnown: false,
    minScore: "",
    minScoreKnown: false,
    maxScore: "",
    maxScoreKnown: false,
    progressMeasure: 0,
    progressMeasureKnown: false,
    completionStatus: CompletionStatus.UNKNOWN,
    completionStatusKnown: false,
    satisfiedByMeasure: false,
    minNormalizedMeasure: null,
    ...overrides,
  };
}

describe("GlobalObjectiveSynchronizer", () => {
  let synchronizer: GlobalObjectiveSynchronizer;
  let root: Activity;
  let child1: Activity;
  let child2: Activity;
  let globalObjectives: Map<string, GlobalObjective>;
  let eventCallback: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    eventCallback = vi.fn();
    synchronizer = new GlobalObjectiveSynchronizer(eventCallback);

    root = new Activity("root", "Course");
    child1 = new Activity("child1", "Module 1");
    child2 = new Activity("child2", "Module 2");

    root.addChild(child1);
    root.addChild(child2);

    globalObjectives = new Map();
  });

  describe("constructor", () => {
    it("should create synchronizer without event callback", () => {
      const syncNoCallback = new GlobalObjectiveSynchronizer();
      expect(syncNoCallback).toBeDefined();
    });

    it("should create synchronizer with event callback", () => {
      const syncWithCallback = new GlobalObjectiveSynchronizer(eventCallback);
      expect(syncWithCallback).toBeDefined();
    });
  });

  describe("processGlobalObjectiveMapping", () => {
    it("should process global objectives for all activities in tree", () => {
      synchronizer.processGlobalObjectiveMapping(root, globalObjectives);

      expect(eventCallback).toHaveBeenCalledWith(
        "global_objective_processing_started",
        expect.objectContaining({
          activityId: "root",
        }),
      );

      expect(eventCallback).toHaveBeenCalledWith(
        "global_objective_processing_completed",
        expect.objectContaining({
          activityId: "root",
        }),
      );
    });

    it("should handle processing errors gracefully", () => {
      // Create a mock that throws on first call
      const brokenActivity = {
        id: "broken",
        getAllObjectives: () => {
          throw new Error("Test error");
        },
        children: [],
      } as unknown as Activity;

      synchronizer.processGlobalObjectiveMapping(brokenActivity, globalObjectives);

      expect(eventCallback).toHaveBeenCalledWith(
        "global_objective_processing_error",
        expect.objectContaining({
          activityId: "broken",
          error: expect.any(String),
        }),
      );
    });
  });

  describe("collectActivitiesRecursive", () => {
    it("should collect all activities in tree", () => {
      const activities: Activity[] = [];
      synchronizer.collectActivitiesRecursive(root, activities);

      expect(activities).toHaveLength(3);
      expect(activities).toContain(root);
      expect(activities).toContain(child1);
      expect(activities).toContain(child2);
    });

    it("should collect single activity", () => {
      const activities: Activity[] = [];
      synchronizer.collectActivitiesRecursive(child1, activities);

      expect(activities).toHaveLength(1);
      expect(activities).toContain(child1);
    });

    it("should handle deep hierarchies", () => {
      const grandchild = new Activity("grandchild", "Lesson");
      child1.addChild(grandchild);

      const activities: Activity[] = [];
      synchronizer.collectActivitiesRecursive(root, activities);

      expect(activities).toHaveLength(4);
      expect(activities).toContain(grandchild);
    });
  });

  describe("syncGlobalObjectivesWritePhase", () => {
    /**
     * @spec SCORM 2004 SN 4th Ed. SM.7 write maps transfer on attempt termination
     */
    it("does not publish intermediate state from an active attempt", () => {
      const objective = new ActivityObjective("obj1");
      objective.satisfiedStatus = true;
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: true,
        },
      ];
      child1.isActive = true;
      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesWritePhase(child1, globalObjectives);

      expect(globalObjectives.has("global-obj-1")).toBe(false);
    });

    it("should write satisfied status to global objective when dirty", () => {
      const objective = new ActivityObjective("obj1");
      // Setting a different value first, then the test value, triggers dirty flag
      objective.satisfiedStatus = false;
      objective.satisfiedStatus = true; // This change sets dirty flag
      objective.measureStatus = true;
      objective.satisfiedStatusKnown = true;
      objective.progressStatus = true;
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: true,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesWritePhase(child1, globalObjectives);

      expect(globalObjectives.has("global-obj-1")).toBe(true);
      expect(globalObjectives.get("global-obj-1")?.satisfiedStatus).toBe(true);
      expect(globalObjectives.get("global-obj-1")?.satisfiedStatusKnown).toBe(true);
    });

    it("should not write satisfaction for a measure-controlled objective with no measure", () => {
      const objective = new ActivityObjective("obj1", {
        satisfiedByMeasure: true,
        minNormalizedMeasure: 0,
      });
      objective.satisfiedStatus = true;
      objective.satisfiedStatusKnown = true;
      objective.progressStatus = true;
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: true,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: true,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      // @spec SCORM 2004 4th Ed. SN 3.10 Objective Description / 3.10.3
      // Objective Map - satisfiedByMeasure status remains unknown until its
      // normalized measure is known, including after local end-attempt defaults.
      synchronizer.syncGlobalObjectivesWritePhase(child1, globalObjectives);

      expect(objective.measureStatus).toBe(false);
      expect(globalObjectives.get("global-obj-1")?.satisfiedStatusKnown).toBe(false);
      expect(globalObjectives.get("global-obj-1")?.normalizedMeasureKnown).toBe(false);
    });

    it("should write normalized measure and derive satisfaction when writeSatisfiedStatus is true", () => {
      const objective = new ActivityObjective("obj1");
      objective.normalizedMeasure = 0; // Default value
      objective.normalizedMeasure = 0.85; // Change triggers dirty flag
      objective.measureStatus = true;
      objective.satisfiedByMeasure = true;
      objective.minNormalizedMeasure = 0.7;
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: true,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: true,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      // Encodes SCORM 2004 4th Ed. SN 3.10.3 Table 3.10.3a: a normalized
      // measure write does not imply a satisfied-status write unless that map is true.
      synchronizer.syncGlobalObjectivesWritePhase(child1, globalObjectives);

      const globalObj = globalObjectives.get("global-obj-1");
      expect(globalObj?.normalizedMeasure).toBe(0.85);
      expect(globalObj?.normalizedMeasureKnown).toBe(true);
      expect(globalObj?.satisfiedStatus).toBe(true);
      expect(globalObj?.satisfiedStatusKnown).toBe(true);
    });

    it("should write completion status to global objective when dirty", () => {
      const objective = new ActivityObjective("obj1");
      objective.completionStatus = CompletionStatus.COMPLETED; // Change from default triggers dirty
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: true,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesWritePhase(child1, globalObjectives);

      const globalObj = globalObjectives.get("global-obj-1");
      expect(globalObj?.completionStatus).toBe(CompletionStatus.COMPLETED);
      expect(globalObj?.completionStatusKnown).toBe(true);
    });

    it("should clear a known global completion status when local status becomes unknown", () => {
      const objective = new ActivityObjective("obj1");
      objective.applyReadMappedState({ completionStatus: CompletionStatus.INCOMPLETE });
      objective.completionStatus = CompletionStatus.UNKNOWN;
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: true,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];
      globalObjectives.set(
        "global-obj-1",
        createGlobalObjective({
          completionStatus: CompletionStatus.INCOMPLETE,
          completionStatusKnown: true,
        }),
      );
      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesWritePhase(child1, globalObjectives);

      // @spec SCORM 2004 4th Ed. SN 3.10.3 Table 3.10.3a - a dirty
      // unknown completion status clears knowledge in the mapped global objective.
      const globalObj = globalObjectives.get("global-obj-1");
      expect(globalObj?.completionStatus).toBe(CompletionStatus.UNKNOWN);
      expect(globalObj?.completionStatusKnown).toBe(false);
      expect(objective.isDirty("completionStatus")).toBe(false);
    });

    it("should not clear a known global completion status from default unknown", () => {
      const objective = new ActivityObjective("obj1");
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: true,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];
      globalObjectives.set(
        "global-obj-1",
        createGlobalObjective({
          completionStatus: CompletionStatus.INCOMPLETE,
          completionStatusKnown: true,
        }),
      );
      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesWritePhase(child1, globalObjectives);

      expect(globalObjectives.get("global-obj-1")?.completionStatus).toBe(
        CompletionStatus.INCOMPLETE,
      );
      expect(globalObjectives.get("global-obj-1")?.completionStatusKnown).toBe(true);
    });

    it("should write progress measure to global objective when dirty", () => {
      const objective = new ActivityObjective("obj1");
      objective.progressMeasure = 0; // Default
      objective.progressMeasure = 0.5; // Change triggers dirty
      objective.progressMeasureStatus = true;
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: true,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesWritePhase(child1, globalObjectives);

      const globalObj = globalObjectives.get("global-obj-1");
      expect(globalObj?.progressMeasure).toBe(0.5);
      expect(globalObj?.progressMeasureKnown).toBe(true);
    });

    it("should write raw min and max scores only when score write maps are true", () => {
      const objective = new ActivityObjective("obj1");
      objective.rawScore = "256.78";
      objective.minScore = "0";
      objective.maxScore = "500";
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          writeRawScore: true,
          writeMinScore: true,
          writeMaxScore: true,
          updateAttemptData: false,
        },
        {
          targetObjectiveID: "score-writes-disabled",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          writeRawScore: false,
          writeMinScore: false,
          writeMaxScore: false,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      // @spec SCORM 2004 4th Ed. ADLSEQ objectives extension - raw/min/max
      // scores are written to global objectives only by their own write maps.
      synchronizer.syncGlobalObjectivesWritePhase(child1, globalObjectives);

      const writtenGlobalObj = globalObjectives.get("global-obj-1");
      expect(writtenGlobalObj?.rawScore).toBe("256.78");
      expect(writtenGlobalObj?.rawScoreKnown).toBe(true);
      expect(writtenGlobalObj?.minScore).toBe("0");
      expect(writtenGlobalObj?.minScoreKnown).toBe(true);
      expect(writtenGlobalObj?.maxScore).toBe("500");
      expect(writtenGlobalObj?.maxScoreKnown).toBe(true);

      const blockedGlobalObj = globalObjectives.get("score-writes-disabled");
      expect(blockedGlobalObj?.rawScoreKnown).toBe(false);
      expect(blockedGlobalObj?.minScoreKnown).toBe(false);
      expect(blockedGlobalObj?.maxScoreKnown).toBe(false);
    });

    it("should keep an objective local when no mapInfo is specified", () => {
      const objective = new ActivityObjective("obj1");
      objective.satisfiedStatus = false; // Default
      objective.satisfiedStatus = true; // Change triggers dirty
      objective.measureStatus = true;
      objective.mapInfo = [];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesWritePhase(child1, globalObjectives);

      // @spec SCORM 2004 4th Ed. SN 3.10.3: no objective map means no
      // global objective relationship.
      expect(globalObjectives.has("obj1")).toBe(false);
    });
  });

  describe("syncTerminatedActivityWritePhase", () => {
    /**
     * @spec SCORM 2004 SN 4th Ed. SM.7 and TM.1.1
     */
    it("preserves prior global state when the terminating SCO reports nothing", () => {
      const objective = new ActivityObjective("obj1", {
        satisfiedByMeasure: true,
      });
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: true,
          writeNormalizedMeasure: true,
        },
      ];
      globalObjectives.set(
        "global-obj-1",
        createGlobalObjective({
          satisfiedStatus: true,
          satisfiedStatusKnown: true,
          normalizedMeasure: 1,
          normalizedMeasureKnown: true,
        }),
      );
      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      const writeTargets = synchronizer.syncTerminatedActivityWritePhase(child1, globalObjectives);

      expect(globalObjectives.get("global-obj-1")).toMatchObject({
        satisfiedStatusKnown: true,
        satisfiedStatus: true,
        normalizedMeasureKnown: true,
        normalizedMeasure: 1,
      });
      expect(writeTargets.satisfiedStatus.size).toBe(0);
      expect(writeTargets.normalizedMeasure.size).toBe(0);
    });

    it("clears explicitly unknown satisfaction on every map and retains the unreported measure", () => {
      const objective = new ActivityObjective("obj1");
      const targets = ["first", "second"];
      objective.mapInfo = targets.map((targetObjectiveID) => ({
        targetObjectiveID,
        writeSatisfiedStatus: true,
        writeNormalizedMeasure: true,
      }));
      for (const id of targets) {
        globalObjectives.set(
          id,
          createGlobalObjective({
            satisfiedStatus: true,
            satisfiedStatusKnown: true,
            normalizedMeasure: 1,
            normalizedMeasureKnown: true,
          }),
        );
      }
      objective.initializeUnknownSatisfiedStatusFromCMI();
      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);
      const writes = synchronizer.syncTerminatedActivityWritePhase(child1, globalObjectives);
      for (const id of targets) {
        expect(globalObjectives.get(id)).toMatchObject({
          satisfiedStatusKnown: false,
          normalizedMeasureKnown: true,
          normalizedMeasure: 1,
        });
      }
      expect(writes.satisfiedStatus).toEqual(new Set(targets));
      expect(writes.normalizedMeasure.size).toBe(0);
    });

    /**
     * @spec SCORM 2004 SN 4th Ed. SM.7 Objective Map write timing
     */
    it("reads only freshly written fields into an active write-mapped ancestor", () => {
      const objective = new ActivityObjective("ancestor-objective");
      objective.mapInfo = [
        {
          targetObjectiveID: "shared-objective",
          readSatisfiedStatus: true,
          writeSatisfiedStatus: true,
          readNormalizedMeasure: true,
          writeNormalizedMeasure: true,
        },
      ];
      objective.satisfiedStatus = true;
      objective.satisfiedStatusKnown = true;
      objective.normalizedMeasure = 0.25;
      objective.measureStatus = true;
      child1.isActive = true;
      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);
      globalObjectives.set(
        "shared-objective",
        createGlobalObjective({
          id: "shared-objective",
          satisfiedStatus: false,
          satisfiedStatusKnown: true,
          normalizedMeasure: 0.9,
          normalizedMeasureKnown: true,
        }),
      );

      synchronizer.syncFreshlyWrittenGlobalObjectivesReadPhase(child1, globalObjectives, {
        satisfiedStatus: new Set(["shared-objective"]),
        normalizedMeasure: new Set(),
      });

      expect(objective.satisfiedStatus).toBe(false);
      expect(objective.satisfiedStatusKnown).toBe(true);
      expect(objective.normalizedMeasure).toBe(0.25);
    });
  });

  describe("syncGlobalObjectivesReadPhase", () => {
    it("should read satisfied status from global objective", () => {
      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: true,
        satisfiedStatusKnown: true,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
      };
      globalObjectives.set("global-obj-1", globalObj);

      const objective = new ActivityObjective("obj1");
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: true,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesReadPhase(child1, globalObjectives);

      expect(objective.satisfiedStatus).toBe(true);
      expect(objective.satisfiedStatusKnown).toBe(true);
      expect(objective.progressStatus).toBe(true);
      expect(objective.measureStatus).toBe(false);
    });

    it("should read normalized measure and derive satisfaction", () => {
      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: false,
        satisfiedStatusKnown: false,
        normalizedMeasure: 0.9,
        normalizedMeasureKnown: true,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: true,
        minNormalizedMeasure: 0.8,
      };
      globalObjectives.set("global-obj-1", globalObj);

      const objective = new ActivityObjective("obj1");
      objective.satisfiedByMeasure = true;
      objective.minNormalizedMeasure = 0.8;
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: true,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesReadPhase(child1, globalObjectives);

      expect(objective.normalizedMeasure).toBe(0.9);
      expect(objective.satisfiedStatus).toBe(true);
    });

    /**
     * @spec SCORM 2004 SN 4th Ed. DB.2 and SM.7
     */
    it("does not restore a prior global value into an active write source", () => {
      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: true,
        satisfiedStatusKnown: true,
        normalizedMeasure: 1,
        normalizedMeasureKnown: true,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: true,
        minNormalizedMeasure: 0.6,
      };
      globalObjectives.set("global-obj-1", globalObj);

      const objective = new ActivityObjective("obj1", {
        satisfiedByMeasure: true,
        minNormalizedMeasure: 0.6,
      });
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: true,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: true,
          readNormalizedMeasure: true,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];
      child1.isActive = true;
      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesReadPhase(child1, globalObjectives);

      expect(objective.measureStatus).toBe(false);
      expect(objective.satisfiedStatusKnown).toBe(false);
    });

    it("should read progress measure from global objective", () => {
      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: false,
        satisfiedStatusKnown: false,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0.75,
        progressMeasureKnown: true,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
      };
      globalObjectives.set("global-obj-1", globalObj);

      const objective = new ActivityObjective("obj1");
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: true,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesReadPhase(child1, globalObjectives);

      expect(objective.progressMeasure).toBe(0.75);
      expect(objective.progressMeasureStatus).toBe(true);
    });

    it("should read completion status from global objective", () => {
      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: false,
        satisfiedStatusKnown: false,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.COMPLETED,
        completionStatusKnown: true,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
      };
      globalObjectives.set("global-obj-1", globalObj);

      const objective = new ActivityObjective("obj1");
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: true,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesReadPhase(child1, globalObjectives);

      expect(objective.completionStatus).toBe(CompletionStatus.COMPLETED);
    });

    it("should read raw min and max scores without dirtying local score fields", () => {
      globalObjectives.set(
        "global-obj-1",
        createGlobalObjective({
          rawScore: "256.78",
          rawScoreKnown: true,
          minScore: "0",
          minScoreKnown: true,
          maxScore: "500",
          maxScoreKnown: true,
        }),
      );

      const objective = new ActivityObjective("obj1");
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          readRawScore: true,
          readMinScore: true,
          readMaxScore: true,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      // @spec SCORM 2004 4th Ed. SN 3.10.3 / ADLSEQ objectives extension -
      // read maps expose global score fields without making local write data dirty.
      synchronizer.syncGlobalObjectivesReadPhase(child1, globalObjectives);

      expect(objective.rawScore).toBe("256.78");
      expect(objective.rawScoreKnown).toBe(true);
      expect(objective.minScore).toBe("0");
      expect(objective.minScoreKnown).toBe(true);
      expect(objective.maxScore).toBe("500");
      expect(objective.maxScoreKnown).toBe(true);
      expect(objective.isDirty("rawScore")).toBe(false);
      expect(objective.isDirty("minScore")).toBe(false);
      expect(objective.isDirty("maxScore")).toBe(false);
    });

    it("should skip read if global objective not found", () => {
      const objective = new ActivityObjective("obj1");
      objective.mapInfo = [
        {
          targetObjectiveID: "non-existent",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: true,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesReadPhase(child1, globalObjectives);

      // Should not throw and objective should remain unchanged
      expect(objective.satisfiedStatus).toBe(false);
    });

    it("should apply primary objective to activity", () => {
      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: true,
        satisfiedStatusKnown: true,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
      };
      globalObjectives.set("global-obj-1", globalObj);

      const objective = new ActivityObjective("obj1");
      objective.isPrimary = true;
      objective.mapInfo = [
        {
          targetObjectiveID: "global-obj-1",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: true,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      const applyToActivitySpy = vi.spyOn(objective, "applyToActivity");
      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.syncGlobalObjectivesReadPhase(child1, globalObjectives);

      expect(applyToActivitySpy).toHaveBeenCalledWith(child1);
    });
  });

  describe("synchronizeGlobalObjectives", () => {
    it("should not synchronize an objective without mapInfo", () => {
      const objective = new ActivityObjective("obj1");
      objective.satisfiedStatus = true;
      objective.measureStatus = true;
      objective.mapInfo = [];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective]);

      synchronizer.synchronizeGlobalObjectives(child1, globalObjectives);

      // @spec SCORM 2004 4th Ed. SN 3.10.3: local objectives do not become
      // global objectives without an explicit objective map.
      expect(globalObjectives.has("obj1")).toBe(false);
      expect(eventCallback).not.toHaveBeenCalledWith("objective_synchronized", expect.any(Object));
    });
  });

  describe("syncObjectiveState", () => {
    it("should handle synchronization errors gracefully", () => {
      const objective = new ActivityObjective("obj1");
      objective.isPrimary = true;

      const mapInfo = {
        targetObjectiveID: "global-obj-1",
        writeSatisfiedStatus: true,
        readSatisfiedStatus: true,
        writeNormalizedMeasure: false,
        readNormalizedMeasure: false,
        writeCompletionStatus: false,
        readCompletionStatus: false,
        writeProgressMeasure: false,
        readProgressMeasure: false,
        updateAttemptData: false,
      };

      // Create a global objective that will cause an error
      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: true,
        satisfiedStatusKnown: true,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
      };

      // Mock applyToActivity to throw
      vi.spyOn(objective, "applyToActivity").mockImplementation(() => {
        throw new Error("Test error");
      });

      synchronizer.syncObjectiveState(child1, objective, mapInfo, globalObj);

      expect(eventCallback).toHaveBeenCalledWith(
        "objective_sync_error",
        expect.objectContaining({
          activityId: "child1",
          objectiveId: "obj1",
          error: expect.any(String),
        }),
      );
    });

    it("should read and write with satisfiedByMeasure", () => {
      const objective = new ActivityObjective("obj1");
      objective.satisfiedByMeasure = true;
      objective.minNormalizedMeasure = 0.7;
      objective.measureStatus = true;

      const mapInfo = {
        targetObjectiveID: "global-obj-1",
        writeSatisfiedStatus: true,
        readSatisfiedStatus: false,
        writeNormalizedMeasure: true,
        readNormalizedMeasure: true,
        writeCompletionStatus: false,
        readCompletionStatus: false,
        writeProgressMeasure: false,
        readProgressMeasure: false,
        updateAttemptData: false,
      };

      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: false,
        satisfiedStatusKnown: false,
        normalizedMeasure: 0.9,
        normalizedMeasureKnown: true,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: true,
        minNormalizedMeasure: 0.7,
      };

      // Encodes SCORM 2004 4th Ed. SN 3.10 Objective Description plus
      // Table 3.10.3a: local satisfiedByMeasure may derive satisfaction from
      // a read measure, and writeSatisfiedStatus controls writing that status.
      synchronizer.syncObjectiveState(child1, objective, mapInfo, globalObj);

      expect(objective.satisfiedStatus).toBe(true);
      expect(globalObj.satisfiedStatusKnown).toBe(true);
    });
  });

  describe("ensureGlobalObjectiveEntry", () => {
    it("should create new entry if not exists", () => {
      const objective = new ActivityObjective("obj1");
      objective.satisfiedStatus = true;
      objective.satisfiedStatusKnown = true;
      objective.normalizedMeasure = 0.8;
      objective.measureStatus = true;
      objective.completionStatus = CompletionStatus.COMPLETED;

      const result = synchronizer.ensureGlobalObjectiveEntry(
        globalObjectives,
        "global-obj-1",
        objective,
      );

      expect(result.id).toBe("global-obj-1");
      expect(result.satisfiedStatus).toBe(false);
      expect(result.satisfiedStatusKnown).toBe(false);
      expect(result.normalizedMeasure).toBe(0);
      expect(result.normalizedMeasureKnown).toBe(false);
      expect(result.completionStatus).toBe(CompletionStatus.UNKNOWN);
      expect(result.completionStatusKnown).toBe(false);
    });

    it("should return existing entry if exists", () => {
      const existingEntry: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: false,
        satisfiedStatusKnown: false,
        normalizedMeasure: 0.5,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.INCOMPLETE,
        completionStatusKnown: true,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
      };
      globalObjectives.set("global-obj-1", existingEntry);

      const objective = new ActivityObjective("obj1");
      objective.satisfiedStatus = true;

      const result = synchronizer.ensureGlobalObjectiveEntry(
        globalObjectives,
        "global-obj-1",
        objective,
      );

      // Should return existing entry, not create new one
      expect(result).toBe(existingEntry);
      expect(result.satisfiedStatus).toBe(false);
    });
  });

  describe("createDefaultMapInfo", () => {
    it("should create default map info with write-only settings", () => {
      const objective = new ActivityObjective("obj1");

      const mapInfo = synchronizer.createDefaultMapInfo(objective);

      expect(mapInfo.targetObjectiveID).toBe("obj1");
      expect(mapInfo.writeSatisfiedStatus).toBe(true);
      expect(mapInfo.readSatisfiedStatus).toBe(false);
      expect(mapInfo.writeNormalizedMeasure).toBe(true);
      expect(mapInfo.readNormalizedMeasure).toBe(false);
      expect(mapInfo.writeCompletionStatus).toBe(true);
      expect(mapInfo.readCompletionStatus).toBe(false);
      expect(mapInfo.writeProgressMeasure).toBe(true);
      expect(mapInfo.readProgressMeasure).toBe(false);
    });

    it("should set updateAttemptData based on isPrimary", () => {
      const primaryObjective = new ActivityObjective("primary");
      primaryObjective.isPrimary = true;

      const secondaryObjective = new ActivityObjective("secondary");
      secondaryObjective.isPrimary = false;

      const primaryMapInfo = synchronizer.createDefaultMapInfo(primaryObjective);
      const secondaryMapInfo = synchronizer.createDefaultMapInfo(secondaryObjective);

      expect(primaryMapInfo.updateAttemptData).toBe(true);
      expect(secondaryMapInfo.updateAttemptData).toBe(false);
    });
  });

  describe("getLocalObjectiveState", () => {
    it("should get state from activity for primary objective", () => {
      const objective = new ActivityObjective("obj1");
      objective.isPrimary = true;

      child1.objectiveSatisfiedStatus = true;
      child1.objectiveMeasureStatus = true;
      child1.objectiveNormalizedMeasure = 0.9;
      child1.progressMeasure = 0.75;
      child1.progressMeasureStatus = true;
      child1.completionStatus = CompletionStatus.COMPLETED;
      child1.scaledPassingScore = 0.8;

      const state = synchronizer.getLocalObjectiveState(child1, objective, true);

      expect(state.id).toBe("obj1");
      expect(state.satisfiedStatus).toBe(true);
      expect(state.measureStatus).toBe(true);
      expect(state.normalizedMeasure).toBe(0.9);
      expect(state.progressMeasure).toBe(0.75);
      expect(state.progressMeasureStatus).toBe(true);
      expect(state.completionStatus).toBe(CompletionStatus.COMPLETED);
      expect(state.scaledPassingScore).toBe(0.8);
    });

    it("should get state from objective for non-primary objective", () => {
      const objective = new ActivityObjective("obj1");
      objective.satisfiedStatus = true;
      objective.measureStatus = true;
      objective.normalizedMeasure = 0.85;
      objective.progressMeasure = 0.6;
      objective.progressMeasureStatus = true;
      objective.completionStatus = CompletionStatus.INCOMPLETE;
      objective.minNormalizedMeasure = 0.7;

      const state = synchronizer.getLocalObjectiveState(child1, objective, false);

      expect(state.id).toBe("obj1");
      expect(state.satisfiedStatus).toBe(true);
      expect(state.measureStatus).toBe(true);
      expect(state.normalizedMeasure).toBe(0.85);
      expect(state.progressMeasure).toBe(0.6);
      expect(state.progressMeasureStatus).toBe(true);
      expect(state.completionStatus).toBe(CompletionStatus.INCOMPLETE);
      expect(state.scaledPassingScore).toBe(0.7);
    });
  });

  describe("updateActivityAttemptData", () => {
    it("should skip update for non-primary objective without updateAttemptData", () => {
      const objective = new ActivityObjective("obj1");
      objective.isPrimary = false;

      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: true,
        satisfiedStatusKnown: true,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
        updateAttemptData: false,
      };

      const originalStatus = child1.completionStatus;
      synchronizer.updateActivityAttemptData(child1, globalObj, objective);

      expect(child1.completionStatus).toBe(originalStatus);
    });

    it("should update completion status from satisfied global objective", () => {
      const objective = new ActivityObjective("obj1");
      objective.isPrimary = true;

      child1.completionStatus = CompletionStatus.UNKNOWN;
      child1.successStatus = "unknown";

      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: true,
        satisfiedStatusKnown: true,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
      };

      synchronizer.updateActivityAttemptData(child1, globalObj, objective);

      expect(child1.completionStatus).toBe(CompletionStatus.COMPLETED);
      expect(child1.successStatus).toBe("passed");
    });

    it("should update attempt count from global objective", () => {
      const objective = new ActivityObjective("obj1");
      objective.isPrimary = true;

      child1.attemptCount = 1;

      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: false,
        satisfiedStatusKnown: false,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
        attemptCount: 3,
      };

      synchronizer.updateActivityAttemptData(child1, globalObj, objective);

      expect(child1.attemptCount).toBe(3);
    });

    it("should update progress measure from global objective", () => {
      const objective = new ActivityObjective("obj1");
      objective.isPrimary = true;

      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: false,
        satisfiedStatusKnown: false,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0.65,
        progressMeasureKnown: true,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
      };

      synchronizer.updateActivityAttemptData(child1, globalObj, objective);

      expect(child1.attemptCompletionAmount).toBe(0.65);
    });

    it("should update duration data from global objective", () => {
      const objective = new ActivityObjective("obj1");
      objective.isPrimary = true;

      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: false,
        satisfiedStatusKnown: false,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
        attemptAbsoluteDuration: "PT1H30M0S",
        attemptExperiencedDuration: "PT1H0M0S",
        activityAbsoluteDuration: "PT2H0M0S",
        activityExperiencedDuration: "PT1H45M0S",
      };

      synchronizer.updateActivityAttemptData(child1, globalObj, objective);

      expect(child1.attemptAbsoluteDuration).toBe("PT1H30M0S");
      expect(child1.attemptExperiencedDuration).toBe("PT1H0M0S");
      expect(child1.activityAbsoluteDuration).toBe("PT2H0M0S");
      expect(child1.activityExperiencedDuration).toBe("PT1H45M0S");
    });

    it("should update location from global objective", () => {
      const objective = new ActivityObjective("obj1");
      objective.isPrimary = true;

      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: false,
        satisfiedStatusKnown: false,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
        location: "page5",
      };

      synchronizer.updateActivityAttemptData(child1, globalObj, objective);

      expect(child1.location).toBe("page5");
    });

    it("should update suspend state from global objective", () => {
      const objective = new ActivityObjective("obj1");
      objective.isPrimary = true;

      child1.isSuspended = false;

      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: false,
        satisfiedStatusKnown: false,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
        suspendData: "some-suspend-data",
      };

      synchronizer.updateActivityAttemptData(child1, globalObj, objective);

      expect(child1.isSuspended).toBe(true);
    });

    it("should handle errors gracefully", () => {
      const objective = new ActivityObjective("obj1");
      objective.isPrimary = true;

      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: true,
        satisfiedStatusKnown: true,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
      };

      // Create a broken activity that throws on property access
      const brokenActivity = {
        get rollupRules() {
          throw new Error("Test error");
        },
      } as unknown as Activity;

      synchronizer.updateActivityAttemptData(brokenActivity, globalObj, objective);

      expect(eventCallback).toHaveBeenCalledWith(
        "attempt_data_update_error",
        expect.objectContaining({
          error: expect.any(String),
        }),
      );
    });

    it("should not update completion if activity has rollup rules for completion", () => {
      const objective = new ActivityObjective("obj1");
      objective.isPrimary = true;

      child1.completionStatus = CompletionStatus.INCOMPLETE;
      child1.rollupRules = {
        rules: [
          {
            action: "completed",
            conditions: [],
            childActivitySet: "all",
          },
        ],
      };

      const globalObj: GlobalObjective = {
        id: "global-obj-1",
        satisfiedStatus: true,
        satisfiedStatusKnown: true,
        normalizedMeasure: 0,
        normalizedMeasureKnown: false,
        progressMeasure: 0,
        progressMeasureKnown: false,
        completionStatus: CompletionStatus.UNKNOWN,
        completionStatusKnown: false,
        satisfiedByMeasure: false,
        minNormalizedMeasure: null,
      };

      synchronizer.updateActivityAttemptData(child1, globalObj, objective);

      // Completion should not change due to rollup rules
      expect(child1.completionStatus).toBe(CompletionStatus.INCOMPLETE);
    });
  });

  describe("Integration scenarios", () => {
    it("should synchronize objectives across activities in two-pass approach", () => {
      // Setup: child1 writes to global, child2 reads from it
      const objective1 = new ActivityObjective("shared-obj");
      objective1.satisfiedStatus = false; // Default
      objective1.satisfiedStatus = true; // Change triggers dirty
      objective1.measureStatus = true;
      objective1.satisfiedStatusKnown = true;
      objective1.progressStatus = true;
      objective1.mapInfo = [
        {
          targetObjectiveID: "shared-global",
          writeSatisfiedStatus: true,
          readSatisfiedStatus: false,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      const objective2 = new ActivityObjective("reader-obj");
      objective2.mapInfo = [
        {
          targetObjectiveID: "shared-global",
          writeSatisfiedStatus: false,
          readSatisfiedStatus: true,
          writeNormalizedMeasure: false,
          readNormalizedMeasure: false,
          writeCompletionStatus: false,
          readCompletionStatus: false,
          writeProgressMeasure: false,
          readProgressMeasure: false,
          updateAttemptData: false,
        },
      ];

      vi.spyOn(child1, "getAllObjectives").mockReturnValue([objective1]);
      vi.spyOn(child2, "getAllObjectives").mockReturnValue([objective2]);

      synchronizer.processGlobalObjectiveMapping(root, globalObjectives);

      // child2 should have read the satisfied status from global
      expect(objective2.satisfiedStatus).toBe(true);
    });
  });
});

describe("measure satisfaction deferral", () => {
  function setup(active = true, msia = false) {
    const activity = new Activity("writer", "Writer");
    activity.addChild(new Activity("leaf", "Leaf"));
    activity.isActive = active;
    activity.applyRollupConsiderations({ measureSatisfactionIfActive: msia });
    const objective = new ActivityObjective("primary", {
      isPrimary: true,
      satisfiedByMeasure: true,
      minNormalizedMeasure: 0.6,
      mapInfo: [
        {
          targetObjectiveID: "shared",
          readSatisfiedStatus: false,
          writeSatisfiedStatus: true,
          readNormalizedMeasure: false,
          writeNormalizedMeasure: true,
        },
      ],
    });
    activity.primaryObjective = objective;
    objective.measureStatus = true;
    objective.normalizedMeasure = 1;
    objective.satisfiedStatus = !active || msia;
    objective.progressStatus = !active || msia;
    objective.applyToActivity(activity);
    return { activity, objective, sync: new GlobalObjectiveSynchronizer() };
  }

  it("projects deferred satisfaction as unknown without mutating the live writer or global", () => {
    const { activity, objective } = setup();
    const root = new Activity("root", "Root");
    const reader = new Activity("reader", "Reader");
    root.addChild(activity);
    root.addChild(reader);
    reader.primaryObjective = new ActivityObjective("reader-primary", {
      isPrimary: true,
      mapInfo: [
        {
          targetObjectiveID: "shared",
          readSatisfiedStatus: true,
          writeSatisfiedStatus: false,
          readNormalizedMeasure: false,
          writeNormalizedMeasure: false,
        },
      ],
    });
    const tree = new ActivityTree(root);
    tree.currentActivity = activity.children[0];
    const global = createGlobalObjective();
    const context = new ObjectiveEvaluationContext(tree, new Map([["shared", global]]));
    const view = context.project(reader);
    expect(view).not.toBe(reader);
    expect(view.objectiveSatisfiedStatusKnown).toBe(false);
    expect(global.satisfiedStatusKnown).toBe(false);
    expect(activity.isActive).toBe(true);
    expect(objective.measureStatus).toBe(true);
  });

  it.each([true, false])(
    "preserves prior satisfied knowledge=%s while deferred on an evaluation view",
    (known) => {
      const { activity, sync } = setup();
      const global = createGlobalObjective({ satisfiedStatus: known, satisfiedStatusKnown: known });
      const view = activity.createObjectiveEvaluationView();
      expect(view.isActive).toBe(true);
      expect(view.rollupConsiderations.measureSatisfactionIfActive).toBe(false);
      const targets = sync.syncTerminatedActivityWritePhase(view, new Map([["shared", global]]));
      expect(global.satisfiedStatus).toBe(known);
      expect(global.satisfiedStatusKnown).toBe(known);
      expect(targets.satisfiedStatus.has("shared")).toBe(false);
      expect(global.normalizedMeasure).toBe(1);
      expect(global.normalizedMeasureKnown).toBe(true);
      expect(targets.normalizedMeasure.has("shared")).toBe(true);
    },
  );

  it.each([
    [true, true],
    [false, false],
  ])("writes decided satisfaction active=%s msia=%s", (active, msia) => {
    const { activity, sync } = setup(active, msia);
    const global = createGlobalObjective();
    const targets = sync.syncTerminatedActivityWritePhase(activity, new Map([["shared", global]]));
    expect(global.satisfiedStatusKnown).toBe(true);
    expect(global.satisfiedStatus).toBe(true);
    expect(targets.satisfiedStatus.has("shared")).toBe(true);
  });

  it.each([true, false])(
    "writes measure without derived satisfaction, prior knowledge=%s",
    (known) => {
      const { activity, objective, sync } = setup();
      const global = createGlobalObjective({ satisfiedStatus: known, satisfiedStatusKnown: known });
      sync.syncObjectiveState(activity, objective, objective.mapInfo[0], global);
      expect(global.normalizedMeasureKnown).toBe(true);
      expect(global.normalizedMeasure).toBe(1);
      expect(global.satisfiedStatusKnown).toBe(known);
      expect(global.satisfiedStatus).toBe(known);
    },
  );
});
