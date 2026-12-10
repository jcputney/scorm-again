import { Activity } from "../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { TerminationHandler } from "../../../../src/cmi/scorm2004/sequencing/handlers/termination_handler";
import { RollupProcess } from "../../../../src/cmi/scorm2004/sequencing/rollup_process";
import {
  SequencingProcess,
  SequencingRequestType,
} from "../../../../src/cmi/scorm2004/sequencing/sequencing_process";
import {
  RuleActionType,
  RuleCondition,
  RuleConditionType,
  SequencingRule,
} from "../../../../src/cmi/scorm2004/sequencing/sequencing_rules";

describe("TB.2.3 termination and ancestor exit rules", () => {
  function fixture() {
    const root = new Activity("root");
    const cluster = new Activity("cluster");
    const lesson = new Activity("lesson");
    root.addChild(cluster);
    cluster.addChild(lesson);
    const tree = new ActivityTree(root);
    const events = vi.fn();
    const handler = new TerminationHandler(
      tree,
      new SequencingProcess(tree),
      new RollupProcess(),
      new Map(),
      events,
    );
    return { root, cluster, lesson, tree, events, handler };
  }

  it("refuses termination before the sequencing session starts", () => {
    const { handler, lesson, events } = fixture();
    expect(handler.processTerminationRequest(SequencingRequestType.EXIT)).toEqual({
      valid: false,
      exception: "TB.2.3-1",
      sequencingRequest: null,
      terminationRequest: SequencingRequestType.EXIT,
    });
    expect(lesson.isActive).toBe(false);
    expect(events).not.toHaveBeenCalled();
  });

  it("refuses a sequencing-only request sent to termination processing", () => {
    const { handler, tree, lesson } = fixture();
    tree.currentActivity = lesson;
    expect(handler.processTerminationRequest(SequencingRequestType.RETRY)).toMatchObject({
      valid: false,
      exception: "TB.2.3-7",
      sequencingRequest: null,
    });
    expect(tree.currentActivity).toBe(lesson);
    expect(lesson.isActive).toBe(true);
  });

  it("ends the session when an ancestor exit-all rule fires", () => {
    const { root, cluster, lesson, tree, events, handler } = fixture();
    const rule = new SequencingRule(RuleActionType.EXIT_ALL);
    rule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
    cluster.sequencingRules.addExitConditionRule(rule);
    tree.currentActivity = lesson;

    expect(handler.processTerminationRequest(SequencingRequestType.EXIT)).toEqual({
      valid: true,
      exception: null,
      terminationRequest: SequencingRequestType.EXIT_ALL,
      sequencingRequest: SequencingRequestType.EXIT,
    });
    expect(events).toHaveBeenCalledWith("onAncestorExitAction", {
      activity: "cluster",
      action: "EXIT_ALL",
    });
    expect(tree.currentActivity).toBeNull();
    expect([root.isActive, cluster.isActive, lesson.isActive]).toEqual([false, false, false]);
  });

  it("rejects a root ancestor exit-parent rule because the root has no parent", () => {
    const { root, cluster, lesson, tree, handler } = fixture();
    const rule = new SequencingRule(RuleActionType.EXIT_PARENT);
    rule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
    root.sequencingRules.addExitConditionRule(rule);
    tree.currentActivity = lesson;

    expect(handler.processTerminationRequest(SequencingRequestType.EXIT)).toMatchObject({
      valid: false,
      exception: "TB.2.3-4",
      sequencingRequest: null,
    });
    expect(lesson.isActive).toBe(false);
    expect(cluster.isActive).toBe(true);
    expect(root.isActive).toBe(true);
  });

  it("evaluates the root's retry post-condition after an ancestor exits to its parent", () => {
    const { root, cluster, lesson, tree, events, handler } = fixture();
    const exitParent = new SequencingRule(RuleActionType.EXIT_PARENT);
    exitParent.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
    cluster.sequencingRules.addExitConditionRule(exitParent);
    const retry = new SequencingRule(RuleActionType.RETRY);
    retry.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
    root.sequencingRules.addPostConditionRule(retry);
    tree.currentActivity = lesson;

    expect(handler.processTerminationRequest(SequencingRequestType.EXIT)).toMatchObject({
      valid: true,
      exception: null,
      sequencingRequest: SequencingRequestType.RETRY,
    });
    expect(events).toHaveBeenCalledWith("onAncestorExitAction", {
      activity: cluster.id,
      action: "EXIT_PARENT",
      currentActivity: root.id,
    });
    expect(tree.currentActivity).toBe(root);
    expect([root.isActive, cluster.isActive, lesson.isActive]).toEqual([false, false, false]);
  });
});
