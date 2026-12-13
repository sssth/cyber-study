# 安装与切换场景包

[返回赛博书房](../README.md) · [下载 Loft v0.2 场景包](https://github.com/sssth/cyber-study/releases/tag/scene-pack-loft-v0.2-v2)

应用从 [scene.config.json](../scene.config.json) 读取房间路径，再按房间里的 `scene.json` 加载模型、机位和交互热点。大型资源单独发布，源码里保留的 [display-shelves.json](3D版Loft%20v0.2/display-shelves.json) 供书架布局和测试使用。只看到这一个文件是正常的。

## 选一个压缩包

在上方下载页的 **Assets** 中选择一个 ZIP。GitHub 自动生成的 Source code 只包含源码。

| 文件 | 下载大小 | 适合谁 |
| --- | --- | --- |
| `Loft-v0.2-low.zip` | 约 496 MiB | 第一次体验，或只需要低画质 |
| `Loft-v0.2-full.zip` | 约 2.1 GB | 需要在低、中、高三档画质之间切换 |

两种版本都可以独立运行，默认以低画质启动。

## 放置文件

解压后找到**直接包含 `scene.json` 的文件夹**，把整个文件夹放在本目录。保留原有的 `3D版Loft v0.2/` 即可。以低画质版为例，项目结构如下。

```text
赛博书房/
├── scene.config.json
└── 场景包/
    ├── 3D版Loft v0.2/
    │   └── display-shelves.json
    └── Loft-v0.2-场景包-低画质版/
        ├── scene.json
        ├── models/
        ├── textures/
        └── sounds/
```

## 指定启动场景

打开项目根目录的 [scene.config.json](../scene.config.json)，按实际文件夹名填写相对于项目根目录的路径。

```json
{
  "sceneFolder": "场景包/Loft-v0.2-场景包-低画质版"
}
```

如果解压的是完整版，路径通常为 `场景包/Loft-v0.2-场景包-完整版`。如果当前配置已经指向完整场景，可以直接沿用。

保存后按[快速开始](../README.md#快速开始)启动应用。更换房间时修改同一项并重启。已打包的 macOS 应用需要重新打包才能包含新场景。

## 找不到场景时

从项目根目录打开 `sceneFolder` 指向的文件夹，检查能否直接看到 `scene.json`。如果还要再打开一层文件夹，就把这一层补到路径中。如果只看到 `display-shelves.json`，请改为指向刚解压的文件夹。
