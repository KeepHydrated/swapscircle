const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// When a message was sent, such as "Dec 18, 2026 2:41 AM": always 12-hour, in the phone's own time zone.
export function sentLabel(sentAt: string | null): string {
  const at = sentAt ? new Date(sentAt) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  const minutes = String(at.getMinutes()).padStart(2, "0");
  return `${MONTHS[at.getMonth()]} ${at.getDate()}, ${at.getFullYear()} ${at.getHours() % 12 || 12}:${minutes} ${at.getHours() < 12 ? "AM" : "PM"}`;
}
