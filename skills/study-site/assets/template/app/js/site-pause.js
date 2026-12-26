// Shows a plain "unavailable" page while the site is off, and brings the student back to the same place when it returns.
// If the check itself fails, the site simply stays open.
const every=60_000,whilePaused=30_000;
const root=document.documentElement;
const off='503 Service Unavailable';
let timer,last=0,checking=false,scroll=0,title='';
// this site names the tab after every page, so a new name waits here until the site is back
const tab=new MutationObserver(()=>{if(document.title!==off){title=document.title;document.title=off;}});

function show(paused){
 if(paused===root.hasAttribute('data-site-paused'))return;
 if(!paused){
  root.removeAttribute('data-site-paused');
  document.getElementById('site-paused')?.remove();
  tab.disconnect();
  document.title=title;
  window.scrollTo(0,scroll);
  return;
 }
 scroll=window.scrollY;
 const page=document.createElement('main');
 page.id='site-paused';
 page.lang='en';
 page.dir='ltr';
 title=document.title;
 document.title=off;
 tab.observe(document.querySelector('title'),{childList:true,characterData:true,subtree:true});
 page.innerHTML='<div><h1>503 <span>Service Unavailable</span></h1>'+
  '<p>The service is temporarily unavailable. Please try again later.</p></div>';
 document.body.append(page);
 root.setAttribute('data-site-paused','');
}
async function check(){
 if(checking||document.hidden)return;
 checking=true;
 clearTimeout(timer);
 try{
  const response=await fetch('/api/stats?a=pause',{credentials:'omit',signal:AbortSignal.timeout(8000)});
  if(response.ok)show((await response.json()).paused===true);
 }catch{}
 checking=false;
 last=Date.now();
 timer=setTimeout(check,root.hasAttribute('data-site-paused')?whilePaused:every);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-last>15_000)void check();});
void check();
