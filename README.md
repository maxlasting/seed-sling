# 种子突击队 · Seed Sling

拉动弹弓，发射种子击倒巡逻机。游戏有六个章节、120 关，进度保存在本机。

## 网页版

使用 Node.js 22.12 或更新版本。

```sh
npm ci
npm run dev
```

打开 `http://localhost:8080`。生产构建使用 `npm run build`，启动构建结果使用 `npm start`。

## iPhone 与 iPad

需要 macOS、Xcode 26 或更新版本，以及运行 iOS 或 iPadOS 16 或更新版本的设备。

```sh
npm ci
npm run ios:open
```

1. 连接设备，确认信任并开启「开发者模式」。
2. 在 Xcode 的「Signing & Capabilities」选择自己的 Team。个人 Apple 账号可使用 Personal Team。
3. 在 Xcode 选中设备，按 `⌘R` 安装。游戏支持离线运行，横屏游玩。

修改游戏后，运行 `npm run ios:sync` 更新 iOS 工程中的网页资源。

## 源码

- `game/` 是网页和 iOS 共用的游戏、关卡、渲染及音效。
- `app/` 是网页入口。
- `standalone/` 是离线 App 的网页入口。
- `ios/` 是 Xcode 工程。
