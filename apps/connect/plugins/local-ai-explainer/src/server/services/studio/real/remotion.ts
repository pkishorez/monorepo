export const composition = `
import React from 'react'
import {AbsoluteFill,Audio,Composition,Series,Sequence,registerRoot,staticFile,useCurrentFrame,interpolate} from 'remotion'

const accents=['#77e5bf','#ffc176','#9ebaff']
const poseAt=(poses,beat)=>{
 const end=poses.findIndex(p=>p[0]>beat)
 if(end<0)return poses.at(-1)
 if(!end)return poses[0]
 const a=poses[end-1],z=poses[end]
 const u=(beat-a[0])/(z[0]-a[0])
 // Shape-preserving cubic interpolation keeps motion through intermediate poses.
 const tangent=(k,i)=>{
   if(!poses[k-1]||!poses[k+1])return 0
   const slope=j=>(poses[j+1][i]-poses[j][i])/(poses[j+1][0]-poses[j][0])
   const l=slope(k-1),r=slope(k)
   return l*r>0?2*l*r/(l+r):0
 }
 return a.map((v,i)=>v+(z[i]-v)*u*u*(3-2*u)+
   (z[0]-a[0])*u*(1-u)*((1-u)*tangent(end-1,i)-u*tangent(end,i)))
}
function Story({artwork,scenes}){
 const frame=useCurrentFrame()
 let offset=0
 const audio=scenes.map(({frames},i)=>{
 const from=offset
 offset+=frames
 return <Sequence key={i} from={from} durationInFrames={frames}><Audio src={staticFile(i+'.wav')}/></Sequence>
 })
 return <AbsoluteFill>{audio}
 <svg width="1280" height="720" viewBox="0 0 1280 720">
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stopColor={artwork.sky}/><stop offset="1" stopColor={artwork.horizon}/></linearGradient></defs>
 <rect width="1280" height="720" fill="url(#sky)"/>
 {artwork.actors.map(({parts,poses},i)=>{
 // Interpolate in elapsed frames so unequal narration lengths never change speed at a join.
 const timed=poses.map(([at,...rest])=>[scenes.reduce((sum,s,j)=>sum+s.frames*Math.min(1,Math.max(0,at-j)),0),...rest])
 const [,x,y,scale,angle,opacity]=poseAt(timed,frame)
 return <g key={i} opacity={opacity} transform={'translate('+x+' '+y+') rotate('+angle+') scale('+scale+')'}>
 {parts.map(({d,fill},k)=><path key={k} d={d} fill={fill}/>)}</g>
 })}
 </svg></AbsoluteFill>
}

function Scene({scene,index,title}){
 const frame=useCurrentFrame()
 const {visual,heading,labels,frames}=scene
 const code=visual==='code'
 const step=frames*.72/labels.length
 const current=Math.min(labels.length-1,Math.floor(frame/step))
 const accent=accents[index%3]
 return <AbsoluteFill style={{backgroundColor:'#101928',color:'#faf6ec',fontFamily:'Arial',padding:'60px 80px'}}>
 <Audio src={staticFile(index+'.wav')}/>
 <div style={{display:'flex',justifyContent:'space-between',fontSize:25,color:accent}}>
 <span>{title}</span><span>0{index+1} / 07</span></div>
 <h1 style={{fontSize:56,lineHeight:1.08,margin:'40px 0 32px',overflowWrap:'anywhere'}}>{heading}</h1>
 <div style={{display:'flex',flexDirection:visual==='contrast'?'row':'column',flexWrap:'wrap',gap:13,margin:'auto 0'}}>
 {labels.map((label,i)=>{
 const t=interpolate(frame,[i*step,i*step+9],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'})
 const active=current===i
 return <div key={i} style={{opacity:t,transform:'translateY('+(1-t)*22+'px)',padding:'16px 24px',borderRadius:16,width:visual==='contrast'?'48%':'100%',fontFamily:code?'monospace':'Arial',fontSize:34,background:active?accent:'#213046',color:active?'#101928':'white',overflowWrap:'anywhere',whiteSpace:'pre-wrap'}}>
 <span style={{marginRight:22,opacity:.65}}>{code?i+1:visual==='flow'?'→':String.fromCharCode(65+i)}</span>{label}</div>
 })}
 </div>
 <div style={{height:6,background:'#34445b',marginTop:30}}><div style={{height:6,width:100*frame/frames+'%',background:accent}}/></div>
 </AbsoluteFill>
}
const Movie=({scenes,title,artwork})=>artwork?<Story scenes={scenes} artwork={artwork}/>:<Series>{scenes.map((scene,i)=><Series.Sequence key={i} durationInFrames={scene.frames}><Scene scene={scene} index={i} title={title}/></Series.Sequence>)}</Series>
registerRoot(()=> <Composition id="Lesson" component={Movie} width={1280} height={720} fps={60} durationInFrames={60} calculateMetadata={({props})=>({durationInFrames:props.scenes.reduce((n,s)=>n+s.frames,0)})}/>)
`;

