import { BaseRootCMI } from "../common/base_cmi";
import { Scorm12ValidationError } from "../../exceptions/scorm12_exceptions";
import { check12ValidFormat } from "./validation";
import { CMICore } from "./core";
import { CMIObjectives } from "./objectives";
import { CMIStudentData } from "./student_data";
import { CMIStudentPreference } from "./student_preference";
import { CMIInteractions } from "./interactions";
import { scorm12_constants, scorm12_errors, scorm12_regex } from "../../constants";

/**
 * Class representing the cmi object for SCORM 1.2
 *
 * Per SCORM 1.2 RTE Section 3.4:
 * - Core data model for tracking learner progress
 * - Contains core (session data), objectives, student_data, student_preference, interactions
 * - All elements accessible via GetValue/SetValue API
 * - Data persistence managed by LMS between sessions
 *
 * @extends BaseRootCMI
 */
export class CMI extends BaseRootCMI {
  private readonly __children: string = "";
  private __version: string = "3.4";
  private _launch_data: string = "";
  private _comments: string = "";
  private _comments_from_lms: string = "";

  /**
   * Constructor for the SCORM 1.2 cmi object
   * @param {string} cmi_children
   * @param {(CMIStudentData)} student_data
   * @param {boolean} initialized
   */
  constructor(cmi_children?: string, student_data?: CMIStudentData, initialized?: boolean) {
    super("cmi");
    if (initialized) this.initialize();
    this.__children = cmi_children ? cmi_children : scorm12_constants.cmi_children;
    this.core = new CMICore();
    this.objectives = new CMIObjectives();
    this.student_data = student_data ? student_data : new CMIStudentData();
    this.student_preference = new CMIStudentPreference();
    this.interactions = new CMIInteractions();
  }

  public core: CMICore;
  public objectives: CMIObjectives;
  public student_data: CMIStudentData;
  public student_preference: CMIStudentPreference;
  public interactions: CMIInteractions;

  /**
   * Called when the API has been reset
   *
   * CMI-03: Uses consistent ?.reset() pattern for all child objects.
   * Objectives and interactions use reset(true) to clear arrays completely.
   */
  reset(): void {
    this._initialized = false;
    this._start_time = undefined;

    this._launch_data = "";
    this._comments = "";
    this.core?.reset();
    this.objectives?.reset(true);
    this.interactions?.reset(true);
    this.student_data?.reset();
    this.student_preference?.reset();
  }

  /**
   * Called when the API has been initialized after the CMI has been created
   */
  override initialize() {
    super.initialize();
    this.core?.initialize();
    this.objectives?.initialize();
    this.student_data?.initialize();
    this.student_preference?.initialize();
    this.interactions?.initialize();
  }

  /**
   * toJSON for cmi
   *
   * @return {
   *    {
   *      suspend_data: string,
   *      launch_data: string,
   *      comments: string,
   *      comments_from_lms: string,
   *      core: CMICore,
   *      objectives: CMIObjectives,
   *      student_data: CMIStudentData,
   *      student_preference: CMIStudentPreference,
   *      interactions: CMIInteractions
   *    }
   *  }
   */
  toJSON(): {
    suspend_data: string;
    launch_data: string;
    comments: string;
    comments_from_lms: string;
    core: CMICore;
    objectives: CMIObjectives;
    student_data: CMIStudentData;
    student_preference: CMIStudentPreference;
    interactions: CMIInteractions;
  } {
    this.jsonString = true;
    const result = {
      suspend_data: this.suspend_data,
      launch_data: this.launch_data,
      comments: this.comments,
      comments_from_lms: this.comments_from_lms,
      core: this.core,
      objectives: this.objectives,
      student_data: this.student_data,
      student_preference: this.student_preference,
      interactions: this.interactions,
    };
    this.jsonString = false;
    return result;
  }

  /**
   * Getter for __version
   * @return {string}
   */
  get _version(): string {
    return this.__version;
  }

