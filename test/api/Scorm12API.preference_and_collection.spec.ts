import { afterEach, describe, expect, it } from "vitest";
import Scorm12API from "../../src/Scorm12API";
import { LogLevelEnum } from "../../src/constants/enums";

afterEach(() => Scorm12API.clearGlobalPreferences());

describe("SCORM 1.2 learner preferences and interactions", () => {
  it("shares learner preferences with another SCO without sharing SCO-local values", () => {
    const api = new Scorm12API({
      globalStudentPreferences: true,
      logLevel: LogLevelEnum.NONE,
    });

    expect(api.LMSInitialize("")).toBe("true");
    expect(api.LMSSetValue("cmi.student_preference.text", "1")).toBe("true");
    expect(api.LMSSetValue("cmi.core.lesson_location", "page-2")).toBe("true");
    expect(api.LMSFinish("")).toBe("true");

    const nextSco = new Scorm12API({
      globalStudentPreferences: true,
      logLevel: LogLevelEnum.NONE,
    });
    expect(nextSco.LMSInitialize("")).toBe("true");
    expect(nextSco.LMSGetValue("cmi.student_preference.text")).toBe("1");
    expect(nextSco.LMSGetValue("cmi.core.lesson_location")).toBe("");
  });

  it("returns no collection child for a path outside the SCORM 1.2 collections", () => {
    const api = new Scorm12API({ logLevel: LogLevelEnum.NONE });

    expect(api.getChildElement("cmi.core.score.raw", "80", false)).toBeNull();
  });
});
