import { Activity } from "../../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { clonePreviewState } from "../../../../../src/cmi/scorm2004/sequencing/utils/clone_preview_state";

describe("sequencing preview state cloning", () => {
  it("preserves references across the tree, objective map and sets inside an isolated copy", () => {
    const root = new Activity("root");
    const lesson = new Activity("lesson");
    root.addChild(lesson);
    const tree = new ActivityTree(root);
    tree.currentActivity = lesson;
    const visited = new Set([lesson]);
    const byActivity = new Map([[lesson, visited]]);
    const state = { tree, visited, byActivity, now: new Date("2026-01-02T00:00:00Z") };

    const preview = clonePreviewState(state);
    const previewLesson = preview.tree.getActivity(lesson.id)!;

    expect(previewLesson).not.toBe(lesson);
    expect(preview.tree.currentActivity).toBe(previewLesson);
    expect(previewLesson.parent).toBe(preview.tree.root);
    expect(preview.byActivity.get(previewLesson)).toBe(preview.visited);
    expect(preview.visited.has(previewLesson)).toBe(true);
    expect(preview.now).toEqual(state.now);
    expect(preview.now).not.toBe(state.now);
    preview.visited.delete(previewLesson);
    previewLesson.isActive = false;
    expect(visited.has(lesson)).toBe(true);
    expect(lesson.isActive).toBe(true);
  });

  it("rejects host callbacks stored on preview data", () => {
    const callback = vi.fn();
    expect(() => clonePreviewState({ callback })).toThrow("Preview cannot copy callbacks");
    expect(callback).not.toHaveBeenCalled();
  });

  it("rejects accessors without invoking the getter", () => {
    const getter = vi.fn(() => "host data");
    const state = Object.defineProperty({}, "hostData", { get: getter });
    expect(() => clonePreviewState(state)).toThrow("Preview cannot copy accessors");
    expect(getter).not.toHaveBeenCalled();
  });

  it("rejects custom properties on collections and unsupported model types", () => {
    const annotatedMap = Object.assign(new Map(), { source: "host" });
    expect(() => clonePreviewState(annotatedMap)).toThrow(
      "Preview cannot copy custom collection properties",
    );
    expect(() => clonePreviewState({ value: /host/ })).toThrow(
      "Preview cannot copy a custom model",
    );
  });
});
