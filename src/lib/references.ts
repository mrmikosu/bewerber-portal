export const MAX_REFERENCES = 10;

export type ReferencePublic = {
  id: string;
  name: string;
  role: string | null;
  url: string | null;
  has_logo: boolean;
  sort_order: number;
};

export function toReferencePublic(row: {
  id: string;
  name: string;
  role: string | null;
  url: string | null;
  logoPath: string | null;
  sortOrder: number;
}): ReferencePublic {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    url: row.url,
    has_logo: Boolean(row.logoPath),
    sort_order: row.sortOrder,
  };
}
