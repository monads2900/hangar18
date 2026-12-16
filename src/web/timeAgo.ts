const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;

/** How long ago a time was, the way the media cards show it: `12 min ago`, `3 h ago`, `4 days ago`. */
const timeAgo = (then: number, now: number) => {
  const ago = now - then;
  if (ago < MINUTE) return 'just now';
  if (ago < HOUR) return `${Math.floor(ago / MINUTE)} min ago`;
  if (ago < DAY) return `${Math.floor(ago / HOUR)} h ago`;
  if (ago < WEEK) return count(Math.floor(ago / DAY), 'day');
  if (ago < MONTH) return count(Math.floor(ago / WEEK), 'week');
  return count(Math.floor(ago / MONTH), 'month');
};

export { timeAgo };
