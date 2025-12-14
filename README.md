# 框选即整理 - 飞书框选助手

> 解决"碎片化信息→结构化表格"的低效问题，通过「全局框选采集+AI智能整理+表格一键同步」，将3步操作压缩为1步。

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-lightgrey.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)

## ✨ 功能特性

### 🎯 全局框选采集
- **快捷键唤醒**：支持自定义快捷键（默认 `Ctrl+Shift+K`），在任意应用中快速启动
- **悬浮按钮**：桌面悬浮按钮，点击即可开始框选
- **智能识别**：支持纯文字和图片内容的 OCR 识别

### 🤖 AI 智能整理
- **字段提取**：自动提取任务名称、提出人、截止时间、优先级等关键信息
- **智能分类**：根据内容自动判断优先级（P1/P2/P3）
- **来源标记**：自动记录信息来源和采集时间

### 📊 表格同步
- **一键同步**：提取的信息一键同步到飞书多维表格
- **字段映射**：自动匹配表格列名，支持自定义字段
- **失败重试**：同步失败自动重试，支持本地缓存

## 🚀 快速开始

### 环境要求

- Node.js 18+
- npm 或 yarn

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

### 构建应用

```bash
# Windows
npm run package:win

# macOS
npm run package:mac
```

## 📖 使用指南

### 1. 配置飞书应用

1. 登录 [飞书开放平台](https://open.feishu.cn)
2. 创建企业自建应用
3. 添加「多维表格」相关权限：
   - `bitable:app` - 查看、评论、编辑和管理多维表格
   - `bitable:app:readonly` - 获取多维表格元数据
4. 发布应用并获取 App ID 和 App Secret

### 2. 配置插件

1. 打开插件，进入「表格设置」
2. 填入飞书应用的 App ID 和 App Secret
3. 点击「测试连接」验证配置
4. 输入目标多维表格 ID，选择数据表

### 3. 开始使用

1. 按 `Ctrl+Shift+K` 或点击悬浮按钮
2. 拖动鼠标框选需要整理的内容
3. 查看 AI 提取结果，可手动编辑修改
4. 点击「同步到表格」完成同步

## 🔧 配置说明

### AI 服务配置

支持以下 AI 服务商：

| 服务商 | 说明 |
|--------|------|
| DeepSeek | 推荐，性价比高，中文理解能力强 |
| OpenAI | GPT-3.5/4，功能强大 |
| 自定义 | 支持兼容 OpenAI 格式的 API |

> 不配置 AI API Key 时，将使用本地规则进行基础分析

### 字段说明

默认提取字段：

| 字段 | 说明 |
|------|------|
| 任务名称 | 任务/需求的简要标题 |
| 需求提出人 | 谁提出的需求 |
| 截止时间 | 任务截止日期 |
| 优先级 | P1(紧急)/P2(重要)/P3(普通) |
| 核心描述 | 任务详细描述 |
| 来源 | 信息来源和采集时间 |

可在「字段管理」中自定义字段。

## 📁 项目结构

```
├── electron/           # Electron 主进程代码
│   └── main.ts        # 主进程入口
├── src/               # 渲染进程代码
│   ├── components/    # React 组件
│   ├── pages/         # 页面组件
│   ├── services/      # 服务层（OCR、AI、飞书API）
│   ├── store/         # 状态管理
│   ├── styles/        # 样式文件
│   └── layouts/       # 布局组件
├── public/            # 静态资源
└── package.json
```

## 🛠 技术栈

- **框架**: Electron + React 18 + TypeScript
- **UI**: Ant Design + Tailwind CSS + Framer Motion
- **状态管理**: Zustand
- **OCR**: Tesseract.js
- **构建**: Vite + electron-builder

## 📝 更新日志

### v1.0.0 (2024-12)
- 🎉 首个正式版本发布
- ✨ 支持全局快捷键框选
- ✨ 集成 OCR 文字识别
- ✨ 支持 AI 智能内容分析
- ✨ 支持飞书多维表格同步
- ✨ 历史记录管理

## 🤝 贡献指南

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT License © 2024

