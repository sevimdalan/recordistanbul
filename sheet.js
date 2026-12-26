/* Record Istanbul — akor/söz sayfası çizimi (song.html ve setlist.html ortak kullanır) */
/* ---------- Bölüm adları ---------- */
const SECTIONS=[
  {keys:["melodi","melody","intro","giriş","giris","aranağme","aranagme","ara"],tr:"Melodi",en:"Melody"},
  {keys:["şan","san","kıta","kita","zemin","verse"],tr:"Kıta",en:"Verse"},
  {keys:["pre-chorus","ön-nakarat"],tr:"Ön nakarat",en:"Pre-Chorus"},
  {keys:["nak","nakarat","chorus"],tr:"Nakarat",en:"Chorus"},
  {keys:["meyan","bridge"],tr:"Meyan",en:"Bridge"},
  {keys:["taksim","solo"],tr:"Taksim",en:"Solo"},
  {keys:["son","bitiş","bitis","coda"],tr:"Son",en:"Coda"},
  {keys:["yavaş","yavas","slow"],tr:"Yavaş",en:"Slow"},
  {keys:["köprü","kopru"],tr:"Köprü",en:"Bridge"}
];
function secLabel(lab,sg){const en=sg&&versionsOf(sg)[0].lang==="english";return String(lab||"").split(/(\s*\/\s*|\s+)/).map(p=>{const s=SECTIONS.find(x=>x.keys.includes(p.toLocaleLowerCase("tr")));return s?s[en?"en":"tr"]:p;}).join("");}
function parseRefs(s){return String(s.refs||"").split("\n").map(l=>l.trim()).filter(l=>/^https?:\/\//.test(l)).map(l=>{const [u,...rest]=l.split("|");return{url:u.trim(),label:rest.join("|").trim()||s.title||(window.t?window.t("refRec"):"Referans kayıt")};});}

/* ---------- Müzik mantığı ---------- */
const LET="CDEFGAB", NAT=[0,2,4,5,7,9,11];
const MAJ=["C","Db","D","Eb","E","F","F#","G","Ab","A","Bb","B"];
const MIN=["C","C#","D","Eb","E","F","F#","G","G#","A","Bb","B"];
const SIMPLE_SHARP=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const SIMPLE_FLAT=["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function parseNote(s){const li=LET.indexOf(s[0]);let a=0;for(const c of s.slice(1)){if(c==="#")a++;else if(c==="b")a--;}return{li,a,pc:(NAT[li]+a+120)%12};}
function moveNote(s,steps,semis,preferFlat){
  if(!steps&&!semis)return s;
  const n=parseNote(s), li=(n.li+steps+70)%7, pc=(n.pc+semis+120)%12;
  const a=((pc-NAT[li]+18)%12)-6;
  let name=LET[li]+(a>0?"#".repeat(a):"b".repeat(-a));
  if(Math.abs(a)>1||["Fb","Cb","E#","B#"].includes(name))name=(preferFlat?SIMPLE_FLAT:SIMPLE_SHARP)[pc];
  return name;
}
function parseKey(t){
  const m=String(t||"").trim().replace(/♯/g,"#").replace(/♭/g,"b").match(/^([A-G])([#b]?)(m(?!aj))?\s*(.*)$/);
  if(!m)return{root:"C",mode:"major",name:"",valid:false};
  return{root:m[1]+m[2],mode:m[3]?"m":(m[4]?"modal":"major"),name:m[4]||"",valid:true};
}
function targetKey(key,t){
  const pc=(parseNote(key.root).pc+t+120)%12;
  const root=t?KEYS[pc]:key.root;
  const steps=(LET.indexOf(root[0])-LET.indexOf(key.root[0])+7)%7;
  return{root,steps,semis:((t%12)+12)%12,preferFlat:root.includes("b")||(["F","D","G","C"].includes(root)&&key.mode!=="major")};
}
const CH_RE=/^([A-G])([#b]{0,2})(.*?)(?:\/([A-G][#b]{0,2}))?$/;
function transposeChord(c,k){
  const m=c.match(CH_RE); if(!m)return c;
  return moveNote(m[1]+m[2],k.steps,k.semis,k.preferFlat)+m[3]+(m[4]?"/"+moveNote(m[4],k.steps,k.semis,k.preferFlat):"");
}
/* ---------- Söz üstü akorlar ----------
   Söz içinde akor, denk geldiği hecenin hemen önüne köşeli parantezle yazılır: "[Fm]Do I have to [Fm/E]rule".
   Satır sonunda sözsüz akor da olur: "world? [Fm/D]". Tonla birlikte transpoze olur. */
const LYCH=/\[([A-G][#b♯♭]{0,2}(?:maj|min|dim|aug|sus|add|[mM0-9+°ø()#b♯♭-])*(?:\/[A-G][#b♯♭]?)?)\]/g;
const hasLyCh=t=>String(t||"").search(LYCH)>=0;
const lyChNorm=c=>c.replace(/♯/g,"#").replace(/♭/g,"b");
function transposeLyrics(t,k){return String(t||"").replace(LYCH,(m,c)=>"["+transposeChord(lyChNorm(c),k)+"]");}
function lyLineHTML(line,k){
  if(!hasLyCh(line))return esc(line);
  // Kelime bölünmez; her akor kendi hecesinin üstünde, iki akor üst üste binmez
  return line.trim().split(/\s+/).map(w=>{
    const p=w.split(LYCH); if(p.length===1)return esc(w); // [söz, akor, söz, akor, söz…]
    let o=esc(p[0]);
    for(let i=1;i<p.length;i+=2)o+=`<span class="lp"><span class="lc">${esc(transposeChord(lyChNorm(p[i]),k).replace(/#/g,"♯").replace(/b/g,"♭"))}</span><span class="lx">${esc(p[i+1])||"&nbsp;"}</span></span>`;
    return `<span class="lw">${o}</span>`;
  }).join(" ");
}
const accGlyph=s=>s.replace(/##/g,"𝄪").replace(/#/g,"♯").replace(/b/g,"♭");
function chordHTML(c,stack,opt){
  const m=c.match(CH_RE); if(!m)return `<span class="ch">${esc(c)}</span>`;
  let rest=m[3], q="", x="";
  const rules=[[/^(maj7|ma7|M7|\^7|△7|Δ7)/,"△","7"],[/^(maj|ma|M|\^|△|Δ)(?=\d|$)/,"△",""],[/^(m7b5|-7b5|ø7|ø|h7|h)/,"ø",""],
    [/^(dim7|o7|°7)/,"o","7"],[/^(dim|o|°)/,"o",""],[/^(aug|\+)/,"+",""],[/^(mmaj7|mM7|m\^7|-\^7|-△7)/,"m△","7"],[/^(min|mi|m|-)/,"m",""]];
  for(const [re,sym,ext] of rules){const mm=rest.match(re);if(mm){q=sym;x=ext;rest=rest.slice(mm[0].length);break;}}
  x=(x+rest).replace(/^\((.*)\)$/,"$1");
  x=esc(x).replace(/b(?=\d)/g,"♭").replace(/#(?=\d)/g,"♯");
  const acc=m[2]?`<span class="acc">${accGlyph(m[2])}</span>`:"";
  const bass=m[4]?`<span class="bs">/${m[4][0]}${m[4].length>1?accGlyph(m[4].slice(1)):""}</span>`:"";
  const qx=(q||x||bass)?`<span class="qx"><span class="q">${q}</span><span class="x">${x}${bass}</span></span>`:"";
  return `<span class="ch${opt?" opt":""}"><span class="r">${m[1]}</span>${acc}${qx}</span>`;
}
// Süre: "2+3" gibi rakamlar ya da "♪♩♪" gibi nota simgeleri (♩=1, ♪=½, ♫=1, ♬=½, nokta=yarısı kadar ekler)
function beatWeight(b){
  if(!b)return 1;
  if(/\d/.test(b))return b.split("+").reduce((a,x)=>a+(+x||0),0)||1;
  const V={"♩":1,"♪":.5,"♫":1,"♬":.5,"𝅗𝅥":2}; let w=0,last=0;
  for(const ch of b){ if(V[ch]){last=V[ch];w+=last;} else if(ch==="."){w+=last/2;} }
  return w||1;
}
function parseLine(line){
  const items=[]; let bar=null, volta=null;
  const close=()=>{if(bar&&bar.chords.length)items.push(bar); bar=null;};
  // {A G F F#} bas yürüyüşünü tek parça olarak tut
  line=line.replace(/\{([^}]*)\}/g,(m,x)=>"{"+x.trim().split(/\s+/).join("_")+"}");
  for(const tok of line.trim().split(/\s+/).filter(Boolean)){
    let t=tok, v=null;
    const vm=t.match(/^(.*?)\[(\d)\.?$/); if(vm){t=vm[1];v=vm[2];}
    if(t===""&&v){close();volta=v;continue;}
    if(/^(\|\|:|:\|\||\|\||\|)$/.test(t)){close();items.push({bl:t});if(v)volta=v;continue;}
    if(!bar){bar={chords:[],volta};volta=null;}
    const mm=t.match(/^<(\d+\/\d+)>$/); if(mm){bar.meter=mm[1];continue;}
    const rm=t.match(/^\{(.*)\}(?:=([^@]*))?(?:@(.*))?$/);
    if(rm){bar.chords.push({run:rm[1].split("_").filter(Boolean),note:rm[2]||"",beats:rm[3]||"",w:rm[3]?beatWeight(rm[3]):1.6});continue;}
    const [raw0,beats]=t.split("@");
    // "=" sonrası not: akorun (ya da ~ alternatifin) altında küçük kırmızı yazı, olduğu gibi gösterilir
    const eq=raw0.indexOf("="), raw=eq<0?raw0:raw0.slice(0,eq), note=eq<0?"":raw0.slice(eq+1);
    const opt=/^\(.*\)$/.test(raw);
    const name=raw.replace(/[()]/g,"").replace(/♯/g,"#").replace(/♭/g,"b");
    bar.chords.push({name,note,opt,beats:beats||"",w:beatWeight(beats)});
  }
  close(); return items;
}
function parseChordText(text){
  return String(text||"").split("\n").filter(l=>l.trim()).map(l=>{
    let lab="", suf="";
    const m=l.match(/^\s*([^|\[\s:][^:|]*?):\s+(.*)$/);
    if(m){lab=m[1].trim();l=m[2];}
    const toks=l.trim().split(/\s+/);
    if(toks.length>1&&/^x(\d+|∞)$/i.test(toks[toks.length-1]))suf=toks.pop().replace(/^x∞$/i,"∞");
    return{lab,box:/^([A-Z]|[IVX]+)$/.test(lab),line:toks.join(" "),suf};
  });
}
function blHTML(t){
  if(t==="||:")return `<span class="bl" aria-hidden="true"><i class="thick"></i><i class="thin"></i><span class="dots"></span></span>`;
  if(t===":||")return `<span class="bl" aria-hidden="true"><span class="dots"></span><i class="thin"></i><i class="thick"></i></span>`;
  if(t==="||")return `<span class="bl" aria-hidden="true"><i class="thin"></i><i class="thick"></i></span>`;
  return `<span class="bl" aria-hidden="true"><i class="thin"></i></span>`;
}
function splitRow(items,narrow){
  const bars=items.filter(i=>i.chords);
  if(bars.length<4||!narrow)return [items];
  let seen=0,cut=-1;
  items.forEach((it,i)=>{if(it.chords){seen++;if(seen===Math.ceil(bars.length/2)&&cut<0)cut=i+1;}});
  if(cut<0||cut>=items.length)return [items];
  const a=items.slice(0,cut+1), b=items.slice(cut+1);
  if(!b.length)return [items];
  b.unshift({bl:"|"});
  return [a,b];
}

/* ---------- Ayarlar (tarayıcıda hatırlanır) ---------- */
const store={get(k,d){try{const v=localStorage.getItem("ri-"+k);return v===null?d:JSON.parse(v);}catch(e){return d;}},set(k,v){try{localStorage.setItem("ri-"+k,JSON.stringify(v));}catch(e){}}};
const state={
  shifts:store.get("shifts",{}), sizes:store.get("sizes",{}),
  split:false, slash:false, script:store.get("script2","latin"), hiddenLangs:[]
};
/* ---------- Çizim ---------- */
const KEYS=["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"];
const nice=s=>s.replace("#","♯").replace("b","♭");
function keyText(key,root){return nice(root);}
// Ton adıyla hedef (ör. "C#m"): kullanıcının yazdığı diyez/bemol korunur
function targetKeyAs(key,root){
  root=root.replace(/♯/g,"#").replace(/♭/g,"b");
  const semis=((parseNote(root).pc-parseNote(key.root).pc)%12+12)%12;
  const steps=(LET.indexOf(root[0])-LET.indexOf(key.root[0])+7)%7;
  return{root,steps,semis,preferFlat:root.includes("b")||(["F","D","G","C"].includes(root)&&key.mode!=="major")};
}
/* ---------- Gitar akor şemaları ----------
   songs.js: guitar: { "Bm7b5": "x2323x/x1324x" }  → perdeler (kalın E'den ince e'ye; x=çalma, 0=açık; 10+ perde için "x.10.12.12.11.x")
   "/" sonrası isteğe bağlı parmak numaraları (aynı parmak aynı perdede birden çok telde → barre çizilir) */
function parseShape(str){
  const [f,g]=String(str).split("/");
  const sp=v=>v&&v.includes(".")?v.split("."):String(v||"").split("");
  const frets=sp(f).map(x=>/^x$/i.test(x)?null:+x), fing=g?sp(g):[];
  return{frets,fing};
}
function chordBoxSVG(str){
  const {frets,fing}=parseShape(str), n=frets.length||6;
  const pressed=frets.filter(x=>x>0), mx=Math.max(0,...pressed), mn=pressed.length?Math.min(...pressed):1;
  const base=mx<=5?1:mn, rowsN=Math.max(4,mx-base+1);
  const W=74,H=16+rowsN*16+6, L=12, R=W-8, T=16, gap=(R-L)/(n-1), fh=16;
  let o=`<svg class="gbox" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">`;
  o+=base===1?`<rect x="${L-1}" y="${T-3}" width="${R-L+2}" height="4" class="nut"/>`:`<text x="${L-4}" y="${T+fh*0.72}" class="bf" text-anchor="end">${base}</text>`;
  for(let i=0;i<=rowsN;i++)o+=`<line x1="${L}" x2="${R}" y1="${T+i*fh}" y2="${T+i*fh}" class="fr"/>`;
  for(let i=0;i<n;i++)o+=`<line x1="${L+i*gap}" x2="${L+i*gap}" y1="${T}" y2="${T+rowsN*fh}" class="st"/>`;
  // barre: aynı parmak, aynı perde, birden çok tel
  const done=new Set();
  fing.forEach((fg,i)=>{
    if(!/^[1-4]$/.test(fg)||done.has(fg+":"+frets[i]))return;
    const idx=frets.map((v,j)=>(fing[j]===fg&&v===frets[i])?j:-1).filter(j=>j>=0);
    if(idx.length>1){done.add(fg+":"+frets[i]);const y=T+(frets[i]-base+0.5)*fh;o+=`<rect x="${L+idx[0]*gap-5}" y="${y-5}" width="${(idx[idx.length-1]-idx[0])*gap+10}" height="10" rx="5" class="dot"/>`;}
  });
  frets.forEach((v,i)=>{
    const x=L+i*gap;
    if(v===null)o+=`<text x="${x}" y="${T-7}" class="mk" text-anchor="middle">×</text>`;
    else if(v===0)o+=`<circle cx="${x}" cy="${T-10}" r="3" class="open"/>`;
    else{const y=T+(v-base+0.5)*fh;o+=`<circle cx="${x}" cy="${y}" r="5.6" class="dot${fing[i]==="1"?" f1":""}"/>`;if(/^[1-4T]$/.test(fing[i]||""))o+=`<text x="${x}" y="${y+3.3}" class="fn" text-anchor="middle">${fing[i]}</text>`;}
  });
  return o+`</svg>`;
}
function voicingHTML(s,k){
  // voicing: { "Em69": "G B C# F#" } → sağ sütunda kırmızı not: (akor) + çalınan sesler; tonla birlikte transpoze olur
  const v=s.voicing; if(!v||!Object.keys(v).length)return"";
  return Object.entries(v).map(([name,notes])=>`<div class="vcard"><div class="vname">(${chordHTML(transposeChord(name,k),false,false)})</div><div class="vnotes">${String(notes).trim().split(/\s+/).map(n=>esc(nice(moveNote(n.replace(/♯/g,"#").replace(/♭/g,"b"),k.steps,k.semis,k.preferFlat)))).join(" ")}</div></div>`).join("");
}
/* Şemayı transpoze et: tüm perdeler (açık teller dahil) yarım ses kadar kaydırılır.
   Yukarı ya da bir oktav aşağı — hangisi daha alçak perdede kalıyorsa. Açık tel perdeye dönüşürse parmak numaraları atılır. */
function transposeShape(str,semis){
  semis=((semis%12)+12)%12; if(!semis)return str;
  const {frets,fing}=parseShape(str);
  let best=null;
  for(const d of [semis,semis-12]){
    const nf=frets.map(v=>v===null?null:v+d), on=nf.filter(v=>v!==null);
    if(!on.length||Math.min(...on)<0)continue;
    const mx=Math.max(...on); if(!best||mx<best.mx)best={nf,mx};
  }
  if(!best)return str;
  const keepFing=fing.length&&frets.every((v,i)=>(v===0)===(best.nf[i]===0));
  const big=best.nf.some(v=>v>9), sep=big?".":"";
  return best.nf.map(v=>v===null?"x":v).join(sep)+(keepFing?"/"+fing.join(big?".":""):"");
}
function guitarHTML(s,k){
  const g=s.guitar||{}, vo=voicingHTML(s,k);
  if(!vo&&!Object.keys(g).length)return"";
  // şemalar da tonla birlikte transpoze olur
  const cards=Object.entries(g).map(([name,shape])=>`<figure class="gcard"><figcaption>${chordHTML(transposeChord(name,k))}</figcaption>${chordBoxSVG(transposeShape(shape,k.semis))}</figure>`).join("");
  if(!vo&&!cards)return"";
  return `<div class="gtr">${vo}${cards?`<div class="gcards">${cards}</div>`:""}</div>`;
}
function sheetHTML(s,t,asRoot){
  const key=parseKey(s.key), k=asRoot?targetKeyAs(key,asRoot):targetKey(key,t), narrow=window.innerWidth<720||state.split;
  // Tüm satırlar aynı ızgarada: her ölçü eşit genişlikte, ölçü çizgileri alt alta hizalı
  const lines=[];
  parseChordText(s.chords).forEach(r=>{
    splitRow(parseLine(r.line),narrow).forEach((items,ix,arr)=>lines.push({r,items,first:ix===0,last:ix===arr.length-1}));
  });
  const nBars=it=>it.filter(i=>i.chords).length;
  const maxBars=Math.max(1,...lines.map(l=>nBars(l.items)));
  const maxCh=Math.max(1,...lines.flatMap(l=>l.items.filter(i=>i.chords).map(i=>i.chords.length)));
  const barW=1.1+2.5*maxCh;
  const rows=lines.map(({r,items,first,last})=>{
    const inner=items.map(i=>{
      if(i.bl)return blHTML(i.bl);
      let prev=null;
      const cells=i.chords.map(c=>{
        if(c.run){
          // Nota sembolleri nota sayısına eşitse her notanın üstüne kendi sembolü (♪ ♩ … , noktalı: ♩.)
          const syms=c.beats&&!/\d/.test(c.beats)?(c.beats.match(/(?:𝅗𝅥|[♩♪♫♬])\.?/gu)||[]):[];
          if(s.showBeats&&syms.length===c.run.length){
            const cols=c.run.map((n,j)=>`<span class="rn"><span class="beats notes">${esc(syms[j])}</span><span class="brun">${esc(nice(moveNote(n.replace(/♯/g,"#").replace(/♭/g,"b"),k.steps,k.semis,k.preferFlat)))}</span></span>`).join("");
            return `<span class="cell runcell" style="flex-grow:${c.w}"><span class="rncols">${cols}</span></span>`;
          }
        }
        if(c.run)return `<span class="cell runcell" style="flex-grow:${c.w}">${s.showBeats&&c.beats?`<span class="beats${/\d/.test(c.beats)?"":" notes"}">${esc(c.beats)}</span>`:""}<span class="brun">${c.run.map(n=>esc(nice(moveNote(n.replace(/♯/g,"#").replace(/♭/g,"b"),k.steps,k.semis,k.preferFlat)))).join(" ")}</span>${c.note?`<span class="runnote">${esc(c.note.replace(/#/g,"♯").replace(/([A-G])b/g,"$1♭"))}</span>`:""}</span>`;
        const [main,alt]=c.name.split("~"); const niceNote=x=>String(x||"").replace(/#/g,"♯").replace(/([A-G])b/g,"$1♭"); const mainNote=alt?"":niceNote(c.note), altNote=alt?niceNote(c.note):"";
        const sym=chordHTML(transposeChord(main,k),false,c.opt)+(mainNote&&!alt?`<span class="chnote">${esc(mainNote)}</span>`:"")+(alt?`<span class="altch" title="${window.t?window.t("altChord"):"alternatif akor"}">${chordHTML(transposeChord(alt,k),false,false)}${altNote?`<span class="altnote">${esc(altNote)}</span>`:""}</span>`:"");
        return `<span class="cell${alt?" hasalt":""}" style="flex-grow:${c.w}">${s.showBeats?`<span class="beats${/\d/.test(c.beats)?"":" notes"}">${esc(c.beats)}</span>`:""}${sym}</span>`;
      }).join("");
      return `<span class="bar${i.meter?" hasmeter":""}">${i.volta?`<span class="volta"><span>${i.volta}.</span></span>`:""}${i.meter?`<span class="barmeter" title="${esc(i.meter)}">${esc(i.meter).split("/").map(x=>`<b>${x}</b>`).join("")}</span>`:""}${cells}</span>`;
    }).join("");
    const lab=first&&r.lab?`<div class="seclab${r.box?" box":""}">${r.box?esc(r.lab):(m=>m?esc(secLabel(m[1],s))+`<span class="lt">${m[2]}</span>`:esc(secLabel(r.lab,s)))(r.lab.match(/^(.+)\s([A-Z]|[IVX]+)$/))}</div>`:"";
    return `<div class="row">${lab}<div class="rowline"><div class="bars" style="width:${nBars(items)/maxBars*100}%">${inner}</div><span class="suf">${last?esc(r.suf):""}</span></div></div>`;
  }).join("");
  const gridW=maxBars*barW;
  const vs=versionsOf(s), lyricVs=vs.filter(v=>v.lang!=="instrumental");
  // Latin okunuşu olan her dil (Yunanca, Rusça...) Latin / Orijinal / Both seçimine uyar
  const hasLat=v=>v.lang!=="instrumental"&&!!(v.latin||v.latinTitle);
  const showLatin=v=>hasLat(v)&&state.script!=="greek";
  const vTitle=v=>(showLatin(v)&&state.script==="latin"&&v.latinTitle)?v.latinTitle:(v.title||s.title);
  const vis=vs.filter(v=>!state.hiddenLangs.includes(v.lang)), first=vis[0]||vs[0];
  const instr=first.lang==="instrumental"&&first.latinTitle;
  const uiT=uiTitleOf(s), title=uiT||(instr?first.latinTitle:vTitle(first)), alts=uiT?[first.latinTitle,first.title||s.title].filter(x=>x&&x!==uiT):instr?[first.title||s.title]:[...(state.script==="both"&&hasLat(first)&&first.latinTitle?[first.latinTitle]:[]),...vs.filter(v=>v!==first).map(vTitle)].filter(Boolean);
  // Sözleri sütunlara çevir: her gösterilen dil bir (Yunancada Both ise iki) sütun; satırlar yan yana hizalı
  const shownVs=lyricVs.filter(v=>!state.hiddenLangs.includes(v.lang));
  const cols=[];
  shownVs.forEach(v=>{
    if(hasLat(v)&&v.latin&&state.script==="both"){cols.push({t:v.lyrics,h:v.title});cols.push({t:v.latin,h:v.latinTitle||"",muted:true});}
    else if(hasLat(v)&&v.latin&&state.script==="latin")cols.push({t:v.latin,h:v.latinTitle||v.title});
    else cols.push({t:v.lyrics||v.latin,h:v.title});
    if(v.tr&&shownVs.length===1&&state.script!=="both")cols.push({t:v.tr,h:"",muted:true});
  });
  const stanzas=c=>String(c.t||"").split(/\n\s*\n/).filter(x=>x.trim()).map(x=>x.split("\n"));
  let lyr="";
  const data=cols.map(stanzas);
  if(cols.length&&data.some(d=>d.length)){
    const n=cols.length, ns=Math.max(...data.map(d=>d.length));
    const head=n>1&&shownVs.length>1?`<div class="verse vhead" style="--n:${n}">${cols.map(c=>`<div>${esc(c.h||"")}</div>`).join("")}</div>`:"";
    const verseHTML=i=>{
      const nl=Math.max(...data.map(d=>(d[i]||[]).length));
      let cells="";
      for(let j=0;j<nl;j++)cells+=cols.map((c,ci)=>`<div class="c${ci}${c.muted?" tr":""}">${lyLineHTML((data[ci][i]||[])[j]||"",k)}</div>`).join("");
      return `<div class="verse${n===1?" one":""}" style="--n:${n}">${cells}</div>`;
    };
    const all=[...Array(ns).keys()], wch=cols.some(c=>hasLyCh(c.t))?" wch":"";
    if(n===1&&ns>1){
      // Tek dil: kıtaları ikiye böl, sol sütun sağa, sağ sütun sola yaslı (sırt sırta)
      const half=Math.ceil(ns/2);
      lyr=`<div class="lyr flow2${wch}"><div class="fl">${all.slice(0,half).map(verseHTML).join("")}</div><div class="fr">${all.slice(half).map(verseHTML).join("")}</div></div>`;
    }else{
      lyr=`<div class="lyr${wch}">${head}${all.map(verseHTML).join("")}</div>`;
    }
  }else if(lyricVs.length){
    lyr=`<div class="empty">sözler henüz eklenmedi</div>`;
  }
  const rel=(s.related||[]).map(id=>SONGS.find(x=>x.id===id)).filter(Boolean);
  const relHTML=rel.length?`<div class="related"><span class="rl">akraba ezgiler</span>${rel.map(r=>`<a href="song.html?id=${encodeURIComponent(r.id)}">${esc(vTitle(versionsOf(r)[0]))}</a>`).join("")}</div>`:"";
  const form=formsOf(s).map(k=>formName(k,versionsOf(s)[0].lang)).join(" / ");
  const info=[s.makam,s.usul,form,s.grouping].map(v=>String(v||"").trim()).filter(Boolean);
  const meta=(s.meter||info.length||s.rhythm||s.tuning||s.capo)?`${[].concat(s.meter||[]).map(m=>`<span class="meter">${esc(m)}</span>`).join("")}${s.tuning?`<span class="tuning"><i>${window.t?window.t("tuning"):"akort"}</i>${esc(s.tuning)}</span>`:""}${s.capo?`<span class="tuning capo"><i>capo</i>${esc(s.capo)}</span>`:""}${s.rhythm?`<span class="rhythm" title="${window.t?window.t("rhythmPattern"):"ritim kalıbı"}">${esc(s.rhythm)}</span>`:""}${info.length?`<span class="info">${info.map(esc).join(" · ")}</span>`:""}`:"";
  const refs=parseRefs(s).map(r=>({...r,label:title})); // kutuda yalnız parça adı (başlıkla aynı)
  // Künye (sağ üst): credits: { lyrics, music, arr, compiled, source } — söz ve müzik aynı kişiyse tek satır
  const cr=s.credits||{}, T=k=>(window.t?window.t(k):k);
  const crRows=[];
  if(cr.lyrics&&cr.lyrics===cr.music)crRows.push([T("crBoth"),cr.lyrics]);
  else{if(cr.lyrics)crRows.push([T("crLyrics"),cr.lyrics]);if(cr.music)crRows.push([T("crMusic"),cr.music]);}
  if(cr.source)crRows.push([T("crSource"),cr.source]);if(cr.compiled)crRows.push([T("crCompiled"),cr.compiled]);if(cr.arr)crRows.push([T("crArr"),cr.arr]);
  crRows.forEach(r=>{if(/^anonim$/i.test(r[1]))r[1]=T("crAnon");});
  const credits=crRows.length?`<dl class="credits">${crRows.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`:"";
  const player=refs.length?`<div class="player" data-n="${refs.length}"><div class="pv-viewport"><div class="pv-track">${refs.map((r,i)=>`<a class="pv-slide" href="${esc(r.url)}" target="_blank" rel="noopener" tabindex="${i?-1:0}"><span class="pv-play" aria-hidden="true"></span><span class="pv-txt"><span class="pv-t">${esc(r.label)}</span></span></a>`).join("")}</div></div>${refs.length>1?`<div class="pv-dots">${refs.map((r,i)=>`<button class="pv-dot" data-ref="${i}" aria-label="${window.t?window.t("refRec"):"Referans"} ${i+1}" aria-current="${i===0}"></button>`).join("")}</div>`:""}</div>`:"";
  return {key:keyText(key,k.root), html:`<article class="sheet">
    <header class="band"><div>${s.draft?`<span class="draftmark">taslak</span>`:""}<h1>${esc(title)}</h1>${alts.length?`<div class="alts">${alts.map(esc).join(" / ")}</div>`:""}${meta?`<div class="metaline">${meta}</div>`:""}</div>${(player||credits)?`<div class="bandside">${credits}${player}</div>`:""}</header>
    <div class="body">${(gt=>{const grid=`<div class="grid"><div class="gridin" style="width:min(100%,${gridW}em)">${rows}</div></div>`;return gt?`<div class="gridrow"><div class="gmain">${grid}<div class="glyr">${lyr}</div></div>${gt}</div>`:`<div class="gridrow">${grid}</div>${lyr}`;})(guitarHTML(s,k))}${relHTML}</div>
  </article>`};
}
// Akorlar ölçüye sığmıyorsa ızgarayı orantılı küçült (hiza bozulmadan)
function fitGrid(root){
  const g=(root||document).querySelector(".grid"); if(!g)return 1;
  let s=1; g.style.fontSize="";
  const over=()=>[...g.querySelectorAll(".bar")].some(b=>b.scrollWidth>b.clientWidth+1);
  while(over()&&s>0.5){s-=0.05;g.style.fontSize=`calc(clamp(18px,2.6vw,26px) * var(--cscale) * ${s.toFixed(2)})`;}
  return s;
}
