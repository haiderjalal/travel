import { escapeLikePattern, type DestinationListQuery } from "@/lib/destinations/listQuery";
import { invokeRpcRows, invokeRpcValue, type RpcCaller } from "@/lib/supabase/rpc";

export interface DestinationSummary {
  id: string;
  slug: string;
  nameEn: string;
  nameUr: string | null;
  regionSlug: string;
  regionNameEn: string;
}

export interface DestinationListResult {
  items: DestinationSummary[];
  total: number;
  page: number;
  pageSize: number;
  hasNextPage: boolean;
}

/** Row shape returned by list_published_destinations (migration 0008). */
interface ListRow {
  destination_id: string;
  slug: string;
  name_en: string;
  name_ur: string | null;
  region_slug: string;
  region_name_en: string;
}

function toSummary(row: ListRow): DestinationSummary {
  return {
    id: row.destination_id,
    slug: row.slug,
    nameEn: row.name_en,
    nameUr: row.name_ur,
    regionSlug: row.region_slug,
    regionNameEn: row.region_name_en,
  };
}

/**
 * Lists published destinations through database functions. The published-only
 * rule lives in SQL, so the service role cannot return drafts by accident.
 */
export function createDestinationRepository(rpc: RpcCaller): {
  listPublished(query: DestinationListQuery): Promise<DestinationListResult>;
} {
  return {
    async listPublished(query) {
      const filters = {
        p_query: query.q === undefined ? null : `%${escapeLikePattern(query.q)}%`,
        p_region_slug: query.region ?? null,
      };
      const offset = (query.page - 1) * query.pageSize;

      const [rows, total] = await Promise.all([
        invokeRpcRows<ListRow>(rpc, "list_published_destinations", {
          ...filters,
          p_page_size: query.pageSize,
          p_offset: offset,
        }),
        invokeRpcValue<number | string>(rpc, "count_published_destinations", filters),
      ]);

      const totalCount = Number(total);
      return {
        items: rows.map(toSummary),
        total: totalCount,
        page: query.page,
        pageSize: query.pageSize,
        hasNextPage: offset + query.pageSize < totalCount,
      };
    },
  };
}
