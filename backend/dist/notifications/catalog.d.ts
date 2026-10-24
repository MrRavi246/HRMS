export type CatalogVars = Record<string, string | number | undefined | null>;
export declare function interpolate(template: string, vars?: CatalogVars): string;
export declare function firstNameOf(fullName?: string | null): string;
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
