import axios from 'axios';
import CryptoJS from 'crypto-js';

const { ipcRenderer } = window.require('electron');

interface FeishuConfig {
  appId: string;
  appSecret: string;
  tableId: string;
  viewId?: string;
}

interface ExtractedData {
  taskName: string;
  requester: string;
  deadline: string;
  priority: string;
  description: string;
  source: string;
}

// Token 缓存
let accessToken: string | null = null;
let tokenExpireTime: number = 0;

/**
 * 获取飞书 Access Token
 */
async function getAccessToken(config: FeishuConfig): Promise<string> {
  // 检查缓存的 token 是否有效
  if (accessToken && Date.now() < tokenExpireTime) {
    return accessToken;
  }

  if (!config.appId || !config.appSecret) {
    throw new Error('请先配置飞书应用 App ID 和 App Secret');
  }

  try {
    const response = await axios.post(
      'https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal',
      {
        app_id: config.appId,
        app_secret: config.appSecret,
      },
      {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );

    if (response.data.code !== 0) {
      throw new Error(response.data.msg || '获取 Token 失败');
    }

    accessToken = response.data.tenant_access_token;
    // Token 有效期通常是 2 小时，这里设置 1.5 小时后过期
    tokenExpireTime = Date.now() + 90 * 60 * 1000;

    return accessToken!;
  } catch (error: any) {
    console.error('获取飞书 Token 失败:', error);
    throw new Error(error.response?.data?.msg || error.message || '获取飞书授权失败');
  }
}

/**
 * 同步数据到飞书表格
 */
export async function syncToFeishu(
  data: ExtractedData,
  config: FeishuConfig
): Promise<{ recordId: string }> {
  if (!config.tableId) {
    throw new Error('请先配置飞书表格 ID');
  }

  const token = await getAccessToken(config);

  // 构建记录数据
  const fields: Record<string, any> = {
    '任务名称': data.taskName,
    '需求提出人': data.requester,
    '截止时间': data.deadline,
    '优先级': data.priority,
    '核心描述': data.description,
    '来源': data.source,
    '创建时间': new Date().toISOString(),
  };

  try {
    const response = await axios.post(
      `https://open.feishu.cn/open-apis/bitable/v1/apps/${config.tableId}/tables/${config.viewId || 'tblDefault'}/records`,
      {
        fields,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        timeout: 15000,
      }
    );

    if (response.data.code !== 0) {
      throw new Error(response.data.msg || '写入表格失败');
    }

    return {
      recordId: response.data.data.record.record_id,
    };
  } catch (error: any) {
    console.error('同步到飞书失败:', error);
    
    // 处理特定错误
    if (error.response?.status === 403) {
      throw new Error('无权限操作该表格，请检查应用权限配置');
    }
    if (error.response?.status === 404) {
      throw new Error('表格不存在，请检查表格 ID 配置');
    }
    
    throw new Error(error.response?.data?.msg || error.message || '同步失败，请检查网络连接');
  }
}

/**
 * 批量同步数据到飞书表格
 */
export async function batchSyncToFeishu(
  dataList: ExtractedData[],
  config: FeishuConfig
): Promise<{ successCount: number; failedCount: number }> {
  if (!config.tableId) {
    throw new Error('请先配置飞书表格 ID');
  }

  const token = await getAccessToken(config);
  
  const records = dataList.map(data => ({
    fields: {
      '任务名称': data.taskName,
      '需求提出人': data.requester,
      '截止时间': data.deadline,
      '优先级': data.priority,
      '核心描述': data.description,
      '来源': data.source,
      '创建时间': new Date().toISOString(),
    },
  }));

  try {
    const response = await axios.post(
      `https://open.feishu.cn/open-apis/bitable/v1/apps/${config.tableId}/tables/${config.viewId || 'tblDefault'}/records/batch_create`,
      {
        records,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        timeout: 30000,
      }
    );

    if (response.data.code !== 0) {
      throw new Error(response.data.msg || '批量写入失败');
    }

    return {
      successCount: response.data.data.records?.length || 0,
      failedCount: dataList.length - (response.data.data.records?.length || 0),
    };
  } catch (error: any) {
    console.error('批量同步失败:', error);
    throw new Error(error.response?.data?.msg || error.message || '批量同步失败');
  }
}

/**
 * 获取飞书表格的字段列表
 */
export async function getTableFields(config: FeishuConfig): Promise<Array<{ name: string; type: string }>> {
  if (!config.tableId) {
    throw new Error('请先配置飞书表格 ID');
  }

  const token = await getAccessToken(config);

  try {
    const response = await axios.get(
      `https://open.feishu.cn/open-apis/bitable/v1/apps/${config.tableId}/tables/${config.viewId || 'tblDefault'}/fields`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        timeout: 10000,
      }
    );

    if (response.data.code !== 0) {
      throw new Error(response.data.msg || '获取字段失败');
    }

    return response.data.data.items.map((field: any) => ({
      name: field.field_name,
      type: field.type,
    }));
  } catch (error: any) {
    console.error('获取表格字段失败:', error);
    throw new Error(error.response?.data?.msg || error.message || '获取表格字段失败');
  }
}

/**
 * 测试飞书连接
 */
export async function testFeishuConnection(config: FeishuConfig): Promise<boolean> {
  try {
    await getAccessToken(config);
    return true;
  } catch (error) {
    throw error;
  }
}

/**
 * 获取飞书表格列表
 */
export async function getTableList(config: FeishuConfig): Promise<Array<{ id: string; name: string }>> {
  const token = await getAccessToken(config);

  try {
    const response = await axios.get(
      `https://open.feishu.cn/open-apis/bitable/v1/apps/${config.tableId}/tables`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        timeout: 10000,
      }
    );

    if (response.data.code !== 0) {
      throw new Error(response.data.msg || '获取表格列表失败');
    }

    return response.data.data.items.map((table: any) => ({
      id: table.table_id,
      name: table.name,
    }));
  } catch (error: any) {
    console.error('获取表格列表失败:', error);
    throw new Error(error.response?.data?.msg || error.message || '获取表格列表失败');
  }
}

/**
 * 清除 Token 缓存
 */
export function clearTokenCache() {
  accessToken = null;
  tokenExpireTime = 0;
}

