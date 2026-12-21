import { ADLNav } from "../../../../src/cmi/scorm2004/adl";
import { TerminationHandler } from "../../../../src/cmi/scorm2004/sequencing/handlers/termination_handler";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  NavigationRequestType,
  OverallSequencingProcess,
} from "../../../../src/cmi/scorm2004/sequencing/overall_sequencing_process";
import { SequencingProcess } from "../../../../src/cmi/scorm2004/sequencing/sequencing_process";
import { RollupProcess } from "../../../../src/cmi/scorm2004/sequencing/rollup_process";
import { ActivityTree } from "../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { Activity, ActivityObjective } from "../../../../src/cmi/scorm2004/sequencing/activity";
import {
  RuleActionType,
  RuleCondition,
  RuleConditionType,
  RuleConditionOperator,
  SequencingRule,
} from "../../../../src/cmi/scorm2004/sequencing/sequencing_rules";
import { getExceptionDescription } from "../../../../src/constants/sequencing_exceptions";

describe("Termination Request Process (TB.2.3)", () => {
  let overallProcess: OverallSequencingProcess;
  let activityTree: ActivityTree;
  let sequencingProcess: SequencingProcess;
  let rollupProcess: RollupProcess;
  let root: Activity;
  let child1: Activity;
  let child2: Activity;
  let grandchild1: Activity;
  let grandchild2: Activity;

  beforeEach(() => {
    // Create activity tree
    activityTree = new ActivityTree();
    root = new Activity("root", "Course");
    child1 = new Activity("module1", "Module 1");
    child2 = new Activity("module2", "Module 2");
    grandchild1 = new Activity("lesson1", "Lesson 1");
    grandchild2 = new Activity("lesson2", "Lesson 2");

    root.addChild(child1);
    root.addChild(child2);
    child1.addChild(grandchild1);
    child1.addChild(grandchild2);

    activityTree.root = root;

    // Enable flow for testing
    root.sequencingControls.flow = true;
    root.sequencingControls.choice = true;
    child1.sequencingControls.flow = true;
    child2.sequencingControls.flow = true;

    // Disable auto-completion to test termination logic in isolation
    root.sequencingControls.completionSetByContent = true;
    child1.sequencingControls.completionSetByContent = true;
    child2.sequencingControls.completionSetByContent = true;
    grandchild1.sequencingControls.completionSetByContent = true;
    grandchild2.sequencingControls.completionSetByContent = true;

    sequencingProcess = new SequencingProcess(activityTree);
    rollupProcess = new RollupProcess();

    overallProcess = new OverallSequencingProcess(activityTree, sequencingProcess, rollupProcess);
  });

  describe("EXIT termination", () => {
    it("should terminate current activity on EXIT request", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.attemptCount = 1;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
    });

    it("should call End Attempt Process (UP.4) for active activity", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.completionStatus = "unknown";

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
      expect(grandchild1.completionStatus).toBe("unknown"); // UP.4 sets no default here
    });

    it("should trigger rollup after termination", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.objectiveSatisfiedStatus = true;
      child1.sequencingControls.rollupObjectiveSatisfied = true;

      const rollupSpy = vi.spyOn(rollupProcess, "overallRollupProcess");

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      expect(rollupSpy).toHaveBeenCalledWith(grandchild1, expect.any(Map), false);
    });
  });

  describe("EXIT_ALL termination", () => {
    it("should terminate all activities and clear current", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      child1.isActive = true;
      root.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT_ALL);

      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
      expect(activityTree.currentActivity).toBeNull();
    });

    it("should handle EXIT at root as EXIT_ALL", () => {
      activityTree.currentActivity = root;
      root.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      expect(root.isActive).toBe(false);
      expect(activityTree.currentActivity).toBeNull();
    });
  });

  describe("ABANDON termination", () => {
    it("should abandon activity without ending attempt", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.completionStatus = "incomplete";

      const result = overallProcess.processNavigationRequest(NavigationRequestType.ABANDON);

      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
      expect(grandchild1.completionStatus).toBe("incomplete"); // Should not change
    });

    it("should retain the inactive current activity after ABANDON", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.ABANDON);

      expect(result.valid).toBe(true);
      expect(activityTree.currentActivity).toBe(grandchild1);
    });
  });

  describe("ABANDON_ALL termination", () => {
    it("should abandon all activities and clear current", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      child1.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.ABANDON_ALL);

      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
      expect(activityTree.currentActivity).toBeNull();
    });
  });

  describe("SUSPEND_ALL termination", () => {
    it("should suspend current activity and all ancestors", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.SUSPEND_ALL);

      expect(result.valid).toBe(true);
      // Per TB.2.3 5.5, all activities in path should be suspended
      expect(grandchild1.isActive).toBe(false);
      expect(grandchild1.isSuspended).toBe(true);
      expect(child1.isSuspended).toBe(true);
      expect(root.isSuspended).toBe(true);
      expect(activityTree.suspendedActivity).toBe(grandchild1);
      // The root is only a transient TB.2.3 pointer; the ended session leaves no current activity.
      expect(activityTree.currentActivity).toBeNull();
    });

    it("should suspend root when it is current activity", () => {
      activityTree.currentActivity = root;
      root.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.SUSPEND_ALL);

      expect(result.valid).toBe(true);
      // Root CAN be suspended when it is the current activity
      expect(root.isSuspended).toBe(true);
      expect(root.isActive).toBe(false);
      expect(activityTree.suspendedActivity).toBe(root);
      expect(activityTree.currentActivity).toBeNull();
    });
  });

  describe("Integration with Exit Action Rules (TB.2.1)", () => {
    it("should apply exit action rules during termination", () => {
      // Add exit action rule
      const exitRule = new SequencingRule(RuleActionType.EXIT);
      exitRule.addCondition(new RuleCondition(RuleConditionType.SATISFIED));
      grandchild1.sequencingRules.addExitConditionRule(exitRule);

      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.objectiveSatisfiedStatus = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.CONTINUE);

      expect(result.valid).toBe(true);
      // Exit action rules should be evaluated
    });

    it("should handle EXIT_PARENT action", () => {
      // Add exit parent rule
      const exitRule = new SequencingRule(RuleActionType.EXIT_PARENT);
      exitRule.addCondition(new RuleCondition(RuleConditionType.SATISFIED));
      grandchild1.sequencingRules.addExitConditionRule(exitRule);

      // Enable flow controls
      root.sequencingControls.flow = true;
      child1.sequencingControls.flow = true;
      child2.sequencingControls.flow = true;

      // Add a sibling to child1 so there's somewhere to continue to
      grandchild1.isActive = true;
      grandchild1.objectiveSatisfiedStatus = true;
      child1.isActive = true;
      child2.isActive = false; // Not active, so we can flow to it
      root.isActive = true;

      activityTree.currentActivity = grandchild1;

      // Process EXIT request directly (not CONTINUE)
      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      // After EXIT_PARENT, child1 and its descendants should be terminated
      expect(child1.isActive).toBe(false);
      expect(grandchild1.isActive).toBe(false);
    });

    it("should handle EXIT_ALL action", () => {
      // Add exit all rule
      const exitRule = new SequencingRule(RuleActionType.EXIT_ALL);
      exitRule.addCondition(new RuleCondition(RuleConditionType.SATISFIED));
      grandchild1.sequencingRules.addExitConditionRule(exitRule);

      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.objectiveSatisfiedStatus = true;
      root.isActive = true;
      child1.isActive = true;

      // Process EXIT request directly (not CONTINUE)
      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      // After EXIT_ALL, all activities should be terminated
      expect(root.isActive).toBe(false);
      expect(child1.isActive).toBe(false);
      expect(grandchild1.isActive).toBe(false);
      expect(activityTree.currentActivity).toBeNull();
    });
  });

  describe("Integration with Post-Condition Rules (TB.2.2)", () => {
    beforeEach(() => {
      // Add post-condition rules
      const postRule = (grandchild1.sequencingRules.postConditionRules[0] = new SequencingRule(
        RuleActionType.CONTINUE,
      ));
      postRule.addCondition(new RuleCondition(RuleConditionType.COMPLETED));
    });

    it("should apply post-condition rules after termination", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.isCompleted = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      // Post-condition CONTINUE will be attempted
      // May succeed or fail depending on flow availability, but should not fail in termination
      if (!result.valid && result.exception) {
        // Should fail in sequencing (SB.x), not termination (TB.2.3)
        expect(result.exception).toMatch(/^SB\./);
      } else {
        expect(result.valid).toBe(true);
      }
    });

    /**
     * @spec SCORM 2004 4th Ed. SN TB.2.2/TB.2.3
     */
    it("should restart at the first deliverable activity for retryAll", () => {
      const retryAllRule = new SequencingRule(RuleActionType.RETRY_ALL);
      retryAllRule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
      grandchild1.sequencingRules.postConditionRules.length = 0;
      grandchild1.sequencingRules.addPostConditionRule(retryAllRule);

      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      child1.isActive = true;
      root.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.CONTINUE);

      expect(result.valid).toBe(true);
      expect(result.exception).toBeNull();
      expect(result.targetActivity).toBe(grandchild1);
      expect(activityTree.currentActivity).toBe(grandchild1);
    });
  });

  describe("Termination failure scenarios", () => {
    it("should fail termination if no current activity", () => {
      activityTree.currentActivity = null;

      // Internal termination should fail, causing overall process to fail
      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(false);
      expect(result.exception).toBe("NB.2.1-13"); // Navigation validation fails first
    });

    it("should return TB.2.3-2 when terminating already-terminated activity", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = false; // Already terminated

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      // TB.2.3-2 check - cannot terminate an already-terminated activity
      expect(result.valid).toBe(false);
      expect(result.exception).toBe("TB.2.3-2");
    });

    it("should return TB.2.3-3 when suspending inactive root activity", () => {
      activityTree.currentActivity = root;
      root.isActive = false; // Not active
      root.isSuspended = false; // Not suspended

      const result = overallProcess.processNavigationRequest(NavigationRequestType.SUSPEND_ALL);

      // TB.2.3-3: Nothing to suspend (root activity is not active or suspended)
      expect(result.valid).toBe(false);
      expect(result.exception).toBe("TB.2.3-3");
    });

    it("TB.2.3-6 exception exists for abandon all edge case", () => {
      // TB.2.3-6 is defined for ABANDON_ALL when activity path is empty
      // This is a rare edge case that's difficult to trigger in practice
      // because the path formation always includes at least currentActivity
      // The exception exists for spec completeness and safety

      // Verify the exception code is properly defined
      expect(getExceptionDescription("TB.2.3-6")).toBe("Nothing to abandon");
    });

    it("should return TB.2.3-7 for undefined termination request via navigation", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      // Use an invalid navigation request type
      // Navigation validation happens first, so we get NB.2.1-18 instead of TB.2.3-7
      const result = overallProcess.processNavigationRequest("INVALID_TERMINATION" as any);

      // Navigation validates first before termination, so NB.2.1-18 is returned
      // TB.2.3-7 is an internal guard for when termination is called directly
      expect(result.valid).toBe(false);
      expect(result.exception).toBe("NB.2.1-18");
    });
  });

  describe("Terminate Descendent Attempts (UP.3)", () => {
    it("should terminate all descendant attempts", () => {
      activityTree.currentActivity = child1;
      child1.isActive = true;
      grandchild1.isActive = true;
      grandchild2.isActive = true;

      // Trigger termination that includes descendants
      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
      expect(grandchild2.isActive).toBe(false);
    });

    it("should apply exit rules recursively during descendant termination", () => {
      // Set up exit rule on grandchild that exits parent
      const exitRule = (grandchild1.sequencingRules.exitConditionRules[0] = new SequencingRule(
        RuleActionType.EXIT_PARENT,
      ));
      exitRule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));

      activityTree.currentActivity = child1;
      child1.isActive = true;
      grandchild1.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      expect(child1.isActive).toBe(false);
      expect(grandchild1.isActive).toBe(false);
    });
  });

  describe("State consistency after termination", () => {
    it("should maintain consistent state after EXIT", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
      expect(grandchild1.isSuspended).toBe(false);
      expect(activityTree.currentActivity).toBe(grandchild1);
    });

    it("should maintain consistent state after SUSPEND", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.SUSPEND_ALL);

      expect(result.valid).toBe(true);
      // fix: all ancestors are suspended
      expect(grandchild1.isActive).toBe(false);
      expect(grandchild1.isSuspended).toBe(true);
      expect(child1.isSuspended).toBe(true);
      expect(root.isSuspended).toBe(true);
      expect(activityTree.suspendedActivity).toBe(grandchild1);
      // The root is only a transient TB.2.3 pointer; the ended session leaves no current activity.
      expect(activityTree.currentActivity).toBeNull();
    });

    it("should clear suspended state when resuming different activity", () => {
      // First suspend an activity
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      overallProcess.processNavigationRequest(NavigationRequestType.SUSPEND_ALL);

      expect(grandchild1.isSuspended).toBe(true);
      expect(child1.isSuspended).toBe(true);
      expect(activityTree.suspendedActivity).toBe(grandchild1);

      // Simulate session boundary
      activityTree.currentActivity = null;

      // Now choose a different activity
      const result = overallProcess.processNavigationRequest(
        NavigationRequestType.CHOICE,
        "lesson2",
      );

      expect(result.valid).toBe(true);
      // Per DB.2.1: all suspended activities should be cleared
      expect(grandchild1.isSuspended).toBe(false);
      expect(child1.isSuspended).toBe(false);
      expect(root.isSuspended).toBe(false);
      expect(activityTree.suspendedActivity).toBeNull();
    });
  });

  describe("Exit Type Handling (cmi.exit)", () => {
    it("should keep the current leaf after normal exit so continue can flow to the next sibling", () => {
      const flatTree = new ActivityTree();
      const flatRoot = new Activity("root", "Course");
      const activity1 = new Activity("activity_1", "Activity 1");
      const activity2 = new Activity("activity_2", "Activity 2");
      const activity3 = new Activity("activity_3", "Activity 3");

      flatRoot.addChild(activity1);
      flatRoot.addChild(activity2);
      flatRoot.addChild(activity3);
      flatRoot.sequencingControls.flow = true;
      flatTree.root = flatRoot;

      const flatSequencingProcess = new SequencingProcess(flatTree);
      const flatRollupProcess = new RollupProcess();
      const flatOverallProcess = new OverallSequencingProcess(
        flatTree,
        flatSequencingProcess,
        flatRollupProcess,
      );

      flatTree.currentActivity = activity1;
      activity1.isActive = true;

      const exitResult = flatOverallProcess.processNavigationRequest(
        NavigationRequestType.EXIT,
        null,
        "normal",
      );

      expect(exitResult.valid).toBe(true);
      expect(activity1.isActive).toBe(false);
      expect(flatTree.currentActivity).toBe(activity1);

      const continueResult = flatOverallProcess.processNavigationRequest(
        NavigationRequestType.CONTINUE,
      );

      expect(continueResult.valid).toBe(true);
      expect(continueResult.targetActivity).toBe(activity2);
    });

    it("should handle logout exit type and terminate all activities", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      child1.isActive = true;
      root.isActive = true;

      // Process EXIT request with logout exit type
      const result = overallProcess.processNavigationRequest(
        NavigationRequestType.EXIT,
        null,
        "logout",
      );

      expect(result.valid).toBe(true);
      // Logout should terminate all activities (like EXIT_ALL)
      expect(grandchild1.isActive).toBe(false);
      expect(child1.isActive).toBe(false);
      expect(root.isActive).toBe(false);
      expect(activityTree.currentActivity).toBeNull();
    });

    it("should handle normal exit type as regular exit", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      child1.isActive = true;

      // Process EXIT request with normal exit type
      const result = overallProcess.processNavigationRequest(
        NavigationRequestType.EXIT,
        null,
        "normal",
      );

      expect(result.valid).toBe(true);
      // Normal exit should just exit current activity
      expect(grandchild1.isActive).toBe(false);
      expect(activityTree.currentActivity).toBe(grandchild1);
    });

    /**
     * @spec SCORM 2004 4th Ed. RTE 4.2.8 cmi.exit
     */
    it("should preserve the local activity attempt for a suspend exit type", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      // Process EXIT request with suspend exit type
      const result = overallProcess.processNavigationRequest(
        NavigationRequestType.EXIT,
        null,
        "suspend",
      );

      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
      expect(grandchild1.isSuspended).toBe(true);
      expect(activityTree.suspendedActivity).toBeNull();
      expect(activityTree.currentActivity).toBe(grandchild1);
    });

    it("should handle empty exit type as normal exit", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      // Process EXIT request with empty exit type
      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT, null, "");

      expect(result.valid).toBe(true);
      // Empty exit should behave like normal exit
      expect(grandchild1.isActive).toBe(false);
      expect(activityTree.currentActivity).toBe(grandchild1);
    });
  });

  describe("Post-Condition Return Value", () => {
    it("should return and use CONTINUE sequencing request from post-condition", () => {
      // Set up activity with post-condition CONTINUE rule
      const continueRule = (grandchild1.sequencingRules.postConditionRules[0] = new SequencingRule(
        RuleActionType.CONTINUE,
      ));
      continueRule.addCondition(new RuleCondition(RuleConditionType.COMPLETED));

      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.isCompleted = true; // Trigger post-condition

      // Navigation request is EXIT (no sequencing request initially)
      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      // Result may be valid or invalid depending on whether CONTINUE can find a next activity
      // The key is that post-condition was evaluated and CONTINUE was attempted
      // If invalid, it should be due to sequencing (SB.2.x) not termination (TB.2.3)
      if (!result.valid && result.exception) {
        // Should fail in sequencing process, not termination
        expect(result.exception).toMatch(/^SB\./);
      } else {
        // If it succeeds, should deliver next activity
        expect(result.targetActivity).toBe(grandchild2);
      }
    });

    it("should use navigation request when no post-condition triggers", () => {
      // Set up activity with post-condition CONTINUE rule that won't trigger
      const continueRule = (grandchild1.sequencingRules.postConditionRules[0] = new SequencingRule(
        RuleActionType.CONTINUE,
      ));
      continueRule.addCondition(new RuleCondition(RuleConditionType.COMPLETED));

      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.isCompleted = false; // Post-condition won't trigger

      // Navigation request is just EXIT with no sequencing
      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      // Should just exit without continuing
      expect(result.valid).toBe(true);
      expect(activityTree.currentActivity).toBe(grandchild1);
    });
  });

  describe("Nested Descendant Termination", () => {
    it("should terminate multi-level nested descendants on EXIT", () => {
      // Create a deeper tree structure with multiple levels
      const greatGrandchild1 = new Activity("ggc1", "Great Grandchild 1");
      const greatGrandchild2 = new Activity("ggc2", "Great Grandchild 2");
      grandchild1.addChild(greatGrandchild1);
      grandchild1.addChild(greatGrandchild2);

      // Set entire hierarchy as active
      activityTree.currentActivity = child1;
      child1.isActive = true;
      grandchild1.isActive = true;
      grandchild2.isActive = true;
      greatGrandchild1.isActive = true;
      greatGrandchild2.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      // All descendants should be terminated
      expect(child1.isActive).toBe(false);
      expect(grandchild1.isActive).toBe(false);
      expect(grandchild2.isActive).toBe(false);
      expect(greatGrandchild1.isActive).toBe(false);
      expect(greatGrandchild2.isActive).toBe(false);
    });

    it("should handle EXIT_ALL with deeply nested active descendants", () => {
      const greatGrandchild = new Activity("ggc", "Great Grandchild");
      grandchild1.addChild(greatGrandchild);

      activityTree.currentActivity = greatGrandchild;
      root.isActive = true;
      child1.isActive = true;
      grandchild1.isActive = true;
      greatGrandchild.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT_ALL);

      expect(result.valid).toBe(true);
      expect(root.isActive).toBe(false);
      expect(child1.isActive).toBe(false);
      expect(grandchild1.isActive).toBe(false);
      expect(greatGrandchild.isActive).toBe(false);
      expect(activityTree.currentActivity).toBeNull();
    });

    it("should apply exit action rules recursively to nested descendants", () => {
      const greatGrandchild = new Activity("ggc", "Great Grandchild");
      grandchild1.addChild(greatGrandchild);

      // Add exit rule to great grandchild
      const exitRule = new SequencingRule(RuleActionType.EXIT_ALL);
      exitRule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
      greatGrandchild.sequencingRules.addExitConditionRule(exitRule);

      activityTree.currentActivity = child1;
      child1.isActive = true;
      grandchild1.isActive = true;
      greatGrandchild.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      // Exit action on nested descendant should be evaluated during termination
      expect(greatGrandchild.isActive).toBe(false);
    });
  });

  describe("EXIT_PARENT Cascade Scenarios", () => {
    it("should handle EXIT_PARENT when parent is root", () => {
      // Set up exit parent rule on child1
      const exitRule = new SequencingRule(RuleActionType.EXIT_PARENT);
      exitRule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
      child1.sequencingRules.addExitConditionRule(exitRule);

      activityTree.currentActivity = child1;
      child1.isActive = true;
      root.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      // Should exit parent (root), which terminates session
      expect(child1.isActive).toBe(false);
      expect(root.isActive).toBe(false);
    });

    it("should handle multiple EXIT_PARENT in post-condition cascade", () => {
      // Set up post-condition rules that cascade EXIT_PARENT
      const exitParentRule = new SequencingRule(RuleActionType.EXIT_PARENT);
      exitParentRule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
      grandchild1.sequencingRules.addPostConditionRule(exitParentRule);

      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      child1.isActive = true;
      root.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      // Post-condition EXIT_PARENT should cascade up
      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
      expect(child1.isActive).toBe(false);
    });

    it("should handle EXIT_PARENT with no parent (TB.2.3-4)", () => {
      // Set up post-condition that tries EXIT_PARENT from root
      const exitParentRule = new SequencingRule(RuleActionType.EXIT_PARENT);
      exitParentRule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
      root.sequencingRules.addPostConditionRule(exitParentRule);

      activityTree.currentActivity = root;
      root.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      // When EXIT_PARENT is evaluated from root in post-condition loop,
      // it should fail with TB.2.3-4 if the code properly detects no parent
      // However, if root exits normally first, it becomes EXIT at root which is valid
      // The TB.2.3-4 exception is for when post-condition cascade reaches root
      // and still has EXIT_PARENT pending
      if (result.valid) {
        // If valid, root should have exited (EXIT at root = EXIT_ALL)
        expect(root.isActive).toBe(false);
      } else {
        // If invalid, should be TB.2.3-4
        expect(result.exception).toBe("TB.2.3-4");
      }
    });
  });

  describe("SUSPEND_ALL Edge Cases", () => {
    it("should handle SUSPEND_ALL with deeply nested activity", () => {
      const greatGrandchild = new Activity("ggc", "Great Grandchild");
      grandchild1.addChild(greatGrandchild);

      activityTree.currentActivity = greatGrandchild;
      greatGrandchild.isActive = true;
      grandchild1.isActive = true;
      child1.isActive = true;
      root.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.SUSPEND_ALL);

      expect(result.valid).toBe(true);
      // All activities in path should be suspended
      expect(greatGrandchild.isSuspended).toBe(true);
      expect(grandchild1.isSuspended).toBe(true);
      expect(child1.isSuspended).toBe(true);
      expect(root.isSuspended).toBe(true);
      expect(activityTree.suspendedActivity).toBe(greatGrandchild);
      expect(activityTree.currentActivity).toBeNull();
    });

    it("should preserve activity attempt data during SUSPEND_ALL", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.attemptCount = 5;
      grandchild1.completionStatus = "incomplete";
      grandchild1.objectiveSatisfiedStatus = false;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.SUSPEND_ALL);

      expect(result.valid).toBe(true);
      // Attempt data should be preserved
      expect(grandchild1.attemptCount).toBe(5);
      expect(grandchild1.completionStatus).toBe("incomplete");
      expect(grandchild1.objectiveSatisfiedStatus).toBe(false);
      expect(grandchild1.isSuspended).toBe(true);
    });

    it("should handle SUSPEND_ALL with partially active path", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      // Parent is not active
      child1.isActive = false;
      root.isActive = false;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.SUSPEND_ALL);

      expect(result.valid).toBe(true);
      // All activities in path should still be suspended
      expect(grandchild1.isSuspended).toBe(true);
      expect(child1.isSuspended).toBe(true);
      expect(root.isSuspended).toBe(true);
    });

    it("should return EXIT sequencing request after SUSPEND_ALL", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.SUSPEND_ALL);

      expect(result.valid).toBe(true);
      // Should return EXIT sequencing request to end session
      expect(result.exception).toBeNull();
    });
  });

  describe("ABANDON Edge Cases", () => {
    it("should abandon activity without triggering rollup", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.objectiveSatisfiedStatus = true;
      child1.sequencingControls.rollupObjectiveSatisfied = true;

      const rollupSpy = vi.spyOn(rollupProcess, "overallRollupProcess");

      const result = overallProcess.processNavigationRequest(NavigationRequestType.ABANDON);

      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
      // ABANDON should not trigger rollup (unlike EXIT)
      expect(rollupSpy).not.toHaveBeenCalled();
    });

    it("should abandon activity and keep attempt data unchanged", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      grandchild1.attemptCount = 3;
      grandchild1.completionStatus = "incomplete";
      grandchild1.objectiveSatisfiedStatus = false;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.ABANDON);

      expect(result.valid).toBe(true);
      // All attempt data should remain unchanged
      expect(grandchild1.attemptCount).toBe(3);
      expect(grandchild1.completionStatus).toBe("incomplete");
      expect(grandchild1.objectiveSatisfiedStatus).toBe(false);
    });

    it("should retain current after abandon even when parent has no flow", () => {
      child1.sequencingControls.flow = false; // Disable flow

      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.ABANDON);

      expect(result.valid).toBe(true);
      expect(activityTree.currentActivity).toBe(grandchild1);
      // Parent flow status doesn't affect abandon
    });
  });

  describe("ABANDON_ALL Edge Cases", () => {
    it("should abandon all activities in path without ending attempts", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      child1.isActive = true;
      root.isActive = true;

      grandchild1.completionStatus = "incomplete";
      child1.completionStatus = "unknown";

      const result = overallProcess.processNavigationRequest(NavigationRequestType.ABANDON_ALL);

      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
      expect(child1.isActive).toBe(false);
      expect(root.isActive).toBe(false);
      // Completion status should not be modified (no end attempt)
      expect(grandchild1.completionStatus).toBe("incomplete");
      expect(child1.completionStatus).toBe("unknown");
    });

    it("should abandon all and clear suspended activity reference", () => {
      // First suspend an activity
      activityTree.currentActivity = grandchild2;
      grandchild2.isActive = true;
      overallProcess.processNavigationRequest(NavigationRequestType.SUSPEND_ALL);

      expect(activityTree.suspendedActivity).toBe(grandchild2);

      // Simulate session boundary
      activityTree.currentActivity = null;

      // Now start a new activity and abandon it
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.ABANDON_ALL);

      expect(result.valid).toBe(true);
      // Suspended activity reference should be cleared
      expect(activityTree.suspendedActivity).toBeNull();
    });
  });

  describe("Complex Termination Scenarios", () => {
    it("should handle termination with multiple active descendants at different levels", () => {
      const greatGrandchild1 = new Activity("ggc1", "Great Grandchild 1");
      const greatGrandchild2 = new Activity("ggc2", "Great Grandchild 2");
      grandchild1.addChild(greatGrandchild1);
      grandchild2.addChild(greatGrandchild2);

      activityTree.currentActivity = child1;
      child1.isActive = true;
      grandchild1.isActive = true;
      grandchild2.isActive = true;
      greatGrandchild1.isActive = true;
      greatGrandchild2.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      // All should be terminated
      expect(child1.isActive).toBe(false);
      expect(grandchild1.isActive).toBe(false);
      expect(grandchild2.isActive).toBe(false);
      expect(greatGrandchild1.isActive).toBe(false);
      expect(greatGrandchild2.isActive).toBe(false);
    });

    it("should handle EXIT with post-condition that returns EXIT_ALL", () => {
      const exitAllRule = new SequencingRule(RuleActionType.EXIT_ALL);
      exitAllRule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
      grandchild1.sequencingRules.addPostConditionRule(exitAllRule);

      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      child1.isActive = true;
      root.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      // Post-condition EXIT_ALL should terminate everything
      expect(root.isActive).toBe(false);
      expect(child1.isActive).toBe(false);
      expect(grandchild1.isActive).toBe(false);
      expect(activityTree.currentActivity).toBeNull();
    });

    it("should handle EXIT with exit action EXIT_ALL from nested activity", () => {
      const exitAllRule = new SequencingRule(RuleActionType.EXIT_ALL);
      exitAllRule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
      grandchild1.sequencingRules.addExitConditionRule(exitAllRule);

      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      child1.isActive = true;
      root.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      // Exit action EXIT_ALL should terminate everything
      expect(root.isActive).toBe(false);
      expect(activityTree.currentActivity).toBeNull();
    });

    it("should maintain state consistency when terminating inactive children", () => {
      activityTree.currentActivity = child1;
      child1.isActive = true;
      // Only one grandchild is active
      grandchild1.isActive = true;
      grandchild2.isActive = false;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      expect(child1.isActive).toBe(false);
      expect(grandchild1.isActive).toBe(false);
      // Inactive child should remain inactive
      expect(grandchild2.isActive).toBe(false);
    });

    it("should keep the terminated activity current after EXIT", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;
      child1.isActive = false; // Parent not active

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      expect(result.valid).toBe(true);
      expect(grandchild1.isActive).toBe(false);
      expect(activityTree.currentActivity).toBe(grandchild1);
      expect(child1.isActive).toBe(false);
    });
  });

  describe("Termination with Sequencing Requests", () => {
    it("should process post-condition sequencing requests after EXIT", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      // Internal termination process is called with hasSequencingRequest=true
      // This is typically done when CONTINUE/PREVIOUS follows EXIT
      // We can't test this directly through processNavigationRequest,
      // but we verify the behavior through EXIT + post-condition
      const continueRule = new SequencingRule(RuleActionType.CONTINUE);
      continueRule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
      grandchild1.sequencingRules.addPostConditionRule(continueRule);

      const result = overallProcess.processNavigationRequest(NavigationRequestType.EXIT);

      // With CONTINUE post-condition, should attempt to continue.
      if (result.valid) {
        // Should not just stay on the exited activity; should try to find next activity.
        expect(activityTree.currentActivity).not.toBe(child1);
      }
    });

    it("should retain current when ABANDON has no sequencing request following", () => {
      activityTree.currentActivity = grandchild1;
      grandchild1.isActive = true;

      const result = overallProcess.processNavigationRequest(NavigationRequestType.ABANDON);

      expect(result.valid).toBe(true);
      expect(activityTree.currentActivity).toBe(grandchild1);
    });
  });
});

