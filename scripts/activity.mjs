// Node.js 22+, standard library only. Reads only public repositories owned by raz0d.
import {writeFile, mkdir} from 'node:fs/promises'
const owner='raz0d'
const date=new Date().toISOString().slice(0,10)
const since=new Date(Date.parse(date)-92*86400000).toISOString()
async function get(endpoint) {
  const headers={Accept:'application/vnd.github+json','User-Agent':'raz0d-profile'}
  if (process.env.GH_TOKEN) headers.Authorization='Bearer '+process.env.GH_TOKEN
  const response=await fetch('https://api.github.com/'+endpoint,{headers,signal:AbortSignal.timeout(30000)})
  if(response.status===409 && endpoint.includes('/commits?')) return []
  if(!response.ok) throw Error('GitHub request failed ('+response.status+'): '+endpoint)
  return response.json()
}
async function pages(path) {
  const all=[]
  for(let page=1;;page++) {
    const batch=await get(path+'&per_page=100&page='+page)
    all.push(...batch)
    if(batch.length<100) return all
  }
}
function sourceBytes(tree) {
  const extensions={c:'C',h:'C/C++ headers',cpp:'C++',cc:'C++',hpp:'C++',py:'Python',js:'JavaScript',jsx:'JavaScript',mjs:'JavaScript',ts:'TypeScript',tsx:'TypeScript',css:'CSS',html:'HTML',sql:'SQL',sh:'Shell',kt:'Kotlin',java:'Java',rs:'Rust',go:'Go'}
  const sizes={}
  for (const file of tree) {
    if(file.type!=='blob'||/(^|\/)(build|dist|output|vendor|node_modules|\.venv|tmp)\/|\.min\./i.test(file.path)) continue
    const language=extensions[file.path.split('.').pop().toLowerCase()]
    if(language) sizes[language]=(sizes[language]||0)+file.size
  }
  return sizes
}
async function collect() {
  const repos=await pages('users/'+owner+'/repos?type=owner')
  const result=[]
  for(const repo of repos) {
    if(repo.fork || repo.private || repo.visibility!=='public') continue
    if(!repo.size) {result.push({stars:repo.stargazers_count,languages:{},dates:[]}); continue}
    const path='repos/'+repo.full_name
    const listing=await get(path+'/git/trees/'+encodeURIComponent(repo.default_branch)+'?recursive=1')
    if(listing.truncated) throw Error('Incomplete source tree: '+repo.name)
    const languages=sourceBytes(listing.tree)
    const commits=await pages(path+'/commits?author='+owner+'&since='+since)
    result.push({stars:repo.stargazers_count,languages,dates:commits.map(c=>c.commit.author.date.slice(0,10))})
  }
  if(!result.length) throw Error('No public repositories returned')
  return result
}

