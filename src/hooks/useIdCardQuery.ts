import { useQuery } from '@tanstack/react-query';
import { employeeService, resolveAvatarUrl } from '../services/api';
import { IdCardData } from '../types/idCard';

export function useIdCardQuery(employeeId?: string | null) {
  return useQuery<IdCardData, Error>({
    queryKey: ['id-card', employeeId],
    queryFn: async () => {
      if (!employeeId) throw new Error('Employee ID required');
      const res = await employeeService.getIdCardData(employeeId);
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Failed to load ID card');
      }
      return {
        ...res.data,
        photoUrl: resolveAvatarUrl(res.data.photoUrl),
        company: {
          ...res.data.company,
          logoUrl: res.data.company.logoUrl ? resolveAvatarUrl(res.data.company.logoUrl) : '/cmk-card-logo.png',
        },
      };
    },
    enabled: Boolean(employeeId),
    staleTime: 5 * 60 * 1000,
  });
}
