export const duration=22
export const stepLength=.564
const clamp=x=>Math.max(0,Math.min(1,x))
function ease(t,a,b){const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
// Integral of smoothstep. Velocity eases to zero during the notice close-up.
function ramp(t,a,b){
 if(t>=b)return t-(a+b)*.5
 const x=clamp((t-a)/(b-a))
 return (b-a)*x*x*x*(1-.5*x)
}
export function distance(t){return .658*(t-ramp(t,11.42,12.58))+.875*ramp(t,15.46,16.86)}
export function tour(t){
 const s=distance(t),phase=2*Math.PI*s/stepLength
 const store=ease(t,.9,5.8)-ease(t,6.92,9.85)
 const wall=ease(t,9.3,12.51)-ease(t,15.51,18.98)
 const moving=1-ease(t,11.42,12.58)+ease(t,15.46,16.86)
 const sway=Math.sin(.5*phase)*moving
 const x=-.06-.525*store-.687*wall+.115*Math.sin(t*.62)*moving+.165*ease(t,16.51,20)
 const yaw=-.021-.81*store*Math.atan2(3.09-x,6.13-s)+wall*Math.atan2(x+2.30,8.91-s)+.045*ease(t,17,22)
 const pitch=-.099+.166*store-.009*wall-.026*Math.sin(t*.81)*moving-.043*ease(t,18.8,20.6)
 return [x+sway*.019,1.555-.0165*(1+Math.cos(phase))*moving*ease(t,0,.31)+.003*Math.sin(t*2.1),-s,pitch-.0027*Math.sin(phase)*moving,yaw+.0032*sway+.002*Math.sin(t*1.41),.0046*sway]
}
