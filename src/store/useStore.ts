import { create } from 'zustand';

const { ipcRenderer } = window.require('electron');

export interface Field {
  id: string;
  name: string;
  key: string;
  required: boolean;
}

export interface FeishuConfig {
  appId: string;
  appSecret: string;
  tableId: string;
  viewId: string;
}

// HistoryItem 支持动态字段
export interface HistoryItem {
  id: string;
  taskName: string;
  requester: string;
  deadline: string;
  priority: 'P1' | 'P2' | 'P3';
  description: string;
  source: string;
  capturedImage: string;
  rawText: string;
  createdAt: string;
  syncStatus: 'success' | 'failed' | 'draft';
  errorMessage?: string;
  // 支持动态字段
  [key: string]: string | undefined;
}

export interface Settings {
  shortcut: string;
  autoStart: boolean;
  showFloatButton: boolean;
  aiApiKey?: string;
  aiProvider?: 'openai' | 'deepseek' | 'custom';
  aiApiUrl?: string;
}

// 默认字段配置
export const DEFAULT_FIELDS: Field[] = [
  { id: '1', name: '任务名称', key: 'taskName', required: true },
  { id: '2', name: '需求提出人', key: 'requester', required: false },
  { id: '3', name: '截止时间', key: 'deadline', required: false },
  { id: '4', name: '优先级', key: 'priority', required: false },
  { id: '5', name: '核心描述', key: 'description', required: false },
];

interface StoreState {
  settings: Settings;
  fields: Field[];
  feishuConfig: FeishuConfig;
  history: HistoryItem[];
  isLoading: boolean;

  // Actions
  loadSettings: () => Promise<void>;
  updateSettings: (settings: Partial<Settings>) => Promise<void>;
  loadFields: () => Promise<void>;
  updateFields: (fields: Field[]) => Promise<void>;
  loadFeishuConfig: () => Promise<void>;
  updateFeishuConfig: (config: Partial<FeishuConfig>) => Promise<void>;
  loadHistory: () => Promise<void>;
  addHistory: (item: HistoryItem) => Promise<void>;
  updateHistory: (id: string, item: Partial<HistoryItem>) => Promise<void>;
  deleteHistory: (id: string) => Promise<void>;
  clearHistory: () => Promise<void>;
}

export const useStore = create<StoreState>((set, get) => ({
  settings: {
    shortcut: 'CommandOrControl+Shift+K',
    autoStart: false,
    showFloatButton: true,
    aiProvider: 'deepseek',
  },
  // 使用默认字段作为初始值
  fields: DEFAULT_FIELDS,
  feishuConfig: {
    appId: '',
    appSecret: '',
    tableId: '',
    viewId: '',
  },
  history: [],
  isLoading: false,

  loadSettings: async () => {
    try {
      const settings = await ipcRenderer.invoke('get-store', 'settings');
      if (settings) {
        set({ settings });
      }
    } catch (error) {
      console.error('加载设置失败:', error);
    }
  },

  updateSettings: async (newSettings) => {
    const currentSettings = get().settings;
    const updatedSettings = { ...currentSettings, ...newSettings };
    
    await ipcRenderer.invoke('set-store', 'settings', updatedSettings);
    set({ settings: updatedSettings });

    // 更新快捷键
    if (newSettings.shortcut) {
      ipcRenderer.send('update-shortcut', newSettings.shortcut);
    }

    // 更新悬浮按钮显示
    if (newSettings.showFloatButton !== undefined) {
      ipcRenderer.send('toggle-float-window', newSettings.showFloatButton);
    }
  },

  loadFields: async () => {
    try {
      const fields = await ipcRenderer.invoke('get-store', 'fields');
      if (fields && Array.isArray(fields) && fields.length > 0) {
        set({ fields });
      } else {
        // 如果没有保存过，使用默认字段并保存
        await ipcRenderer.invoke('set-store', 'fields', DEFAULT_FIELDS);
        set({ fields: DEFAULT_FIELDS });
      }
    } catch (error) {
      console.error('加载字段失败:', error);
      set({ fields: DEFAULT_FIELDS });
    }
  },

  updateFields: async (fields) => {
    await ipcRenderer.invoke('set-store', 'fields', fields);
    set({ fields });
  },

  loadFeishuConfig: async () => {
    try {
      const feishuConfig = await ipcRenderer.invoke('get-store', 'feishu');
      if (feishuConfig) {
        set({ feishuConfig });
      }
    } catch (error) {
      console.error('加载飞书配置失败:', error);
    }
  },

  updateFeishuConfig: async (config) => {
    const currentConfig = get().feishuConfig;
    const updatedConfig = { ...currentConfig, ...config };
    
    await ipcRenderer.invoke('set-store', 'feishu', updatedConfig);
    set({ feishuConfig: updatedConfig });
  },

  loadHistory: async () => {
    try {
      const history = await ipcRenderer.invoke('get-store', 'history');
      if (history) {
        set({ history });
      }
    } catch (error) {
      console.error('加载历史记录失败:', error);
    }
  },

  addHistory: async (item) => {
    const currentHistory = get().history;
    const updatedHistory = [item, ...currentHistory];
    
    // 只保留最近1000条记录
    const trimmedHistory = updatedHistory.slice(0, 1000);
    
    await ipcRenderer.invoke('set-store', 'history', trimmedHistory);
    set({ history: trimmedHistory });
  },

  updateHistory: async (id, updates) => {
    const currentHistory = get().history;
    const updatedHistory = currentHistory.map(item => 
      item.id === id ? { ...item, ...updates } : item
    );
    
    await ipcRenderer.invoke('set-store', 'history', updatedHistory);
    set({ history: updatedHistory });
  },

  deleteHistory: async (id) => {
    const currentHistory = get().history;
    const updatedHistory = currentHistory.filter(item => item.id !== id);
    
    await ipcRenderer.invoke('set-store', 'history', updatedHistory);
    set({ history: updatedHistory });
  },

  clearHistory: async () => {
    await ipcRenderer.invoke('set-store', 'history', []);
    set({ history: [] });
  },
}));
