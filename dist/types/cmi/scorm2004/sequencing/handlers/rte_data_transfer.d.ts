import { Activity } from "../activity.js";
export interface CMIDataForTransfer {
    completion_status?: string;
    completion_status_was_set?: boolean;
    success_status?: string;
    success_status_was_set?: boolean;
    score_was_set?: boolean;
    reportedScoreFields?: (keyof ScoreData)[];
    score?: {
        scaled?: string;
        raw?: string;
        min?: string;
        max?: string;
    };
    progress_measure?: string;
    progress_measure_was_set?: boolean;
    objectives?: Array<{
        id: string;
        success_status?: string;
        success_status_was_set?: boolean;
        score_was_set?: boolean;
        completion_status?: string;
        completion_status_was_set?: boolean;
        score?: {
            scaled?: string;
            raw?: string;
            min?: string;
            max?: string;
        };
        progress_measure?: string;
        progress_measure_was_set?: boolean;
    }>;
}
export interface ScoreData {
    scaled?: string;
    raw?: string;
    min?: string;
    max?: string;
}
export interface RteTransferEventData {
    activityId: string;
    timestamp: string;
}
export interface RteDataTransferContext {
    getCMIData: (() => CMIDataForTransfer | null) | null;
    fireEvent: (eventType: string, data?: RteTransferEventData) => void;
}
export declare class RteDataTransferService {
    private context;
    constructor(context: RteDataTransferContext);
    transferRteData(activity: Activity): void;
    transferPrimaryObjective(activity: Activity, cmiData: CMIDataForTransfer): void;
    transferNonPrimaryObjectives(activity: Activity, cmiData: CMIDataForTransfer): void;
    normalizeScore(score: ScoreData): number | null;
    private getObjectiveScoreState;
}
//# sourceMappingURL=rte_data_transfer.d.ts.map