const graphics=()=>{
const bg='#0D1117',s='#161B22',b='#30363D',white='#E6EDF3',muted='#8B949E',blue='#58A6FF',green='#3FB950',soft='#B8C5D4',navy='#112338',edge='#244468';
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const rect=(x,y,w,h,fill=s,r=0,stroke='none',extra='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" '+extra+'/>';
const path=(d,c=blue,sw=1.7,fill='none',more='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+sw+'" fill="'+fill+'" stroke-linecap="round" stroke-linejoin="round" '+more+'/>';
const dot=(x,y,r,c=blue,more='')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" '+more+'/>';
const g=(a,child,extra='')=>'<g transform="'+a+'" '+extra+'>'+child+'</g>';
const label=(x,y,txt,size=16,c=white,w=400,mono=false,anchor='start',ls=0)=>'<text x="'+x+'" y="'+y+'" font-family="'+(mono?'ui-monospace, SFMono-Regular, Consolas, Liberation Mono, monospace':'-apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif')+'" font-size="'+size+'" font-weight="'+w+'" fill="'+c+'" text-anchor="'+anchor+'" letter-spacing="'+ls+'">'+esc(txt)+'</text>';
const tag=(x,y,txt,c=blue,size=13)=>label(x,y,txt,size,c,600,true,'start',1.1);
const svg=(w,h,title,body,base=bg)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(title)+'">\n<title>'+esc(title)+'</title>\n'+(base?rect(.75,.75,w-1.5,h-1.5,base,15,b,'stroke-width="1.5"'):'')+'\n'+body+'\n</svg>\n';
return {bg,s,b,white,muted,blue,green,soft,navy,edge,esc,rect,path,dot,g,label,tag,svg}
}
function activity(repos, date, mobile) {
  const {bg,s,b,white,muted,blue,green,soft,navy,edge,rect,path,dot,g,label,tag,svg}=graphics()
  const now = Date.parse(date+'T00:00:00Z')
  const day=86400000
  const start=now-(84+new Date(now).getUTCDay())*day
  const dates=new Map()
  for (let t=start;t<=now;t+=day) dates.set(new Date(t).toISOString().slice(0,10),0)
  const languages={}
  for (const repo of repos) {
    for (const d of repo.dates) if (dates.has(d)) dates.set(d,dates.get(d)+1)
    for (const [name,n] of Object.entries(repo.languages||{})) languages[name]=(languages[name]||0)+n
  }
  const counts=[...dates.values()]
  let best=0, streak=0
  for (const n of counts) {
    streak=n?streak+1:0
    best=Math.max(best,streak)
  }
  const total=counts.reduce((a,v)=>a+v,0)
  const stars=repos.reduce((sum,r)=>sum+r.stars,0)
  const w=mobile?380:860,h=mobile?565:346
  let a=rect(1,1,w-2,44,s,14)+rect(1,24,w-2,24,s)+path(`M1 48H${w-1}`,b,1)
  a+=dot(23,24,4,green)+tag(36,29,mobile?'PUBLIC REPOS':'PUBLIC REPOSITORIES',white,14)
  a+=label(w-19,29,date+' UTC',14,soft,400,true,'end')
  const size=mobile?86:201
  const items=[[repos.length,'Repos'],[stars,'Stars'],[total,'Commits'],[best,'Best streak']]
  items.forEach(([v,l],i)=>{
    const x=mobile?59+i*size:125+i*size
    a+=label(x,93,v+(i===3?'d':''),mobile?26:32,i===2?green:white,600,true,'middle')
    a+=label(x,116,l,mobile?13:16,soft,400,false,'middle')
    if(i) a+=path(`M${x-size/2} 68v46`,b,1)
  })
  a+=path(`M20 136H${w-20}`,b,1)
  function calendar(){
    let grid=tag(0,0,'COMMITS BY DAY',blue,14)
    const colors=['#1A2531','#174425','#227038','#32A74F','#63D779']
    const cell=mobile?19:22
    const x0=mobile?33:41
    const y0=18
    const entries=[...dates.entries()]
    const dayLabel=new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'})
    // GitHub embeds the dashboard as a single image. Direct SVG views can
    // also expose pointer and keyboard targets without scripts or a server.
    let overlay=`<style>
      .day {pointer-events:all;cursor:help;outline:none}
      .day:hover,.day:focus-visible {stroke:#E6EDF3;stroke-width:1.5}
      .day:hover + .tip,.day:focus-visible + .tip {visibility:visible}
    </style>`
    for(const [i,[iso,n]] of entries.entries()){
      const x=x0+Math.floor(i/7)*cell, y=y0+i%7*18, width=cell-4
      const message=n+(n===1?' commit':' commits')+' on '+dayLabel.format(new Date(iso+'T00:00:00Z'))
      const fill=colors[n===0?0:n===1?1:n<4?2:n<7?3:4]
      grid+=rect(x,y,width,14,fill,3,'none','aria-hidden="true"')
        .replace('/>','><title>'+message+'</title></rect>')
      // Keep the hit area over its exact cell. Paint callouts above all rows.
      const cx=x+width/2, left=Math.max(-10,Math.min(cx-136,mobile?68:98))
      overlay+=rect(x,y,width,14,'transparent',3,'none',
        `class="day" data-date="${iso}" tabindex="0" role="img" aria-label="${message}"`)
      const box=rect(left,y-42,272,32,s,6,'#596676')
      const arrow=path(`M${cx-5} ${y-10.5}l5 5 5-5`,'#596676',1,s)
      overlay+=g('translate(0 0)',box+arrow+label(left+136,y-21,message,15,white,500,false,'middle'),
        'class="tip" visibility="hidden" pointer-events="none" aria-hidden="true"')
    }
    for (const [i,day] of [[1,'M'],[3,'W'],[5,'F']]) grid+=label(3,y0+i*18+12,day,14,muted,500,true)
    grid+=label(0,166,'Since '+[...dates.keys()][0],14,soft,400,true)
    colors.forEach((c,i)=>grid+=rect((mobile?195:227)+i*17,155,13,12,c,2))
    return grid+overlay
  }
  function legend() {
    const raw=Object.entries(languages)
    const rows=raw.sort((a,b)=>b[1]-a[1]).slice(0,4)
    const sum=raw.reduce((n,[,v])=>n+v,0)
    if(raw.length>4) rows.push(['Other',raw.slice(4).reduce((total,[,n])=>total+n,0)])
    const colors=[blue,green,'#A7CBF5','#889DB4','#547393']
    let result=tag(0,0,'LANGUAGES BY CODE SIZE',blue,14)
    const width=mobile?328:384
    let at=0
    for(const [i,[name,n]] of rows.entries()) {
      const extent=width*n/sum
      const y=57+i*27
      if (extent>1) result+=rect(at,19,extent-1,10,colors[i],1)
      at+=extent
      result+=dot(5,y-5,4.5,colors[i])+label(20,y,name,16,white,500)
      result+=label(width,y,n/sum<0.001?'<0.1%':(100*n/sum).toFixed(1)+'%',15,soft,400,true,'end')
    }
    if (at<width-1) result+=rect(at,19,width-at,10,b,1)
    if (!sum) result+=label(0,60,'No language data',15,soft)
    return result
  }
  a+=g(mobile?'translate(25 166)':'translate(34 166)',calendar())
  a+=mobile?path('M20 353h340',b,1):path('M415 157v166',b,1)
  a+=g(mobile?'translate(25 382)':'translate(447 166)',legend())
  const title=`${date} UTC. ${repos.length} public repositories, ${stars} stars. ${total} commits since ${[...dates.keys()][0]}, best streak ${best} days.`
  return svg(w,h,title,a).replace('role="img"','role="group"')
}

const data=await collect()
await mkdir('assets',{recursive:true})
for (const mobile of [false,true]) {
  const file=mobile?'assets/activity-mobile.svg':'assets/activity.svg'
  await writeFile(file,activity(data,date,mobile))
  console.log('Rendered '+file+' for '+date)
}