it("uses the process clock independently of the static clock", () => {
  RuleCondition.setNowProvider(() => new Date());
  try {
    const inside = () => new Date("2000-01-01T12:00:00Z");
    const outside = () => new Date("2000-01-03T12:00:00Z");
    const root = new Activity("clock-root", "Root");
    const target = new Activity("clock-target", "Target");
    root.addChild(target);
    const tree = new ActivityTree(root);
    const process = new SequencingProcess(tree, null, null, null, { now: inside });
    target.beginTimeLimit = "2000-01-01T00:00:00Z";
    target.endTimeLimit = "2000-01-02T00:00:00Z";
    const handler = new TerminationHandler(tree, process, new RollupProcess(), new Map());
    const rule = new SequencingRule(RuleActionType.EXIT_ALL);
    rule.addCondition(new RuleCondition(RuleConditionType.OUTSIDE_AVAILABLE_TIME_RANGE));
    target.sequencingRules.exitConditionRules.push(rule);
    expect(handler.evaluateExitRules(target).action).toBe(null);
    expect(handler["exitActionRulesSubprocess"](target)).toBe(null);
    process.now = outside;
    RuleCondition.setNowProvider(inside);
    expect(handler.evaluateExitRules(target).action).toBe("EXIT_ALL");
    expect(handler["exitActionRulesSubprocess"](target)).toBe("EXIT_ALL");
  } finally {
    RuleCondition.setNowProvider(() => new Date());
  }
});

