// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface AcceptTradeInput {
  id: string;
}
export interface AcceptTradeOutput {
  id: string;
  status: string;
  youAccepted: boolean;
  otherAccepted: boolean;
}
/** Accepts a waiting trade for the signed-in person. The trade completes when the other person has accepted too. */
export function acceptTrade(input: AcceptTradeInput): Promise<AcceptTradeOutput> {
  const { id, ...rest } = input;
  return api.post<AcceptTradeOutput>(`/api/public/conversations/${encodeURIComponent(String(id))}/accept`, rest);
}

export interface AnswerFriendRequestInput {
  id: string;
  accept: boolean;
}
export interface AnswerFriendRequestOutput {
  friendship: "none" | "requested" | "incoming" | "friends" | "__unknown__";
}
/** Accepts or declines the friend request someone sent the signed-in person. */
export function answerFriendRequest(input: AnswerFriendRequestInput): Promise<AnswerFriendRequestOutput> {
  const { id, ...rest } = input;
  return api.patch<AnswerFriendRequestOutput>(`/api/public/users/${encodeURIComponent(String(id))}/friendship`, rest).then((data) => _knownEnums(data, {"props":{"friendship":{"enum":["none","requested","incoming","friends"]}}}) as AnswerFriendRequestOutput);
}

export interface BlockPersonInput {
  userId: string;
}
export interface BlockPersonOutput {
  userId: string;
}
/** Blocks someone for the signed-in person, as the website's Block does. */
export function blockPerson(input: BlockPersonInput): Promise<BlockPersonOutput> {
  return api.post<BlockPersonOutput>(`/api/public/me/blocked`, input);
}

export interface CancelTradeRequestInput {
  id: string;
}
export interface CancelTradeRequestOutput {
  id: string;
  status: string;
}
/** Cancels a trade request the signed-in person sent, while it is still waiting for an answer. */
export function cancelTradeRequest(input: CancelTradeRequestInput): Promise<CancelTradeRequestOutput> {
  const { id, ...rest } = input;
  return api.post<CancelTradeRequestOutput>(`/api/public/conversations/${encodeURIComponent(String(id))}/cancel`, rest);
}

export interface CreateMyItemInput {
  name: string;
  description: string;
  category: string;
  condition: "New" | "Like New" | "Good" | "Fair" | "Poor";
  priceRange: "$0-50" | "$50-100" | "$100-250" | "$250-500" | "$500+";
  /**
   * @minItems 1
   * @maxItems 6
   */
  photoUrls: string[];
  /**
   * @minItems 1
   * @maxItems 20
   */
  wantsCategories: string[];
  /**
   * @minItems 1
   * @maxItems 5
   */
  wantsConditions: ("New" | "Like New" | "Good" | "Fair" | "Poor")[];
  /**
   * @minItems 1
   * @maxItems 5
   */
  wantsPriceRanges: ("$0-50" | "$50-100" | "$100-250" | "$250-500" | "$500+")[];
  wantsDescription?: string;
  subcategory?: string;
  wantsSubcategories?: {
    /**
     * @maxItems 30
     */
    [k: string]: string[] | undefined;
  };
  draftId?: string;
}
export interface CreateMyItemOutput {
  id: string;
  name: string;
  description: string;
  category: string | null;
  condition: string | null;
  priceRange: string | null;
  photoUrls: string[];
  wantsCategories: string[];
  wantsConditions: string[];
  wantsPriceRanges: string[];
  wantsDescription: string;
  subcategory: string;
  wantsSubcategories: {
    /**
     * @maxItems 30
     */
    [k: string]: string[] | undefined;
  };
}
/** Posts a new listing for the signed-in person. */
export function createMyItem(input: CreateMyItemInput): Promise<CreateMyItemOutput> {
  return api.post<CreateMyItemOutput>(`/api/public/me/items`, input);
}

export interface DeleteMyAccountOutput {
  deleted: true | "__unknown__";
}
/** Permanently deletes the signed-in person's account and everything in it. */
export function deleteMyAccount(): Promise<DeleteMyAccountOutput> {
  return api.delete<DeleteMyAccountOutput>(`/api/public/me/account`).then((data) => _knownEnums(data, {"props":{"deleted":{"enum":[true]}}}) as DeleteMyAccountOutput);
}

