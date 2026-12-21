import { afterEach, describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";

const leaf = (id: string) => ({ id, title: id });
const group = {
  ...leaf("group"),
  sequencingControls: { flow: true, choice: true, constrainChoice: true },
  children: [leaf("a")],
};

/** Starts the course, opens "a" inside the constrained "group" and returns the player. */
function startInGroup(children: object[], controls: object, random: number[]) {
  const mock = vi.spyOn(Math, "random");
  for (const value of random) mock.mockReturnValueOnce(value);
  const opened: string[] = [];
  const api = new Scorm2004API({
    logLevel: LogLevelEnum.NONE,
    sequencing: {
      activityTree: {
        ...leaf("root"),
        sequencingControls: { flow: true, choice: true, ...controls },
        children,
      },
      eventListeners: {
        onActivityDelivery: (activity: { id: string }) => opened.push(activity.id),
      },
    },
  });
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.processNavigationRequest("choice", "a")).toBe(true);
  expect(opened.at(-1)).toBe("a");
  expect(api.Initialize("")).toBe("true");
  return { api, opened };
}

function choose(api: Scorm2004API, opened: string[], target: string) {
  const predicted = api.GetValue(`adl.nav.request_valid.choice.{target=${target}}`);
  const before = opened.length;
  api.processNavigationRequest("choice", target);
  return { predicted, opened: opened.length > before ? opened.at(-1) : null };
}

/** @spec SCORM 2004 SN 4th Ed. SB.2.9.2: constrained Choice uses the available children. */
describe("constrained Choice in a course that draws its activities", () => {
  afterEach(() => vi.restoreAllMocks());

  const select = (count: number) => ({ selectCount: count, selectionTiming: "once" });

  it("flows past an undrawn sibling when the current branch is exhausted", () => {
    vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValue(0.9);
    const opened: string[] = [];
    const api = new Scorm2004API({
      logLevel: LogLevelEnum.NONE,
      sequencing: {
        activityTree: {
          ...leaf("root"),
          sequencingControls: { flow: true, choice: true, constrainChoice: true, ...select(2) },
          children: [
            {
              ...group,
              sequencingControls: { flow: true, choice: true },
              children: [{ ...leaf("a"), attemptLimit: 1 }],
            },
            leaf("x"),
            leaf("c"),
          ],
        },
        eventListeners: { onActivityDelivery: (activity) => opened.push(activity.id) },
      },
    });
    expect(api.processNavigationRequest("start")).toBe(true);
    expect(api.Initialize("")).toBe("true");
    expect(api.adl.sequencing.activityTree.root!.getAvailableChildren().map((x) => x.id)).toEqual([
      "group",
      "c",
    ]);
    expect(opened).toEqual(["a"]);
    expect(choose(api, opened, "root")).toEqual({ predicted: "true", opened: "c" });
  });

  it("opens the next drawn activity when one left out of the draw sits between", () => {
    const { api, opened } = startInGroup([group, leaf("x"), leaf("c")], select(2), [0, 0.5]);
    expect(choose(api, opened, "c")).toEqual({ predicted: "true", opened: "c" });
  });

  it("still refuses an activity two drawn places away", () => {
    const children = [group, leaf("x"), leaf("c"), leaf("d")];
    const { api, opened } = startInGroup(children, select(3), [0, 0.5, 0.5]);
    expect(choose(api, opened, "d")).toEqual({ predicted: "false", opened: null });
  });

  it("uses the shuffled order to find the previous activity", () => {
    // The shuffle turns group, c, d into d, group, c.
    const shuffle = { randomizeChildren: true, randomizationTiming: "once" };
    const { api, opened } = startInGroup([group, leaf("c"), leaf("d")], shuffle, [0.5, 0]);
    expect(api.adl.sequencing.activityTree.root!.getAvailableChildren().map((x) => x.id)).toEqual([
      "d",
      "group",
      "c",
    ]);
    expect(choose(api, opened, "d")).toEqual({ predicted: "true", opened: "d" });
  });
});