it("uses the process elapsed hook at construction and after replacement", () => {
  RuleCondition.setElapsedSecondsHook(() => 120);
  try {
    const inside = () => 30;
    const outside = () => 120;
    const root = new Activity("clock-root", "Root");
    const target = new Activity("clock-target", "Target");
    root.addChild(target);
    const tree = new ActivityTree(root);
    const process = new SequencingProcess(tree, null, null, null, {
      getAttemptElapsedSeconds: inside,
    });
    target.attemptAbsoluteDurationLimit = "PT60S";
    const handler = new TerminationHandler(tree, process, new RollupProcess(), new Map());
    const rule = new SequencingRule(RuleActionType.EXIT_ALL);
    rule.addCondition(new RuleCondition(RuleConditionType.TIME_LIMIT_EXCEEDED));
    target.sequencingRules.exitConditionRules.push(rule);
    expect(handler.evaluateExitRules(target).action).toBe(null);
    expect(handler["exitActionRulesSubprocess"](target)).toBe(null);
    process.getAttemptElapsedSecondsHook = outside;
    RuleCondition.setElapsedSecondsHook(inside);
    expect(handler.evaluateExitRules(target).action).toBe("EXIT_ALL");
    expect(handler["exitActionRulesSubprocess"](target)).toBe("EXIT_ALL");
  } finally {
    RuleCondition.setElapsedSecondsHook(undefined);
  }
});

