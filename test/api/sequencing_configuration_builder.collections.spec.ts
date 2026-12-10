import { ActivityTreeBuilder } from "../../src/configuration/activity_tree_builder";
import { SequencingConfigurationBuilder } from "../../src/configuration/sequencing_configuration_builder";
import {
  RollupActionType,
  RollupConditionCombination,
  RollupConditionOperator,
  RollupConditionType,
  RollupConsiderationType,
} from "../../src/cmi/scorm2004/sequencing/rollup_rules";
import {
  RuleActionType,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";
import type { SequencingCollectionSettings } from "../../src/types/sequencing_types";

describe("SequencingConfigurationBuilder collections", () => {
  const builder = new SequencingConfigurationBuilder();

  it("copies collection objectives, sequencing rules and rollup rules for reuse", () => {
    const collection: SequencingCollectionSettings = {
      id: " defaults ",
      primaryObjective: { objectiveID: "mastery" },
      objectives: [{ objectiveID: "practice", mapInfo: [{ targetObjectiveID: "global" }] }],
      sequencingRules: {
        exitConditionRules: [
          {
            action: RuleActionType.EXIT,
            conditionCombination: "all",
            conditions: [
              {
                condition: RuleConditionType.SATISFIED,
                referencedObjective: "practice",
                parameters: { threshold: 0.7 },
              },
            ],
          },
        ],
      },
      rollupRules: {
        rules: [
          {
            action: RollupActionType.COMPLETED,
            conditionCombination: RollupConditionCombination.ALL,
            consideration: RollupConsiderationType.AT_LEAST_COUNT,
            minimumCount: 2,
            minimumPercent: 0.5,
            conditions: [
              { condition: RollupConditionType.COMPLETED },
              {
                condition: RollupConditionType.ACTIVITY_PROGRESS_KNOWN,
                operator: RollupConditionOperator.NOT,
                parameters: { example: true },
              },
            ],
          },
          {
            action: RollupActionType.SATISFIED,
            conditions: [{ condition: RollupConditionType.ALWAYS }],
          },
        ],
      },
      rollupConsiderations: { requiredForCompleted: "ifNotSkipped" },
      auxiliaryResources: [{ resourceId: " urn:guide ", purpose: " help " }],
    };

    const result = builder.sanitizeSequencingCollections([{}, { id: " " }, collection]);
    expect(Object.keys(result)).toEqual(["defaults"]);
    expect(result.defaults.primaryObjective).toEqual({ objectiveID: "mastery" });
    expect(result.defaults.auxiliaryResources).toEqual([
      { resourceId: "urn:guide", purpose: "help" },
    ]);
    expect(result.defaults.rollupRules).toEqual(collection.rollupRules);
    expect(result.defaults.sequencingRules).toEqual(collection.sequencingRules);

    collection.objectives![0].mapInfo![0].targetObjectiveID = "changed";
    collection.sequencingRules!.exitConditionRules![0].conditions[0].parameters!.threshold = 0.3;
    collection.rollupRules!.rules[0].conditions[1].parameters!.example = false;
    const activity = new ActivityTreeBuilder(result, builder).createActivity({
      id: "lesson",
      title: "Lesson",
      sequencingCollectionRefs: [" ", " defaults ", "defaults"],
    });

    expect(activity.primaryObjective?.id).toBe("mastery");
    expect(result.defaults.objectives?.[0].mapInfo?.[0].targetObjectiveID).toBe("global");
    expect(activity.sequencingRules.exitConditionRules).toHaveLength(1);
    expect(
      activity.sequencingRules.exitConditionRules[0].conditions[0].parameters.get("threshold"),
    ).toBe(0.7);
    expect(activity.rollupRules.rules.map((rule) => rule.action)).toEqual([
      RollupActionType.COMPLETED,
      RollupActionType.SATISFIED,
    ]);
    expect(activity.rollupRules.rules[0].conditions[1].parameters.get("example")).toBe(true);
    expect(activity.requiredForCompleted).toBe("ifNotSkipped");
  });

  it("deduplicates auxiliary resources and keeps inherited UI settings when inline settings are empty", () => {
    const defaults = builder.sanitizeSequencingCollections({
      common: {
        hideLmsUi: ["continue", "continue"],
        auxiliaryResources: [
          { resourceId: " urn:guide ", purpose: " help " },
          { resourceId: "urn:guide", purpose: "help" },
          { resourceId: " ", purpose: "help" },
          { resourceId: "urn:blank", purpose: " " },
        ],
      },
      empty: { hideLmsUi: [], auxiliaryResources: [] },
    });
    const activity = new ActivityTreeBuilder(defaults, builder).createActivity({
      id: "lesson",
      title: "Lesson",
      sequencingCollectionRefs: ["empty", "common"],
      hideLmsUi: [],
      auxiliaryResources: [
        { resourceId: "urn:guide", purpose: "alternate" },
        { resourceId: "urn:notes", purpose: "notes" },
      ],
    });

    expect(activity.hideLmsUi).toEqual(["continue"]);
    expect(activity.auxiliaryResources).toEqual([
      { resourceId: "urn:guide", purpose: "help" },
      { resourceId: "urn:notes", purpose: "notes" },
    ]);
    expect(builder.sanitizeHideLmsUi(undefined)).toEqual([]);
    expect(builder.sanitizeAuxiliaryResources()).toEqual([]);
    expect(builder.mergeAuxiliaryResources(undefined, undefined)).toEqual([]);
    expect(
      builder.mergeAuxiliaryResources(
        [
          { resourceId: "", purpose: "missing" },
          { resourceId: "urn:guide", purpose: "help" },
        ],
        undefined,
      ),
    ).toEqual([{ resourceId: "urn:guide", purpose: "help" }]);
  });

  it("leaves hidden flags intact when selecting and hiding are configured separately", () => {
    const activity = new ActivityTreeBuilder().createActivity({
      id: "root",
      title: "Course",
      children: [
        { id: "a", title: "A" },
        { id: "b", title: "B" },
      ],
      selectionRandomizationState: {
        selectedChildIds: ["a"],
        hiddenFromChoiceChildIds: ["a"],
      },
    });
    expect(
      activity.children.map(({ isAvailable, isHiddenFromChoice }) => [
        isAvailable,
        isHiddenFromChoice,
      ]),
    ).toEqual([
      [true, true],
      [false, false],
    ]);
    expect(activity.getAvailableChildren().map(({ id }) => id)).toEqual(["a"]);
  });

  it.each([
    { state: {}, flags: [false, false] },
    { state: { selectionCountStatus: false }, flags: [false, false] },
    { state: { reorderChildren: true }, flags: [false, true] },
    { state: { childOrder: ["b", "a"] }, flags: [false, false] },
    { state: { hiddenFromChoiceChildIds: ["a"] }, flags: [false, false] },
  ])("applies sparse selection settings independently ($state)", ({ state, flags }) => {
    const activity = new ActivityTreeBuilder().createActivity({
      id: "root",
      title: "Course",
      children: [
        { id: "a", title: "A" },
        { id: "b", title: "B" },
      ],
      selectionRandomizationState: state,
    });

    expect([
      activity.sequencingControls.selectionCountStatus,
      activity.sequencingControls.reorderChildren,
    ]).toEqual(flags);
    expect(activity.children.map(({ id }) => id)).toEqual(state.childOrder ?? ["a", "b"]);
    expect(
      activity.children.filter(({ isHiddenFromChoice }) => isHiddenFromChoice).map(({ id }) => id),
    ).toEqual(state.hiddenFromChoiceChildIds ?? []);
    expect(activity.getAvailableChildren()).toEqual(activity.children);
  });
});
