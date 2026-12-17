import { BaseCMI } from "./base_cmi.js";
import { BaseScormValidationError } from "../../exceptions/index.js";
import { ScoreObject } from "../../types/index.js";
export declare class CMIScore extends BaseCMI {
    private readonly __children;
    private readonly __score_range;
    private readonly __invalid_error_code;
    private readonly __invalid_type_code;
    private readonly __invalid_range_code;
    private readonly __decimal_regex;
    private readonly __error_class;
    private readonly __allow_empty_string;
    protected _raw: string;
    protected _min: string;
    protected _max: string;
    private readonly _defaultMax;
    constructor(params: {
        CMIElement: string;
        score_children?: string;
        score_range?: string;
        max?: string;
        invalidErrorCode?: number;
        invalidTypeCode?: number;
        invalidRangeCode?: number;
        decimalRegex?: string;
        errorClass: typeof BaseScormValidationError;
        allowEmptyString?: boolean;
    });
    reset(): void;
    get _children(): string;
    set _children(_children: string);
    get raw(): string;
    set raw(raw: string);
    get min(): string;
    set min(min: string);
    get max(): string;
    set max(max: string);
    getScoreObject(): ScoreObject;
    toJSON(): {
        min: string;
        max: string;
        raw: string;
    };
}
//# sourceMappingURL=score.d.ts.map