import {
  acceptTrade as realAccept,
  cancelTradeRequest as realCancel,
  getTradeDetails as realDetails,
  listMessages as realMessages,
  rejectTrade as realReject,
  sendMessage as realSend,
  takeBackTradeAcceptance as realTakeBack,
  type GetTradeDetailsOutput,
  type ListConversationsOutput,
  type ListMessagesOutput,
  type SendMessageInput,
} from "@/lib/api.gen";

// Made-up trade chats for trying Accept, Reject, Finalize and Take it back in the preview.
// They live on the phone only: nothing is saved, nobody is notified, and they start over on reload.
type Conversation = ListConversationsOutput["conversations"][number];
type Message = ListMessagesOutput["messages"][number];
type Chat = { trade: GetTradeDetailsOutput; messages: Message[] };

const photo = (id: string) => `https://images.unsplash.com/${id}?w=300&q=70&auto=format&fit=crop`;
const PREFIX = "sample-chat-";
export const isSampleChat = (id: string) => id.startsWith(PREFIX);

let count = 0;
const message = (text: string, mine: boolean, sentAt = new Date().toISOString()): Message => ({
  id: `sample-message-${++count}`,
  text,
  imageUrls: [],
  mine,
  sentAt,
});

const chat = (n: number, otherName: string, otherAccepted: boolean, theirs: [string, string], mine: [string, string], sentAt: string, youAsked = false): Chat => ({
  trade: {
    id: `${PREFIX}${n}`,
    otherName,
    otherAvatarUrl: null,
    otherUserId: null,
    status: "pending",
    // Ids no listing has, so the items show without opening anything.
    theirItems: [{ id: `sample-chat-item-${n}a`, name: theirs[0], imageUrl: photo(theirs[1]) }],
    myItems: [{ id: `sample-chat-item-${n}b`, name: mine[0], imageUrl: photo(mine[1]) }],
    canCancel: false,
    youAccepted: false,
    otherAccepted,
    canRespond: true,
    canTakeBack: false,
  },
  // Newest first, as the chat lists them.
  messages: [
    ...(otherAccepted ? [message("✅ I've accepted the trade.", false, sentAt)] : []),
    youAsked
      ? message(`Hi! Would you trade your ${theirs[0]} for my ${mine[0]}?`, true, sentAt)
      : message(`Hi! Would you trade your ${mine[0]} for my ${theirs[0]}?`, false, sentAt),
  ],
});

const chats: Chat[] = [
  // They asked: you answer with Reject or Accept.
  chat(1, "Maya R (sample)", false, ["Mixing Console", "photo-1598488035139-bdbb2231ce04"], ["Film Camera", "photo-1452780212940-6f5c0d14d848"], "2026-12-26T18:20:00.000Z"),
  // They asked and already accepted: you answer with Reject or Finalize.
  chat(2, "Jordan P (sample)", true, ["Game Controller", "photo-1486572788966-cfd3df1f5b42"], ["Wrist Watch", "photo-1522312346375-d1a52e2b99b3"], "2026-12-25T15:05:00.000Z"),
  // You asked and they accepted: you confirm with Finalize, or back out with Reject.
  chat(3, "Priya S (sample)", true, ["Road Bike", "photo-1485965120184-e220f721d03e"], ["Electric Guitar", "photo-1510915361894-db8b60106cb1"], "2026-12-24T20:40:00.000Z", true),
];

const find = (id: string) => {
  const found = chats.find((entry) => entry.trade.id === id);
  if (!found) throw new Error("No such sample chat");
  return found;
};
const say = (entry: Chat, text: string) => {
  entry.messages = [message(text, true), ...entry.messages];
  const { id, status, youAccepted, otherAccepted } = entry.trade;
  return { id, status: status ?? "pending", youAccepted, otherAccepted };
};

/** The sample chats as rows for the Messages list. */
export function sampleConversations(): Conversation[] {
  return chats.map(({ trade, messages }) => ({
    id: trade.id,
    otherName: trade.otherName,
    otherAvatarUrl: null,
    theirItemName: trade.theirItems[0]?.name ?? null,
    theirItemImageUrl: trade.theirItems[0]?.imageUrl ?? null,
    myItemImageUrl: trade.myItems[0]?.imageUrl ?? null,
    lastMessage: messages[0]?.text ?? null,
    updatedAt: messages[0]?.sentAt ?? null,
    status: trade.status,
  }));
}

// The same calls the chat makes, answered from the samples above when the chat is one of them.
export const getTradeDetails: typeof realDetails = async (input) => (isSampleChat(input.id) ? { ...find(input.id).trade } : realDetails(input));

export const listMessages: typeof realMessages = async (input) => (isSampleChat(input.id) ? { messages: [...find(input.id).messages] } : realMessages(input));

export const sendMessage: typeof realSend = async (input: SendMessageInput) => {
  if (!isSampleChat(input.id)) return realSend(input);
  const entry = find(input.id);
  const sent = message(input.text ?? "Sent 1 image", true);
  entry.messages = [sent, ...entry.messages];
  return sent;
};

export const acceptTrade: typeof realAccept = async (input) => {
  if (!isSampleChat(input.id)) return realAccept(input);
  const entry = find(input.id);
  const done = entry.trade.otherAccepted;
  entry.trade = { ...entry.trade, youAccepted: true, canRespond: false, canTakeBack: !done, status: done ? "completed" : "pending" };
  return say(entry, done ? "🎉 Trade completed! Both parties have accepted." : "✅ I've accepted the trade.");
};

export const rejectTrade: typeof realReject = async (input) => {
  if (!isSampleChat(input.id)) return realReject(input);
  const entry = find(input.id);
  entry.trade = { ...entry.trade, status: "rejected", canRespond: false, canTakeBack: false };
  return say(entry, "❌ I've declined the trade request.");
};

export const takeBackTradeAcceptance: typeof realTakeBack = async (input) => {
  if (!isSampleChat(input.id)) return realTakeBack(input);
  const entry = find(input.id);
  entry.trade = { ...entry.trade, youAccepted: false, canRespond: true, canTakeBack: false };
  return say(entry, "↩️ I've taken back my acceptance.");
};

export const cancelTradeRequest: typeof realCancel = realCancel;
