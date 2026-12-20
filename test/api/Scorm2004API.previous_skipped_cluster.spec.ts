import { describe, expect, it } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import type { ActivitySettings, RuleActionType } from "../../src/types/sequencing_types";

const leaf = (id: string): ActivitySettings => ({ id, title: id });

function play(
  quiz: Partial<ActivitySettings>,
  result: "passed" | "failed" = "passed",
  before: ActivitySettings[] = [leaf("intro")],
) {
  const delivered: string[] = [];
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree: {
        id: "course",
        title: "Course",
        sequencingControls: { flow: true },
        children: [
          ...before,
          {
            id: "quiz",
            title: "Quiz",
            sequencingControls: { flow: true, forwardOnly: true },
            children: [leaf("q1"), leaf("q2")],
            ...quiz,
          },
          leaf("end"),
        ],
      },
      eventListeners: { onActivityDelivery: (activity) => delivered.push(activity.id) },
    },
  });
  const finish = (request: string) => {
    expect(api.SetValue("adl.nav.request", request)).toBe("true");
    expect(api.Terminate("")).toBe("true");
  };
  expect(api.processNavigationRequest("start")).toBe(true);
  while (delivered.at(-1) !== "end") {
    expect(api.Initialize("")).toBe("true");
    api.SetValue("cmi.completion_status", "completed");
    api.SetValue("cmi.success_status", delivered.at(-1)!.startsWith("q") ? result : "passed");
    finish("continue");
    api.reset();
  }
  expect(api.Initialize("")).toBe("true");
  const predicted = api.GetValue("adl.nav.request_valid.previous");
  finish("previous");
  const find = (id: string) =>
    api.getSequencingState().rootActivity!.children.find((child) => child.id === id)!;
  return { opened: delivered.slice(before.length + 3), predicted, quiz: find("quiz") };
}

const skipWhenPassed = {
  sequencingRules: {
    preConditionRules: [
      { action: "skip" as RuleActionType, conditions: [{ condition: "satisfied" as const }] },
    ],
  },
};

/** @spec SCORM 2004 4th Ed. SN SB.2.1 step 4 and SB.2.2 steps 2-3 */
describe("Previous and a forward-only cluster", () => {
  it("passes over a passed quiz with a Skip rule and keeps its result", () => {
    const { opened, predicted, quiz } = play(skipWhenPassed);
    expect(opened).toEqual(["intro"]);
    expect(predicted).toBe("true");
    expect(quiz.attemptCount).toBe(1);
    expect(quiz.objectiveSatisfiedStatusKnown && quiz.objectiveSatisfiedStatus).toBe(true);
  });

  it("opens the first question when the Skip rule does not apply", () => {
    const { opened, predicted, quiz } = play(skipWhenPassed, "failed");
    expect(opened).toEqual(["q1"]);
    expect(predicted).toBe("true");
    expect(quiz.attemptCount).toBe(2);
  });

  it("opens the first question when there is no rule", () => {
    expect(play({}).opened).toEqual(["q1"]);
  });

  it("opens nothing when the skipped quiz comes first", () => {
    const { opened, predicted } = play(skipWhenPassed, "passed", []);
    expect(opened).toEqual([]);
    expect(predicted).toBe("false");
  });
});
