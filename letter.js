'use strict';
(()=>{
 const byId=id=>document.getElementById(id);
 const sky=document.querySelector('.sky');
 for(let n=0;n<95;n++){
   const dot=document.createElement('i');
   dot.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;--s:-'+Math.random()*12+'s;--d:'+(Math.random()*2.3+.5)+'px;--t:'+(5+Math.random()*8)+'s';
   sky.append(dot);
 }
 const caption=byId('caption'),bar=byId('bar'),title=byId('title'),progress=byId('progress'),again=byId('again');
 const fragment=location.hash;
 window.addEventListener('hashchange',()=>{if(fragment!==location.hash)location.reload()});
 again.onclick=()=>location.reload();
 if(!fragment)return;
 const wrong='请重新复制对方发来的完整链接，保留 # 和后面的文字。';
 function note(head,line,canRetry=false){
  title.textContent=head;caption.textContent=line;progress.hidden=true;again.hidden=!canRetry
 }
 if(!/^#k=[\da-f]{64}$/i.test(fragment)){note('来信缺了一角',wrong);return}
 if(!window.isSecureContext||!window.crypto?.subtle){
  note('请换个浏览器打开','复制完整链接，到手机自带浏览器或 Chrome 里打开。');return
 }
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 let fallback;
 async function unpack(buffer){
  if(window.DecompressionStream){
   const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
   return new Response(stream).blob()
  }
  if(!fallback)fallback=new Promise((ok,bad)=>{
    const script=document.createElement('script');script.src='./inflate.js';script.onload=ok;script.onerror=bad;document.head.append(script)
  });
  await fallback;
  return new Blob([window.openGzip(new Uint8Array(buffer))])
 }
 async function start(){
   const {id,count}=edition;
   const keyBytes=Uint8Array.from(fragment.slice(3).match(/../g),hex=>parseInt(hex,16));
   const key=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['decrypt']);
   keyBytes.fill(0);
   const parts=new Array(count);
   const group=new AbortController();
   let done=0,cursor=1;
   progress.hidden=false;caption.textContent='正在拆开信封…';
   async function download(i){
     for(let tries=0;tries<3;tries++){
       const request=new AbortController(),abort=()=>request.abort();
       group.signal.addEventListener('abort',abort,{once:true});
       const timer=setTimeout(abort,50000);
       try{
        const res=await fetch('./mail/'+id+'-'+i+'.bin',{signal:request.signal,referrerPolicy:'no-referrer',credentials:'omit',mode:'same-origin'});
        if(!res.ok||res.headers.get('content-type')?.includes('text/html'))throw Error('network');
        const bytes=new Uint8Array(await res.arrayBuffer());
        if(bytes.length<29)throw Error('network');
        return bytes
       }catch(e){if(group.signal.aborted||tries===2)throw e;await pause(500*(tries+1))}
       finally{clearTimeout(timer);group.signal.removeEventListener('abort',abort)}
     }
   }
   async function read(i){
      const bytes=await download(i);
      const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12),additionalData:new TextEncoder().encode(id+'/'+i+'/'+count)},key,bytes.subarray(12));
      parts[i]=await unpack(data);
      const rate=Math.floor(++done/count*100);
      bar.style.width=rate+'%';
      caption.textContent=(rate===100?'正在展开信纸':rate<45?'正在收集时光':'正在装订回忆')+' · '+rate+'%';
   }
   async function worker(){while(cursor<count&&!group.signal.aborted)await read(cursor++)}
   try{
     await read(0);
     await Promise.all([worker(),worker(),worker(),worker()]);
     const book=URL.createObjectURL(new Blob(parts,{type:'text/html;charset=UTF-8'}));
     parts.length=0;
     const frame=document.createElement('iframe');
     frame.id='letter';frame.title='冬日来信';frame.allow='camera; autoplay; fullscreen';frame.referrerPolicy='no-referrer';
     frame.style.visibility='hidden';
     const timeout=setTimeout(()=>note('信纸还没展开','请用手机自带浏览器打开完整链接。',true),35000);
     frame.onload=()=>{
       clearTimeout(timeout);
       try{
         if(!frame.contentDocument?.querySelector('#threshold')||!frame.contentWindow.scores)throw Error('unavailable');
         byId('lobby').hidden=true;
         frame.style.visibility='visible';frame.contentWindow.focus();
         URL.revokeObjectURL(book);
       }catch{
         note('来信没能打开','请在手机自带浏览器或 Chrome 中重新打开完整链接。',true)
       }
     };
     frame.src=book;document.body.append(frame)
   }catch(e){group.abort();throw e}
 }
 start().catch(e=>{
   if(e.name==='OperationError')note('钥匙和信封不匹配',wrong);
   else note('信还在路上','下载中断了，请检查网络后再试。',true)
 })
})();
