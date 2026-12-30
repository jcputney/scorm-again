'use strict';

Object.defineProperty(exports, '__esModule', { value: true });

class CrossFrameCMICache {
  values = /* @__PURE__ */ new Map();
  localWrites = /* @__PURE__ */ new Map();
  countOrders = /* @__PURE__ */ new Map();
  constructor(initialValues) {
    for (const [key, value] of Object.entries(initialValues)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        this.values.set(key, String(value));
      }
    }
  }
  read(key) {
    return this.values.get(key) ?? "";
  }
  write(key, value) {
    if (isCount(key)) return;
    this.values.set(key, String(value));
    this.localWrites.set(key, Date.now());
  }
  applyRead(key, result, request) {
    this.merge(key, request, () => String(result));
  }
  applySnapshot(snapshot, request) {
    if (!snapshot || typeof snapshot !== "object") return;
    for (const [key, value] of Object.entries(snapshot)) {
      this.merge(key, request, () => value);
    }
  }
  merge(key, request, value) {
    if ((this.localWrites.get(key) ?? 0) < request.time) {
      if (isCount(key)) {
        if ((this.countOrders.get(key) ?? -1) > request.order) return;
        this.countOrders.set(key, request.order);
      }
      this.values.set(key, value());
      this.localWrites.delete(key);
    }
  }
  // Error strings and diagnostics share the original key space but are never local CMI writes.
  storeMessage(key, message) {
    this.values.set(key, message);
  }
  clear() {
    this.values.clear();
    this.localWrites.clear();
    this.countOrders.clear();
  }
}
function isCount(key) {
  return typeof key === "string" && key.startsWith("cmi.") && key.endsWith("._count");
}

const global_errors = {
  GENERAL: 101};

