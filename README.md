# Arena Survivor / 竞技场幸存者

## 项目定位

一个纯前端、可本地直接试玩的网页生存射击游戏原型，用来测试助手/模型在以下维度上的开发能力：

- 快速搭建可玩原型
- 迭代玩法与数值
- UI / HUD / 信息设计
- 节奏设计与关卡结构
- 调试与回滚能力

技术栈：
- HTML
- CSS
- JavaScript
- Canvas 2D
- 无后端

当前项目根目录：
- `/Users/apple/.openclaw/workspace/games/arena-survivor`

---

## 当前稳定基线

**当前推荐基线版本：`249ddaf` 对应内容，已由 `a0ea94b` 回滚恢复。**

当前稳定可玩特性：
- WASD 移动
- 鼠标瞄准
- 鼠标左键冲刺
- 自动射击
- 普通敌人 / 高速敌人 / 重装敌人
- 中段小 Boss 奖励节点
- XP / 升级三选一
- HUD
- 设置面板
- 暂停
- 升级记录
- 本地最高分

---

## 当前文件结构

```text
games/arena-survivor/
├── assets/
├── docs/
│   ├── DEVLOG-2026-03-26.md
│   └── STRUCTURE.md
├── src/
│   ├── main.js
│   └── style.css
├── index.html
└── README.md
```

---

## 运行方式

```bash
cd /Users/apple/.openclaw/workspace/games/arena-survivor
python3 -m http.server 38458
```

打开：

```text
http://127.0.0.1:38458
```

---

## 当前结论

这个项目已经证明：
- 原型能力没问题
- 玩法迭代能力没问题
- 但复杂状态机重构必须更克制

后续正确路线不是“推倒重来”，而是：

### **从稳定版出发，小步收敛到方案 B。**
