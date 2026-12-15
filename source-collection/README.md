# 第三方游戏源码收藏

从 [momozi1996 的游戏索引](https://github.com/momozi1996/awesome-gpt-6.3-astra-games/blob/main/games.yaml) 追溯到作者仓库，按各项目许可选录。2026-12-15 核对了清单中的 215 个入口，其中 20 个可直接定位到 GitHub 仓库。这里保存了 6 个项目的源码选段、许可与致谢，共 156 个上游文件。

点击项目名看目录，点击代码入口读实现，点击「试玩」打开原作者的页面。本收藏未打包全部依赖和媒体。需要本地运行时，按「原版」对应提交中的说明取得完整工程。

| 项目 | 代码入口 | 作者 | 原版与试玩 |
| --- | --- | --- | --- |
| [Keyboard Skies · 键盘跑酷](keyboard-skies/) | [src/runner.js](keyboard-skies/src/runner.js) | kevintngo | [原版 981a227](https://github.com/kevintngo/keyboard-skies/tree/981a2278f44415071e70e7864f734fa4f415fbf2) · [试玩](https://kevintngo.github.io/keyboard-skies/) |
| [《九龍寨城》· KOWLOON](kowloon/) | [game/src/dinner.ts](kowloon/game/src/dinner.ts) | Nailai-AI-DLL | [原版 6751d6c](https://github.com/nailai-ai-dll/kowloon/tree/6751d6c21f62db91497da825ecc10965d2755294) · [试玩](https://nailai-ai-dll.github.io/kowloon/) |
| [El Camino de Brochero · 历史冒险](el-camino-de-brochero/) | [camp/campaign.js](el-camino-de-brochero/camp/campaign.js) | Ezequiel Fdeil and contributors | [原版 a606a73](https://github.com/ezefdeil/el-camino-de-brochero/tree/a606a734c56b78e1c4284661cc347d27dfc951d1) · [试玩](https://ezefdeil.github.io/el-camino-de-brochero/) |
| [OpenShanshui · 飞越水墨山水](OpenShanshui/) | [examples/web/index.html](OpenShanshui/examples/web/index.html) | Flowith | [原版 a468ff0](https://github.com/flowith-ai/OpenShanshui/tree/a468ff02c67ef5e705d9072b2dd2dfb31346e6f4) · [试玩](https://flowith-ai.github.io/OpenShanshui/examples/web/) |
| [雨歇南巷 · 3D 街景](rainy-chinese-alley-3d/) | [main.js](rainy-chinese-alley-3d/main.js) | Evan (@evanpunk2077) | [原版 869a473](https://github.com/fanhhh1103/rainy-chinese-alley-3d/tree/869a47347f68b4d2990608c09ab30620b534cfe2) · [试玩](https://fanhhh1103.github.io/rainy-chinese-alley-3d/) |
| [BaroviAstra · 飞行引擎选段](BaroviAstra/) | [src/pilot.ts](BaroviAstra/src/pilot.ts) | LazyLuigi | [原版 63ed102](https://github.com/lazyluigi/BaroviAstra/tree/63ed102fb823a01f712d5d0069528e47859a1a22) · [试玩](https://lazyluigi.github.io/BaroviAstra/) |

## 收录范围和许可

- **Keyboard Skies · 键盘跑酷**（[MIT](keyboard-skies/LICENSE)） 角色移动、关卡、特效、触控和构建脚本。美术、商标、模型、字体、音频与纹理另有条款，详见 [Sources.md](keyboard-skies/Sources.md)。
- **《九龍寨城》· KOWLOON**（[MIT](kowloon/game/LICENSE)） 第一人称探索、场景交互、剧情与对话。原作文字按下方 CC BY 4.0 收录。独立媒体、标志和第三方作品保留在上游。
- **El Camino de Brochero · 历史冒险**（[MIT](el-camino-de-brochero/LICENSE)） 剧情状态、任务、地形、场景与音效代码。配音、图片及打包后的 Three.js 请查阅[原项目说明](el-camino-de-brochero/CREDITOS.md)。
- **OpenShanshui · 飞越水墨山水**（[MIT](OpenShanshui/LICENSE)） 浏览器飞行示例、Python 渲染与场景处理脚本。音乐和商标不在 MIT 范围内，详见 [NOTICE](OpenShanshui/NOTICE)。
- **雨歇南巷 · 3D 街景**（[MIT](rainy-chinese-alley-3d/LICENSE)） 街巷搭建、光照、着色器、步行及声音逻辑。模型、环境音、纹理和 Three.js 依赖需从上游取得。
- **BaroviAstra · 飞行引擎选段**（[MIT](BaroviAstra/public/licences/engine.txt)） 仅选飞行控制、画质调节和风雪效果。设定、地图、路线、名称及美术不在引擎许可内。

《九龍寨城》原作及文字作者为 [Nailai-AI-DLL](https://github.com/Nailai-AI-DLL/kowloon)。原作剧情、对白按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名收录。仅选取部分文件，保留原文，未改编剧情。参见[制作名单](kowloon/game/public/credits.txt)。

## 其他项目线索

[像素堆叠工具](https://github.com/danielwh2/sprite-stacking) 提供 MIT 授权的制作工具。[像素网球](https://github.com/fanhhh1103/ai-girls-3d-to-pixel-tennis#license) 的代码采用 MIT，但单文件中嵌有另行保留权利的角色资源。两者提供上游链接。

下列项目暂未核实到覆盖游戏主体的再发布许可。库、字体或地图的许可只适用于相应组件。

- [futsalife24-bot/echo-play](https://github.com/futsalife24-bot/echo-play)
- [lovisdotio/living-trees](https://github.com/lovisdotio/living-trees)
- [sepehr071/sunflower-drive](https://github.com/sepehr071/sunflower-drive)
- [kevintngo/stay-tuned](https://github.com/kevintngo/stay-tuned)
- [tttu732/dennin](https://github.com/tttu732/dennin)
- [alwayspriyesh/voidbloom](https://github.com/alwayspriyesh/voidbloom)
- [rezait00/port-solana](https://github.com/rezait00/port-solana)
- [sepehr071/interstellar-tars](https://github.com/sepehr071/interstellar-tars)
- [k2s1/paper-snow](https://github.com/k2s1/paper-snow)
- [kevintngo/starglade-astra](https://github.com/kevintngo/starglade-astra)
- [immike/SKYRIFT](https://github.com/immike/SKYRIFT)
- [davidhurtadoai/tu-barrio-street-racing](https://github.com/davidhurtadoai/tu-barrio-street-racing)
