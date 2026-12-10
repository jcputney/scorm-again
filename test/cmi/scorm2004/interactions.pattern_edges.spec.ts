import { describe, expect, it } from "vitest";
import {
  CMIInteractionsCorrectResponsesObject,
  CMIInteractionsObject,
} from "../../../src/cmi/scorm2004/interactions";
import { Scorm2004ValidationError } from "../../../src/exceptions/scorm2004_exceptions";

describe("SCORM 2004 interaction data", () => {
  it("preserves an established identifier after an attempted blank write", () => {
    const interaction = new CMIInteractionsObject();
    interaction.id = "question-1";

    expect(() => {
      interaction.id = "  ";
    }).toThrow(Scorm2004ValidationError);
    expect(interaction.id).toBe("question-1");
  });

  it("preserves a performance pattern when a replacement answer has a reserved pair delimiter", () => {
    const response = new CMIInteractionsCorrectResponsesObject("performance");
    response.pattern = "step[.]3.14";

    expect(() => {
      response.pattern = "step[.]left[.]right";
    }).toThrow(Scorm2004ValidationError);
    expect(response.pattern).toBe("step[.]3.14");
  });

  it("preserves response text when constructing a model for an unrecognized interaction type", () => {
    const response = new CMIInteractionsCorrectResponsesObject("extension");
    response.pattern = "Free text with literal punctuation[,] and spaces";

    expect(response.toJSON()).toEqual({
      pattern: "Free text with literal punctuation[,] and spaces",
    });
  });
});