it("decides cluster measure satisfaction when its attempt ends after its leaf", () => {
  const root = new Activity("root", "Root");
  const cluster = new Activity("cluster", "Cluster");
  const leaf = new Activity("leaf", "Leaf");
  root.addChild(cluster);
  cluster.addChild(leaf);
  cluster.primaryObjective = new ActivityObjective("primary", {
    isPrimary: true,
    satisfiedByMeasure: true,
    minNormalizedMeasure: 0.7,
  });
  cluster.applyRollupConsiderations({ measureSatisfactionIfActive: false });
  leaf.objectiveMeasureStatus = true;
  leaf.objectiveNormalizedMeasure = 0.8;
  const tree = new ActivityTree(root);
  tree.currentActivity = leaf;
  const rollup = new RollupProcess();
  const handler = new TerminationHandler(tree, new SequencingProcess(tree), rollup, new Map());

  expect(cluster.isActive).toBe(true);
  rollup.overallRollupProcess(leaf);
  expect(cluster.objectiveSatisfiedStatusKnown).toBe(false);
  handler.endAttempt(leaf);
  expect(cluster.isActive).toBe(true);
  expect(cluster.objectiveSatisfiedStatusKnown).toBe(false);
  handler.endAttempt(cluster);

  expect(cluster.isActive).toBe(false);
  expect(cluster.objectiveNormalizedMeasure).toBeCloseTo(0.8);
  expect(cluster.objectiveSatisfiedStatusKnown).toBe(true);
  expect(cluster.objectiveSatisfiedStatus).toBe(true);
  expect(cluster.primaryObjective?.satisfiedStatusKnown).toBe(true);
  expect(root.objectiveSatisfiedStatus).toBe(true);
});

