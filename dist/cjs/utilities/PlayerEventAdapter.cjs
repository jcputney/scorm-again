'use strict';

Object.defineProperty(exports, '__esModule', { value: true });

class PlayerEventAdapter {
  api;
  callbacks;
  config;
  isScorm2004;
  cleanupFns = [];
  constructor(api, callbacks, config = {}) {
    this.api = api;
    this.callbacks = callbacks;
    this.config = config;
    this.isScorm2004 = "Initialize" in api;
    this.setupEventListeners();
  }
  // ---------------------------------------------------------------------------
  // Setup
  // ---------------------------------------------------------------------------
  setupEventListeners() {
    if (this.isScorm2004) {
      this.setupScorm2004Listeners();
    } else {
      this.setupScorm12Listeners();
    }
  }
  setupScorm12Listeners() {
    const api = this.api;
    const onSetValue = (element, value) => {
      const scoId = this.config.getCurrentScoId?.();
      if (!scoId) return;
      if (element.startsWith("cmi.core.lesson_status") || element.startsWith("cmi.core.score")) {
        this.emitScoStatusChange(scoId);
        this.emitCourseProgressChange();
      }
    };
    api.on("LMSSetValue", onSetValue);
    this.cleanupFns.push(() => api.off("LMSSetValue", onSetValue));
    const onCommit = () => {
      this.emitCourseProgressChange();
    };
    api.on("LMSCommit", onCommit);
    this.cleanupFns.push(() => api.off("LMSCommit", onCommit));
    const onFinish = () => {
      this.emitNavigationStateChange();
    };
    api.on("LMSFinish", onFinish);
    this.cleanupFns.push(() => api.off("LMSFinish", onFinish));
  }
  setupScorm2004Listeners() {
    const api = this.api;
    const onSetValue = (element, value) => {
      const scoId = this.config.getCurrentScoId?.();
      if (!scoId) return;
      if (element === "cmi.completion_status" || element === "cmi.success_status" || element.startsWith("cmi.score")) {
        this.emitScoStatusChange(scoId);
        this.emitCourseProgressChange();
      }
    };
    api.on("SetValue", onSetValue);
    this.cleanupFns.push(() => api.off("SetValue", onSetValue));
  }
  // ---------------------------------------------------------------------------
  // Sequencing Event Wrappers (call from sequencing config)
  // ---------------------------------------------------------------------------
  /**
   * Call this from sequencing.eventListeners.onNavigationValidityUpdate
   */
  handleNavigationValidityUpdate(data) {
    const isLegacyUpdate = "validRequests" in data;
    const validRequests = isLegacyUpdate ? data.validRequests || [] : [
      ...data.previous ? ["previous"] : [],
      ...data.continue ? ["continue"] : [],
      ...Object.entries(data.choice).filter(([, valid]) => valid === "true").map(([target]) => `choice {target=${target}}`),
      ...Object.entries(data.jump).filter(([, valid]) => valid === "true").map(([target]) => `jump {target=${target}}`)
    ];
    const state = {
      canPrevious: isLegacyUpdate ? validRequests.includes("previous") : data.previous,
      canNext: isLegacyUpdate ? validRequests.includes("continue") : data.continue,
      canExit: isLegacyUpdate ? validRequests.includes("exit") || validRequests.includes("exitAll") : true,
      choices: isLegacyUpdate ? validRequests.filter((r) => r.includes("choice")).map((r) => {
        const match = r.match(/\{target=([^}]+)\}/);
        return match ? match[1] : "";
      }).filter((id) => Boolean(id)) : Object.entries(data.choice).filter(([, valid]) => valid === "true").map(([target]) => target),
      validRequests
    };
    this.callbacks.onNavigationStateChange?.(state);
  }
  /**
   * Call this from sequencing.eventListeners.onActivityDelivery
   */
  handleActivityDelivery(activity) {
    const scoDef = this.config.scoDefinitions?.find((s) => s.id === activity.id);
    const delivery = {
      id: activity.id,
      title: activity.title || scoDef?.title || activity.id,
      launchUrl: scoDef?.launchUrl || activity.resourceIdentifier || "",
      parameters: activity.parameters || ""
    };
    this.callbacks.onScoDelivery?.(delivery);
  }
  /**
   * Call this from sequencing.eventListeners.onRollupComplete
   */
  handleRollupComplete(activity) {
    this.emitScoStatusChange(activity.id);
    this.emitCourseProgressChange();
  }
  /**
   * Call this from sequencing.eventListeners.onSequencingSessionEnd
   */
  handleSequencingSessionEnd(data) {
    const reasonMap = {
      complete: "complete",
      suspend: "suspend",
      suspend_all: "suspend",
      exit: "exit",
      exitAll: "exit",
      exit_all: "exit",
      abandon: "abandon",
      abandonAll: "abandon",
      abandon_all: "abandon"
    };
    const reason = reasonMap[data.reason] || "exit";
    this.callbacks.onSessionEnd?.(reason, {
      exception: data.exception,
      navigationRequest: data.navigationRequest,
      progress: this.calculateCourseProgress()
    });
  }
  // ---------------------------------------------------------------------------
  // Emit Helpers
  // ---------------------------------------------------------------------------
  emitNavigationStateChange() {
    const scoId = this.config.getCurrentScoId?.();
    const scos = this.config.scoDefinitions || [];
    if (!scoId || scos.length === 0) {
      this.callbacks.onNavigationStateChange?.({
        canPrevious: false,
        canNext: false,
        canExit: true,
        choices: [],
        validRequests: []
      });
      return;
    }
    const idx = scos.findIndex((s) => s.id === scoId);
    this.callbacks.onNavigationStateChange?.({
      canPrevious: idx > 0,
      canNext: idx < scos.length - 1,
      canExit: true,
      choices: scos.map((s) => s.id),
      validRequests: []
    });
  }
  emitScoStatusChange(scoId) {
    const status = this.getScoStatus(scoId);
    this.callbacks.onScoStatusChange?.(scoId, status);
  }
  emitCourseProgressChange() {
    const progress = this.calculateCourseProgress();
    this.callbacks.onCourseProgressChange?.(progress);
  }
  // ---------------------------------------------------------------------------
  // Status Extraction
  // ---------------------------------------------------------------------------
  getScoStatus(scoId) {
    const cmi = this.api.cmi;
    if (this.isScorm2004) {
      return {
        completion: cmi?.completion_status || "unknown",
        success: cmi?.success_status || "unknown",
        score: this.parseScore(cmi?.score?.raw),
        scaledScore: this.parseScore(cmi?.score?.scaled),
        location: cmi?.location || "",
        timeSpent: this.parseTime2004(cmi?.total_time || "PT0S")
      };
    } else {
      const lessonStatus = cmi?.core?.lesson_status || "not attempted";
      return {
        completion: this.mapLessonStatusToCompletion(lessonStatus),
        success: this.mapLessonStatusToSuccess(lessonStatus),
        score: this.parseScore(cmi?.core?.score?.raw),
        scaledScore: null,
        location: cmi?.core?.lesson_location || "",
        timeSpent: this.parseTime12(cmi?.core?.total_time || "0000:00:00.00")
      };
    }
  }
  parseScore(value) {
    const score = parseFloat(value ?? "");
    return Number.isFinite(score) ? score : null;
  }
  mapLessonStatusToCompletion(status) {
    const map = {
      "not attempted": "not attempted",
      incomplete: "incomplete",
      completed: "completed",
      passed: "completed",
      failed: "completed",
      browsed: "incomplete"
    };
    return map[status] || "unknown";
  }
  mapLessonStatusToSuccess(status) {
    if (status === "passed") return "passed";
    if (status === "failed") return "failed";
    return "unknown";
  }
  calculateCourseProgress() {
    const scos = this.config.scoDefinitions || [];
    return {
      completionPct: 0,
      avgScore: null,
      totalTime: 0,
      overallStatus: "not attempted",
      completedCount: 0,
      totalCount: scos.length
    };
  }
  parseTime12(time) {
    const match = time.match(/^(\d{2,4}):(\d{2}):(\d{2})(?:\.(\d{1,2}))?$/);
    if (!match) return 0;
    const [, h = "0", m = "0", s = "0", cs = "0"] = match;
    return parseInt(h, 10) * 3600 + parseInt(m, 10) * 60 + parseInt(s, 10) + parseInt(cs, 10) / 100;
  }
  parseTime2004(duration) {
    const match = duration.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/);
    if (!match) return 0;
    const [, d = 0, h = 0, m = 0, s = 0] = match;
    return +d * 86400 + +h * 3600 + +m * 60 + +s;
  }
  // ---------------------------------------------------------------------------
  // Cleanup
  // ---------------------------------------------------------------------------
  /**
   * Remove all event listeners. Call when destroying the player.
   */
  destroy() {
    for (const cleanup of this.cleanupFns) {
      cleanup();
    }
    this.cleanupFns = [];
  }
}

exports.PlayerEventAdapter = PlayerEventAdapter;
exports.default = PlayerEventAdapter;
//# sourceMappingURL=PlayerEventAdapter.cjs.map
