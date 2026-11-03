/**
 * Semantic versioning utilities for enterprise app version management.
 */
export interface ParsedSemver {
    major: number;
    minor: number;
    patch: number;
    prerelease?: string;
}
/**
 * Validates whether a version string complies with semantic versioning (e.g. 1.0.4, 2.1.0-beta.1).
 */
export declare function isValidSemver(version: string): boolean;
/**
 * Parses a semver string into its constituent numeric components.
 */
export declare function parseSemver(version: string): ParsedSemver | null;
/**
 * Compares two semantic version strings.
 * Returns:
 *   -1 if v1 < v2
 *    0 if v1 === v2
 *    1 if v1 > v2
 */
export declare function compareSemver(v1: string, v2: string): number;
