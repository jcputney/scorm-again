import { describe, expect, it } from "vitest";
import Scorm12API from "../../src/Scorm12API";

describe("SCORM 1.2 interaction values", () => {
  it("accepts free text for true-false feedback", () => {
    const api = new Scorm12API({ autocommit: false, logLevel: 5 });
    expect(api.LMSInitialize("")).toBe("true");
    expect(api.LMSSetValue("cmi.interactions.0.id", "q1")).toBe("true");
    expect(api.LMSSetValue("cmi.interactions.0.type", "true-false")).toBe("true");
    expect(api.LMSSetValue("cmi.interactions.0.student_response", "maybe")).toBe("true");
    expect(api.LMSSetValue("cmi.interactions.0.correct_responses.0.pattern", "yes")).toBe("true");
  });

  it.each(["student_response", "correct_responses.0.pattern"])(
    "accepts multiline %s",
    (element) => {
      const api = new Scorm12API({ autocommit: false, logLevel: 5 });
      expect(api.LMSInitialize("")).toBe("true");
      expect(api.LMSSetValue("cmi.interactions.0.id", "q1")).toBe("true");
      expect(api.LMSSetValue("cmi.interactions.0.type", "fill-in")).toBe("true");
      expect(api.LMSSetValue(`cmi.interactions.0.${element}`, "line one\nline two")).toBe("true");
      expect(api.LMSGetLastError()).toBe("0");
    },
  );
});
