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
