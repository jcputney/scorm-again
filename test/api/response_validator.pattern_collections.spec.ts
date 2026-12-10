import { describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../src/Scorm2004API";
import { LogLevelEnum } from "../../src/constants/enums";
import { CorrectResponses } from "../../src/constants/response_constants";
import { Scorm2004ResponseValidator } from "../../src/handlers/scorm2004/response_validator";

const responses = "cmi.interactions.0.correct_responses";
const first = `${responses}.0.pattern`;
const second = `${responses}.1.pattern`;

function initializeInteraction(type: string) {
  const api = new Scorm2004API({ logLevel: LogLevelEnum.NONE });
  expect(api.Initialize("")).toBe("true");
  expect(api.SetValue("cmi.interactions.0.id", "question")).toBe("true");
  expect(api.SetValue("cmi.interactions.0.type", type)).toBe("true");
  return api;
}

describe("SCORM 2004 correct response collections", () => {
  it("rejects duplicate long-fill-in patterns during explicit validation and allows self-edits", () => {
    const api = initializeInteraction("long-fill-in");
    expect(api.SetValue(first, "First answer")).toBe("true");

    api.validateCorrectResponse(first, "First answer");
    expect(api.GetLastError()).toBe("0");
    api.validateCorrectResponse(second, "Second answer");
    expect(api.GetLastError()).toBe("0");
    expect(api.SetValue(second, "Second answer")).toBe("true");

    api.validateCorrectResponse(second, "First answer");
    expect(api.GetLastError()).toBe("351");
    expect(api.GetDiagnostic("")).toContain("Pattern Already Exists");
    expect(api.GetValue(first)).toBe("First answer");
    expect(api.GetValue(second)).toBe("Second answer");
  });

  it("allows repeated empty long-fill-in patterns during explicit validation", () => {
    const api = initializeInteraction("long-fill-in");
    expect(api.SetValue(first, "")).toBe("true");

    api.validateCorrectResponse(second, "");
    expect(api.GetLastError()).toBe("0");
    expect(api.SetValue(second, "")).toBe("true");
    expect(api.GetValue(`${responses}._count`)).toBe("2");
  });

  it("rejects a second Likert pattern at the collection limit", () => {
    const api = initializeInteraction("likert");
    expect(api.SetValue(first, "agree")).toBe("true");

    api.validateCorrectResponse(second, "neutral");
    expect(api.GetLastError()).toBe("351");
    expect(api.GetDiagnostic("")).toContain("Collection Limit Reached");
    expect(api.SetValue(second, "neutral")).toBe("false");
    expect(api.GetLastError()).toBe("351");
    expect(api.GetValue(`${responses}._count`)).toBe("1");
    expect(api.GetValue(first)).toBe("agree");
  });

  it("validates a standalone pattern when no API callback is supplied", () => {
    const throwSCORMError = vi.fn();
    const validator = new Scorm2004ResponseValidator({
      getLastErrorCode: () => "0",
      throwSCORMError,
    });
    const type = CorrectResponses.numeric!;

    validator.checkValidResponseType(first, type, "3[:]4", "numeric");
    expect(throwSCORMError).not.toHaveBeenCalled();

    validator.checkValidResponseType(first, type, "low[:]high", "numeric");
    expect(throwSCORMError).toHaveBeenCalledWith(first, 406, expect.any(String));
  });
});