describe("measureSatisfactionIfActive through navigation", () => {
  function buildCourse() {
    const tree = new ActivityTree();
    const course = new Activity("course", "Course");
    const scored = new Activity("scored", "Scored Module");
    const quiz = new Activity("quiz", "Quiz");
    const next = new Activity("next", "Next Module");
    const nextLeaf = new Activity("next-leaf", "Next Lesson");
    course.addChild(scored);
    course.addChild(next);
    scored.addChild(quiz);
    next.addChild(nextLeaf);
    course.sequencingControls.flow = true;
    course.sequencingControls.choice = true;
    scored.sequencingControls.flow = true;
    next.sequencingControls.flow = true;
    for (const cluster of [course, scored]) {
      cluster.primaryObjective = new ActivityObjective(`${cluster.id}-objective`, {
        isPrimary: true,
        satisfiedByMeasure: true,
        minNormalizedMeasure: 0.7,
      });
      cluster.applyRollupConsiderations({ measureSatisfactionIfActive: false });
    }
    tree.root = course;
    tree.currentActivity = quiz;
    quiz.attemptCount = 1;
    quiz.objectiveMeasureStatus = true;
    quiz.objectiveNormalizedMeasure = 0.8;
    const process = new OverallSequencingProcess(
      tree,
      new SequencingProcess(tree),
      new RollupProcess(),
    );
    return { course, scored, nextLeaf, process };
  }

  it.each([NavigationRequestType.CONTINUE, NavigationRequestType.CHOICE])(
    "decides a cluster's measure satisfaction when %s leaves it",
    (request) => {
      const { scored, nextLeaf, process } = buildCourse();

      const result = process.processNavigationRequest(request, nextLeaf.id);

      expect(result.valid).toBe(true);
      expect(result.targetActivity).toBe(nextLeaf);
      expect(scored.isActive).toBe(false);
      expect(scored.objectiveSatisfiedStatusKnown).toBe(true);
      expect(scored.objectiveSatisfiedStatus).toBe(true);
    },
  );

  it("decides the cluster and the root on EXIT_ALL", () => {
    const { course, scored, process } = buildCourse();

    const result = process.processNavigationRequest(NavigationRequestType.EXIT_ALL);

    expect(result.valid).toBe(true);
    expect(scored.objectiveSatisfiedStatusKnown).toBe(true);
    expect(scored.objectiveSatisfiedStatus).toBe(true);
    // The unscored module keeps its weight, so the course measure is 0.4.
    expect(course.objectiveNormalizedMeasure).toBeCloseTo(0.4);
    expect(course.objectiveSatisfiedStatusKnown).toBe(true);
    expect(course.objectiveSatisfiedStatus).toBe(false);
  });
});

