import { Activity, ActivityObjective } from "../../../../../src/cmi/scorm2004/sequencing/activity";
import {
  GlobalObjective,
  GlobalObjectiveSynchronizer,
} from "../../../../../src/cmi/scorm2004/sequencing/objectives/global_objective_synchronizer";
import { CompletionStatus } from "../../../../../src/constants/enums";

describe("GlobalObjectiveSynchronizer combined maps", () => {
  it("publishes measured satisfaction and attempt data for a mapped primary objective", () => {
    const activity = new Activity("sco");
    const objective = new ActivityObjective("primary", {
      isPrimary: true,
      satisfiedByMeasure: true,
      mapInfo: [
        {
          targetObjectiveID: "shared",
          writeSatisfiedStatus: true,
          writeNormalizedMeasure: true,
          writeCompletionStatus: true,
          writeProgressMeasure: true,
          updateAttemptData: true,
        },
      ],
    });
    activity.primaryObjective = objective;
    objective.normalizedMeasure = 0.9;
    objective.measureStatus = true;
    objective.completionStatus = CompletionStatus.INCOMPLETE;
    objective.progressMeasure = 0.4;
    objective.progressMeasureStatus = true;
    const globals = new Map<string, GlobalObjective>();
    const synchronizer = new GlobalObjectiveSynchronizer();

    synchronizer.synchronizeGlobalObjectives(activity, globals);
    expect(globals.get("shared")).toMatchObject({
      normalizedMeasure: 0.9,
      normalizedMeasureKnown: true,
      satisfiedStatus: false,
      satisfiedStatusKnown: true,
      completionStatus: CompletionStatus.INCOMPLETE,
      completionStatusKnown: true,
      progressMeasure: 0.4,
      progressMeasureKnown: true,
    });
    expect(activity.attemptCompletionAmount).toBe(0.4);
  });

  it("writes only known score fields with enabled map permissions", () => {
    const activity = new Activity("sco");
    const objective = new ActivityObjective("scores", {
      mapInfo: [
        {
          targetObjectiveID: "shared",
          writeRawScore: true,
          writeMinScore: true,
          writeMaxScore: true,
        },
      ],
    });
    activity.addObjective(objective);
    objective.rawScore = "0";
    objective.minScore = "-10";
    const globals = new Map<string, GlobalObjective>();
    const synchronizer = new GlobalObjectiveSynchronizer();

    synchronizer.synchronizeGlobalObjectives(activity, globals);
    expect(globals.get("shared")).toMatchObject({
      rawScore: "0",
      rawScoreKnown: true,
      minScore: "-10",
      minScoreKnown: true,
      maxScoreKnown: false,
    });

    objective.maxScore = "100";
    const reader = new Activity("reader");
    const readObjective = new ActivityObjective("scores", {
      mapInfo: [
        { targetObjectiveID: "shared", readRawScore: true, readMinScore: true, readMaxScore: true },
      ],
    });
    reader.addObjective(readObjective);
    synchronizer.synchronizeGlobalObjectives(activity, globals);
    synchronizer.synchronizeGlobalObjectives(reader, globals);
    expect(readObjective).toMatchObject({ rawScore: "0", minScore: "-10", maxScore: "100" });

    readObjective.rawScore = "5";
    activity.sequencingControls.tracked = false;
    objective.rawScore = "10";
    synchronizer.synchronizeGlobalObjectives(reader, globals);
    synchronizer.synchronizeGlobalObjectives(activity, globals);
    expect(globals.get("shared")).toMatchObject({ rawScore: "0", maxScoreKnown: true });
  });
});
