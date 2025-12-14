import { app, BrowserWindow, globalShortcut, ipcMain, screen, desktopCapturer, clipboard, nativeImage, Tray, Menu } from 'electron';
import * as path from 'path';

// 简单的内存存储
const store: Record<string, any> = {
  settings: {
    shortcut: 'CommandOrControl+Shift+K',
    autoStart: false,
    showFloatButton: true,
  },
  feishu: {
    appId: '',
    appSecret: '',
    tableId: '',
    viewId: '',
  },
  history: [],
  fields: [
    { id: '1', name: '任务名称', key: 'taskName', required: true },
    { id: '2', name: '需求提出人', key: 'requester', required: false },
    { id: '3', name: '截止时间', key: 'deadline', required: false },
    { id: '4', name: '优先级', key: 'priority', required: false },
    { id: '5', name: '核心描述', key: 'description', required: false },
    { id: '6', name: '来源', key: 'source', required: false },
  ],
};

// 缓存的屏幕截图
let cachedScreenshot: string | null = null;

let mainWindow: BrowserWindow | null = null;
let floatWindow: BrowserWindow | null = null;
let captureWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

// 开发模式下尝试的端口列表
const DEV_PORTS = [5173, 5174, 5175, 5176, 5177, 5178, 5179, 5180, 5199, 5200, 5888];

async function findDevServerPort(): Promise<number> {
  const http = require('http');
  for (const port of DEV_PORTS) {
    try {
      await new Promise<void>((resolve, reject) => {
        const req = http.get(`http://localhost:${port}`, (res: any) => {
          res.destroy();
          resolve();
        });
        req.on('error', reject);
        req.setTimeout(500, () => { req.destroy(); reject(new Error('timeout')); });
      });
      console.log(`找到开发服务器端口: ${port}`);
      return port;
    } catch {
      // 继续尝试下一个端口
    }
  }
  console.log('未找到开发服务器，使用默认端口 5173');
  return 5173;
}

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    minWidth: 800,
    minHeight: 600,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#ffffff',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false,
    },
  });

  if (isDev) {
    const port = await findDevServerPort();
    mainWindow.loadURL(`http://localhost:${port}`);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.on('close', (event) => {
    event.preventDefault();
    mainWindow?.hide();
  });
}

function createFloatWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  
  floatWindow = new BrowserWindow({
    width: 56,
    height: 56,
    x: width - 80,
    y: Math.floor(height / 2) - 28,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  if (isDev) {
    findDevServerPort().then(port => floatWindow?.loadURL(`http://localhost:${port}/#/float`));
  } else {
    floatWindow.loadFile(path.join(__dirname, '../renderer/index.html'), {
      hash: '/float',
    });
  }

  floatWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  const settings = store.settings;
  if (!settings.showFloatButton) {
    floatWindow.hide();
  }
}

// 先截图，再创建窗口
async function captureScreenFirst(): Promise<string | null> {
  try {
    const primaryDisplay = screen.getPrimaryDisplay();
    const { width, height } = primaryDisplay.size;
    const scaleFactor = primaryDisplay.scaleFactor;
    
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { 
        width: Math.floor(width * scaleFactor), 
        height: Math.floor(height * scaleFactor) 
      },
    });
    
    if (sources.length > 0) {
      return sources[0].thumbnail.toDataURL();
    }
  } catch (error) {
    console.error('截屏失败:', error);
  }
  return null;
}

