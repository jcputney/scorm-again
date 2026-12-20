import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import type { ActivitySettings } from "../../src/types/sequencing_types";

const leaf = (id: string): ActivitySettings => ({ id, title: id });
const cluster = (id: string, children: ActivitySettings[]): ActivitySettings => ({
  id,
  title: id,
  sequencingControls: { flow: true },
  children,
});

function previous(
  children: ActivitySettings[],
  from: string,
  request = "continue",
  suspend = false,
) {
  const delivered: string[] = [];
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: cluster("course", children),
      eventListeners: { onActivityDelivery: (activity) => delivered.push(activity.id) },
    },
  });
  const finish = (nav: string) => {
    expect(api.SetValue("adl.nav.request", nav)).toBe("true");
    expect(api.Terminate("")).toBe("true");
  };
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
  if (suspend) expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
  finish(request);
  api.reset();
  expect(api.Initialize("")).toBe("true");
  expect(delivered.at(-1)).toBe(from);
  const predicted = api.GetValue("adl.nav.request_valid.previous");
  const count = delivered.length;
  finish("previous");
  const opened = delivered.slice(count);
  expect(predicted).toBe(String(opened.length > 0));
  return { opened, current: api.getSequencingState().currentActivity };
}

/** @spec SN Book: SB.2.1 step 4.2.2.1 and SB.2.2 step 1 */
describe("Previous across clusters", () => {
  function fromFirstPage(before: ActivitySettings[]) {
    const inner = cluster("inner", [leaf("p1"), leaf("p2")]);
    const outer = { ...cluster("outer", [...before, inner]), sequencingControls: { flow: false } };
    return previous([leaf("intro"), outer], "p1", "{target=p1}choice");
  }

  it("climbs past a cluster with flow off when it has no earlier child", () => {
    expect(fromFirstPage([]).opened).toEqual(["intro"]);
  });

  it("stops at an earlier child whose parent has flow off", () => {
    expect(fromFirstPage([leaf("earlier")]).opened).toEqual([]);
  });
});

/** @spec SN Book: SB.2.2 and UP.5 */
describe("Previous delivery limits", () => {
  const a = { ...leaf("a"), attemptLimit: 1 };

  it("blocks an exhausted SCO", () => {
    expect(previous([a, leaf("b")], "b").opened).toEqual([]);
  });

  it("blocks an exhausted cluster", () => {
    const unit = { ...cluster("unit", [leaf("a")]), attemptLimit: 1 };
    expect(previous([unit, leaf("b")], "b").opened).toEqual([]);
  });

  it("resumes a suspended SCO at its limit without starting another attempt", () => {
    const { opened, current } = previous([a, leaf("b")], "b", "continue", true);
    expect(opened).toEqual(["a"]);
    expect(current?.attemptCount).toBe(1);
  });

  it("blocks an exhausted child inside a forward-only cluster", () => {
    const quiz = { ...cluster("quiz", [a]), sequencingControls: { flow: true, forwardOnly: true } };
    expect(previous([quiz, leaf("b")], "b").opened).toEqual([]);
  });
});
