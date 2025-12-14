import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';
import { testAIConnection } from '../services/aiService';

// 图标组件
const Icons = {
  Keyboard: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M8 16h8" />
    </svg>
  ),
  Eye: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  Robot: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="11" width="18" height="10" rx="2" />
      <circle cx="12" cy="5" r="2" />
      <path d="M12 7v4M8 15h.01M16 15h.01" />
    </svg>
  ),
  Shield: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  ),
  Check: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  Loader: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  ),
};

const shortcutOptions = [
  { value: 'CommandOrControl+Shift+K', label: 'Ctrl+Shift+K' },
  { value: 'CommandOrControl+Shift+S', label: 'Ctrl+Shift+S' },
  { value: 'CommandOrControl+Alt+K', label: 'Ctrl+Alt+K' },
  { value: 'CommandOrControl+Shift+X', label: 'Ctrl+Shift+X' },
  { value: 'F9', label: 'F9' },
  { value: 'F10', label: 'F10' },
];

const aiProviders = [
  { value: 'deepseek', label: 'DeepSeek', desc: '推荐，性价比高' },
  { value: 'openai', label: 'OpenAI GPT', desc: '功能强大' },
  { value: 'custom', label: '自定义 API', desc: '兼容 OpenAI 格式' },
];

const Settings: React.FC = () => {
  const { settings, updateSettings, loadSettings } = useStore();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'success' | 'error' | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const [testErrorMsg, setTestErrorMsg] = useState<string>('');

  const handleTestAI = async () => {
    setTesting(true);
    setTestResult(null);
    setTestErrorMsg('');
    try {
      console.log('开始测试 AI 连接...');
      console.log('当前设置:', { provider: settings.aiProvider, hasKey: !!settings.aiApiKey });
      await testAIConnection();
      setTestResult('success');
      console.log('AI 连接测试成功！');
    } catch (error: any) {
      setTestResult('error');
      const msg = error.message || '连接失败';
      setTestErrorMsg(msg);
      console.error('AI 连接测试失败:', msg);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto' }}>
      {/* 头部 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        style={{ marginBottom: '32px' }}
      >
        <h1 style={{ 
          fontSize: '28px', 
          fontWeight: 700, 
          color: '#1D1D1F',
          marginBottom: '8px',
        }}>
          基础设置
        </h1>
        <p style={{ fontSize: '15px', color: '#86868B' }}>
          配置快捷键、AI服务等基础功能
        </p>
      </motion.div>

      {/* 快捷键设置 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        style={{ 
          background: 'white',
          borderRadius: '16px',
          padding: '24px',
          marginBottom: '16px',
          boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06)',
          border: '1px solid rgba(0, 0, 0, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '24px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
          }}>
            <Icons.Keyboard />
          </div>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1D1D1F' }}>
              快捷键设置
            </h3>
            <p style={{ fontSize: '14px', color: '#86868B' }}>
              设置全局快捷键，在任意界面快速启动框选
            </p>
          </div>
        </div>

        <div>
          <label style={{ fontSize: '13px', fontWeight: 500, color: '#86868B', marginBottom: '12px', display: 'block' }}>
            唤醒快捷键
          </label>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {shortcutOptions.map((opt) => (
              <motion.button
                key={opt.value}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => updateSettings({ shortcut: opt.value })}
                style={{
                  padding: '12px 18px',
                  borderRadius: '10px',
                  border: settings.shortcut === opt.value 
                    ? '2px solid #007AFF' 
                    : '1px solid #E5E5EA',
                  background: settings.shortcut === opt.value 
                    ? 'rgba(0, 122, 255, 0.08)' 
                    : '#F5F5F7',
                  color: settings.shortcut === opt.value 
                    ? '#007AFF' 
                    : '#1D1D1F',
                  fontSize: '14px',
                  fontWeight: 600,
                  fontFamily: 'SF Mono, Consolas, monospace',
                  cursor: 'pointer',
                }}
              >
                {opt.label}
              </motion.button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* 显示设置 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        style={{ 
          background: 'white',
          borderRadius: '16px',
          padding: '24px',
          marginBottom: '16px',
          boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06)',
          border: '1px solid rgba(0, 0, 0, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '24px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #5856D6 0%, #AF52DE 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
          }}>
            <Icons.Eye />
          </div>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1D1D1F' }}>
              显示设置
            </h3>
            <p style={{ fontSize: '14px', color: '#86868B' }}>
              控制悬浮按钮和启动行为
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* 悬浮按钮开关 */}
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            padding: '18px 20px',
            background: '#F5F5F7',
            borderRadius: '12px',
          }}>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 500, color: '#1D1D1F', marginBottom: '4px' }}>
                显示悬浮按钮
              </div>
              <div style={{ fontSize: '13px', color: '#86868B' }}>
                在桌面显示悬浮按钮，点击可快速启动框选
              </div>
            </div>
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => updateSettings({ showFloatButton: !settings.showFloatButton })}
              style={{
                width: '51px',
                height: '31px',
                borderRadius: '16px',
                border: 'none',
                background: settings.showFloatButton ? '#34C759' : '#D1D1D6',
                cursor: 'pointer',
                position: 'relative',
                transition: 'background 0.2s ease',
              }}
            >
              <motion.div
                animate={{ x: settings.showFloatButton ? 22 : 2 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                style={{
                  width: '27px',
                  height: '27px',
                  borderRadius: '50%',
                  background: 'white',
                  position: 'absolute',
                  top: '2px',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                }}
              />
            </motion.button>
          </div>

          {/* 开机自启动 */}
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            padding: '18px 20px',
            background: '#F5F5F7',
            borderRadius: '12px',
          }}>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 500, color: '#1D1D1F', marginBottom: '4px' }}>
                开机自启动
              </div>
              <div style={{ fontSize: '13px', color: '#86868B' }}>
                系统启动时自动运行本程序
              </div>
            </div>
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => updateSettings({ autoStart: !settings.autoStart })}
              style={{
                width: '51px',
                height: '31px',
                borderRadius: '16px',
                border: 'none',
                background: settings.autoStart ? '#34C759' : '#D1D1D6',
                cursor: 'pointer',
                position: 'relative',
                transition: 'background 0.2s ease',
              }}
            >
              <motion.div
                animate={{ x: settings.autoStart ? 22 : 2 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                style={{
                  width: '27px',
                  height: '27px',
                  borderRadius: '50%',
                  background: 'white',
                  position: 'absolute',
                  top: '2px',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                }}
              />
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* AI 设置 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        style={{ 
          background: 'white',
          borderRadius: '16px',
          padding: '24px',
          marginBottom: '16px',
          boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06)',
          border: '1px solid rgba(0, 0, 0, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '24px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #34C759 0%, #30D158 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
          }}>
            <Icons.Robot />
          </div>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1D1D1F' }}>
              AI 智能分析
            </h3>
            <p style={{ fontSize: '14px', color: '#86868B' }}>
              配置 AI 服务，提升内容分析能力
            </p>
          </div>
        </div>

        {/* 提示信息 */}
        <div style={{
          padding: '14px 18px',
          background: 'rgba(255, 204, 0, 0.1)',
          borderRadius: '12px',
          marginBottom: '24px',
          fontSize: '14px',
          color: '#1D1D1F',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}>
          <span style={{ fontSize: '18px' }}>💡</span>
          不配置 API Key 时将使用本地规则进行基础分析
        </div>

        {/* AI 服务商选择 */}
        <div style={{ marginBottom: '20px' }}>
          <label style={{ fontSize: '13px', fontWeight: 500, color: '#86868B', marginBottom: '12px', display: 'block' }}>
            AI 服务商
          </label>
          <div style={{ display: 'flex', gap: '10px' }}>
            {aiProviders.map((provider) => (
              <motion.button
                key={provider.value}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => updateSettings({ aiProvider: provider.value as any })}
                style={{
                  flex: 1,
                  padding: '14px 16px',
                  borderRadius: '12px',
                  border: settings.aiProvider === provider.value 
                    ? '2px solid #007AFF' 
                    : '1px solid #E5E5EA',
                  background: settings.aiProvider === provider.value 
                    ? 'rgba(0, 122, 255, 0.08)' 
                    : '#F5F5F7',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div style={{ 
                  fontSize: '14px', 
                  fontWeight: 600,
                  color: settings.aiProvider === provider.value ? '#007AFF' : '#1D1D1F',
                  marginBottom: '4px',
                }}>
                  {provider.label}
                </div>
                <div style={{ fontSize: '12px', color: '#86868B' }}>
                  {provider.desc}
                </div>
              </motion.button>
            ))}
          </div>
        </div>

        {/* API Key */}
        <div style={{ marginBottom: '20px' }}>
          <label style={{ fontSize: '13px', fontWeight: 500, color: '#86868B', marginBottom: '10px', display: 'block' }}>
            API Key
          </label>
          <input
            type="password"
            placeholder="输入你的 API Key"
            value={settings.aiApiKey || ''}
            onChange={(e) => updateSettings({ aiApiKey: e.target.value })}
            style={{
              width: '100%',
              padding: '14px 18px',
              background: '#F5F5F7',
              border: '1px solid #E5E5EA',
              borderRadius: '12px',
              fontSize: '15px',
              color: '#1D1D1F',
              outline: 'none',
            }}
          />
        </div>

        {/* 自定义 API 地址 */}
        {settings.aiProvider === 'custom' && (
          <div style={{ marginBottom: '20px' }}>
            <label style={{ fontSize: '13px', fontWeight: 500, color: '#86868B', marginBottom: '10px', display: 'block' }}>
              自定义 API 地址
            </label>
            <input
              type="text"
              placeholder="https://api.example.com/v1/chat/completions"
              value={settings.aiApiUrl || ''}
              onChange={(e) => updateSettings({ aiApiUrl: e.target.value })}
              style={{
                width: '100%',
                padding: '14px 18px',
                background: '#F5F5F7',
                border: '1px solid #E5E5EA',
                borderRadius: '12px',
                fontSize: '15px',
                color: '#1D1D1F',
                outline: 'none',
              }}
            />
          </div>
        )}

        {/* 测试连接 */}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleTestAI}
          disabled={testing}
          style={{
            padding: '12px 24px',
            borderRadius: '10px',
            border: '1px solid #E5E5EA',
            background: testResult === 'success' ? 'rgba(52, 199, 89, 0.1)' : '#F5F5F7',
            color: testResult === 'success' ? '#34C759' : '#1D1D1F',
            fontSize: '14px',
            fontWeight: 600,
            cursor: testing ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            opacity: testing ? 0.7 : 1,
          }}
        >
          {testing ? (
            <>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              >
                <Icons.Loader />
              </motion.div>
              测试中...
            </>
          ) : testResult === 'success' ? (
            <>
              <Icons.Check />
              连接成功
            </>
          ) : testResult === 'error' ? (
            <>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
              连接失败
            </>
          ) : (
            <>测试连接</>
          )}
        </motion.button>
        
        {/* 显示错误信息 */}
        {testResult === 'error' && testErrorMsg && (
          <div style={{
            marginTop: '12px',
            padding: '12px 16px',
            background: 'rgba(255, 59, 48, 0.1)',
            borderRadius: '10px',
            fontSize: '13px',
            color: '#FF3B30',
          }}>
            ❌ {testErrorMsg}
          </div>
        )}
        
        {testResult === 'success' && (
          <div style={{
            marginTop: '12px',
            padding: '12px 16px',
            background: 'rgba(52, 199, 89, 0.1)',
            borderRadius: '10px',
            fontSize: '13px',
            color: '#34C759',
          }}>
            ✅ AI 服务连接正常，可以使用 AI 智能分析功能！
          </div>
        )}
      </motion.div>

      {/* 隐私安全 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        style={{ 
          background: 'white',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06)',
          border: '1px solid rgba(0, 0, 0, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '24px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #FF3B30 0%, #FF6B6B 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
          }}>
            <Icons.Shield />
          </div>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1D1D1F' }}>
              隐私与安全
            </h3>
            <p style={{ fontSize: '14px', color: '#86868B' }}>
              你的数据安全是我们的首要任务
            </p>
          </div>
        </div>

        <div style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          gap: '14px',
        }}>
          {[
            '所有数据均加密存储在本地，不会上传到任何服务器',
            '仅在使用 AI 分析功能时，会将文本内容发送到 AI 服务商',
            '飞书同步仅通过官方 API 进行，数据传输采用 HTTPS 加密',
          ].map((text, index) => (
            <div key={index} style={{ 
              display: 'flex', 
              alignItems: 'flex-start', 
              gap: '12px',
              padding: '14px 16px',
              background: '#F5F5F7',
              borderRadius: '10px',
            }}>
              <div style={{ color: '#34C759', flexShrink: 0, marginTop: '2px' }}>
                <Icons.Check />
              </div>
              <span style={{ fontSize: '14px', color: '#1D1D1F', lineHeight: 1.5 }}>{text}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};

export default Settings;
