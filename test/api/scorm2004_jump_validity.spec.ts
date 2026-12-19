import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { NavigationRequestType } from "../../src/cmi/scorm2004/sequencing/overall_sequencing_process";
import {
  RuleActionType,
  RuleCondition,
  RuleConditionType,
  SequencingRule,
} from "../../src/cmi/scorm2004/sequencing/sequencing_rules";

const disabled = {
  preConditionRules: [{ action: "disabled", conditions: [{ condition: "always" }] }],
};

function fixture(scoItemIdValidator?: (id: string) => boolean) {
  const update = vi.fn();
  const limit = vi.fn();
  const delivery = vi.fn();
  const api = new Scorm2004API({
    logLevel: 5,
    selfReportSessionTime: false,
    scoItemIdValidator,
    sequencing: {
      eventListeners: {
        onNavigationValidityUpdate: update,
        onLimitConditionCheck: limit,
        onDeliveryRequestProcessing: delivery,
      },
      activityTree: {
        id: "course",
        sequencingControls: { flow: true, choice: true },
        children: [
          { id: "lesson" },
          { id: "quiz" },
          { id: "locked", sequencingRules: disabled },
          { id: "cluster", sequencingRules: disabled, children: [{ id: "nested" }] },
          { id: "limited" },
        ],
      },
    },
  });
  api.Initialize("");
  const tree = api.adl.sequencing.activityTree;
  const limited = tree.getActivity("limited")!;
  limited.attemptLimit = 1;
  limited.attemptCount = 1;
  const process = api.getSequencingService()!.getOverallSequencingProcess()!;
  limit.mockClear();
  delivery.mockClear();
  return { api, tree, process, update, limit, delivery };
}

const jump = (api: Scorm2004API, id: string) =>
  api.GetValue(`adl.nav.request_valid.jump.{target=${id}}`);

