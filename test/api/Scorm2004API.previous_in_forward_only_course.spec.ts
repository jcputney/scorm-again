import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import type { ActivitySettings, RuleActionType } from "../../src/types/sequencing_types";

const leaf = (id: string): ActivitySettings => ({ id, title: id });
const cluster = (
  id: string,
  children: ActivitySettings[],
  forwardOnly = false,
): ActivitySettings => ({
  id,
  title: id,
  sequencingControls: { flow: true, forwardOnly },
  children,
});

const skipWhenPassed = {
  preConditionRules: [
    { action: "skip" as RuleActionType, conditions: [{ condition: "satisfied" as const }] },
  ],
};

function previous(children: ActivitySettings[], path: string[], source: "LMS" | "SCO" = "LMS") {
  const delivered: string[] = [];
  const errors: string[] = [];
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: cluster("course", children, true),
      eventListeners: {
        onActivityDelivery: (activity) => delivered.push(activity.id),
        onSequencingError: (error) => errors.push(error),
      },
    },
  });
  const finish = (request: string) => {
    expect(api.SetValue("adl.nav.request", request)).toBe("true");
    expect(api.Terminate("")).toBe("true");
  };
  expect(api.processNavigationRequest("start")).toBe(true);
  for (const id of path.slice(0, -1)) {
    expect(delivered.at(-1)).toBe(id);
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.success_status", "passed")).toBe("true");
    finish("continue");
    api.reset();
  }
  expect(delivered).toEqual(path);
  expect(api.Initialize("")).toBe("true");
  const predicted = api.GetValue("adl.nav.request_valid.previous");
  if (source === "SCO") {
    finish("previous");
  } else {
    const accepted = api.processNavigationRequest("previous");
    if (!accepted) {
      expect(api.getSequencingState().currentActivity).toMatchObject({
        id: path.at(-1),
        isActive: true,
      });
    }
    expect(accepted).toBe(delivered.length > path.length);
  }
  const opened = delivered.slice(path.length);
  expect(predicted).toBe(String(opened.length > 0));
  return { opened, errors };
}

/** @spec SN 3.2.4, NB.2.1 step 4.2.1 and SB.2.1 step 4.2.1.1 */
describe("Previous in a forward-only course", () => {
  it.each(["LMS", "SCO"] as const)(
    "opens the previous page within a module from the %s",
    (source) => {
      const module = cluster("module", [leaf("p1"), leaf("p2")]);
      expect(previous([module], ["p1", "p2"], source).opened).toEqual(["p1"]);
    },
  );

  it("refuses Previous within a forward-only module", () => {
    const module = cluster("module", [leaf("p1"), leaf("p2")], true);
    expect(previous([module], ["p1", "p2"])).toEqual({ opened: [], errors: ["NB.2.1-8"] });
  });

  it("refuses to cross back into an earlier module", () => {
    const first = cluster("first", [leaf("intro")]);
    first.sequencingRules = skipWhenPassed;
    const modules = [first, cluster("second", [leaf("p1")])];
    expect(previous(modules, ["intro", "p1"])).toEqual({ opened: [], errors: ["NB.2.1-8"] });
  });

  it("refuses Previous at the first page and keeps the SCO active", () => {
    const module = cluster("module", [leaf("p1"), leaf("p2")]);
    expect(previous([module], ["p1"]).opened).toEqual([]);
  });

  it("climbs through an ordinary inner module to a sibling in the outer module", () => {
    const outer = cluster("outer", [leaf("intro"), cluster("inner", [leaf("p1")])]);
    expect(previous([outer], ["intro", "p1"]).opened).toEqual(["intro"]);
  });

  it("stops at the course after skipping the only earlier page", () => {
    const page = { ...leaf("p1"), sequencingRules: skipWhenPassed };
    const result = previous([cluster("module", [page, leaf("p2")])], ["p1", "p2"], "SCO");
    expect(result.opened).toEqual([]);
    expect(result.errors).toContain("SB.2.1-4");
  });
});
