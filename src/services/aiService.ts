import axios from 'axios';

const { ipcRenderer } = window.require('electron');

interface AnalyzedContent {
  taskName: string;
  requester: string;
  deadline: string;
  priority: 'P1' | 'P2' | 'P3';
  description: string;
  [key: string]: string; // 支持动态字段
}

interface AIConfig {
  provider: 'openai' | 'deepseek' | 'custom';
  apiKey: string;
  apiUrl?: string;
}

/**
 * 获取 AI 配置
 */
async function getAIConfig(): Promise<AIConfig> {
  const settings = await ipcRenderer.invoke('get-store', 'settings');
  return {
    provider: settings?.aiProvider || 'deepseek',
    apiKey: settings?.aiApiKey || '',
    apiUrl: settings?.aiApiUrl || '',
  };
}

/**
 * 使用 AI 分析文本内容并提取结构化信息
 * @param text - 需要分析的文本
 * @param imageData - (可选) 图片 Base64 数据
 * @returns 提取的结构化数据
 */
export async function analyzeContent(text: string, imageData?: string): Promise<AnalyzedContent> {
  const config = await getAIConfig();

  console.log('========== AI 分析开始 ==========');
  console.log('AI 配置:', { provider: config.provider, hasApiKey: !!config.apiKey, apiKeyLength: config.apiKey?.length });

  // 如果没有配置 API Key，使用本地规则提取
  if (!config.apiKey) {
    console.log('❌ 未配置 AI API Key，使用本地规则分析');
    console.log('请在设置页面配置 API Key！');
    return localAnalyze(text);
  }

  try {
    console.log('✅ 检测到 API Key，使用 AI 分析内容');
    console.log('文本长度:', text.length, '字符');
    const result = await callAI(text, config, imageData);
    console.log('✅ AI 分析成功:', result);
    return result;
  } catch (error: any) {
    console.error('❌ AI 分析失败:', error.message || error);
    console.log('回退到本地规则分析');
    return localAnalyze(text);
  }
}

/**
 * 调用 AI API
 */
async function callAI(text: string, config: AIConfig, imageData?: string): Promise<AnalyzedContent> {
  const systemPrompt = `你是一个专业的任务信息提取助手。请从用户提供的文本中提取以下信息，并以 JSON 格式返回。

要求：
1. taskName（任务名称）：根据内容生成简洁明了的任务标题，不超过20个字。如果内容中有明确的任务名称就直接提取，没有则根据核心内容总结生成。
2. requester（需求提出人）：谁提出的这个需求/任务，如果无法判断则留空。
3. deadline（截止时间）：任务的截止日期或时间要求，如果没有则留空。
4. priority（优先级）：根据内容判断优先级
   - P1：包含"紧急"、"立刻"、"马上"、"尽快处理"、"ASAP"等词汇
   - P2：包含"本周"、"尽快"、"重要"、"优先"等词汇
   - P3：其他普通任务
5. description（描述）：整理并总结任务的核心内容，使其清晰易读。

请直接返回 JSON 对象，不要包含 \`\`\`json 等 markdown 标记：
{"taskName": "", "requester": "", "deadline": "", "priority": "P3", "description": ""}`;

  let apiUrl = '';
  let headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  let model = '';

  if (config.provider === 'openai') {
    apiUrl = 'https://api.openai.com/v1/chat/completions';
    headers['Authorization'] = `Bearer ${config.apiKey}`;
    model = imageData ? 'gpt-4o' : 'gpt-4o-mini';
  } else if (config.provider === 'deepseek') {
    // DeepSeek API - 兼容 OpenAI 格式
    // 参考: https://api-docs.deepseek.com/zh-cn/
    apiUrl = 'https://api.deepseek.com/chat/completions';
    headers['Authorization'] = `Bearer ${config.apiKey}`;
    model = 'deepseek-chat'; // DeepSeek-V3.2
  } else if (config.provider === 'custom' && config.apiUrl) {
    apiUrl = config.apiUrl;
    headers['Authorization'] = `Bearer ${config.apiKey}`;
    model = 'gpt-3.5-turbo';
  }

  if (!apiUrl) {
    throw new Error('未配置 AI 服务地址');
  }

  const messages: any[] = [
    { role: 'system', content: systemPrompt },
  ];

  // OpenAI Vision 支持（DeepSeek 目前不支持图片输入）
  if (config.provider === 'openai' && imageData) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: text || '请分析这张图片中的任务信息' },
        {
          type: 'image_url',
          image_url: { url: imageData },
        },
      ],
    });
  } else {
    messages.push({ role: 'user', content: text });
  }

  console.log('调用 AI API:', apiUrl, 'model:', model);

  const response = await axios.post(apiUrl, {
    model: model,
    messages: messages,
    temperature: 0.3,
    max_tokens: 1000,
  }, { headers, timeout: 60000 });

  const content = response.data.choices[0]?.message?.content || '';
  console.log('AI 返回内容:', content);
  
  // 尝试解析 JSON
  try {
    // 提取 JSON 部分（处理可能的 markdown 包裹）
    let jsonStr = content;
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      jsonStr = jsonMatch[0];
    }
    
    const parsed = JSON.parse(jsonStr);
    return {
      taskName: parsed.taskName || '未命名任务',
      requester: parsed.requester || '',
      deadline: parsed.deadline || '',
      priority: ['P1', 'P2', 'P3'].includes(parsed.priority) ? parsed.priority : 'P3',
      description: parsed.description || text,
    };
  } catch (e) {
    console.error('解析 AI 返回内容失败:', e, '原始内容:', content);
    // 如果解析失败，尝试从文本中提取
    return {
      taskName: '未命名任务',
      requester: '',
      deadline: '',
      priority: 'P3',
      description: content || text,
    };
  }
}

