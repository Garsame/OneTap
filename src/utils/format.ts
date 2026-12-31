/** Cents to "$1,234.50". Whole dollars keep their decimals so columns line up. */
export const formatUsd = (cents: number) =>
  `${cents < 0 ? '−' : ''}$${(Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Dollars, no cents, for large figures. */
export const formatDollars = (dollars: number) =>
  `${dollars < 0 ? '−' : ''}$${Math.round(Math.abs(dollars)).toLocaleString('en-US')}`;

export const compactDollars = (dollars: number) => {
  const a = Math.abs(dollars);
  const s = a >= 1e6 ? `${+(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `${+(a / 1e3).toFixed(1)}K` : Math.round(a).toLocaleString('en-US');
  return `${dollars < 0 ? '−' : ''}$${s}`;
};

export const formatTime = (ms: number) =>
  new Date(ms).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
