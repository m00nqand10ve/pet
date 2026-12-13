// A short synthesized purr, enabled only on request. No audio files or network.
let context, running=false;
export function soundToggle() {
  if(!window.AudioContext) return false;
  context ??= new AudioContext();
  running=!running;
  if(running) {context.resume();purr();} else context.suspend();
  return running;
}
export function purr() {
  if(!running)return;
  const len=2.25,rate=context.sampleRate;
  const buff=context.createBuffer(1,rate*len,rate),data=buff.getChannelData(0);
  let phase=0, air=0;
  for (let i=0;i<data.length;i++) {
    const t=i/rate;
    phase+=2*Math.PI*(25+Math.sin(t*6)*1.5+Math.sin(t*15)*.8)/rate;
    air=air*.92+.08*(Math.random()*2-1);
    const breath=Math.pow(Math.abs(Math.sin(t*2.8)),.6)*Math.min(1,t*7,(len-t)*3);
    data[i]=breath*(.16*Math.sin(phase*3)+.11*Math.sin(phase*4)+.08*Math.sin(phase*5)+air*.4)*(.54+.46*Math.sin(phase));
  }
  const source=context.createBufferSource();source.buffer=buff;source.connect(context.destination);source.start();
}