describe("measure satisfaction write maps through CONTINUE", () => {
  it.each([
    [true, 1, false, true],
    [false, 1, false, false],
    [true, 1, true, false],
    [false, 1, true, false],
    [false, 0.4, false, false],
    [false, 0.4, true, false],
    [true, 0.4, true, true],
  ])("msia=%s measure=%s negated=%s skips=%s", (msia, measure, negate, skips) => {
    const tree = new ActivityTree();
    const root = new Activity("root", "Root");
    const writerCluster = new Activity("writer-cluster", "Writer Cluster");
    const writerLeaf = new Activity("writer-leaf", "Writer Leaf");
    const readerLeaf = new Activity("reader-leaf", "Reader Leaf");
    const finalLeaf = new Activity("final-leaf", "Final Leaf");
    root.addChild(writerCluster);
    root.addChild(readerLeaf);
    root.addChild(finalLeaf);
    writerCluster.addChild(writerLeaf);
    root.sequencingControls.flow = true;
    writerCluster.sequencingControls.flow = true;
    writerCluster.primaryObjective = new ActivityObjective("writer-objective", {
      isPrimary: true,
      satisfiedByMeasure: true,
      minNormalizedMeasure: 0.6,
      mapInfo: [
        {
          targetObjectiveID: "shared",
          readSatisfiedStatus: false,
          writeSatisfiedStatus: true,
          readNormalizedMeasure: false,
          writeNormalizedMeasure: false,
        },
      ],
    });
    writerCluster.applyRollupConsiderations({ measureSatisfactionIfActive: msia });
    readerLeaf.primaryObjective = new ActivityObjective("reader-objective", {
      isPrimary: true,
      mapInfo: [
        {
          targetObjectiveID: "shared",
          readSatisfiedStatus: true,
          writeSatisfiedStatus: false,
          readNormalizedMeasure: false,
          writeNormalizedMeasure: false,
        },
      ],
    });
    const skip = new SequencingRule(RuleActionType.SKIP);
    skip.addCondition(
      new RuleCondition(
        RuleConditionType.SATISFIED,
        negate ? RuleConditionOperator.NOT : RuleConditionOperator.NO_OP,
      ),
    );
    readerLeaf.sequencingRules.addPreConditionRule(skip);
    tree.root = root;
    tree.currentActivity = writerLeaf;
    writerLeaf.attemptCount = 1;
    writerLeaf.objectiveMeasureStatus = true;
    writerLeaf.objectiveNormalizedMeasure = measure;
    const process = new OverallSequencingProcess(
      tree,
      new SequencingProcess(tree),
      new RollupProcess(),
      new ADLNav(),
    );

    const result = process.processNavigationRequest(NavigationRequestType.CONTINUE);

    expect(result.valid).toBe(true);
    expect(result.targetActivity).toBe(skips ? finalLeaf : readerLeaf);
    expect(writerCluster.isActive).toBe(false);
    expect(writerCluster.objectiveSatisfiedStatusKnown).toBe(true);
    expect(writerCluster.objectiveSatisfiedStatus).toBe(measure >= 0.6);
    expect(process.getGlobalObjectiveMap().get("shared")).toMatchObject({
      satisfiedStatusKnown: true,
      satisfiedStatus: measure >= 0.6,
    });
  });
});
