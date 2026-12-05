import {orders,motif} from './catalog.js'

// Separate keys make each stamp idempotent and let two tabs earn different stamps independently.
const prefix='yaya.atelier.v1.'
const session=new Set()
let saved=true
function has(key){
  try {return session.has(key)||localStorage.getItem(prefix+key)==='1'}catch{return session.has(key)}
}
function stamp(key){
  if(has(key))return false
  session.add(key)
  try{localStorage.setItem(prefix+key,'1')}catch{saved=false}
  return true
}
export const completed=o=>has('order.'+o.id)
export const mastered=o=>has('detail.'+o.id)
export const available=o=>orders.indexOf(o)===0||completed(orders[orders.indexOf(o)-1])
export const nextOrder=()=>orders.find(o=>available(o)&&!completed(o))||orders[0]
export function revisit(date=new Date()){
  const returning=orders.filter(completed)
  if(!returning.length)return null
  const day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000)
  const key='visit.'+day
  // Walk a fixed rotation so the same day keeps the first guest even as the roster grows.
  let id
  try{id=localStorage.getItem(prefix+'guest.'+day)}catch{}
  let order=returning.find(o=>o.id===id)
  if(!order){
    order=returning[day%returning.length]
    try{localStorage.setItem(prefix+'guest.'+day,order.id)}catch{}
  }
  const rule=motif(['stripes','glints','dots','french','waves','vines','lace'][day%7])
  return {key, order,rule,done:has(key)}
}
export function visitCount(){
  const keys=new Set([...session].filter(k=>k.startsWith('visit.')))
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(prefix+'visit.')&&localStorage.getItem(k)==='1')keys.add(k.slice(prefix.length))}}catch{}
  return keys.size
}
export function settle(order,nails,visit){
  const notes=[]
  if(stamp('order.'+order.id)){
    notes.push('收到「'+order.title+'」明信片，解锁「'+order.theme+'」作品卡纸。')
    if(orders.every(completed))notes.push('六张客人明信片集齐了！在手记里翻看客人的回信，或回来补盖金色花章。')
  }
  if(order.bonus(nails).ok&&stamp('detail.'+order.id))notes.push('完成加分心愿，明信片盖上了金色花章。')
  if(visit&&stamp(visit.key))notes.push('收下一枚回访邮戳。'+(visitCount()===3?'三次回访达成，已解锁「晨光邮局」卡纸。':''))
  if(!notes.length)notes.push('这位客人的明信片已在你的手记里。')
  if(!saved)notes.push('此浏览器暂时无法保存，新奖励仅在本次打开期间有效。')
  return notes
}
export function papers(){
  const options=[{id:'plain',theme:'原色纸',paper:['#f4e9da','#d5c6db']},...orders.filter(completed)]
  if(visitCount()>=3)options.push({id:'morning',theme:'晨光邮局',paper:['#fff7d9','#f1b189']})
  return options
}