const SCORM_12_METHODS = /* @__PURE__ */ new Set([
  "LMSInitialize",
  "LMSFinish",
  "LMSGetValue",
  "LMSSetValue",
  "LMSCommit",
  "LMSGetLastError",
  "LMSGetErrorString",
  "LMSGetDiagnostic"
]);
const SCORM_2004_METHODS = /* @__PURE__ */ new Set([
  "Initialize",
  "Terminate",
  "GetValue",
  "SetValue",
  "Commit",
  "GetLastError",
  "GetErrorString",
  "GetDiagnostic"
]);
class CrossFrameAPI {
  _cache;
  // oxlint-disable-next-line no-unused-private-class-members -- The Proxy get trap reads target._lastError for GetLastError.
  _lastError = "0";
  _pending = /* @__PURE__ */ new Map();
  _counter = 0;
  _origin;
  _targetWindow;
  _timeout;
  _heartbeatInterval;
  _heartbeatTimeout;
  // oxlint-disable-next-line no-unused-private-class-members -- The Proxy get trap checks target._scormMethods before dispatch.
  _scormMethods;
  _destroyed = false;
  _connected = true;
  _lastHeartbeatResponse = Date.now();
  _heartbeatTimer;
  _eventListeners = /* @__PURE__ */ new Map();
  _boundOnMessage;
  /**
   * Type guard to validate MessageResponse structure
   */
  static _isValidMessageResponse(data) {
    if (typeof data !== "object" || data === null) return false;
    const resp = data;
    if (typeof resp.messageId !== "string" || resp.messageId.length === 0) return false;
    if (resp.error !== void 0) {
      if (typeof resp.error !== "object" || resp.error === null) return false;
      const err = resp.error;
      if (typeof err.message !== "string") return false;
      if (err.code !== void 0 && typeof err.code !== "string") return false;
    }
    if (resp.isHeartbeat !== void 0 && typeof resp.isHeartbeat !== "boolean") return false;
    return true;
  }
  /**
   * Validates that args is an array and sanitizes it for safe use
   */
  static _validateArgs(args) {
    if (!Array.isArray(args)) return false;
    return true;
  }
  _handler = {
    get: (target, prop, receiver) => {
      if (typeof prop !== "string" || prop in target) {
        const v = Reflect.get(target, prop, receiver);
        return typeof v === "function" ? v.bind(target) : v;
      }
      if (!target._scormMethods.has(prop)) return void 0;
      const methodName = prop;
      const isGet = methodName.endsWith("GetValue");
      const isSet = methodName.startsWith("LMSSet") || methodName.endsWith("SetValue");
      const isInit = methodName === "Initialize" || methodName === "LMSInitialize";
      const isFinish = methodName === "Terminate" || methodName === "LMSFinish";
      const isCommit = methodName === "Commit" || methodName === "LMSCommit";
      const isErrorString = methodName === "GetErrorString" || methodName === "LMSGetErrorString";
      const isDiagnostic = methodName === "GetDiagnostic" || methodName === "LMSGetDiagnostic";
      return (...args) => {
        if (!CrossFrameAPI._validateArgs(args)) {
          console.error(`CrossFrameAPI: Invalid arguments for ${methodName}`);
          return "";
        }
        if (isSet && args.length >= 2) {
          const key = args[0];
          const appends = methodName === "LMSSetValue" && key === "cmi.comments";
          target._cache.write(key, appends ? target._cache.read(key) + String(args[1]) : args[1]);
          target._lastError = "0";
        }
        const request = { time: Date.now(), order: target._counter };
        target._post(methodName, args).then((res) => {
          if (isGet && args.length >= 1) {
            target._cache.applyRead(args[0], res, request);
            target._lastError = "0";
          }
          if (isErrorString && args.length >= 1) {
            const code = String(args[0]);
            target._cache.storeMessage(`error_${code}`, String(res));
          }
          if (isDiagnostic && args.length >= 1) {
            const code = String(args[0]);
            target._cache.storeMessage(`diag_${code}`, String(res));
          }
          if (methodName === "GetLastError" || methodName === "LMSGetLastError") {
            target._lastError = String(res);
          }
        }).catch((err) => target._capture(methodName, err));
        if (isGet && args.length >= 1) {
          return target._cache.read(args[0]);
        }
        if (isErrorString && args.length >= 1) {
          const code = String(args[0]);
          return target._cache.read(`error_${code}`);
        }
        if (isDiagnostic && args.length >= 1) {
          const code = String(args[0]);
          return target._cache.read(`diag_${code}`);
        }
        if (isInit || isFinish || isCommit || isSet) {
          const result = "true";
          target._post("getFlattenedCMI", []).then((all) => {
            target._cache.applySnapshot(all, request);
            target._lastError = "0";
          }).catch((err) => target._capture("getFlattenedCMI", err));
          return result;
        }
        if (methodName === "GetLastError" || methodName === "LMSGetLastError") {
          return target._lastError;
        }
        return "";
      };
    }
  };
  /**
   * Creates a new CrossFrameAPI instance.
   * @param targetOrigin - Origin to send messages to. Default "*" sends to any origin.
   * @param targetWindow - Window to send messages to. Default is window.parent.
   * @param options - Configuration options
   */
  constructor(targetOrigin = "*", targetWindow = window.parent, options = {}) {
    this._origin = targetOrigin;
    this._targetWindow = targetWindow;
    this._timeout = options.timeout ?? 5e3;
    this._heartbeatInterval = options.heartbeatInterval ?? 3e4;
    this._heartbeatTimeout = options.heartbeatTimeout ?? 6e4;
    this._scormMethods = options.scormVersion === "1.2" ? SCORM_12_METHODS : options.scormVersion === "2004" ? SCORM_2004_METHODS : /* @__PURE__ */ new Set([...SCORM_12_METHODS, ...SCORM_2004_METHODS]);
    this._cache = new CrossFrameCMICache(options.initialValues ?? {});
    if (targetOrigin === "*") {
      console.warn(
        "CrossFrameAPI: Using wildcard origin ('*') allows any origin to receive messages. This is insecure for production use. Specify an explicit origin (e.g., 'https://lms.example.com') to restrict message recipients."
      );
    }
    this._boundOnMessage = this._onMessage.bind(this);
    window.addEventListener("message", this._boundOnMessage);
    this._startHeartbeat();
    return new Proxy(this, this._handler);
  }
  /**
   * Destroys this instance, removing event listeners and preventing further message processing.
   * Once destroyed, the instance cannot be reused.
   */
  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    window.removeEventListener("message", this._boundOnMessage);
    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = void 0;
    }
    for (const pending of Array.from(this._pending.values())) {
      clearTimeout(pending.timer);
      pending.reject(new Error("CrossFrameAPI destroyed"));
    }
    this._pending.clear();
    this._cache.clear();
    this._eventListeners.clear();
  }
  /**
   * Subscribes to a CrossFrame event.
   * @param event - Event type to listen for
   * @param callback - Function to call when event occurs
   */
  on(event, callback) {
    if (!this._eventListeners.has(event)) {
      this._eventListeners.set(event, /* @__PURE__ */ new Set());
    }
    this._eventListeners.get(event)?.add(callback);
  }
  /**
   * Unsubscribes from a CrossFrame event.
   * @param event - Event type to stop listening for
   * @param callback - Function to remove
   */
  off(event, callback) {
    this._eventListeners.get(event)?.delete(callback);
  }
  /**
   * Returns whether the connection to the LMS frame is currently active.
   */
  get connected() {
    return this._connected;
  }
  /**
   * Emits an event to all registered listeners.
   */
  _emit(event) {
    this._eventListeners.get(event.type)?.forEach((cb) => cb(event));
  }
  /**
   * Starts the heartbeat mechanism for connection detection.
   */
  _startHeartbeat() {
    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
    }
    this._heartbeatTimer = setInterval(() => {
      if (this._destroyed) return;
      const timeSinceLastResponse = Date.now() - this._lastHeartbeatResponse;
      if (timeSinceLastResponse > this._heartbeatTimeout && this._connected) {
        this._connected = false;
        this._emit({ type: "connectionLost" });
      }
      this._sendHeartbeat();
    }, this._heartbeatInterval);
  }
  /**
   * Sends a heartbeat ping to the LMS frame.
   */
  _sendHeartbeat() {
    const messageId = `hb-${Date.now()}-${this._counter++}`;
    const msg = {
      messageId,
      method: "__heartbeat__",
      params: [],
      isHeartbeat: true
    };
    this._targetWindow.postMessage(msg, this._origin);
  }
  /**
   * Send a message to the LMS frame and return a promise for its response.
   */
  // oxlint-disable-next-line no-unused-private-class-members -- The Proxy get trap calls target._post for SCORM requests.
  _post(method, params) {
    if (this._destroyed) {
      return Promise.reject(new Error("CrossFrameAPI destroyed"));
    }
    const messageId = `cfapi-${Date.now()}-${this._counter++}`;
    const requestTime = Date.now();
    const safeParams = params.map((p) => {
      if (typeof p === "function") {
        console.warn("Dropping function param when posting SCORM call:", method);
        return void 0;
      }
      return p;
    });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this._pending.has(messageId)) {
          this._pending.delete(messageId);
          reject(new Error(`Timeout calling ${method}`));
        }
      }, this._timeout);
      this._pending.set(messageId, { resolve, reject, timer, requestTime, method });
      const msg = { messageId, method, params: safeParams };
      this._targetWindow.postMessage(msg, this._origin);
    });
  }
  /**
   * Handle incoming postMessage responses from the LMS frame.
   */
  _onMessage(ev) {
    if (this._destroyed) return;
    if (this._origin !== "*" && ev.origin !== this._origin) {
      return;
    }
    if (ev.source && ev.source !== this._targetWindow) {
      return;
    }
    if (!CrossFrameAPI._isValidMessageResponse(ev.data)) return;
    const data = ev.data;
    if (data.isHeartbeat) {
      this._lastHeartbeatResponse = Date.now();
      if (!this._connected) {
        this._connected = true;
        this._emit({ type: "connectionRestored" });
      }
      return;
    }
    const pending = this._pending.get(data.messageId);
    if (!pending) return;
    clearTimeout(pending.timer);
    this._pending.delete(data.messageId);
    if (data.error) {
      if (data.error.message === "Rate limit exceeded") {
        this._emit({ type: "rateLimited", method: pending.method });
      }
      pending.reject(data.error);
    } else {
      pending.resolve(data.result);
    }
  }
  /**
   * Capture and cache SCORM errors.
   */
  // oxlint-disable-next-line no-unused-private-class-members -- The Proxy get trap calls target._capture on rejected requests.
  _capture(method, err) {
    let errorMessage = "Unknown error";
    let explicitCode;
    if (err instanceof Error) {
      errorMessage = err.message;
    } else if (typeof err === "object" && err !== null && "message" in err) {
      errorMessage = String(err.message);
    }
    if (typeof err === "object" && err !== null && "code" in err && typeof err.code === "string" && /^\d{3}$/.test(err.code)) {
      explicitCode = err.code;
    }
    console.error(`CrossFrameAPI ${method} error:`, err);
    const match = /(?:error code|code)?\s*(\d{3})\b/i.exec(errorMessage);
    const code = explicitCode ?? match?.[1] ?? String(global_errors.GENERAL);
    this._lastError = code;
    this._cache.storeMessage(`error_${code}`, errorMessage);
  }
}

exports.CrossFrameAPI = CrossFrameAPI;
exports.default = CrossFrameAPI;
//# sourceMappingURL=cross-frame-api.cjs.map
