# 🃏 德州扑克 — 多人在线对战系统

一个基于 Web 的多人德州扑克对战系统，支持 **本地局域网** 和 **在线联网** 两种模式。

## ✨ 功能特性

- 🎮 支持 2-10 人同桌
- 🃏 无限注 (No-Limit) 和 有限注 (Fixed-Limit) 两种模式
- 🏠 本地局域网自动发现房间
- 🌐 在线联网（自部署服务器）
- 💬 实时聊天
- ⏱️ 超时自动弃牌
- 🔄 断线重连（60秒保留座位）
- 🏆 完整牌型评估（高牌到皇家同花顺）
- 💰 边池 (Side Pot) 计算

## 🚀 快速开始

### 开发模式

```bash
# 安装依赖
pnpm install

# 构建共享包
pnpm build:shared

# 同时启动前后端开发服务器
pnpm dev
```

- 前端: http://localhost:3000
- 后端: http://localhost:3001

### Docker 部署

```bash
# 构建并启动
docker-compose up -d

# 访问
open http://localhost:3001
```

## 🏠 本地联网

1. 在同一局域网内的一台电脑上启动服务器
2. 其他玩家打开浏览器访问 `http://<服务器IP>:3000`（开发模式）或 `http://<服务器IP>:3001`（Docker 部署）
3. 选择"本地联网"模式，系统会自动发现局域网内的房间
4. 也可以手动输入房间号加入

## 🌐 在线联网

1. 将项目部署到公网服务器
2. 玩家选择"在线联网"模式
3. 输入服务器地址（如 `play.example.com:3001`）
4. 创建或加入房间

## 🎯 游戏规则

### 标准德州扑克流程

1. **发牌** — 每位玩家发 2 张底牌
2. **翻前** (Preflop) — 第一轮下注
3. **翻牌** (Flop) — 发 3 张公共牌，第二轮下注
4. **转牌** (Turn) — 发第 4 张公共牌，第三轮下注
5. **河牌** (River) — 发第 5 张公共牌，最后一轮下注
6. **摊牌** (Showdown) — 比较牌型，最强者赢得底池

### 可执行操作

| 操作 | 说明 |
|------|------|
| 弃牌 (Fold) | 放弃当前手牌 |
| 过牌 (Check) | 不下注（仅当无人加注时可用） |
| 跟注 (Call) | 匹配当前最高下注 |
| 加注 (Raise) | 提高下注金额 |
| 全押 (All-in) | 押上所有筹码 |

## 🏗️ 项目结构

```
poker/
├── packages/
│   ├── shared/     # 共享类型、扑克引擎
│   ├── server/     # Node.js 后端 (Express + Socket.IO)
│   └── client/     # React 前端 (Vite + TailwindCSS)
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## 🔌 Socket.IO 事件

### 客户端 → 服务器

| 事件 | 数据 | 说明 |
|------|------|------|
| `room:create` | `{ nickname, ...config }` | 创建房间 |
| `room:join` | `{ roomId, nickname }` | 加入房间 |
| `room:leave` | - | 离开房间 |
| `game:start` | - | 开始游戏（仅房主） |
| `game:action` | `{ type, amount? }` | 游戏操作 |
| `chat:send` | `string` | 发送聊天 |

### 服务器 → 客户端

| 事件 | 数据 | 说明 |
|------|------|------|
| `game:state` | `ClientGameState` | 游戏状态更新 |
| `room:state` | `RoomInfo` | 房间信息更新 |
| `game:started` | - | 游戏开始 |
| `game:ended` | `winners[]` | 游戏结束 |
| `chat:message` | `ChatMessage` | 聊天消息 |
| `error` | `string` | 错误信息 |

## 📄 License

MIT
