# Hermes Trace

Hermes Agent 观测台 - 实时查看 Hermes 会话详情。

这是一个基于 Node.js (Express + WebSocket) 构建的本地可视化工具，用于实时监控和查看 Hermes Agent 在 `~/.hermes/sessions` 目录下生成的对话追踪（Trace）日志。

## 功能特性

- 🚀 **实时更新**：通过 WebSocket 实时监听日志文件变化，自动更新前端界面。
- 📝 **Markdown 渲染**：支持 Markdown 格式的对话内容渲染。
- 💻 **代码高亮**：使用 highlight.js 对代码块和工具调用/返回的 JSON 进行高亮。
- 🖼️ **图片预览**：支持解析并显示 Base64 格式和 URL 格式的图片。
- 📂 **折叠面板**：支持折叠/展开对话轮次、System Prompt、工具列表等，便于长篇内容的阅读。
- 🎯 **智能滚动**：接收到新消息时，仅在用户处于页面底部时自动滚动，不打断历史阅读体验。

## 安装与运行

1. 克隆项目并安装依赖：

```bash
npm install
```

2. 启动服务：

```bash
npm start
```
> 或者使用开发模式（监听文件修改）：
> `npm run dev`

3. 访问观测台：

打开浏览器并访问 [http://localhost:3883](http://localhost:3883) 
*(默认端口为 3883，可通过 `HERMES_TRACE_PORT` 环境变量自定义)。*

## 项目结构

- [`src/server.js`](src/server.js): Express 服务器和 WebSocket 服务，提供 API 并广播文件变化。
- [`src/sessions.js`](src/sessions.js): 负责读取和监听 `~/.hermes/sessions` 目录下的会话日志文件。
- [`public/index.html`](public/index.html): 前端界面视图，负责展示和所有的交互逻辑。

## License

[MIT](LICENSE)