/**
 * Skills Dictionary for CMK HRMS Resume Parsing
 * Grouped into domain-specific industrial, manufacturing, corporate, and technical categories.
 * Easy to extend with new categories, skills, and aliases.
 */
export interface SkillDefinition {
    name: string;
    aliases: string[];
}
export interface SkillCategory {
    id: string;
    name: string;
    skills: SkillDefinition[];
}
export declare const SKILL_CATEGORIES: SkillCategory[];
/**
 * Finds all matching skills from raw text using dictionary patterns and section token extraction.
 */
export declare function matchSkillsFromText(text: string): string[];
/**
 * Returns canonical skill name for an alias or name, or the trimmed original if not in dictionary.
 */
export declare function getCanonicalSkill(skillOrAlias: string): string;
/**
 * Returns true if skillA and skillB are the same canonical skill or alias.
 */
export declare function areSkillsEquivalent(skillA: string, skillB: string): boolean;
/**
 * Suggests skills from raw text (e.g. Job Description).
 */
export declare function suggestSkillsFromText(text: string): string[];
/**
 * All canonical skill names across categories, alphabetically sorted.
 */
export declare const ALL_CANONICAL_SKILLS: string[];
