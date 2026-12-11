import { escapeLikePattern, type DestinationListQuery } from "@/lib/destinations/listQuery";

/** Minimal query function, matching the one used by the idempotency store. */
export type SqlExecutor = (text: string, params: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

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

/** Only published destinations are ever returned; RLS enforces the same rule in the database. */
const FILTER_SQL = `
  from public.destinations d
  join public.regions r on r.id = d.region_id
  where d.status = 'published'
    and ($1::text is null or d.name_en ilike $1 escape '\\' or d.name_ur ilike $1 escape '\\')
    and ($2::text is null or r.slug = $2)
`;

function toSummary(row: Record<string, unknown>): DestinationSummary {
  return {
    id: String(row.id),
    slug: String(row.slug),
    nameEn: String(row.name_en),
    nameUr: row.name_ur === null ? null : String(row.name_ur),
    regionSlug: String(row.region_slug),
    regionNameEn: String(row.region_name_en),
  };
}

export function createDestinationRepository(execute: SqlExecutor): {
  listPublished(query: DestinationListQuery): Promise<DestinationListResult>;
} {
  return {
    async listPublished(query) {
      const pattern = query.q === undefined ? null : `%${escapeLikePattern(query.q)}%`;
      const region = query.region ?? null;
      const offset = (query.page - 1) * query.pageSize;

      const countResult = await execute(`select count(*) as total ${FILTER_SQL}`, [pattern, region]);
      const total = Number(countResult.rows[0]?.total ?? 0);

      const pageResult = await execute(
        `select d.id, d.slug, d.name_en, d.name_ur, r.slug as region_slug, r.name_en as region_name_en
         ${FILTER_SQL}
         order by d.name_en, d.slug
         limit $3 offset $4`,
        [pattern, region, query.pageSize, offset],
      );

      return {
        items: pageResult.rows.map(toSummary),
        total,
        page: query.page,
        pageSize: query.pageSize,
        hasNextPage: offset + query.pageSize < total,
      };
    },
  };
}
