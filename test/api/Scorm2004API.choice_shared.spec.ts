import { describe, expect, it, vi } from "vitest";
import { TerminationHandler } from "../../src/cmi/scorm2004/sequencing/handlers/termination_handler";
import Scorm2004API from "../../src/Scorm2004API";
import {
  RuleActionType,
  RuleConditionOperator,
  RuleConditionType,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";
import type { ActivitySettings } from "../../src/types/sequencing_types";

function node(id: string, children?: ActivitySettings[]): ActivitySettings {
  return {
    id,
    title: id,
    sequencingControls: { flow: true, choice: true },
    ...(children && { children }),
  };
}

function stop(condition: RuleConditionType, negate = false) {
  return {
    action: RuleActionType.STOP_FORWARD_TRAVERSAL,
    conditions: [
      { condition, operator: negate ? RuleConditionOperator.NOT : RuleConditionOperator.NO_OP },
    ],
  };
}

function play(activityTree: ActivitySettings) {
  const events: Record<string, string>[] = [];
  const api = new Scorm2004API({
    logLevel: 5,
    sequencing: {
      activityTree,
      autoRollupOnCMIChange: true,
      eventListeners: { onNavigationValidityUpdate: ({ choice }) => events.push(choice) },
    },
  });
  expect(api.processNavigationRequest("start")).toBe(true);
  const delivery = events.at(-1);
  expect(api.Initialize("")).toBe("true");
  const { activityTree: tree, overallSequencingProcess: osp } = api.adl.sequencing;
  expect(tree.currentActivity?.id).toBe("a");
  function read() {
    return Object.fromEntries(
      tree
        .getAllActivities()
        .map(({ id }) => [id, api.GetValue(`adl.nav.request_valid.choice.{target=${id}}`)]),
    );
  }
  function update() {
    events.length = 0;
    osp!.updateNavigationValidity();
    expect(events).toHaveLength(1);
    return events[0];
  }
  return { api, tree, osp: osp!, delivery, read, update };
}

function generatedSession(seed: number) {
  let state = Math.imul(seed, 100003);
  function random() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  function pick<T>(items: T[]) {
    return items[Math.floor(random() * items.length)]!;
  }
  const { ALWAYS, COMPLETED, SATISFIED, ATTEMPTED } = RuleConditionType;
  function randomStop() {
    return stop(pick([ALWAYS, COMPLETED, SATISFIED, ATTEMPTED]), random() < 0.4);
  }
  function branch(id: string, depth: number): ActivitySettings {
    const target = node(
      id,
      depth && random() < 0.6
        ? Array.from({ length: 1 + Math.floor(random() * 3) }, (_, i) => branch(id + i, depth - 1))
        : undefined,
    );
    target.sequencingControls = {
      flow: random() < 0.75,
      choice: random() < 0.85,
      forwardOnly: random() < 0.25,
      constrainChoice: random() < 0.2,
    };
    if (random() < 0.25) target.attemptLimit = 1;
    target.sequencingRules = {
      preConditionRules:
        random() < 0.4
          ? [
              {
                action: pick([
                  RuleActionType.DISABLED,
                  RuleActionType.HIDE_FROM_CHOICE,
                  RuleActionType.SKIP,
                ]),
                conditions: [{ condition: ALWAYS }],
              },
            ]
          : [],
    };
    return target;
  }
  const a = node("a");
  const b = node("b");
  const completionSetByContent = seed % 3 === 0;
  a.sequencingControls = { ...a.sequencingControls, completionSetByContent };
  if (seed % 4 === 0) a.attemptLimit = 1;
  a.primaryObjective = {
    objectiveID: "writer",
    mapInfo: [{ targetObjectiveID: "G", readSatisfiedStatus: false, writeSatisfiedStatus: true }],
  };
  b.primaryObjective = {
    objectiveID: "reader",
    mapInfo: [{ targetObjectiveID: "G", readSatisfiedStatus: true }],
  };
  const post = pick([
    RuleActionType.EXIT_ALL,
    RuleActionType.EXIT_PARENT,
    RuleActionType.RETRY,
    RuleActionType.CONTINUE,
  ]);
  a.sequencingRules = {
    preConditionRules: random() < 0.6 ? [randomStop()] : [],
    postConditionRules:
      random() < 0.4 ? [{ action: post, conditions: [{ condition: ALWAYS }] }] : [],
  };
  b.sequencingRules = {
    preConditionRules: [
      seed % 2
        ? randomStop()
        : {
            action: RuleActionType.STOP_FORWARD_TRAVERSAL,
            conditions: [{ condition: SATISFIED, referencedObjective: "reader" }],
          },
    ],
  };
  const parent = node("parent", [a, b, branch("c", 2)]);
  parent.sequencingControls = {
    flow: true,
    choice: true,
    choiceExit: random() < 0.8,
    forwardOnly: random() < 0.3,
    constrainChoice: random() < 0.2,
  };
  parent.sequencingRules = {
    preConditionRules: random() < 0.5 ? [randomStop()] : [],
    exitConditionRules:
      random() < 0.2 ? [{ action: RuleActionType.EXIT, conditions: [{ condition: ALWAYS }] }] : [],
  };
  const session = play(node("root", [parent, branch("d", 2)]));
  expect(session.tree.currentActivity?.sequencingControls.completionSetByContent).toBe(
    completionSetByContent,
  );
  if (random() < 0.75)
    expect(session.api.SetValue("cmi.completion_status", pick(["completed", "incomplete"]))).toBe(
      "true",
    );
  if (random() < 0.75)
    expect(session.api.SetValue("cmi.success_status", pick(["passed", "failed"]))).toBe("true");
  return session;
}

describe("Shared Choice preview", () => {
  it.each([false, true])(
    "matches GetValue at delivery and after incomplete (negated=%s)",
    (negate) => {
      const a = node("a");
      a.sequencingRules = { preConditionRules: [stop(RuleConditionType.COMPLETED, negate)] };
      const { api, tree, delivery, read, update } = play(node("root", [a, node("b")]));
      expect.soft(delivery).toEqual(read());
      expect(api.SetValue("cmi.completion_status", "incomplete")).toBe("true");
      expect(tree.currentActivity?.completionStatus).toBe("incomplete");
      expect(update()).toEqual(read());
    },
  );

  it.each([
    ["completion", "cmi.completion_status", "incomplete"],
    ["exit", "cmi.exit", "suspend"],
  ])("ignores the previous SCO's %s in the event at delivery", (_, element, value) => {
    const b = node("b");
    b.sequencingRules = { preConditionRules: [stop(RuleConditionType.COMPLETED)] };
    const { api, tree } = play(node("root", [node("a"), b, node("c")]));
    expect(api.SetValue(element, value)).toBe("true");
    const events: Record<string, string>[] = [];
    api.setSequencingEventListeners({
      onNavigationValidityUpdate: ({ choice }) => events.push(choice),
    });
    // The host resets the API after the request, so cmi still holds a's data at delivery.
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(tree.currentActivity?.id).toBe("b");
    const atDelivery = events.at(-1);
    api.reset();
    // b reports nothing, so End Attempt completes it and its stop blocks c.
    expect(events.at(-1)?.c).toBe("false");
    expect(atDelivery).toEqual(events.at(-1));
  });

  it("keeps the delivered SCO open when old content terminates during the delivery events", () => {
    const b = node("b");
    b.sequencingRules = { preConditionRules: [stop(RuleConditionType.COMPLETED)] };
    const { api, tree } = play(node("root", [node("a"), b, node("c")]));
    expect(api.SetValue("cmi.completion_status", "completed")).toBe("true");
    const events: Record<string, string>[] = [];
    let delivered = false;
    api.setSequencingEventListeners({
      onActivityDelivery: () => (delivered = true),
      onNavigationValidityUpdate: ({ choice }) => {
        events.push(choice);
        // Old content unloads inside the event sent after delivery (#1762).
        if (delivered && !api.isTerminated()) api.Terminate("");
      },
    });
    expect(api.processNavigationRequest("continue")).toBe(true);
    expect(tree.currentActivity?.id).toBe("b");
    expect(tree.getActivity("b")?.isActive).toBe(true);
    expect(events.at(-1)?.c).toBe("false");
  });

  it("falls back to the GetValue check when a shuffle is still to come", () => {
    const a = node("a");
    a.sequencingRules = { preConditionRules: [stop(RuleConditionType.COMPLETED, true)] };
    const bank = node("bank", [node("q1"), node("q2")]);
    bank.sequencingControls = {
      ...bank.sequencingControls,
      randomizeChildren: true,
      randomizationTiming: "onEachNewAttempt",
    };
    const { api, tree, read, update } = play(node("root", [a, node("b"), bank]));
    expect(api.SetValue("cmi.completion_status", "incomplete")).toBe("true");
    expect(tree.currentActivity?.completionStatus).toBe("incomplete");
    // The shared preview does not draw, so neither answer comes from it.
    expect(api["_sequencingService"]!.previewChoiceWithStops("b")).toBeUndefined();
    expect(read().b).toBe("false");
    expect(update()).toEqual(read());
  });

  it("ends the attempt once for the whole event", () => {
    const a = node("a");
    a.sequencingRules = { preConditionRules: [stop(RuleConditionType.COMPLETED)] };
    const { update } = play(node("root", [a, node("b"), node("c")]));
    const terminate = vi.spyOn(TerminationHandler.prototype, "processTerminationRequest");
    try {
      update();
      expect(terminate).toHaveBeenCalledTimes(1);
    } finally {
      terminate.mockRestore();
    }
  });

  it.each([1, 21, 41, 61, 81, 101])(
    "matches isolated requests without side effects from seed %i",
    (first) => {
      for (let seed = first; seed < first + 20; seed++) {
        const { api, tree, osp, update } = generatedSession(seed);
        // Use the full per-target request as the oracle. A fallback would hide unknown results.
        const expected = Object.fromEntries(
          tree.getAllActivities().map(({ id }) => {
            const answer = api["_sequencingService"]!.previewChoiceWithStops(id);
            expect(answer).toBeDefined();
            return [id, String(answer)];
          }),
        );
        const snapshot = () => structuredClone([tree, osp.getGlobalObjectiveMap()]);
        const before = snapshot();
        const draws = vi.spyOn(Math, "random");
        try {
          expect(update(), `seed ${seed}`).toEqual(expected);
          expect(draws).not.toHaveBeenCalled();
          expect(snapshot()).toEqual(before);
        } finally {
          draws.mockRestore();
        }
      }
    },
  );
});
