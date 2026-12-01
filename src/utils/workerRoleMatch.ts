export const DEFAULT_WORKER_JOB_ROLES = ['Worker'];

function normalizeToken(role?: string | null): string {
  if (!role || typeof role !== 'string') return '';
  return role.trim().replace(/\s+/g, ' ').toLowerCase();
}

function toSingularToken(normalized: string): string {
  if (normalized.length > 3 && normalized.endsWith('s') && !normalized.endsWith('ss')) {
    return normalized.slice(0, -1);
  }
  return normalized;
}

export function doesDesignationMatchWorkerRoles(
  designation?: string | null,
  workerRoles: string[] = DEFAULT_WORKER_JOB_ROLES
): boolean {
  const normDes = normalizeToken(designation);
  if (!normDes) return false;
  const singularDes = toSingularToken(normDes);
  const roles = workerRoles.length > 0 ? workerRoles : DEFAULT_WORKER_JOB_ROLES;

  for (const r of roles) {
    const nr = normalizeToken(r);
    if (!nr) continue;
    const sr = toSingularToken(nr);
    if (normDes === nr || singularDes === sr) return true;
  }
  return false;
}
