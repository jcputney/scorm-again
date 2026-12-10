import { Activity } from "../../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { ActivityTreeQueries } from "../../../../../src/cmi/scorm2004/sequencing/utils/activity_tree_queries";
import {
  ChoiceConstraintValidator,
  validateConstrainedChoice,
} from "../../../../../src/cmi/scorm2004/sequencing/validators/choice_constraint_validator";
import { CompletionStatus } from "../../../../../src/constants/enums";

describe("choice constraint cluster boundaries", () => {
  it("rejects a target in a different activity tree", () => {
    const course = new Activity("course");
    const current = new Activity("current");
    course.addChild(current);

    expect(validateConstrainedChoice(current, new Activity("other-course"))).toBe(false);
  });

  it("climbs past a constrained cluster with no sibling to reach the next branch", () => {
    const root = new Activity("course");
    const chapter = new Activity("chapter");
    const constrained = new Activity("constrained");
    const current = new Activity("current");
    const next = new Activity("next");
    const target = new Activity("target");
    const distant = new Activity("distant");
    root.addChild(chapter);
    root.addChild(next);
    root.addChild(distant);
    chapter.addChild(constrained);
    constrained.addChild(current);
    next.addChild(target);
    constrained.sequencingControls.constrainChoice = true;

    expect(validateConstrainedChoice(current, target)).toBe(true);
    expect(validateConstrainedChoice(current, distant)).toBe(false);
  });

  it("filters backward flow candidates by completion without excluding incomplete non-flow choices", () => {
    const root = new Activity("course");
    const completed = new Activity("completed");
    const incomplete = new Activity("incomplete");
    const current = new Activity("current");
    root.addChild(completed);
    root.addChild(incomplete);
    root.addChild(current);
    completed.completionStatus = CompletionStatus.COMPLETED;
    incomplete.completionStatus = CompletionStatus.INCOMPLETE;
    root.sequencingControls.constrainChoice = true;
    root.sequencingControls.flow = true;
    const tree = new ActivityTree(root);
    tree.currentActivity = current;
    const validator = new ChoiceConstraintValidator(tree, new ActivityTreeQueries(tree));

    expect(validator.validateFlowConstraints(root, [completed, incomplete])).toEqual({
      valid: true,
      validChildren: [completed],
    });
    root.sequencingControls.flow = false;
    expect(validator.validateFlowConstraints(root, [completed, incomplete])).toEqual({
      valid: true,
      validChildren: [completed, incomplete],
    });
  });

  it("permits traversal into a prior forward-only sibling after it is completed and choice-enabled", () => {
    const root = new Activity("course");
    const prior = new Activity("prior");
    const current = new Activity("current");
    root.addChild(prior);
    root.addChild(current);
    root.sequencingControls.forwardOnly = true;
    root.sequencingControls.constrainChoice = true;
    const tree = new ActivityTree(root);
    const validator = new ChoiceConstraintValidator(tree, new ActivityTreeQueries(tree));

    expect(validator.validateTraversalConstraints(prior)).toEqual({
      canTraverse: true,
      canTraverseInto: true,
    });
    tree.currentActivity = current;
    expect(validator.validateTraversalConstraints(prior)).toEqual({
      canTraverse: false,
      canTraverseInto: false,
    });
    prior.completionStatus = CompletionStatus.COMPLETED;
    expect(validator.validateTraversalConstraints(prior)).toEqual({
      canTraverse: true,
      canTraverseInto: true,
    });
    prior.sequencingControls.choice = false;
    expect(validator.validateTraversalConstraints(prior)).toEqual({
      canTraverse: false,
      canTraverseInto: false,
    });
  });
});
