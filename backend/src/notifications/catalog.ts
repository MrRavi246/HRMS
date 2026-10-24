export type CatalogVars = Record<string, string | number | undefined | null>;

export function interpolate(template: string, vars: CatalogVars = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = vars[key];
    return value === undefined || value === null ? '' : String(value);
  });
}

export function firstNameOf(fullName?: string | null): string {
  const first = (fullName || '').trim().split(/\s+/)[0];
  return first || 'there';
}

export const LEAVE_TEMPLATES = {
  appliedTitle: 'New leave request',
  appliedBody:
    '{firstName} applied for {days} day(s) of {type} ({startDate} – {endDate}). Please review, yaar.',
  forwardedTitle: 'Leave forwarded to HR',
  forwardedBody:
    'Hi {firstName}, {approverName} approved your leave and sent it to HR for the final nod.',
  hrPendingTitle: 'Leave waiting for HR',
  hrPendingBody:
    '{firstName}’s {type} ({days} day(s), {startDate} – {endDate}) is ready for HR approval.',
  approvedTitle: 'Leave approved 🎉',
  approvedBody:
    'Good news {firstName}! {approverName} approved your {type} for {days} day(s). Enjoy the time off.',
  rejectedTitle: 'Leave not approved',
  rejectedBody:
    'Hey {firstName}, {approverName} could not approve your leave. Reason: {reason}',
};

export const PUNCH_TEMPLATES = {
  inTitle: 'Punched in',
  inBody: 'Nice start, {firstName}! You’re in at {time} for {shift}. Have a solid day 💪',
  outTitle: 'Punched out',
  outBody: 'Shift wrapped, {firstName}. Out at {time} ({shift}). Rest well — kal phir se!',
  hrInTitle: 'Team punch-in',
  hrOutTitle: 'Team punch-out',
  hrDefaultCopy: '{firstName} punched {direction} at {time} ({shift}).',
};

export const CHANNELS = {
  leave: 'leave-updates',
  attendance: 'attendance',
  water: 'water-reminder',
  engagement: 'engagement',
} as const;
