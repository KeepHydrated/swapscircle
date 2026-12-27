import { z } from "zod/v4";

// One trade chat as the phone's Messages list shows it.
export const ConversationSummary = z.object({
  id: z.uuid(),
  otherName: z.string(),
  otherAvatarUrl: z.string().nullable(),
  theirItemName: z.string().nullable(),
  theirItemImageUrl: z.string().nullable(),
  // The signed-in person's own item in the trade, shown as a small circle on the other person's.
  myItemImageUrl: z.string().nullable(),
  lastMessage: z.string().nullable(),
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
  status: z.string().nullable(),
});

export const ChatMessage = z.object({
  id: z.uuid(),
  text: z.string(),
  // Public addresses of the photos sent with the message; empty for a text-only one.
  imageUrls: z.array(z.string()),
  mine: z.boolean(),
  sentAt: z.iso.datetime({ offset: true }).nullable(),
});

// Database timestamps come in several spellings; the phone gets one.
export function isoOrNull(value: string | null): string | null {
  if (!value) return null;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? null : time.toISOString();
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string | null | undefined): value is string => Boolean(value && UUID.test(value));

// The text the website stores for a message that carries only photos; chat screens show the photos instead.
export const photoOnlyText = (count: number) => `Sent ${count} image${count === 1 ? "" : "s"}`;

// A photo arrives from the phone as base64 JPEG. Returns its bytes, or null when it is not a JPEG.
export function jpegBytes(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? bytes : null;
  } catch {
    return null;
  }
}

// The most items one person can offer in a single trade suggestion.
export const MAX_OFFERED_ITEMS = 10;

// A trade suggestion from the phone: the listing wanted, and the signed-in person's own items offered for it.
// `wantedItemIds` adds more of the same owner's listings to the one in `id`.
export const TradeOffer = z.object({
  id: z.uuid(),
  offeredItemIds: z.array(z.uuid()).min(1).max(MAX_OFFERED_ITEMS),
  wantedItemIds: z.array(z.uuid()).max(MAX_OFFERED_ITEMS).optional(),
});

// Everything asked for in a trade suggestion: the listing itself first, then the extras, each once.
export function wantedItemIds(offer: { id: string; wantedItemIds?: readonly string[] | undefined }): string[] {
  return [...new Set([offer.id, ...(offer.wantedItemIds ?? [])])];
}

/**
 * Why a trade suggestion is refused, or null when it may go ahead: the listing must exist and belong to someone
 * else, and every offered item must be one of the sender's own published listings.
 */
export function tradeOfferProblem(offer: {
  viewerId: string;
  /** The wanted listing's owner, or null when the listing is gone. */
  targetOwnerId: string | null;
  offeredIds: readonly string[];
  /** The ids, among the offered ones, that are the sender's own published listings. */
  ownedIds: readonly string[];
  /** More listings asked for along with the wanted one. */
  extraWantedIds?: readonly string[];
  /** The ids, among the extra wanted ones, that are the same owner's visible listings. */
  ownerListedIds?: readonly string[];
}): { status: number; message: string } | null {
  if (!offer.targetOwnerId) return { status: 404, message: "Item not found" };
  if (offer.targetOwnerId === offer.viewerId) return { status: 403, message: "You can't trade for your own listing" };
  const offered = new Set(offer.offeredIds);
  if (offered.size === 0) return { status: 400, message: "Offer at least one item" };
  const owned = new Set(offer.ownedIds);
  if ([...offered].some((id) => !owned.has(id))) return { status: 400, message: "You can only offer your own listings" };
  const listed = new Set(offer.ownerListedIds ?? []);
  if ((offer.extraWantedIds ?? []).some((id) => !listed.has(id))) {
    return { status: 400, message: "You can only ask for listings from the same person" };
  }
  return null;
}

// The first chat message of a trade suggestion, worded as the website words it.
export function tradeOfferMessage(offeredNames: readonly string[], targetName: string | readonly string[]): string {
  const word = offeredNames.length === 1 ? "item" : "items";
  const wanted = typeof targetName === "string" ? [targetName] : targetName;
  const theirs = wanted.length === 1 ? wanted[0] : `items (${wanted.join(", ")})`;
  return `Hi! I'm interested in trading my ${word} (${offeredNames.join(", ")}) for your ${theirs}. Let me know if you're interested!`;
}

// One item in a trade, as the phone's trade details show it.
export const TradeItem = z.object({ id: z.uuid(), name: z.string(), imageUrl: z.string().nullable() });

