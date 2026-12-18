import { z } from "zod/v4";

// A listing the person chose never to see again; `id` is what un-hiding it takes.
export const HiddenItem = z.object({
  id: z.uuid(),
  itemId: z.uuid(),
  name: z.string(),
  imageUrl: z.string().nullable(),
});

export const BlockedPerson = z.object({
  userId: z.uuid(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
});

type HiddenRow = {
  id: string;
  item_id: string;
  item: { name: string; image_url: string | null; image_urls: string[] | null } | null;
};

// Hidden listings that still exist; one whose listing was deleted has nothing to show.
export const toHiddenItems = (rows: HiddenRow[]): z.infer<typeof HiddenItem>[] =>
  rows.flatMap((row) =>
    row.item
      ? [{ id: row.id, itemId: row.item_id, name: row.item.name, imageUrl: row.item.image_urls?.[0] ?? row.item.image_url ?? null }]
      : [],
  );

// Listings without the ones the person chose never to see again.
export const withoutHidden = <T extends { id: string }>(rows: T[], hiddenIds: ReadonlySet<string>): T[] =>
  hiddenIds.size === 0 ? rows : rows.filter((row) => !hiddenIds.has(row.id));
