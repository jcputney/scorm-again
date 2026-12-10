import { Activity, ActivityObjective } from "../../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { DeliveryHandler } from "../../../../../src/cmi/scorm2004/sequencing/handlers/delivery_handler";
import { RollupProcess } from "../../../../../src/cmi/scorm2004/sequencing/rollup_process";
import type { GlobalObjective } from "../../../../../src/cmi/scorm2004/sequencing/objectives/global_objective_synchronizer";
import { CompletionStatus } from "../../../../../src/constants/enums";

describe("DB.1.1 delivery paths", () => {
  it("ends the departed parent attempt on standalone delivery and keeps the shared ancestor active", () => {
    const root = new Activity("course");
    const oldCluster = new Activity("old-cluster");
    const oldLesson = new Activity("old-lesson");
    const nextLesson = new Activity("next-lesson");
    root.addChild(oldCluster);
    oldCluster.addChild(oldLesson);
    root.addChild(nextLesson);
    const tree = new ActivityTree(root);
    const handler = new DeliveryHandler(tree, new RollupProcess(), new Map());
    handler.contentDeliveryEnvironmentProcess(oldLesson);
    oldLesson.isActive = false;

    expect(handler.getActivityPath(nextLesson, false)).toEqual([root]);
    expect(handler.processDeliveryRequest(nextLesson)).toMatchObject({
      valid: true,
      targetActivity: nextLesson,
    });
    handler.contentDeliveryEnvironmentProcess(nextLesson);

    expect(oldCluster.isActive).toBe(false);
    expect(root.isActive).toBe(true);
    expect(root.attemptCount).toBe(1);
    expect(nextLesson.attemptCount).toBe(1);
    expect(tree.currentActivity).toBe(nextLesson);
  });

  it("returns LMS metadata with ordered UI directives and the nearest resource for each id", () => {
    const root = new Activity("root");
    const lesson = new Activity("lesson");
    root.addChild(lesson);
    root.hideLmsUi = ["exit", "continue", "exit"];
    root.addAuxiliaryResource({ resourceId: "help", purpose: "course help" });
    lesson.hideLmsUi = ["previous"];
    lesson.addAuxiliaryResource({ resourceId: " help ", purpose: " lesson help " });
    lesson.addAuxiliaryResource({ resourceId: "help", purpose: "duplicate" });
    lesson.addAuxiliaryResource({ resourceId: " ", purpose: "missing id" });
    const handler = new DeliveryHandler(
      new ActivityTree(root),
      new RollupProcess(),
      new Map(),
      null,
      null,
      {
        defaultHideLmsUi: ["exitAll"],
        defaultAuxiliaryResources: [
          { resourceId: "", purpose: "missing default id" },
          { resourceId: "help", purpose: "default help" },
          { resourceId: "glossary", purpose: "definitions" },
        ],
      },
    );

    expect(handler.getContentActivityData(lesson)).toMatchObject({
      hideLmsUi: ["continue", "previous", "exit", "exitAll"],
      auxiliaryResources: [
        { resourceId: "help", purpose: "lesson help" },
        { resourceId: "glossary", purpose: "definitions" },
      ],
    });
  });

  it("keeps a sibling's read-mapped measure available during a new parent attempt", () => {
    const root = new Activity("root");
    const first = new Activity("first");
    const sibling = new Activity("sibling");
    const unmapped = new Activity("unmapped");
    root.addChild(first);
    root.addChild(sibling);
    root.addChild(unmapped);
    sibling.primaryObjective = new ActivityObjective("local", {
      mapInfo: [
        {
          targetObjectiveID: "shared",
          readSatisfiedStatus: false,
          readNormalizedMeasure: true,
        },
      ],
    });
    const shared: GlobalObjective = {
      id: "shared",
      satisfiedStatus: false,
      satisfiedStatusKnown: false,
      normalizedMeasure: 0.8,
      normalizedMeasureKnown: true,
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
    };
    const tree = new ActivityTree(root);
    const handler = new DeliveryHandler(tree, new RollupProcess(), new Map([[shared.id, shared]]));

    handler.contentDeliveryEnvironmentProcess(first);

    expect(root.attemptCount).toBe(1);
    expect(sibling.objectiveInfoAvailableInCurrentParentAttempt).toBe(true);
    expect(sibling.progressInfoAvailableInCurrentParentAttempt).toBe(false);
    expect(unmapped.objectiveInfoAvailableInCurrentParentAttempt).toBe(false);
    expect(sibling.attemptCount).toBe(0);
  });
});
