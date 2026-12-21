/* English → Spanish on-device translation. Only public model files are downloaded.
   The text is processed by WebAssembly inside this worker, not a remote API. */
const MODEL='Xenova/opus-mt-en-es';
const REVISION='4b002a4c7edd54a7ced58877258b87f7efd3f892';
let pipePromise;
async function getPipeline(id){
 if(!pipePromise){
  pipePromise=(async()=>{
   const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js');
   env.allowLocalModels=false;env.useBrowserCache=true;
   env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false;env.backends.onnx.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/';
   return pipeline('translation',MODEL,{revision:REVISION,device:'wasm',dtype:'q8',progress_callback:p=>{
    if(p.status==='progress'||p.status==='download')postMessage({id,kind:'progress',file:p.file||'',loaded:p.loaded||0,total:p.total||0});
   }});
  })().catch(err=>{pipePromise=null;throw err});
 }
 return pipePromise;
}
let busy=false;
self.onmessage=async({data})=>{
 const {id,steps}=data||{};
 if(busy||!Array.isArray(steps)||!steps.length||steps.length>40||steps.some(t=>typeof t!=='string'||!t.trim()||t.length>1600)){postMessage({id,kind:'error',message:'Texto demasiado largo o traductor ocupado.'});return;}
 busy=true;
 try{
  const pipe=await getPipeline(id),out=[];
  for(let i=0;i<steps.length;i++){
   postMessage({id,kind:'translating',current:i+1,total:steps.length});
   // One source step per call, with ample generation budget, preserves order.
   const result=await pipe(steps[i],{max_new_tokens:512,do_sample:false,num_beams:1});
   const translated=result?.[0]?.translation_text;
   if(typeof translated!=='string'||!translated.trim())throw Error('No se obtuvo una traducción.');
   out.push(translated.trim());
  }
  postMessage({id,kind:'result',steps:out});
 }catch(err){postMessage({id,kind:'error',message:String(err?.message||err).slice(0,200)})}
 finally{busy=false}
};
