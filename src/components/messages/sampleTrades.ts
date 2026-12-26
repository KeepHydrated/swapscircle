// Made-up chats that show every state the bottom of the trade details panel can be in.
// They exist only in the browser, only in previews, and never touch real trades.
export type SampleTradeState =
  | 'received'
  | 'sent'
  | 'they-accepted'
  | 'you-accepted'
  | 'both-accepted'
  | 'completed-review'
  | 'completed'
  | 'rejected';

export const SAMPLE_ME = 'sample-me';

export interface SampleTrade {
  sampleId: string;
  sampleState: SampleTradeState;
  stateLabel: string;
  partnerProfile: { id: string; username: string; avatar_url: string; created_at: string };
  theirItem: Record<string, unknown>;
  myItem: Record<string, unknown>;
  messages: { id: string; message: string; sender_id: string; created_at: string }[];
}

const photo = (id: string, w = 800) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

const item = (id: string, name: string, img: string, category: string, condition: string, min: number, max: number, description: string) => ({
  id,
  name,
  image: photo(img),
  image_url: photo(img),
  image_urls: [photo(img)],
  category,
  condition,
  price_range_min: min,
  price_range_max: max,
  description,
});

const mine = item('sample-my-item', 'Polaroid Camera', '1526170375885-4d8ecf77b99f', 'Electronics', 'Good', 50, 100, 'Instant camera in working order, comes with a strap.');

const make = (
  n: number,
  sampleState: SampleTradeState,
  stateLabel: string,
  username: string,
  avatar: string,
  theirItem: ReturnType<typeof item>,
  lines: [boolean, string][],
): SampleTrade => ({
  sampleId: `sample-trade-${n}`,
  sampleState,
  stateLabel,
  partnerProfile: { id: `sample-user-${n}`, username, avatar_url: photo(avatar, 150), created_at: '2025-03-01T12:00:00Z' },
  theirItem,
  myItem: mine,
  messages: lines.map(([fromMe, message], i) => ({
    id: `sample-trade-${n}-m${i}`,
    message,
    sender_id: fromMe ? SAMPLE_ME : `sample-user-${n}`,
    created_at: '2026-12-20T12:00:00Z',
  })),
});

export const SAMPLE_TRADES: SampleTrade[] = [
  make(1, 'received', 'They sent you a request', 'Maya R', '1544005313-94ddf0286df2',
    item('sample-their-1', 'Mountain Bike', '1485965120184-e220f721d03e', 'Sports', 'Good', 100, 250, 'Trail bike, recently tuned up.'),
    [[false, "Hi! I'd love to trade my bike for your camera."], [false, 'Let me know what you think.']]),
  make(2, 'sent', 'You sent a request', 'Jordan P', '1507003211169-0a1dd7228f2d',
    item('sample-their-2', 'Camping Tent', '1478131143081-80f7f84ca84d', 'Outdoors', 'Like New', 50, 100, 'Four-person tent, used twice.'),
    [[true, 'Hey, would you trade your tent for my camera?']]),
  make(3, 'they-accepted', 'They accepted, your turn', 'Sofia L', '1438761681033-6461ffad8d80',
    item('sample-their-3', 'Hiking Backpack', '1553062407-98eeb64c6a62', 'Outdoors', 'Good', 50, 100, '65L pack with rain cover.'),
    [[true, 'Would you swap the backpack for my camera?'], [false, "✅ I've accepted the trade."]]),
  make(4, 'you-accepted', 'You accepted, waiting on them', 'Devon K', '1500648767791-00dcc994a43e',
    item('sample-their-4', 'Snowboard', '1551698618-1dfe5d97d256', 'Sports', 'Good', 100, 250, '158cm board with bindings.'),
    [[false, 'Trade my snowboard for your camera?'], [true, "✅ I've accepted the trade."]]),
  make(5, 'both-accepted', 'Both accepted, saving', 'Emma T', '1487412720507-e7ab37603c6f',
    item('sample-their-5', 'Designer Watch', '1522312346375-d1a52e2b99b3', 'Accessories', 'Like New', 100, 250, 'Barely worn, with box.'),
    [[false, "✅ I've accepted the trade."], [true, "✅ I've accepted the trade."]]),
  make(6, 'completed-review', 'Completed, review still open', 'Tom A', '1463453091185-61582044d556',
    item('sample-their-6', 'Film Camera', '1452780212940-6f5c0d14d848', 'Electronics', 'Good', 50, 100, '35mm camera with lens.'),
    [[false, '🎉 Trade completed! Both parties have accepted.'], [true, 'Thanks, great trading with you!']]),
  make(7, 'completed', 'Completed', 'Lisa P', '1535713875002-d1d0cf377fde',
    item('sample-their-7', 'Vintage Record Collection', '1598488035139-bdbb2231ce04', 'Entertainment', 'Good', 50, 100, 'About 30 records from the 70s.'),
    [[true, '🎉 Trade completed! Both parties have accepted.'], [false, 'Enjoy the camera!']]),
  make(8, 'rejected', 'Rejected', 'Mike J', '1506794778202-cad84cf45f1d',
    item('sample-their-8', 'Golf Club Set', '1535131749006-b7f58c99034b', 'Sports', 'Good', 100, 250, 'Full set with bag.'),
    [[true, 'Would you trade the clubs for my camera?'], [false, "❌ I've rejected the trade."]]),
];

export type SampleTradeAction = 'accept' | 'reject' | 'take-back' | 'finalize' | 'review';

const STATE_LABELS: Record<SampleTradeState, string> = {
  received: 'They sent you a request',
  sent: 'You sent a request',
  'they-accepted': 'They accepted, your turn',
  'you-accepted': 'You accepted, waiting on them',
  'both-accepted': 'Both accepted, saving',
  'completed-review': 'Completed, review still open',
  completed: 'Completed',
  rejected: 'Rejected',
};

// What a button press does to a sample chat, mirroring a real trade: the new state and the chat note
// it posts. Returns the same chat when the button does not apply. Nothing here is ever saved.
export function nextSampleTrade(trade: SampleTrade, action: SampleTradeAction): SampleTrade {
  const from = trade.sampleState;
  let to: SampleTradeState | null = null;
  let note: string | null = null;
  if (action === 'accept' && from === 'received') {
    to = 'you-accepted';
    note = "✅ I've accepted the trade.";
  } else if (action === 'accept' && from === 'they-accepted') {
    to = 'both-accepted';
    note = '🎉 Trade completed! Both parties have accepted.';
  } else if (action === 'finalize' && from === 'both-accepted') {
    to = 'completed-review';
  } else if (action === 'review' && from === 'completed-review') {
    to = 'completed';
  } else if (action === 'take-back' && from === 'you-accepted') {
    to = 'received';
    note = "↩️ I've taken back my acceptance.";
  } else if (action === 'reject' && from === 'sent') {
    to = 'rejected';
    note = "❌ I've cancelled the trade request.";
  } else if (action === 'reject' && (from === 'received' || from === 'they-accepted')) {
    to = 'rejected';
    note = "❌ I've declined the trade request.";
  }
  if (!to) return trade;
  return {
    ...trade,
    sampleState: to,
    stateLabel: STATE_LABELS[to],
    messages: note
      ? [...trade.messages, { id: `${trade.sampleId}-m${trade.messages.length}`, message: note, sender_id: SAMPLE_ME, created_at: new Date().toISOString() }]
      : trade.messages,
  };
}

// Sample chats show in previews only, never on the published site.
export const showSampleTrades = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host.startsWith('id-preview--') || host.endsWith('.lovableproject.com');
};
