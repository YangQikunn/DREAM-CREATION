export const colors = [
  {name:'冰蓝', hex:'#a5d5e6'}, {name:'深靛', hex:'#454566'},
  {name:'奶油白', hex:'#fff0d2'}, {name:'雾紫', hex:'#bfa5cc'},
  {name:'豆沙粉', hex:'#cd9099'}, {name:'墨绿', hex:'#4b7668'}
]
export const patterns = {stripes:'细斜线', dots:'波点', french:'法式边'}
export const charms = {star:'银星', pearl:'珍珠', snow:'雪花', moon:'月牙'}
export const fingerNames = ['拇指','食指','中指','无名指','小指']
export const owner = Object.fromEntries(Object.entries({
  home:'fullbody_wave', welcome:'portrait_welcome', work:'portrait_working', done:'portrait_celebrate'
}).map(([pose,file])=>[pose,new URL('./assets/owner_'+file+'.png',import.meta.url).href]))
export const blankNail = () => ({base:null, finished:null, strokes:[], pattern:null, charms:[]})
export const orders = [{
  title:'雪场夜滑',
  request:'周末第一次去滑夜场。我想至少三指涂冰蓝色，无名指放一颗银星，剩下的你来搭。',
  reply:'摘下手套的时候，这颗星肯定最显眼。',
  rules:[
    nails => { const count=nails.filter(n=>n.finished===colors[0].hex).length
      return {ok:count>=3, text:'至少三指涂冰蓝',progress:Math.min(3,count)+' / 3',missing:'还需给 '+Math.max(0,3-count)+' 根手指铺满冰蓝底色。'} },
    nails => { const ok=nails[3].charms.some(c=>c.kind==='star')
      return {ok,text:'无名指点缀银星',progress:ok?'1 / 1':'0 / 1',missing:'无名指还缺一颗银星。'} }
  ]
}]

