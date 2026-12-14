# 赛博书房

赛博书房是一款用 Electron、React 和 Three.js 构建的 3D 桌面应用。你可以在书架上挑一本书，选中一段文字写下批注，再从知识库回到原文。也可以一边听歌一边写日记，把旅途中的照片放到地球仪上，或用打字机抄写喜欢的摘录。

[快速开始](#快速开始) · [场景包安装指南](场景包/README.md) · [目录与架构](#目录与架构) · [开发与测试](#开发与测试) · [打包与发布](#打包与发布)

**设计稿 v2**　[在线阅读](docs/design/README.md) · [下载原版 PDF（24 页，1.7 MB）](docs/design/赛博书房设计稿-v2.pdf?raw=true)

## 快速开始

**首次运行需要源码和一个场景包。** 如果只下载了 GitHub 源码，还需要单独下载房间模型和声音。

1. 准备 Node.js（建议 24 LTS）和 pnpm（[项目配置](package.json)指定 11.25.0）。
2. 从 [GitHub Releases](https://github.com/sssth/cyber-study/releases/tag/scene-pack-loft-v0.2-v2) 下载低画质版或完整版。初次体验可选 `Loft-v0.2-low.zip`（单文件）。完整版包含 `Loft-v0.2-full-main.zip`、`Loft-v0.2-full-shared-a.zip`、`Loft-v0.2-full-shared-b.zip` 三个压缩包，**三个都要下载**，解压到同一文件夹后自动合并。
3. 将解压后直接包含 `scene.json` 的文件夹放入 `场景包/`，并把 [scene.config.json](scene.config.json) 的 `sceneFolder` 改为对应路径。参见[目录示例](场景包/README.md#放置文件)。
4. 在项目根目录打开终端，安装依赖并启动应用。

```bash
pnpm install
pnpm dev
```

之后可以直接运行 `pnpm dev`，也可以在 macOS 双击 `启动赛博书房.command`，在 Windows 双击 `启动赛博书房.bat`。

进入房间后，点击书架，或打开右上角「互动菜单」选择「书库」。点一本示例书的封面即可开始阅读。想把喜欢的书摆进房间，可以展开书库菜单，选择场景中的展示书架，再选书并调整摆放位置。

## 在书房里可以做什么

「互动菜单」的「物品互动」列出了各功能入口。即使场景里没有对应的物件，也可以从这里进入。

| 菜单入口 | 可以做什么 |
| --- | --- |
| 书库 | 导入和阅读书籍，整理展示书架，保存摘录与批注 |
| 知识库 | 跨功能区检索资料，批量编辑条目，查看关系图和全局统计，从回收站恢复误删的内容 |
| 唱片机 | 导入本地歌曲或连接音乐平台，编排歌单，离开唱片机后继续播放 |
| 影碟机 | 收藏电影，从豆瓣链接获取影片资料，记录观影状态和评分 |
| 日记本 | 写今日日记，记录心情，把照片拖到文字旁，在阅读模式下回看往期日记 |
| Memo 板 | 管理便签和待办，在板上拖动排列 |
| 地球仪 | 用照片或文字记录记忆点，标记地点，整理旅程 |
| 打字机 | 从藏书、章节或摘录选取原文，逐字抄写，保存进度并将完成的作品导出为图片 |
| 宠物 | 查看猫咪的状态，抚摸猫咪 |
| 植物 | 查看植物的生长状态，给植物浇水 |
| AI 对话 | 查看 AI 员工的用途，配置模型，选择在快捷菜单中启用的员工 |

**检索与结果。** 在书房首页打开「检索」可以跨功能区查找资料。进入具体页面后，检索范围随页面变化。根据页面和结果类型，可以保存 Markdown 快照、在地图上查看有位置的记忆点，或用关系图浏览条目之间的联系。

**房间操作。** 在 Loft 的漫游视角下，默认用 `WASD` 移动，`Q` 下降，`E` 上升。按 `1` 返回第一个预设视角，按 `L` 切换日夜。其他视角和按键可以在「互动菜单 → 快捷键」中查看或修改。

## 目录与架构

[架构与维护指南](docs/architecture.md)以电影收藏为例，介绍从场景入口到检索结果的调用过程，并列出各类修改和验收入口。

房间物件通过功能 ID 打开功能区。各功能区提供书籍、影片等实体，知识库统一汇总。页面把筛选后的内容登记为当前结果，快照、地图和关系图再按需读取。

| 目录 | 用途 |
| --- | --- |
| [src/](src/) | 界面、场景渲染与业务功能，从 [App.jsx](src/App.jsx) 看应用组装 |
| [electron/](electron/) | 桌面窗口、文件读写、媒体和 AI 服务 |
| [shared/](shared/) | 前端与桌面端共用的内容字段、附件和地名规则 |
| [assets/](assets/) | 内置样例和离线地理数据 |
| [场景包/](场景包/README.md) | 放置下载的房间资源 |
| [scripts/](scripts/) | 启动、构建、资源处理和专项验收脚本 |
| [tests/](tests/) | 跨模块和界面测试，局部测试与源码放在一起 |

## 开发与测试

`pnpm test` 运行正式源码、测试目录和旧书迁移验证。`pnpm test:ui` 会启动本地测试页面，在独立的 Electron 会话中验证导航返回、搜索焦点、内容编辑、地图投影和 AI 团队设置。如果 5173 端口已有服务，测试会自动使用其他空闲端口。

运行 `pnpm start` 可先构建前端，再启动 Electron。视觉规范见 [DESIGN.md](DESIGN.md)，交互约定见 [UX-CONTRACT.md](UX-CONTRACT.md)。

### 代码结构与扩展入口

| 设计层 | 代码入口 | 负责的内容 |
| --- | --- | --- |
| 场景包 | `场景包/`、`src/scenes/` | 清单、资源、渲染、物件与功能 ID 的绑定 |
| 功能区 | `src/features/` | `library`、`music`、`movies`、`diary`、`memo`、`globe`、`typewriter` |
| 实体与知识库 | `src/entities/` | 全局标识、目录读取、直属与包含关系、用户关联 |
| 搜索与当前结果 | `src/search/`、`src/results/` | 查询策略、范围、完整命中集合、当前对象或应用所需的特定记录 |
| 结果应用 | `src/resultApplications/` | Markdown 快照、地图投影、关系图 |
| 共用交互 | `src/ui/` | 命令触发、实体定位后的焦点、页面滚动与返回恢复 |
| 桌面服务 | `electron/` | 书库文件、媒体、地理数据、快照及原生对话框 |

增加功能区时，可参照电影模块的 [definition.js](src/features/movies/definition.js) 和 [view.jsx](src/features/movies/view.jsx)，然后在 [definitions.js](src/features/definitions.js) 登记。定义包括功能 ID、实体类型、目录读取、检索字段、打开目标和可创建项。可选的 `view.jsx` 声明功能面板和目录编辑器。场景热点可以直接绑定功能 ID。目录读取会保留各区原有的存储和文件引用。

页面通过 `useResultSource` 提供完整命中集合 `matches`，并用 `scopeId` 指明查询来源。日记阅读页快照包含全部筛选结果，写作页快照保存当前草稿。唱片机的播放页以当前曲目为结果，歌单页以当前展示的曲目为结果。新结果应用调用 `currentResultInput(应用ID)` 读取当前结果。带全局命令的应用可在 `src/resultApplications/ResultApplications.jsx` 登记。查询默认走现有关键词策略，也可以向 `queryEntities` 提供自己的匹配规则。

功能面板使用稳定的 `scopeId` 保存视图状态。新建和编辑分别声明 `ActionWorkspace` 的 `kind`，共用操作通过 `src/ui/commands.js` 定义的命令触发。书籍正文位置、音频进度和草稿仍由各功能区各自保存。

## 阅读与导入

首次打开书库时，可以试读以下五本示例书。示例书可以删除。

- 《论语》
- 《呼兰河传》
- 《The Skeptical Chymist》
- 《The Prince》
- 《Oliver Twist》

在书库点「新建」，选择「导入文件」可一次选取一本或多本书，选择「导入文件夹」会递归读取子文件夹。支持 Markdown、TXT、EPUB 和 PDF。每本书的原件和转换后的 `book.md` 保存在应用数据目录的 `books/` 下。内置示例素材位于 `assets/default-samples/`。

点击封面开始阅读，阅读器会自动保存进度。你可以调整字号和行距、按目录跳转或全文检索。选中同一段落内的文字并保存摘录后，可以在知识库中查看摘录、批注和标签，再跳回原文。

文字版 PDF 通过 PyMuPDF 和 PyMuPDF4LLM 转成 Markdown，保留可识别的章节。没有文字层的扫描件会提示无法提取文字。

### PDF 转换组件

源码运行时，使用 Python 3.10 或更高版本和 pip，在项目根目录安装[转换依赖](electron/books/pdf-requirements.txt)。Windows 可将 `python3` 换成 `py`。

```bash
python3 -m pip install -r electron/books/pdf-requirements.txt --target .user-data/pdf-text-deps
```

打包版请将安装目标改为应用用户数据目录下的 `pdf-text-deps`。

## 唱片机与歌单

打开「互动菜单 → 唱片机」，切换到「歌单」，点「新建」后选择一种方式。

- **导入歌曲**　选择本地音频文件或整个文件夹。
- **新建歌单**　从已有歌曲中选曲并调整顺序。
- **连接平台**　选择 QQ 音乐或网易云音乐，扫码登录后选择个人歌单，点「导入唱片架」。曲目缓存完成后即可播放。

在唱片架上滚动滚轮或按左右方向键切换封套，点击居中的封套查看曲目。回到书房后音乐会继续播放，默认按 `Shift+空格` 暂停或继续。

QQ 音乐连接使用 [Simple Music v2.7.0](https://github.com/Yyyangshenghao/simple-music/tree/v2.7.0) 的部分模块。网易云使用与 [YesPlayMusic](https://github.com/qier222/YesPlayMusic) 相同的 NeteaseCloudMusicApi。上游来源和许可证见 [NOTICE](electron/music/simple-music/NOTICE.md)。

如果网易云音乐的登录二维码无法显示，先检查网络能否访问 `music.163.com`。

Spotify 支持在线播放。项目提供的播放组件安装脚本仅适用于运行 macOS 26 或更高版本的 Apple 芯片 Mac。运行 `python3 scripts/setup/install-spotify-player.py` 后重启应用，按界面提示使用 Spotify Premium 账号配对。

## AI 员工与快捷菜单（可选）

从「互动菜单」选择「AI 对话」，打开「AI 员工」面板。这里可以了解和配置员工。要在阅读、整理资料或写日记时使用员工，点击当前页面右侧的「AI」按钮。

1. 在「AI 参数配置」的「厂商与模型」中填写 API Key，选择或添加模型，点击「测试」检查连接。
2. 在「员工使用的模型」中为每位员工指定厂商和模型。「图片裁切」需要支持图片输入的模型。
3. 回到「员工概览」，为需要的员工勾选「在快捷菜单中启用」。如果右侧没有「AI」按钮，回到书房，在「互动菜单」中打开「AI」开关。

| 员工 | 使用示例 |
| --- | --- |
| 书房向导 | 在当前页询问操作方法，或从使用建议卡片点「问向导」继续提问 |
| 检索转换 | 用自己的话描述筛选条件，核对生成的检索表达式后点「应用」 |
| 快照总结 | 保存检索结果快照，核对附加的文件后发送给员工总结 |
| 图片裁切 | 在书库、日记或记忆点中筛出图片，描述想保留的画面 |
| 用量统计 | 按时间、员工或模型查询调用次数和 token 用量 |

开发版将厂商密钥和可用模型保存在根目录的 `ai-settings.json`，将员工的模型选择保存在 `src/features/ai/team.json`。安装版在用户数据目录下使用 `ai-settings.json` 和 `ai/team.json`。首次启动时会根据[配置示例](./ai-settings.example.json)和[员工模板](./src/features/ai/team.example.json)初始化配置。

模型参考来自各厂商的 API 文档，可据此核对后续版本。[Claude](https://platform.claude.com/docs/en/about-claude/models/overview) · [OpenAI](https://developers.openai.com/api/docs/models) · [Gemini](https://ai.google.dev/gemini-api/docs/models) · [DeepSeek](https://api-docs.deepseek.com/api/list-models/) · [智谱](https://docs.bigmodel.cn/llms.txt) · [Kimi](https://platform.kimi.com/docs/models)

## 打包与发布

### 打包成 macOS App

先按[快速开始](#快速开始)安装依赖并配置场景包，然后在 macOS 上从项目根目录运行对应的命令。

| 版本 | 打包命令 | 输出目录 |
| --- | --- | --- |
| 低画质版 | `pnpm package:mac` | `release/mac/低画质版/` |
| 完整画质版 | `pnpm package:mac:full` | `release/mac/完整画质版/` |

低画质版优先使用低画质模型，缺少对应版本时沿用原模型。打包不会修改源场景。要保留低、中、高三档画质，请先配置完整版场景包。

每次打包都会生成独立应用和可分发的 ZIP，文件名包含打包日期和画质版本。以低画质版为例：

```text
release/mac/低画质版/赛博书房-2026-11-10-低画质版.app
release/mac/低画质版/赛博书房-2026-11-10-低画质版.zip
```

### macOS 签名与图标

脚本默认使用本地 ad-hoc 签名。从网络下载的应用可能被 Gatekeeper 拦截。已安装 Developer ID Application 证书的开发者可以指定签名身份：

```bash
MAC_CODESIGN_IDENTITY="Developer ID Application: 你的公司名 (TEAMID)" pnpm package:mac
```

也可以把 `assets/icons/app.icns` 放进项目后再打包，脚本会自动替换应用图标。

### 单独导出场景资源

在 macOS 上配置好完整版场景包后，在项目根目录运行：

```bash
node scripts/packaging/package-scenes.mjs
```

脚本会将低画质版和完整版的场景目录及 ZIP 写入 `场景发布包/日期/`。这些 ZIP 只包含场景资源，可作为 GitHub Release 附件单独分发。