  /**
   * Setter for __version. Just throws an error.
   * @param {string} _version
   */
  set _version(_version: string) {
    throw new Scorm12ValidationError(
      this._cmi_element + "._version",
      scorm12_errors.INVALID_SET_VALUE as number,
    );
  }

  /**
   * Getter for __children
   * @return {string}
   */
  get _children(): string {
    return this.__children;
  }

  /**
   * Setter for __version. Just throws an error.
   * @param {string} _children
   */
  set _children(_children: string) {
    throw new Scorm12ValidationError(
      this._cmi_element + "._children",
      scorm12_errors.INVALID_SET_VALUE as number,
    );
  }

  /**
   * Getter for _suspend_data
   * @return {string}
   */
  get suspend_data(): string {
    return this.core?.suspend_data;
  }

  /**
   * Setter for _suspend_data
   * @param {string} suspend_data
   */
  set suspend_data(suspend_data: string) {
    if (this.core) {
      this.core.suspend_data = suspend_data;
    }
  }

  /**
   * Getter for _launch_data
   * @return {string}
   */
  get launch_data(): string {
    return this._launch_data;
  }

  /**
   * Setter for _launch_data. Can only be called before initialization.
   *
   * SPEC COMPLIANCE NOTE:
   * The SCORM 1.2 specification defines launch_data as CMIString4096 (max 4096 chars).
   * This implementation intentionally omits length validation because:
   *
   * 1. launch_data is LMS-provided data, not SCO-provided - the LMS is responsible
   *    for ensuring valid data is provided to content
   * 2. This setter is only callable before API initialization (read-only to SCO)
   * 3. Real-world LMS systems may provide launch_data exceeding 4096 chars
   * 4. Rejecting oversized LMS data would break content with no recovery path
   *
   * Unlike cmi.suspend_data and cmi.comments (which SCOs write), launch_data
   * comes from the LMS manifest/configuration, so strict validation here would
   * penalize content for LMS decisions outside SCO control.
   *
   * @param {string} launch_data
   */
  set launch_data(launch_data: string) {
    if (this.initialized) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".launch_data",
        scorm12_errors.READ_ONLY_ELEMENT as number,
      );
    } else {
      this._launch_data = launch_data;
    }
  }

  /**
   * Getter for _comments
   * @return {string}
   */
  get comments(): string {
    return this._comments;
  }

  /**
   * Setter for _comments
   *
   * SCORM 1.2 RTE 3.4.2.6: once the SCO is running, each call appends to the existing
   * comments instead of overwriting them. Before initialization the LMS loads the stored
   * comments, and that replaces the value. The size limit applies to the combined text.
   *
   * @param {string} comments
   */
  set comments(comments: string) {
    // A missing value must reach the validation unchanged, not as the text "undefined".
    const appends = this.initialized && comments !== undefined;
    this.replaceComments(appends ? this._comments + comments : comments);
  }

  /**
   * Replaces the stored comments, also after initialization. An offline snapshot already
   * holds the combined text, so it must not be appended to the comments loaded by the LMS.
   *
   * @param {string} comments
   */
  replaceComments(comments: string): void {
    if (
      check12ValidFormat(
        this._cmi_element + ".comments",
        comments,
        scorm12_regex.CMIString4096,
        true,
      )
    ) {
      this._comments = comments;
    }
  }

  /**
   * Getter for _comments_from_lms
   * @return {string}
   */
  get comments_from_lms(): string {
    return this._comments_from_lms;
  }

  /**
   * Setter for _comments_from_lms. Can only be called before  initialization.
   * @param {string} comments_from_lms
   */
  set comments_from_lms(comments_from_lms: string) {
    if (this.initialized) {
      throw new Scorm12ValidationError(
        this._cmi_element + ".comments_from_lms",
        scorm12_errors.READ_ONLY_ELEMENT as number,
      );
    } else {
      this._comments_from_lms = comments_from_lms;
    }
  }

  /**
   * Adds the current session time to the existing total time.
   *
   * @return {string}
   */
  getCurrentTotalTime(): string {
    return this.core.getCurrentTotalTime(this.start_time);
  }
}
