export function interpolate(template, vars = {}) {
    return template.replace(/\{(\w+)\}/g, (_, key) => {
        const value = vars[key];
        return value === undefined || value === null ? '' : String(value);
    });
}
export function firstNameOf(fullName) {
    const first = (fullName || '').trim().split(/\s+/)[0];
    return first || 'there';
}
export const WATER_REMINDERS = [
    { id: 'water_01', title: 'Sip Break 💧', body: 'Hydration check, {firstName}! Ek ghoont paani piyo aur stay refreshed.' },
    { id: 'water_02', title: 'Drink Water 🚰', body: 'Paani ka break lo, {firstName}! Your brain runs better when hydrated.' },
    { id: 'water_03', title: 'Hydration Alert 💦', body: 'Time to drink up, {firstName}. Glass uthao aur sip karo!' },
    { id: 'water_04', title: 'Stay Hydrated 🌊', body: 'Desk life rule #1: Keep sipping water, {firstName}. Your focus will thank you.' },
    { id: 'water_05', title: 'Quick Refuel 💧', body: 'Chalo {firstName}, grab a glass of water. Small break, fresh energy!' },
    { id: 'water_06', title: 'Thirst Quencher 🧊', body: 'Cold or warm, grab some water right now, {firstName}. Stay sharp!' },
    { id: 'water_07', title: 'Sip & Smile 💧', body: 'One quick glass of water for you, {firstName}. Keep rocking the day!' },
    { id: 'water_08', title: 'Water Time 🚰', body: 'Don’t forget your H2O quota today, {firstName}. Stand up and refill that bottle.' },
    { id: 'water_09', title: 'Hydrate to Dominate 💧', body: 'Tired eyes? Water works like magic, {firstName}. Have a sip!' },
    { id: 'water_10', title: 'Quick Glass 🌊', body: 'Paani peelo, {firstName}! Energy down hone se pehle refuel kar lo.' },
    { id: 'water_11', title: 'H2O Pause 🚰', body: 'Pause typing for 10 seconds, {firstName}, and take a hearty gulp of water.' },
    { id: 'water_12', title: 'Fresh Sip 💧', body: 'Hydrated mind = peak productivity. Drink a glass right now, {firstName}!' },
    { id: 'water_13', title: 'Refill Alert 🧊', body: 'Bottle empty hai kya, {firstName}? Stretch your legs and get fresh water.' },
    { id: 'water_14', title: 'Sip Reminder 💦', body: 'Ek healthy habit daily: 8 glasses. Drink your next one now, {firstName}!' },
    { id: 'water_15', title: 'Ghoont Ghoont Paani 💧', body: 'Quick reminder, {firstName}: Stay glowing and focused with some water.' },
    { id: 'water_16', title: 'Wellness Moment 🚰', body: 'Take care of yourself today, {firstName}. A quick glass of water makes all the difference.' },
];
export const ENGAGEMENT_MESSAGES = [
    // Monday Starters
    {
        id: 'mon_01',
        category: 'monday',
        title: 'Naya Hafta, Nayi Energy 🚀',
        body: 'Good morning {firstName}! Monday blues ko bolo bye — let’s make this week count.',
    },
    {
        id: 'mon_02',
        category: 'monday',
        title: 'Monday Momentum ⚡',
        body: 'Fresh start, fresh goals, {firstName}. Tackle your top priority first and win the day!',
    },
    {
        id: 'mon_03',
        category: 'monday',
        title: 'Ready, Set, Go! 🎯',
        body: 'Subah ki chai aur focus on point. Let’s set a great pace this week, {firstName}!',
    },
    {
        id: 'mon_04',
        category: 'monday',
        title: 'Level Up This Week 📈',
        body: 'Every Monday is a clean slate, {firstName}. Give your 100% and lead with passion.',
    },
    // Friday Vibes
    {
        id: 'fri_01',
        category: 'friday',
        title: 'Friday Feelings 🎉',
        body: 'Weekend loading, {firstName}! Finish strong today and wrap up your tasks with pride.',
    },
    {
        id: 'fri_02',
        category: 'friday',
        title: 'High Five, Friday! 🙌',
        body: 'You crushed this week, {firstName}. Bas thoda push aur — weekend is around the corner!',
    },
    {
        id: 'fri_03',
        category: 'friday',
        title: 'Friday Hustle & Chill 🌟',
        body: 'Solid week behind you, {firstName}. Clear your desk and log out on time today!',
    },
    {
        id: 'fri_04',
        category: 'friday',
        title: 'Weekend in Sight 🏖️',
        body: 'Great momentum all week, {firstName}. Wrap up open loops so your weekend is truly peaceful.',
    },
    // Motivation & Focus
    {
        id: 'mot_01',
        category: 'motivation',
        title: 'Keep Pushing 💫',
        body: 'Small steps every day lead to big breakthroughs. You’ve got this, {firstName}!',
    },
    {
        id: 'mot_02',
        category: 'motivation',
        title: 'Focus Mode On 🎯',
        body: 'Silence distractions for the next 25 minutes, {firstName}. Deep work brings real magic.',
    },
    {
        id: 'mot_03',
        category: 'motivation',
        title: 'Champions Mindset 🏆',
        body: 'Progress over perfection, {firstName}. Keep making things happen with confidence!',
    },
    {
        id: 'mot_04',
        category: 'motivation',
        title: 'You Make an Impact ✨',
        body: 'Every effort of yours powers the CMK engine, {firstName}. We appreciate your dedication!',
    },
    // Stretch & Eye-Rest Breaks
    {
        id: 'str_01',
        category: 'stretch',
        title: 'Eye Rest 20-20-20 👀',
        body: 'Look 20 feet away for 20 seconds, {firstName}. Your eyes deserve a screen break!',
    },
    {
        id: 'str_02',
        category: 'stretch',
        title: 'Shoulder Roll Time 🧘',
        body: 'Unclench your jaw and roll your shoulders back, {firstName}. Breathe deep and release posture tension.',
    },
    {
        id: 'str_03',
        category: 'stretch',
        title: 'Stand & Stretch 🚶',
        body: 'Been sitting long, {firstName}? Stand up, touch your toes, and get blood flowing!',
    },
    {
        id: 'str_04',
        category: 'stretch',
        title: 'Quick Posture Check 🪑',
        body: 'Straighten your spine, {firstName}. Good posture keeps fatigue away all afternoon.',
    },
    // Small Wins & Kudos
    {
        id: 'win_01',
        category: 'small_win',
        title: 'Celebrate Small Wins 👏',
        body: 'Finished a tough task, {firstName}? Take a moment to pat yourself on the back!',
    },
    {
        id: 'win_02',
        category: 'small_win',
        title: 'Team High-Five 🤝',
        body: 'Teamwork makes the dream work! Say thanks to a teammate who helped you out today, {firstName}.',
    },
    {
        id: 'win_03',
        category: 'small_win',
        title: 'Steady Progress 🚀',
        body: 'One checkmark at a time, {firstName}. Your task list is moving in the right direction.',
    },
    {
        id: 'win_04',
        category: 'small_win',
        title: 'Positivity Boost 🌈',
        body: 'Keep that bright energy alive, {firstName}! Positivity is contagious across the whole team.',
    },
    // Fun Office / Tech Facts
    {
        id: 'fun_01',
        category: 'fun_fact',
        title: 'Quick Fun Fact 🧠',
        body: 'Did you know? Taking a 5-minute break every hour boosts creative problem-solving by 40%!',
    },
    {
        id: 'fun_02',
        category: 'fun_fact',
        title: 'Brain Trivia 💡',
        body: 'A short walk can increase creative output by up to 60%. Stand up and take a 2-min stroll, {firstName}!',
    },
    {
        id: 'fun_03',
        category: 'fun_fact',
        title: 'Coffee or Water? ☕',
        body: 'Pro tip, {firstName}: Match each cup of chai or coffee with a glass of water for sustained alertness.',
    },
    {
        id: 'fun_04',
        category: 'fun_fact',
        title: 'Power of Micro-Breaks ⏱️',
        body: 'Even 30 seconds of deep breathing lowers cortisol and resets executive brain function.',
    },
    // End of Day Wrap Ups
    {
        id: 'eod_01',
        category: 'end_of_day',
        title: 'Wrap Up the Day 🌅',
        body: 'Great hustle today, {firstName}! Review your accomplishments and log out peacefully.',
    },
    {
        id: 'eod_02',
        category: 'end_of_day',
        title: 'Shift Wrap Ahead 🏁',
        body: 'Time to tie loose ends, {firstName}. Note tomorrow’s top 3 priorities before punching out!',
    },
    {
        id: 'eod_03',
        category: 'end_of_day',
        title: 'Rest Well Tonight 🌙',
        body: 'You did a fantastic job today, {firstName}. Switch off work mode and enjoy family time.',
    },
    {
        id: 'eod_04',
        category: 'end_of_day',
        title: 'Punch-Out Reminder ⏱️',
        body: 'Done for the day, {firstName}? Don’t forget to punch out on TopCrane before heading home!',
    },
];
export const LEAVE_TEMPLATES = {
    appliedTitle: 'New Leave Request 📝',
    appliedBody: '{firstName} applied for {days} day(s) of {type} ({startDate} – {endDate}). Please review, yaar.',
    forwardedTitle: 'Leave Forwarded to HR 🏢',
    forwardedBody: 'Hi {firstName}, {approverName} approved your leave and forwarded it to HR for final sign-off.',
    hrPendingTitle: 'Leave Awaiting HR Review 📋',
    hrPendingBody: '{firstName}’s {type} ({days} day(s), {startDate} – {endDate}) is ready for HR authorization.',
    approvedTitle: 'Leave Approved 🎉',
    approvedBody: 'Good news {firstName}! {approverName} approved your {type} for {days} day(s). Enjoy your time off!',
    rejectedTitle: 'Leave Declined ⚠️',
    rejectedBody: 'Hey {firstName}, {approverName} could not approve your leave request. Reason: "{reason}"',
    cancelledTitle: 'Leave Withdrawn ↩️',
    cancelledBody: '{firstName} withdrew their leave request for {startDate} – {endDate}.',
    substituteRequestedTitle: 'Leave Coverage Request 🤝',
    substituteRequestedBody: '{applicantName} asked you to cover work from {startDate} to {endDate} ({days} day(s)). Please confirm or decline.',
    substituteDeclinedTitle: 'Coverage Declined ⚠️',
    substituteDeclinedBody: 'Hi {applicantName}, {substituteName} declined to cover your leave ({startDate} – {endDate}). Please select another colleague.',
    substituteApprovedTitle: 'Coverage Confirmed 👍',
    substituteApprovedBody: '{substituteName} confirmed coverage for your leave ({startDate} – {endDate}). Forwarded for manager review.',
    substituteReassignedTitle: 'Coverage Reassigned 🔄',
    substituteReassignedBody: 'Coverage for {applicantName} ({startDate} – {endDate}) was reassigned to another colleague.',
    coverageConfirmedTitle: 'Coverage Finalized 🏖️',
    coverageConfirmedBody: '{applicantName}’s leave ({startDate} – {endDate}) is approved. Your coverage is confirmed.',
    coverageCancelledTitle: 'Coverage No Longer Needed ℹ️',
    coverageCancelledBody: '{applicantName}’s leave ({startDate} – {endDate}) was cancelled or declined. Coverage is no longer needed.',
    substituteReminderTitle: 'Pending Coverage Reminder ⏰',
    substituteReminderBody: 'Reminder: {applicantName} requested you to cover work from {startDate} to {endDate}. Please respond.',
};
export const PUNCH_TEMPLATES = {
    inTitle: 'Punched In ✅',
    inBody: 'Nice start, {firstName}! You’re in at {time} for {shift}. Have a productive day 💪',
    outTitle: 'Punched Out 🏁',
    outBody: 'Shift wrapped, {firstName}! Out at {time} ({shift}). Rest well — kal phir se milenge!',
    hrInTitle: 'Team Check-In 📍',
    hrOutTitle: 'Team Check-Out 📍',
    hrDefaultCopy: '{firstName} punched {direction} at {time} ({shift}).',
};
export const CHANNELS = {
    leave: 'leave-updates',
    attendance: 'attendance',
    water: 'water-reminder',
    engagement: 'engagement',
};
export const CHANNEL_CONFIGS = [
    {
        id: CHANNELS.leave,
        name: 'Leave Updates',
        description: 'Notifications regarding your leave applications, approvals, and status changes',
        importance: 'HIGH', // Maps to AndroidImportance.HIGH / 4
        sound: 'ping.wav',
        vibrate: true,
    },
    {
        id: CHANNELS.attendance,
        name: 'Attendance & Punches',
        description: 'Punch in/out confirmations, shift updates, and regularization alerts',
        importance: 'HIGH', // Maps to AndroidImportance.HIGH / 4
        sound: 'success.wav',
        vibrate: true,
    },
    {
        id: CHANNELS.water,
        name: 'Water Reminders',
        description: 'Gentle hydration alerts throughout your working shift',
        importance: 'DEFAULT', // Maps to AndroidImportance.DEFAULT / 3
        sound: 'water.wav',
        vibrate: false,
    },
    {
        id: CHANNELS.engagement,
        name: 'Team Engagement',
        description: 'Daily motivation, wellness tips, eye-rest breaks, and kudos',
        importance: 'DEFAULT', // Maps to AndroidImportance.DEFAULT / 3
        sound: 'ping.wav',
        vibrate: false,
    },
];
