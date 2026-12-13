# 赛博书房架构与维护入口

[返回项目首页](../README.md) · [视觉规范](../DESIGN.md) · [操作约定](../UX-CONTRACT.md)

## 从房间打开一部电影

1. [场景绑定](../src/scenes/featureBindings.js)把房间物件映射到功能 ID。应用外壳 [App.jsx](../src/App.jsx) 组装场景和面板，[导航](../src/ui/useStudyNavigation.js)负责打开目标和记录返回位置。
2. 电影模块用 [definition.js](../src/features/movies/definition.js) 声明实体、读取方法和检索字段，用 [view.jsx](../src/features/movies/view.jsx) 指定面板和编辑器。新增内容功能时在 [definitions.js](../src/features/definitions.js) 登记，[views.js](../src/features/views.js) 自动发现各目录的视图。
3. [实体目录](../src/entities/catalog.js)从功能区汇总记录。影片在收藏、搜索和知识库中使用同一个实体标识，编辑时写回原记录。
4. [检索范围](../src/search/useSearchScope.jsx)保存当前页面的条件。[当前结果](../src/results/useResultSource.js)登记完整命中集合，供[结果应用](../src/resultApplications/)生成快照、地图或关系图。单页需要特殊取值时，在该页声明。
5. 新增浏览方式后，从功能区、全局搜索和知识库分别打开同一部影片，检查定位、编辑保存和返回时的筛选条件。

## 按修改目标找代码

| 目标 | 从这里开始 |
| --- | --- |
| 内容页与编辑表单 | [功能区](../src/features/)按业务组织。[ui.jsx](../src/features/ui.jsx) 提供面板和表单骨架 |
| 书房设置、使用手册、宠物与植物 | [settings](../src/features/settings/) · [manual](../src/features/manual/) · [life](../src/features/life/) |
| 工具栏、命令和编辑侧栏 | [CommandToolbar](../src/ui/CommandToolbar.jsx) · [ContentCommands](../src/ui/ContentCommands.jsx) · [EditSurface](../src/ui/EditSurface.jsx) |
| 图片输入、裁切与媒体链接 | [共用媒体组件](../src/ui/media/) |
| AI 对话、员工和用量 | [前端工作区](../src/features/ai/) · [桌面服务](../electron/ai/) |
| 文件导入与本地书库 | [阅读界面](../src/features/library/) · [文件读写与转换](../electron/books/) |
| 系统能力 | [preload.cjs](../electron/preload.cjs) 暴露接口，[main.cjs](../electron/main.cjs) 注册桌面服务。音乐和地球仪分别在 [music](../electron/music/) 和 [globe](../electron/globe/) |
| 数据与字段 | [页面数据读写](../src/data/) · [跨端共用规则](../shared/) |

## 构建与验证

从项目根目录运行命令。先按[场景包指南](../场景包/README.md)准备资源，构建和低画质打包测试都会读取当前场景。

| 任务 | 入口 |
| --- | --- |
| 本地开发与前端构建 | `pnpm dev` 启动 [开发脚本](../scripts/dev.mjs)。`pnpm build` 使用 [Vite 配置](../vite.config.js) |
| 场景与地理资源 | [scenes](../scripts/scenes/) 读取场景和处理模型，[geography](../scripts/geography/) 处理离线地理数据 |
| 打包和可选组件 | [packaging](../scripts/packaging/) 生成 macOS 应用和场景包，[setup](../scripts/setup/) 安装可选播放组件 |
| 数据和模块测试 | `pnpm test` 由 [test.mjs](../scripts/test.mjs) 收集源码旁的测试、[跨模块测试](../tests/)和[脚本测试](../scripts/tests/) |
| 界面回归 | `pnpm test:ui` 通过 [test-ui.mjs](../scripts/test-ui.mjs) 运行选定的[验收脚本](../scripts/verify/)，测试页面在 [tests/ui](../tests/ui/) |

书房向导的[操作索引](../src/features/ai/guide/catalog.json)由[构建插件](../scripts/guide/guide-evidence.mjs)读取。移动源文件时同步修改索引路径。带 `ranges` 的条目按行号引用代码，修改后要核对选中内容，再更新源文件的 SHA-256，运行 `pnpm test` 和 `pnpm build` 验证。