export interface DeleteMyDraftInput {
  id: string;
}
export interface DeleteMyDraftOutput {
  id: string;
}
/** Throws away one of the signed-in person's unfinished listings. */
export function deleteMyDraft(input: DeleteMyDraftInput): Promise<DeleteMyDraftOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteMyDraftOutput>(`/api/public/me/drafts/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface FollowUserInput {
  id: string;
}
export interface FollowUserOutput {
  following: boolean;
  followerCount: number;
}
/** The signed-in person starts following someone; nothing needs accepting. */
export function followUser(input: FollowUserInput): Promise<FollowUserOutput> {
  const { id, ...rest } = input;
  return api.post<FollowUserOutput>(`/api/public/users/${encodeURIComponent(String(id))}/follow`, rest);
}

export interface GetItemInput {
  id: string;
}
export interface GetItemOutput {
  id: string;
  name: string;
  imageUrl: string | null;
  category: string | null;
  condition: string | null;
  priceMin: number | null;
  priceMax: number | null;
  wants: string[];
  liked: boolean;
  mine: boolean;
  likeCount: number;
  description: string | null;
  imageUrls: string[];
  wantsConditions: string[];
  wantsPriceRanges: string[];
  wantsDescription: string | null;
  subcategory: string | null;
  webUrl: string;
  myItemId: string | null;
  myItemName: string | null;
  myItemImageUrl: string | null;
  owner: {
    userId: string;
    name: string;
    avatarUrl: string | null;
    rating: number | null;
    reviewCount: number;
    memberSince: number | null;
    tradesCompleted: number;
  } | null;
}
/** One published listing with its photos and what its owner wants in return. */
export function getItem(input: GetItemInput): Promise<GetItemOutput> {
  const { id, ...rest } = input;
  return api.get<GetItemOutput>(`/api/public/items/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetItemFormOptionsOutput {
  categories: string[];
  maxPhotos: number;
  subcategories: {
    [k: string]: string[] | undefined;
  };
}
/** The categories and sub-categories a listing can be posted in and how many photos it can have. */
export function getItemFormOptions(): Promise<GetItemFormOptionsOutput> {
  return api.get<GetItemFormOptionsOutput>(`/api/public/item-form-options`);
}

export interface GetItemLikedInput {
  id: string;
}
export interface GetItemLikedOutput {
  liked: boolean;
}
/** Whether the signed-in person liked this listing. */
export function getItemLiked(input: GetItemLikedInput): Promise<GetItemLikedOutput> {
  const { id, ...rest } = input;
  return api.get<GetItemLikedOutput>(`/api/public/items/${encodeURIComponent(String(id))}/like` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetMyItemInput {
  id: string;
}
export interface GetMyItemOutput {
  id: string;
  name: string;
  description: string;
  category: string | null;
  condition: string | null;
  priceRange: string | null;
  photoUrls: string[];
  wantsCategories: string[];
  wantsConditions: string[];
  wantsPriceRanges: string[];
  wantsDescription: string;
  subcategory: string;
  wantsSubcategories: {
    /**
     * @maxItems 30
     */
    [k: string]: string[] | undefined;
  };
}
/** One of the signed-in person's own published listings, as the edit form starts from it. */
export function getMyItem(input: GetMyItemInput): Promise<GetMyItemOutput> {
  const { id, ...rest } = input;
  return api.get<GetMyItemOutput>(`/api/public/me/items/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetMyProfileOutput {
  name: string;
  username: string;
  location: string | null;
  avatarUrl: string | null;
  bio: string | null;
  memberSince: number | null;
  tradesCompleted: number;
  rating: number | null;
  reviewCount: number;
  friendCount: number;
  friendRequestCount: number;
  followerCount: number;
  followingCount: number;
  items: {
    id: string;
    name: string;
    imageUrl: string | null;
    category: string | null;
    condition: string | null;
    priceMin: number | null;
    priceMax: number | null;
    wants: string[];
    liked: boolean;
    mine: boolean;
    likeCount: number;
  }[];
}
/** The signed-in person's own profile, standing and published listings. */
export function getMyProfile(): Promise<GetMyProfileOutput> {
  return api.get<GetMyProfileOutput>(`/api/public/me/profile`);
}

export interface GetTradeDetailsInput {
  id: string;
}
export interface GetTradeDetailsOutput {
  id: string;
  otherName: string;
  otherAvatarUrl: string | null;
  otherUserId: string | null;
  status: string | null;
  theirItems: {
    id: string;
    name: string;
    imageUrl: string | null;
  }[];
  myItems: {
    id: string;
    name: string;
    imageUrl: string | null;
  }[];
  canCancel: boolean;
  youAccepted: boolean;
  otherAccepted: boolean;
  canRespond: boolean;
  canTakeBack: boolean;
}
/** The items on each side of one of the signed-in person's trade chats, and the trade's status. */
export function getTradeDetails(input: GetTradeDetailsInput): Promise<GetTradeDetailsOutput> {
  const { id, ...rest } = input;
  return api.get<GetTradeDetailsOutput>(`/api/public/conversations/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetUserProfileInput {
  id: string;
}
export interface GetUserProfileOutput {
  name: string;
  avatarUrl: string | null;
  bio: string | null;
  memberSince: number | null;
  tradesCompleted: number;
  rating: number | null;
  reviewCount: number;
  friendCount: number;
  friendship: ("none" | "requested" | "incoming" | "friends" | "__unknown__") | null;
  followerCount: number;
  followingCount: number;
  following: boolean | null;
  items: {
    id: string;
    name: string;
    imageUrl: string | null;
    category: string | null;
    condition: string | null;
    priceMin: number | null;
    priceMax: number | null;
    wants: string[];
    liked: boolean;
    mine: boolean;
    likeCount: number;
  }[];
  webUrl: string;
}
/** Another person's public profile, standing and the listings they have up for trade. */
export function getUserProfile(input: GetUserProfileInput): Promise<GetUserProfileOutput> {
  const { id, ...rest } = input;
  return api.get<GetUserProfileOutput>(`/api/public/users/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"friendship":{"anyOf":{"string":{"enum":["none","requested","incoming","friends"]}}}}}) as GetUserProfileOutput);
}

export interface HideItemInput {
  itemId: string;
}
export interface HideItemOutput {
  id: string;
  itemId: string;
}
/** Hides a listing from the signed-in person for good, until they unhide it in Settings. */
export function hideItem(input: HideItemInput): Promise<HideItemOutput> {
  return api.post<HideItemOutput>(`/api/public/me/hidden-items`, input);
}

export interface ListBlockedPeopleOutput {
  people: {
    userId: string;
    name: string;
    avatarUrl: string | null;
  }[];
}
/** The people the signed-in person blocked, newest first. */
export function listBlockedPeople(): Promise<ListBlockedPeopleOutput> {
  return api.get<ListBlockedPeopleOutput>(`/api/public/me/blocked`);
}

export interface ListConversationsOutput {
  conversations: {
    id: string;
    otherName: string;
    otherAvatarUrl: string | null;
    theirItemName: string | null;
    theirItemImageUrl: string | null;
    myItemImageUrl: string | null;
    lastMessage: string | null;
    updatedAt: string | null;
    status: string | null;
  }[];
}
/** The signed-in person's trade chats, the most recently active first. */
export function listConversations(): Promise<ListConversationsOutput> {
  return api.get<ListConversationsOutput>(`/api/public/me/conversations`);
}

export interface ListHiddenItemsOutput {
  items: {
    id: string;
    itemId: string;
    name: string;
    imageUrl: string | null;
  }[];
}
/** The listings the signed-in person hid, newest first. */
export function listHiddenItems(): Promise<ListHiddenItemsOutput> {
  return api.get<ListHiddenItemsOutput>(`/api/public/me/hidden-items`);
}

export interface ListItemCategoriesOutput {
  categories: string[];
  subcategories: {
    [k: string]: string[] | undefined;
  };
}
/** The categories that have published listings, the fullest first. */
export function listItemCategories(): Promise<ListItemCategoriesOutput> {
  return api.get<ListItemCategoriesOutput>(`/api/public/item-categories`);
}

export interface ListItemLikersInput {
  id: string;
}
export interface ListItemLikersOutput {
  people: {
    userId: string;
    name: string;
    avatarUrl: string | null;
    following: boolean | null;
    rating: number | null;
    reviewCount: number;
    tradesCompleted: number;
  }[];
}
/** The people who liked one of the signed-in person's own listings, newest first. */
export function listItemLikers(input: ListItemLikersInput): Promise<ListItemLikersOutput> {
  const { id, ...rest } = input;
  return api.get<ListItemLikersOutput>(`/api/public/items/${encodeURIComponent(String(id))}/likers` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListItemsInput {
  search?: string;
  category?: string;
  /**
   * @maxItems 30
   */
  categories?: string[];
  subcategories?: {
    /**
     * @maxItems 30
     */
    [k: string]: string[] | undefined;
  };
  /**
   * @maxItems 5
   */
  conditions?: ("New" | "Like New" | "Good" | "Fair" | "Poor")[];
  /**
   * @maxItems 5
   */
  priceRanges?: ("$0-50" | "$50-100" | "$100-250" | "$250-500" | "$500+")[];
  friendsOnly?: boolean;
  followingOnly?: boolean;
  offset?: number;
  matchesFirst?: boolean;
}
export interface ListItemsOutput {
  items: {
    id: string;
    name: string;
    imageUrl: string | null;
    category: string | null;
    condition: string | null;
    priceMin: number | null;
    priceMax: number | null;
    wants: string[];
    liked: boolean;
    mine: boolean;
    likeCount: number;
    myItemId: string | null;
    myItemName: string | null;
    myItemImageUrl: string | null;
  }[];
  nextOffset: number | null;
}
/** Published listings, newest first, optionally narrowed by search text, category, condition, value or the people the caller follows. */
export function listItems(input: ListItemsInput = {}): Promise<ListItemsOutput> {
  return api.get<ListItemsOutput>(`/api/public/items` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListLikedItemsOutput {
  items: {
    id: string;
    name: string;
    imageUrl: string | null;
    category: string | null;
    condition: string | null;
    priceMin: number | null;
    priceMax: number | null;
    wants: string[];
    liked: boolean;
    mine: boolean;
    likeCount: number;
  }[];
}
/** The listings the signed-in person liked, the newest like first. */
export function listLikedItems(): Promise<ListLikedItemsOutput> {
  return api.get<ListLikedItemsOutput>(`/api/public/me/likes`);
}

export interface ListMessagesInput {
  id: string;
}
export interface ListMessagesOutput {
  messages: {
    id: string;
    text: string;
    imageUrls: string[];
    mine: boolean;
    sentAt: string | null;
  }[];
}
/** The messages of one of the signed-in person's trade chats, the newest first. */
export function listMessages(input: ListMessagesInput): Promise<ListMessagesOutput> {
  const { id, ...rest } = input;
  return api.get<ListMessagesOutput>(`/api/public/conversations/${encodeURIComponent(String(id))}/messages` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListMyCompletedTradesOutput {
  trades: {
    id: string;
    otherUserId: string;
    otherName: string;
    otherAvatarUrl: string | null;
    completedAt: string | null;
    theirItems: {
      id: string;
      name: string;
      imageUrl: string | null;
    }[];
    myItems: {
      id: string;
      name: string;
      imageUrl: string | null;
    }[];
    myReview: {
      rating: number;
      comment: string;
    } | null;
    theirReview: {
      rating: number;
      comment: string;
    } | null;
  }[];
}
/** The signed-in person's finished trades with both people's reviews, the most recent first. */
export function listMyCompletedTrades(): Promise<ListMyCompletedTradesOutput> {
  return api.get<ListMyCompletedTradesOutput>(`/api/public/me/trades`);
}

export interface ListMyDraftsOutput {
  drafts: {
    id: string;
    name: string;
    description: string;
    category: string | null;
    condition: string | null;
    priceRange: string | null;
    photoUrls: string[];
    wantsCategories: string[];
    wantsConditions: string[];
    wantsPriceRanges: string[];
    wantsDescription: string;
    subcategory: string;
    wantsSubcategories: {
      /**
       * @maxItems 30
       */
      [k: string]: string[] | undefined;
    };
    savedAt: string | null;
  }[];
  max: number;
}
/** The signed-in person's unfinished listings, the most recently saved first. */
export function listMyDrafts(): Promise<ListMyDraftsOutput> {
  return api.get<ListMyDraftsOutput>(`/api/public/me/drafts`);
}

export interface ListMyFriendRequestsOutput {
  requests: {
    userId: string;
    name: string;
    avatarUrl: string | null;
  }[];
}
/** The people whose friend requests wait for the signed-in person's answer. */
export function listMyFriendRequests(): Promise<ListMyFriendRequestsOutput> {
  return api.get<ListMyFriendRequestsOutput>(`/api/public/me/friend-requests`);
}

export interface ListMyFriendsOutput {
  friends: {
    userId: string;
    name: string;
    avatarUrl: string | null;
  }[];
}
/** The signed-in person's friends, by name. */
export function listMyFriends(): Promise<ListMyFriendsOutput> {
  return api.get<ListMyFriendsOutput>(`/api/public/me/friends`);
}

export interface ListMyMatchesOutput {
  matches: {
    id: string;
    name: string;
    imageUrl: string | null;
    category: string | null;
    condition: string | null;
    priceMin: number | null;
    priceMax: number | null;
    wants: string[];
    liked: boolean;
    mine: boolean;
    likeCount: number;
    myItemId: string;
    myItemName: string;
    myItemImageUrl: string | null;
  }[];
  hasListings: boolean;
}
/** Other people's listings that fit one of the signed-in person's listings both ways, newest first. */
export function listMyMatches(): Promise<ListMyMatchesOutput> {
  return api.get<ListMyMatchesOutput>(`/api/public/me/matches`);
}

export interface ListMyNotificationsOutput {
  notifications: {
    id: string;
    title: string;
    text: string;
    read: boolean;
    createdAt: string | null;
    userId: string | null;
    userName: string | null;
    userAvatarUrl: string | null;
    conversationId: string | null;
  }[];
  unread: number;
}
/** The signed-in person's notifications, the newest first, with how many are unread. */
export function listMyNotifications(): Promise<ListMyNotificationsOutput> {
  return api.get<ListMyNotificationsOutput>(`/api/public/me/notifications`);
}

export interface ListOwnerItemsInput {
  id: string;
}
export interface ListOwnerItemsOutput {
  items: {
    id: string;
    name: string;
    imageUrl: string | null;
    condition: string | null;
    priceMin: number | null;
    priceMax: number | null;
  }[];
}
/** A listing and its owner's other visible listings, the listing itself first, for choosing what to trade for. */
export function listOwnerItems(input: ListOwnerItemsInput): Promise<ListOwnerItemsOutput> {
  const { id, ...rest } = input;
  return api.get<ListOwnerItemsOutput>(`/api/public/items/${encodeURIComponent(String(id))}/owner-items` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListSupportMessagesOutput {
  messages: {
    id: string;
    text: string;
    imageUrls: string[];
    fromSupport: boolean;
    sentAt: string | null;
  }[];
}
/** The signed-in person's chat with customer service, the newest message first. */
export function listSupportMessages(): Promise<ListSupportMessagesOutput> {
  return api.get<ListSupportMessagesOutput>(`/api/public/me/support`);
}

export interface ListUserFollowersInput {
  id: string;
}
export interface ListUserFollowersOutput {
  people: {
    userId: string;
    name: string;
    avatarUrl: string | null;
    following: boolean | null;
    rating: number | null;
    reviewCount: number;
    tradesCompleted: number;
  }[];
}
/** The people who follow someone, newest first. */
export function listUserFollowers(input: ListUserFollowersInput): Promise<ListUserFollowersOutput> {
  const { id, ...rest } = input;
  return api.get<ListUserFollowersOutput>(`/api/public/users/${encodeURIComponent(String(id))}/followers` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListUserFollowingInput {
  id: string;
}
export interface ListUserFollowingOutput {
  people: {
    userId: string;
    name: string;
    avatarUrl: string | null;
    following: boolean | null;
    rating: number | null;
    reviewCount: number;
    tradesCompleted: number;
  }[];
}
/** The people someone follows, newest first. */
export function listUserFollowing(input: ListUserFollowingInput): Promise<ListUserFollowingOutput> {
  const { id, ...rest } = input;
  return api.get<ListUserFollowingOutput>(`/api/public/users/${encodeURIComponent(String(id))}/following` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListUserFriendsInput {
  id: string;
}
export interface ListUserFriendsOutput {
  friends: {
    userId: string;
    name: string;
    avatarUrl: string | null;
  }[];
}
/** Another person's friends, by name. */
export function listUserFriends(input: ListUserFriendsInput): Promise<ListUserFriendsOutput> {
  const { id, ...rest } = input;
  return api.get<ListUserFriendsOutput>(`/api/public/users/${encodeURIComponent(String(id))}/friends` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface MarkMyNotificationsReadOutput {
  read: true | "__unknown__";
}
/** Marks every one of the signed-in person's notifications as read. */
export function markMyNotificationsRead(): Promise<MarkMyNotificationsReadOutput> {
  return api.post<MarkMyNotificationsReadOutput>(`/api/public/me/notifications`).then((data) => _knownEnums(data, {"props":{"read":{"enum":[true]}}}) as MarkMyNotificationsReadOutput);
}

export interface RejectTradeInput {
  id: string;
}
export interface RejectTradeOutput {
  id: string;
  status: string;
  youAccepted: boolean;
  otherAccepted: boolean;
}
/** Rejects a waiting trade the signed-in person is part of, which closes the request for both people. */
export function rejectTrade(input: RejectTradeInput): Promise<RejectTradeOutput> {
  const { id, ...rest } = input;
  return api.post<RejectTradeOutput>(`/api/public/conversations/${encodeURIComponent(String(id))}/reject`, rest);
}

export interface RemoveFriendshipInput {
  id: string;
}
export interface RemoveFriendshipOutput {
  friendship: "none" | "requested" | "incoming" | "friends" | "__unknown__";
}
/** Takes back a friend request the signed-in person sent, or ends a friendship. */
export function removeFriendship(input: RemoveFriendshipInput): Promise<RemoveFriendshipOutput> {
  const { id, ...rest } = input;
  return api.delete<RemoveFriendshipOutput>(`/api/public/users/${encodeURIComponent(String(id))}/friendship` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"friendship":{"enum":["none","requested","incoming","friends"]}}}) as RemoveFriendshipOutput);
}

export interface ReportItemInput {
  id: string;
  reason: "inappropriate_content" | "spam" | "harassment" | "fraud" | "fake_profile" | "other";
  details: string;
}
export interface ReportItemOutput {
  reported: boolean;
}
/** Reports a listing to SwapsCircle's admins with a reason and a description. */
export function reportItem(input: ReportItemInput): Promise<ReportItemOutput> {
  const { id, ...rest } = input;
  return api.post<ReportItemOutput>(`/api/public/items/${encodeURIComponent(String(id))}/report`, rest);
}

export interface ReportUserInput {
  id: string;
  reason: "inappropriate_content" | "spam" | "harassment" | "fraud" | "fake_profile" | "other";
  details: string;
}
export interface ReportUserOutput {
  reported: boolean;
}
/** Reports a person to SwapsCircle's admins with a reason and a description. */
export function reportUser(input: ReportUserInput): Promise<ReportUserOutput> {
  const { id, ...rest } = input;
  return api.post<ReportUserOutput>(`/api/public/users/${encodeURIComponent(String(id))}/report`, rest);
}

export interface RequestFriendInput {
  id: string;
}
export interface RequestFriendOutput {
  friendship: "none" | "requested" | "incoming" | "friends" | "__unknown__";
}
/** Sends someone a friend request from the signed-in person. */
export function requestFriend(input: RequestFriendInput): Promise<RequestFriendOutput> {
  const { id, ...rest } = input;
  return api.post<RequestFriendOutput>(`/api/public/users/${encodeURIComponent(String(id))}/friendship`, rest).then((data) => _knownEnums(data, {"props":{"friendship":{"enum":["none","requested","incoming","friends"]}}}) as RequestFriendOutput);
}

export interface SaveMyDraftInput {
  name: string;
  description: string;
  category: string;
  condition: ("New" | "Like New" | "Good" | "Fair" | "Poor") | null;
  priceRange: ("$0-50" | "$50-100" | "$100-250" | "$250-500" | "$500+") | null;
  /**
   * @maxItems 6
   */
  photoUrls: string[];
  /**
   * @maxItems 20
   */
  wantsCategories: string[];
  /**
   * @maxItems 5
   */
  wantsConditions: ("New" | "Like New" | "Good" | "Fair" | "Poor")[];
  /**
   * @maxItems 5
   */
  wantsPriceRanges: ("$0-50" | "$50-100" | "$100-250" | "$250-500" | "$500+")[];
  wantsDescription: string;
  subcategory: string;
  wantsSubcategories: {
    /**
     * @maxItems 30
     */
    [k: string]: string[] | undefined;
  };
}
export interface SaveMyDraftOutput {
  id: string;
  name: string;
  description: string;
  category: string | null;
  condition: string | null;
  priceRange: string | null;
  photoUrls: string[];
  wantsCategories: string[];
  wantsConditions: string[];
  wantsPriceRanges: string[];
  wantsDescription: string;
  subcategory: string;
  wantsSubcategories: {
    /**
     * @maxItems 30
     */
    [k: string]: string[] | undefined;
  };
  savedAt: string | null;
}
/** Keeps an unfinished listing for later; a person can keep five. */
export function saveMyDraft(input: SaveMyDraftInput): Promise<SaveMyDraftOutput> {
  return api.post<SaveMyDraftOutput>(`/api/public/me/drafts`, input);
}

export interface SendMessageInput {
  id: string;
  text?: string;
  /**
   * @maxItems 3
   */
  photos?: string[];
}
export interface SendMessageOutput {
  id: string;
  text: string;
  imageUrls: string[];
  mine: boolean;
  sentAt: string | null;
}
/** Sends a message, with text, photos or both, in one of the signed-in person's trade chats. */
export function sendMessage(input: SendMessageInput): Promise<SendMessageOutput> {
  const { id, ...rest } = input;
  return api.post<SendMessageOutput>(`/api/public/conversations/${encodeURIComponent(String(id))}/messages`, rest);
}

export interface SendSupportMessageInput {
  text?: string;
  /**
   * @maxItems 3
   */
  photos?: string[];
}
export interface SendSupportMessageOutput {
  id: string;
  text: string;
  imageUrls: string[];
  fromSupport: boolean;
  sentAt: string | null;
}
/** Sends a message from the signed-in person to customer service, starting their support chat when there is none. */
export function sendSupportMessage(input: SendSupportMessageInput = {}): Promise<SendSupportMessageOutput> {
  return api.post<SendSupportMessageOutput>(`/api/public/me/support`, input);
}

export interface SetItemLikedInput {
  id: string;
  liked: boolean;
}
export interface SetItemLikedOutput {
  liked: boolean;
}
/** Likes or unlikes a listing for the signed-in person. */
export function setItemLiked(input: SetItemLikedInput): Promise<SetItemLikedOutput> {
  const { id, ...rest } = input;
  return api.put<SetItemLikedOutput>(`/api/public/items/${encodeURIComponent(String(id))}/like`, rest);
}

export interface SuggestTradeInput {
  id: string;
  /**
   * @minItems 1
   * @maxItems 10
   */
  offeredItemIds: string[];
  /**
   * @maxItems 10
   */
  wantedItemIds?: string[];
}
export interface SuggestTradeOutput {
  conversationId: string;
  otherName: string;
}
/** Offers the signed-in person's own items for a listing and opens the trade chat with its owner. */
export function suggestTrade(input: SuggestTradeInput): Promise<SuggestTradeOutput> {
  const { id, ...rest } = input;
  return api.post<SuggestTradeOutput>(`/api/public/items/${encodeURIComponent(String(id))}/trade`, rest);
}

export interface TakeBackTradeAcceptanceInput {
  id: string;
}
export interface TakeBackTradeAcceptanceOutput {
  id: string;
  status: string;
  youAccepted: boolean;
  otherAccepted: boolean;
}
/** Takes back the signed-in person's acceptance while the trade still waits on the other person. */
export function takeBackTradeAcceptance(input: TakeBackTradeAcceptanceInput): Promise<TakeBackTradeAcceptanceOutput> {
  const { id, ...rest } = input;
  return api.post<TakeBackTradeAcceptanceOutput>(`/api/public/conversations/${encodeURIComponent(String(id))}/take-back`, rest);
}

export interface UnblockPersonInput {
  userId: string;
}
export interface UnblockPersonOutput {
  userId: string;
}
/** Removes the signed-in person's block on someone. */
export function unblockPerson(input: UnblockPersonInput): Promise<UnblockPersonOutput> {
  const { userId, ...rest } = input;
  return api.delete<UnblockPersonOutput>(`/api/public/me/blocked/${encodeURIComponent(String(userId))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface UnfollowUserInput {
  id: string;
}
export interface UnfollowUserOutput {
  following: boolean;
  followerCount: number;
}
/** The signed-in person stops following someone. */
export function unfollowUser(input: UnfollowUserInput): Promise<UnfollowUserOutput> {
  const { id, ...rest } = input;
  return api.delete<UnfollowUserOutput>(`/api/public/users/${encodeURIComponent(String(id))}/follow` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface UnhideItemInput {
  id: string;
}
export interface UnhideItemOutput {
  id: string;
}
/** Shows a hidden listing to the signed-in person again. */
export function unhideItem(input: UnhideItemInput): Promise<UnhideItemOutput> {
  const { id, ...rest } = input;
  return api.delete<UnhideItemOutput>(`/api/public/me/hidden-items/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface UpdateMyDraftInput {
  name: string;
  description: string;
  category: string;
  condition: ("New" | "Like New" | "Good" | "Fair" | "Poor") | null;
  priceRange: ("$0-50" | "$50-100" | "$100-250" | "$250-500" | "$500+") | null;
  /**
   * @maxItems 6
   */
  photoUrls: string[];
  /**
   * @maxItems 20
   */
  wantsCategories: string[];
  /**
   * @maxItems 5
   */
  wantsConditions: ("New" | "Like New" | "Good" | "Fair" | "Poor")[];
  /**
   * @maxItems 5
   */
  wantsPriceRanges: ("$0-50" | "$50-100" | "$100-250" | "$250-500" | "$500+")[];
  wantsDescription: string;
  subcategory: string;
  wantsSubcategories: {
    /**
     * @maxItems 30
     */
    [k: string]: string[] | undefined;
  };
  id: string;
}
export interface UpdateMyDraftOutput {
  id: string;
  name: string;
  description: string;
  category: string | null;
  condition: string | null;
  priceRange: string | null;
  photoUrls: string[];
  wantsCategories: string[];
  wantsConditions: string[];
  wantsPriceRanges: string[];
  wantsDescription: string;
  subcategory: string;
  wantsSubcategories: {
    /**
     * @maxItems 30
     */
    [k: string]: string[] | undefined;
  };
  savedAt: string | null;
}
/** Saves changes to one of the signed-in person's unfinished listings. */
export function updateMyDraft(input: UpdateMyDraftInput): Promise<UpdateMyDraftOutput> {
  const { id, ...rest } = input;
  return api.put<UpdateMyDraftOutput>(`/api/public/me/drafts/${encodeURIComponent(String(id))}`, rest);
}

export interface UpdateMyItemInput {
  name: string;
  description: string;
  category: string;
  condition: "New" | "Like New" | "Good" | "Fair" | "Poor";
  priceRange: "$0-50" | "$50-100" | "$100-250" | "$250-500" | "$500+";
  /**
   * @minItems 1
   * @maxItems 6
   */
  photoUrls: string[];
  /**
   * @minItems 1
   * @maxItems 20
   */
  wantsCategories: string[];
  /**
   * @minItems 1
   * @maxItems 5
   */
  wantsConditions: ("New" | "Like New" | "Good" | "Fair" | "Poor")[];
  /**
   * @minItems 1
   * @maxItems 5
   */
  wantsPriceRanges: ("$0-50" | "$50-100" | "$100-250" | "$250-500" | "$500+")[];
  wantsDescription?: string;
  subcategory?: string;
  wantsSubcategories?: {
    /**
     * @maxItems 30
     */
    [k: string]: string[] | undefined;
  };
  id: string;
}
export interface UpdateMyItemOutput {
  id: string;
  name: string;
  description: string;
  category: string | null;
  condition: string | null;
  priceRange: string | null;
  photoUrls: string[];
  wantsCategories: string[];
  wantsConditions: string[];
  wantsPriceRanges: string[];
  wantsDescription: string;
  subcategory: string;
  wantsSubcategories: {
    /**
     * @maxItems 30
     */
    [k: string]: string[] | undefined;
  };
}
/** Saves changes to one of the signed-in person's own published listings. */
export function updateMyItem(input: UpdateMyItemInput): Promise<UpdateMyItemOutput> {
  const { id, ...rest } = input;
  return api.put<UpdateMyItemOutput>(`/api/public/me/items/${encodeURIComponent(String(id))}`, rest);
}

export interface UpdateMyProfileInput {
  username?: string;
  bio?: string;
  location?: string;
  photo?: string;
}
export interface UpdateMyProfileOutput {
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  location: string | null;
}
/** Changes the signed-in person's username, bio, ZIP code or profile photo. */
export function updateMyProfile(input: UpdateMyProfileInput = {}): Promise<UpdateMyProfileOutput> {
  return api.patch<UpdateMyProfileOutput>(`/api/public/me/profile`, input);
}

export interface UploadItemPhotoInput {
  photo: string;
}
export interface UploadItemPhotoOutput {
  url: string;
}
/** Stores one photo for a listing the signed-in person is posting or changing. */
export function uploadItemPhoto(input: UploadItemPhotoInput): Promise<UploadItemPhotoOutput> {
  return api.post<UploadItemPhotoOutput>(`/api/public/me/item-photos`, input);
}