export const render = `
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {bundle} from '@remotion/bundler'
import {ensureBrowser,renderMedia,renderStill,selectComposition} from '@remotion/renderer'
import {KokoroTTS} from 'kokoro-js'
const [, , voice, input, output, whisper] = process.argv
await ensureBrowser()
const local=voice==='kokoro'?await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'cpu'}):null
if(!input && local){
 const sample=await local.generate('Ready.',{voice:'af_heart'})
 if(!sample.audio.length)throw Error('Kokoro returned empty audio')
}
async function gemini(text){
 const response=await fetch('https://openrouter.ai/api/v1/audio/speech',{
 method:'POST',headers:{Authorization:'Bearer '+process.env.OPENROUTER_API_KEY,'Content-Type':'application/json'},
 body:JSON.stringify({model:'google/gemini-3.8-flash-tts',voice:'Kore',input:text,response_format:'pcm'}),signal:AbortSignal.timeout(120000)})
 if(!response.ok)throw Error('OpenRouter speech failed ('+response.status+'). Check your key and credits.')
 const pcm=Buffer.from(await response.arrayBuffer())
 if(!pcm.length||pcm.length%2)throw Error('Invalid speech audio')
 const header=Buffer.from('524946460000000057415645666d74201000000001000100c05d000080bb0000020010006461746100000000','hex')
 header.writeUInt32LE(36+pcm.length,4)
 header.writeUInt32LE(pcm.length,40)
 return Buffer.concat([header,pcm])
}
if(input){
const props=JSON.parse(readFileSync(input,'utf8'))
mkdirSync('audio',{recursive:true})
for(const [i,s] of props.scenes.entries()){
 console.log('stage:Narration '+(i+1)+' / '+props.scenes.length)
 const path='audio/'+i+'.wav'
 if(local)await (await local.generate(s.narration,{voice:'af_heart',speed:1.09})).save(path)
 else writeFileSync(path,await gemini(s.narration))
 const wav=readFileSync(path)
 s.frames=Math.ceil(60*(wav.length-44)/wav.readUInt32LE(28))+9
}
console.log('stage:Timing the transcript')
let offset=0
const words=[]
if(whisper)execFileSync(whisper,[...props.scenes.map((_,i)=>'audio/'+i+'.wav'),'--model','tiny.en','--model_dir','alignment','--language','en','--word_timestamps','True','--fp16','False','--output_format','json','--output_dir','audio','--verbose','False'],{timeout:600000})
for(const [i,scene] of props.scenes.entries()){
 const tokens=scene.narration.trim().split(/\\s+/)
 const heard=whisper?JSON.parse(readFileSync('audio/'+i+'.json')).segments.flatMap(s=>s.words):[]
 const norm=x=>x.toLowerCase().replace(/[^a-z0-9]/g,'')
 const anchors=new Map([[0,0],[tokens.length,(scene.frames-9)/60]])
 let cursor=0
 for(const [n,token] of tokens.entries()){
 const m=heard.slice(cursor,cursor+6).findIndex(h=>norm(h.word)===norm(token)&&norm(token))
 if(m>=0){cursor+=m;anchors.set(n,heard[cursor++].start)}
 }
 for(const [n,word] of tokens.entries()){
 let l=n,r=n+1
 while(!anchors.has(l))l--
 while(!anchors.has(r))r++
 words.push([offset+anchors.get(l)+(anchors.get(r)-anchors.get(l))*(n-l)/(r-l),word,i])
 }
 const path='audio/'+i+'.wav',wav=readFileSync(path),float=wav.readUInt16LE(34)===32,step=float?4:2
 if(props.music!==false)for(let n=44;n+step<=wav.length;n+=step){
 const t=(n-44)/wav.readUInt32LE(28),beat=t*1.5,hz=[110,165,220,275,330,275,220,165][Math.floor(beat)%8]
 const level=Math.max(0,Math.min(1,t*3,((scene.frames-9)/60-t)*4))
 const sound=(float?wav.readFloatLE(n):wav.readInt16LE(n)/32768)*.96+level*(.008*Math.sin(2*Math.PI*110*t)+.023*Math.sin(2*Math.PI*hz*t)*Math.sin(Math.PI*(beat%1)))
 if(float)wav.writeFloatLE(sound,n);else wav.writeInt16LE(Math.max(-32767,Math.min(32767,sound*32767)),n)
 }
 writeFileSync(path,wav)
 offset+=scene.frames/60
}
writeFileSync('words.json',JSON.stringify(words))
console.log('stage:Preparing animation')
const serveUrl=await bundle({entryPoint:process.cwd()+'/movie.jsx',publicDir:process.cwd()+'/audio'})
const composition=await selectComposition({serveUrl,id:'Lesson',inputProps:props})
await renderStill({serveUrl,composition,inputProps:props,imageFormat:'jpeg',scale:.375,frame:Math.floor(composition.durationInFrames*.35),output:'cover.jpg'})
writeFileSync('cover.json',JSON.stringify({duration:composition.durationInFrames/composition.fps,cover:readFileSync('cover.jpg').toString('base64')}))
let previous=-1
await renderMedia({serveUrl,composition,inputProps:props,onProgress:({renderedFrames})=>{
const step=Math.floor(renderedFrames*20/composition.durationInFrames)
if(step!==previous){previous=step;console.log('stage:Rendering '+renderedFrames+' / '+composition.durationInFrames+' frames')}
},codec:'h264',outputLocation:output,concurrency:2,overwrite:true})
}
`;