// What a trade chat is about: the items on each side and how far the trade has got.
export const TradeDetails = z.object({
  id: z.uuid(),
  otherName: z.string(),
  // The other person's picture for the chat's heading; support chats have none.
  otherAvatarUrl: z.string().nullable(),
  // Whose profile the chat's heading opens; support chats have none.
  otherUserId: z.uuid().nullable(),
  status: z.string().nullable(),
  theirItems: z.array(TradeItem),
  myItems: z.array(TradeItem),
  // Whether the signed-in person may cancel this trade request: they sent it and it is still waiting.
  canCancel: z.boolean(),
  // Who has accepted so far: the signed-in person, and the other person in the trade.
  youAccepted: z.boolean(),
  otherAccepted: z.boolean(),
  // Whether the signed-in person may accept or reject now, and whether they may take back their own acceptance.
  canRespond: z.boolean(),
  canTakeBack: z.boolean(),
});

// How far a trade has got after the signed-in person accepted, rejected or took back their acceptance.
export const TradeProgress = z.object({
  id: z.uuid(),
  status: z.string(),
  youAccepted: z.boolean(),
  otherAccepted: z.boolean(),
});

// You can accept or reject a waiting trade you have not accepted yet: the person who received the request at any
// time, the person who sent it once the other has accepted (their acceptance then completes the trade).
export function canRespondToTrade(trade: {
  status: string | null;
  isSupport?: boolean | null;
  viewerIsRequester: boolean;
  youAccepted: boolean | null | undefined;
  otherAccepted: boolean | null | undefined;
}): boolean {
  if (trade.status !== "pending" || trade.isSupport || trade.youAccepted) return false;
  return !trade.viewerIsRequester || Boolean(trade.otherAccepted);
}

// The chat messages that tell the other person what was decided, worded as the website words them.
export const TRADE_ACCEPTED_MESSAGE = "✅ I've accepted the trade.";
export const TRADE_COMPLETED_MESSAGE = "🎉 Trade completed! Both parties have accepted.";
export const TRADE_DECLINED_MESSAGE = "❌ I've declined the trade request.";

// Which side's acceptance is the signed-in person's: the sender's when they sent the request, the receiver's otherwise.
export function tradeAcceptance(trade: {
  viewerIsRequester: boolean;
  requesterAccepted: boolean | null | undefined;
  ownerAccepted: boolean | null | undefined;
}): { youAccepted: boolean; otherAccepted: boolean } {
  const requester = Boolean(trade.requesterAccepted);
  const owner = Boolean(trade.ownerAccepted);
  return trade.viewerIsRequester ? { youAccepted: requester, otherAccepted: owner } : { youAccepted: owner, otherAccepted: requester };
}

// Only the person who sent a trade request can cancel it, and only while it is still waiting for an answer.
export function canCancelTrade(trade: {
  viewerId: string | null;
  requesterId: string | null;
  status: string | null;
  isSupport?: boolean | null;
}): boolean {
  return Boolean(trade.viewerId) && trade.viewerId === trade.requesterId && trade.status === "pending" && !trade.isSupport;
}

// You can take back your own acceptance only while the trade still waits on the other person.
export function canTakeBackAcceptance(trade: {
  status: string | null;
  youAccepted: boolean | null | undefined;
  otherAccepted: boolean | null | undefined;
}): boolean {
  return trade.status === "pending" && Boolean(trade.youAccepted) && !trade.otherAccepted;
}

// The chat message that tells the other person an acceptance was taken back.
export const ACCEPTANCE_TAKEN_BACK_MESSAGE = "↩️ I've taken back my acceptance.";

// The chat message that tells the other person a request was cancelled, worded as the website words it.
export const TRADE_CANCELLED_MESSAGE = "❌ I've cancelled the trade request.";

// Every item one side put into a trade, the list first and the older single item after it, each once.
export function tradeItemIds(list: readonly (string | null)[] | null, single: string | null): string[] {
  return [...new Set([...(list ?? []), single].filter(isUuid))];
}

// A review left after a trade: the stars and what was written.
export const TradeReview = z.object({ rating: z.number(), comment: z.string() });

// One finished trade as the phone's trade history shows it.
export const CompletedTrade = z.object({
  id: z.uuid(),
  // Whose profile the row opens.
  otherUserId: z.uuid(),
  otherName: z.string(),
  otherAvatarUrl: z.string().nullable(),
  completedAt: z.iso.datetime({ offset: true }).nullable(),
  theirItems: z.array(TradeItem),
  myItems: z.array(TradeItem),
  // What the signed-in person wrote about the other, and what the other wrote about them.
  myReview: TradeReview.nullable(),
  theirReview: TradeReview.nullable(),
});

// The two reviews of one trade, told apart by who wrote them.
export function tradeReviews(
  reviews: readonly { reviewer_id: string | null; rating: number; comment: string }[],
  viewerId: string,
): { myReview: z.infer<typeof TradeReview> | null; theirReview: z.infer<typeof TradeReview> | null } {
  const pick = (mine: boolean) => {
    const review = reviews.find((entry) => Boolean(entry.reviewer_id) && (entry.reviewer_id === viewerId) === mine);
    return review ? { rating: review.rating, comment: review.comment } : null;
  };
  return { myReview: pick(true), theirReview: pick(false) };
}
