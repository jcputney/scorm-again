import { afterEach, describe, expect, it, vi } from "vitest";
import Scorm2004API from "../../../../src/Scorm2004API";
import {
  RandomizationTiming,
  SelectionTiming,
} from "../../../../src/cmi/scorm2004/sequencing/sequencing_controls";
import type { Settings } from "../../../../src/types/api_types";

function course(
  select: boolean,
  shuffle: boolean,
  once = false,
  settings: Settings = {},
  blocked = false,
  withdrawn = false,
  hidden = withdrawn,
) {
  return new Scorm2004API({
    ...settings,
    logLevel: 5,
    sequencing: {
      activityTree: {
        id: "root",
        title: "Root",
        sequencingControls: { flow: true, choice: true },
        children: [
          { id: "intro", title: "Intro" },
          {
            id: "bank",
            title: "Bank",
            sequencingControls: {
              flow: true,
              choice: true,
              selectCount: select ? 2 : null,
              selectionTiming: !select
                ? SelectionTiming.NEVER
                : once
                  ? SelectionTiming.ONCE
                  : SelectionTiming.ON_EACH_NEW_ATTEMPT,
              randomizeChildren: shuffle,
              randomizationTiming: !shuffle
                ? RandomizationTiming.NEVER
                : once
                  ? RandomizationTiming.ONCE
                  : RandomizationTiming.ON_EACH_NEW_ATTEMPT,
            },
            children: (withdrawn ? ["a", "b", "c"] : ["a", "b", "c", "d"]).map((id) => ({
              id,
              title: id,
              isAvailable: !(withdrawn && id === "c"),
              isHiddenFromChoice: hidden && id === "c",
              sequencingControls: { stopForwardTraversal: blocked },
            })),
          },
          { id: "end", title: "End" },
        ],
      },
    },
  });
}

function start(api: Scorm2004API) {
  expect(api.processNavigationRequest("start")).toBe(true);
  expect(api.Initialize("")).toBe("true");
}

function move(api: Scorm2004API, request = "continue") {
  expect(api.GetValue("adl.nav.request_valid." + request)).toBe("true");
  expect(api.processNavigationRequest(request)).toBe(true);
  return api.adl.sequencing.activityTree.currentActivity?.id;
}

function order(api: Scorm2004API) {
  return api.adl.sequencing.activityTree
    .getActivity("bank")!
    .getAvailableChildren()
    .map((c) => c.id);
}

function questions(api: Scorm2004API) {
  const delivered = [];
  for (let i = 0; i < 5; i++) {
    const id = move(api);
    if (id === "end") return delivered;
    delivered.push(id);
  }
  throw new Error("Did not reach end");
}

