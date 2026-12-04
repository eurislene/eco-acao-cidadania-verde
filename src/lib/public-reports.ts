import { queryOptions } from "@tanstack/react-query";

import { listPublicReports } from "@/lib/public-reports.functions";
import type { ReportStatus } from "@/lib/reports";

export const PUBLIC_PAGE_SIZE = 12;

export type PublicFilters = { category?: string; status?: ReportStatus; page: number };

export const publicReportsQuery = (filters: PublicFilters) =>
  queryOptions({
    queryKey: ["public-reports", filters.category ?? "", filters.status ?? "", filters.page],
    queryFn: () => listPublicReports({ data: filters }),
    staleTime: 60_000,
  });
