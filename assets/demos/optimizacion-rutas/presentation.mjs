const paths={
 play:'M8 5.5 18 12 8 18.5Z',pause:'M8 5v14M16 5v14',
 truck:'M3 6h11v11H3ZM14 10h4l3 4v3h-7M7 17a2 2 0 1 0 0 .1M18 17a2 2 0 1 0 0 .1',
 route:'M5 7a2 2 0 1 0 0-.1M19 17a2 2 0 1 0 0-.1M5 9v4a4 4 0 0 0 4 4h3M19 15v-4a4 4 0 0 0-4-4h-3',
 box:'m3 7 9-4 9 4v10l-9 4-9-4Zm0 0 9 4 9-4M12 11v10M7.5 5 17 9',
 clock:'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
 pin:'M18 10c0 5-6 10-6 10S6 15 6 10a6 6 0 1 1 12 0ZM14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 refresh:'M20 10a8 8 0 1 0-1 8M20 4v6h-6',
 arrow:'M5 12h14m-5-5 5 5-5 5',download:'M12 3v12m-5-5 5 5 5-5M5 16v5h14v-5',
 check:'m5 12 4 4L19 6',plus:'M12 5v14M5 12h14',minus:'M5 12h14',
 fit:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
 info:'M12 11v6M12 7v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
 close:'m6 6 12 12M6 18 18 6',chevron:'m9 5 7 7-7 7',loading:'M20 12a8 8 0 1 1-8-8'
};
export function icon(name,cls=''){return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="${name==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.route}"/></svg>`}
export function mountIcons(root=document){root.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon))}
export const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
export function enter(node,distance=8,duration=280,delay=0){if(reduced())return;node.animate([{opacity:0,transform:`translateY(${distance}px)`},{opacity:1,transform:'translateY(0)'}],{duration,delay,easing:'cubic-bezier(.2,.75,.25,1)',fill:'backwards'})}
export function changeText(node,text){if(node.textContent===String(text))return;node.textContent=text;if(!reduced()){node.getAnimations().forEach(a=>a.cancel());node.animate([{opacity:.45,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:210,easing:'ease-out'})}}
export function setPhase(phase){document.body.dataset.phase=phase;const type=phase==='running'?'pause':phase==='analyzing'||phase==='loading'?'loading':phase==='complete'?'refresh':'play';const e=document.querySelector('#play-icon');if(e){e.innerHTML=icon(type);e.classList.toggle('is-spinning',type==='loading')}}
