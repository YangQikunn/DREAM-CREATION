export function fresh() {
  return {mode:'ready', t:0, effort:0, held:false, fill:0, knot:0, suspicion:0, ear:0, bend:0, drops:[]};
}
export function cues(t) {
  const cycle=t%14, round=Math.floor(t/14);
  const noise=cycle>=0.9 && cycle<5.8 ? ['窗外的电钻','全班齐读','拖动椅子'][round%3] : '';
  const phase=cycle<.85?'away':cycle<5.95?'write':cycle<7.05?'warn':cycle<7.65?'turn':cycle<10.85?'watch':cycle<11.55?'back':'write';
  return {noise,phase,cycle};
}
export function release(s) { s.held=false; s.knot=0; s.effort=0; }
export function tick(s,dt) {
  if(s.mode!=='play') return;
  s.t+=dt;
  const {noise,phase}=cues(s.t);
  const exposed=['turn','watch','back'].includes(phase);
  if(s.held) {
    s.effort=Math.min(4,s.effort+dt);
    s.bend=Math.max(s.bend,Math.min(1,s.effort/2.4));
    if(s.fill<1){
      s.fill=Math.min(1,s.fill+dt*(.027+.012*s.effort));
      while(s.drops.length<Math.floor(s.fill*7)) s.drops.push(s.t);
    } else s.knot=Math.min(2,s.knot+dt);
  }
  s.ear=Math.max(0,Math.min(1,s.ear+dt*(s.held&&!noise ? .20+.08*s.effort : -.8)));
  const rate=!s.held ? -.17 : (exposed?.53:0)+(s.ear>.62&&!noise?.28:0);
  s.suspicion=Math.max(0,Math.min(1,s.suspicion+rate*dt));
  if(s.suspicion>=1)s.mode='caught';
  else if(s.t>=90)s.mode='bell';
  else if(s.knot>=2)s.mode='won';
}