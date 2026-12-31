// Our own blocky lettering for the title, so no font has to be downloaded.
const glyphs: Record<string, string> = {
  E: '1111 1000 1110 1000 1111',
  C: '0111 1000 1000 1000 0111',
  H: '1001 1001 1111 1001 1001',
  O: '0110 1001 1001 1001 0110',
  B: '1110 1001 1110 1001 1110',
  U: '1001 1001 1001 1001 0110',
  T: '11111 00100 00100 00100 00100',
  N: '1001 1101 1011 1001 1001',
};

/** An SVG of the words. "Echo" trails a faint copy of itself. */
export function pixelTitle(words: string): string {
  let x = 0;
  let squares = '';
  for (const letter of words) {
    const rows = glyphs[letter]?.split(' ');
    if (!rows) {
      x += 3;
      continue;
    }
    rows.forEach((row, y) => {
      [...row].forEach((bit, i) => {
        if (bit === '1') squares += `M${x + i} ${y}h1v1h-1z`;
      });
    });
    x += rows[0]!.length + 1;
  }
  return `<svg viewBox="-0.2 -0.2 ${x + 0.6} 6" aria-hidden="true">
    <path d="${squares}" fill="#6fe0d0" opacity="0.45" transform="translate(0.45 0.45)"/>
    <path d="${squares}" fill="#ffb347"/></svg>`;
}
