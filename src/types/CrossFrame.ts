/**
 * Configuration options for CrossFrameAPI (client-side)
 */
export interface CrossFrameAPIOptions {
  /** Timeout for postMessage requests in milliseconds. Default: 5000 */
  timeout?: number;
  /** Interval between heartbeat pings in milliseconds. Default: 30000 */
  heartbeatInterval?: number;
  /** Time without heartbeat response before marking connection as lost. Default: 60000 */
  heartbeatTimeout?: number;
  /** Flattened CMI snapshot for synchronous reads before the LMS responds. Scalar values are converted to strings. */
  initialValues?: Readonly<Record<string, unknown>>;
  /**
   * Limits which SCORM method names the proxy exposes. When unset, both SCORM 1.2
   * and SCORM 2004 names are exposed so one instance can serve as both
   * `window.API` and `window.API_1484_11`.
   */
  scormVersion?: "1.2" | "2004";
}

/**
 * Configuration options for CrossFrameLMS (server-side)
 */
export interface CrossFrameLMSOptions {
  /** Maximum requests per second before rate limiting. Default: 100 */
  rateLimit?: number;
}

/**
 * Events emitted by CrossFrameAPI for connection status changes
 */
export type CrossFrameEvent =
  | { type: "connectionLost" }
  | { type: "connectionRestored" }
  | { type: "rateLimited"; method: string };

/**
 * Callback type for CrossFrame event listeners
 */
export type CrossFrameEventCallback = (event: CrossFrameEvent) => void;

/**
 * Type for the message data sent from client to server
 */
export type MessageData = {
  messageId: string;
  method: string;
  params: unknown[];
  /** Marks this message as a heartbeat ping */
  isHeartbeat?: boolean;
};

/**
 * Type for the message response sent from server to client
 */
export type MessageResponse = {
  messageId: string;
  result?: unknown;
  error?: {
    message: string;
    /** SCORM error code if applicable */
    code?: string;
    // Note: stack trace intentionally omitted for security
  };
  /** Marks this message as a heartbeat response */
  isHeartbeat?: boolean;
};
