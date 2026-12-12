// The paint box. Every picture is made from these colours only, chosen to stay
// easy to tell apart on a small screen. Each colour also has a symbol, drawn
// on pixels and chisels when "Colour symbols" is on (colour-blind friendly).

export const COLORS = {
  R: { name: 'Cherry', hex: '#ff4b5f', symbol: 'circle' },
  O: { name: 'Tangerine', hex: '#ff9634', symbol: 'triangle' },
  Y: { name: 'Lemon', hex: '#ffd23c', symbol: 'star' },
  L: { name: 'Lime', hex: '#a6dc3a', symbol: 'plus' },
  G: { name: 'Leaf', hex: '#25b862', symbol: 'diamond' },
  T: { name: 'Lagoon', hex: '#19c4b4', symbol: 'ring' },
  S: { name: 'Sky', hex: '#58c1ff', symbol: 'drop' },
  B: { name: 'Cobalt', hex: '#3d5ff0', symbol: 'square' },
  P: { name: 'Grape', hex: '#9254f2', symbol: 'cross' },
  K: { name: 'Bubblegum', hex: '#ff7ec3', symbol: 'heart' },
  N: { name: 'Cocoa', hex: '#9a5c34', symbol: 'bars' },
  W: { name: 'Snow', hex: '#fbf8f1', symbol: 'dots' },
  D: { name: 'Ink', hex: '#3b3153', symbol: 'hex' },
  E: { name: 'Stone', hex: '#9ba3b8', symbol: 'chevron' },
};

export const KEYS = Object.keys(COLORS);