/**
 * 本地规则分析（无需 AI）
 */
function localAnalyze(text: string): AnalyzedContent {
  const lines = text.split('\n').filter(line => line.trim());
  
  // 提取任务名称（取第一行或最重要的内容）
  let taskName = lines[0] || text.substring(0, 50);
  // 清理任务名称中的乱码和特殊字符
  taskName = taskName.replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s\-_：:]/g, '').trim();
  if (taskName.length > 30) {
    taskName = taskName.substring(0, 27) + '...';
  }
  if (!taskName) {
    taskName = '未命名任务';
  }

  // 提取提出人
  let requester = '';
  const requesterPatterns = [
    /(?:来自|from|提出人|发送人|by)[：:\s]*([^\n,，。]+)/i,
    /([^\n]+?)(?:说|提出|要求|需要)/,
    /@(\w+)/,
  ];
  for (const pattern of requesterPatterns) {
    const match = text.match(pattern);
    if (match) {
      requester = match[1].trim();
      break;
    }
  }

  // 提取截止时间
  let deadline = '';
  const deadlinePatterns = [
    /(?:截止|deadline|ddl|完成时间|到期)[：:\s]*([^\n,，。]+)/i,
    /(?:本周|下周|明天|后天|今天|月底|月初|\d{1,2}月\d{1,2}日|\d{4}[-/]\d{1,2}[-/]\d{1,2})/,
    /(\d{1,2}[:.]\d{2})/,
  ];
  for (const pattern of deadlinePatterns) {
    const match = text.match(pattern);
    if (match) {
      deadline = match[1] || match[0];
      break;
    }
  }

  // 判断优先级
  let priority: 'P1' | 'P2' | 'P3' = 'P3';
  const p1Keywords = ['紧急', '立刻', '马上', '尽快处理', 'urgent', 'asap', '火急'];
  const p2Keywords = ['重要', '本周', '尽快', '优先', 'important'];

  const lowerText = text.toLowerCase();
  if (p1Keywords.some(kw => lowerText.includes(kw.toLowerCase()))) {
    priority = 'P1';
  } else if (p2Keywords.some(kw => lowerText.includes(kw.toLowerCase()))) {
    priority = 'P2';
  }

  // 清理描述文本
  let description = text
    .replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s\-_：:，。！？、；""''（）\[\]【】@#￥%…&*(),.!?;:"'\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    taskName,
    requester,
    deadline,
    priority,
    description: description || text,
  };
}

/**
 * 测试 AI 连接
 */
export async function testAIConnection(): Promise<boolean> {
  const config = await getAIConfig();
  
  if (!config.apiKey) {
    throw new Error('请先配置 API Key');
  }

  try {
    await callAI('测试连接，请返回 {"taskName": "测试", "requester": "", "deadline": "", "priority": "P3", "description": "测试成功"}', config);
    return true;
  } catch (error: any) {
    throw new Error(error.response?.data?.error?.message || error.message || 'AI 连接失败');
  }
}
