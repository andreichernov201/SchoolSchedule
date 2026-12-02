// Variables used by Scriptable.
// icon-color: teal; icon-glyph: graduation-cap;
// SchoolSchedule 4.4 · iPhone · средний виджет
const BELLS = Array.from({length:7},(_,i)=>[String(9+i).padStart(2,'0')+':00',String(9+i).padStart(2,'0')+':45']);

const DEFAULT_WEEK = Object.fromEntries([1,2,3,4,5].map(d=>[d,Array(7).fill(null)]));

const DAYS = [
  'Воскресенье','Понедельник','Вторник',
  'Среда','Четверг','Пятница','Суббота'
];

const MONTHS = [
  'января','февраля','марта','апреля',
  'мая','июня','июля','августа',
  'сентября','октября','ноября','декабря'
];

const clone = x => JSON.parse(JSON.stringify(x));
const CALENDAR = {
  source: 'https://edu.gov.ru/press/11820/minprosvescheniya-rossii-napravilo-v-regiony-rekomendacii-po-grafiku-kanikul-v-2026-27-uchebnomu-godu/',
  year: '2026/27',
  periods: [['2026-10-26','2026-11-03'],['2026-12-31','2027-01-10'],
    ['2027-03-27','2027-04-04'],['2027-05-27','2027-08-31']]
};
const DEFAULT_GROUP_ROOMS = ['',''];
const defaults = () => ({ schemaVersion: 4, week: clone(DEFAULT_WEEK), bells: clone(BELLS), holidays: clone(CALENDAR.periods), calendarEdition: CALENDAR.year, englishGroup: 'english-first', groupRooms: clone(DEFAULT_GROUP_ROOMS), changes: {}, wednesdays: {}, timer: true });
const pad = n => String(n).padStart(2,'0');

