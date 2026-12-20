import { Activity } from "../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { NavigationLookAhead } from "../../../../src/cmi/scorm2004/sequencing/navigation_look_ahead";
import { SequencingProcess } from "../../../../src/cmi/scorm2004/sequencing/sequencing_process";
import {
  RuleActionType,
  RuleCondition,
  RuleConditionType,
  SequencingRule,
} from "../../../../src/cmi/scorm2004/sequencing/sequencing_rules";

describe("look-ahead for backward flow", () => {
  function fixture() {
    const root = new Activity("root");
    const earlier = new Activity("earlier");
    const cluster = new Activity("cluster");
    const entry = new Activity("entry");
    const current = new Activity("current");
    root.addChild(earlier);
    root.addChild(cluster);
    root.addChild(current);
    cluster.addChild(entry);
    root.sequencingControls.flow = true;
    cluster.sequencingControls.flow = true;
    cluster.sequencingControls.forwardOnly = true;
    const tree = new ActivityTree(root);
    tree.currentActivity = current;
    const lookAhead = new NavigationLookAhead(tree, new SequencingProcess(tree));
    return { earlier, cluster, entry, current, lookAhead };
  }

  it("stops backward flow when entering a forward-only cluster hits stopForwardTraversal on its child", () => {
    const { entry, lookAhead } = fixture();
    expect(lookAhead.predictPreviousEnabled()).toBe(true);
    entry.sequencingControls.stopForwardTraversal = true;
    expect(lookAhead.predictPreviousEnabled()).toBe(false);
  });

  it("does not search earlier siblings when the entry child of a previous cluster is disabled", () => {
    const { entry, current, lookAhead } = fixture();
    const disabled = new SequencingRule(RuleActionType.DISABLED);
    disabled.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
    entry.sequencingRules.addPreConditionRule(disabled);

    expect(lookAhead.predictPreviousEnabled()).toBe(false);
    expect(current.isActive).toBe(true);
    expect(entry.attemptCount).toBe(0);
  });

  it("can predict backward entry into a forward-only cluster without an LMS limits hook", () => {
    const { earlier, cluster, entry, lookAhead } = fixture();
    earlier.isAvailable = false;

    expect(lookAhead.predictPreviousEnabled()).toBe(true);
    expect(entry.isActive).toBe(false);

    const skipped = new SequencingRule(RuleActionType.SKIP);
    skipped.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
    cluster.sequencingRules.addPreConditionRule(skipped);
    expect(lookAhead.predictPreviousEnabled()).toBe(false);
    expect(cluster.wasSkipped).toBe(false);
  });

  it("keeps looking for a previous lesson when the neighboring activity is unavailable", () => {
    const { cluster, lookAhead } = fixture();
    cluster.isAvailable = false;
    expect(lookAhead.predictPreviousEnabled()).toBe(true);
  });
});
