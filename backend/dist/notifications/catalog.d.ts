export type CatalogVars = Record<string, string | number | undefined | null>;
export declare function interpolate(template: string, vars?: CatalogVars): string;
export declare function firstNameOf(fullName?: string | null): string;
export interface EngagementMessage {
    id: string;
    category: 'monday' | 'friday' | 'motivation' | 'stretch' | 'small_win' | 'fun_fact' | 'end_of_day';
    title: string;
    body: string;
}
export interface WaterReminderMessage {
    id: string;
    title: string;
    body: string;
}
export declare const WATER_REMINDERS: WaterReminderMessage[];
export declare const ENGAGEMENT_MESSAGES: EngagementMessage[];
export declare const LEAVE_TEMPLATES: {
    appliedTitle: string;
    appliedBody: string;
    forwardedTitle: string;
    forwardedBody: string;
    hrPendingTitle: string;
    hrPendingBody: string;
    approvedTitle: string;
    approvedBody: string;
    rejectedTitle: string;
    rejectedBody: string;
    cancelledTitle: string;
    cancelledBody: string;
    substituteRequestedTitle: string;
    substituteRequestedBody: string;
    substituteDeclinedTitle: string;
    substituteDeclinedBody: string;
    substituteApprovedTitle: string;
    substituteApprovedBody: string;
    substituteReassignedTitle: string;
    substituteReassignedBody: string;
    coverageConfirmedTitle: string;
    coverageConfirmedBody: string;
    coverageCancelledTitle: string;
    coverageCancelledBody: string;
    substituteReminderTitle: string;
    substituteReminderBody: string;
};
export declare const PUNCH_TEMPLATES: {
    inTitle: string;
    inBody: string;
    outTitle: string;
    outBody: string;
    hrInTitle: string;
    hrOutTitle: string;
    hrDefaultCopy: string;
};
export declare const CHANNELS: {
    readonly leave: "leave-updates";
    readonly attendance: "attendance";
    readonly water: "water-reminder";
    readonly engagement: "engagement";
};
export declare const CHANNEL_CONFIGS: ({
    id: "leave-updates";
    name: string;
    description: string;
    importance: string;
    sound: string;
    vibrate: boolean;
} | {
    id: "attendance";
    name: string;
    description: string;
    importance: string;
    sound: string;
    vibrate: boolean;
} | {
    id: "water-reminder";
    name: string;
    description: string;
    importance: string;
    sound: string;
    vibrate: boolean;
} | {
    id: "engagement";
    name: string;
    description: string;
    importance: string;
    sound: string;
    vibrate: boolean;
})[];
