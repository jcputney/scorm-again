import { CMIObjectivesObject } from "../../src/cmi/scorm2004/objectives";
import { Activity, ActivityObjective } from "../../src/cmi/scorm2004/sequencing/activity";
import { CompletionStatus, SuccessStatus } from "../../src/constants/enums";
import { GlobalObjectiveManager } from "../../src/objectives/global_objective_manager";
import {
  createMockGlobalObjectiveContext,
  createMockOverallProcess,
  createMockSequencing,
  createMockSequencingService,
} from "../helpers/mock-factories";

describe("GlobalObjectiveManager score maps", () => {
  it.each([
    ["raw", "rawScore", "rawScoreKnown", "0"],
    ["min", "minScore", "minScoreKnown", "-10"],
    ["max", "maxScore", "maxScoreKnown", "100"],
  ] as const)(
    "updates and restores %s without requiring a scaled score",
    (field, valueKey, knownKey, value) => {
      const manager = new GlobalObjectiveManager(createMockGlobalObjectiveContext());
      const objective = new CMIObjectivesObject();
      objective.id = "shared-score";
      const initialEntry = manager.buildObjectiveMapEntryFromCMI(objective);
      const process = createMockOverallProcess({
        globalObjectiveMap: new Map([[objective.id, initialEntry]]),
      });
      manager.updateSequencingService(createMockSequencingService(process));

      objective.score[field] = value;
      manager.updateGlobalObjectiveFromCMI(objective.id, objective);
      expect(process.updateGlobalObjective).toHaveBeenCalledExactlyOnceWith(objective.id, {
        [valueKey]: value,
        [knownKey]: true,
      });

      const entry = manager.buildObjectiveMapEntryFromCMI(objective);
      expect(entry).toMatchObject({
        [valueKey]: value,
        [knownKey]: true,
        normalizedMeasureKnown: false,
      });
      manager.restoreGlobalObjectiveSnapshot({ [objective.id]: entry });
      expect(process.updateGlobalObjective).toHaveBeenLastCalledWith(objective.id, entry);
      expect(process.synchronizeGlobalObjectives).toHaveBeenCalledOnce();
      expect(manager.globalObjectives[0]!.score[field]).toBe(value);
      expect(manager.globalObjectives[0]!.score.scaled).toBe("");
    },
  );

  it("restores an older snapshot that uses the map key as the objective ID", () => {
    const process = createMockOverallProcess();
    const manager = new GlobalObjectiveManager(
      createMockGlobalObjectiveContext({ sequencingService: createMockSequencingService(process) }),
    );
    const entry = {
      completionStatus: CompletionStatus.COMPLETED,
      completionStatusKnown: true,
    };

    manager.restoreGlobalObjectiveSnapshot({ "shared-score": entry });

    expect(process.updateGlobalObjective).toHaveBeenCalledExactlyOnceWith("shared-score", {
      ...entry,
      id: "shared-score",
    });
    const restored = manager.globalObjectives[0]!;
    expect(restored.id).toBe("shared-score");
    expect(restored.completion_status).toBe(CompletionStatus.COMPLETED);
    expect([restored.score.raw, restored.score.min, restored.score.max]).toEqual(["", "", ""]);
  });

  it("transfers SCO score bounds and a zero raw score to the primary objective", () => {
    const activity = new Activity("sco");
    const objective = new ActivityObjective("primary", { isPrimary: true });
    activity.primaryObjective = objective;
    const manager = new GlobalObjectiveManager(
      createMockGlobalObjectiveContext({ sequencing: createMockSequencing(activity) }),
    );

    manager.syncCmiToSequencingActivity(CompletionStatus.UNKNOWN, SuccessStatus.UNKNOWN, {
      raw: 0,
      min: -10,
      max: 100,
    });
    expect(objective).toMatchObject({
      rawScore: "0",
      rawScoreKnown: true,
      minScore: "-10",
      minScoreKnown: true,
      maxScore: "100",
      maxScoreKnown: true,
      measureStatus: false,
    });

    manager.syncCmiToSequencingActivity(CompletionStatus.UNKNOWN, SuccessStatus.UNKNOWN, {});
    expect([objective.rawScore, objective.minScore, objective.maxScore]).toEqual([
      "0",
      "-10",
      "100",
    ]);
  });
});
