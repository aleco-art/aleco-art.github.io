import {matrices,solve} from './engine.mjs';
self.onmessage=({data})=>{try{const matrix=matrices(data.map,data.scenario,p=>self.postMessage({progress:p}));self.postMessage({result:solve(data.scenario,matrix)})}catch(e){self.postMessage({error:e.message})}};
