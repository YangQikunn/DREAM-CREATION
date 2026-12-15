// Only interface copy and translated captions belong here. The logo, Chinese
// lettering on the walls and all of the audio remain the same in every locale.
export const languages = [
  ['zh-Hant', '繁體中文'],
  ['en', 'English'],
  ['zh-Hans', '简体中文'],
  ['ja', '日本語'],
  ['ko', '한국어'],
] as const
export type Language = (typeof languages)[number][0]
type Row = readonly [string, string, string, string, string]
export const pickLanguage = (row: Row) => row[index]
import { dinnerText } from './dinner-text'
import { tailorText } from './tailor-text'
export const messages = {
  ...tailorText,
  roomOn: ['開燈', 'Turn on light', '开灯', '電灯をつける', '불 켜기'],
  roomOff: ['熄燈', 'Turn off light', '关灯', '電灯を消す', '불 끄기'],
  bladeOn: ['開吊扇', 'Start ceiling fan', '开吊扇', '天井扇を回す', '천장 선풍기 켜기'],
  bladeOff: ['關吊扇', 'Stop ceiling fan', '关吊扇', '天井扇を止める', '천장 선풍기 끄기'],
  stoveOn: ['開爐', 'Light burner', '开炉', 'コンロに火をつける', '가스레인지 켜기'],
  stoveOff: ['熄火', 'Turn off burner', '关火', '火を消す', '가스레인지 끄기'],
  tubeOn: ['開廚房燈', 'Turn on kitchen light', '开厨房灯', '台所の電気をつける', '부엌 불 켜기'],
  tubeOff: ['熄廚房燈', 'Turn off kitchen light', '关厨房灯', '台所の電気を消す', '부엌 불 끄기'],
  ...dinnerText,
  enter204: ['進入 204 室', 'Enter 204', '进入 204 室', '204号室へ', '204호 입장'],
  planksBend: [
    '對面有塊木板沉了下去。',
    'A plank dips at the far end.',
    '对面有块木板沉了下去。',
    '向こうの板が沈んだ。',
    '건너편 나무판이 내려앉았다.',
  ],
  backToPath: [
    '走回橋中央，繼續往對岸走。',
    'Step back onto the bridge and cross to the other side.',
    '走回桥中央，继续往对岸走。',
    '橋の中央に戻り、向こう側へ進もう。',
    '다리 한가운데로 돌아가 건너편으로 가자.',
  ],
  continue204: [
    '從 204 後門接續',
    'Start at the back door of 204',
    '从 204 后门继续',
    '204号室の勝手口から',
    '204호 뒷문에서 시작',
  ],
  woodVoice: ['木門後', 'Behind the wooden door', '木门后', '木戸の向こう', '나무문 너머'],
  knockWood: ['敲木門', 'Knock on the wooden door', '敲木门', '木戸をノックする', '나무문 두드리기'],
  sameMarks: [
    '一樣的身高線。一樣的「明」字。',
    'The same height marks. The same red “Ming”.',
    '一样的身高线。一样的「明」字。',
    '同じ背比べの印。同じ赤い「明」の字。',
    '똑같은 키 눈금. 똑같이 붉은 글씨로 쓴 ‘明’.',
  ],
  takeWater: [
    '提著水桶，走過天橋。',
    'Carry the bucket across the bridge.',
    '提着水桶，走过天桥。',
    'バケツを持って渡り廊下を進もう。',
    '물통을 들고 다리를 건너자.',
  ],
  overhead: [
    '頭頂傳來轟隆聲。',
    'A roar overhead.',
    '头顶传来轰隆声。',
    '頭上から轟音がする。',
    '머리 위에서 굉음이 들린다.',
  ],
  onBridge: [
    '橋中央，木板響了一聲。',
    'A plank creaks in the middle of the bridge.',
    '桥中央，木板响了一声。',
    '橋の真ん中で板がきしむ。',
    '다리 한가운데서 나무판이 삐걱거린다.',
  ],
  findBay: [
    '走到橋中央那盞燈旁。',
    'Approach the lamp at midspan.',
    '走到桥中央那盏灯旁。',
    '橋の真ん中の灯りへ。',
    '다리 한가운데 있는 등불로 가자.',
  ],
  stepAside: [
    '往右側燈下的木台退一步，讓佢過。',
    'Step aside onto the platform under the lamp on the right.',
    '往右侧灯下的木台退一步，让他过。',
    '右の灯りの下に張り出した足場へよけよう。',
    '오른쪽 등불 아래로 한 걸음 비켜 주자.',
  ],
  behindYou: [
    '腳步聲朝 204 室去了。',
    'The steps head back to 204.',
    '脚步声朝 204 室去了。',
    '足音が204号室へ向かう。',
    '발소리가 204호로 향한다.',
  ],
  listenHome: [
    '204 室裡有人在說話。',
    'Someone is talking in 204.',
    '204 室里有人在说话。',
    '204号室から話し声がする。',
    '204호에서 말소리가 들린다.',
  ],
  crossOver: [
    '橋的另一頭，巷底有扇木門。',
    'A wooden door at the end of the passage, across the bridge.',
    '桥的另一头，巷底有扇木门。',
    '橋を渡った先、路地の奥に木戸がある。',
    '다리 건너 골목 끝에 나무문이 있다.',
  ],
  lookMarks: [
    '右邊門框上有紅色的字。',
    'There’s red writing on the right doorpost.',
    '右边门框上有红色的字。',
    '右の柱に赤い文字がある。',
    '오른쪽 문틀에 붉은 글씨가 있다.',
  ],
  endBridge: ['《借借》　完', '《借借》　End of 03B', '《借借》　完', '《借借》　終', '《借借》　끝'],
  continue207: ['從 207 室接續', 'Start at Room 207', '从 207 室继续', '207号室から始める', '207호에서 시작'],
  faceBack: [
    '敲一敲 207 室的鐵閘。',
    'Knock on the iron gate of 207.',
    '敲一敲 207 室的铁闸。',
    '207号室の鉄格子をノックする。',
    '207호 철문을 두드리자.',
  ],
  find204: [
    '204 室的鐵閘開了。',
    'The gate at 204 is open.',
    '204 室的铁门开了。',
    '204号室の扉が開いた。',
    '204호 철문이 열렸다.',
  ],
  rice: ['看看桌上的晚飯', 'Look at dinner', '看看桌上的晚饭', '夕飯を見る', '저녁상 살펴보기'],
  threeBowls: [
    '三副碗筷。靠門那碗飯還冒著熱氣。',
    'Three places set. The rice nearest the door is still steaming.',
    '三副碗筷。靠门的那碗饭还冒着热气。',
    '茶碗と箸が三人分。入口側のご飯から湯気が立っている。',
    '세 사람 몫이다. 문가의 밥그릇에서 김이 난다.',
  ],
  armchair: ['輕推藤椅', 'Nudge the rocking chair', '轻推藤椅', '籐椅子を揺らす', '흔들의자 밀기'],
  chairText: [
    '椅墊還暖。',
    'The seat is still warm.',
    '坐垫还是暖的。',
    '座面がまだ温かい。',
    '아직 온기가 남아 있다.',
  ],
  flatTV: ['關掉電視', 'Turn off the TV', '关掉电视', 'テレビを消す', 'TV 끄기'],
  switchTV: ['打開電視', 'Turn on the TV', '打开电视', 'テレビをつける', 'TV 켜기'],
  almanac: ['看日曆', 'Check the calendar', '看日历', '日めくりを見る', '달력 보기'],
  incense: ['看神檯', 'Examine the altar', '查看神台', '祭壇を見る', '제단 살펴보기'],
  altarText: [
    '香才剛點上。左邊房裡，書檯燈也亮著。',
    'Fresh incense. A desk lamp is on in the room to the left.',
    '香才刚点上。左边房里的台灯也亮着。',
    '線香に火をつけたばかりだ。左の部屋に電気スタンドが灯っている。',
    '막 향을 피웠다. 왼쪽 방에 책상 등이 켜져 있다.',
  ],
  portrait: ['拿起舊相片', 'Pick up the photograph', '拿起旧照片', '古い写真を手に取る', '낡은 사진 들기'],
  turnPhoto: ['翻到背面', 'Turn it over', '翻到背面', '裏返す', '뒤집기'],
  closePhoto: ['放回相片', 'Put it back', '放回照片', '写真を戻す', '사진 내려놓기'],
  inscription: [
    '一九七九年三月十四日　阿明今日搬入後房。終於有自己間房喇。',
    '14 March 1979. Ah Ming moved into the back room today. At last, a room of his own.',
    '一九七九年三月十四日　阿明今天搬进后屋，终于有自己的房间了。',
    '1979年3月14日　今日アーミンが奥の部屋に移った。ようやく自分の部屋ができたね。',
    '1979년 3월 14일. 오늘 아밍이 뒷방으로 옮겼다. 드디어 자기 방이 생겼구나.',
  ],
  notches: [
    '看看門框上的刻痕',
    'Inspect the height marks',
    '看看门框上的刻痕',
    '柱の傷を調べる',
    '문틀의 눈금 살펴보기',
  ],
  marksText: [
    '門被封死了。身高線旁邊，有個紅鉛筆寫的「明」字。',
    'A sealed door. Next to the height marks, “Ming” in red pencil.',
    '门被封死了。身高线旁有个用红铅笔写的“明”字。',
    '戸は板で塞がれている。背比べの印の横に、赤鉛筆で「明」。',
    '문은 막혀 있다. 키를 잰 눈금 옆에 빨간 연필로 ‘明’이라 썼다.',
  ],
  sink: ['扭開水喉', 'Try the kitchen tap', '拧开水龙头', '蛇口をひねる', '수도꼭지 돌리기'],
  basinText: [
    '只剩幾滴水。水桶放在對面牆邊。',
    'Only a few drops left. A bucket sits against the opposite wall.',
    '只剩几滴水。水桶在对面墙边。',
    '数滴しか出ない。向かいの壁際にバケツがある。',
    '몇 방울만 떨어진다. 맞은편 벽에 양동이가 있다.',
  ],
  pail: [
    '查看紅膠桶',
    'Examine the red bucket',
    '查看红色塑料桶',
    '赤いバケツを見る',
    '빨간 양동이 살펴보기',
  ],
  lookPhoto: [
    '睡房的書檯上，有張舊相片。',
    'There’s a photograph on the bedroom desk.',
    '卧室的书桌上有张旧照片。',
    '寝室の机に古い写真がある。',
    '침실 책상 위에 오래된 사진이 있다.',
  ],
  getWater: [
    '去廚房提起紅色水桶。',
    'Pick up the red bucket in the kitchen.',
    '去厨房提起红色水桶。',
    '台所の赤いバケツを持つ。',
    '부엌에서 빨간 양동이를 들자.',
  ],
  takePail: [
    '提起紅色水桶',
    'Pick up the red bucket',
    '提起红色水桶',
    '赤いバケツを持つ',
    '빨간 양동이 들기',
  ],
  goBack: [
    '把水提到廚房盡頭的後門。',
    'Take the water to the door at the back of the kitchen.',
    '把水提到厨房尽头的后门。',
    '台所の奥の勝手口へ水を運ぶ。',
    '부엌 끝 뒷문으로 물을 가져가자.',
  ],
  backDoor: ['試開後門', 'Try the back door', '试开后门', '勝手口を調べる', '뒷문 살펴보기'],
  leavePail: [
    '放低水桶，推開後門',
    'Set down the bucket and push the door',
    '放下水桶，推开后门',
    'バケツを置いて戸を押す',
    '양동이를 놓고 뒷문 밀기',
  ],
  chain: ['查看門鏈', 'Check the door chain', '查看门链', 'ドアチェーンを確かめる', '문고리 사슬 확인하기'],
  endRoom: [
    '門鏈被人從外面扣住了。',
    'The chain is fastened from outside.',
    '门链被人从外面扣住了。',
    '外からチェーンが掛けられている。',
    '문 밖에서 사슬을 걸어 잠갔다.',
  ],

  directory: ['查看住戶名冊', 'Read the register', '查看住户名册', '入居者名簿を読む', '입주자 명부 보기'],
  directoryText: [
    '龍津樓二樓　共六戶，201 至 206 室。204 室住著馮婆婆。',
    'Six flats on this floor, 201 to 206. Mrs Fung lives in 204.',
    '龙津楼二楼共六户，201 至 206 室。冯婆婆住在 204 室。',
    '龍津樓の二階は201号室から206号室までの六世帯。馮さんは204号室だ。',
    '룽춘루 2층은 201호부터 206호까지 여섯 가구. 204호에는 펑 할머니가 산다.',
  ],
  memo: ['讀字條', 'Read the note', '读字条', 'メモを読む', '쪽지 읽기'],
  memoText: [
    '阿仔，記住等埋佢先。　婆婆',
    'Son, remember to wait for him.  — Granny',
    '孩子，记得等他一起走。　婆婆',
    'あの子を待って、一緒に行くんだよ。　おばあちゃんより',
    '얘야, 꼭 그 애를 기다렸다가 같이 가렴.　할머니가',
  ],
  lastDoor: [
    '敲 207 室的鐵閘',
    'Knock at 207',
    '敲 207 室的铁门',
    '207号室をノックする',
    '207호 문 두드리기',
  ],
  fan: ['關風扇', 'Switch off the fan', '关风扇', '扇風機を止める', '선풍기 끄기'],
  fanStart: ['開風扇', 'Turn on the fan', '开风扇', '扇風機を回す', '선풍기 켜기'],
  bell: ['撳車鈴', 'Ring the bell', '按车铃', 'ベルを鳴らす', '자전거 벨 울리기'],
  upTv: ['電視轉台', 'Change channel', '电视换台', 'チャンネルを変える', '채널 바꾸기'],
  roomTv: ['走廊電視', 'Corridor TV', '走廊电视', '廊下のテレビ', '복도 TV'],
  neighbour: ['隔牆的人聲', 'Through the wall', '隔壁的人声', '壁の向こう', '벽 너머'],
  oldLady: ['馮婆婆', 'Mrs Fung', '冯婆婆', '馮さん', '펑 할머니'],
  follower: ['耳邊', 'At your ear', '耳边', '耳もと', '귓가'],
  tread: [
    '［身後又響了一步］',
    '[One more step behind you]',
    '［身后又响了一步］',
    '［背後でもう一歩］',
    '[등 뒤에서 한 걸음 더]',
  ],
  climbing: [
    '［腳步聲從樓梯口逼近］',
    '[Footsteps approaching from the stairs]',
    '［脚步声从楼梯口逼近］',
    '［階段から足音が近づく］',
    '[계단 쪽에서 다가오는 발소리]',
  ],
  noAnswer: [
    '裡面靜了。',
    'It’s gone quiet inside.',
    '里面安静了。',
    '中は静まり返った。',
    '안이 조용해졌다.',
  ],
  unlocked: [
    '［門閂滑開］',
    '[A bolt slides back]',
    '［门闩滑开］',
    '［かんぬきが外れる］',
    '[빗장이 풀리는 소리]',
  ],
  world: [
    '九龍寨城第一人稱場景',
    'Kowloon Walled City in first person',
    '九龙寨城第一人称场景',
    '九龍城砦の一人称視点',
    '구룡성채 1인칭 시점',
  ],
  loading: ['載入街景', 'Loading the streets', '载入街景', '街並みを読み込んでいます', '거리 불러오는 중'],
  warm: ['點亮街燈', 'Lighting the alley', '点亮街灯', '路地に明かりを灯しています', '골목에 불을 켜는 중'],
  menu: ['主選單', 'Main menu', '主菜单', 'メインメニュー', '메인 메뉴'],
  start: ['進入寨城', 'Enter Kowloon', '进入寨城', '城砦に入る', '성채로 들어가기'],
  resume: ['繼續探索', 'Resume', '继续探索', '探索を再開', '계속하기'],
  guide: ['操作說明', 'Controls', '操作说明', '操作方法', '조작법'],
  settings: ['遊戲設定', 'Settings', '游戏设置', 'ゲーム設定', '게임 설정'],
  title: ['返回主選單', 'Main menu', '返回主菜单', 'メインメニューへ', '메인 메뉴로'],
  back: ['返回', 'Back', '返回', '戻る', '뒤로'],
  move: ['行走', 'Move', '移动', '移動', '이동'],
  look: ['環顧四周', 'Look around', '环顾四周', '視点移動', '둘러보기'],
  mouse: ['移動滑鼠', 'Move mouse', '移动鼠标', 'マウスを動かす', '마우스 이동'],
  run: ['快步', 'Walk faster', '快走', '早歩き', '빠르게 걷기'],
  crouch: ['蹲下', 'Crouch', '蹲下', 'しゃがむ', '웅크리기'],
  or: ['或', 'or', '或', 'または', '또는'],
  torch: ['手電筒', 'Flashlight', '手电筒', '懐中電灯', '손전등'],
  use: ['靠近互動', 'Interact', '靠近互动', '調べる・使う', '상호작용'],
  leftClick: ['滑鼠左鍵', 'Left click', '鼠标左键', '左クリック', '왼쪽 클릭'],
  zoom: ['仔細看', 'Look closer', '仔细看', 'よく見る', '가까이 보기'],
  rightClick: [
    '按住滑鼠右鍵',
    'Hold right click',
    '按住鼠标右键',
    '右クリック長押し',
    '오른쪽 버튼 길게 누르기',
  ],
  pause: ['暫停', 'Pause', '暂停', '一時停止', '일시 정지'],
  touchInstructions: [
    '左側滑動行走，右側滑動環顧。輕觸畫面中央的提示互動。右上角可蹲下、開關手電筒或暫停。',
    'Drag on the left to move and on the right to look around. Tap a prompt to interact. Use the top-right buttons to crouch, toggle the flashlight or pause.',
    '左侧滑动行走，右侧滑动环顾。轻触画面中央的提示互动。右上角可蹲下、开关手电筒或暂停。',
    '左側をスワイプして移動、右側で視点を操作します。画面中央の表示をタップして調べます。右上のボタンでしゃがむ、ライトの切り替え、一時停止ができます。',
    '왼쪽을 밀어 이동하고 오른쪽을 밀어 둘러보세요. 화면 중앙의 문구를 누르면 상호작용할 수 있습니다. 웅크리기, 손전등, 일시 정지 버튼은 오른쪽 위에 있습니다.',
  ],
  guideText: [
    '龍津路今晚停水。穿過榮記肉檔，或走左邊小巷，到天井上樓。敲一敲二樓的鐵閘，在門前等一會。',
    'The water is off tonight. Go through Wing Kee or take the left alley. Climb the stairs by the lightwell. Knock on the gate and wait.',
    '龙津路今晚停水。穿过荣记肉铺，或走左边小巷，到天井上楼。敲一敲二楼的铁门，在门前等一会儿。',
    '今夜、龍津路は断水だ。榮記の店内か左の路地を抜け、吹き抜けの階段を上ろう。二階の鉄格子を叩いて、少し待ってみる。',
    '오늘 밤 룽춘로는 단수다. 윙키 정육점이나 왼쪽 골목을 지나 안뜰 계단으로 올라가자. 2층 철문을 두드리고 잠시 기다려 보자.',
  ],
  language: [
    '介面與字幕語言',
    'Interface & subtitles',
    '界面和字幕语言',
    '表示・字幕言語',
    '화면 및 자막 언어',
  ],
  vol: ['音量', 'Volume', '环境音量', '音量', '음량'],
  sens: ['視角靈敏度', 'Look sensitivity', '视角灵敏度', '視点感度', '시점 감도'],
  fov: ['視野角度', 'Field of view', '视野角度', '視野角', '시야각'],
  exp: ['畫面亮度', 'Brightness', '画面亮度', '明るさ', '밝기'],
  detail: ['渲染精度', 'Graphics', '画质', '画質', '그래픽'],
  low: ['效能優先', 'Performance', '性能优先', '速度優先', '성능 우선'],
  medium: ['平衡', 'Balanced', '均衡', 'バランス', '균형'],
  high: ['高畫質', 'High', '高画质', '高画質', '고화질'],
  captions: ['對話字幕', 'Dialogue subtitles', '对话字幕', '会話の字幕', '대화 자막'],
  sway: ['走路晃動', 'Camera bob', '走路晃动', '歩行時の揺れ', '걸을 때 화면 흔들림'],
  steady: ['減少閃爍', 'Reduce flicker', '减少闪烁', '点滅を抑える', '깜빡임 줄이기'],
  ear: ['建議佩戴耳機', 'Headphones recommended', '建议佩戴耳机', 'ヘッドホン推奨', '헤드폰 착용 권장'],
  mute: ['靜音', 'Mute', '静音', 'ミュート', '음소거'],
  unmute: ['開啟聲音', 'Unmute', '开启声音', 'ミュート解除', '음소거 해제'],
  full: ['全螢幕', 'Full screen', '全屏', '全画面表示', '전체 화면'],
  small: ['離開全螢幕', 'Exit full screen', '退出全屏', '全画面を終了', '전체 화면 종료'],
  error: [
    '未能進入寨城',
    'Couldn’t enter Kowloon',
    '未能进入寨城',
    '城砦に入れませんでした',
    '성채에 들어갈 수 없습니다',
  ],
  errorText: [
    '請重新載入，或改用支援 WebGL 2 並啟用硬體加速的瀏覽器。',
    'Reload or open this page in a browser with WebGL 2 and hardware acceleration enabled.',
    '请重新载入，或换用支持 WebGL 2 并开启硬件加速的浏览器。',
    '再読み込みするか、WebGL 2 とハードウェアアクセラレーションが有効なブラウザーで開いてください。',
    '페이지를 새로고침하거나 WebGL 2와 하드웨어 가속을 지원하는 브라우저에서 열어 주세요.',
  ],
  retry: ['重新載入', 'Reload', '重新载入', '再読み込み', '다시 불러오기'],
  help: [
    'WASD 移動　·　滑鼠環顧　·　F 手電筒　·　E 互動　·　Esc 暫停',
    'WASD Move   ·   Mouse Look   ·   F Flashlight   ·   E Interact   ·   Esc Pause',
    'WASD 移动　·　鼠标环顾　·　F 手电筒　·　E 互动　·　Esc 暂停',
    'WASD 移動　·　マウス 視点　·　F 懐中電灯　·　E 調べる　·　Esc 一時停止',
    'WASD 이동　·　마우스 시점　·　F 손전등　·　E 상호작용　·　Esc 일시 정지',
  ],
  drag: [
    '按住滑鼠左鍵拖曳環顧　·　WASD 移動　·　F 手電筒　·　E 互動　·　Esc 暫停',
    'Drag to look around   ·   WASD Move   ·   F Flashlight   ·   E Interact   ·   Esc Pause',
    '按住鼠标左键拖动环顾　·　WASD 移动　·　F 手电筒　·　E 互动　·　Esc 暂停',
    '左ドラッグで視点移動　·　WASD 移動　·　F 懐中電灯　·　E 調べる　·　Esc 一時停止',
    '왼쪽 버튼 드래그로 둘러보기　·　WASD 이동　·　F 손전등　·　E 상호작용　·　Esc 일시 정지',
  ],
  touch: [
    '左側滑動行走　·　右側滑動環顧',
    'Drag on the left to move  ·  Drag on the right to look',
    '左侧滑动行走　·　右侧滑动环顾',
    '左側で移動　·　右側で視点操作',
    '왼쪽 화면을 밀어 이동　·　오른쪽을 밀어 둘러보기',
  ],
  tv: ['電視轉台', 'Change channel', '电视换台', 'チャンネルを変える', '채널 바꾸기'],
  pipe: ['敲水喉', 'Tap the pipe', '敲水管', '水道管を叩く', '수도관 두드리기'],
  notice: ['查看停水通告', 'Read water notice', '查看停水通知', '断水のお知らせを読む', '단수 안내문 읽기'],
  clinic: ['查看休診牌', 'Read clinic sign', '查看休诊牌', '休診の札を見る', '휴진 안내 보기'],
  knock: ['敲鐵閘', 'Knock on the gate', '敲铁门', '鉄格子を叩く', '철문 두드리기'],
  tap: ['閂水喉', 'Turn off the tap', '关水龙头', '蛇口を閉める', '수도꼭지 잠그기'],
  checkTap: ['試開水喉', 'Try the tap', '试开水龙头', '蛇口をひねる', '수도꼭지 돌리기'],
  lightsOut: [
    '拉繩熄燈',
    'Pull cord to turn lights off',
    '拉绳关灯',
    'ひもを引いて消す',
    '끈을 당겨 불 끄기',
  ],
  lightsOn: [
    '拉繩開燈',
    'Pull cord to turn lights on',
    '拉绳开灯',
    'ひもを引いて点ける',
    '끈을 당겨 불 켜기',
  ],
  scale: ['輕按磅盤', 'Press the scale', '轻按秤盘', 'はかりの皿を押す', '저울 접시 누르기'],
  curtain: ['撥開膠簾', 'Part the curtain', '掀开胶帘', 'ビニールのれんを開ける', '비닐 커튼 걷기'],
  shut: ['放下膠簾', 'Close the curtain', '放下胶帘', 'のれんを閉じる', '커튼 내리기'],
  note: ['查看收檔字條', 'Read closing note', '查看收摊字条', '店じまいのメモを読む', '마감 쪽지 읽기'],
  radio: ['重聽廣播', 'Replay announcement', '重听广播', '放送をもう一度聞く', '방송 다시 듣기'],
  date: ['翻看日曆', 'Check the calendar', '查看日历', 'カレンダーを見る', '달력 확인하기'],
  dry: ['一滴水也沒有。', 'Not a drop.', '一滴水也没有。', '一滴も出ない。', '한 방울도 안 나온다.'],
  noticeText: [
    '三月十四日　晚上七時起停水，直至另行通知。',
    '14 March • Water supply suspended from 7 pm until further notice.',
    '三月十四日　晚上七点起停水，直至另行通知。',
    '3月14日　午後7時より断水。復旧時刻は未定。',
    '3월 14일 오후 7시부터 별도 공지가 있을 때까지 단수.',
  ],
  clinicText: ['今日休診', 'Closed today.', '今日休诊', '本日休診', '오늘 휴진'],
  noteText: [
    '收檔前，記住閂水喉，熄埋盞燈。',
    'Before closing, turn off the tap and the lights.',
    '收摊前记得关水龙头，还要关灯。',
    '店じまいの前に水を止めて、明かりも消すこと。',
    '가게 문 닫기 전에 수도꼭지 잠그고 불 끄는 거 잊지 말 것.',
  ],
  dateText: [
    '一九八九年三月十四日　星期二',
    'Tuesday, 14 March 1989',
    '一九八九年三月十四日　星期二',
    '1989年3月14日　火曜日',
    '1989년 3월 14일 화요일',
  ],
  television: ['士多電視', 'Shop TV', '小卖部电视', '雑貨店のテレビ', '잡화점 TV'],
  speaker: ['街坊廣播', 'Local announcement', '街坊广播', '町内放送', '동네 방송'],
  behind: ['膠簾後的聲音', 'Voice behind the curtain', '胶帘后的声音', 'のれんの奥の声', '커튼 너머 목소리'],
  stranger: ['陌生男人', 'A man’s voice', '陌生男人', '見知らぬ男の声', '낯선 남자'],
  intro: [
    '各位觀眾，晚上好。',
    'Good evening.',
    '各位观众，晚上好。',
    'こんばんは。',
    '시청자 여러분, 안녕하십니까.',
  ],
  dateAir: [
    '今日係一九八九年三月十四日，星期二。',
    'Today is Tuesday, 14 March 1989.',
    '今天是1989年3月14日，星期二。',
    '今日は1989年3月14日、火曜日です。',
    '오늘은 1989년 3월 14일 화요일입니다.',
  ],
  missing: [
    '警方正尋找一名失蹤男子。最後有人見到佢，係喺龍津路。',
    'Police are looking for a missing man last seen on Lung Chun Road.',
    '警方正在寻找一名最后在龙津路出现的失踪男子。',
    '警察は龍津路で目撃された行方不明の男性を捜しています。',
    '경찰이 룽춘로에서 마지막으로 목격된 실종 남성을 찾고 있습니다.',
  ],
  two: [
    '佢話自己一個人上樓。開門嘅婆婆就話，當時門口企咗兩個人。',
    'He said he went upstairs alone. The woman who opened the door saw two people.',
    '他说自己一个人上楼。开门的婆婆却说门口站了两个人。',
    '男性は一人で上がったと話しましたが、ドアを開けた老婦人は二人いたと証言しています。',
    '혼자 올라갔다지만 문을 연 할머니는 두 사람이 서 있었다고 합니다.',
  ],
  update: [
    '警方補充，失蹤男子最後一次出現，係喺二零四室廚房窗口。',
    'An update from police. The missing man was last seen at the kitchen window of Flat 204.',
    '警方补充，失踪男子最后出现在204室厨房窗口。',
    '続報です。男性が最後に目撃されたのは204号室の台所の窓でした。',
    '속보입니다. 실종자가 마지막으로 목격된 곳은 204호 부엌 창문입니다.',
  ],
  window: [
    '佢企喺窗外，望住自己食飯。',
    'He stood outside the window, watching himself eat.',
    '他站在窗外，看着自己吃饭。',
    '窓の外に立ち、食事をする自分自身を見ていたそうです。',
    '그는 창밖에 서서 자신이 밥을 먹는 모습을 지켜봤다고 합니다.',
  ],
  tempAir: [
    '而家室外氣溫二十一度，相對濕度百分之九十三。',
    'Currently 21°C with 93% relative humidity.',
    '现在室外气温21度，相对湿度93%。',
    '現在の気温は21度、湿度は93％です。',
    '현재 기온은 21도, 상대 습도는 93%입니다.',
  ],
  congrats: ['恭喜晒！', 'Congratulations!', '恭喜！', 'おめでとう！', '축하합니다!'],
  cooker: [
    '一家大細，最緊要食得開心！金福牌電飯煲，煲出一家人嘅好味道！',
    'A happy family starts with a good meal! Kam Fuk rice cookers bring home the taste of family.',
    '一家人最重要吃得开心！金福牌电饭锅，煮出一家的好味道！',
    '家族みんなで楽しい食卓！金福炊飯器でわが家の味を。',
    '온 가족이 즐거운 식탁! 금복 밥솥으로 우리 집의 맛을.',
  ],
  mic: [
    '喂，喂，試咪。',
    'Hello? Testing, testing.',
    '喂，喂，试麦。',
    'あー、マイクテスト。',
    '아, 아, 마이크 시험입니다.',
  ],
  store: [
    '未裝水嘅街坊，麻煩快啲去裝水。',
    'Please fill your buckets now if you haven’t already.',
    '没储水的街坊请尽快储水。',
    'まだの方は急いで水をためてください。',
    '아직 물을 못 받으신 분들은 서둘러 주세요.',
  ],
  clutter: [
    '唔好擺雜物喺樓梯口。',
    'Keep the stairs clear, please.',
    '不要在楼梯口堆杂物。',
    '階段に物を置かないでください。',
    '계단에 물건을 쌓지 마세요.',
  ],
  keys: [
    '邊個跌咗條鎖匙，落嚟攞返。',
    'If you lost a key, come downstairs to collect it.',
    '谁丢了钥匙，下楼来领。',
    '鍵を落とした方、下まで取りに来てください。',
    '열쇠를 잃어버린 분은 내려와서 찾아가세요.',
  ],
  claim: [
    '麻煩二樓二零七室嘅住客，落嚟認領返你自己。',
    'Would the resident of Flat 207 please come down and claim yourself.',
    '请二楼207室的住客下来认领自己。',
    '207号室の方、ご自身を引き取りに下までお越しください。',
    '207호 주민께서는 내려와서 본인을 찾아가세요.',
  ],
  prize: [
    '今晚嘅獎品，係雙人來回機票！',
    'Tonight’s prize is a pair of return tickets!',
    '今晚的奖品是双人往返机票！',
    '今夜の賞品はペア往復航空券！',
    '오늘의 상품은 2인 왕복 항공권입니다!',
  ],
  clock: [
    '而家係晚上七點鐘。以下係本港天氣預報。',
    'It’s seven o’clock. Here’s the Hong Kong weather forecast.',
    '现在是晚上七点。以下是香港天气预报。',
    '午後7時です。香港の天気予報をお伝えします。',
    '지금은 저녁 7시입니다. 홍콩 일기예보입니다.',
  ],
  rain: [
    '今晚大致多雲，有幾陣驟雨，局部地區有雷暴。',
    'Mostly cloudy tonight, with showers and isolated thunderstorms.',
    '今晚大致多云，有几阵骤雨，局部地区有雷暴。',
    '今夜は曇りがちで、にわか雨や局地的な雷雨があるでしょう。',
    '오늘 밤은 대체로 흐리고 곳곳에 소나기와 뇌우가 있겠습니다.',
  ],
  mist: [
    '聽日朝早有薄霧，稍後會有陽光。',
    'Mist tomorrow morning, clearing to sunshine later.',
    '明天早上有薄雾，稍后会有阳光。',
    '明朝は薄い霧が出ますが、のちに晴れる見込みです。',
    '내일 아침엔 옅은 안개가 끼고 이후 맑아지겠습니다.',
  ],
  announcement: [
    '各位街坊請留意，今晚七點開始停水。',
    'Attention, residents. The water goes off at seven tonight.',
    '各位街坊请注意，今晚七点开始停水。',
    '住民の皆様へ。今夜7時から断水となります。',
    '주민 여러분께 알립니다. 오늘 저녁 7시부터 단수됩니다.',
  ],
  request: [
    '有冇人喺度呀？幫我閂埋個水喉吖。',
    'Anyone there? Would you shut off the tap for me?',
    '有人在吗？帮我把水龙头关了吧。',
    '誰かいるかい？　そこの水、止めてくれないか。',
    '거기 누구 있어요? 수도꼭지 좀 잠가 줘요.',
  ],
  thanks: ['唔該晒。', 'Thanks.', '多谢了。', 'ありがとよ。', '고마워요.'],
  lights: [
    '走嗰陣，幫我熄埋盞燈吖。',
    'Turn out the lights on your way out, would you?',
    '走的时候，帮我把灯也关了吧。',
    '帰りに、明かりも消しといてくれよ。',
    '갈 때 불도 좀 꺼 줘요.',
  ],
} as const satisfies Record<string, Row>
export type Message = keyof typeof messages
const storageKey = 'kowloon-language'
export function parseLocale(input: string): Language | undefined {
  const locale = input.trim().toLowerCase().replaceAll('_', '-')
  const tags = locale.split('-')
  switch (tags[0]) {
    case 'en':
    case 'ja':
    case 'ko':
      return tags[0]
    case 'yue':
      return 'zh-Hant'
    case 'zh':
      if (tags.includes('hant')) return 'zh-Hant'
      if (tags.includes('hans')) return 'zh-Hans'
      return tags.some(v => ['hk', 'tw', 'mo'].includes(v)) ? 'zh-Hant' : 'zh-Hans'
  }
}
export function resolveLocale(
  requested: string | null,
  saved: string | null,
  _browser: readonly string[],
): Language {
  for (const raw of [requested, saved]) {
    const lang = raw && parseLocale(raw)
    if (lang) return lang
  }
  return 'en'
}
let index = 1
export const t = (id: Message): string => messages[id][index]
export function languagePicker(update: () => void) {
  const options = Array.from(document.querySelectorAll<HTMLSelectElement>('select[data-language]'))
  const url = new URL(location.href)
  let saved: string | null = null
  try {
    saved = localStorage.getItem(storageKey)
  } catch {}
  function apply(lang: Language, save = false) {
    index = languages.findIndex(([tag]) => tag === lang)
    document.documentElement.lang = lang === 'zh-Hant' ? 'zh-Hant-HK' : lang
    for (const select of options) select.value = lang
    document.getElementById('langName')!.textContent = languages[index][1]
    document
      .querySelectorAll<HTMLElement>('[data-text]')
      .forEach(el => (el.textContent = t(el.dataset.text as Message)))
    document.querySelectorAll<HTMLElement>('[data-label]').forEach(el => {
      const label = t(el.dataset.label as Message)
      el.setAttribute('aria-label', label)
      if (el.tagName === 'BUTTON' || el.tagName === 'SELECT') el.title = label
    })
    if (save) {
      try {
        localStorage.setItem(storageKey, lang)
      } catch {}
      if (url.searchParams.has('lang') && location.protocol.startsWith('http')) {
        url.searchParams.set('lang', lang)
        history.replaceState(null, '', url)
      }
    }
    update()
  }
  for (const select of options) {
    for (const [tag, name] of languages) {
      const option = new Option(name, tag)
      option.lang = tag
      select.add(option)
    }
    select.onchange = () => apply(select.value as Language, true)
  }
  apply(resolveLocale(url.searchParams.get('lang'), saved, navigator.languages || [navigator.language]))
}