const key = d =>
  `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;

const clock = d =>
  `${pad(d.getHours())}:${pad(d.getMinutes())}`;

const dateLabel = d =>
  `${d.getDate()} ${MONTHS[d.getMonth()]}`;

const fullDay = d =>
  `${DAYS[d.getDay()]}, ${dateLabel(d)}`;

const midnight = d =>
  new Date(d.getFullYear(),d.getMonth(),d.getDate());

function shift(d,n) {
  const x = midnight(d);
  x.setDate(x.getDate()+n);
  return x;
}

function at(d,t) {
  const [h,m] = t.split(':').map(Number);
  const x = midnight(d);
  x.setHours(h,m);
  return x;
}

function parseDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;

  const [y,m,d] = s.split('-').map(Number);
  const x = new Date(y,m-1,d);

  return key(x) === s ? x : null;
}

const minutes = (a,b) =>
  Math.round((b-a)/60000);

const clamp = (x,a,b) =>
  Math.min(b,Math.max(a,x));

const last = xs => xs[xs.length-1];

const word = (n,forms) =>
  forms[
    n%100>=11 && n%100<=14 ? 2 :
    n%10===1 ? 0 :
    n%10>=2 && n%10<=4 ? 1 : 2
  ];

const count = n =>
  `${n} ${word(n,['урок','урока','уроков'])}`;

function validItem(x) {
  return x === null || (
    Array.isArray(x) &&
    x.length === 2 &&
    typeof x[0] === 'string' &&
    x[0].trim().length > 0 &&
    typeof x[1] === 'string'
  );
}


const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const validTime = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const validOrder = x => x === 'info-first' || x === 'english-first';

function validBells(b) {
  return Array.isArray(b) && b.length === BELLS.length && b.every((p,i) =>
    Array.isArray(p) && p.length === 2 && p.every(validTime) &&
    p[0] < p[1] && (!i || b[i-1][1] <= p[0]));
}
function validSettings(s) {
  return record(s) && s.schemaVersion === 4 && validBells(s.bells) && record(s.week) &&
    [1,2,3,4,5].every(n => own(s.week,n)) &&
    Object.entries(s.week).every(([d,v]) => /^[0-6]$/.test(d) && Array.isArray(v) &&
      v.length === BELLS.length && v.every(validItem)) &&
    Array.isArray(s.holidays) && s.holidays.every(r => Array.isArray(r) && r.length === 2 &&
      parseDate(r[0]) && parseDate(r[1]) && r[0] <= r[1]) &&
    record(s.changes) && Object.entries(s.changes).every(([day,map]) =>
      parseDate(day) && record(map) && Object.entries(map).every(([i,v]) => /^[0-6]$/.test(i) && validItem(v))) &&
    record(s.wednesdays) && Object.entries(s.wednesdays).every(([day,v]) =>
      parseDate(day)?.getDay() === 3 && validOrder(v)) && typeof s.timer === 'boolean' && (s.englishGroup === null || validOrder(s.englishGroup)) && s.calendarEdition === CALENDAR.year && Array.isArray(s.groupRooms) && s.groupRooms.length===2 && s.groupRooms.every(r=>typeof r==='string');
}

function baseDay(s,d) {
  return (s.week[d.getDay()] || Array(BELLS.length).fill(null)).slice();
}
function applyOrder(slots,order,rooms) {
  const english = ['Английский',rooms[0]], info = ['Информатика',rooms[1]];
  [slots[1],slots[4]] = order === 'info-first' ? [info,english] : [english,info];
}
function regularOrder(s) {
  for (const order of ['english-first','info-first']) {
    const slots = [];
    applyOrder(slots,order,s.groupRooms);
    if ([1,4].every(i => JSON.stringify(slots[i]) === JSON.stringify(s.week[3][i]))) return order;
  }
  return null;
}
function setGroup(s,group) {
  // Обычные личные пропуски и замены остаются поверх группового шаблона.
  const old = [], next = [];
  if (s.englishGroup) applyOrder(old,s.englishGroup,s.groupRooms);
  applyOrder(next,group,s.groupRooms);
  for (const i of [1,4]) {
    const current=s.week[3][i];
    if (s.englishGroup ? JSON.stringify(current)===JSON.stringify(old[i]) :
        current && ['Английский','Информатика'].includes(current[0])) s.week[3][i]=next[i];
  }
  s.englishGroup=group;
}
function addCalendarPeriods(s) {
  for (const [a,b] of CALENDAR.periods) {
    if (!s.holidays.some(([start,end])=>start<=b && end>=a)) s.holidays.push([a,b]);
  }
  s.holidays.sort((a,b)=>a[0].localeCompare(b[0]));
}
function upgradeSettings(s) {
  if (!own(s,'groupRooms')) {
    const pair=[s.week[3][1],s.week[3][4]];
    s.groupRooms=['Английский','Информатика'].map((name,i)=>pair.find(v=>v?.[0]===name)?.[1] ?? DEFAULT_GROUP_ROOMS[i]);
  }
  if (!own(s,'englishGroup')) s.englishGroup=regularOrder(s);
  if (s.calendarEdition!==CALENDAR.year) {
    addCalendarPeriods(s); s.calendarEdition=CALENDAR.year;
  }
  // Разовые перестановки из 4.0 становятся обычными персональными заменами.
  if (!record(s.wednesdays) || !record(s.changes)) throw Error('Некорректные замены');
  for (const [day,order] of Object.entries(s.wednesdays)) {
    if (!validOrder(order) || parseDate(day)?.getDay()!==3) throw Error('Некорректная среда');
    const slots=[]; applyOrder(slots,order,s.groupRooms);
    const existing=s.changes[day] || {};
    if (!record(existing)) throw Error('Некорректные замены');
    s.changes[day]={1:slots[1],4:slots[4],...existing};
  }
  s.wednesdays={};
  return s;
}
function slotsFor(d,s) {
  const k = key(d), base = baseDay(s,d), changes = s.changes[k] || {};
  if (s.wednesdays[k]) applyOrder(base,s.wednesdays[k],s.groupRooms);
  return base.map((value,i) => own(changes,i) ? changes[i] : value);
}
function holiday(d,s) {
  const k = key(d);
  return s.holidays.find(([a,b]) => a <= k && k <= b);
}
function lessons(d,s) {
  if (holiday(d,s)) return [];
  return slotsFor(d,s).map((v,i) => v && ({
    n:i+1, name:v[0], room:v[1], start:at(d,s.bells[i][0]), end:at(d,s.bells[i][1])
  })).filter(Boolean);
}
function nextDay(d,s) {
  const regular = Object.values(s.week).some(slots => slots.some(Boolean));
  if (!regular) {
    const dates = [...new Set([...Object.keys(s.changes),...Object.keys(s.wednesdays)])].sort();
    const today = key(d);
    for (const k of dates) {
      if (k <= today) continue;
      const day = parseDate(k), list = lessons(day,s);
      if (list.length) return {day,list};
    }
    return null;
  }
  let day = shift(d,1);
  while (day.getFullYear() <= 9999) {
    const closed = holiday(day,s);
    if (closed) { day = shift(parseDate(closed[1]),1); continue; }
    const list = lessons(day,s);
    if (list.length) return {day,list};
    day = shift(day,1);
  }
  return null;
}
function gapLabel(previous,next) {
  return next.n > previous.n+1 ? 'Окно до '+clock(next.start) :
    'Перемена '+minutes(previous.end,next.start)+' мин';
}


function getState(now,s) {
  const today = lessons(now,s);

  const done = today.filter(
    l => l.end <= now
  ).length;

  const current = today.find(
    l => l.start <= now && now < l.end
  );

  const future = today.filter(
    l => l.start > now
  );

  const next = future[0];

  // Текущий урок

  if (current) {
    return {
      mode: 'lesson',
      day: now,
      list: today,
      done,
      current,
      upcoming: future,
      target: current.end,

      progress: clamp(
        (now-current.start) /
        (current.end-current.start),
        0,1
      ),

      detail: next
        ? gapLabel(current,next)
        : 'Последний урок'
    };
  }

  // Перемена или ожидание занятий

  if (next) {
    return {
      mode: done ? 'break' : 'before',
      day: now,
      list: today,
      done,
      upcoming: future,
      target: next.start,
      progress: 0,

      detail: done
        ? gapLabel(today[done-1],next)
        : `Начало в ${clock(next.start)}`
    };
  }

  // Следующий учебный день

  const following = nextDay(now,s);

  if (following) {
    return {
      mode: today.length ? 'after' : 'off',
      day: following.day,
      list: following.list,
      done: 0,
      upcoming: following.list,
      target: null,
      progress: 0,

      detail: `Начало в ${clock(following.list[0].start)}`
    };
  }

  if (today.length) {
    return {mode:'finished', day:now, list:today, done:today.length,
      upcoming:[], target:null, progress:0, detail:'Следующих занятий пока нет'};
  }
  return {
    mode: 'empty',
    day: now,
    list: [],
    done: 0,
    upcoming: [],
    target: null,
    progress: 0,
    detail: 'Проверь настройки'
  };
}


// Две чередующиеся версии: действующая копия не участвует в записи.
const fm = typeof FileManager === 'undefined' ? null : FileManager.local();
const file = name => fm.joinPath(fm.documentsDirectory(),'SchoolSchedule-'+name+'.json');
let storageWarning = '', storageSource = '', fingerprint = '';
function inspectFile(name,legacy=false) {
  const path = file(name);
  if (!fm.fileExists(path)) return {name,path};
  const raw = fm.readString(path);
  if (typeof raw !== 'string') throw Error('Не удалось прочитать '+name);
  try {
    const data = JSON.parse(raw);
    if (legacy && (!record(data) || own(data,'schemaVersion') || !['week','changes','holidays','timer'].every(k=>own(data,k)))) throw Error();
    const value = legacy ? {...data,schemaVersion:4,bells:clone(BELLS),wednesdays:{}} : data.settings;
    const rev = legacy ? 0 : data.revision;
    upgradeSettings(value);
    if (!validSettings(value) || !Number.isSafeInteger(rev) || rev < 0) throw Error();
    return {name,path,raw,value,rev};
  } catch (_) { return {name,path,raw,invalid:true}; }
}
function readStore() {
  const copies = [inspectFile('v4-a'),inspectFile('v4-b')];
  let active = copies.filter(c=>c.value).sort((a,b)=>b.rev-a.rev)[0];
  const inputs = copies.slice();
  if (!active) {
    const old = inspectFile('v3',true);
    inputs.push(old);
    if (old.value) active = old;
  }
  return {copies,active,invalid:inputs.some(c=>c.invalid),stamp:JSON.stringify(inputs.map(c=>c.raw ?? null))};
}
function load() {
  fingerprint = '';
  try {
    const r = readStore();
    fingerprint = r.stamp;
    storageWarning = r.invalid ? 'Повреждён файл настроек. '+(r.active?'Открыта доступная копия.':'Открыт исходный шаблон.') : '';
    storageSource = r.active?.name || 'Исходный шаблон';
    return r.active?.value || defaults();
  } catch(e) {
    storageWarning = 'Хранилище недоступно. '+String(e);
    storageSource = 'Исходный шаблон';
    return defaults();
  }
}
function commit(s,mutate) {
  const next = clone(s);
  mutate(next);
  if (!validSettings(next)) throw Error('Проверь данные расписания.');
  const r = readStore();
  if (r.stamp !== fingerprint) throw Error('Файл изменился или был недоступен. Закрой расписание и открой снова.');
  const target = r.copies.find(c=>c.name !== r.active?.name);
  const rev = (r.active?.rev ?? 0)+1;
  const raw = JSON.stringify({revision:rev,settings:next});
  const tmp = fm.joinPath(fm.documentsDirectory(),'SchoolSchedule-'+UUID.string()+'.tmp');
  try {
    fm.writeString(tmp,raw);
    if (fm.readString(tmp) !== raw) throw Error('Запись не прошла проверку.');
    if (target.invalid) fm.copy(target.path,target.path+'.damaged-'+UUID.string());
    // The other, active copy is not touched if the replacement fails.
    if (fm.fileExists(target.path)) fm.remove(target.path);
    fm.move(tmp,target.path);
  } finally {
    try { if (fm.fileExists(tmp)) fm.remove(tmp); } catch (_) {}
  }
  Object.assign(s,next);
  const data = r.copies.map(c=>c === target ? raw : c.raw ?? null);
  fingerprint = JSON.stringify(data);
  storageWarning = '';
  storageSource = target.name;
}


function palette() {
  const c = (a,b) =>
    Color.dynamic(new Color(a),new Color(b));

  return {
    bg: c('F8F8FA','141416'),
    fg: c('17171A','FFFFFF'),
    muted: c('66666F','A9A9B2'),
    line: c('E1E1E7','303034'),
    green: c('15794C','67DDA3'),
    amber: c('9A5907','F2BC72'),
    blue: c('315FA7','9AB9FF')
  };
}


function nextRefresh(now,st,s) {
  if (!st.target) return shift(now,1);
  const target = +st.target;
  const threshold = target-3600000;
  return new Date(Math.min(+shift(now,1),(s.timer || st.mode==='before') && threshold > +now ? threshold : target));
}
function makeWidget(now,s,family='medium') {
  const w = new ListWidget(), C = palette(), st = getState(now,s);
  const url = URLScheme.forRunningScript();
  w.url = url+(url.includes('?')?'&':'?')+'day='+key(st.day);
  w.backgroundColor = C.bg;
  w.setPadding(10,12,10,12);
  function label(p,str,n,bold=false,color=C.fg) {
    const t = p.addText(str);
    t.font = bold ? Font.semiboldSystemFont(n) : Font.systemFont(n);
    t.textColor = color; t.lineLimit = 1; t.minimumScaleFactor = n >= 14 ? .83 : .95;
    return t;
  }
  function stack(p,vertical=false) {
    const x = p.addStack();
    if (vertical) x.layoutVertically(); else { x.layoutHorizontally(); x.centerAlignContent(); }
    return x;
  }
  w.refreshAfterDate = nextRefresh(now,st,s);
  if (family !== 'medium') {
    label(w,'Расписание',16,true);
    const hint = w.addText('Выбери средний размер виджета');
    hint.font = Font.systemFont(12); hint.textColor = C.muted;
    return w;
  }
  if (st.mode === 'finished') {
    label(w,fullDay(now),12,true,C.muted); w.addSpacer(6);
    label(w,'Занятия окончены',21,true); w.addSpacer(3);
    label(w,storageWarning || st.detail,12,false,C.muted);
    return w;
  }
  if (st.mode === 'empty') {
    label(w,'Занятий пока нет',21,true); w.addSpacer(5);
    label(w,storageWarning || 'Нажми, чтобы открыть расписание',12,false,C.muted);
    return w;
  }
  const quiet = st.mode==='after' || st.mode==='off' ||
    (st.mode==='before' && st.target-now>3600000);
  const head=stack(w);
  label(head,fullDay(st.day),13,true); head.addSpacer();
  if (storageWarning) label(head,'! Настройки',11,true,C.amber);
  else if (quiet) label(head,'до '+clock(last(st.list).end),11,false,C.muted);
  else label(head,st.done+' / '+st.list.length,11,false,C.muted);

  function lessonRow(column,l) {
    const row=stack(column);
    label(row,clock(l.start),11,false,C.muted); row.addSpacer(4);
    label(row,l.name,12); row.addSpacer();
    if (l.room) {row.addSpacer(3);label(row,l.room,11,false,C.muted);}
  }
  if (quiet) {
    w.addSpacer();
    const grid=stack(w); grid.topAlignContent();
    const split=Math.ceil(st.list.length/2);
    for (const list of [st.list.slice(0,split),st.list.slice(split)]) {
      if (!list.length) continue;
      if (list[0]!==st.list[0]) grid.addSpacer(12);
      const column=stack(grid,true);
      column.spacing=4;
      for (const l of list) lessonRow(column,l);
    }
    w.addSpacer();
    return w;
  }
  const current=st.current, first=current || st.upcoming[0];
  const later=current ? st.upcoming : st.upcoming.slice(1);
  w.addSpacer(4);
  const body=stack(w); body.topAlignContent();
  const left=stack(body,true);
  const status=current?'Урок '+first.n:st.mode==='before'?'До занятий':st.detail.startsWith('Окно')?'Окно':'Перемена';
  label(left,status,11,true,current?C.green:C.muted);
  label(left,first.name,18,true);
  if (first.room) label(left,'Каб. '+first.room,12,false,C.muted);
  label(left,current?clock(first.start)+' – '+clock(first.end):'Начало в '+clock(first.start),12,true);
  if (s.timer && st.target-now<=3600000) {
    const timer=left.addDate(st.target); timer.applyTimerStyle();
    timer.font=Font.mediumMonospacedSystemFont(14); timer.textColor=C.muted;
  }
  if (later.length) {
    body.addSpacer(12);
    const right=stack(body,true);
    for (const l of later) lessonRow(right,l);
  }
  w.addSpacer();
  const bar=stack(w);
  st.list.forEach((l,i)=>{
    if (i) bar.addSpacer(3);
    const seg=stack(bar);
    seg.size=new Size(0,4); seg.addSpacer(); seg.cornerRadius=2;
    seg.backgroundColor=i<st.done ? C.green : l===current ? C.blue : C.line;
  });
  return w;
}


async function choose(title,options,message='') {
  const a = new Alert();

  a.title = title;

  if (message) a.message = message;

  options.forEach(x => a.addAction(x));

  a.addCancelAction('Назад');

  return await a.presentSheet();
}

async function notify(title,message) {
  const a = new Alert();

  a.title = title;
  a.message = message;

  a.addAction('OK');

  await a.presentAlert();
}

async function fields(title,items,message='') {
  const a = new Alert();

  a.title = title;
  a.message = message;

  items.forEach(([p,v]) =>
    a.addTextField(p,v)
  );

  a.addAction('Сохранить');
  a.addCancelAction('Отмена');

  return await a.presentAlert() === 0
    ? items.map((_,i) =>
        a.textFieldValue(i).trim()
      )
    : null;
}


function setChange(s,k,i,value,restore=false) {
  const map = s.changes[k] || {};
  if (restore) delete map[i]; else map[i]=value;
  if (Object.keys(map).length) s.changes[k]=map; else delete s.changes[k];
}
async function pickDay(initial) {
  const p = new DatePicker(); p.initialDate = initial;
  const picked = await p.pickDate();
  return picked ? midnight(picked) : null;
}
async function pickItem(s,old,title) {
  const known = new Map();
  for (const v of [...Object.values(s.week).flat(),...Object.values(s.changes).flatMap(Object.values)]) {
    if (v) known.set(JSON.stringify(v),v);
  }
  const values = [...known.values()].sort((a,b)=>a[0].localeCompare(b[0],'ru'));
  const opts = ['Ввести предмет и кабинет',...values.map(v=>v.filter(Boolean).join(' · '))];
  const n = await choose(title,opts);
  if (n<0) return undefined;
  if (n>0) return values[n-1];
  const v = await fields(title,[['Предмет',old?.[0] || ''],['Кабинет',old?.[1] || '']]);
  if (!v) return undefined;
  if (!validItem(v)) { await notify('Проверь предмет','Введи название урока.'); return undefined; }
  return v;
}
async function editSlot(s,d,i) {
  const k = key(d), day=d.getDay(), current=slotsFor(d,s)[i];
  const existing = own(s.changes[k] || {},i);
  const options = [current?'Заменить на эту дату':'Добавить на эту дату'];
  if (current) options.push('Пропустить на этой неделе');
  if (existing) options.push('Вернуть по расписанию');
  if (current) options.push('Поменять два урока местами');
  options.push('Изменить на все недели');
  const title = fullDay(d)+' · урок '+(i+1);
  const n = await choose(title,options);
  if (n<0) return;
  const action = options[n];
  if (action === 'Поменять два урока местами') {
    const scope = await choose('Поменять местами',['Только на эту дату','Каждую неделю'],title);
    if (scope<0) return;
    const slots = scope===0 ? slotsFor(d,s) : baseDay(s,d);
    const others = slots.map((_,j)=>j).filter(j=>j!==i);
    const n = await choose('С каким уроком?',others.map(j=>(j+1)+'. '+(slots[j]?.[0] || 'Свободно')),
      scope===0?fullDay(d):'Обычный день · '+DAYS[day]);
    if (n<0) return;
    const j = others[n];
    commit(s,v=>{
      if (scope===0) {
        setChange(v,k,i,slots[j]); setChange(v,k,j,slots[i]);
      } else {
        [slots[i],slots[j]]=[slots[j],slots[i]]; v.week[day]=slots;
      }
    });
    return;
  }
  if (action === 'Вернуть по расписанию') return commit(s,v=>setChange(v,k,i,null,true));
  if (action === 'Пропустить на этой неделе') return commit(s,v=>setChange(v,k,i,null));
  if (action === 'Изменить на все недели') {
    const old = baseDay(s,d)[i];
    const what = await choose('Каждую неделю · '+DAYS[day],old?['Заменить урок','Пропускать каждую неделю']:['Добавить урок'],'Урок '+(i+1)+'. Разовые изменения имеют приоритет.');
    if (what<0) return;
    const value = what===1 ? null : await pickItem(s,old,'Каждую неделю · урок '+(i+1));
    if (value !== undefined) commit(s,v=>{
      const slots = baseDay(v,d); slots[i]=value; v.week[day]=slots;
    });
    return;
  }
  const value = await pickItem(s,current,title);
  if (value !== undefined) commit(s,v=>setChange(v,k,i,value));
}
const orderNames = {'info-first':'Информатика 2-м · английский 5-м','english-first':'Английский 2-м · информатика 5-м'};
async function editGroup(s) {
  const orders=Object.keys(orderNames);
  const n=await choose('Моя группа английского',orders.map(o=>(o===s.englishGroup?'✓ ':'')+orderNames[o]),
    'Постоянный выбор для всех сред. Меняются только 2-й и 5-й уроки вместе с кабинетами. Первый урок, личные отмены и замены сохраняются.');
  if (n>=0) commit(s,v=>setGroup(v,orders[n]));
}
async function editHolidays(s,day) {
  const n=await choose('Каникулы · '+CALENDAR.year,
    ['Добавить период',...s.holidays.map(r=>r.join(' — ')),'Рекомендации Минпросвещения'],
    'Четверти. Можно выбрать любой период и изменить его даты.');
  if (n<0) return;
  if (n===s.holidays.length+1) {
    const action=await choose('Календарь Минпросвещения',['Открыть источник','Добавить недостающие периоды'],
      CALENDAR.periods.map(p=>p.join(' — ')).join('\n')+'\nШкола может установить свои даты.');
    if (action===0) await Safari.open(CALENDAR.source);
    if (action===1) commit(s,addCalendarPeriods);
    return;
  }
  const old=n?s.holidays[n-1]:null;
  if (old) {
    const action=await choose(old.join(' — '),['Изменить даты','Удалить период']);
    if (action<0) return;
    if (action===1) {
      if (await choose('Удалить период?',['Удалить'],old.join(' — '))===0) commit(s,v=>v.holidays.splice(n-1,1));
      return;
    }
  }
  const start=await pickDay(old?parseDate(old[0]):day);
  if (!start) return;
  const type=await choose('Конец периода',['Выбрать дату','Один день'],fullDay(start));
  if (type<0) return;
  const initialEnd=old && parseDate(old[1])>=start ? parseDate(old[1]) : start;
  const end=type===1?start:await pickDay(initialEnd);
  if (!end) return;
  if (end<start) { await notify('Проверь даты','Конец периода раньше начала.'); return; }
  commit(s,v=>{
    v.holidays.splice(old?n-1:v.holidays.length,old?1:0,[key(start),key(end)]);
    v.holidays.sort((a,b)=>a[0].localeCompare(b[0]));
  });
}
async function editBells(s) {
  const values = await fields('Звонки на всю неделю',s.bells.map((v,i)=>['Урок '+(i+1),v.join(' – ')]),'В каждой строке укажи начало и конец в формате 08:00 – 08:40.');
  if (!values) return;
  const bells = values.map(v=>v.split(/\s*[-–—]\s*/));
  if (!validBells(bells)) { await notify('Проверь звонки','Нужно семь интервалов ЧЧ:ММ – ЧЧ:ММ по порядку, без пересечений.'); return; }
  commit(s,v=>{v.bells=bells;});
}
// ClassCore Week snapshot adapter. No credentials or personal schedules are bundled.
function importedWeek(payload,subgroup='') {
  const source=payload?.schedule ?? payload;
  if (!record(source) || !Array.isArray(source.lessons) || !Array.isArray(source.bells))
    throw Error('Нужен JSON расписания ClassCore: lessons и bells.');
  if (source.cycle_anchor || source.exceptions?.length || source.lessons.some(l=>l.cycle && l.cycle!=='all'))
    throw Error('Недели А/Б и исключения пока не поддерживаются этим импортом.');
  const time = t => {
    if (typeof t!=='string' || !/^([01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(t))
      throw Error('Некорректное время звонка.');
    return t.slice(0,5);
  };
  const week=clone(DEFAULT_WEEK), bells=Array(7).fill(null);
  for (const b of source.bells) {
    if (!Number.isInteger(b.period) || b.period<1 || b.period>7 || bells[b.period-1])
      throw Error('Некорректный или повторный номер звонка.');
    bells[b.period-1]=[time(b.start),time(b.end)];
  }
  if (!validBells(bells)) throw Error('Нужны семь непересекающихся звонков.');
  const groups=[...new Set(source.lessons.map(l=>l.subgroup).filter(Boolean))];
  if (groups.length && !groups.includes(subgroup)) throw Error('Выбери свою подгруппу.');
  for (const l of source.lessons) {
    if (l.subgroup && l.subgroup!==subgroup) continue;
    if (!Number.isInteger(l.weekday) || l.weekday<1 || l.weekday>7 ||
        !Number.isInteger(l.period) || l.period<1 || l.period>7)
      throw Error('День или номер урока вне диапазона.');
    if (l.start!=null || l.end!=null) {
      if (time(l.start)!==bells[l.period-1][0] || time(l.end)!==bells[l.period-1][1])
        throw Error('Индивидуальное время урока пока не поддерживается.');
    }
    const d=l.weekday%7, i=l.period-1;
    if (!own(week,d)) week[d]=Array(7).fill(null);
    const item=[l.subject,l.room ?? ''];
    if (!validItem(item) || week[d][i]) throw Error('Некорректный или повторный урок.');
    week[d][i]=item;
  }
  if (!Object.values(week).some(day=>day.some(Boolean))) throw Error('В расписании нет уроков.');
  return {week,bells};
}
async function importSchedule(s) {
  const raw=Pasteboard.pasteString();
  if (!raw || raw.length>200000) throw Error('Скопируй JSON расписания в буфер обмена.');
  const payload=JSON.parse(raw), source=payload?.schedule ?? payload;
  if (!Array.isArray(source?.lessons)) throw Error('Не найден список уроков.');
  const groups=[...new Set(source.lessons.map(l=>l.subgroup).filter(Boolean))];
  let group='';
  if (groups.length) {
    const choice=await choose('Подгруппа',groups);
    if (choice<0) return;
    group=groups[choice];
  }
  const data=importedWeek(payload,group);
  const total=Object.values(data.week).reduce((n,day)=>n+day.filter(Boolean).length,0);
  if (await choose('Импорт расписания',['Применить'],count(total)+' · заменятся базовая неделя и звонки. Разовые изменения сохранятся.')!==0) return;
  commit(s,v=>{
    v.week=data.week; v.bells=data.bells;
    const pair=[v.week[3][1],v.week[3][4]];
    v.groupRooms=['Английский','Информатика'].map(name=>pair.find(x=>x?.[0]===name)?.[1] ?? '');
    v.englishGroup=regularOrder(v);
  });
}
async function settings(s,d) {
  const n = await choose('Настройки',['Звонки','Каникулы и выходные','Таймер · '+(s.timer?'включён':'выключен'),'Предпросмотр','Диагностика','Сбросить расписание','Моя группа английского','Обновления','Импорт JSON из буфера'],storageWarning);
  if (n===8) await importSchedule(s);
  if (n===7) await updateSettings(s);
  if (n===6) await editGroup(s);
  if (n===0) await editBells(s);
  if (n===1) await editHolidays(s,d);
  if (n===2) commit(s,v=>{v.timer=!v.timer;});
  if (n===3) await makeWidget(new Date(),s).presentMedium();
  if (n===4) {
    const now=new Date(), st=getState(now,s);
    await notify('SchoolSchedule '+APP_VERSION,'Источник: '+storageSource+'\nНастройки: '+(validSettings(s)?'проверены':'ошибка')+
      '\nБлижайшее запрошенное обновление: '+fullDay(nextRefresh(now,st,s))+' в '+clock(nextRefresh(now,st,s))+
      '\nФактическое время определяет iOS.'+(storageWarning?'\n'+storageWarning:''));
  }
  if (n===5 && await choose('Сбросить расписание?',['Восстановить исходное'],'Неделя, звонки, замены и периоды будут сброшены.')===0) commit(s,v=>Object.assign(v,defaults()));
}
// Сначала закрываем таблицу, затем открываем выбранный экран.
async function selectRow(rows) {
  const t = new UITable(); t.showSeparators = true;
  let selection = null;
  for (const [title,sub,id] of rows) {
    const r = new UITableRow(); r.isHeader = id == null; r.height = sub ? 54 : 39;
    r.addText(title,sub || undefined);
    if (id != null) { r.dismissOnSelect=true; r.onSelect=()=>{selection=id;}; }
    t.addRow(r);
  }
  await t.present();
  return selection;
}
function weekDays(d,s) {
  const mon = shift(d,-((d.getDay()+6)%7));
  return Array.from({length:7},(_,i)=>shift(mon,i)).filter(x=>
    (x.getDay()>=1 && x.getDay()<=5) || lessons(x,s).length || key(x)===key(d) ||
    own(s.changes,key(x)) || baseDay(s,x).some(Boolean));
}
async function browseWeek(d,s) {
  let anchor=d;
  while (true) {
    const days=weekDays(anchor,s);
    const rows=[['Неделя с '+dateLabel(shift(anchor,-((anchor.getDay()+6)%7))),'']];
    for (const day of days) {
      const ls=lessons(day,s);
      rows.push([fullDay(day),ls.length?count(ls.length)+' · '+clock(ls[0].start)+' – '+clock(last(ls).end):'Нет занятий',key(day)]);
    }
    rows.push(['Предыдущая неделя','','prev'],['Следующая неделя','','next']);
    const choice=await selectRow(rows);
    if (choice==='prev' || choice==='next') anchor=shift(anchor,choice==='prev'?-7:7);
    else return choice ? parseDate(choice) : null;
  }
}
function dayRows(d,s,editing) {
  const k=key(d), actual=slotsFor(d,s), changes=s.changes[k] || {}, closed=holiday(d,s);
  const rows=[[fullDay(d),key(new Date())===k?'Сегодня':'']];
  if (storageWarning) rows.push(['Проверить настройки',storageWarning,'settings']);
  if (closed) rows.push(['Нет занятий · каникулы',closed.join(' — '),'holidays']);
  if (d.getDay()===3 && !closed && s.englishGroup) {
    rows.push(['Моя группа английского',orderNames[s.englishGroup] || 'Выбрать группу','order']);
  }
  if (!closed) {
    actual.forEach((v,i)=>{
      const changed=own(changes,i);
      if (!v && !editing && !changed) return;
      const title=(i+1)+'. '+(v?v[0]:changed?'Отменён':'Добавить урок');
      const detail=s.bells[i].join(' – ')+(v?.[1]?' · каб. '+v[1]:'')+(changed?' · на дату':'');
      rows.push([title,detail,i]);
    });
    if (!actual.some(Boolean) && !editing) rows.push(['Уроков нет','']);
    rows.push([editing?'Скрыть пустые места':'Добавить урок / показать все места','', 'edit']);
  }
  rows.push(['Перейти к дате','Сегодня, завтра, неделя или календарь','nav'],['Настройки','Звонки, каникулы, таймер','settings']);
  return rows;
}
async function app(s,initial) {
  let day=initial, editing=false;
  while (true) {
    const action=await selectRow(dayRows(day,s,editing));
    if (action===null) return;
    try {
      if (typeof action==='number') await editSlot(s,day,action);
      else if (action==='edit') editing=!editing;
      else if (action==='order') await editGroup(s);
      else if (action==='settings') await settings(s,day);
      else if (action==='holidays') await editHolidays(s,day);
      else if (action==='nav') {
        const n=await choose('Расписание',['Сегодня','Завтра','Неделя','Календарь','Следующий учебный день','Ближайшая среда']);
        const now=new Date();
        if (n<0) continue;
        let picked;
        if (n===0) picked=now;
        if (n===1) picked=shift(now,1);
        if (n===2) picked=await browseWeek(day,s);
        if (n===3) picked=await pickDay(day);
        if (n===5) picked=shift(now,(3-now.getDay()+7)%7);
        if (n===4) {
          picked=nextDay(day,s)?.day;
          if (!picked) await notify('Расписание','Следующих занятий пока нет.');
        }
        if (picked) {day=midnight(picked);editing=false;}
      }
    } catch(e) { await notify('Не удалось выполнить действие',String(e)); }
  }
}
// Адрес канала задаёт издатель. Расписание и настройки не отправляются.
const UPDATE_RELEASES = 'https://github.com/andreichernov201/SchoolSchedule/releases';
const APP_VERSION = '4.4';
function updateKey() { return 'SchoolSchedule.updates.'+Script.name(); }
function updateConfig() {
  const k=updateKey();
  return Keychain.contains(k) ? JSON.parse(Keychain.get(k)) : {};
}
function storeUpdate(c) { Keychain.set(updateKey(),JSON.stringify(c)); }
function compareVersion(a,b) {
  const parts=v=>v.split('.').map(Number);
  const x=parts(a), y=parts(b);
  for (let i=0;i<3;i++) {
    const diff=(x[i] || 0)-(y[i] || 0);
    if (diff) return diff;
  }
  return 0;
}
async function releaseText(url) {
  const request=new Request(url);
  request.timeoutInterval=3;
  const text=await request.loadString();
  if (request.response?.statusCode!==200 || typeof text!=='string') throw Error('Нет ответа сервера.');
  return text;
}
function scriptLocation() {
  const path=module.filename;
  if (!path || !path.endsWith('/'+Script.name()+'.js')) throw Error('Файл скрипта недоступен.');
  const disk=fm.isFileStoredIniCloud(path) ? FileManager.iCloud() : fm;
  if (!disk.fileExists(path)) throw Error('Файл скрипта недоступен.');
  return {path,disk};
}
function codeVersion(code) {
  return /^\/\/ SchoolSchedule (\d+\.\d+(?:\.\d+)?) · iPhone/m.exec(code)?.[1];
}
let pendingCheck;
function checkUpdate(s) {
  if (!pendingCheck) pendingCheck=checkRelease(s).finally(()=>{pendingCheck=null;});
  return pendingCheck;
}
async function checkRelease(s) {
  if (updateConfig().enabled===false) return;
  let status;
  try {
    const version=(await releaseText(UPDATE_RELEASES+'/latest/download/version.txt')).trim();
    if (!/^\d{1,5}\.\d{1,5}(?:\.\d{1,5})?$/.test(version)) throw Error('Не удалось прочитать версию.');
    status='Установлена актуальная версия.';
    if (compareVersion(version,APP_VERSION)>0) {
      const code=await releaseText(UPDATE_RELEASES+'/download/v'+version+'/SchoolSchedule.js');
      if (code.length>500000 || codeVersion(code)!==version || !code.includes('Script.setWidget(') ||
          !code.includes('Script.complete()')) throw Error('Файл выпуска не прошёл проверку.');
      const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
      new AsyncFunction(code);
      const {path,disk}=scriptLocation();
      const previous=disk.readString(path);
      if (codeVersion(previous)!==APP_VERSION || updateConfig().enabled===false) return;
      const persisted=readStore();
      if (storageWarning || persisted.invalid) throw Error('Требуется восстановить настройки расписания.');
      if (!persisted.active || persisted.active.name==='v3') commit(s,()=>{});
      const tmp=path+'.'+UUID.string()+'.tmp';
      try {
        disk.writeString(tmp,code);
        if (disk.readString(tmp)!==code || disk.readString(path)!==previous) throw Error('Запись не прошла проверку.');
        disk.writeString(path+'.previous.txt',previous);
        disk.move(tmp,path);
      } finally { if (disk.fileExists(tmp)) disk.remove(tmp); }
      status='Версия '+version+' установлена. Откроется при следующем запуске.';
    }
  } catch (_) { status='Обновление отложено. Расписание доступно.'; }
  const latest=updateConfig();
  if (latest.enabled!==false && latest.status!==status) storeUpdate({...latest,status});
  return status;
}
async function updateSettings(s) {
  const cfg=updateConfig(), enabled=cfg.enabled!==false;
  const options=enabled?['Проверить сейчас','Выключить автообновление']:['Включить автообновление'];
  const n=await choose('Обновления',options,'Версия '+APP_VERSION+(cfg.status?'\n'+cfg.status:''));
  if (n<0) return;
  if (!enabled || n===1) { storeUpdate({...cfg,enabled:!enabled,status:''}); return; }
  await notify('Обновления',await checkUpdate(s) || 'Проверка завершена.');
}
if (typeof config !== 'undefined') {
  const settingsData=load();
  if (config.runsInWidget) Script.setWidget(makeWidget(new Date(),settingsData,config.widgetFamily));
  const pendingUpdate=checkUpdate(settingsData).catch(()=>{});
  if (config.runsInApp) {
    if (!Object.values(settingsData.week).some(day=>day.some(Boolean)) && !storageWarning) {
      try {
        if (await choose('Расписание пустое',['Импортировать JSON из буфера'],'Скопируй личное расписание или снимок ClassCore.')===0) await importSchedule(settingsData);
      } catch(e) { await notify('Не удалось импортировать',String(e)); }
    }
    await app(settingsData,parseDate(args.queryParameters?.day) || new Date());
  }
  await pendingUpdate;
  Script.complete();
}

