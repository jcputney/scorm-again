import { Activity } from "../../../../../src/cmi/scorm2004/sequencing/activity";
import { ActivityTree } from "../../../../../src/cmi/scorm2004/sequencing/activity_tree";
import { DeliveryValidator } from "../../../../../src/cmi/scorm2004/sequencing/validation/delivery_validator";

describe("enhanced DB.1.1 delivery validation", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["flash-plugin", "Shockwave Flash"],
    ["java-runtime", "Java"],
  ] as const)("checks the named browser plugin for %s", (resource, name) => {
    const validator = new DeliveryValidator(new ActivityTree());
    const otherPlugin = { name: "Other plugin" };
    vi.stubGlobal("navigator", { plugins: [otherPlugin] });
    expect(validator.isResourceAvailable(resource)).toBe(false);

    vi.stubGlobal("navigator", { plugins: [otherPlugin, { name }] });
    expect(validator.isResourceAvailable(resource)).toBe(true);
  });

  it.each([
    { effectiveType: "4g", downlink: 3, expected: true },
    { effectiveType: "3g", downlink: 6, expected: true },
    { effectiveType: "3g", downlink: 5, expected: false },
  ])(
    "checks the bandwidth hint for a cluster with $effectiveType and downlink $downlink",
    ({ effectiveType, downlink, expected }) => {
      const cluster = new Activity("cluster");
      cluster.addChild(new Activity("lesson"));
      const validator = new DeliveryValidator(new ActivityTree(cluster));
      vi.stubGlobal("navigator", { connection: { effectiveType, downlink } });

      expect(validator.validateResources(cluster)).toEqual({
        available: expected,
        exception: expected ? null : "DB.1.1-8",
      });
    },
  );

  it.each([
    ["heap pressure", { usedJSHeapSize: 81, jsHeapSizeLimit: 100 }, {}],
    ["low device memory", undefined, { deviceMemory: 1 }],
    ["one CPU core", undefined, { hardwareConcurrency: 1 }],
    ["data saver", undefined, { connection: { saveData: true, effectiveType: "4g" } }],
    ["slow connection", undefined, { connection: { saveData: false, effectiveType: "slow-2g" } }],
  ] as const)(
    "rejects resource validation and locks delivery under %s",
    (_reason, memory, hints) => {
      const lesson = new Activity("lesson");
      const validator = new DeliveryValidator(new ActivityTree(lesson));
      vi.stubGlobal("performance", memory ? { memory } : {});
      vi.stubGlobal("navigator", hints);

      expect(validator.validateResources(lesson)).toEqual({
        available: false,
        exception: "DB.1.1-9",
      });
      expect(validator.validateConcurrentDelivery(lesson)).toEqual({
        allowed: false,
        exception: "DB.1.1-12",
      });
    },
  );

  it("uses the optimistic system resource result when a browser hint throws on read", () => {
    const lesson = new Activity("lesson");
    const validator = new DeliveryValidator(new ActivityTree(lesson));
    const browser = {
      get deviceMemory(): number {
        throw new Error("Browser denied access to memory hint");
      },
    };
    vi.stubGlobal("navigator", browser);

    expect(validator.validateResources(lesson)).toEqual({ available: true, exception: null });
  });

  it("allows delivery at exactly 80 percent heap usage", () => {
    const lesson = new Activity("lesson");
    const validator = new DeliveryValidator(new ActivityTree(lesson));
    vi.stubGlobal("performance", { memory: { usedJSHeapSize: 80, jsHeapSizeLimit: 100 } });
    vi.stubGlobal("navigator", { hardwareConcurrency: 2, deviceMemory: 2 });

    expect(validator.validateResources(lesson)).toEqual({ available: true, exception: null });
    expect(validator.validateConcurrentDelivery(lesson)).toEqual({
      allowed: true,
      exception: null,
    });
  });

  it("treats an explicit zero activity duration limit as unlimited", () => {
    const lesson = new Activity("lesson");
    const validator = new DeliveryValidator(new ActivityTree(lesson));
    lesson.activityAbsoluteDuration = "PT3M";
    lesson.activityAbsoluteDurationLimit = "PT0S";
    expect(validator.checkLimitConditions(lesson)).toBe(true);

    lesson.activityAbsoluteDurationLimit = "PT3M";
    expect(validator.checkLimitConditions(lesson)).toBe(false);
  });
});
