import {COLS,ROWS,COLORS,SHAPES,emptyBoard,createPiece,fits,rotate,lock,ghost,makeBag} from './tetris-engine.js';
const game=document.querySelector('[data-tetris]');
if(game){
  const es=document.documentElement.lang==='es';
  const canvas=game.querySelector('.tetris-board'),ctx=canvas.getContext('2d');
  const preview=game.querySelector('.tetris-next'),nextCtx=preview.getContext('2d');
  const overlay=game.querySelector('.tetris-overlay'),message=game.querySelector('.tetris-message');
  const startButton=game.querySelector('.tetris-start'),pauseButton=game.querySelector('.tetris-pause');
  const status=game.querySelector('.tetris-status');
  let held=null,gesture=null;
  function releaseControl(){if(held){clearTimeout(held.timer);held.button.classList.remove('is-held');held=null;}}
  let board=emptyBoard(),piece=null,next=null,bag=[],score=0,lines=0,best=0,state='idle',timer=null;
  try{best=Number(localStorage.getItem('aleko-tetris-best'))||0;}catch{}
  const take=()=>{if(!bag.length)bag=makeBag();return bag.pop();};
  const level=()=>Math.floor(lines/10)+1;
  function stats(){for(const [name,value] of Object.entries({score,lines,level:level(),best}))game.querySelector('[data-'+name+']').textContent=String(value).padStart(name==='score'||name==='best'?5:2,'0');}
  function block(context,x,y,type,size=24,outline=false){
    const color=COLORS[type];context.fillStyle=outline?'#101c18':color;
    context.fillRect(x*size+1,y*size+1,size-2,size-2);
    if(outline){context.strokeStyle=color;context.lineWidth=1;context.strokeRect(x*size+3,y*size+3,size-6,size-6);}
    else{context.fillStyle='#ffffff40';context.fillRect(x*size+2,y*size+2,size-4,3);context.fillStyle='#00000038';context.fillRect(x*size+2,y*size+size-5,size-4,3);}
  }
  function drawPiece(context,p,outline=false){p.cells.forEach((row,y)=>row.forEach((v,x)=>{if(v&&p.y+y>=0)block(context,p.x+x,p.y+y,p.type,24,outline);}));}
  function draw(){
    ctx.fillStyle='#050707';ctx.fillRect(0,0,240,432);ctx.strokeStyle='#141b19';ctx.lineWidth=1;
    for(let x=0;x<=COLS;x++){ctx.beginPath();ctx.moveTo(x*24+.5,0);ctx.lineTo(x*24+.5,432);ctx.stroke();}
    for(let y=0;y<=ROWS;y++){ctx.beginPath();ctx.moveTo(0,y*24+.5);ctx.lineTo(240,y*24+.5);ctx.stroke();}
    board.forEach((row,y)=>row.forEach((v,x)=>{if(v)block(ctx,x,y,v);}));
    if(piece){drawPiece(ctx,ghost(board,piece),true);drawPiece(ctx,piece);}
    nextCtx.clearRect(0,0,96,72);
    if(next){const cells=SHAPES[next],p={type:next,cells,x:(4-cells[0].length)/2,y:(3-cells.length)/2};drawPiece(nextCtx,p);}
  }
  function stopTimer(){clearTimeout(timer);timer=null;}
  function schedule(){stopTimer();if(state==='playing')timer=setTimeout(()=>{step();schedule();},Math.max(70,360-(level()-1)*40));}
  function saveBest(){if(score>best){best=score;try{localStorage.setItem('aleko-tetris-best',String(best));}catch{}}}
  function setState(value){
    releaseControl();gesture=null;
    state=value;game.dataset.status=state;overlay.hidden=state==='playing';
    pauseButton.disabled=state==='idle'||state==='over';pauseButton.textContent=state==='paused'?(es?'Seguir':'Resume'):(es?'Pausa':'Pause');
    if(state==='paused'){message.textContent=es?'En pausa':'Paused';startButton.textContent=es?'Seguir':'Resume';status.textContent=es?'Partida en pausa.':'Game paused.';}
    if(state==='over'){message.textContent=es?'Fin de partida':'Game over';startButton.textContent=es?'Otra partida':'Play again';status.textContent=(es?'Fin de partida. Puntos: ':'Game over. Score: ')+score;}
    if(state==='playing'){status.textContent=es?'Partida en curso.':'Game started.';schedule();}else stopTimer();
  }
  function spawn(){piece=createPiece(next);next=take();if(!fits(board,piece)){saveBest();setState('over');}}
  function settle(){
    const result=lock(board,piece);board=result.board;
    score+=[0,100,300,500,800][result.cleared]*level();lines+=result.cleared;
    if(result.cleared)status.textContent=result.cleared+(es?' líneas completadas.':' lines cleared.');
    saveBest();if(result.overflow){setState('over');}else spawn();stats();draw();
  }
  function step(){if(state!=='playing')return;const candidate={...piece,y:piece.y+1};if(fits(board,candidate))piece=candidate;else settle();draw();}
  function play(){
    if(state==='paused'){setState('playing');canvas.focus({preventScroll:true});return;}
    stopTimer();board=emptyBoard();bag=[];score=0;lines=0;next=take();spawn();setState('playing');stats();draw();canvas.focus({preventScroll:true});
  }
  function pause(){if(state==='playing'){setState('paused');}else if(state==='paused'){setState('playing');canvas.focus({preventScroll:true});}}
  function action(type){
    if(state!=='playing')return;
    if(type==='left'||type==='right'){const candidate={...piece,x:piece.x+(type==='left'?-1:1)};if(fits(board,candidate))piece=candidate;}
    if(type==='rotate')piece=rotate(board,piece);
    if(type==='down'){if(fits(board,{...piece,y:piece.y+1}))score++;step();}
    if(type==='drop'){const target=ghost(board,piece);score+=(target.y-piece.y)*2;piece=target;settle();schedule();}
    stats();draw();
  }
  function activate(button,callback){
    let touchHandled=false;
    button.addEventListener('pointerdown',event=>{
      touchHandled=false;
      if(event.pointerType==='mouse'||event.button!==0)return;
      event.preventDefault();touchHandled=true;callback();
    });
    button.addEventListener('click',event=>{if(event.detail===0||!touchHandled)callback();touchHandled=false;});
  }
  activate(startButton,play);activate(pauseButton,pause);
  activate(game.querySelector('.tetris-restart'),play);
  game.querySelectorAll('[data-action]').forEach(button=>{
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0||state!=='playing')return;
      event.preventDefault();releaseControl();
      button.setPointerCapture(event.pointerId);
      const press={button,pointer:event.pointerId,timer:null};held=press;
      button.classList.add('is-held');action(button.dataset.action);
      if(['left','right','down'].includes(button.dataset.action)&&held===press){
        const repeat=()=>{if(held!==press||state!=='playing')return;action(button.dataset.action);press.timer=setTimeout(repeat,70);};
        press.timer=setTimeout(repeat,190);
      }
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,event=>{
      if(held?.pointer===event.pointerId)releaseControl();
    });
    // Keyboard and assistive technology activate click without a pointer press.
    button.addEventListener('click',event=>{if(event.detail===0)action(button.dataset.action);});
  });
  canvas.addEventListener('pointerdown',event=>{
    if(state!=='playing'||event.pointerType==='mouse'||!event.isPrimary)return;
    event.preventDefault();canvas.setPointerCapture(event.pointerId);
    gesture={pointer:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
  });
  canvas.addEventListener('pointermove',event=>{
    if(!gesture||gesture.pointer!==event.pointerId||state!=='playing')return;
    const cell=canvas.getBoundingClientRect().width/COLS;
    const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
    const horizontal=Math.trunc(dx/cell),vertical=Math.trunc(dy/cell);
    if(horizontal){gesture.moved=true;gesture.x+=horizontal*cell;for(let i=0;i<Math.abs(horizontal);i++)action(horizontal<0?'left':'right');}
    if(vertical>0){gesture.moved=true;gesture.y+=vertical*cell;for(let i=0;i<vertical;i++)action('down');}
    if(gesture&&(Math.abs(dx)>8||Math.abs(dy)>8))gesture.moved=true;
  });
  canvas.addEventListener('pointerup',event=>{
    if(gesture?.pointer===event.pointerId){const tap=!gesture.moved;gesture=null;if(tap)action('rotate');}
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{gesture=null;});
  game.addEventListener('keydown',event=>{
    if(event.target.matches('button')&&(event.key===' '||event.key==='Enter'))return;
    const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'rotate',ArrowDown:'down',' ':'drop'};
    if(keys[event.key]){event.preventDefault();if(!event.repeat||!['rotate','drop'].includes(keys[event.key]))action(keys[event.key]);}
    if(event.key.toLowerCase()==='p'||event.key==='Escape'){event.preventDefault();if(!event.repeat)pause();}
  });
  // Some mobile browsers blur the canvas without focusing the tapped button.
  game.addEventListener('focusout',event=>{if(state==='playing'&&event.relatedTarget&&!game.contains(event.relatedTarget))setState('paused');});
  document.addEventListener('pointerdown',event=>{if(state==='playing'&&!game.contains(event.target))setState('paused');});
  window.addEventListener('blur',()=>{if(state==='playing')setState('paused');});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')setState('paused');});
  new IntersectionObserver(entries=>{if(!entries[0].isIntersecting&&state==='playing')setState('paused');},{threshold:0}).observe(game);
  // A small static stack shows the game before the visitor chooses to start.
  const rows=['JJJ  SS   ','J   SS LL ','TTT ZZ  L ',' T OOZZ L '];
  rows.forEach((row,i)=>[...row].forEach((v,x)=>{board[ROWS-4+i][x]=v===' '?null:v;}));
  message.textContent=es?'Listo para jugar':'Ready to play';game.dataset.status='idle';stats();draw();
}
