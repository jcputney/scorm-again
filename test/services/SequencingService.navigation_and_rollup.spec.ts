import { ADL } from "../../src/cmi/scorm2004/adl";
import { CMI } from "../../src/cmi/scorm2004/cmi";
import {
  RollupActionType,
  RollupConditionType,
  RollupConsiderationType,
} from "../../src/cmi/scorm2004/sequencing/rollup_rules";
import { Sequencing } from "../../src/cmi/scorm2004/sequencing/sequencing";
import { SelectionTiming } from "../../src/cmi/scorm2004/sequencing/sequencing_controls";
import { RuleCondition } from "../../src/cmi/scorm2004/sequencing/sequencing_rules";
import { ActivityTreeBuilder } from "../../src/configuration/activity_tree_builder";
import { SequencingConfigurationBuilder } from "../../src/configuration/sequencing_configuration_builder";
import { EventService } from "../../src/services/EventService";
import { LoggingService } from "../../src/services/LoggingService";
import { SequencingService } from "../../src/services/SequencingService";

describe("SequencingService navigation and live rollup", () => {
  const now = () => new Date("2026-01-01T12:00:00Z");
  let sequencing: Sequencing;
  let cmi: CMI;
  let service: SequencingService;

  beforeEach(() => {
    sequencing = new Sequencing();
    sequencing.activityTree.root = new ActivityTreeBuilder().createActivity({
      id: "root",
      title: "Course",
      sequencingControls: { flow: true },
      children: [
        {
          id: "a",
          title: "A",
          completionThreshold: { completedByMeasure: true, minProgressMeasure: 0.75 },
          primaryObjective: { objectiveID: "mastery", satisfiedByMeasure: true },
        },
        { id: "b", title: "B" },
      ],
    });
    cmi = new CMI();
    service = new SequencingService(
      sequencing,
      cmi,
      new ADL(),
      new EventService(() => {}),
      LoggingService.getInstance(),
      { autoRollupOnCMIChange: true, logLevel: "error", now },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    RuleCondition.setNowProvider(() => new Date());
  });

  it("does not roll up CMI updates before any activity is delivered", () => {
    const rollup = vi.fn();
    service.setEventListeners({ onRollupComplete: rollup });

    service.triggerRollupOnCMIChange("cmi.progress_measure", "", "0.8");

    expect(rollup).not.toHaveBeenCalled();
    expect(sequencing.getCurrentActivity()).toBeNull();
  });

  it("derives completion and success independently and transfers all score fields", () => {
    service.initialize();
    const activity = sequencing.getCurrentActivity()!;

    cmi.progress_measure = "0.8";
    cmi.success_status = "passed";
    cmi.score.scaled = "0.9";
    cmi.score.min = "0";
    cmi.score.max = "100";
    cmi.score.raw = "90";
    service.triggerRollupOnCMIChange("cmi.score.raw", "", "90");

    expect(activity).toMatchObject({
      completionStatus: "completed",
      attemptCompletionAmount: 0.8,
      attemptCompletionAmountStatus: true,
      successStatus: "failed",
      objectiveNormalizedMeasure: 0.9,
      objectiveSatisfiedStatusKnown: true,
    });
    expect(activity.primaryObjective).toMatchObject({
      rawScore: "90",
      minScore: "0",
      maxScore: "100",
    });

    cmi.score.scaled = "1";
    service.triggerRollupOnCMIChange("cmi.score.scaled", "0.9", "1");
    expect(activity.successStatus).toBe("passed");
  });

  it("honors an authored normalized threshold even without a completion measure", () => {
    service.initialize();
    const activity = sequencing.getCurrentActivity()!;
    activity.primaryObjective!.minNormalizedMeasure = 0.4;
    cmi.score.scaled = "0.5";

    service.triggerRollupOnCMIChange("cmi.score.scaled", "", "0.5");

    expect(activity.successStatus).toBe("passed");
    expect(activity.completionStatus).toBe("unknown");
    expect(activity.attemptCompletionAmountStatus).toBe(false);
  });

  it("rolls back a prepared transition without unloading the active activity", () => {
    cmi.initialize();
    service.initialize();
    const original = sequencing.getCurrentActivity()!;
    const unload = vi.fn();
    const delivery = vi.fn();
    service.setEventListeners({ onActivityUnload: unload, onActivityDelivery: delivery });

    const prepared = service.prepareNavigationRequest("continue");
    expect(prepared).not.toBeNull();
    expect(original.isActive).toBe(false);
    service.cancelPreparedNavigation(prepared!);

    expect(sequencing.getCurrentActivity()).toBe(original);
    expect(original.isActive).toBe(true);
    expect(unload).not.toHaveBeenCalled();
    expect(delivery).not.toHaveBeenCalled();

    expect(service.processNavigationRequest("continue")).toBe(true);
    expect(sequencing.getCurrentActivity()?.id).toBe("b");
    expect(unload).toHaveBeenCalledOnce();
    expect(delivery).toHaveBeenCalledOnce();
  });

  it("leaves navigation preview unknown while a future selection depends on a draw", () => {
    service.initialize();
    const current = sequencing.getCurrentActivity();
    const root = sequencing.activityTree.root!;
    root.sequencingControls.selectCount = 1;
    root.sequencingControls.selectionTiming = SelectionTiming.ON_EACH_NEW_ATTEMPT;
    const random = vi.spyOn(Math, "random");

    expect(service.previewNavigationRequest("continue")).toEqual({
      outcome: "unknown",
      targetActivityId: null,
      endSequencingSession: false,
      exception: null,
    });
    expect(random).not.toHaveBeenCalled();
    expect(sequencing.getCurrentActivity()).toBe(current);
  });

  it("reports a host-configured rollup clock failure without losing the current activity", () => {
    service.initialize();
    const current = sequencing.getCurrentActivity()!;
    current.endTimeLimit = "2026-01-01T13:00:00Z";
    const root = sequencing.activityTree.root!;
    root.rollupRules.addRule(
      new SequencingConfigurationBuilder().createRollupRule({
        action: RollupActionType.NOT_SATISFIED,
        consideration: RollupConsiderationType.ANY,
        conditions: [{ condition: RollupConditionType.OUTSIDE_AVAILABLE_TIME_RANGE }],
      }),
    );
    const log = vi.spyOn(LoggingService.getInstance(), "error").mockImplementation(() => {});
    const failure = vi.fn();
    service.setEventListeners({ onSequencingError: failure });
    service.updateConfiguration({
      now: () => {
        throw new Error("clock unavailable");
      },
    });

    service.triggerRollupOnCMIChange("cmi.progress_measure", "", "0.8");

    expect(failure).toHaveBeenCalledWith(expect.stringContaining("clock unavailable"), "rollup");
    expect(log).toHaveBeenCalledWith(expect.stringContaining("clock unavailable"));
    expect(sequencing.getCurrentActivity()).toBe(current);
  });
});
