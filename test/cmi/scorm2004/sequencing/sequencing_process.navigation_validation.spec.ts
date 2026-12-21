import { Activity } from "../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../src/cmi/scorm2004/sequencing/activity_tree";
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

describe("sequencing navigation validation", () => {
  it.each([
    [SequencingRequestType.CONTINUE, "SB.2.7-1", "SB.2.7-2"],
    [SequencingRequestType.PREVIOUS, "SB.2.8-1", "SB.2.8-2"],
  ] as const)(
    "checks the active attempt and parent flow for %s",
    (request, activeException, flowException) => {
      const root = new Activity("root");
      const lesson = new Activity("lesson");
      root.addChild(lesson);
      root.sequencingControls.flow = false;
      const tree = new ActivityTree(root);
      const process = new SequencingProcess(tree);
      expect(process.validateNavigationRequest(request)).toEqual({
        valid: false,
        exception: "SB.2.12-1",
      });

      tree.currentActivity = lesson;
      expect(process.validateNavigationRequest(request, null, lesson)).toEqual({
        valid: false,
        exception: activeException,
      });
      lesson.isActive = false;
      expect(process.validateNavigationRequest(request, null, lesson)).toEqual({
        valid: false,
        exception: flowException,
      });

      root.sequencingControls.flow = true;
      expect(process.validateNavigationRequest(request, null, lesson)).toEqual({
        valid: true,
        exception: null,
      });
    },
  );

  it("refuses to predict a jump without a target or with an unavailable target", () => {
    const lesson = new Activity("lesson");
    const process = new SequencingProcess(new ActivityTree(lesson));
    expect(process.validateNavigationRequest(SequencingRequestType.JUMP)).toEqual({
      valid: false,
      exception: "SB.2.12-5",
    });
    lesson.isAvailable = false;
    expect(process.validateNavigationRequest(SequencingRequestType.JUMP, lesson.id)).toEqual({
      valid: false,
      exception: "SB.2.13-3",
    });
  });

  it("requires a target for both choice validation and a choice request", () => {
    const process = new SequencingProcess(new ActivityTree(new Activity("lesson")));
    expect(process.validateNavigationRequest(SequencingRequestType.CHOICE)).toEqual({
      valid: false,
      exception: "SB.2.12-5",
    });
    expect(process.sequencingRequestProcess(SequencingRequestType.CHOICE)).toMatchObject({
      exception: "SB.2.12-5",
      targetActivity: null,
    });
  });

  it("rejects a disabled leaf for delivery and for choice prediction", () => {
    const root = new Activity("root");
    const lesson = new Activity("lesson");
    root.addChild(lesson);
    root.sequencingControls.choice = true;
    const process = new SequencingProcess(new ActivityTree(root));
    expect(process.canActivityBeDelivered(lesson)).toBe(true);

    const disabled = new SequencingRule(RuleActionType.DISABLED);
    disabled.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
    lesson.sequencingRules.addPreConditionRule(disabled);

    expect(process.canActivityBeDelivered(lesson)).toBe(false);
    expect(process.validateNavigationRequest(SequencingRequestType.CHOICE, lesson.id)).toEqual({
      valid: false,
      exception: "NB.2.1-11",
    });
  });
});