async function createCaptureWindow() {
  // 先截图
  cachedScreenshot = await captureScreenFirst();
  
  const displays = screen.getAllDisplays();
  let minX = 0, minY = 0, maxX = 0, maxY = 0;
  
  displays.forEach(display => {
    minX = Math.min(minX, display.bounds.x);
    minY = Math.min(minY, display.bounds.y);
    maxX = Math.max(maxX, display.bounds.x + display.bounds.width);
    maxY = Math.max(maxY, display.bounds.y + display.bounds.height);
  });

  captureWindow = new BrowserWindow({
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    fullscreenable: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  if (isDev) {
    findDevServerPort().then(port => captureWindow?.loadURL(`http://localhost:${port}/#/capture`));
  } else {
    captureWindow.loadFile(path.join(__dirname, '../renderer/index.html'), {
      hash: '/capture',
    });
  }

  captureWindow.setVisibleOnAllWorkspaces(true);
  captureWindow.setAlwaysOnTop(true, 'screen-saver');

  // 窗口加载完成后发送截图数据 - 添加延迟确保渲染进程已准备好
  captureWindow.webContents.once('did-finish-load', () => {
    console.log('[Main] 截图窗口加载完成');
    // 延迟发送，确保 React 组件已挂载
    setTimeout(() => {
      if (cachedScreenshot && captureWindow) {
        console.log('[Main] 发送截图数据, 长度:', cachedScreenshot.length);
        captureWindow.webContents.send('screen-captured', cachedScreenshot);
      } else {
        console.log('[Main] 无截图数据或窗口已关闭');
      }
    }, 200);
  });

  captureWindow.on('closed', () => {
    captureWindow = null;
    cachedScreenshot = null;
  });
}

function createTray() {
  try {
    const trayIcon = nativeImage.createFromDataURL(
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAGASURBVFhH7ZY9TsNAEIW9QJwAKOgpKJF8DwoKSgokDkDHBbgAJQ0V16CgouEAdJQcgYaGgoKSDin++82uxYC9P3aUfNJoxruz82a9sR0EQRAEQRAEf4Msy87xeIbHBR5LeKzhcYPHCzz28LiB1BPePzTwOsXjHo8rPI7xOMfjCY9nPF7w2MLrGg8xfhHQKR7XeIzjsYzHKR5PeDzjsYnXFR5ifCEgo/EGXvt4HEk8HuAhjsc7Hm94bON1isdYkwBmfClgFN3gcYjHPB53eOzhsY/HMh5TeJzgsYPXLR5TeJUCFMPNPTwu8ZjF4waPczzGmsQIXut4LOJxjsdIkwBm/Cig0xSPWzyW8JjB4x6PCzz28FjCYxKPYzxGmgTMwHUCOk3gsYXHOB6LeFzjMYXHJB6neIzhNYJHKUD2mPGugMZ8E49pPCbwOMNjFo8JPMbxGMVjuEkAM34X0GkGj0U8hptECdBpEo9RPAZL7zXAjF8EdJrGY7j0TgIgCIIgCIJghCD4AuRWNBp8tAReAAAAAElFTkSuQmCC'
    );
    
    tray = new Tray(trayIcon);
    
    const contextMenu = Menu.buildFromTemplate([
      { label: '打开主界面', click: () => mainWindow?.show() },
      { label: '框选采集', click: () => startCapture() },
      { type: 'separator' },
      { label: '设置', click: () => { mainWindow?.show(); mainWindow?.webContents.send('navigate', '/settings'); } },
      { type: 'separator' },
      { label: '退出', click: () => app.quit() },
    ]);

    tray.setToolTip('框选即整理');
    tray.setContextMenu(contextMenu);
    tray.on('click', () => mainWindow?.show());
  } catch (error) {
    console.error('创建托盘失败:', error);
  }
}

async function startCapture() {
  if (captureWindow) {
    captureWindow.close();
  }
  await createCaptureWindow();
}

function registerShortcuts() {
  const shortcut = store.settings.shortcut || 'CommandOrControl+Shift+K';
  globalShortcut.unregisterAll();

  try {
    const registered = globalShortcut.register(shortcut, () => startCapture());
    console.log(registered ? '快捷键注册成功:' : '快捷键注册失败:', shortcut);
  } catch (error) {
    console.error('快捷键注册异常:', error);
  }
}

// IPC 事件处理
ipcMain.handle('get-store', (_event, key: string) => store[key]);
ipcMain.handle('set-store', (_event, key: string, value: any) => { store[key] = value; return true; });
ipcMain.handle('get-cached-screenshot', () => cachedScreenshot);
ipcMain.handle('get-screen-size', () => screen.getPrimaryDisplay().workAreaSize);

ipcMain.on('start-capture', () => startCapture());
ipcMain.on('cancel-capture', () => { captureWindow?.close(); captureWindow = null; });

ipcMain.on('capture-complete', (_event, imageData: string, bounds: any) => {
  captureWindow?.close();
  captureWindow = null;
  mainWindow?.show();
  mainWindow?.webContents.send('process-capture', imageData, bounds);
});

ipcMain.on('show-main-window', () => mainWindow?.show());
ipcMain.on('hide-main-window', () => mainWindow?.hide());
ipcMain.on('minimize-window', () => mainWindow?.minimize());
ipcMain.on('maximize-window', () => mainWindow?.isMaximized() ? mainWindow.unmaximize() : mainWindow?.maximize());
ipcMain.on('close-window', () => mainWindow?.hide());
ipcMain.on('update-shortcut', (_event, newShortcut: string) => { store.settings.shortcut = newShortcut; registerShortcuts(); });
ipcMain.on('toggle-float-window', (_event, show: boolean) => show ? floatWindow?.show() : floatWindow?.hide());
ipcMain.on('move-float-window', (_event, x: number, y: number) => floatWindow?.setPosition(Math.round(x), Math.round(y)));

ipcMain.handle('read-clipboard-text', () => clipboard.readText());
ipcMain.handle('read-clipboard-image', () => {
  const image = clipboard.readImage();
  return !image.isEmpty() ? image.toDataURL() : null;
});

// 应用启动
app.whenReady().then(async () => {
  await createMainWindow();
  createFloatWindow();
  createTray();
  setTimeout(() => registerShortcuts(), 1000);
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => mainWindow === null ? createMainWindow() : mainWindow.show());
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('before-quit', () => { mainWindow?.destroy(); floatWindow?.destroy(); captureWindow?.destroy(); });
