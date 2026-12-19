import { describe, expect, it, vi } from "vitest";
import CrossFrameAPI from "../../src/CrossFrameAPI";
import Scorm12API from "../../src/Scorm12API";
import Scorm2004API from "../../src/Scorm2004API";

const shared = [
  "cmi._version",
  "cmi._children",
  "cmi.objectives._children",
  "cmi.objectives.0.score._children",
  "cmi.interactions._children",
  "cmi.interactions.0.objectives._children",
  "cmi.interactions.0.correct_responses._children",
];
const elements = {
  "1.2": [
    ...shared,
    "cmi.core._children",
    "cmi.core.score._children",
    "cmi.student_data._children",
    "cmi.student_preference._children",
  ],
  "2004": [
    ...shared,
    "cmi.score._children",
    "cmi.learner_preference._children",
    "cmi.comments_from_learner._children",
    "cmi.comments_from_lms._children",
  ],
};

describe.each(["1.2", "2004"] as const)("SCORM %s cross-frame keywords", (version) => {
  const launch = () => {
    const api = version === "1.2" ? new Scorm12API() : new Scorm2004API();
    api.loadFromJSON({
      cmi: {
        objectives: [{ id: "obj" }],
        interactions: [
          {
            id: "q1",
            type: "fill-in",
            objectives: [{ id: "obj" }],
            correct_responses: [{ pattern: "yes" }],
          },
        ],
      },
    });
    api.lmsInitialize("");
    return api;
  };

  it("has the same _version and _children values as the host, and no others", () => {
    const api = launch();
    const snapshot = api.getFlattenedCMI();
    const keywords = Object.keys(snapshot).filter((key) => /\._(version|children)$/.test(key));

    expect(keywords.sort()).toEqual([...elements[version]].sort());
    for (const key of keywords) {
      const value = api.lmsGetValue(key);
      expect(value).not.toBe("");
      expect(api.lmsGetLastError()).toBe("0");
      expect(snapshot[key]).toBe(value);
    }
  });

  it("answers the first read of each keyword in the content's frame", () => {
    const api = launch();
    const client = new CrossFrameAPI(
      "https://lms.example.com",
      { postMessage: vi.fn() } as unknown as Window,
      { scormVersion: version, initialValues: api.getFlattenedCMI() },
    ) as CrossFrameAPI & Pick<Scorm12API, "LMSGetValue"> & Pick<Scorm2004API, "GetValue">;
    const get = version === "1.2" ? client.LMSGetValue : client.GetValue;
    try {
      for (const key of elements[version]) expect(get(key)).toBe(api.lmsGetValue(key));
    } finally {
      client.destroy();
    }
  });

  it("still loads a saved snapshot and keeps keywords out of the commit data", () => {
    const saved = launch().getFlattenedCMI();
    const api = version === "1.2" ? new Scorm12API() : new Scorm2004API();
    api.loadFromFlattenedJSON(saved);

    expect(api.getFlattenedCMI()).toMatchObject({
      "cmi.objectives.0.id": "obj",
      "cmi.interactions.0.correct_responses.0.pattern": "yes",
    });
    expect(JSON.stringify(api.renderCMIToJSONObject())).not.toMatch(/"_(version|children)"/);
  });
});
