self.onmessage=async e=>{
 let src,gray,smooth,out;
 try{
  self.Module={locateFile:p=>'https://docs.opencv.org/4.10.0/'+p};
  importScripts('https://docs.opencv.org/4.10.0/opencv.js');
  let lib=await self.cv;
  if(!lib?.Mat)await new Promise(resolve=>{lib.onRuntimeInitialized=resolve;});
  const bitmap=e.data.bitmap,c=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
  src=lib.matFromImageData(ctx.getImageData(0,0,c.width,c.height));gray=new lib.Mat();smooth=new lib.Mat();out=new lib.Mat();
  lib.cvtColor(src,gray,lib.COLOR_RGBA2GRAY);lib.GaussianBlur(gray,smooth,new lib.Size(5,3),0,0,lib.BORDER_DEFAULT);lib.adaptiveThreshold(smooth,out,255,lib.ADAPTIVE_THRESH_GAUSSIAN_C,lib.THRESH_BINARY,31,9);
  const rgba=new Uint8ClampedArray(c.width*c.height*4);for(let i=0;i<out.data.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=out.data[i];rgba[i*4+3]=255;}
  ctx.putImageData(new ImageData(rgba,c.width,c.height),0,0);const result=c.transferToImageBitmap();self.postMessage({bitmap:result},[result]);
 }catch(e){self.postMessage({error:String(e.message||e)});}finally{for(const m of [src,gray,smooth,out])m?.delete();}
};