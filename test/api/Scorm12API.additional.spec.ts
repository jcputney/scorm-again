import { describe, expect, it, vi } from "vitest";
import Scorm12API from "../../src/Scorm12API";
import { global_constants, scorm12_constants } from "../../src";
import { Settings } from "../../src/types/api_types";
import { LogLevelEnum } from "../../src/constants/enums";

// Helper functions to create API instances
const api = (settings?: Settings) => {
  return new Scorm12API({ ...settings, logLevel: LogLevelEnum.NONE });
};

describe("SCORM 1.2 API Additional Tests", () => {
  it("returns launch_data longer than 4096 characters", () => {
    const instance = api();
    const launch_data = "x".repeat(64001);
    instance.loadFromJSON({ cmi: { launch_data } });
    expect(instance.LMSInitialize("")).toBe("true");
    expect(instance.LMSGetValue("cmi.launch_data")).toBe(launch_data);
  });

  it("preserves spaces, punctuation and newlines in objective IDs", () => {
    const instance = api();
    const id = "Unit 1.\nQuestion!";
    expect(instance.LMSInitialize("")).toBe("true");
    expect(instance.LMSSetValue("cmi.objectives.0.id", id)).toBe("true");
    expect(instance.LMSGetValue("cmi.objectives.0.id")).toBe(id);
  });

  it("defaults core and objective score.max to 100", () => {
    const instance = api();
    expect(instance.LMSInitialize("")).toBe("true");
    expect(instance.LMSGetValue("cmi.core.score.max")).toBe("100");
    expect(instance.LMSSetValue("cmi.objectives.0.id", "goal")).toBe("true");
    expect(instance.LMSGetValue("cmi.objectives.0.score.max")).toBe("100");
  });

  it("accepts a zero-padded objective index", () => {
    const instance = api();
    expect(instance.LMSInitialize("")).toBe("true");
    expect(instance.LMSSetValue("cmi.objectives.000.id", "goal")).toBe("true");
    expect(instance.LMSGetValue("cmi.objectives.0.id")).toBe("goal");
  });

  describe("lesson status at LMSFinish", () => {
    const statusKey = "cmi.core.lesson_status";
    const finish = (instance: Scorm12API, expected: string) => {
      expect(instance.LMSFinish("")).toBe("true");
      expect(instance.cmi.core.lesson_status).toBe(expected);
    };

    it.each([
      [true, "completed"],
      [false, "incomplete"],
    ] as const)("autoCompleteLessonStatus=%s gives %s", (autoCompleteLessonStatus, expected) => {
      const instance = api({ autoCompleteLessonStatus });
      expect(instance.LMSInitialize("")).toBe("true");
      finish(instance, expected);
    });

    it.each([
      [true, "completed"],
      [false, "incomplete"],
    ] as const)(
      "applies autoCompleteLessonStatus=%s on suspend",
      (autoCompleteLessonStatus, expected) => {
        const instance = api({ autoCompleteLessonStatus });
        instance.LMSInitialize("");
        expect(instance.LMSSetValue("cmi.core.exit", "suspend")).toBe("true");
        finish(instance, expected);
      },
    );

    it.each(["nested", "flattened", "startingData"])(
      "completes not attempted from %s",
      (source) => {
        const instance = api({ autoCompleteLessonStatus: true });
        const data = { cmi: { core: { lesson_status: "not attempted" } } };
        if (source === "nested") instance.loadFromJSON(data);
        else if (source === "flattened")
          instance.loadFromFlattenedJSON({ [statusKey]: "not attempted" });
        else instance.startingData = data;
        instance.LMSInitialize("");
        finish(instance, "completed");
      },
    );

    const statuses = ["passed", "failed", "completed", "incomplete", "browsed"];
    it.each(statuses)("keeps host status %s", (lesson_status) => {
      const instance = api({ autoCompleteLessonStatus: true });
      instance.loadFromJSON({ cmi: { core: { lesson_status } } });
      instance.LMSInitialize("");
      expect(instance.statusSetByModule).toBe(false);
      finish(instance, lesson_status);
    });

    it.each(statuses)("keeps SCO status %s", (status) => {
      const instance = api({ autoCompleteLessonStatus: true });
      instance.LMSInitialize("");
      expect(instance.LMSSetValue(statusKey, status)).toBe("true");
      expect(instance.statusSetByModule).toBe(true);
      finish(instance, status);
    });

    it("ignores a refused status write", () => {
      const instance = api({ autoCompleteLessonStatus: true });
      instance.LMSInitialize("");
      expect(instance.LMSSetValue(statusKey, "not attempted")).toBe("false");
      expect(instance.statusSetByModule).toBe(false);
      finish(instance, "completed");
    });

    it("sends not attempted until finish", () => {
      const instance = api({ lmsCommitUrl: "/commit", renderCommonCommitFields: true });
      const send = vi
        .spyOn(instance, "processHttpRequest")
        .mockReturnValue({ result: "true", errorCode: 0 });
      instance.LMSInitialize("");
      expect(instance.LMSCommit("")).toBe("true");
      expect(send.mock.calls[0][1]).toMatchObject({
        runtimeData: { cmi: { core: { lesson_status: "not attempted" } } },
        completionStatus: "incomplete",
      });
      finish(instance, "incomplete");
      expect(send.mock.calls[1][1]).toMatchObject({
        runtimeData: { cmi: { core: { lesson_status: "incomplete" } } },
        completionStatus: "incomplete",
      });
    });

    it.each([
      ["browse", "credit", "browsed"],
      ["review", "credit", "completed"],
      ["normal", "no-credit", "not attempted"],
      ["normal", "", "completed"],
    ])("handles %s mode with credit '%s'", (lesson_mode, credit, expected) => {
      const instance = api({ autoCompleteLessonStatus: true });
      instance.loadFromJSON({
        cmi: { core: { lesson_mode, credit }, student_data: { mastery_score: "80" } },
      });
      instance.LMSInitialize("");
      expect(instance.LMSSetValue("cmi.core.score.raw", "85")).toBe("true");
      finish(instance, expected);
    });

    it("keeps an explicit not attempted in browse mode", () => {
      const instance = api({ autoCompleteLessonStatus: true });
      instance.cmi.core.lesson_mode = "browse";
      instance.startingData = { cmi: { core: { lesson_status: "not attempted" } } };
      instance.LMSInitialize("");
      finish(instance, "not attempted");
    });

    describe.each([
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ])(
      "mastery_override=%s, score_overrides_status=%s",
      (mastery_override, score_overrides_status) => {
        it.each([
          ["85", "passed"],
          ["75", "failed"],
          ["80", "passed"],
          ["", "incomplete"],
        ])("resolves unreported status for raw score '%s' to %s", (raw, expected) => {
          const instance = api({ mastery_override, score_overrides_status });
          instance.loadFromJSON({
            cmi: { core: { credit: "credit" }, student_data: { mastery_score: "80" } },
          });
          instance.LMSInitialize("");
          if (raw) expect(instance.LMSSetValue("cmi.core.score.raw", raw)).toBe("true");
          finish(instance, expected);
        });
      },
    );

    it.each([true, false])("starts a second SCO with reload=%s", (reload) => {
      const instance = api({ autoCompleteLessonStatus: true });
      instance.LMSInitialize("");
      expect(instance.LMSSetValue(statusKey, "passed")).toBe("true");
      finish(instance, "passed");
      instance.reset();
      expect(instance.statusSetByModule).toBe(false);
      if (reload) instance.loadFromFlattenedJSON({ [statusKey]: "not attempted" });
      expect(instance.LMSInitialize("")).toBe("true");
      expect(instance.statusSetByModule).toBe(false);
      finish(instance, "completed");
    });
  });

  describe("lmsInitialize()", () => {
    it("should initialize the API and return SCORM_TRUE", () => {
      const scorm12API = api();
      const initializeSpy = vi.spyOn(scorm12API, "initialize");

      const result = scorm12API.lmsInitialize();

      expect(result).toBe(global_constants.SCORM_TRUE);
      expect(initializeSpy).toHaveBeenCalledOnce();
      expect(initializeSpy).toHaveBeenCalledWith(
        "LMSInitialize",
        "LMS was already initialized!",
        "LMS is already finished!",
      );
      expect(scorm12API.cmi.core.lesson_status).toBe("not attempted");
    });

    it("does not count a loaded lesson_status as a SCO write", () => {
      const scorm12API = api();
      scorm12API.cmi.core.lesson_status = "incomplete";

      scorm12API.LMSInitialize("");

      expect(scorm12API.statusSetByModule).toBe(false);
    });

    it("should return SCORM_FALSE when parameter is not an empty string", () => {
      const scorm12API = api();
      const throwSCORMErrorSpy = vi.spyOn(scorm12API, "throwSCORMError");

      const result = scorm12API.lmsInitialize("invalid_parameter");

      expect(result).toBe(global_constants.SCORM_FALSE);
      expect(throwSCORMErrorSpy).toHaveBeenCalledWith("api", 201); // ARGUMENT_ERROR for SCORM 1.2
    });

    it("should return SCORM_FALSE when already initialized", () => {
      const scorm12API = api();
      scorm12API.lmsInitialize(); // First initialization

      const result = scorm12API.lmsInitialize(); // Second initialization

      expect(result).toBe(global_constants.SCORM_FALSE);
      expect(scorm12API.lmsGetLastError()).toBe("101");
    });

    it("should return SCORM_FALSE when already terminated", () => {
      const scorm12API = api();
      scorm12API.lmsInitialize();
      scorm12API.lmsFinish();

      const result = scorm12API.lmsInitialize();

      expect(result).toBe(global_constants.SCORM_FALSE);
      expect(scorm12API.lmsGetLastError()).toBe("101");
    });
  });

  describe("lmsFinish()", () => {
    it("should call terminate with 'LMSFinish' and true", () => {
      const scorm12API = api();
      const terminateStub = vi
        .spyOn(scorm12API, "terminate")
        .mockImplementation(() => global_constants.SCORM_TRUE);

      scorm12API.lmsFinish();

      expect(terminateStub).toHaveBeenCalledOnce();
      expect(terminateStub).toHaveBeenCalledWith("LMSFinish", true);
    });

    // SCORM 1.2 NAVEvent vocabulary plus the empty value allowed by the setter.
    it.each([
      ["continue", "SequenceNext"],
      ["_continue", "SequenceNext"],
      ["previous", "SequencePrevious"],
      ["_previous", "SequencePrevious"],
      ["start", "warn"],
      ["_start", "warn"],
      ["resumeAll", "warn"],
      ["_resumeAll", "warn"],
      ["exit", "warn"],
      ["_exit", "warn"],
      ["exitAll", "warn"],
      ["_exitAll", "warn"],
      ["abandon", "warn"],
      ["_abandon", "warn"],
      ["abandonAll", "warn"],
      ["_abandonAll", "warn"],
      ["suspendAll", "warn"],
      ["_suspendAll", "warn"],
      ["retry", "warn"],
      ["_retry", "warn"],
      ["retryAll", "warn"],
      ["_retryAll", "warn"],
      ["choice", "warn"],
      ["jump", "warn"],
      ["_none_", "silent"],
      ["", "SequenceNext"],
    ])("handles nav.event %j with autoProgress (%s)", (value, expected) => {
      const onLogMessage = vi.fn();
      const scorm = new Scorm12API({
        autoProgress: true,
        logLevel: LogLevelEnum.WARN,
        onLogMessage,
      });
      const next = vi.fn();
      const previous = vi.fn();
      scorm.on("SequenceNext", next);
      scorm.on("SequencePrevious", previous);

      expect(scorm.LMSInitialize("")).toBe("true");
      expect(scorm.LMSSetValue("nav.event", value)).toBe("true");
      expect(scorm.LMSFinish("")).toBe("true");

      expect(next).toHaveBeenCalledTimes(expected === "SequenceNext" ? 1 : 0);
      expect(previous).toHaveBeenCalledTimes(expected === "SequencePrevious" ? 1 : 0);
      if (expected === "warn") {
        expect(onLogMessage).toHaveBeenCalledWith(
          LogLevelEnum.WARN,
          expect.stringContaining(value),
        );
      } else {
        expect(onLogMessage).not.toHaveBeenCalledWith(LogLevelEnum.WARN, expect.any(String));
      }
    });

    it("should process 'SequenceNext' listener when nav.event is 'continue'", () => {
      const scorm12API = api();
      vi.spyOn(scorm12API, "terminate").mockImplementation(() => global_constants.SCORM_TRUE);
      const processListenersSpy = vi.spyOn(scorm12API, "processListeners");
      scorm12API.nav.event = "continue";

      scorm12API.lmsFinish();

      expect(processListenersSpy).toHaveBeenCalledWith("SequenceNext");
    });

    it("should process 'SequencePrevious' listener when nav.event is 'previous'", () => {
      const scorm12API = api();
      vi.spyOn(scorm12API, "terminate").mockImplementation(() => global_constants.SCORM_TRUE);
      const processListenersSpy = vi.spyOn(scorm12API, "processListeners");
      scorm12API.nav.event = "previous";

      scorm12API.lmsFinish();

      expect(processListenersSpy).toHaveBeenCalledWith("SequencePrevious");
    });

    it("should process 'SequenceNext' listener when autoProgress is true and nav.event is empty", () => {
      const scorm12API = api({ autoProgress: true });
      vi.spyOn(scorm12API, "terminate").mockImplementation(() => global_constants.SCORM_TRUE);
      const processListenersSpy = vi.spyOn(scorm12API, "processListeners");
      scorm12API.nav.event = "";

      scorm12API.lmsFinish();

      expect(processListenersSpy).toHaveBeenCalledWith("SequenceNext");
    });

    it("should not process any listeners when autoProgress is false and nav.event is empty", () => {
      const scorm12API = api({ autoProgress: false });
      vi.spyOn(scorm12API, "terminate").mockImplementation(() => global_constants.SCORM_TRUE);
      const processListenersSpy = vi.spyOn(scorm12API, "processListeners");
      scorm12API.nav.event = "";

      scorm12API.lmsFinish();

      expect(processListenersSpy).not.toHaveBeenCalled();
    });
  });

  describe("lmsGetLastError()", () => {
    it("should call getLastError with 'LMSGetLastError'", () => {
      const scorm12API = api();
      const getLastErrorSpy = vi.spyOn(scorm12API, "getLastError");

      scorm12API.lmsGetLastError();

      expect(getLastErrorSpy).toHaveBeenCalledOnce();
      expect(getLastErrorSpy).toHaveBeenCalledWith("LMSGetLastError");
    });

    // SCORM spec: can be called at any time
    it("should work before LMSInitialize (state-independence)", () => {
      const scorm12API = api();
      // Don't call LMSInitialize
      const errorCode = scorm12API.lmsGetLastError();
      expect(errorCode).toBe("0"); // No error initially
    });

    // SCORM spec: can be called at any time
    it("should work after LMSFinish (state-independence)", () => {
      const scorm12API = api();
      scorm12API.lmsInitialize();
      scorm12API.lmsFinish();
      const errorCode = scorm12API.lmsGetLastError();
      expect(typeof errorCode).toBe("string");
    });

    it("should return error code as string", () => {
      const scorm12API = api();
      scorm12API.lmsInitialize();
      // Trigger an error
      scorm12API.lmsSetValue("cmi.core.student_id", "test");
      const errorCode = scorm12API.lmsGetLastError();
      expect(typeof errorCode).toBe("string");
      expect(errorCode).toBe("403");
    });
  });

  describe("lmsGetErrorString()", () => {
    it("should call getErrorString with 'LMSGetErrorString' and the error code", () => {
      const scorm12API = api();
      const getErrorStringSpy = vi.spyOn(scorm12API, "getErrorString");

      scorm12API.lmsGetErrorString("101");

      expect(getErrorStringSpy).toHaveBeenCalledOnce();
      expect(getErrorStringSpy).toHaveBeenCalledWith("LMSGetErrorString", "101");
    });

    it("should return the error string for a given error code", () => {
      const scorm12API = api();
      const errorString = scorm12API.lmsGetErrorString("101");
      expect(errorString).toEqual("General Exception");
    });

    it("should return empty string when error code is empty string (per SCORM spec)", () => {
      const scorm12API = api();
      const errorString = scorm12API.lmsGetErrorString("");
      expect(errorString).toEqual("");
    });

    it("should return 'No Error' for an unknown error code (SCORM 1.2 default)", () => {
      const scorm12API = api();
      const errorString = scorm12API.lmsGetErrorString("9999");
      expect(errorString).toEqual("No Error");
    });

    // SCORM spec: can be called at any time
    it("should work before LMSInitialize (state-independence)", () => {
      const scorm12API = api();
      // Don't call LMSInitialize
      const errorString = scorm12API.lmsGetErrorString("101");
      expect(errorString).toBe("General Exception");
    });

    // SCORM spec: can be called at any time
    it("should work after LMSFinish (state-independence)", () => {
      const scorm12API = api();
      scorm12API.lmsInitialize();
      scorm12API.lmsFinish();
      const errorString = scorm12API.lmsGetErrorString("101");
      expect(errorString).toBe("General Exception");
    });

    // Test all standard SCORM 1.2 error codes return valid strings
    // Per SCORM 1.2 RTE Section 3.4.3 - all 12 error codes (0, 101, 201-203, 301, 401-405, 407-408)
    it("should return valid error strings for all standard SCORM 1.2 error codes", () => {
      const scorm12API = api();
      const expectedStrings: Record<string, string> = {
        "0": "No Error",
        "101": "General Exception",
        "201": "Invalid argument error",
        "202": "Element cannot have children",
        "203": "Element not an array - cannot have count",
        "301": "Not initialized",
        "401": "Not implemented error",
        "402": "Invalid set value, element is a keyword",
        "403": "Element is read only",
        "404": "Element is write only",
        "405": "Incorrect Data Type",
        "407": "Element Value Out Of Range",
        "408": "Data Model Dependency Not Established",
      };

      for (const [code, expectedString] of Object.entries(expectedStrings)) {
        const actualString = scorm12API.lmsGetErrorString(code);
        expect(actualString, `Error code ${code}`).toBe(expectedString);
      }
    });
  });

  describe("lmsGetDiagnostic()", () => {
    it("should call getDiagnostic with 'LMSGetDiagnostic' and the error code", () => {
      const scorm12API = api();
      const getDiagnosticSpy = vi.spyOn(scorm12API, "getDiagnostic");

      scorm12API.lmsGetDiagnostic("101");

      expect(getDiagnosticSpy).toHaveBeenCalledOnce();
      expect(getDiagnosticSpy).toHaveBeenCalledWith("LMSGetDiagnostic", "101");
    });

    // SCORM spec: can be called at any time, even before LMSInitialize
    it("should work before LMSInitialize (state-independence)", () => {
      const scorm12API = api();
      // Don't call LMSInitialize
      const diagnostic = scorm12API.lmsGetDiagnostic("101");
      expect(typeof diagnostic).toBe("string");
      expect(diagnostic.length).toBeGreaterThan(0);
    });

    // SCORM spec: can be called at any time, even after LMSFinish
    it("should work after LMSFinish (state-independence)", () => {
      const scorm12API = api();
      scorm12API.lmsInitialize();
      scorm12API.lmsFinish();
      const diagnostic = scorm12API.lmsGetDiagnostic("101");
      expect(typeof diagnostic).toBe("string");
      expect(diagnostic.length).toBeGreaterThan(0);
    });

    // SCORM spec: does not reset the current error code
    it("should not reset error code after being called", () => {
      const scorm12API = api();
      scorm12API.lmsInitialize();

      // Trigger an error by setting a read-only element
      scorm12API.lmsSetValue("cmi.core.student_id", "new_id");
      const errorBefore = scorm12API.lmsGetLastError();
      expect(errorBefore).toBe("403"); // Read-only error

      // Call GetDiagnostic
      scorm12API.lmsGetDiagnostic("403");

      // Error code should still be the same
      const errorAfter = scorm12API.lmsGetLastError();
      expect(errorAfter).toBe("403");
    });

    // SCORM spec: empty string returns diagnostic for last error
    it("should return diagnostic for last error when called with empty string", () => {
      const scorm12API = api();
      scorm12API.lmsInitialize();

      // Trigger error 403 (read-only)
      scorm12API.lmsSetValue("cmi.core.student_id", "new_id");
      expect(scorm12API.lmsGetLastError()).toBe("403");

      // Empty string should return diagnostic for error 403
      const diagnosticEmpty = scorm12API.lmsGetDiagnostic("");
      const diagnosticExplicit = scorm12API.lmsGetDiagnostic("403");

      // Both should return the same diagnostic
      expect(diagnosticEmpty).toBe(diagnosticExplicit);
      expect(diagnosticEmpty.length).toBeGreaterThan(0);
    });

    // SCORM spec: max length 255 characters
    it("should truncate diagnostic to 255 characters maximum", () => {
      const scorm12API = api();

      // Mock getLmsErrorMessageDetails to return a very long string
      const longMessage = "A".repeat(300);
      vi.spyOn(scorm12API, "getLmsErrorMessageDetails").mockReturnValue(longMessage);

      const diagnostic = scorm12API.lmsGetDiagnostic("101");

      expect(diagnostic.length).toBeLessThanOrEqual(255);
      expect(diagnostic).toBe("A".repeat(255));
    });

    // Test all standard SCORM 1.2 error codes return valid diagnostics
    it("should return valid diagnostics for all standard SCORM 1.2 error codes", () => {
      const scorm12API = api();
      const errorCodes = [
        "0",
        "101",
        "201",
        "202",
        "203",
        "301",
        "401",
        "402",
        "403",
        "404",
        "405",
      ];

      for (const code of errorCodes) {
        const diagnostic = scorm12API.lmsGetDiagnostic(code);
        expect(typeof diagnostic).toBe("string");
        // All standard error codes should have non-empty diagnostics
        if (code !== "0") {
          expect(
            diagnostic.length,
            `Error code ${code} should have a diagnostic message`,
          ).toBeGreaterThan(0);
        }
      }
    });

    it("should return 'No Error' for unknown error codes", () => {
      const scorm12API = api();
      const diagnostic = scorm12API.lmsGetDiagnostic("9999");
      // Unknown error codes return the default "No Error" message
      expect(diagnostic).toBe("No Error");
    });
  });

  describe("validateCorrectResponse()", () => {
    it("should not throw an error (empty implementation)", () => {
      const scorm12API = api();

      expect(() => {
        scorm12API.validateCorrectResponse(
          "cmi.interactions.0.correct_responses.0.pattern",
          "true",
        );
      }).not.toThrow();
    });
  });

  describe("getLmsErrorMessageDetails()", () => {
    it("should return basic message when detail is false", () => {
      const scorm12API = api();

      const result = scorm12API.getLmsErrorMessageDetails(101, false);

      expect(result).toBe(scorm12_constants.error_descriptions["101"].basicMessage);
    });

    it("should return detail message when detail is true", () => {
      const scorm12API = api();

      const result = scorm12API.getLmsErrorMessageDetails(101, true);

      expect(result).toBe(scorm12_constants.error_descriptions["101"].detailMessage);
    });

    it("should handle string error codes", () => {
      const scorm12API = api();

      const result = scorm12API.getLmsErrorMessageDetails("101", false);

      expect(result).toBe(scorm12_constants.error_descriptions["101"].basicMessage);
    });

    it("should return 'No Error' for unknown error codes", () => {
      const scorm12API = api();

      const result = scorm12API.getLmsErrorMessageDetails(999, false);

      expect(result).toBe("No Error");
    });
  });

  describe("lmsCommit()", () => {
    it("should schedule commit when throttleCommits is true", () => {
      // throttleCommits requires useAsynchronousCommits
      const scorm12API = api({ throttleCommits: true, useAsynchronousCommits: true });
      const scheduleCommitSpy = vi.spyOn(scorm12API, "scheduleCommit");
      scorm12API.lmsInitialize();

      const result = scorm12API.lmsCommit();

      expect(result).toBe(global_constants.SCORM_TRUE);
      expect(scheduleCommitSpy).toHaveBeenCalledOnce();
      expect(scheduleCommitSpy).toHaveBeenCalledWith(500, "LMSCommit");
    });

    it("should call commit directly when throttleCommits is false", () => {
      const scorm12API = api({ throttleCommits: false });
      scorm12API.lmsInitialize();
      vi.spyOn(scorm12API, "commit");

      const result = scorm12API.lmsCommit();

      expect(result).toBe(global_constants.SCORM_TRUE);
      // Note: We can't easily test if commit was called because it's called in an async IIFE
    });
  });
});
