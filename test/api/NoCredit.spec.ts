import { describe, expect, it, vi } from "vitest";
import Scorm12API from "../../src/Scorm12API";
import Scorm2004API from "../../src/Scorm2004API";

const settings = { autocommit: false, logLevel: 5, lmsCommitUrl: false } as const;
const score12 = { raw: "80", min: "1", max: "90" };
const score04 = { ...score12, scaled: "0.8" };
const attempt = { raw: "10", min: "0", max: "50", scaled: "0.1" };

describe("no-credit results", () => {
  for (const status of ["passed", "failed", "completed", "browsed"]) {
    for (const score of [score12, undefined]) {
      it(`1.2 keeps ${status} with score ${!!score}`, () => {
        const api = new Scorm12API(settings);
        api.loadFromJSON({
          cmi: {
            core: {
              credit: "no-credit",
              lesson_mode: "browse",
              lesson_status: status,
              score: score ?? {},
            },
          },
        });
        expect(api.LMSInitialize("")).toBe("true");
        expect(api.LMSSetValue("cmi.core.lesson_status", "incomplete")).toBe("true");
        for (const key of ["raw", "min", "max"] as const)
          expect(api.LMSSetValue("cmi.core.score." + key, attempt[key])).toBe("true");
        expect(api.LMSInitialize("")).toBe("false");
        expect(api.LMSCommit("")).toBe("true");
        expect(api.LMSGetValue("cmi.core.lesson_status")).toBe("incomplete");
        expect(api.LMSGetValue("cmi.core.score.raw")).toBe("10");
        const commit = api.renderCommitObject(false);
        expect(commit.runtimeData).toMatchObject({
          cmi: {
            core: { lesson_status: status, score: score ?? { raw: "", min: "", max: "100" } },
          },
        });
        expect(commit.score).toEqual(score ? { raw: 80, min: 1, max: 90 } : { max: 100 });
        expect(api.LMSFinish("")).toBe("true");
        expect(api.cmi.core.lesson_status).toBe(status);
        expect(api.cmi.core.score.toJSON()).toEqual(score ?? { raw: "", min: "", max: "100" });
      });
    }
  }

  for (const success of ["passed", "failed", "unknown"]) {
    for (const score of [score04, undefined]) {
      it(`2004 keeps completed independently of ${success} with score ${!!score}`, () => {
        const api = new Scorm2004API(settings);
        api.loadFromJSON({
          cmi: {
            credit: "no-credit",
            mode: "browse",
            completion_status: "completed",
            success_status: success,
            score: score ?? {},
          },
        });
        expect(api.Initialize("")).toBe("true");
        const reported = success === "failed" ? "passed" : "failed";
        expect(api.SetValue("cmi.success_status", reported)).toBe("true");
        expect(api.SetValue("cmi.completion_status", "incomplete")).toBe("true");
        for (const [key, value] of Object.entries(attempt))
          expect(api.SetValue("cmi.score." + key, value)).toBe("true");
        expect(api.Initialize("")).toBe("false");
        expect(api.Commit("")).toBe("true");
        expect(api.GetValue("cmi.success_status")).toBe(reported);
        expect(api.GetValue("cmi.score.scaled")).toBe("0.1");
        const graded = success !== "unknown" || score;
        const commit = api.renderCommitObject(false);
        expect(commit.runtimeData).toMatchObject({
          cmi: {
            completion_status: "completed",
            success_status: graded ? success : reported,
            score: score ?? (graded ? { raw: "", scaled: "", max: "", min: "" } : attempt),
          },
        });
        expect(commit.score).toEqual(
          score
            ? { raw: 80, min: 1, max: 90, scaled: 0.8 }
            : graded
              ? {}
              : { raw: 10, min: 0, max: 50, scaled: 0.1 },
        );
        expect(api.Terminate("")).toBe("true");
        expect(api.cmi.success_status).toBe(reported);
        expect(api.cmi.completion_status).toBe("incomplete");
        expect(api.cmi.score.toJSON()).toEqual(attempt);
      });
    }
  }

  it.each(["scaled", "raw", "min", "max"] as const)("2004 protects a loaded %s alone", (key) => {
    const api = new Scorm2004API(settings);
    api.loadFromJSON({ cmi: { credit: "no-credit", score: { [key]: "0" } } });
    api.Initialize("");
    api.SetValue("cmi.success_status", "failed");
    api.SetValue("cmi.completion_status", "completed");
    api.SetValue("cmi.score.raw", "10");
    expect(api.renderCommitObject(false)).toMatchObject({
      completionStatus: "completed",
      successStatus: "unknown",
      score: { [key]: 0 },
    });
    expect(api.renderCommitObject(false).score).toEqual({ [key]: 0 });
  });

  for (const legacy of [true, false]) {
    const version = legacy ? "1.2" : "2004";
    const prefix = legacy ? "cmi.core." : "cmi.";
    const status = prefix + (legacy ? "lesson_status" : "success_status");
    const raw = prefix + "score.raw";
    const create = () => (legacy ? new Scorm12API(settings) : new Scorm2004API(settings));
    for (const credit of ["credit", undefined, "no-credit"]) {
      it(`${version} passes through review with ${credit ?? "default credit"}${credit === "no-credit" ? " and no prior result" : ""}`, () => {
        const api = create();
        api.loadFromFlattenedJSON({
          [prefix + (legacy ? "lesson_mode" : "mode")]: "review",
          ...(credit ? { [prefix + "credit"]: credit } : {}),
          ...(credit === "no-credit" ? {} : { [status]: "passed", [raw]: "80" }),
        });
        api.lmsInitialize();
        api.lmsSetValue(status, "failed");
        api.lmsSetValue(raw, "10");
        expect(api.renderCommitObject(false)).toMatchObject({
          successStatus: "failed",
          score: { raw: 10 },
        });
        expect(api.lmsFinish("")).toBe("true");
        expect(api.cmi).toMatchObject(
          legacy ? { core: { lesson_status: "failed" } } : { success_status: "failed" },
        );
      });
    }
    it(`${version} captures a new result after reset`, () => {
      const api = create();
      for (const value of ["80", "60"]) {
        api.loadFromFlattenedJSON({
          [prefix + "credit"]: "no-credit",
          [status]: "passed",
          [raw]: value,
        });
        expect(api.lmsInitialize("bad")).toBe("false");
        expect(api.lmsInitialize()).toBe("true");
        api.lmsSetValue(raw, "10");
        expect(api.renderCommitObject(false).score?.raw).toBe(Number(value));
        expect(api.lmsFinish("")).toBe("true");
        api.reset();
        expect(api.renderCommitObject(false).score?.raw).toBeUndefined();
      }
    });
  }
  it.each(["1.2", "2004"])("%s protects the result of a replacement API", (version) => {
    const launch = (credit: string, status: string, raw: string, attemptRaw: string) => {
      const modern = version === "2004";
      const api = modern ? new Scorm2004API(settings) : new Scorm12API(settings);
      const score = { raw };
      api.loadFromJSON({
        cmi: modern
          ? { credit, completion_status: "completed", success_status: status, score }
          : { core: { credit, lesson_status: status, score } },
      });
      expect(api.lmsInitialize("")).toBe("true");
      expect(api.lmsSetValue(modern ? "cmi.score.raw" : "cmi.core.score.raw", attemptRaw)).toBe(
        "true",
      );
      return api;
    };
    const committed = (api: Scorm12API | Scorm2004API) => api.renderCommitObject(false).score?.raw;

    const api = launch("no-credit", "passed", "80", "10");
    api.replaceWithAnotherScormAPI(launch("no-credit", "failed", "60", "20") as any);
    expect(committed(api)).toBe(60);
    expect(api.renderCommitObject(false).successStatus).toBe("failed");
    api.replaceWithAnotherScormAPI(launch("credit", "passed", "70", "30") as any);
    expect(committed(api)).toBe(30);

    const same = launch("no-credit", "passed", "80", "10");
    same.replaceWithAnotherScormAPI(same as any);
    expect(committed(same)).toBe(80);
  });

  it("1.2 keeps a failed finish readable until a successful retry", () => {
    const api = new Scorm12API({ ...settings, lmsCommitUrl: "/commit" });
    const request = vi
      .spyOn(api, "processHttpRequest")
      .mockReturnValueOnce({ result: "false", errorCode: 101 })
      .mockReturnValue({ result: "true", errorCode: 0 });
    api.loadFromJSON({
      cmi: { core: { credit: "no-credit", lesson_status: "passed", score: score12 } },
    });
    api.LMSInitialize("");
    api.LMSSetValue("cmi.core.score.raw", "10");
    expect(api.LMSFinish("")).toBe("false");
    expect(api.LMSGetValue("cmi.core.score.raw")).toBe("10");
    expect(request.mock.calls[0][1]).toMatchObject({ cmi: { core: { score: score12 } } });
    expect(api.LMSFinish("")).toBe("true");
    expect(api.cmi.core.score.raw).toBe("80");
  });
});
