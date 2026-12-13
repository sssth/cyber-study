# 赛博书房

赛博书房是一款用 Electron、React 和 Three.js 构建的 3D 桌面应用。你可以从书架打开一本书，把摘录和批注存进个人知识库，再从知识库跳回原文。也可以在唱片机上播放音乐、记录观影感受，或在地球仪上按地点回看照片。

[快速开始](#快速开始) · [场景包安装指南](场景包/README.md) · [目录与架构](#目录与架构) · [开发与测试](#开发与测试) · [打包与发布](#打包与发布)

**设计稿 v2**　[在线阅读](docs/design/README.md) · [下载原版 PDF（24 页，1.7 MB）](docs/design/赛博书房设计稿-v2.pdf?raw=true)

## 快速开始

**首次运行需要源码和一个场景包。** 如果只下载了 GitHub 源码，还需要单独下载房间模型和声音。

1. 准备 Node.js（建议 24 LTS）和 pnpm（[项目配置](package.json)指定 11.25.0）。
2. 从 [GitHub Releases](https://github.com/sssth/cyber-study/releases/tag/scene-pack-loft-v0.2-v2) 下载低画质版或完整版。初次体验可选 `Loft-v0.2-low.zip`。
3. 将解压后直接包含 `scene.json` 的文件夹放入 `场景包/`，并把 [scene.config.json](scene.config.json) 的 `sceneFolder` 改为对应路径。参见[目录示例](场景包/README.md#放置文件)。
4. 在项目根目录打开终端，安装依赖并启动应用。

```bash
pnpm install
pnpm dev
```

之后可以直接运行 `pnpm dev`，也可以在 macOS 双击 `启动赛博书房.command`，在 Windows 双击 `启动赛博书房.bat`。

进入房间后，打开右上角「互动菜单」选择「书库」，即可试读示例书。即使当前房间没有对应的物件，也可以从菜单进入各功能区。

## 在书房里可以做什么

| 区域/物件 | 功能 |
| --- | --- |
| 书架＋阅读器 | 支持示例书、Markdown／TXT／EPUB／PDF 导入、进度、划线、批注、来源定位与专注阅读 |
| 知识库＋创作台 | 摘录自动归书，支持检索、标签、来源回跳、项目写作和 Markdown 导出 |
| 唱片机 | QQ 音乐和网易云扫码、个人歌单导入、应用内点播、进度拖动、切歌与后台播放 |
| 影碟机＋屏幕 | 电影收藏、状态、评分、观影记录与合法来源外链 |
| 日记本 | 文字/心情/照片本地保存，按需生成每日活动汇总 |
| Memo板 | To-do、便签、图片固定与拖拽排列 |
| 地球仪 | 照片按地点/日期归档，旋转查看记忆点 |
| 打字机 | 经典片段、逐字输入、禁粘贴、书法排版与作品保存 |
| 宠物 | 猫咪动画、抚摸互动、心情与亲密度本地保存 |
| 植物 | 专注时长促进生长，支持浇水、季节切换与状态保存 |
| 水晶球 | 配置模型并与 AI 对话 |
| 当前搜索结果 | 按内容类型生成 Markdown 快照、查看地图或关系图 |

在 Loft 场景中，拖动鼠标转头，`WASD` 移动，`Q/E` 升降，数字键 `1–7` 切换机位，`L` 切换日夜。在「房间控制」里可以开关灯光和环境音，夜间还可以切换窗外雨景。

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
| [快照保存/](快照保存/) | 开发版快照输出目录，Git 只跟踪占位文件 `.gitkeep` |
| [scripts/](scripts/) | 启动、构建、资源处理和专项验收脚本 |
| [tests/](tests/) | 跨模块和界面测试，局部测试与源码放在一起 |

## 开发与测试

如果你从 GitHub 下载源码，[AGENTS.md](AGENTS.md) 提到的内部手册和架构图不随仓库分发。可以直接从下方的代码入口和电影模块示例开始。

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

页面通过 `useResultSource` 提供完整命中集合 `matches`，并用 `scopeId` 指明查询来源。日记阅读页快照包含全部筛选结果，写作页快照保存当前草稿。音乐页跨歌单统计命中数，当前结果只包含所选歌单中展示的曲目。新结果应用调用 `currentResultInput(应用ID)` 读取当前结果。带全局命令的应用可在 `src/resultApplications/ResultApplications.jsx` 登记。查询默认走现有关键词策略，也可以向 `queryEntities` 提供自己的匹配规则。

功能面板使用稳定的 `scopeId` 保存视图状态。新建和编辑分别声明 `ActionWorkspace` 的 `kind`，共用操作通过 `src/ui/commands.js` 定义的命令触发。书籍正文位置、音频进度和草稿仍由各功能区各自保存。

## 阅读与导入

在「互动菜单」选择「书库」即可进入阅读书库。应用首次初始化示例时加入五本可删除的示例书：

- 《论语》
- 《呼兰河传》
- 《The Skeptical Chymist》
- 《The Prince》
- 《Oliver Twist》

阅读功能：

- 打开内置示例书
- 「导入文件」支持单选或多选，「导入文件夹」会递归导入子文件夹。支持 Markdown、TXT、EPUB、PDF。
- 每本书的原件和转换后的 `book.md` 保存在应用数据的 `books` 目录。文字版 PDF 使用 PyMuPDF 和 PyMuPDF4LLM 转成 Markdown，保留可识别的章节。阅读器可按目录跳转，全文检索显示章节路径。扫描件会提示没有可提取的文字。
- 选中同一段落内的文字并保存摘录，阅读器会把下划线写入书稿的 `<u>…</u>` 标记，同时把摘录、批注和标签保存到知识库。
- 继续上次阅读
- 自动保存阅读进度
- 调整字号和行距
- 返回赛博书房场景

示例素材位于 `assets/default-samples/`。书名、封面与书架摆放随应用一起分发。

### PDF 转换组件

源码运行时，使用 Python 3.10 或更高版本和 pip，在项目根目录安装[转换依赖](electron/books/pdf-requirements.txt)。Windows 可将 `python3` 换成 `py`。

```bash
python3 -m pip install -r electron/books/pdf-requirements.txt --target .user-data/pdf-text-deps
```

打包版请将安装目标改为应用用户数据目录下的 `pdf-text-deps`。

## 唱片机在线音乐

在桌面版打开「互动菜单 → 唱片机」，选择 QQ 音乐或网易云音乐，扫码后选择个人歌单并点「导入唱片架」。用唱片架上方的下拉菜单切换歌单。曲目会先显示在列表里，缓存完成后即可播放。未能缓存的曲目会在导入结束后移出列表，并在导入结果中列出原因。重新导入同一个平台的同一张歌单会复用已有缓存。

QQ 音乐连接使用 [Simple Music v2.7.0](https://github.com/Yyyangshenghao/simple-music/tree/v2.7.0) 的部分模块。网易云使用与 [YesPlayMusic](https://github.com/qier222/YesPlayMusic) 相同的 NeteaseCloudMusicApi。上游来源和许可证见 [NOTICE](electron/music/simple-music/NOTICE.md)。

### 音乐服务连接说明

| 服务 | 前提条件 | 常见问题 |
|------|---------|---------|
| QQ 音乐 | 无额外步骤，扫码即用 | 基本无 |
| 网易云音乐 | 设备网络需能**直连** music.163.com（中国大陆网络环境） | 若开启了 VPN / 代理，或在中国大陆以外的网络环境，网易云接口可能被拒绝连接——请关闭代理后重试；仍失败时可把 `NeteaseCloudMusicApi` 更新到最新版（社区维护活跃，新版本通常带最新反爬适配） |
| Spotify（可选） | 首次使用前需安装播放组件：运行 `python3 scripts/setup/install-spotify-player.py`（自动从 ghcr.io 下载 go-librespot 0.10.7）；需 Spotify Premium 账号扫码 | 报「未找到 Spotify 播放组件」即说明尚未安装；安装后重启应用 |

网易云登录二维码正常时是标准 PNG 图片；若长时间显示不出，先检查网络能否打开 `music.163.com`。

## 水晶聊天（AI 对话，可选）

在水晶球左上角菜单打开「AI 参数配置」，填写厂商密钥、维护可用模型，并为每位员工选择模型。开发版根目录的 `ai-settings.json` 保存 `providers` 和 `availableModels`，格式见 [配置示例](./ai-settings.example.json)。员工名单及其模型保存在功能区的 `src/features/ai/team.json`，安装版保存在用户数据目录的 `ai/team.json`。首次启动会根据[员工模板](./src/features/ai/team.example.json)创建名单，并接续旧配置中的模型选择。全新配置下，五名员工均使用 `deepseek-flash`。该 API ID 目前对应 DeepSeek V4.1 Flash，支持图片输入。图片裁切需要可读图的模型，切换到其他模型前请确认其视觉能力。

模型参考来自各厂商的 API 文档，可据此核对后续版本。[Claude](https://platform.claude.com/docs/en/about-claude/models/overview) · [OpenAI](https://developers.openai.com/api/docs/models) · [Gemini](https://ai.google.dev/gemini-api/docs/models) · [DeepSeek](https://api-docs.deepseek.com/api/list-models/) · [智谱](https://docs.bigmodel.cn/llms.txt) · [Kimi](https://platform.kimi.com/docs/models)

## 打包与发布

### 打包成 macOS App

在 macOS 上执行：

```bash
pnpm package:mac
```

脚本会自动构建项目，并生成带当日日期的独立应用与可传输 ZIP：

```text
release/mac/赛博书房-2026-11-10.app
release/mac/赛博书房-2026-11-10.zip
```

日期由打包当天自动生成。建议把带日期的 `赛博书房-日期.zip` 发给其他用户；微信等工具通常不能直接发送 `.app` 文件夹。

当前包使用本地 ad-hoc 签名，适合自己电脑运行或可信用户之间分发。如果要分发给别人并减少 Gatekeeper 提示，需要在 Apple Developer 环境中用正式证书签名：

```bash
MAC_CODESIGN_IDENTITY="Developer ID Application: 你的公司名 (TEAMID)" pnpm package:mac
```

也可以把 `assets/icons/app.icns` 放进项目后再打包，脚本会自动替换应用图标。

### 选择画质

`pnpm package:mac` 和 `打包赛博书房.command` 默认打包低画质资源。缺少低画质版本的模型沿用原模型，源场景保持不变。要保留三档画质，请先配置完整版场景，再运行 `pnpm package:mac:full`。

### 单独导出场景资源

在 macOS 上配置好完整场景后，双击 `导出场景资源包.command` 或运行 `node scripts/packaging/package-scenes.mjs`。脚本将两个版本的场景目录和 ZIP 写入 `场景发布包/日期/`。压缩包仅包含场景资源，可作为 GitHub Release 附件单独分发。应用安装包保存在 `release/mac/`。
