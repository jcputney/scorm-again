import { Activity } from "../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../src/cmi/scorm2004/sequencing/activity_tree";

describe("activity tree queries after child selection and reordering", () => {
  it("uses the processed order for selected children and falls back to manifest siblings for an excluded child", () => {
    const root = new Activity("root");
    const first = new Activity("first");
    const excluded = new Activity("excluded");
    const last = new Activity("last");
    root.addChild(first);
    root.addChild(excluded);
    root.addChild(last);
    root.setProcessedChildren([last, first]);
    const tree = new ActivityTree(root);

    expect(tree.getNextSibling(last)).toBe(first);
    expect(tree.getPreviousSibling(first)).toBe(last);
    expect(tree.getNextSibling(excluded)).toBe(last);
    expect(tree.getPreviousSibling(excluded)).toBe(first);
    expect(tree.getNextSibling(first, false)).toBe(excluded);
    expect(tree.getPreviousSibling(last, false)).toBe(excluded);
    expect(tree.getFirstChild(root)).toBe(last);
    expect(tree.getLastChild(root)).toBe(first);
    expect(tree.getFirstChild(root, false)).toBe(first);
    expect(tree.getLastChild(root, false)).toBe(last);
  });

  it("serializes a suspended activity when the session has no current item", () => {
    const lesson = new Activity("lesson");
    const tree = new ActivityTree(lesson);
    tree.suspendedActivity = lesson;
    expect(tree.toJSON()).toMatchObject({ currentActivity: null, suspendedActivity: "lesson" });
  });
});
