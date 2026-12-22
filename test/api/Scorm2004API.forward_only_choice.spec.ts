import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import {
  RuleActionType,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";
import type { ActivitySettings } from "../../src/types/sequencing_types";

function node(id: string, children?: ActivitySettings[]): ActivitySettings {
  return {
    id,
    title: id,
    sequencingControls: { flow: true, choice: true, forwardOnly: id === "R" },
    ...(children && { children }),
  };
}

function course(children = [node("a"), node("b"), node("c")]) {
  const events: Record<string, string>[] = [];
  const delivered: string[] = [];
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: node("R", children),
      eventListeners: {
        onActivityDelivery: (activity) => delivered.push(activity.id),
        onNavigationValidityUpdate: ({ choice }) => events.push(choice),
      },
    },
  });

  function open(from: string, request = "start") {
    events.length = 0;
    expect(api.processNavigationRequest(request)).toBe(true);
    expect(delivered.at(-1)).toBe(from);
    if (request === "continue") api.reset();
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.completion_status", "incomplete")).toBe("true");
  }

  function checkChoice(target: string, allowed: boolean) {
    delivered.length = 0;
    expect.soft(events.at(-1)?.[target]).toBe(String(allowed));
    expect
      .soft(api.GetValue(`adl.nav.request_valid.choice.{target=${target}}`))
      .toBe(String(allowed));
    expect.soft(api.processNavigationRequest("choice", target)).toBe(allowed);
    expect(delivered).toEqual(allowed ? [target] : []);
  }

  return { tree: api.adl.sequencing.activityTree, open, checkChoice };
}

describe("Choice in a forwardOnly cluster", () => {
  it.each(["incomplete", "completed", "not attempted"] as const)(
    "allows a to c when b is %s",
    (status) => {
      const { tree, open, checkChoice } = course();
      const b = tree.getActivity("b")!;
      if (status !== "not attempted") {
        b.attemptCount = 1;
        b.completionStatus = status;
      }
      open("a");

      expect(b.attemptCount).toBe(status === "not attempted" ? 0 : 1);
      expect(b.completionStatus).toBe(status === "not attempted" ? "unknown" : status);
      checkChoice("c", true);
    },
  );

  it("blocks a backward Choice from b to a", () => {
    const { open, checkChoice } = course();
    open("a");
    open("b", "continue");
    checkChoice("a", false);
  });

  it("respects Stop Forward Traversal on b", () => {
    const { open, checkChoice } = course([
      node("a"),
      {
        ...node("b"),
        sequencingRules: {
          preConditionRules: [
            {
              action: RuleActionType.STOP_FORWARD_TRAVERSAL,
              conditions: [{ condition: RuleConditionType.ALWAYS }],
            },
          ],
        },
      },
      node("c"),
    ]);
    open("a");
    checkChoice("c", false);
  });

  it("allows leaving C1 for d while a2 is incomplete", () => {
    const { tree, open, checkChoice } = course([node("C1", [node("a1"), node("a2")]), node("d")]);
    tree.getActivity("a2")!.completionStatus = "incomplete";
    open("a1");
    checkChoice("d", true);
  });
});