/** @spec SN 4.7, SR.1 and SR.2 */
describe("question bank attempts", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(["choice", "jump"])("keeps the target of %s through Previous", (request) => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.99);
    const api = course(true, false);
    start(api);
    random.mockClear();
    expect(api.GetValue(`adl.nav.request_valid.${request}.{target=a}`)).toBe("true");
    expect(random).not.toHaveBeenCalled();
    expect(order(api)).toEqual(["a", "b", "c", "d"]);
    expect(api.processNavigationRequest(request, "a")).toBe(true);
    expect(order(api)).toEqual(["a", "d"]);
    expect(move(api)).toBe("d");
    expect(move(api, "previous")).toBe("a");
    expect(questions(api)).toEqual(["d"]);
  });

  it("keeps the first choice in a once draw and refuses excluded children later", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const api = course(true, false, true);
    start(api);
    expect(api.GetValue("adl.nav.request_valid.choice.{target=a}")).toBe("true");
    expect(api.processNavigationRequest("choice", "a")).toBe(true);
    expect(questions(api)).toEqual(["d"]);
    expect(api.GetValue("adl.nav.request_valid.choice.{target=c}")).toBe("false");
    expect(api.processNavigationRequest("choice", "c")).toBe(false);
    expect(order(api)).toEqual(["a", "d"]);
  });

  it.each([true, false])("excludes unavailable targets with once=%s", (once) => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const api = course(true, false, once, {}, false, true, false);
    start(api);
    expect(api.GetValue("adl.nav.request_valid.choice.{target=c}")).toBe("false");
    expect(api.processNavigationRequest("choice", "c")).toBe(false);
    expect(api.processNavigationRequest("choice", "a")).toBe(true);
    expect(order(api)).toEqual(["a", "b"]);
    expect(questions(api)).toEqual(["b"]);
  });

  it("keeps the path through both nested draws", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const sequencingControls = {
      flow: true,
      choice: true,
      selectCount: 1,
      selectionTiming: SelectionTiming.ON_EACH_NEW_ATTEMPT,
    };
    const api = new Scorm2004API({
      logLevel: 5,
      sequencing: {
        activityTree: {
          id: "root",
          title: "Root",
          sequencingControls: { flow: true, choice: true },
          children: [
            { id: "intro", title: "Intro" },
            {
              id: "bank",
              title: "Bank",
              sequencingControls,
              children: [
                {
                  id: "inner",
                  title: "Inner",
                  sequencingControls,
                  children: [
                    { id: "a", title: "A" },
                    { id: "b", title: "B" },
                  ],
                },
                { id: "c", title: "C" },
              ],
            },
            { id: "end", title: "End" },
          ],
        },
      },
    });
    start(api);
    expect(api.GetValue("adl.nav.request_valid.choice.{target=a}")).toBe("true");
    expect(api.processNavigationRequest("choice", "a")).toBe(true);
    expect(order(api)).toEqual(["inner"]);
    expect(
      api.adl.sequencing.activityTree
        .getActivity("inner")!
        .getAvailableChildren()
        .map((c) => c.id),
    ).toEqual(["a"]);
    expect(move(api)).toBe("end");
  });

  it("continues from the chosen position across seeded shuffles", () => {
    let seed = 123;
    vi.spyOn(Math, "random").mockImplementation(
      () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    );
    for (const target of ["a", "b", "c", "d"]) {
      const positions = new Set<number>();
      const partners = new Set<string>();
      for (let i = 0; i < 32; i++) {
        const api = course(true, true);
        start(api);
        expect(api.GetValue(`adl.nav.request_valid.choice.{target=${target}}`)).toBe("true");
        expect(api.processNavigationRequest("choice", target)).toBe(true);
        expect(api.adl.sequencing.activityTree.currentActivity?.id).toBe(target);
        const draw = order(api);
        expect(draw).toHaveLength(2);
        expect(draw).toContain(target);
        positions.add(draw.indexOf(target));
        partners.add(draw.find((id) => id !== target)!);
        expect([target, ...questions(api)]).toEqual(draw.slice(draw.indexOf(target)));
      }
      expect(positions.size).toBe(2);
      expect(partners.size).toBe(3);
    }
  });

  it("resumes a direct choice in its saved order", async () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.99);
    const saveState = vi.fn().mockResolvedValue(true);
    const loadState = vi.fn();
    const settings: Settings = {
      sequencingStatePersistence: {
        persistence: { saveState, loadState },
        autoSaveOn: "never",
        autoLoadOnInitialize: false,
        compress: false,
      },
    };
    const api = course(true, true, false, settings);
    start(api);
    expect(api.SetValue("adl.nav.request", "{target=a}choice")).toBe("true");
    expect(api.Commit("")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    api.reset();
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
    expect(api.SetValue("adl.nav.request", "suspendAll")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    expect(await api.saveSequencingState()).toBe(true);
    loadState.mockResolvedValue(saveState.mock.calls[0]![0]);
    random.mockReturnValue(0);
    const restored = course(true, true, false, settings);
    expect(await restored.loadSequencingState()).toBe(true);
    expect(restored.processNavigationRequest("resumeAll")).toBe(true);
    expect(restored.Initialize("")).toBe("true");
    expect(restored.adl.sequencing.activityTree.currentActivity?.id).toBe("a");
    expect(questions(restored)).toEqual(["d"]);
  });

  it.each([
    { select: false, shuffle: true, expected: ["c", "a", "d", "b"] },
    { select: true, shuffle: false, expected: ["b", "c"] },
    { select: true, shuffle: true, expected: ["c", "b"] },
  ])(
    "draws before traversal with selection=$select and shuffle=$shuffle",
    ({ select, shuffle, expected }) => {
      vi.spyOn(Math, "random").mockReturnValue(0.4);
      const api = course(select, shuffle);
      start(api);
      expect(questions(api)).toEqual(expected);
      expect(order(api)).toEqual(expected);
    },
  );

  it.each([true, false])("reenters the bank with once=%s", (once) => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    const api = course(true, false, once);
    start(api);
    expect(questions(api)).toEqual(["a", "b"]);
    random.mockReturnValue(0.99);
    expect(api.processNavigationRequest("choice", "intro")).toBe(true);
    expect(questions(api)).toEqual(once ? ["a", "b"] : ["c", "d"]);
  });

  it.each([false, true])(
    "excludes withdrawn questions across draws with resume=%s",
    async (resume) => {
      const random = vi.spyOn(Math, "random").mockReturnValue(0);
      const saveState = vi.fn().mockResolvedValue(true);
      const loadState = vi.fn();
      const create = () =>
        course(
          true,
          false,
          false,
          {
            sequencingStatePersistence: {
              persistence: { saveState, loadState },
              autoSaveOn: "never",
              autoLoadOnInitialize: false,
              compress: false,
            },
          },
          false,
          true,
        );
      let api = create();
      start(api);
      expect(questions(api)).toEqual(["a", "b"]);
      if (resume) {
        api.reset();
        expect(api.Initialize("")).toBe("true");
        expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
        expect(api.SetValue("adl.nav.request", "suspendAll")).toBe("true");
        expect(api.Terminate("")).toBe("true");
        expect(await api.saveSequencingState()).toBe(true);
        loadState.mockResolvedValue(saveState.mock.calls[0]![0]);
        api = create();
        expect(await api.loadSequencingState()).toBe(true);
        expect(api.processNavigationRequest("resumeAll")).toBe(true);
        expect(api.Initialize("")).toBe("true");
      }
      random.mockReturnValue(0.99);
      expect(api.processNavigationRequest("choice", "intro")).toBe(true);
      expect(questions(api)).toEqual(["a", "b"]);
    },
  );

  it("preserves a once-only shuffle across attempts", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.4);
    const api = course(true, true, true);
    start(api);
    expect(questions(api)).toEqual(["c", "b"]);
    random.mockReturnValue(0);
    expect(api.processNavigationRequest("choice", "intro")).toBe(true);
    expect(questions(api)).toEqual(["c", "b"]);
  });

  it.each([
    { unavailable: true, hidden: false },
    { unavailable: false, hidden: true },
  ])(
    "keeps one LMS restriction: unavailable=$unavailable, hidden=$hidden",
    ({ unavailable, hidden }) => {
      const random = vi.spyOn(Math, "random").mockReturnValue(0);
      const api = course(true, false, false, {}, false, unavailable, hidden);
      start(api);
      expect(questions(api)).toEqual(["a", "b"]);
      random.mockReturnValue(0.99);
      expect(api.processNavigationRequest("choice", "intro")).toBe(true);
      expect(questions(api)).toEqual(unavailable ? ["a", "b"] : ["c", "d"]);
      const c = api.adl.sequencing.activityTree.getActivity("c")!;
      expect([c.isAvailable, c.isHiddenFromChoice]).toEqual([!unavailable, hidden]);
    },
  );

  it("leaves the full list intact when cluster choice cannot deliver a child", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.4);
    const api = course(true, true, false, {}, true);
    start(api);
    random.mockClear();
    expect(api.GetValue("adl.nav.request_valid.choice.{target=bank}")).toBe("false");
    api.previewNavigationRequest("continue");
    expect(random).not.toHaveBeenCalled();
    expect(api.processNavigationRequest("choice", "bank")).toBe(false);
    expect(order(api)).toEqual(["a", "b", "c", "d"]);
    const bank = api.adl.sequencing.activityTree.getActivity("bank")!;
    expect(bank.children.every((child) => child.isAvailable && !child.isHiddenFromChoice)).toBe(
      true,
    );
    expect(bank.sequencingControls.selectionCountStatus).toBe(false);
  });

  it("keeps the draw on Previous, preview and refused navigation", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.4);
    const api = course(true, true);
    start(api);
    expect(move(api)).toBe("c");
    random.mockReturnValue(0.99);
    expect(move(api)).toBe("b");
    api.previewNavigationRequest("previous");
    expect(api.processNavigationRequest("choice", "missing")).toBe(false);
    expect(move(api, "previous")).toBe("c");
    expect(order(api)).toEqual(["c", "b"]);
  });

  it("resumes the saved order in a new instance", async () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.4);
    const saveState = vi.fn().mockResolvedValue(true);
    const loadState = vi.fn();
    const settings: Settings = {
      sequencingStatePersistence: {
        persistence: { saveState, loadState },
        autoSaveOn: "never",
        autoLoadOnInitialize: false,
        compress: false,
      },
    };
    const api = course(true, true, false, settings);
    start(api);
    expect(api.SetValue("adl.nav.request", "continue")).toBe("true");
    expect(api.Commit("")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    api.reset();
    expect(api.Initialize("")).toBe("true");
    expect(api.SetValue("cmi.exit", "suspend")).toBe("true");
    expect(api.SetValue("adl.nav.request", "suspendAll")).toBe("true");
    expect(api.Terminate("")).toBe("true");
    expect(await api.saveSequencingState()).toBe(true);
    loadState.mockResolvedValue(saveState.mock.calls[0]![0]);
    random.mockReturnValue(0.99);
    const restored = course(true, true, false, settings);
    expect(await restored.loadSequencingState()).toBe(true);
    expect(restored.processNavigationRequest("resumeAll")).toBe(true);
    expect(restored.Initialize("")).toBe("true");
    expect(restored.adl.sequencing.activityTree.currentActivity?.id).toBe("c");
    expect(questions(restored)).toEqual(["b"]);
  });

  it.each([true, false])(
    "leaves out a question switched off since the save, once=%s",
    async (once) => {
      const saveState = vi.fn().mockResolvedValue(true);
      const loadState = vi.fn();
      const settings: Settings = {
        sequencingStatePersistence: {
          persistence: { saveState, loadState },
          autoSaveOn: "never",
          autoLoadOnInitialize: false,
          compress: false,
        },
      };
      const api = course(true, false, once, settings, false, true, false);
      api.adl.sequencing.activityTree.getActivity("c")!.isAvailable = true;
      start(api);
      expect(api.processNavigationRequest("suspendAll")).toBe(true);
      expect(await api.saveSequencingState()).toBe(true);
      loadState.mockResolvedValue(saveState.mock.calls[0]![0]);
      const restored = course(true, false, once, settings, false, true, false);
      expect(await restored.loadSequencingState()).toBe(true);
      expect(restored.processNavigationRequest("resumeAll")).toBe(true);
      expect(restored.Initialize("")).toBe("true");
      expect(questions(restored)).toEqual(["a", "b"]);
    },
  );

  it.each([
    ["before", false],
    ["after", false],
    ["before", true],
  ])(
    "can draw a question that the LMS switched on after a state was saved %s a draw, once=%s",
    async (saved, once) => {
      const random = vi.spyOn(Math, "random").mockReturnValue(0);
      const saveState = vi.fn().mockResolvedValue(true);
      const loadState = vi.fn();
      const settings: Settings = {
        sequencingStatePersistence: {
          persistence: { saveState, loadState },
          autoSaveOn: "never",
          autoLoadOnInitialize: false,
          compress: false,
        },
      };
      const api = course(true, false, once, settings);
      Object.assign(api.adl.sequencing.activityTree.getActivity("c")!, {
        isAvailable: false,
        configuredAvailable: false,
      });
      start(api);
      if (saved === "after") {
        expect(questions(api)).toEqual(["a", "b"]);
        expect(api.processNavigationRequest("choice", "intro")).toBe(true);
      }
      expect(api.processNavigationRequest("suspendAll")).toBe(true);
      expect(await api.saveSequencingState()).toBe(true);
      loadState.mockResolvedValue(saveState.mock.calls[0]![0]);
      const restored = course(true, false, once, settings);
      expect(await restored.loadSequencingState()).toBe(true);
      expect(restored.processNavigationRequest("resumeAll")).toBe(true);
      expect(restored.Initialize("")).toBe("true");
      random.mockReturnValue(0.99);
      expect(questions(restored)).toEqual(["c", "d"]);
    },
  );

  it("delivers each selected question exactly once across seeded draws", () => {
    let seed = 123;
    vi.spyOn(Math, "random").mockImplementation(
      () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    );
    for (let i = 0; i < 64; i++) {
      const api = course(true, true);
      start(api);
      const delivered = questions(api);
      expect(new Set(delivered).size).toBe(2);
      expect(delivered).toEqual(order(api));
    }
  });
});
