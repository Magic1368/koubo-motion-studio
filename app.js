(() => {
'use strict';
const $=id=>document.getElementById(id), all=q=>Array.from(document.querySelectorAll(q)), el=(tag,cls='',txt='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=txt;return x};
const paths={
 shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8 12l3 3 5-6',help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4 2.9q-1 .3-1 2 M12 17v.2',
 download:'M4 15v4q0 1 1 1h14q1 0 1-1v-4 M12 3v12 M7 10l5 5 5-5',star:'m12 2 3.1 6.45 7.1 1-5.1 5 1.2 7L12 18.1l-6.3 3.35 1.2-7-5.1-5 7.1-1z',
 search:'M17.4 10.4a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M16 16l5 5',undo:'m8 5-5 5 5 5 M4 10h10q7 0 7 8',redo:'m16 5 5 5-5 5 M20 10H10q-7 0-7 8',refresh:'M4 5v6h6 M4 10a8.5 8.5 0 1 1 .7 6',expand:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
 previous:'M5 5v14 M19 5v14L9 12z',next:'M19 5v14 M5 5v14l10-7z',play:'M6 4v16l13-8z',pause:'M6 4h3v16H6z M15 4h3v16h-3z',loop:'m16 2 4 4-4 4 M20 6H7a4 4 0 0 0-4 4v2 M8 22l-4-4 4-4 M4 18h13a4 4 0 0 0 4-4v-2',
 text:'M4 8V4h16v4 M12 4v16 M8 20h8',layers:'m12 2 10 5-10 5L2 7z M2 12l10 5 10-5 M2 17l10 5 10-5',settings:'M3 6h4m4 0h10 M3 12h10m4 0h4 M3 18h4m4 0h10 M7 6a2 2 0 1 0 4 0 2 2 0 0 0-4 0 M13 12a2 2 0 1 0 4 0 2 2 0 0 0-4 0 M7 18a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
 colors:'M12 2a10 10 0 0 0 0 20c5 0-1-6 4-6h2c6 0 5-14-6-14z M7 10h.2 M10 6.8h.2 M15 7.5h.2 M17.5 11h.2 M6.5 14h.2',grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',check:'m5 12 4 5 10-11',close:'M5 5l14 14 M19 5 5 19',folder:'M3 6v13h18V7H11L9 4H3z M4 10h16'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
all('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
const groups={ML:'经典动效',QF:'起风讲题',FX:'口播版式',H9:'九帽动效',NT:'栗噔噔',OS:'信息卡片',HC:'跟读字幕'};
const aliases={title:'主标题',subtitle:'副标题',result:'结果',highlight:'高亮词',text:'正文',items:'分项',label:'标注',labels:'标签',values:'数值',value:'数值',unit:'单位',author:'署名',date:'日期',en:'英文',titles:'标题',keywords:'关键词'};
const aspects={wide:[1920,1080],tall:[1080,1920],square:[1080,1080]}, colors=['ink','accent','paper'], colorsCN=['文字','强调','底色'];
const list=MOTIONS,lookup=new Map(list.map(i=>[i.id,i])), copy=x=>JSON.parse(JSON.stringify(x));
const picks=['QF01','NT_BAR-CHART-GROW','B5','H9_BURST','FX08','OS_GROWTH-BARS','T03','HC_CAPTION-HIGHLIGHT','QF08','D10','H9_DIAL','B1','NT_NUMBER-COUNTER','FX11','T10','M3','H9_STEPS','Z9','QF05','B13'];
const ordered=[...picks.map(k=>lookup.get(k)).filter(Boolean),...list.filter(x=>!picks.includes(x.id))];
let saved=new Set(),filter=false,hover=null,hoverStart=0,observer,active,options,seconds,aspect,transparent,t=.76,playing=false,loop=true,last=0,drawTimeout,toastTimer,selecting=false;
try{saved=new Set(JSON.parse(localStorage.getItem('studio36-favorites')||'[]'))}catch{}
const edits=new Map();
const snapshot=()=>({options:copy(options),seconds,aspect,transparent});
const state=()=>edits.get(active.id);
const notify=m=>{$('toast').textContent=m;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2300)};
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
const mobile=matchMedia('(max-width:940px)');
function tab(name){
  document.body.dataset.tab=name;
  all('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));
  if(name==='workspace'||name==='props')refresh();
}
all('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
$('mobilePreview').onclick=()=>tab('workspace');
function dropdown(id,entries){$(id).replaceChildren(...entries.map(([value,label])=>new Option(label,value)))}
dropdown('libraryPick',[['','全部素材库'],...Object.keys(groups).map(k=>[k,groups[k]+' · '+list.filter(i=>i.group===k).length])]);
function categories(){
  const src=list.filter(i=>!$('libraryPick').value||i.group===$('libraryPick').value);
  dropdown('category',[['','全部类型'],...Array.from(new Set(src.map(i=>i.category))).map(k=>[k,k])])
}
categories();
function thumb(canvas,item,p=.78){
  const o=edits.get(item.id)?.snapshot?.options||item.options;
  StudioFrames.render(canvas,item,p,o,1920,1080);
}
function grid(){
  observer?.disconnect();hover=null;
  const q=$('query').value.trim().toLowerCase().split(/\s+/),g=$('libraryPick').value,cat=$('category').value;
  const visible=ordered.filter(i=>(!filter||saved.has(i.id))&&(!g||i.group===g)&&(!cat||i.category===cat)&&q.every(s=>[i.id,i.name,groups[i.group],i.category,...i.tags,i.options.title,i.options.text].join(' ').toLowerCase().includes(s)));
  $('count').textContent=visible.length;
  const cards=$('cards');cards.replaceChildren();cards.scrollTop=0;
  if(!visible.length){const empty=el('div','empty',filter?'暂时没有匹配的收藏':'没有找到匹配的模板');const reset=el('button','','清空筛选');reset.onclick=()=>{filter=false;pressed('favorites',false);$('query').value=$('libraryPick').value='';categories();grid()};empty.append(el('br'),reset);cards.append(empty);return}
  observer=new IntersectionObserver(entries=>entries.forEach(e=>{
    if(e.isIntersecting&&e.target.isConnected){const c=e.target;thumb(c,lookup.get(c.parentNode.dataset.id));observer.unobserve(c)}
  }),{root:cards,rootMargin:'180px'});
  for(const item of visible){
    const b=el('button','tile'); b.dataset.id=item.id;b.title=item.name+' · '+item.id;b.setAttribute('aria-current',String(item===active));
    const canvas=el('canvas');canvas.width=320;canvas.height=180;canvas.style.backgroundColor=item.options.paper;
    const flag=el('i','flag');flag.innerHTML=icon('check');b.append(canvas,el('span','',item.name),flag);
    b.onclick=()=>{choose(item);tab('workspace')};
    b.onpointerenter=e=>{if(e.pointerType==='mouse'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){hover={canvas,item};hoverStart=performance.now()}};
    b.onpointerleave=()=>{if(hover?.canvas===canvas){hover=null;thumb(canvas,item)}};
    cards.append(b);observer.observe(canvas);
  }
}
$('query').oninput=$('category').onchange=grid;
$('libraryPick').onchange=()=>{categories();grid()};
$('favorites').onclick=()=>{filter=!filter;pressed('favorites',filter);grid()};
$('star').onclick=()=>{
  if(saved.has(active.id))saved.delete(active.id);else saved.add(active.id);
  pressed('star',saved.has(active.id));try{localStorage.setItem('studio36-favorites',JSON.stringify([...saved]))}catch{}
  notify(saved.has(active.id)?'已收藏到本机':'已取消收藏');if(filter)grid();
};
const base=item=>({options:copy(item.options),seconds:item.seconds,aspect:aspect||'wide',transparent:false});
function choose(item,init){
  if(!item)return;
  stop();
  if(!edits.has(item.id))edits.set(item.id,{snapshot:{...base(item),...init},undo:[],redo:[]});
  active=item; t=.76;
  $('name').textContent=item.name;$('code').textContent=item.id;$('code').title=item.id;
  $('src').textContent=groups[item.group]+'  /  '+item.category;
  pressed('star',saved.has(item.id));all('.tile').forEach(b=>b.setAttribute('aria-current',String(b.dataset.id===item.id)));
  $('props').scrollTop=0;sync(state().snapshot);
}
function url(){
  const u=new URL(location.href);u.search='';u.searchParams.set('id',active.id);u.searchParams.set('aspect',aspect);u.hash='';
  try{history.replaceState(null,'',u.href)}catch{}
}
function sync(s){
  ({options,aspect,seconds,transparent}=copy(s));fields();schemes();update();url();
}
function remember(key=''){
  const a=state();
  if(!key||a.key!==key||Date.now()-a.at>650){a.undo.push(a.snapshot);if(a.undo.length>60)a.undo.shift()}
  a.at=Date.now();a.key=key;a.redo=[];a.snapshot=snapshot();update();
}
function move(from,to){
  const a=state();if(!a[from].length)return;
  a[to].push(a.snapshot);a.snapshot=a[from].pop();a.key='';sync(a.snapshot);
}
$('undo').onclick=()=>move('undo','redo');$('redo').onclick=()=>move('redo','undo');
$('reset').onclick=()=>{sync({...base(active),aspect:'wide'});remember();notify('已重置，可撤销')};
const userKeys=o=>Object.keys(o).filter(k=>![...colors,'styleId'].includes(k));
function fields(){
  const form=$('fields');form.replaceChildren();form.onsubmit=e=>e.preventDefault();
  for(const k of userKeys(options)){
    const init=active.options[k],v=options[k],array=Array.isArray(init),num=typeof init==='number';
    const large=array||(!num&&(k==='text'||String(v).includes('\n')||String(v).length>22));
    const wrap=el('div','field'),lab=el('label','',aliases[k]||k),input=el(large?'textarea':'input');
    input.id='field-'+k;lab.htmlFor=input.id;input.autocomplete='off';input.spellcheck=false;
    if(array)lab.append(el('small','','每行一项 · '+init.length+' 项'));
    if(large)input.rows=array?Math.min(7,Math.max(2,init.length)):Math.min(6,Math.max(2,String(v).split('\n').length));
    if(num){input.type='number';input.min='-99999999';input.max='99999999';input.step='any'}else input.maxLength=array?Math.max(250,init.length*120):250;
    input.value=array?v.join('\n'):v;
    input.oninput=()=>{
      const val=input.value;
      if(num&&(!val||!input.validity.valid))return;
      if(array){
        const lines=val.split('\n');options[k]=init.map((f,i)=>{
          const part=(lines[i]??'').slice(0,160);
          if(typeof f==='number')return Math.max(-99999999,Math.min(99999999,Number(part)||0));
          return part;
        });
        lab.querySelector('small').textContent=lines.length>init.length?'已超出 '+init.length+' 项，超出部分忽略':'每行一项 · '+init.length+' 项';
      }else options[k]=num?+val:val;
      if(t<.12&&!playing)t=.76;remember(k);
    };
    input.onchange=()=>{if(num)input.value=options[k]};
    wrap.append(lab,input);form.append(wrap);
  }
  $('advice').textContent=options.highlight!==undefined?(active.id==='QF01'?'高亮词请填在单词末尾出现的字母。':'高亮词请填写正文中已有的词。'):options.keywords?'关键词应出现在正文中。':JSON.stringify(options).includes('|')?'每行用 | 分隔标题与说明。':options.入选?'入选项目请填写分项中已有的词。':['FX01','FX05'].includes(active.id)?'导出后可将人物蒙版叠在上方。':'';
}
function schemes(){
  $('schemes').replaceChildren();$('colors').replaceChildren();
  const palettes=[colors.map(k=>active.options[k]),['#17213B','#3868EE','#EFF5FF'],['#252039','#8E53ED','#F2EAFE'],['#103C3A','#189B70','#E9F8E9'],['#FFF9F0','#FFE06D','#1D2237']];
  palettes.forEach(([a,b,c],i)=>{
    const x=el('button');x.title=['模板原色','海岸蓝','紫藤','松石绿','夜间金'][i];x.setAttribute('aria-label',x.title);
    x.style.background='linear-gradient(110deg,'+a+' 32%,'+b+' 32% 65%,'+c+' 65%)';x.dataset.scheme=[a,b,c].join(',').toLowerCase();
    x.onclick=()=>{Object.assign(options,{ink:a,accent:b,paper:c});remember()};$('schemes').append(x);
  });
  colors.forEach((k,i)=>{
    const lab=el('label','',colorsCN[i]),row=el('span','swatch'),chip=el('input'),value=el('span');
    chip.id=k;chip.type='color';chip.setAttribute('aria-label',colorsCN[i]);chip.oninput=()=>{options[k]=chip.value;remember(k)};
    row.append(chip,value);lab.append(row);$('colors').append(lab);
  })
}
all('[data-a]').forEach(b=>b.onclick=()=>{aspect=b.dataset.a;remember();url()});
$('alpha').onchange=()=>{transparent=$('alpha').checked;remember()};
function duration(n){seconds=Math.round(Math.max(.5,Math.min(15,n))*10)/10;remember('seconds')}
$('duration').oninput=e=>duration(+e.target.value);
$('seconds').oninput=e=>{if(e.target.value&&e.target.validity.valid)duration(+e.target.value)};
$('seconds').onchange=e=>{duration(+e.target.value||seconds);e.target.value=seconds};
function update(){
  $('undo').disabled=!state().undo.length;$('redo').disabled=!state().redo.length;
  colors.forEach(k=>{$(k).value=options[k];$(k).nextSibling.textContent=options[k].slice(1).toUpperCase()});
  all('[data-scheme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scheme===colors.map(k=>options[k]).join(',').toLowerCase())));
  all('[data-a]').forEach(b=>{b.classList.toggle('active',b.dataset.a===aspect);b.setAttribute('aria-pressed',String(b.dataset.a===aspect))});
  $('alpha').checked=transparent;$('duration').value=seconds;
  if(document.activeElement!==$('seconds'))$('seconds').value=seconds;
  const [w,h]=aspects[aspect],c=$('preview');
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  $('res').textContent=w+' × '+h;
  $('sample').textContent=userKeys(options).map(k=>Array.isArray(options[k])?options[k].join(' · '):options[k]).filter(Boolean).join('    /    ');
  const ticks=$('ticks');ticks.replaceChildren();for(let i=0;i<=5;i++)ticks.append(el('span','',+(seconds*i/5).toFixed(2)+'s'));
  refresh();clearTimeout(drawTimeout);drawTimeout=setTimeout(strip,135);
}
function strip(){
  const box=$('strip'),n=Math.min(18,Math.max(5,Math.floor(box.offsetWidth/65)));
  box.replaceChildren();
  for(let i=0;i<n;i++){const c=el('canvas');c.width=144;c.height=80;const [w,h]=aspects[aspect];if(w<h)c.width=45;else if(w===h)c.width=80;StudioFrames.render(c,active,(i+.45)/n,options,w,h);c.style.objectFit=aspect==='wide'?'cover':'contain';c.style.backgroundColor=options.paper;box.append(c)}
  const c=all('.tile[aria-current=true] canvas')[0];if(c&&hover?.canvas!==c)thumb(c,active)
}
function refresh(){
  if(!active)return;
  if(transparent)renderOverlay($('preview'),active,t,options,...aspects[aspect]);
  else StudioFrames.render($('preview'),active,t,options,...aspects[aspect],false);
  if(mobile.matches&&document.body.dataset.tab==='props'){
    const mini=$('mobilePreview').firstElementChild;
    mini.width=aspects[aspect][0]/3;mini.height=aspects[aspect][1]/3;
    mini.getContext('2d').drawImage($('preview'),0,0,mini.width,mini.height);
  }
  $('now').textContent=(t*seconds).toFixed(2)+'s';$('end').textContent=seconds.toFixed(2)+'s';
  $('head').style.left=t*100+'%';$('scrub').value=Math.round(t*1000);
  $('status').textContent=playing?'播放中':transparent?'透明底预览':'';
}
function stop(){playing=false;$('play').innerHTML=icon('play');$('play').setAttribute('aria-label','播放')}
function toggle(){
  if(playing){stop();refresh();return}
  if(t>=.98)t=0;playing=true;last=performance.now();$('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','暂停');
}
function seek(p){stop();t=Math.min(1,Math.max(0,p));refresh()}
$('play').onclick=$('preview').onclick=toggle;$('next').onclick=()=>seek(t+1/30/seconds);$('back').onclick=()=>seek(0);
$('scrub').oninput=e=>seek(e.target.value/1000);
$('loop').onclick=()=>{loop=!loop;pressed('loop',loop)};
$('expand').onclick=()=>{document.body.classList.toggle('focus');$('expand').title=document.body.classList.contains('focus')?'退出放大':'放大预览';refresh()};
let hoverTick=0;
function tick(now){
  requestAnimationFrame(tick);
  if(playing&&now-last>=1000/32){
    t+=Math.min(.15,(now-last)/1000)*+$('speed').value/seconds;last=now;
    if(t>=1){if(loop)t%=1;else{t=1;stop()}}refresh();
  }
  if(hover&&now-hoverStart>175&&now-hoverTick>55){hoverTick=now;thumb(hover.canvas,hover.item,((now-hoverStart-175)/1000/hover.item.seconds)%1)}
}
window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){document.body.classList.remove('focus');return}
  if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
  if(e.key==='/'){e.preventDefault();tab('library');$('query').focus()}
  if(e.ctrlKey&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
});
$('guide').onclick=()=>$('instructions').showModal();
all('dialog .x').forEach(b=>b.onclick=()=>{if(!selecting)b.closest('dialog').close()});
let abort,fileURL,zip;
const panel=name=>{for(const id of ['initial','busy','done','videoDone','movDone'])$(id).hidden=id!==name};
function clearZip(){if(fileURL)URL.revokeObjectURL(fileURL);fileURL=zip=null}
$('export').onclick=()=>{
  stop();refresh();clearZip();$('failure').hidden=true;$('folderResult').textContent='';
  $('summary').textContent=active.name+'　·　'+aspects[aspect].join(' × ')+'　·　'+seconds+' 秒';
  panel('initial');$('output').showModal();
};
$('output').oncancel=e=>{if(selecting)e.preventDefault()};
$('output').onclose=()=>{abort?.abort();clearZip()};
$('cancel').onclick=()=>abort?.abort();
$('generate').onclick=async()=>{
  const token=new AbortController();abort=token;const {signal}=token;
  const [width,height]=aspects[aspect],spec={item:active,o:copy(options),width,height,seconds,transparent,fps:+$('quality').value};
  $('progress').value=0;$('message').textContent='正在拆分文字和图形…';$('failure').hidden=true;panel('busy');
  try{
    const data=await StudioFrames.collect(spec,f=>{if(!signal.aborted){$('progress').value=f*86;$('message').textContent='正在拆分文字和图形　'+Math.round(f*86)+'%'}},signal);
    if(signal.aborted)throw new DOMException('已取消','AbortError');
    $('message').textContent='正在写入关键帧并打包…';$('progress').value=90;
    const blob=await JYExport.build(data);
    if(signal.aborted)throw new DOMException('已取消','AbortError');
    zip=blob;fileURL=URL.createObjectURL(zip);$('again').href=fileURL;$('again').download=active.id+'-'+active.name.replace(/[\\/:*?"<>|]/g,'_')+'-'+aspect+'.zip';
    $('receipt').textContent='工程已生成 · '+(zip.size/1048576).toFixed(2)+' MB · '+data.textTracks+' 条文字轨 · '+data.textCount+' 个可编辑文字片段 · '+data.graphicFrames+' 帧图形';
    if(data.sampling<1)$('receipt').textContent+=' · 图形素材最低采样比例 '+Math.round(data.sampling*100)+'%';
    $('direct').hidden=!window.showDirectoryPicker||!window.isSecureContext;$('writeFolder').disabled=false;panel('done');$('again').click();
  }catch(err){
    if(token!==abort)return;
    panel('initial');
    if(!signal.aborted){$('failure').hidden=false;$('failure').textContent='导出失败。'+err.message;console.error(err)}
  }
};
$('backFromMov').onclick=$('backToChoices').onclick=$('backFromZip').onclick=()=>{
  if(!selecting){clearZip();panel('initial')}
};
$('quickMov').onclick=()=>{$('export').click();$('makeMov').click()};
$('makeMov').onclick=async()=>{
  const token=new AbortController();abort=token;const {signal}=token;
  const [width,height]=aspects[aspect],spec={item:active,o:copy(options),width,height,seconds};
  const filename=active.id+'-'+active.name.replace(/[\\/:*?"<>|]/g,'_')+'-透明-'+aspect+'.mov';
  $('progress').value=0;$('message').textContent='正在准备透明画面…';$('failure').hidden=true;panel('busy');
  try{
    const blob=await renderStudioMOV(spec,(f,bytes)=>{
      if(signal.aborted||abort!==token)return;
      $('progress').value=f*100;
      $('message').textContent='正在生成透明 MOV　'+Math.round(f*100)+'%　·　'+(bytes/1048576).toFixed(1)+' MB';
    },signal);
    if(signal.aborted||abort!==token)throw new DOMException('已取消','AbortError');
    const poster=$('movStill');
    poster.width=width;poster.height=height;
    renderOverlay(poster,spec.item,.68,spec.o,width,height);
    fileURL=URL.createObjectURL(blob);$('againMov').href=fileURL;$('againMov').download=filename;
    $('movResult').textContent='透明 MOV 已生成 · 30 帧/秒 · '+(blob.size/1048576).toFixed(2)+' MB';
    panel('movDone');$('againMov').click();
  }catch(err){
    if(abort!==token)return;
    panel('initial');
    if(!signal.aborted){$('failure').hidden=false;$('failure').textContent='透明 MOV 导出失败。'+err.message}
  }
};
$('makeVideo').onclick=async()=>{
  const token=new AbortController();abort=token;const {signal}=token;
  const [width,height]=aspects[aspect];
  const spec={item:active,o:copy(options),width,height,seconds};
  $('progress').value=0;$('message').textContent='正在准备 H.264 视频…';$('failure').hidden=true;panel('busy');
  try{
    const blob=await renderStudioMP4(spec,f=>{
      if(!signal.aborted){$('progress').value=f*100;$('message').textContent='正在生成动效视频　'+Math.round(f*100)+'%'}
    },signal);
    if(signal.aborted)throw new DOMException('已取消','AbortError');
    fileURL=URL.createObjectURL(blob);$('againVideo').href=fileURL;
    $('againVideo').download=active.id+'-'+active.name.replace(/[\\/:*?"<>|]/g,'_')+'-'+aspect+'.mp4';
    $('videoResult').textContent='MP4 已生成 · '+width+' × '+height+' · '+seconds+' 秒 · '+(blob.size/1048576).toFixed(2)+' MB';
    panel('videoDone');$('againVideo').click();
  }catch(err){
    if(token!==abort)return;
    panel('initial');
    if(!signal.aborted){$('failure').hidden=false;$('failure').textContent='视频导出失败。'+err.message+' 仍可导出分层工程。'}
  }
};
$('writeFolder').onclick=async()=>{
  const path=$('rootPath').value.trim();
  if(!/^[a-z]:[\\/].+/i.test(path)){$('folderResult').textContent='请先填写包含盘符的完整草稿目录路径。';$('rootPath').focus();return}
  selecting=true;$('writeFolder').disabled=true;
  try{
    const handle=await showDirectoryPicker({mode:'readwrite',id:'motion-studio-drafts'});
    $('folderResult').textContent='正在新建独立草稿，请勿关闭网页…';
    const folder=await JYExport.writeFolder(zip,handle,path);
    $('folderResult').textContent='已创建独立草稿「'+folder+'」。请重启剪映，在草稿首页查看。若要在原项目中添加素材，请下载并导入透明 MOV 或 MP4。'
  }catch(e){
    $('folderResult').textContent=e.name==='AbortError'?'已取消选择。':e.message;$('writeFolder').disabled=false;
  }finally{selecting=false}
};
const q=new URLSearchParams(location.search);
const start=lookup.get(q.get('id'))||ordered[0],startAspect=Object.hasOwn(aspects,q.get('aspect'))?q.get('aspect'):'wide';
choose(start,{aspect:startAspect});grid();tab('workspace');requestAnimationFrame(tick);
})();

/* Export one silent H.264 track in ISO BMFF. No uploads, external runtimes or real-time capture. */
async function renderStudioMP4({item,o,width,height,seconds},progress,signal){
  const fps=30, count=Math.round(seconds*fps);
  const unsupported='此浏览器不能编码 H.264 视频。请使用新版桌面 Chrome 或 Edge。';
  if(!window.VideoEncoder||!window.VideoFrame)throw new Error(unsupported);
  const bytes=(...ns)=>Uint8Array.of(...ns);
  const word=x=>bytes(x>>>8,x);
  const dword=x=>bytes(x>>>24,x>>>16,x>>>8,x);
  const str=s=>new TextEncoder().encode(s);
  const zero=n=>new Uint8Array(n);
  const join=(...parts)=>{
    const result=zero(parts.reduce((n,v)=>n+v.byteLength,0));
    let i=0;for(const p of parts){result.set(p,i);i+=p.byteLength}
    return result;
  };
  const box=(kind,...parts)=>join(dword(8+parts.reduce((n,v)=>n+v.byteLength,0)),str(kind),...parts);
  const full=(kind,flags,...parts)=>box(kind,dword(flags),...parts);
  const matrix=join(dword(65536),zero(12),dword(65536),zero(12),dword(0x40000000));
  function mux(frames,avcC){
    if(!avcC?.byteLength||frames.length!==count||!frames[0].key)throw new Error('编码器没有返回完整的视频帧，请重新导出。');
    const sync=[];
    for(let i=0;i<frames.length;i++){
      if(Math.abs(frames[i].time-i*1000000/fps)>1)throw new Error('此编码器改变了视频帧序，请切换到 Chrome 或 Edge 后重试。');
      if(frames[i].key)sync.push(dword(i+1));
    }
    const timescale=dword(fps*1000),duration=dword(count*1000);
    const ftyp=box('ftyp',str('isom'),dword(0x200),str('isomiso2avc1mp41'));
    const mvhd=full('mvhd',0,zero(8),timescale,duration,dword(65536),word(256),zero(10),matrix,zero(24),dword(2));
    const tkhd=full('tkhd',7,zero(8),dword(1),zero(4),duration,zero(16),matrix,dword(width*65536),dword(height*65536));
    const mdhd=full('mdhd',0,zero(8),timescale,duration,word(0x55c4),zero(2));
    const hdlr=full('hdlr',0,zero(4),str('vide'),zero(12),str('VideoHandler\0'));
    const vmhd=full('vmhd',1,zero(8));
    const dinf=box('dinf',full('dref',0,dword(1),full('url ',1)));
    const avc1=box('avc1',zero(6),word(1),zero(16),word(width),word(height),dword(72*65536),dword(72*65536),
      zero(4),word(1),zero(32),word(24),word(0xffff),box('avcC',avcC));
    const stsd=full('stsd',0,dword(1),avc1);
    const stts=full('stts',0,dword(1),dword(count),dword(1000));
    const stss=full('stss',0,dword(sync.length),...sync);
    const stsc=full('stsc',0,dword(1),dword(1),dword(count),dword(1));
    const stsz=full('stsz',0,dword(0),dword(count),...frames.map(f=>dword(f.data.byteLength)));
    const stco=full('stco',0,dword(1),dword(ftyp.byteLength+8));
    const stbl=box('stbl',stsd,stts,stss,stsc,stsz,stco);
    const mdia=box('mdia',mdhd,hdlr,box('minf',vmhd,dinf,stbl));
    const moov=box('moov',mvhd,box('trak',tkhd,mdia));
    const total=frames.reduce((sz,f)=>sz+f.data.byteLength,8);
    return new Blob([ftyp,dword(total),str('mdat'),...frames.map(f=>f.data),moov],{type:'video/mp4'});
  }
  const cancel=()=>{if(signal?.aborted)throw new DOMException('已取消','AbortError')};
  let config;
  for(const hardwareAcceleration of ['prefer-software','no-preference']){
    const cfg={codec:'avc1.420028',width,height,bitrate:10000000,framerate:fps,latencyMode:'realtime',
               hardwareAcceleration,avc:{format:'avc'}};
    try{if((await VideoEncoder.isConfigSupported(cfg)).supported){config=cfg;break}}catch{}
  }
  if(!config)throw new Error(unsupported);
  cancel();
  const canvas=Object.assign(document.createElement('canvas'),{width,height});
  const output=canvas.getContext('2d');
  const frames=[];
  let avcC,failed;
  const encoder=new VideoEncoder({
    output(chunk,meta){
      const description=meta?.decoderConfig?.description;
      if(description?.byteLength&&!avcC)avcC=new Uint8Array(description).slice();
      const data=zero(chunk.byteLength);chunk.copyTo(data);
      frames.push({data,key:chunk.type==='key',time:chunk.timestamp});
    },
    error(){failed=new Error('H.264 视频编码中断，请关闭其他视频任务并重试。')}
  });
  try{
    encoder.configure(config);
    const time=i=>Math.round(i*1000000/fps);
    for(let i=0;i<count;i++){
      cancel();
      if(failed)throw failed;
      StudioFrames.render(canvas,item,i/count,o,width,height,false);
      output.save();output.globalCompositeOperation='destination-over';output.fillStyle=o.paper;
      output.fillRect(0,0,width,height);output.restore();
      const frame=new VideoFrame(canvas,{timestamp:time(i),duration:time(i+1)-time(i),alpha:'discard'});
      try{encoder.encode(frame,{keyFrame:i%fps===0})}finally{frame.close()}
      if(i%3===0||encoder.encodeQueueSize>4){
        progress((i+1)/count*.98);
        const then=performance.now();
        do{
          await new Promise(resolve=>setTimeout(resolve,5));
          cancel();if(failed)throw failed;
          if(performance.now()-then>30000)throw new Error('视频编码超时，请重试。');
        }while(encoder.encodeQueueSize>4)
      }
    }
    await encoder.flush();cancel();if(failed)throw failed;
    const video=mux(frames,avcC);progress(1);return video;
  }finally{
    if(encoder.state!=='closed')encoder.close();
    canvas.width=canvas.height=1;
  }
}
