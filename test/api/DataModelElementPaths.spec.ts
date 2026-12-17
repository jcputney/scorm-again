import { isDataModelElement } from "../../src/utilities/cmi_path";
import { CMIArray } from "../../src/cmi/common/array";
import { describe, expect, it, vi } from "vitest";
import CrossFrameLMS from "../../src/CrossFrameLMS";
import Scorm12API from "../../src/Scorm12API";
import Scorm2004API from "../../src/Scorm2004API";

for (const modern of [false, true]) {
  function create() {
    const settings = { logLevel: 5 as const };
    return modern
      ? new Scorm2004API({
          ...settings,
          sequencing: {
            activityTree: {
              id: "root",
              title: "Root",
              children: [{ id: "a.b_c", title: "Child" }],
            },
          },
        })
      : new Scorm12API(settings);
  }

  describe(modern ? "SCORM 2004" : "SCORM 1.2", () => {
    const blocked = [
      "settings.logLevel",
      "settings.autocommit",
      "currentState",
      "cmi.reset",
      "cmi.toJSON",
      "cmi._initialized",
      "cmi.jsonString",
      "cmi.initialized",
      "cmi.start_time",
      "cmi.objectives.childArray.length",
      "cmi.constructor",
      ...(modern
        ? [
            "cmi.thresholds._scaled_passing_score",
            "cmi.learner._learner_id",
            "cmi.status._success_status",
            "adl.reset",
            "adl.nav.request_valid._continue",
            "adl.nav.sequencing.sequencingControls.choice",
            "adl.nav.sequencing.activityTree.root.completionStatus",
          ]
        : [
            "statusSetByModule",
            "cmi.student_data._mastery_score",
            "cmi.core._credit",
            "cmi.core._student_id",
            "cmi.core._lesson_status",
            "cmi.core._total_time",
            "cmi.core.__proto__.reset",
            "nav._event",
          ]),
    ];

    it.each(blocked)("refuses reads and writes of %s", (path) => {
      const api = create();
      expect(api.lmsInitialize("")).toBe("true");
      const parts = path.split(".");
      const key = parts.pop()!;
      const owner = parts.reduce<object>((obj, name) => Reflect.get(obj, name), api);
      const original = Reflect.get(owner, key);
      const descriptor = Object.getOwnPropertyDescriptor(owner, key);
      try {
        const read = api instanceof Scorm12API ? api.LMSGetValue(path) : api.GetValue(path);
        const readError = api.lmsGetLastError();
        const write =
          api instanceof Scorm12API
            ? api.LMSSetValue(path, "changed")
            : api.SetValue(path, "changed");
        expect([read, readError, write, api.lmsGetLastError()]).toEqual([
          "",
          "401",
          "false",
          "401",
        ]);
        expect(Reflect.get(owner, key)).toBe(original);
      } finally {
        if (descriptor) Object.defineProperty(owner, key, descriptor);
        else Reflect.deleteProperty(owner, key);
      }
    });

    it("applies the same rule to CrossFrameLMS calls", () => {
      const api = create();
      api.lmsInitialize("");
      const origin = "https://content.example.com";
      const host = new CrossFrameLMS(api, origin);
      const postMessage = vi.fn();
      try {
        for (const [method, params, result] of [
          [modern ? "GetValue" : "LMSGetValue", ["settings.logLevel"], ""],
          [modern ? "SetValue" : "LMSSetValue", ["settings.logLevel", "changed"], "false"],
        ] as const) {
          window.dispatchEvent(
            new MessageEvent("message", {
              origin,
              source: { postMessage } as Window,
              data: { messageId: method, method, params },
            }),
          );
          expect(postMessage).toHaveBeenLastCalledWith({ messageId: method, result }, origin);
          expect(api.lmsGetLastError()).toBe("401");
        }
        expect(api.settings.logLevel).toBe(5);
      } finally {
        host.destroy();
      }
    });

    it.each([
      ["a String object", new String("settings.logLevel")],
      ["a String object that names an element", new String("cmi.launch_data")],
      ["an array", ["settings", "logLevel"]],
      ["an object", {}],
      ["a number", 7],
      ["zero", 0],
      ["false", false],
      ["NaN", NaN],
    ])("refuses %s as the element name", (_label, value) => {
      const api = create();
      api.lmsInitialize("");
      const element = value as unknown as string;
      expect(api.lmsGetValue(element)).toBe("");
      expect(api.lmsGetLastError()).toBe("401");
      expect(api.lmsSetValue(element, "1")).toBe("false");
      expect(api.lmsGetLastError()).toBe("401");
      expect(api.settings.logLevel).toBe(5);
    });

    it.each([undefined, null, ""])("keeps the existing error code for %s", (value) => {
      const api = create();
      api.lmsInitialize("");
      const element = value as unknown as string;
      expect(api.lmsGetValue(element)).toBe("");
      expect(api.lmsGetLastError()).toBe(modern ? "301" : "0");
      expect(api.lmsSetValue(element, "1")).toBe("false");
      const emptyCode = modern ? "351" : "0";
      expect(api.lmsGetLastError()).toBe(value === "" ? emptyCode : "101");
    });

    it("does not schedule autocommit on refusal", () => {
      const api = create();
      api.lmsInitialize("");
      api.settings.autocommit = true;
      const schedule = vi.spyOn(api, "scheduleCommit").mockImplementation(() => {});
      api.lmsSetValue("settings.logLevel", "changed");
      expect(schedule).not.toHaveBeenCalled();
    });

    it("accepts every advertised child including nested collection entries", () => {
      const api = create();
      api.loadFromFlattenedJSON({
        "cmi.objectives.0.id": "objective",
        "cmi.interactions.0.id": "interaction",
        "cmi.interactions.0.type": "choice",
        "cmi.interactions.0.objectives.0.id": "objective",
        "cmi.interactions.0.correct_responses.0.pattern": "a",
        ...(modern
          ? {
              "cmi.comments_from_lms.0.comment": "host",
              "cmi.comments_from_learner.0.comment": "student",
            }
          : {}),
      });
      const collections: string[] = [];
      function walk(model: object, path: string) {
        if (!("_children" in model)) return;
        expect(isDataModelElement(path + "._children", modern)).toBe(true);
        let entry = model as object;
        if (model instanceof CMIArray) {
          collections.push(path);
          expect(model.childArray, path).toHaveLength(1);
          entry = model.childArray[0]!;
          path += ".0";
        }
        for (const name of String(model._children).split(",")) {
          const child = path + "." + name;
          expect(isDataModelElement(child, modern), child).toBe(true);
          let value;
          try {
            value = Reflect.get(entry, name);
          } catch (error) {
            // Write-only leaves still advertise their names.
            expect(error).toMatchObject({ errorCode: modern ? 405 : 404 });
            continue;
          }
          if (value && typeof value === "object") walk(value, child);
        }
      }
      walk(api.cmi, "cmi");
      expect(collections).toHaveLength(modern ? 6 : 4);
    });

    it("accepts keywords and edition-specific paths", () => {
      const paths = modern
        ? [
            "adl.nav.request",
            "adl.data.0.id",
            "adl.data.0.store",
            ...[
              "continue",
              "previous",
              "choice",
              "jump",
              "exit",
              "exitAll",
              "abandon",
              "abandonAll",
              "suspendAll",
              "choice.{target=a.b_c}",
              "jump.{target=a.b_c}",
            ].map((name) => "adl.nav.request_valid." + name),
          ]
        : ["cmi.comments_from_lms", "nav.event"];
      for (const path of [...paths, "cmi._version", "cmi.objectives._count"])
        expect(isDataModelElement(path, modern), path).toBe(true);
    });

    it("excludes the other edition and internal groups", () => {
      const paths = modern
        ? [
            "nav.event",
            "cmi.core",
            ...[
              "learner",
              "status",
              "session",
              "content",
              "settings",
              "thresholds",
              "metadata",
            ].map((name) => "cmi." + name),
          ]
        : ["adl.nav.request", "cmi.learner_id", "cmi.{target=a.b_c}"];
      for (const path of paths) expect(isDataModelElement(path, modern), path).toBe(false);
    });

    it("preserves lifecycle precedence", () => {
      const api = create();
      function check(getCode: string, setCode: string) {
        expect(api.lmsGetValue("settings.logLevel")).toBe("");
        expect(api.lmsGetLastError()).toBe(getCode);
        expect(api.lmsSetValue("settings.logLevel", "changed")).toBe("false");
        expect(api.lmsGetLastError()).toBe(setCode);
      }
      check(modern ? "122" : "301", modern ? "132" : "301");
      api.lmsInitialize("");
      expect(api.lmsFinish("")).toBe("true");
      // SCORM 1.2 skips the termination check.
      check(modern ? "123" : "401", modern ? "133" : "401");
    });

    for (const populated of [false, true]) {
      describe(populated ? "existing entries" : "empty collections", () => {
        it.each([
          ["0x", "201", "201", "301", "351"],
          ["+0", "201", "201", "301", "351"],
          ["+2", "201", "201", "301", "351"],
          ["-1", "201", "201", "301", "351"],
          [" 0", "201", "201", "301", "351"],
          ["", "401", "201", "401", "351"],
          ["x", "401", "401", "401", "401"],
          ["5", "201", "201", "301", "351"],
        ])("retains index diagnostics for '%s'", (token, get12, set12, get04, set04) => {
          const api = create();
          api.lmsInitialize("");
          if (populated) expect(api.lmsSetValue("cmi.objectives.0.id", "first")).toBe("true");
          const path = "cmi.objectives." + token + ".id";
          expect(api.lmsGetValue(path)).toBe("");
          expect(api.lmsGetLastError()).toBe(modern ? get04 : get12);
          expect(api.lmsSetValue(path, "second")).toBe("false");
          expect(api.lmsGetLastError()).toBe(modern ? set04 : set12);
          expect(api.lmsGetValue("cmi.objectives._count")).toBe(populated ? "1" : "0");
          if (populated) expect(api.lmsGetValue("cmi.objectives.0.id")).toBe("first");
        });

        it("treats 00 as entry zero", () => {
          const api = create();
          api.lmsInitialize("");
          if (populated) expect(api.lmsSetValue("cmi.objectives.0.id", "first")).toBe("true");
          expect(api.lmsGetValue("cmi.objectives.00.id")).toBe(populated ? "first" : "");
          expect(api.lmsGetLastError()).toBe(populated ? "0" : modern ? "301" : "201");
          if (!populated) expect(api.lmsSetValue("cmi.objectives.00.id", "first")).toBe("true");
          expect(api.lmsSetValue("cmi.objectives.00.score.raw", "42")).toBe("true");
          expect(api.lmsGetValue("cmi.objectives.0.score.raw")).toBe("42");
          expect(api.lmsGetValue("cmi.objectives.00.score.raw")).toBe("42");
          expect(api.lmsGetValue("cmi.objectives._count")).toBe("1");
        });

        it.each([
          ["objectives", "id"],
          ["correct_responses", "pattern"],
        ])("protects nested %s entries", (collection, field) => {
          const api = create();
          api.lmsInitialize("");
          const prefix = "cmi.interactions.0." + collection;
          if (populated) {
            expect(api.lmsSetValue("cmi.interactions.0.id", "question")).toBe("true");
            expect(api.lmsSetValue("cmi.interactions.0.type", "choice")).toBe("true");
            expect(api.lmsSetValue(prefix + ".0." + field, "a")).toBe("true");
          }
          // SCORM 1.2 interaction entries are write-only.
          const before = JSON.stringify(api.cmi.interactions);
          const path = prefix + ".0x." + field;
          expect(api.lmsSetValue(path, "b")).toBe("false");
          expect(api.lmsGetLastError()).toBe(modern ? "351" : "201");
          expect(api.lmsGetValue(path)).toBe("");
          expect(api.lmsGetLastError()).toBe(modern ? "301" : "404");
          expect(api.lmsGetValue("cmi.interactions._count")).toBe(populated ? "1" : "0");
          expect(JSON.stringify(api.cmi.interactions)).toBe(before);
        });
      });
    }

    it("ignores malformed flattened indexes and keeps valid siblings", () => {
      const api = create();
      api.loadFromFlattenedJSON({
        "cmi.objectives.00.id": "first",
        "cmi.objectives.0x.id": "bad",
        "cmi.objectives.+0.id": "bad",
        "cmi.objectives..id": "bad",
        "cmi.objectives.1.id": "second",
        "cmi.interactions.00.id": "question",
        "cmi.interactions.00.type": "choice",
        "cmi.interactions.00.objectives.00.id": "first",
        "cmi.interactions.0.objectives.0x.id": "bad",
        "cmi.interactions.0.correct_responses.00.pattern": "a",
        "cmi.interactions.0.correct_responses.+0.pattern": "b",
        "cmi.interactions.1x.id": "bad",
      });
      api.lmsInitialize("");
      expect(api.lmsGetValue("cmi.objectives._count")).toBe("2");
      expect(api.lmsGetValue("cmi.objectives.0.id")).toBe("first");
      expect(api.lmsGetValue("cmi.objectives.1.id")).toBe("second");
      expect(api.lmsGetValue("cmi.interactions._count")).toBe("1");
      expect(JSON.parse(JSON.stringify(api.cmi.interactions))).toMatchObject({
        0: {
          id: "question",
          objectives: { 0: { id: "first" } },
          correct_responses: { 0: { pattern: "a" } },
        },
      });
    });

    it.each([
      ["cmi.objectives..0.id", "cmi.objectives.0.id"],
      ["cmi.interactions..0.id", "cmi.interactions.0.id"],
      ["cmi.interactions.0.objectives..0.id", "cmi.interactions.0.objectives.0.id"],
    ])("does not load the flattened key %s into %s", (malformed, element) => {
      const collection = element.replace(/\.0\.id$/, "._count");
      const row: Record<string, string> = element.startsWith("cmi.interactions.0.objectives")
        ? { "cmi.interactions.0.id": "question", "cmi.interactions.0.type": "choice" }
        : {};
      const stored = (data: Record<string, string>) => {
        const api = create();
        api.loadFromFlattenedJSON({ ...row, ...data });
        api.lmsInitialize("");
        const id = element
          .split(".")
          .reduce((value, name) => value?.[name], JSON.parse(JSON.stringify({ cmi: api.cmi })));
        return [api.lmsGetValue(collection), id];
      };
      expect(stored({ [malformed]: "bad" })[0]).toBe("0");
      expect(stored({ [element]: "good", [malformed]: "bad" })).toEqual(["1", "good"]);
      expect(stored({ [malformed]: "bad", [element]: "good" })).toEqual(["1", "good"]);
    });

    it.each(["loadFromJSON", "loadFromFlattenedJSON"])(
      "%s loads later entries after a refused value",
      (method) => {
        const api = create();
        if (method === "loadFromJSON") {
          api.loadFromJSON({ cmi: { objectives: [{ score: { raw: "bad" } }, { id: "second" }] } });
        } else {
          api.loadFromFlattenedJSON({
            "cmi.objectives.0.score.raw": "bad",
            "cmi.objectives.1.id": "second",
          });
        }
        api.lmsInitialize("");
        expect(api.lmsGetValue("cmi.objectives._count")).toBe("2");
        expect(api.lmsGetValue("cmi.objectives.1.id")).toBe("second");
      },
    );

    it("keeps host loading and direct access independent of public validation", () => {
      const api = create();
      api.loadFromJSON(modern ? { learner_id: "student" } : { core: { student_id: "student" } });
      api.loadFromFlattenedJSON({ "cmi.launch_data": "launch" });
      expect(api.setCMIValue("settings.commitRequestDataType", "text/plain")).toBe("true");
      expect(api.getCMIValue("settings.commitRequestDataType")).toBe("text/plain");
      api.lmsInitialize("");
      expect(api.lmsGetValue(modern ? "cmi.learner_id" : "cmi.core.student_id")).toBe("student");
      expect(api.lmsGetValue("cmi.launch_data")).toBe("launch");
    });
  });
}
