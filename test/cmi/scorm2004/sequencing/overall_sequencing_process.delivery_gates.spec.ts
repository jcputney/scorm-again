import { Activity } from "../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../src/cmi/scorm2004/sequencing/activity_tree";
import {
  NavigationRequestType,
  OverallSequencingProcess,
} from "../../../../src/cmi/scorm2004/sequencing/overall_sequencing_process";
import { RollupProcess } from "../../../../src/cmi/scorm2004/sequencing/rollup_process";
import { SequencingProcess } from "../../../../src/cmi/scorm2004/sequencing/sequencing_process";
import { CompletionStatus } from "../../../../src/constants/enums";

describe("OP.1 enhanced delivery gates", () => {
  afterEach(() => vi.unstubAllGlobals());

  function fixture() {
    const root = new Activity("root");
    const first = new Activity("first");
    const second = new Activity("second");
    root.addChild(first);
    root.addChild(second);
    root.sequencingControls.flow = true;
    root.sequencingControls.choice = true;
    const tree = new ActivityTree(root);
    const process = new OverallSequencingProcess(
      tree,
      new SequencingProcess(tree),
      new RollupProcess(),
      null,
      null,
      {
        enhancedDeliveryValidation: true,
        defaultHideLmsUi: ["exitAll"],
        defaultAuxiliaryResources: [{ resourceId: "help", purpose: "course help" }],
      },
    );
    return { first, second, tree, process };
  }

  it("refuses to start delivery when a required browser plugin is unavailable", () => {
    const { first, tree, process } = fixture();
    first.location = "lesson.swf";

    expect(process.processNavigationRequest(NavigationRequestType.START)).toMatchObject({
      valid: false,
      exception: "DB.1.1-8",
      targetActivity: null,
    });
    expect(first.attemptCount).toBe(0);
    expect(tree.currentActivity).toBeNull();
    expect(process.hasContentBeenDelivered()).toBe(false);
  });

  it("refuses delivery while the LMS is in maintenance mode and allows a later start", () => {
    const { first, tree, process } = fixture();
    vi.stubGlobal("scormMaintenanceMode", true);

    expect(process.processNavigationRequest(NavigationRequestType.START)).toMatchObject({
      valid: false,
      exception: "DB.1.1-12",
    });
    expect(tree.currentActivity).toBeNull();
    expect(first.attemptCount).toBe(0);

    vi.stubGlobal("scormMaintenanceMode", false);
    expect(process.processNavigationRequest(NavigationRequestType.START)).toMatchObject({
      valid: true,
      targetActivity: first,
    });
    expect(first.attemptCount).toBe(1);
    expect(tree.currentActivity).toBe(first);
  });

  it("waits for a preceding prerequisite before delivering the dependent lesson by choice", () => {
    const { first, second, tree, process } = fixture();
    second.sequencingControls.choiceExit = false;
    expect(process.processNavigationRequest(NavigationRequestType.CHOICE, second.id)).toMatchObject(
      {
        valid: false,
        exception: "DB.1.1-13",
      },
    );
    expect(tree.currentActivity).toBeNull();
    expect(second.attemptCount).toBe(0);

    first.completionStatus = CompletionStatus.COMPLETED;
    expect(process.processNavigationRequest(NavigationRequestType.CHOICE, second.id)).toMatchObject(
      {
        valid: true,
        targetActivity: second,
      },
    );
    expect(tree.currentActivity).toBe(second);
  });

  it("returns default UI directives and resources before any activity is selected", () => {
    const { process } = fixture();
    expect(process.getEffectiveHideLmsUi(null)).toEqual(["exitAll"]);
    expect(process.getEffectiveAuxiliaryResources(null)).toEqual([
      { resourceId: "help", purpose: "course help" },
    ]);
  });
});
