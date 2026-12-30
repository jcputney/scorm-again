'use strict';

const DEFAULT_ROLLUP_OPTIONS = {
  scoreMethod: "average",
  completionMethod: "all",
  statusMethod: "all_passed",
  completedStatuses: ["passed", "completed", "failed"]
};

function parseScormTime(timeString) {
  if (!timeString || timeString === "") {
    return 0;
  }
  const parts = timeString.split(":");
  if (parts.length < 2) {
    return 0;
  }
  let hours = 0;
  let minutes = 0;
  let seconds = 0;
  if (parts.length === 3) {
    hours = parseInt(parts[0] ?? "", 10) || 0;
    minutes = parseInt(parts[1] ?? "", 10) || 0;
    seconds = parseFloat(parts[2] ?? "") || 0;
  } else if (parts.length === 2) {
    minutes = parseInt(parts[0] ?? "", 10) || 0;
    seconds = parseFloat(parts[1] ?? "") || 0;
  }
  return hours * 3600 + minutes * 60 + seconds;
}
function formatScormTime(totalSeconds) {
  if (!totalSeconds || totalSeconds < 0) {
    return "0000:00:00.00";
  }
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds % 3600 / 60);
  const seconds = totalSeconds % 60;
  const hoursStr = hours.toString().padStart(4, "0");
  const minutesStr = minutes.toString().padStart(2, "0");
  const secondsStr = seconds.toFixed(2).padStart(5, "0");
  return `${hoursStr}:${minutesStr}:${secondsStr}`;
}
function addScormTime(time1, time2) {
  const seconds1 = parseScormTime(time1);
  const seconds2 = parseScormTime(time2);
  return formatScormTime(seconds1 + seconds2);
}
function compareScormTime(time1, time2) {
  return parseScormTime(time1) - parseScormTime(time2);
}
function hasExceededTimeLimit(currentTime, maxTime) {
  return compareScormTime(currentTime, maxTime) >= 0;
}
function formatHumanReadable(totalSeconds) {
  if (!totalSeconds || totalSeconds < 0) {
    return "0s";
  }
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds % 3600 / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const parts = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`);
  return parts.join(" ");
}
function scormTimeToHumanReadable(timeString) {
  return formatHumanReadable(parseScormTime(timeString));
}

class ScoStateTracker {
  _states = /* @__PURE__ */ new Map();
  _listeners = /* @__PURE__ */ new Set();
  /**
   * Create a new state tracker
   * @param initialStates Optional initial states to populate
   */
  constructor(initialStates) {
    if (initialStates) {
      for (const state of initialStates) {
        this._states.set(state.id, { ...state });
      }
    }
  }
  /**
   * Initialize or register a SCO with default state
   */
  initializeSco(id, title, masteryScore) {
    if (!this._states.has(id)) {
      this._states.set(id, this._createDefaultState(id, title, masteryScore));
    }
  }
  /**
   * Get the state of a specific SCO
   */
  getScoState(scoId) {
    const state = this._states.get(scoId);
    return state ? { ...state } : void 0;
  }
  /**
   * Get all SCO states
   */
  getAllStates() {
    return Array.from(this._states.values()).map((s) => ({ ...s }));
  }
  /**
   * Update SCO state from CMI data (typically called after LMSCommit)
   *
   * @param scoId The SCO being updated
   * @param cmiData The CMI data object from the API
   */
  updateFromCmiData(scoId, cmiData) {
    let state = this._states.get(scoId);
    const previousState = state ? { ...state } : null;
    if (!state) {
      state = this._createDefaultState(scoId, scoId);
      this._states.set(scoId, state);
    }
    const changedFields = [];
    if (cmiData.core?.lesson_status) {
      const newStatus = this._normalizeStatus(cmiData.core.lesson_status);
      if (newStatus !== state.lessonStatus) {
        state.lessonStatus = newStatus;
        changedFields.push("lessonStatus");
      }
    }
    const scoreChanged = this._updateScore(state, cmiData);
    if (scoreChanged) {
      changedFields.push("score");
    }
    if (cmiData.core?.session_time) {
      if (cmiData.core.session_time !== state.sessionTime) {
        state.sessionTime = cmiData.core.session_time;
        changedFields.push("sessionTime");
        const newTotal = addScormTime(state.totalTime, cmiData.core.session_time);
        if (newTotal !== state.totalTime) {
          state.totalTime = newTotal;
          changedFields.push("totalTime");
        }
      }
    }
    if (cmiData.core?.exit !== void 0) {
      const exit = cmiData.core.exit || "";
      if (exit !== state.exitAction) {
        state.exitAction = exit;
        changedFields.push("exitAction");
      }
    }
    if (cmiData.suspend_data !== void 0) {
      if (cmiData.suspend_data !== state.suspendData) {
        state.suspendData = cmiData.suspend_data;
        changedFields.push("suspendData");
      }
    }
    if (cmiData.core?.lesson_location !== void 0) {
      if (cmiData.core.lesson_location !== state.lessonLocation) {
        state.lessonLocation = cmiData.core.lesson_location;
        changedFields.push("lessonLocation");
      }
    }
    state.lastAccessTime = /* @__PURE__ */ new Date();
    if (!state.hasBeenLaunched) {
      state.hasBeenLaunched = true;
      state.firstLaunchTime = /* @__PURE__ */ new Date();
      changedFields.push("hasBeenLaunched", "firstLaunchTime");
    }
    if (changedFields.length > 0) {
      this._emitChange({
        scoId,
        previousState,
        currentState: { ...state },
        changedFields
      });
    }
  }
  /**
   * Mark a SCO as launched (call when SCO is actually launched)
   */
  markLaunched(scoId) {
    const state = this._states.get(scoId);
    if (state) {
      const previousState = { ...state };
      const changedFields = [];
      state.attemptCount++;
      changedFields.push("attemptCount");
      if (!state.hasBeenLaunched) {
        state.hasBeenLaunched = true;
        state.firstLaunchTime = /* @__PURE__ */ new Date();
        changedFields.push("hasBeenLaunched", "firstLaunchTime");
      }
      state.lastAccessTime = /* @__PURE__ */ new Date();
      changedFields.push("lastAccessTime");
      state.sessionTime = "0000:00:00.00";
      this._emitChange({
        scoId,
        previousState,
        currentState: { ...state },
        changedFields
      });
    }
  }
  /**
   * Check if a SCO is completed (passed, completed, or failed)
   */
  isCompleted(scoId) {
    const state = this._states.get(scoId);
    if (!state) return false;
    return ["passed", "completed", "failed"].includes(state.lessonStatus);
  }
  /**
   * Check if a SCO is passed
   */
  isPassed(scoId) {
    const state = this._states.get(scoId);
    return state?.lessonStatus === "passed";
  }
  /**
   * Check if a SCO is failed
   */
  isFailed(scoId) {
    const state = this._states.get(scoId);
    return state?.lessonStatus === "failed";
  }
  /**
   * Check if a SCO has been attempted (launched at least once)
   */
  hasBeenAttempted(scoId) {
    const state = this._states.get(scoId);
    return state?.hasBeenLaunched ?? false;
  }
  /**
   * Get normalized score (0-1) for a SCO
   */
  getNormalizedScore(scoId) {
    const state = this._states.get(scoId);
    return state?.score.scaled;
  }
  /**
   * Add a listener for state changes
   */
  onStateChange(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }
  /**
   * Export all states for persistence
   */
  exportState() {
    return this.getAllStates();
  }
  /**
   * Import states from persisted data
   */
  importState(states) {
    this._states.clear();
    for (const state of states) {
      this._states.set(state.id, {
        ...state,
        // Restore dates from serialization
        firstLaunchTime: state.firstLaunchTime ? new Date(state.firstLaunchTime) : void 0,
        lastAccessTime: state.lastAccessTime ? new Date(state.lastAccessTime) : void 0
      });
    }
  }
  /**
   * Clear all tracked states
   */
  clear() {
    this._states.clear();
  }
  // Private helpers
  _createDefaultState(id, title, masteryScore) {
    return {
      id,
      title,
      lessonStatus: "not attempted",
      score: {},
      totalTime: "0000:00:00.00",
      sessionTime: "0000:00:00.00",
      masteryScore,
      exitAction: "",
      suspendData: "",
      lessonLocation: "",
      attemptCount: 0,
      hasBeenLaunched: false
    };
  }
  _normalizeStatus(status) {
    const normalized = status.toLowerCase().trim();
    const validStatuses = [
      "passed",
      "completed",
      "failed",
      "incomplete",
      "browsed",
      "not attempted"
    ];
    return validStatuses.includes(normalized) ? normalized : "not attempted";
  }
  _updateScore(state, cmiData) {
    let changed = false;
    const score = state.score;
    if (cmiData.core?.score?.raw !== void 0) {
      const raw = parseFloat(String(cmiData.core.score.raw));
      if (!isNaN(raw) && raw !== score.raw) {
        score.raw = raw;
        changed = true;
      }
    }
    if (cmiData.core?.score?.min !== void 0) {
      const min = parseFloat(String(cmiData.core.score.min));
      if (!isNaN(min) && min !== score.min) {
        score.min = min;
        changed = true;
      }
    }
    if (cmiData.core?.score?.max !== void 0) {
      const max = parseFloat(String(cmiData.core.score.max));
      if (!isNaN(max) && max !== score.max) {
        score.max = max;
        changed = true;
      }
    }
    if (score.raw !== void 0) {
      const min = score.min ?? 0;
      const max = score.max ?? 100;
      if (max > min) {
        score.scaled = (score.raw - min) / (max - min);
      }
    }
    return changed;
  }
  _emitChange(event) {
    for (const listener of Array.from(this._listeners)) {
      try {
        listener(event);
      } catch (e) {
        console.error("Error in state change listener:", e);
      }
    }
  }
}

class Scorm12Sequencer {
  _scoList;
  _stateTracker;
  _scoById;
  _availabilityFilter;
  /**
   * Create a new sequencer
   *
   * @param scoList List of SCO definitions in sequence order
   * @param stateTracker State tracker instance
   * @param availabilityFilter Optional filter for SCO availability (e.g., for prerequisites)
   */
  constructor(scoList, stateTracker, availabilityFilter) {
    this._scoList = [...scoList].sort((a, b) => a.sequenceIndex - b.sequenceIndex);
    this._stateTracker = stateTracker;
    this._scoById = new Map(this._scoList.map((sco) => [sco.id, sco]));
    this._availabilityFilter = availabilityFilter;
    for (const sco of this._scoList) {
      this._stateTracker.initializeSco(sco.id, sco.title, sco.masteryScore);
    }
  }
  /**
   * Set or update the availability filter
   * Use this to integrate your LMS's prerequisite system
   *
   * @example
   * ```typescript
   * sequencer.setAvailabilityFilter((sco, tracker) => {
   *   return myLms.checkPrerequisites(sco.id);
   * });
   * ```
   */
  setAvailabilityFilter(filter) {
    this._availabilityFilter = filter;
  }
  /**
   * Get the next SCO in sequence after the given SCO
   *
   * @param currentScoId Current SCO ID (or null for first)
   * @returns Next SCO definition or null if at end
   */
  getNextSco(currentScoId) {
    if (!currentScoId) {
      return this._getFirstAvailableSco();
    }
    const currentIndex = this._scoList.findIndex((sco) => sco.id === currentScoId);
    if (currentIndex === -1) {
      return null;
    }
    for (let i = currentIndex + 1; i < this._scoList.length; i++) {
      const sco = this._scoList[i];
      if (sco && this._isAvailable(sco)) {
        return sco;
      }
    }
    return null;
  }
  /**
   * Get the previous SCO in sequence before the given SCO
   *
   * @param currentScoId Current SCO ID
   * @returns Previous SCO definition or null if at beginning
   */
  getPreviousSco(currentScoId) {
    const currentIndex = this._scoList.findIndex((sco) => sco.id === currentScoId);
    if (currentIndex <= 0) {
      return null;
    }
    for (let i = currentIndex - 1; i >= 0; i--) {
      const sco = this._scoList[i];
      if (sco && this._isAvailable(sco)) {
        return sco;
      }
    }
    return null;
  }
  /**
   * Get a SCO by ID
   */
  getSco(scoId) {
    return this._scoById.get(scoId);
  }
  /**
   * Get all SCO definitions
   */
  getAllScos() {
    return [...this._scoList];
  }
  /**
   * Get all currently available SCOs (passing availability filter)
   */
  getAvailableScos() {
    return this._scoList.filter((sco) => this._isAvailable(sco));
  }
  /**
   * Get all SCOs that have not been completed
   */
  getIncompleteScos() {
    return this._scoList.filter((sco) => !this._stateTracker.isCompleted(sco.id));
  }
  /**
   * Check if there is a next SCO available
   */
  hasNext(currentScoId) {
    return this.getNextSco(currentScoId) !== null;
  }
  /**
   * Check if there is a previous SCO available
   */
  hasPrevious(currentScoId) {
    return this.getPreviousSco(currentScoId) !== null;
  }
  /**
   * Check if a specific SCO is available for navigation
   */
  isScoAvailable(scoId) {
    const sco = this._scoById.get(scoId);
    return sco ? this._isAvailable(sco) : false;
  }
  /**
   * Process an exit action from a SCO and get navigation suggestion
   *
   * @param scoId The SCO that just exited
   * @param exitValue The cmi.core.exit value from the SCO
   * @returns Navigation suggestion for the LMS
   */
  processExitAction(scoId, exitValue) {
    const sco = this._scoById.get(scoId);
    const state = this._stateTracker.getScoState(scoId);
    if (!sco || !state) {
      return {
        action: "exit",
        reason: "Unknown SCO"
      };
    }
    switch (exitValue) {
      case "suspend":
        return {
          action: "suspend",
          targetScoId: scoId,
          reason: "SCO requested suspend - learner can resume later"
        };
      case "logout":
        return {
          action: "exit",
          reason: "SCO requested logout - end session"
        };
      case "time-out":
        return this._handleTimeOut(sco, state.lessonStatus);
      case "":
      // Normal exit
      default:
        return this._handleNormalExit(sco, state.lessonStatus);
    }
  }
  /**
   * Get the first SCO that should be launched when course starts
   */
  getStartingSco() {
    for (const sco of this._scoList) {
      const state = this._stateTracker.getScoState(sco.id);
      if (state?.exitAction === "suspend" && state.lessonStatus === "incomplete") {
        if (this._isAvailable(sco)) {
          return sco;
        }
      }
    }
    return this._getFirstIncompleteSco() ?? this._getFirstAvailableSco();
  }
  /**
   * Get progress information
   */
  getProgress() {
    const completed = this._scoList.filter((sco) => this._stateTracker.isCompleted(sco.id)).length;
    return {
      completed,
      total: this._scoList.length,
      percentage: this._scoList.length > 0 ? Math.round(completed / this._scoList.length * 100) : 0,
      currentIndex: -1
      // LMS should track current SCO
    };
  }
  // Private helpers
  _isAvailable(sco) {
    if (this._availabilityFilter) {
      return this._availabilityFilter(sco, this._stateTracker);
    }
    return true;
  }
  _getFirstAvailableSco() {
    for (const sco of this._scoList) {
      if (this._isAvailable(sco)) {
        return sco;
      }
    }
    return null;
  }
  _getFirstIncompleteSco() {
    for (const sco of this._scoList) {
      if (!this._stateTracker.isCompleted(sco.id) && this._isAvailable(sco)) {
        return sco;
      }
    }
    return null;
  }
  _handleNormalExit(sco, status) {
    if (status === "failed") {
      return {
        action: "retry",
        targetScoId: sco.id,
        reason: "SCO failed - consider allowing retry"
      };
    }
    if (status === "completed" || status === "passed") {
      const nextSco = this.getNextSco(sco.id);
      if (nextSco) {
        return {
          action: "continue",
          targetScoId: nextSco.id,
          reason: "SCO completed - proceed to next"
        };
      } else {
        return {
          action: "exit",
          reason: "Course complete - no more SCOs"
        };
      }
    }
    return {
      action: "exit",
      reason: "SCO exited normally while incomplete"
    };
  }
  _handleTimeOut(sco, status) {
    const action = sco.timeLimitAction ?? "continue,message";
    if (action.startsWith("exit")) {
      if (status === "completed" || status === "passed") {
        const nextSco = this.getNextSco(sco.id);
        if (nextSco) {
          return {
            action: "continue",
            targetScoId: nextSco.id,
            reason: "Time limit exceeded, moving to next SCO"
          };
        }
      }
      return {
        action: "exit",
        reason: "Time limit exceeded - exit course"
      };
    }
    return {
      action: "continue",
      targetScoId: sco.id,
      reason: "Time limit exceeded but continue allowed"
    };
  }
}

class CourseRollupCalculator {
  _stateTracker;
  _options;
  /**
   * Create a new rollup calculator
   *
   * @param stateTracker The state tracker containing SCO states
   * @param options Rollup calculation options
   */
  constructor(stateTracker, options = {}) {
    this._stateTracker = stateTracker;
    this._options = { ...DEFAULT_ROLLUP_OPTIONS, ...options };
  }
  /**
   * Update rollup options
   */
  setOptions(options) {
    this._options = { ...this._options, ...options };
  }
  /**
   * Calculate course rollup from current SCO states
   */
  calculate() {
    const states = this._stateTracker.getAllStates();
    if (states.length === 0) {
      return {
        completionPercentage: 0,
        status: "not attempted",
        totalTime: "0000:00:00.00",
        completedCount: 0,
        totalCount: 0,
        scoResults: []
      };
    }
    const completedStatuses = this._options.completedStatuses ?? ["passed", "completed", "failed"];
    const completedScos = states.filter((s) => completedStatuses.includes(s.lessonStatus));
    const completedCount = completedScos.length;
    const completionPercentage = Math.round(completedCount / states.length * 100);
    const score = this._calculateScore(states);
    const totalTime = this._calculateTotalTime(states);
    const status = this._determineStatus(states, score);
    const scoResults = states.map((state) => ({
      id: state.id,
      title: state.title,
      status: state.lessonStatus,
      score: state.score.raw !== void 0 ? state.score.raw : state.score.scaled !== void 0 ? state.score.scaled * 100 : void 0,
      contributedToCompletion: completedStatuses.includes(state.lessonStatus)
    }));
    return {
      score,
      completionPercentage,
      status,
      totalTime,
      completedCount,
      totalCount: states.length,
      scoResults
    };
  }
  /**
   * Calculate just the course score
   */
  calculateScore() {
    return this._calculateScore(this._stateTracker.getAllStates());
  }
  /**
   * Calculate just the completion percentage
   */
  calculateCompletionPercentage() {
    const states = this._stateTracker.getAllStates();
    if (states.length === 0) return 0;
    const completedStatuses = this._options.completedStatuses ?? ["passed", "completed", "failed"];
    const completedCount = states.filter((s) => completedStatuses.includes(s.lessonStatus)).length;
    return Math.round(completedCount / states.length * 100);
  }
  /**
   * Check if course is complete based on completion method
   */
  isCourseComplete() {
    const states = this._stateTracker.getAllStates();
    if (states.length === 0) return false;
    const completedStatuses = this._options.completedStatuses ?? ["passed", "completed", "failed"];
    const completedCount = states.filter((s) => completedStatuses.includes(s.lessonStatus)).length;
    switch (this._options.completionMethod) {
      case "all":
        return completedCount === states.length;
      case "any":
        return completedCount > 0;
      case "percentage": {
        const threshold = this._options.completionThreshold ?? 100;
        return completedCount / states.length * 100 >= threshold;
      }
      default:
        return completedCount === states.length;
    }
  }
  /**
   * Check if course is passed based on status method
   */
  isCoursePassed() {
    const states = this._stateTracker.getAllStates();
    if (states.length === 0) return false;
    switch (this._options.statusMethod) {
      case "all_passed":
        return states.every((s) => s.lessonStatus === "passed");
      case "any_passed":
        return states.some((s) => s.lessonStatus === "passed");
      case "score_threshold": {
        const score = this._calculateScore(states);
        const threshold = this._options.passingScore ?? 80;
        return score !== void 0 && score >= threshold;
      }
      case "completion_only":
        return this.isCourseComplete();
      default:
        return states.every((s) => s.lessonStatus === "passed");
    }
  }
  // Private calculation methods
  _calculateScore(states) {
    const scosWithScores = states.filter(
      (s) => s.score.scaled !== void 0 || s.score.raw !== void 0
    );
    if (scosWithScores.length === 0) {
      return void 0;
    }
    const normalizedScores = scosWithScores.map((s) => {
      if (s.score.scaled !== void 0) {
        return { id: s.id, score: s.score.scaled * 100 };
      }
      const min = s.score.min ?? 0;
      const max = s.score.max ?? 100;
      const raw = s.score.raw ?? 0;
      if (max === min) return { id: s.id, score: 0 };
      return { id: s.id, score: (raw - min) / (max - min) * 100 };
    });
    switch (this._options.scoreMethod) {
      case "average":
        return normalizedScores.reduce((sum, s) => sum + s.score, 0) / normalizedScores.length;
      case "weighted": {
        const weights = this._options.weights ?? /* @__PURE__ */ new Map();
        let totalWeight = 0;
        let weightedSum = 0;
        for (const { id, score } of normalizedScores) {
          const weight = weights.get(id) ?? 1;
          totalWeight += weight;
          weightedSum += score * weight;
        }
        return totalWeight > 0 ? weightedSum / totalWeight : void 0;
      }
      case "highest":
        return Math.max(...normalizedScores.map((s) => s.score));
      case "lowest":
        return Math.min(...normalizedScores.map((s) => s.score));
      case "sum":
        return Math.min(
          100,
          normalizedScores.reduce((sum, s) => sum + s.score, 0)
        );
      case "last": {
        const lastCompleted = states.filter(
          (s) => (s.score.scaled !== void 0 || s.score.raw !== void 0) && s.lastAccessTime
        ).sort(
          (a, b) => (b.lastAccessTime?.getTime() ?? 0) - (a.lastAccessTime?.getTime() ?? 0)
        )[0];
        if (lastCompleted) {
          const found = normalizedScores.find((s) => s.id === lastCompleted.id);
          return found?.score;
        }
        return void 0;
      }
      default:
        return normalizedScores.reduce((sum, s) => sum + s.score, 0) / normalizedScores.length;
    }
  }
  _calculateTotalTime(states) {
    let totalTime = "0000:00:00.00";
    for (const state of states) {
      if (state.totalTime && state.totalTime !== "0000:00:00.00") {
        totalTime = addScormTime(totalTime, state.totalTime);
      }
    }
    return totalTime;
  }
  _determineStatus(states, score) {
    if (states.length === 0) {
      return "not attempted";
    }
    const anyAttempted = states.some(
      (s) => s.lessonStatus !== "not attempted" && s.hasBeenLaunched
    );
    if (!anyAttempted) {
      return "not attempted";
    }
    const anyFailed = states.some((s) => s.lessonStatus === "failed");
    const isComplete = this.isCourseComplete();
    switch (this._options.statusMethod) {
      case "all_passed":
        if (states.every((s) => s.lessonStatus === "passed")) {
          return "passed";
        }
        if (anyFailed) {
          return "failed";
        }
        return isComplete ? "completed" : "incomplete";
      case "any_passed":
        if (states.some((s) => s.lessonStatus === "passed")) {
          return "passed";
        }
        if (anyFailed && !states.some((s) => s.lessonStatus === "incomplete")) {
          return "failed";
        }
        return isComplete ? "completed" : "incomplete";
      case "score_threshold": {
        const threshold = this._options.passingScore ?? 80;
        if (score !== void 0) {
          if (score >= threshold) {
            return "passed";
          }
          if (isComplete) {
            return "failed";
          }
        }
        return isComplete ? "completed" : "incomplete";
      }
      case "completion_only":
        return isComplete ? "completed" : "incomplete";
      default:
        if (isComplete) {
          return states.every((s) => s.lessonStatus === "passed") ? "passed" : anyFailed ? "failed" : "completed";
        }
        return "incomplete";
    }
  }
}

exports.CourseRollupCalculator = CourseRollupCalculator;
exports.DEFAULT_ROLLUP_OPTIONS = DEFAULT_ROLLUP_OPTIONS;
exports.ScoStateTracker = ScoStateTracker;
exports.Scorm12Sequencer = Scorm12Sequencer;
exports.addScormTime = addScormTime;
exports.compareScormTime = compareScormTime;
exports.formatHumanReadable = formatHumanReadable;
exports.formatScormTime = formatScormTime;
exports.hasExceededTimeLimit = hasExceededTimeLimit;
exports.parseScormTime = parseScormTime;
exports.scormTimeToHumanReadable = scormTimeToHumanReadable;
//# sourceMappingURL=scorm12-lms-helpers.cjs.map
