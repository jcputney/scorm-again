import { ADLNav } from "../../../../src/cmi/scorm2004/adl";
import Scorm2004API from "../../../../src/Scorm2004API";
import { ActivityTree } from "../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { RollupProcess } from "../../../../src/cmi/scorm2004/sequencing/rollup_process";
import { GlobalObjectiveService } from "../../../../src/cmi/scorm2004/sequencing/services/global_objective_service";
import { SequencingStateManager } from "../../../../src/cmi/scorm2004/sequencing/state/sequencing_state_manager";
import { ActivityTreeBuilder } from "../../../../src/configuration/activity_tree_builder";

describe("SequencingStateManager restoration", () => {
  function createTree() {
    const tree = new ActivityTree();
    const root = new ActivityTreeBuilder().createActivity({
      id: "root",
      title: "Course",
      children: [
        { id: "a", title: "A" },
        { id: "b", title: "B" },
      ],
    });
    tree.root = root;
    return { tree, root, a: root.children[0]!, b: root.children[1]! };
  }

  it("restores selected and hidden children independently without an ADL navigation model", () => {
    const { tree, root, a, b } = createTree();
    const manager = new SequencingStateManager(
      tree,
      new GlobalObjectiveService(),
      new RollupProcess(),
    );
    a.isHiddenFromChoice = true;
    b.isAvailable = false;
    root.setChildOrder(["b", "a"]);
    const snapshot = manager.getState();
    expect(snapshot).toMatchObject({ contentDelivered: false, navigationState: null });

    root.setChildOrder(["a", "b"]);
    a.isHiddenFromChoice = false;
    b.isAvailable = true;
    tree.currentActivity = b;
    tree.suspendedActivity = b;

    expect(manager.restoreState(snapshot)).toBe(true);
    expect(root.children.map(({ id }) => id)).toEqual(["b", "a"]);
    expect(root.getAvailableChildren()).toEqual([a]);
    expect(a.isHiddenFromChoice).toBe(true);
    expect(b.isHiddenFromChoice).toBe(false);
    expect(tree.currentActivity).toBeNull();
    expect(tree.suspendedActivity).toBeNull();
  });

  it("tolerates snapshots that reference activities removed from the manifest", () => {
    const { tree, a } = createTree();
    const nav = new ADLNav();
    nav.request_valid.continue = "true";
    const manager = new SequencingStateManager(
      tree,
      new GlobalObjectiveService(),
      new RollupProcess(),
      nav,
    );
    const snapshot = manager.getState();
    expect(snapshot.navigationState).toMatchObject({
      requestValid: { continue: "true" },
      hideLmsUi: [],
      auxiliaryResources: [],
    });

    expect(
      manager.restoreState({
        ...snapshot,
        currentActivity: "obsolete-current",
        suspendedActivity: "obsolete-suspended",
        activityStates: { root: snapshot.activityStates.root! },
      }),
    ).toBe(true);
    expect(tree.currentActivity).toBeNull();
    expect(tree.suspendedActivity).toBeNull();
    expect(a.isActive).toBe(false);
  });

  it("round-trips an empty suspension and emits the restored objective count", () => {
    const tree = new ActivityTree();
    const listener = vi.fn();
    const manager = new SequencingStateManager(
      tree,
      new GlobalObjectiveService(),
      new RollupProcess(),
      null,
      listener,
    );
    expect(manager.getState().activityStates).toEqual({});
    const adlState = new SequencingStateManager(
      tree,
      new GlobalObjectiveService(),
      new RollupProcess(),
      new ADLNav(),
    ).getState();
    expect(manager.restoreState(adlState)).toBe(true);
    expect(manager.getState().navigationState).toBeNull();
    const snapshot = manager.getSuspensionState();
    expect(snapshot).toMatchObject({
      activityTree: null,
      currentActivityId: null,
      suspendedActivityId: null,
    });

    manager.restoreSuspensionState(snapshot);

    expect(listener).toHaveBeenCalledWith(
      "onSuspensionStateRestored",
      expect.objectContaining({
        currentActivityId: null,
        suspendedActivityId: null,
        globalObjectiveCount: 0,
      }),
    );
  });

  it("restores a legacy selection snapshot and clears elapsed tracking that was never recorded", () => {
    const api = new Scorm2004API({
      sequencing: {
        activityTree: {
          id: "root",
          title: "Course",
          sequencingControls: { flow: true },
          children: [
            { id: "a", title: "A", attemptAbsoluteDurationLimit: "PT30M" },
            { id: "b", title: "B" },
          ],
        },
      },
    });
    const legacy = {
      version: "1.0",
      sequencing: {
        version: "1.0",
        currentActivity: "a",
        activityStates: {
          root: { selectionRandomizationState: { selectedChildIds: ["a"] } },
          a: {
            successStatus: "passed",
            objectiveSatisfiedStatus: true,
            attemptAbsoluteDuration: "PT30M",
            activityAbsoluteDuration: "PT1H",
          },
        },
        navigationState: { requestValid: { exit: "true" } },
      },
    };
    expect(api.deserializeSequencingState(JSON.stringify(legacy))).toBe(true);

    const state = JSON.parse(api.serializeSequencingState()).sequencing;
    expect(state.currentActivity).toBe("a");
    expect(state.activityStates.root.selectionRandomizationState).toMatchObject({
      selectedChildIds: ["a"],
      hiddenFromChoiceChildIds: ["b"],
    });
    expect(state.activityStates.a).toMatchObject({
      isActive: true,
      successStatus: "passed",
      objectiveSatisfiedStatusKnown: true,
      attemptCompletionAmountStatus: false,
      attemptAbsoluteDurationValue: "PT0H0M0S",
      activityAbsoluteDurationValue: "PT0H0M0S",
    });
    expect(state.navigationState.requestValid).toMatchObject({
      previous: "false",
      exit: "true",
      exitAll: "false",
    });
  });

  it("preserves the captured suspension when a host observer throws", () => {
    const { tree, a } = createTree();
    tree.suspendedActivity = a;
    const listener = vi.fn(() => {
      throw new Error("observer unavailable");
    });
    const manager = new SequencingStateManager(
      tree,
      new GlobalObjectiveService(),
      new RollupProcess(),
      null,
      listener,
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(manager.getSuspensionState().suspendedActivityId).toBe("a");
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("observer unavailable"));
    } finally {
      warn.mockRestore();
    }
  });

  it("restores activity tracking even when initialized ADL validity is read-only", () => {
    const { tree, a } = createTree();
    const nav = new ADLNav();
    nav.request_valid.continue = "true";
    const manager = new SequencingStateManager(
      tree,
      new GlobalObjectiveService(),
      new RollupProcess(),
      nav,
    );
    a.attemptCount = 2;
    const snapshot = manager.getState();
    a.attemptCount = 0;
    nav.request_valid.continue = "false";
    nav.initialize();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(manager.restoreState(snapshot)).toBe(true);
      expect(a.attemptCount).toBe(2);
      expect(nav.request_valid.continue).toBe("false");
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("Could not fully restore navigation state"),
      );
    } finally {
      warn.mockRestore();
    }
  });
});
