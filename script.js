'use strict';
const $ = s => document.querySelector(s);
const search = $('#search'), interviews = $('#interview-list'), albums = $('#album-list');
const dialog = $('dialog'), detail = $('#detail');
const node = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
function link(label, url, cls) {
  const a = node('a', label, cls);
  if (/^#[a-z0-9-]+$/.test(url) || /^https:\/\//.test(url)) a.href = url;
  return a;
}
let lang = 'en';
try { if (localStorage.getItem('ge-lang') === 'zh') lang = 'zh'; } catch {}
const t = (en, zh) => lang === 'en' ? en : zh;
const tr = s => t(...s.split('|'));
const labels = {
  artist:'Artist|艺术家', album:'Album|专辑', track:'Song|歌曲', ep:'EP|EP', book:'Book|书籍',
  art:'Art|美术', film:'Film|电影', place:'Stage & school|舞台与学校', fashion:'Fashion|时尚',
  instrument:'Instrument|乐器', series:'TV & podcasts|剧集与播客', pick:'Selection|选荐',
  production:'Production|制作', comparison:'Comparison|联想', credit:'Credits|署名',
  influence:'Influences|灵感', live:'Live|现场', collaboration:'Collaboration|合作',
  writing:'Writing|写作', history:'History|历程', interview:'Interview|采访', column:'Column|专栏',
  en:'English|英语', ja:'Japanese|日语', zh:'Chinese|中文', fr:'French|法语', es:'Spanish|西语'
};
const label = key => tr(labels[key] || key);
const norm = s => s.normalize('NFKC').toLowerCase().replace(/[’'.,，、!?？!\s-]/gu, '');
const uniq = list => [...new Set(list)];
let sources = [], records = [], items = [], notes = [], failed = [];
const byId = new Map(), related = new Map(), keywords = new Map();
const forId = id => related.get(id) || [];
const nameOf = x => x.name || x.title;
const sourceName = s => s.publisher + ' · ' + s.year;
const sectionIds = ['home','interviews','listening','timeline','index','about'];
const hash = () => location.hash.slice(1);
const svgNS = 'http://www.w3.org/2000/svg';

// A family of projected loops, printed over the halftone circle.
for (let i = 0; i < 104; i++) {
  const path = document.createElementNS(svgNS,'ellipse');
  const u = i / 103, theta = 2 * Math.PI * u;
  path.setAttribute('cx', 78 + 357*u);
  path.setAttribute('cy', 198 + Math.sin(theta)*36);
  path.setAttribute('rx', 62 + 34*Math.sin(theta+.45));
  path.setAttribute('ry', 95 + 48*Math.cos(theta+.3));
  path.setAttribute('transform','rotate('+(24*Math.cos(theta)-11)+' '+(78+357*u)+' '+(198+Math.sin(theta)*36)+')');
  $('#strings').append(path);
}

function options(id, title, pairs) {
  const el = $(id), previous = el.value;
  el.setAttribute('aria-label',title);
  el.replaceChildren(...pairs.map(([key,value]) => new Option(value,key)));
  if (pairs.some(([k]) => k === previous)) el.value = previous;
}
function renderInterviews() {
  const q = norm(search.value), year = $('#year').value, language = $('#language').value;
  const filtered = sources.filter(s => (!year || String(s.year) === year)
    && (!language || language === s.language) && (!q || keywords.get(s.id).some(k => k.includes(q))));
  interviews.replaceChildren();
  $('#count').textContent = t(filtered.length+' of '+sources.length+' sources', '显示 '+filtered.length+' 篇，共 '+sources.length+' 篇');
  if (!filtered.length) interviews.append(node('p',t('No matches. Try a different title or reset the filters.','没有匹配项。换个关键词，或重置筛选。')));
  for (const s of filtered) {
    const row = link(undefined,'#'+s.id,'row');
    const stamp = node('div',undefined,'stamp');
    stamp.append(node('span',s.date,'year'),node('strong',s.publisher),node('small',label(s.language)+' / '+label(s.format)));
    const blurb = node('div',undefined,'blurb');
    const title = node('h3',s.title.split('。Interview for')[0]);
    title.lang = s.language;
    blurb.append(title,node('p',s.summary[lang]));
    row.append(stamp,blurb,node('span','↗','arrow'));
    interviews.append(row);
  }
}
const colors = [['#bdc9f8','#20213b','26% 44%'],['#dae96f','#343022','69% 63%'],['#862238','#ffc1ab','43% 32%'],['#30272c','#d8d5c0','50% 50%'],['#f5907a','#76253c','20% 68%']];
function renderAlbums() {
  albums.replaceChildren();
  records.forEach((x,i) => {
    const card = link(undefined,'#'+x.id);
    const sleeve = node('div',undefined,'sleeve');
    const [base,stroke,at] = colors[i%colors.length];
    for (const [k,v] of Object.entries({base,stroke,at})) sleeve.style.setProperty('--'+k,v);
    sleeve.append(node('b',String(i+1).padStart(2,'0')));
    sleeve.setAttribute('aria-hidden','true');
    card.append(sleeve,node('small',x.year+' / '+x.artist),node('h3',x.title));
    albums.append(card);
  });
}
function renderTimeline() {
  const events = $('#events');
  events.replaceChildren();
  const publication = $('#clock').value === 'pub';
  const rows = publication ? [...sources].reverse() : notes.filter(n=>n.event_year).sort((a,b)=>a.event_year-b.event_year);
  for (const x of rows) {
    const a = link(undefined,'#'+x.id,'event');
    a.append(node('strong',x.event_year || x.year,'year'),node('span',publication ? x.publisher+' — '+x.summary[lang] : x.text[lang]),node('b','↗','arrow'));
    events.append(a);
  }
}
function tags(ids, count=false) {
  const box = node('div',undefined,'tags');
  for (const id of ids) {
    const x = byId.get(id);
    if (!x) continue;
    const a = link(nameOf(x),'#'+id);
    if (count) a.append(node('sup',forId(id).length));
    box.append(a);
  }
  return box;
}
function renderIndex() {
  const kind = $('#kind').value;
  $('#entities').replaceChildren(tags(items.filter(x=>!kind || x.type===kind).map(x=>x.id),true));
}
function noteCard(n, insideSource=false) {
  const s = byId.get(n.source_id);
  const card = node('article');
  const voice = n.voice === 'editorial' ? t('Editorial','媒体说明') : n.voice;
  card.append(link(label(n.relation)+' / '+voice,'#'+n.id,'meta'),node('p',n.text[lang]),tags(n.entity_ids));
  card.append(node('span',n.locator[lang],'locator'));
  card.append(link(s.publisher+' ↗',s.url,'source'));
  if (!insideSource) card.append(link(t('Read entry','阅读档案')+' →','#'+s.id,'source'));
  if (n.reference) card.append(link(t('Further source','补充来源')+' ↗',n.reference,'source'));
  return card;
}
function graph(x, bundle) {
  // One hop through the notes. Draw connectors to the actual wrapped label positions.
  const wrap = node('div',undefined,'graph'), hub = node('strong',nameOf(x),'hub');
  const edges = document.createElementNS(svgNS,'svg'), targets = node('div');
  edges.setAttribute('aria-hidden','true');
  const people = uniq(bundle.flatMap(n=>n.entity_ids)).filter(id=>id!==x.id && byId.has(id));
  const pubs = uniq(bundle.map(n=>n.source_id));
  for (const id of [...pubs,...people]) {
    const item = byId.get(id);
    targets.append(link(item.publisher ? '↗ '+sourceName(item) : nameOf(item),'#'+id));
  }
  wrap.append(edges,hub,targets);
  function draw() {
    if (!wrap.isConnected) return;
    edges.replaceChildren();
    const box = wrap.getBoundingClientRect(), h = hub.getBoundingClientRect();
    for (const a of targets.children) {
      const r = a.getBoundingClientRect(), mid = (h.right+r.left)/2-box.left;
      const y1=h.top+h.height/2-box.top, y2=r.top+r.height/2-box.top;
      const path=document.createElementNS(svgNS,'path');
      path.setAttribute('d','M'+(h.right-box.left)+' '+y1+' C'+mid+' '+y1+' '+mid+' '+y2+' '+(r.left-box.left)+' '+y2);
      path.setAttribute('stroke','#a32a39'); path.setAttribute('fill','none');
      edges.append(path);
    }
  }
  observer = new ResizeObserver(draw);
  observer.observe(wrap);
  return wrap;
}
let observer, origin, depth = 0;
function showDetail(x) {
  observer?.disconnect();
  detail.replaceChildren();
  const bundle = forId(x.id);
  const title = node('h2',x.text ? label(x.relation) : nameOf(x));
  title.id = 'title';
  if (x.publisher) {
    title.lang=x.language;
    detail.append(node('span',x.date+' / '+x.publisher+' / '+label(x.language),'meta'),title,
      node('p',x.author+' · '+label(x.format)),node('p',x.summary[lang]),
      link(t('Original article ↗','打开原文 ↗'),x.url,'source'),
      node('small',t('Checked ','核对于 ')+x.checked),
      node('h3',t('Reading notes','阅读笔记')+' / '+bundle.length));
    for (const n of bundle) detail.append(noteCard(n,true));
  } else if (x.text) {
    detail.append(node('span',sourceName(byId.get(x.source_id)),'meta'),title,noteCard(x));
  } else {
    detail.append(node('span',label(x.type),'meta'),title);
    if (x.artist_id) detail.append(link(x.artist+' · '+x.year,'#'+x.artist_id),node('br'),
      link(t('Catalogue ↗','唱片目录 ↗'),x.catalog,'source'),
      link(t('Find on Spotify ↗','在 Spotify 搜索 ↗'),'https://open.spotify.com/search/'+encodeURIComponent(x.artist+' '+x.title),'source'));
    if (bundle.length) {
      detail.append(node('p',t('Lines connect sources and names in the same notes.','连线指向原刊和同一条笔记中出现的名字。')));
      const group = node('details'), size = uniq(bundle.flatMap(n=>n.entity_ids.concat(n.source_id))).length - 1;
      group.open = size <= 9;
      group.append(node('summary',t('Connections','关联')+' / '+size),graph(x,bundle));
      detail.append(group);
    }
    for (const n of bundle) detail.append(noteCard(n));
  }
  if (!dialog.open) {
    origin = document.activeElement;
    dialog.showModal();
  }
  $('#prev').style.visibility = depth ? 'visible' : 'hidden';
  dialog.scrollTop = 0;
  $('#close').focus({preventScroll:true});
}
function route(scroll=false) {
  const x = byId.get(hash());
  if (x) return showDetail(x);
  observer?.disconnect();
  if (dialog.open) {
    dialog.close();
    if (origin?.isConnected) origin.focus({preventScroll:true});
  }
  if (scroll && sectionIds.includes(hash())) document.getElementById(hash()).scrollIntoView();
}
// Preserve native Back/Forward while closing the whole reading stack in one action.
function openEntry(id) {
  if (!byId.has(id) || id===hash()) return;
  depth = dialog.open ? depth+1 : 1;
  history.pushState({depth,direct:dialog.open && (depth===1 || history.state?.direct)},'', '#'+id);
  route();
}
function closeEntry() {
  if (depth && history.state?.direct) {
    closeDirect = true;
    history.go(-depth);
  } else if (depth) history.go(-depth);
  else {
    history.replaceState(null,'',location.pathname+location.search);
    route();
  }
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
  const id=a.hash.slice(1);
  if (byId.has(id)) { e.preventDefault(); openEntry(id); }
});
let closeDirect = false;
window.addEventListener('popstate',()=>{
  depth=history.state?.depth||0;
  if (closeDirect) {
    closeDirect=false;
    history.replaceState(null,'',location.pathname+location.search);
  }
  route();
});
dialog.addEventListener('cancel',e=>{e.preventDefault();closeEntry();});
dialog.addEventListener('click',e=>{
  if (e.target!==dialog) return;
  const r=dialog.getBoundingClientRect();
  if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) closeEntry();
});
$('#close').onclick=closeEntry;
$('#prev').onclick=()=>history.back();
function translate() {
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-i]').forEach(el=>el.textContent=tr(el.dataset.i));
  $('#read-lang').textContent=$('#lang').textContent=t('中文','EN');
  $('#prev').setAttribute('aria-label',t('Previous entry','返回上条'));
  $('#close').setAttribute('aria-label',t('Close','关闭'));
  search.placeholder=t('Search names, works, interviews…','搜索人名、作品、采访…');
  search.setAttribute('aria-label',t('Search interviews and related works','搜索采访与相关作品'));
  const allYears=t('All years','全部年份'), allLanguages=t('All languages','全部语种'), allTypes=t('All types','全部类型');
  options('#year',allYears,[['',allYears],...uniq(sources.map(s=>String(s.year))).map(y=>[y,y])]);
  options('#language',allLanguages,[['',allLanguages],...uniq(sources.map(s=>s.language)).map(l=>[l,label(l)])]);
  options('#clock',t('Timeline type','时间轴类型'),[['event',t('Creative work','艺术生涯')],['pub',t('Publications','资料发表')]]);
  options('#kind',allTypes,[['',allTypes],...uniq(items.map(x=>x.type)).sort().map(k=>[k,label(k)])]);
  $('#status').hidden=!failed.length;
  $('#status').textContent=t('Some files could not load. Refresh to retry. ','部分资料无法加载，请刷新重试。')+failed.join(', ');
  renderInterviews();renderAlbums();renderTimeline();renderIndex();
  if (dialog.open) route();
}
$('#read-lang').onclick=$('#lang').onclick=()=>{
  lang=t('zh','en');
  try {localStorage.setItem('ge-lang',lang);} catch {}
  translate();
};
search.oninput=$('#year').onchange=$('#language').onchange=renderInterviews;
$('#kind').onchange=renderIndex;
$('#clock').onchange=renderTimeline;
$('#clear').onclick=()=>{search.value=$('#language').value=$('#year').value='';renderInterviews();search.focus();};
$('#random').onclick=()=>openEntry(notes[Math.floor(Math.random()*notes.length)].id);
async function load() {
  translate();
  const files=['interviews','albums','entities','notes'];
  const results=await Promise.allSettled(files.map(async name=>{
    if (window.archiveData) return window.archiveData[name];
    const response=await fetch('data/'+name+'.json');
    if (!response.ok) throw Error(name);
    const rows=await response.json();
    if (!Array.isArray(rows)) throw Error(name);
    return rows;
  }));
  const [i,a,e,n]=results.map((r,j)=>{
    if (r.status==='fulfilled') return r.value;
    failed.push(files[j]);return [];
  });
  sources=i.filter(x=>x.status==='verified');
  records=a.filter(x=>x.status==='verified');
  items=[...e,...records].sort((x,y)=>nameOf(x).localeCompare(nameOf(y),'en'));
  for (const x of [...sources,...items]) byId.set(x.id,x);
  notes=n.filter(x=>byId.get(x.source_id)?.publisher);
  for (const note of notes) {
    byId.set(note.id,note);
    for (const id of [note.source_id,...note.entity_ids]) {
      if (!related.has(id)) related.set(id,[]);
      related.get(id).push(note);
    }
  }
  for (const s of sources) {
    const words=['Georgia Ellery','乔治亚·埃勒里','ジョージア・エラリー',s.title,s.publisher,s.author,s.date,...Object.values(s.summary)];
    for (const note of forId(s.id)) {
      words.push(note.voice,...Object.values(note.text),...Object.values(note.locator),...labels[note.relation].split('|'));
      for (const id of note.entity_ids) {
        const entry=byId.get(id);
        if (entry) words.push(nameOf(entry),...(entry.aliases || []),...(labels[entry.type] || entry.type).split('|'));
      }
    }
    keywords.set(s.id,words.map(norm));
  }
  $('#random').disabled=!notes.length;
  depth=history.state?.depth||0;
  translate();
  route(true);
}
load().catch(error=>{
  console.error(error);
  $('#status').hidden=false;
  $('#status').textContent=t('Unable to read archive. Please refresh.','资料格式有误，请刷新再试。');
});
