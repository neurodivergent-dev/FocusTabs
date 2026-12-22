/** Mix a #RRGGBB colour with black or white. `amount` is 0 (unchanged) to 1. Other formats are returned as they are. */
export const mixColor = (color: string, target: 'black' | 'white', amount: number): string => {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const end = target === 'white' ? 255 : 0;
  const channels = [1, 3, 5].map((i) => {
    const value = parseInt(color.slice(i, i + 2), 16);
    return Math.round(value + (end - value) * amount).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
};

/** Soft fill and readable text of a calendar day, both derived from its status colour. */
export const dayColors = (color: string, isDarkMode: boolean, isComplete: boolean) => ({
  background: color + (isDarkMode ? (isComplete ? '38' : '2E') : isComplete ? '30' : '26'),
  text: isDarkMode ? mixColor(color, 'white', 0.45) : mixColor(color, 'black', 0.6),
});
