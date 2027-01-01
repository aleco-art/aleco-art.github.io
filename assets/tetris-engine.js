export const COLS = 10, ROWS = 18;
export const COLORS = {I:'#62e9ef',O:'#f5da65',T:'#bb8cff',S:'#a4ef7c',Z:'#f47c8a',J:'#779bff',L:'#f4b46b'};
export const SHAPES = {I:[[1,1,1,1]], O:[[1,1],[1,1]], T:[[0,1,0],[1,1,1]], S:[[0,1,1],[1,1,0]], Z:[[1,1,0],[0,1,1]], J:[[1,0,0],[1,1,1]], L:[[0,0,1],[1,1,1]]};
export const emptyBoard = () => Array.from({length:ROWS}, () => Array(COLS).fill(null));
export function createPiece(type) { const cells=SHAPES[type].map(row=>[...row]); return {type,cells,x:Math.floor((COLS-cells[0].length)/2),y:0}; }
export function fits(board,piece) {return piece.cells.every((row,y)=>row.every((v,x)=>!v || (piece.x+x>=0 && piece.x+x<COLS && piece.y+y<ROWS && (piece.y+y<0 || !board[piece.y+y][piece.x+x]))));}
export function rotate(board,piece) {
  const cells=piece.cells[0].map((_,x)=>piece.cells.map(row=>row[x]).reverse());
  for (const offset of [0,-1,1,-2,2]) {const candidate={...piece,cells,x:piece.x+offset};if(fits(board,candidate))return candidate;}
  return piece;
}
export function lock(board,piece) {
  const next=board.map(row=>[...row]); let overflow=false;
  piece.cells.forEach((row,y)=>row.forEach((v,x)=>{if(v){if(piece.y+y<0)overflow=true;else next[piece.y+y][piece.x+x]=piece.type;}}));
  const remaining=next.filter(row=>row.some(v=>!v));const cleared=ROWS-remaining.length;
  return {board:[...Array.from({length:cleared},()=>Array(COLS).fill(null)),...remaining],cleared,overflow};
}
export function ghost(board,piece) {let p={...piece};while(fits(board,{...p,y:p.y+1}))p.y++;return p;}
export function makeBag(random=Math.random) {const bag=Object.keys(SHAPES);for(let i=bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}return bag;}
