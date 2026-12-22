import { ADLNav } from "../../../../src/cmi/scorm2004/adl";
import { Activity } from "../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { SequencingProcess } from "../../../../src/cmi/scorm2004/sequencing/sequencing_process";
import {
  RuleActionType,
  RuleCondition,
  RuleConditionType,
  SequencingRule,
} from "../../../../src/cmi/scorm2004/sequencing/sequencing_rules";
import { NavigationValidityService } from "../../../../src/cmi/scorm2004/sequencing/services/navigation_validity_service";
import { SuccessStatus } from "../../../../src/constants/enums";

describe("NavigationValidityService choice paths", () => {
  const allowed = { valid: true, exception: null };
  const blocked = { valid: false, exception: "NB.2.1-11" };

  it.each(["unavailable", "hidden", "disabled by rule"] as const)(
    "rejects a choice through an ancestor that is %s",
    (state) => {
      const root = new Activity("course");
      const current = new Activity("current");
      const chapter = new Activity("chapter");
      const target = new Activity("target");
      root.addChild(current);
      root.addChild(chapter);
      chapter.addChild(target);
      const tree = new ActivityTree(root);
      const service = new NavigationValidityService(tree, new SequencingProcess(tree));

      expect(service.validateChoicePath(current, target)).toEqual(allowed);
      if (state === "unavailable") {
        chapter.isAvailable = false;
      } else if (state === "hidden") {
        chapter.isHiddenFromChoice = true;
      } else {
        const disable = new SequencingRule(RuleActionType.DISABLED);
        disable.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
        chapter.sequencingRules.addPreConditionRule(disable);
      }
      expect(service.isActivityDisabled(chapter)).toBe(true);
      expect(service.validateChoicePath(current, target)).toEqual(blocked);
    },
  );

  it("rejects choice across separate activity trees", () => {
    const current = new Activity("current-course");
    const target = new Activity("other-course");
    const tree = new ActivityTree(current);
    const service = new NavigationValidityService(tree, new SequencingProcess(tree));

    expect(service.validateChoicePath(current, target)).toEqual(blocked);
  });

  it("uses the parent choice control when the target is the current activity's container", () => {
    const root = new Activity("course");
    const chapter = new Activity("chapter");
    const current = new Activity("current");
    root.addChild(chapter);
    chapter.addChild(current);
    chapter.sequencingControls.choice = false;
    const tree = new ActivityTree(root);
    const service = new NavigationValidityService(tree, new SequencingProcess(tree));

    expect(service.validateChoicePath(current, chapter)).toEqual(allowed);
    root.sequencingControls.choice = false;
    expect(service.validateChoicePath(current, chapter)).toEqual(blocked);
  });

  it("lets forward-only choice pass a sibling before and after it reports success", () => {
    const root = new Activity("course");
    const current = new Activity("current");
    const intermediate = new Activity("intermediate");
    const target = new Activity("target");
    root.addChild(current);
    root.addChild(intermediate);
    root.addChild(target);
    root.sequencingControls.forwardOnly = true;
    const tree = new ActivityTree(root);
    const service = new NavigationValidityService(tree, new SequencingProcess(tree));

    expect(service.validateChoicePath(current, target)).toEqual(allowed);
    intermediate.successStatus = SuccessStatus.PASSED;
    expect(service.validateChoicePath(current, target)).toEqual(allowed);
  });

  it("allows forward-only choice past an unavailable or skipped sibling", () => {
    const root = new Activity("course");
    const current = new Activity("current");
    const intermediate = new Activity("intermediate");
    const target = new Activity("target");
    root.addChild(current);
    root.addChild(intermediate);
    root.addChild(target);
    root.sequencingControls.forwardOnly = true;
    const tree = new ActivityTree(root);
    const service = new NavigationValidityService(tree, new SequencingProcess(tree));

    expect(service.validateChoicePath(current, target)).toEqual(allowed);
    intermediate.isAvailable = false;
    expect(service.validateChoicePath(current, target)).toEqual(allowed);
    intermediate.isAvailable = true;
    const skip = new SequencingRule(RuleActionType.SKIP);
    skip.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
    intermediate.sequencingRules.addPreConditionRule(skip);
    expect(service.validateChoicePath(current, target)).toEqual(allowed);
  });

  it("blocks forward choice past a traversal stop on an intervening sibling", () => {
    const root = new Activity("course");
    const current = new Activity("current");
    const intermediate = new Activity("intermediate");
    const target = new Activity("target");
    root.addChild(current);
    root.addChild(intermediate);
    root.addChild(target);
    const tree = new ActivityTree(root);
    const service = new NavigationValidityService(tree, new SequencingProcess(tree));

    expect(service.validateChoicePath(current, target)).toEqual(allowed);
    intermediate.sequencingControls.stopForwardTraversal = true;
    expect(service.validateChoicePath(current, target)).toEqual(blocked);
  });

  it("publishes fresh navigation predictions without optional LMS UI callbacks", () => {
    const root = new Activity("course");
    const current = new Activity("current");
    const next = new Activity("next");
    root.addChild(current);
    root.addChild(next);
    root.sequencingControls.flow = true;
    const tree = new ActivityTree(root);
    tree.currentActivity = current;
    const events = vi.fn();
    const service = new NavigationValidityService(
      tree,
      new SequencingProcess(tree),
      new ADLNav(),
      events,
    );

    service.updateNavigationValidity();

    expect(events).toHaveBeenCalledWith(
      "onNavigationValidityUpdate",
      expect.objectContaining({
        continue: true,
        previous: false,
        choice: expect.objectContaining({ next: "true" }),
        hideLmsUi: [],
        auxiliaryResources: [],
      }),
    );
  });
});
