import { ActivityTreeBuilder } from "../../src/configuration/activity_tree_builder";
import {
  RuleActionType,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";

describe("ActivityTreeBuilder inherited settings", () => {
  it("uses inline rules, skips unknown refs and retains inherited controls", () => {
    const builder = new ActivityTreeBuilder({
      defaults: {
        sequencingControls: { flow: true },
        sequencingRules: {
          preConditionRules: [
            { action: RuleActionType.SKIP, conditions: [{ condition: RuleConditionType.ALWAYS }] },
          ],
        },
      },
    });
    const activity = builder.createActivity({
      id: "lesson",
      title: "Lesson",
      sequencingCollectionRefs: ["missing", "defaults"],
      sequencingRules: {},
      isHiddenFromChoice: true,
      isAvailable: false,
      hideLmsUi: [],
      attemptAbsoluteDurationLimit: "PT30M",
      activityAbsoluteDurationLimit: "PT2H",
      timeLimitAction: "continue,no message",
      timeLimitDuration: "PT20M",
      sharedDataMaps: [
        { targetID: "urn:shared" },
        { targetID: "urn:private", readSharedData: false, writeSharedData: true },
      ],
    });

    expect(activity.sequencingControls.flow).toBe(true);
    expect(activity.sequencingRules.preConditionRules).toEqual([]);
    expect(activity.isHiddenFromChoice).toBe(true);
    expect(activity.isAvailable).toBe(false);
    expect(activity.hideLmsUi).toEqual([]);
    expect(activity.attemptAbsoluteDurationLimit).toBe("PT30M");
    expect(activity.activityAbsoluteDurationLimit).toBe("PT2H");
    expect(activity.timeLimitAction).toBe("continue,no message");
    expect(activity.timeLimitDuration).toBe("PT20M");
    expect(activity.sharedDataMaps).toEqual([
      { targetID: "urn:shared", readSharedData: true, writeSharedData: false },
      { targetID: "urn:private", readSharedData: false, writeSharedData: true },
    ]);
  });

  it("can declare a primary objective without setting a scaled passing score", () => {
    const activity = new ActivityTreeBuilder().createActivity({
      id: "lesson",
      title: "Lesson",
      primaryObjective: { objectiveID: "comprehension" },
    });

    expect(activity.primaryObjective).toMatchObject({
      id: "comprehension",
      minNormalizedMeasure: null,
      mapInfo: [],
    });
    expect(activity.scaledPassingScore).toBe(1);
  });

  it("combines inherited and inline objective maps and applies the inline measure", () => {
    const activity = new ActivityTreeBuilder({
      shared: {
        primaryObjective: {
          objectiveID: "mastery",
          minNormalizedMeasure: 0.5,
          mapInfo: [{ targetObjectiveID: "urn:entrance", readSatisfiedStatus: false }],
        },
      },
    }).createActivity({
      id: "lesson",
      title: "Lesson",
      sequencingIdRef: "shared",
      primaryObjective: {
        objectiveID: "mastery",
        minNormalizedMeasure: 0.8,
        mapInfo: [{ targetObjectiveID: "urn:completion", writeSatisfiedStatus: true }],
      },
    });

    expect(activity.scaledPassingScore).toBe(0.8);
    expect(activity.primaryObjective?.mapInfo).toMatchObject([
      {
        targetObjectiveID: "urn:entrance",
        readSatisfiedStatus: false,
        writeSatisfiedStatus: false,
      },
      {
        targetObjectiveID: "urn:completion",
        readSatisfiedStatus: true,
        writeSatisfiedStatus: true,
      },
    ]);
  });
});
