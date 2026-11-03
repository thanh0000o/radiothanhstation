// The display colour changes per visit, like on thanhlambeetstwee.com.
export const PALETTES = [
  { name: 'blue', highlight: '#00ffff' },
  { name: 'green', highlight: '#b6ff79' },
  { name: 'violet', highlight: '#d8b4ff' },
  { name: 'rose', highlight: '#ffb9db' },
  { name: 'lime', highlight: '#e0ff83' },
];

export const pickPalette = () => PALETTES[Math.floor(Math.random() * PALETTES.length)];
