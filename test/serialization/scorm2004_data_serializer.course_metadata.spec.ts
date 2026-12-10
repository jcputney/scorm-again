import { describe, expect, it } from "vitest";
import { ADL } from "../../src/cmi/scorm2004/adl";
import { CMI } from "../../src/cmi/scorm2004/cmi";
import { Activity, ActivityObjective } from "../../src/cmi/scorm2004/sequencing/activity";
import { Sequencing } from "../../src/cmi/scorm2004/sequencing/sequencing";
import { DefaultSettings } from "../../src/constants/default_settings";
import { GlobalObjectiveManager } from "../../src/objectives/global_objective_manager";
import { Scorm2004DataSerializer } from "../../src/serialization/scorm2004_data_serializer";
import { EventService } from "../../src/services/EventService";
import { LoggingService } from "../../src/services/LoggingService";
import { SequencingService } from "../../src/services/SequencingService";

describe("SCORM 2004 structured commit course metadata", () => {
  it("emits the course objective's known score bounds and identifies the active SCO", () => {
    const cmi = new CMI();
    cmi.score.raw = "2";
    const adl = new ADL();
    const sequencing = new Sequencing();
    const course = new Activity("course");
    const sco = new Activity("sco");
    course.addChild(sco);
    sequencing.activityTree.root = course;
    sequencing.activityTree.currentActivity = sco;
    const objective = new ActivityObjective("course-objective");
    course.primaryObjective = objective;
    objective.rawScore = "12.5";
    objective.minScore = "0";
    objective.maxScore = "25";
    const sequencingService = new SequencingService(
      sequencing,
      cmi,
      adl,
      new EventService(() => {}),
      LoggingService.getInstance(),
    );
    const serializer = new Scorm2004DataSerializer({
      cmi,
      adl,
      sequencingService,
      getSettings: () => ({ ...DefaultSettings, autoPopulateCommitMetadata: true }),
      renderCMIToJSONObject: () => ({ cmi: cmi.toJSON() }),
    });

    const commit = serializer.renderCommitObject(false);
    expect(commit).toMatchObject({
      activityId: "sco",
      runtimeData: { cmi: { score: { raw: "2" } } },
    });
    expect(commit.score).toEqual({ raw: 12.5, min: 0, max: 25 });
  });

  it("adds a global objective snapshot when the manager is attached after construction", () => {
    const cmi = new CMI();
    const serializer = new Scorm2004DataSerializer({
      cmi,
      sequencingService: null,
      getSettings: () => DefaultSettings,
      renderCMIToJSONObject: () => ({ cmi: cmi.toJSON() }),
    });
    expect(serializer.renderCommitObject(false)).not.toHaveProperty("globalObjectives");

    const manager = new GlobalObjectiveManager({
      getSettings: () => DefaultSettings,
      hostDeclaredGlobalObjectiveIds: ["shared-assessment"],
      cmi,
      sequencing: null,
      sequencingService: null,
      commonSetCMIValue: () => "true",
    });
    const { objective } = manager.findOrCreateGlobalObjective("shared-assessment");
    objective.score.raw = "75";
    serializer.setGlobalObjectiveManager(manager);

    expect(serializer.renderCommitObject(false).globalObjectives).toMatchObject({
      "shared-assessment": { id: "shared-assessment", rawScore: "75", rawScoreKnown: true },
    });
  });
});
