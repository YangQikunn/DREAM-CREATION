export const colors = [
  {name:'冰蓝', hex:'#a5d5e6'}, {name:'深靛', hex:'#454566'},
  {name:'奶油白', hex:'#fff0d2'}, {name:'雾紫', hex:'#bfa5cc'},
  {name:'豆沙粉', hex:'#cd9099'}, {name:'墨绿', hex:'#4b7668'}
]
export const patterns = {stripes:'细斜线', dots:'波点', french:'法式边', plaid:'格纹', checker:'棋盘', waves:'水波', vines:'小花', glints:'星芒', lace:'蕾丝'}
export const charms = {star:'银星', pearl:'珍珠', snow:'雪花', moon:'月牙', ticket:'车票', leaf:'绿叶', daisy:'雏菊', shell:'海贝', berry:'红莓', bow:'蝴蝶结'}
export const fingerNames = ['拇指','食指','中指','无名指','小指']
export const owner = Object.fromEntries(Object.entries({
  home:'fullbody_wave', welcome:'portrait_welcome', work:'portrait_working', done:'portrait_celebrate'
}).map(([pose,file])=>[pose,new URL('./assets/owner_'+file+'.png',import.meta.url).href]))
export const blankNail = () => ({base:null, finished:null, strokes:[], pattern:null, charms:[]})

export const patternGroups = {经典:['stripes','dots','french'],织物:['plaid','checker','lace'],自然:['waves','vines','glints']}
export const charmGroups = {星月:['star','snow','moon'],自然:['pearl','leaf','daisy','shell','berry'],随身小物:['ticket','bow']}

function countRule(text, count, test, shortage) {
  return nails => {
    const done = Math.min(count, nails.filter(test).length)
    return {ok:done===count, text, progress:done+' / '+count, missing:shortage(count-done)}
  }
}
function coat(index,count) {
  const color=colors[index]
  return countRule('至少'+count+'指涂'+color.name,count,n=>n.finished===color.hex,
    left=>'还需给 '+left+' 根手指铺满'+color.name+'底色。')
}
export function motif(key,count=1) {
  return countRule(count+'指画'+patterns[key],count,n=>n.pattern===key,
    left=>'再给 '+left+' 根手指画上'+patterns[key]+'。')
}
function accent(finger,key) {
  const text=fingerNames[finger]+'点缀'+charms[key]
  return nails=>{
    const ok=nails[finger].charms.some(c=>c.kind===key)
    return {ok,text,progress:ok?'1 / 1':'0 / 1',missing:fingerNames[finger]+'还缺一颗'+charms[key]+'。'}
  }
}
export const orders=[
  {id:'snow',title:'雪场夜滑',guest:'第一次夜滑的小禾',theme:'雪夜蓝',paper:['#edf6fb','#b9d1e4'],
   request:'周末第一次去滑夜场。我想至少三指涂冰蓝色，无名指放一颗银星，剩下的你来搭。',
   reply:'摘下手套的时候，这颗星肯定最显眼。', rules:[coat(0,3),accent(3,'star')],bonus:motif('glints')},
  {id:'train',title:'末班车票',guest:'夜班剪辑师阿岑',theme:'暮色站台',paper:['#efe2d1','#a7a4c7'],
   request:'赶上末班车啦。想要两指深靛，一指格纹像站台的窗，再把车票贴在食指，我用它指路。',
   reply:'举手看站牌的那一刻，指尖也亮着一扇小窗。',rules:[coat(1,2),motif('plaid'),accent(1,'ticket')],bonus:accent(4,'moon')},
  {id:'lane',title:'胡同夏夜',guest:'推着单车的南南',theme:'槐树荫',paper:['#f4ebcb','#adccb2'],
   request:'胡同口的槐树开花了。给我两指墨绿，两指画上小花，再在小指上留一片绿叶吧。',
   reply:'骑车穿过胡同的时候，手上也有一小片树荫。',rules:[coat(5,2),motif('vines',2),accent(4,'leaf')],bonus:accent(0,'daisy')},
  {id:'tide',title:'海边来信',guest:'收集海玻璃的阿澜',theme:'潮汐信纸',paper:['#f8eace','#9dcfd2'],
   request:'收到海边寄来的信了。两指冰蓝，两指画水波，中指放一枚海贝，像刚被浪推到岸边。',
   reply:'这枚小贝壳，刚好替我把那封信封好。',rules:[coat(0,2),motif('waves',2),accent(2,'shell')],bonus:accent(3,'pearl')},
  {id:'bakery',title:'草莓烘焙日',guest:'烘焙学徒桃子',theme:'莓果糖霜',paper:['#fff0d6','#e3b4bf'],
   request:'今天第一次独立开炉！两指奶油白，两指棋盘格当餐布，拇指上的红莓就是我的招牌。',
   reply:'我把第一盒点心递出去时，客人先夸了我的指甲。',rules:[coat(2,2),motif('checker',2),accent(0,'berry')],bonus:motif('lace')},
  {id:'encore',title:'谢幕花束',guest:'首演归来的小满',theme:'剧院丝绒',paper:['#f1dfeb','#bba4c9'],
   request:'谢幕时我要双手捧花。请给我两指雾紫、两指蕾丝，食指系蝴蝶结，无名指放一朵雏菊。',
   reply:'灯光落下来，我一眼就找到了指尖上的花束。',rules:[coat(3,2),motif('lace',2),accent(1,'bow'),accent(3,'daisy')],bonus:motif('dots')}
]