describe("SCORM 2004 jump validity", () => {
  it("predicts deliverable leaves and publishes the same map without delivery events", () => {
    const { api, tree, process, update, limit, delivery } = fixture();
    const expected: Record<string, string> = {
      course: "false",
      lesson: "true",
      quiz: "true",
      locked: "false",
      cluster: "false",
      nested: "false",
      limited: "false",
    };
    for (const activity of tree.getAllActivities()) {
      expect(jump(api, activity.id)).toBe(expected[activity.id]);
      expect(api.adl.nav.request_valid.jump._isTargetValid(activity.id)).toBe(
        expected[activity.id],
      );
    }
    expect(jump(api, "unknown")).toBe("false");
    process.updateNavigationValidity();
    expect(update.mock.lastCall?.[0].jump).toEqual(expected);
    expect(limit).not.toHaveBeenCalled();
    expect(delivery).not.toHaveBeenCalled();
  });

  it("rechecks limits without cache invalidation, including ancestor limits", () => {
    const { api, tree } = fixture();
    expect(jump(api, "quiz")).toBe("true");
    const quiz = tree.getActivity("quiz")!;
    quiz.attemptAbsoluteDurationLimit = "PT1S";
    quiz.attemptAbsoluteDurationValue = "PT2S";
    expect(jump(api, "quiz")).toBe("false");
    quiz.attemptAbsoluteDurationValue = "PT0S";
    expect(jump(api, "quiz")).toBe("true");
    tree.root!.attemptLimit = 1;
    tree.root!.attemptCount = 1;
    /** @spec SN UP.1: an active ancestor remains exempt until its attempt ends. */
    expect(jump(api, "quiz")).toBe("true");
    tree.root!.isActive = false;
    expect(jump(api, "quiz")).toBe("false");
  });

  it.each([0, 5])("rejects a zero attempt limit with %i prior attempts", (count) => {
    const { api, tree, process, limit, delivery } = fixture();
    const quiz = tree.getActivity("quiz")!;
    quiz.attemptLimit = 0;
    quiz.attemptCount = count;
    expect(jump(api, "quiz")).toBe("false");
    expect(limit).not.toHaveBeenCalled();
    expect(delivery).not.toHaveBeenCalled();
    expect(process.processNavigationRequest(NavigationRequestType.JUMP, "quiz").valid).toBe(false);
  });

  it("exempts untracked leaves without bypassing ancestor limits or Disabled rules", () => {
    const { api, tree, process, limit, delivery } = fixture();
    const quiz = tree.getActivity("quiz")!;
    quiz.sequencingControls.tracked = false;
    quiz.attemptLimit = 0;
    tree.getActivity("locked")!.sequencingControls.tracked = false;
    expect(jump(api, "locked")).toBe("false");
    tree.root!.isActive = false;
    tree.root!.attemptLimit = 0;
    expect(jump(api, "quiz")).toBe("false");
    expect(limit).not.toHaveBeenCalled();
    expect(delivery).not.toHaveBeenCalled();
    expect(process.processNavigationRequest(NavigationRequestType.JUMP, "quiz").valid).toBe(false);
    limit.mockClear();
    delivery.mockClear();
    tree.root!.attemptLimit = null;
    expect(jump(api, "quiz")).toBe("true");
    expect(limit).not.toHaveBeenCalled();
    expect(delivery).not.toHaveBeenCalled();
    const result = process.processNavigationRequest(NavigationRequestType.JUMP, "quiz");
    expect(result.valid).toBe(true);
    expect(result.targetActivity).toBe(quiz);
  });

  it("predicts and delivers an unlimited jump without prediction events", () => {
    const { api, tree, process, limit, delivery } = fixture();
    const quiz = tree.getActivity("quiz")!;
    quiz.attemptLimit = null;
    quiz.attemptCount = 5;
    expect(jump(api, "quiz")).toBe("true");
    expect(limit).not.toHaveBeenCalled();
    expect(delivery).not.toHaveBeenCalled();
    const result = process.processNavigationRequest(NavigationRequestType.JUMP, "quiz");
    expect(result.valid).toBe(true);
    expect(result.targetActivity).toBe(quiz);
  });

  it("rejects a leaf whose ancestor is unavailable", () => {
    const { api, tree } = fixture();
    const nested = tree.getActivity("nested")!;
    nested.parent!.sequencingRules.preConditionRules.length = 0;
    expect(jump(api, "nested")).toBe("true");
    nested.parent!.isAvailable = false;
    expect(jump(api, "nested")).toBe("false");
  });

  it("finds a Disabled rule listed after a matching Skip rule", () => {
    const { api, tree } = fixture();
    const quiz = tree.getActivity("quiz")!;
    quiz.sequencingRules.preConditionRules.length = 0;
    for (const action of [RuleActionType.SKIP, RuleActionType.DISABLED]) {
      const rule = new SequencingRule(action);
      rule.addCondition(new RuleCondition(RuleConditionType.ALWAYS));
      quiz.sequencingRules.addPreConditionRule(rule);
    }
    expect(jump(api, "quiz")).toBe("false");
  });

  it("preserves LMS maps during validity refresh", () => {
    const { api, process } = fixture();
    api.adl.nav.request_valid.choice.setStaticValue("{target=quiz}", "false");
    api.adl.nav.request_valid.jump.setStaticValue("{target=quiz}", "false");
    const choice = api.adl.nav.request_valid.choice.getAll();
    const jumpMap = api.adl.nav.request_valid.jump.getAll();
    const choiceWrite = vi.spyOn(api.adl.nav.request_valid, "choice", "set");
    const jumpWrite = vi.spyOn(api.adl.nav.request_valid, "jump", "set");
    process.updateNavigationValidity();
    expect(choiceWrite).not.toHaveBeenCalled();
    expect(jumpWrite).not.toHaveBeenCalled();
    expect(api.adl.nav.request_valid.choice.getAll()).toEqual(choice);
    expect(api.adl.nav.request_valid.jump.getAll()).toEqual(jumpMap);
  });

  it("gives the LMS validator precedence over live prediction", () => {
    const { api } = fixture((id) => id === "course");
    expect(jump(api, "course")).toBe("true");
    expect(jump(api, "quiz")).toBe("false");
  });

  it("uses the LMS static map without sequencing", () => {
    const api = new Scorm2004API({ logLevel: 5, scoItemIds: ["quiz"] });
    api.adl.nav.request_valid.jump.setStaticValue("{target=quiz}", "false");
    api.adl.nav.request_valid.jump.setStaticValue("{target=other}", "true");
    api.Initialize("");
    expect(jump(api, "quiz")).toBe("false");
    expect(jump(api, "other")).toBe("true");
  });

  it.each([
    ["course", "DB.1.1-1"],
    ["unknown", "NB.2.1-11"],
  ])("preserves real jump exceptions for %s", (target, exception) => {
    const { process } = fixture();
    expect(process.processNavigationRequest(NavigationRequestType.JUMP, target).exception).toBe(
      exception,
    );
  });
});
