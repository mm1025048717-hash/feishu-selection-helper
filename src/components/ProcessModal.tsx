import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, Field, HistoryItem, DEFAULT_FIELDS } from '../store/useStore';
import { recognizeText } from '../services/ocrService';
import { analyzeContent } from '../services/aiService';
import { syncToFeishu } from '../services/feishuService';
import dayjs from 'dayjs';
import { v4 as uuidv4 } from 'uuid';

const { ipcRenderer } = window.require('electron');

type ProcessingStep = 'idle' | 'ocr' | 'analyzing' | 'ready' | 'syncing' | 'success' | 'error';

// 预设选项
const DEADLINE_OPTIONS = [
  { label: '今天', value: dayjs().format('YYYY-MM-DD') },
  { label: '明天', value: dayjs().add(1, 'day').format('YYYY-MM-DD') },
  { label: '后天', value: dayjs().add(2, 'day').format('YYYY-MM-DD') },
  { label: '本周五', value: dayjs().day(5).format('YYYY-MM-DD') },
  { label: '下周一', value: dayjs().add(1, 'week').day(1).format('YYYY-MM-DD') },
  { label: '下周五', value: dayjs().add(1, 'week').day(5).format('YYYY-MM-DD') },
];

const PRIORITY_OPTIONS = [
  { value: 'P1', label: '紧急', color: '#FF3B30', bg: 'rgba(255, 59, 48, 0.1)' },
  { value: 'P2', label: '重要', color: '#FF9500', bg: 'rgba(255, 149, 0, 0.1)' },
  { value: 'P3', label: '普通', color: '#34C759', bg: 'rgba(52, 199, 89, 0.1)' },
];

const ProcessModal: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState<ProcessingStep>('idle');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [rawText, setRawText] = useState('');
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState('');
  const [recentRequesters, setRecentRequesters] = useState<string[]>([]);
  const [displayFields, setDisplayFields] = useState<Field[]>(DEFAULT_FIELDS);

  const { feishuConfig, addHistory, history, fields, loadFields } = useStore();

  // 加载字段配置
  useEffect(() => {
    loadFields();
  }, []);

  // 监听字段配置变化
  useEffect(() => {
    console.log('字段配置更新:', fields);
    if (fields && fields.length > 0) {
      setDisplayFields(fields);
    } else {
      setDisplayFields(DEFAULT_FIELDS);
    }
  }, [fields]);

  // 从历史记录中提取最近的提出人
  useEffect(() => {
    const requesters = [...new Set(history.map(h => h.requester).filter(Boolean))].slice(0, 5);
    setRecentRequesters(requesters as string[]);
  }, [history]);

  useEffect(() => {
    const handleProcessCapture = async (_event: any, imageData: string) => {
      // 先重新加载字段配置
      await loadFields();
      
      setCapturedImage(imageData);
      setVisible(true);
      setStep('ocr');
      setErrorMessage('');

      try {
        const text = await recognizeText(imageData);
        setRawText(text);
        setStep('analyzing');

        await new Promise(resolve => setTimeout(resolve, 1500));

        // 将图片和识别文本一起传给 AI (如果配置了支持视觉的 AI，会优先使用视觉能力)
        const analyzed = await analyzeContent(text, imageData);
        
        // 获取最新的字段配置
        const currentFields = useStore.getState().fields;
        const fieldsToUse = currentFields.length > 0 ? currentFields : DEFAULT_FIELDS;
        
        // 初始化表单数据
        const initialData: Record<string, string> = {};
        fieldsToUse.forEach(field => {
          initialData[field.key] = (analyzed as any)[field.key] || '';
        });
        
        // 设置默认值
        if (!initialData.taskName) initialData.taskName = '未命名任务';
        if (!initialData.description) initialData.description = text;
        if (!initialData.priority) initialData.priority = 'P3';
        initialData.source = `屏幕截图 - ${dayjs().format('YYYY-MM-DD HH:mm')}`;
        
        setFormData(initialData);
        setDisplayFields(fieldsToUse);
        setStep('ready');
      } catch (error: any) {
        setErrorMessage(error.message || '处理失败，请重试');
        setStep('error');
      }
    };

    ipcRenderer.on('process-capture', handleProcessCapture);
    return () => { ipcRenderer.removeListener('process-capture', handleProcessCapture); };
  }, []);

  const handleFieldChange = (key: string, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSync = async () => {
    // 检查必填字段
    const requiredFields = displayFields.filter(f => f.required);
    for (const field of requiredFields) {
      if (!formData[field.key]?.trim()) {
        setErrorMessage(`请填写${field.name}`);
        return;
      }
    }

    setStep('syncing');

    // 构建所有字段数据
    const extractedData: Record<string, string> = {};
    displayFields.forEach(field => {
      extractedData[field.key] = formData[field.key] || '';
    });
    extractedData.source = formData.source || '';

    try {
      await syncToFeishu({
        taskName: formData.taskName || '',
        requester: formData.requester || '',
        deadline: formData.deadline || '',
        priority: (formData.priority as 'P1' | 'P2' | 'P3') || 'P3',
        description: formData.description || '',
        source: formData.source || '',
      }, feishuConfig);

      // 保存到历史记录（包含所有动态字段）
      const historyItem: HistoryItem = {
        id: uuidv4(),
        taskName: formData.taskName || '',
        requester: formData.requester || '',
        deadline: formData.deadline || '',
        priority: (formData.priority as 'P1' | 'P2' | 'P3') || 'P3',
        description: formData.description || '',
        source: formData.source || '',
        capturedImage: capturedImage || '',
        rawText,
        createdAt: dayjs().toISOString(),
        syncStatus: 'success',
        // 添加所有动态字段
        ...extractedData,
      };

      addHistory(historyItem);
      setStep('success');
      setTimeout(() => handleClose(), 2000);
    } catch (error: any) {
      const historyItem: HistoryItem = {
        id: uuidv4(),
        taskName: formData.taskName || '',
        requester: formData.requester || '',
        deadline: formData.deadline || '',
        priority: (formData.priority as 'P1' | 'P2' | 'P3') || 'P3',
        description: formData.description || '',
        source: formData.source || '',
        capturedImage: capturedImage || '',
        rawText,
        createdAt: dayjs().toISOString(),
        syncStatus: 'failed',
        errorMessage: error.message,
        ...extractedData,
      };

      addHistory(historyItem);
      setErrorMessage(error.message || '同步失败，已保存到本地');
      setStep('error');
    }
  };

  const handleSaveDraft = () => {
    // 构建所有字段数据
    const extractedData: Record<string, string> = {};
    displayFields.forEach(field => {
      extractedData[field.key] = formData[field.key] || '';
    });

    const historyItem: HistoryItem = {
      id: uuidv4(),
      taskName: formData.taskName || '',
      requester: formData.requester || '',
      deadline: formData.deadline || '',
      priority: (formData.priority as 'P1' | 'P2' | 'P3') || 'P3',
      description: formData.description || '',
      source: formData.source || '',
      capturedImage: capturedImage || '',
      rawText,
      createdAt: dayjs().toISOString(),
      syncStatus: 'draft',
      ...extractedData,
    };

    addHistory(historyItem);
    handleClose();
  };

  const handleClose = () => {
    setVisible(false);
    setStep('idle');
    setCapturedImage(null);
    setRawText('');
    setFormData({});
    setErrorMessage('');
  };

  // 渲染单个字段
  const renderField = (field: Field) => {
    const value = formData[field.key] || '';

    // 根据字段类型渲染不同的输入组件
    if (field.key === 'priority') {
      return (
        <div key={field.id} style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: '#1D1D1F', marginBottom: 8, display: 'block' }}>
            {field.name} {field.required && <span style={{ color: '#FF3B30' }}>*</span>}
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {PRIORITY_OPTIONS.map((option) => (
              <motion.button
                key={option.value}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleFieldChange('priority', option.value)}
                style={{
                  padding: '14px 16px',
                  background: value === option.value ? option.bg : '#F5F5F7',
                  color: value === option.value ? option.color : '#86868B',
                  border: value === option.value ? `2px solid ${option.color}` : '2px solid transparent',
                  borderRadius: 12,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: option.color }} />
                {option.label}
              </motion.button>
            ))}
          </div>
        </div>
      );
    }

    if (field.key === 'deadline') {
      return (
        <div key={field.id} style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: '#1D1D1F', marginBottom: 8, display: 'block' }}>
            {field.name} {field.required && <span style={{ color: '#FF3B30' }}>*</span>}
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {DEADLINE_OPTIONS.map((option) => (
              <motion.button
                key={option.label}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleFieldChange('deadline', option.value)}
                style={{
                  padding: '10px 16px',
                  background: value === option.value ? '#007AFF' : '#F5F5F7',
                  color: value === option.value ? 'white' : '#1D1D1F',
                  border: 'none',
                  borderRadius: 10,
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                {option.label}
              </motion.button>
            ))}
          </div>
          <input
            type="text"
            value={value}
            onChange={(e) => handleFieldChange('deadline', e.target.value)}
            placeholder="或自定义日期"
            style={{
              width: '100%',
              marginTop: 10,
              padding: '14px 16px',
              background: '#F5F5F7',
              border: '1px solid #E5E5EA',
              borderRadius: 12,
              fontSize: 15,
              color: '#1D1D1F',
              outline: 'none',
            }}
          />
        </div>
      );
    }

    if (field.key === 'requester') {
      return (
        <div key={field.id} style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: '#1D1D1F', marginBottom: 8, display: 'block' }}>
            {field.name} {field.required && <span style={{ color: '#FF3B30' }}>*</span>}
          </label>
          {recentRequesters.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              {recentRequesters.map((name) => (
                <motion.button
                  key={name}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleFieldChange('requester', name)}
                  style={{
                    padding: '8px 16px',
                    background: value === name ? '#007AFF' : '#F5F5F7',
                    color: value === name ? 'white' : '#1D1D1F',
                    border: 'none',
                    borderRadius: 20,
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  {name}
                </motion.button>
              ))}
            </div>
          )}
          <input
            type="text"
            value={value}
            onChange={(e) => handleFieldChange('requester', e.target.value)}
            placeholder={`输入${field.name}`}
            style={{
              width: '100%',
              padding: '14px 16px',
              background: '#F5F5F7',
              border: '1px solid #E5E5EA',
              borderRadius: 12,
              fontSize: 15,
              color: '#1D1D1F',
              outline: 'none',
            }}
          />
        </div>
      );
    }

    if (field.key === 'description') {
      return (
        <div key={field.id} style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: '#1D1D1F', marginBottom: 8, display: 'block' }}>
            {field.name} {field.required && <span style={{ color: '#FF3B30' }}>*</span>}
          </label>
          <textarea
            value={value}
            onChange={(e) => handleFieldChange('description', e.target.value)}
            placeholder={`输入${field.name}`}
            rows={3}
            style={{
              width: '100%',
              padding: '14px 16px',
              background: '#F5F5F7',
              border: '1px solid #E5E5EA',
              borderRadius: 12,
              fontSize: 15,
              color: '#1D1D1F',
              outline: 'none',
              resize: 'none',
              fontFamily: 'inherit',
            }}
          />
        </div>
      );
    }

    // 默认文本输入
    return (
      <div key={field.id} style={{ marginBottom: 20 }}>
        <label style={{ fontSize: 12, fontWeight: 600, color: '#1D1D1F', marginBottom: 8, display: 'block' }}>
          {field.name} {field.required && <span style={{ color: '#FF3B30' }}>*</span>}
        </label>
        <input
          type="text"
          value={value}
          onChange={(e) => handleFieldChange(field.key, e.target.value)}
          placeholder={`输入${field.name}`}
          style={{
            width: '100%',
            padding: '14px 16px',
            background: '#F5F5F7',
            border: '1px solid #E5E5EA',
            borderRadius: 12,
            fontSize: 15,
            color: '#1D1D1F',
            outline: 'none',
          }}
        />
      </div>
    );
  };

  // 步骤指示器
  const renderStepIndicator = () => {
    const steps = ['ocr', 'analyzing', 'ready'];
    const currentIndex = steps.indexOf(step);

    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '16px 0' }}>
        {steps.map((s, index) => (
          <React.Fragment key={s}>
            <div style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: index <= currentIndex ? '#007AFF' : '#E5E5EA',
              boxShadow: step === s ? '0 0 8px #007AFF' : 'none',
              transition: 'all 0.3s ease',
            }} />
            {index < steps.length - 1 && (
              <div style={{ width: 32, height: 2, background: index < currentIndex ? '#007AFF' : '#E5E5EA', transition: 'background 0.3s ease' }} />
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  // 加载状态
  const renderLoading = () => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 48 }}>
      <div style={{
        width: 64,
        height: 64,
        borderRadius: 16,
        background: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
        animation: 'pulse 2s ease-in-out infinite',
      }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
        </svg>
      </div>
      <p style={{ fontSize: 16, fontWeight: 600, color: '#1D1D1F', marginBottom: 8 }}>
        {step === 'ocr' ? '正在识别文字...' : 'AI 智能分析中...'}
      </p>
      <p style={{ fontSize: 13, color: '#86868B' }}>
        {step === 'ocr' ? '使用 OCR 技术提取图片中的文字' : '正在提取关键信息'}
      </p>
      <div style={{ width: 200, height: 4, background: '#E5E5EA', borderRadius: 2, marginTop: 20, overflow: 'hidden' }}>
        <motion.div
          style={{ height: '100%', background: 'linear-gradient(90deg, #007AFF, #5856D6)', borderRadius: 2 }}
          initial={{ width: '0%' }}
          animate={{ width: step === 'ocr' ? '40%' : '80%' }}
          transition={{ duration: 1.5, ease: 'easeOut' }}
        />
      </div>
    </div>
  );

  // 成功状态
  const renderSuccess = () => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 48 }}>
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        style={{
          width: 64,
          height: 64,
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #34C759 0%, #30D158 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 20,
        }}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </motion.div>
      <p style={{ fontSize: 18, fontWeight: 600, color: '#1D1D1F', marginBottom: 8 }}>保存成功！</p>
      <p style={{ fontSize: 14, color: '#86868B' }}>数据已保存到历史记录</p>
    </div>
  );

  // 错误状态
  const renderError = () => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 48 }}>
      <div style={{
        width: 64,
        height: 64,
        borderRadius: '50%',
        background: 'rgba(255, 59, 48, 0.1)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
      }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FF3B30" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="15" y1="9" x2="9" y2="15" />
          <line x1="9" y1="9" x2="15" y2="15" />
        </svg>
      </div>
      <p style={{ fontSize: 16, fontWeight: 600, color: '#1D1D1F', marginBottom: 8 }}>处理失败</p>
      <p style={{ fontSize: 13, color: '#FF3B30', maxWidth: 280, textAlign: 'center' }}>{errorMessage}</p>
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => setStep('ready')}
        style={{
          marginTop: 20,
          padding: '10px 24px',
          background: '#007AFF',
          color: 'white',
          border: 'none',
          borderRadius: 10,
          fontSize: 14,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        返回编辑
      </motion.button>
    </div>
  );

  // 编辑表单
  const renderForm = () => {
    return (
      <div style={{ padding: 24 }}>
        {/* 截图预览 */}
        {capturedImage && (
          <div style={{ marginBottom: 20 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#86868B', marginBottom: 8, display: 'block' }}>截图预览</label>
            <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid #E5E5EA', maxHeight: 100 }}>
              <img src={capturedImage} alt="截图" style={{ width: '100%', height: 'auto', display: 'block' }} />
            </div>
          </div>
        )}

        {/* 动态渲染字段 */}
        {displayFields.map(field => renderField(field))}
      </div>
    );
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.4)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: 20,
          }}
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            style={{
              width: '100%',
              maxWidth: 480,
              maxHeight: '90vh',
              background: 'white',
              borderRadius: 20,
              boxShadow: '0 24px 80px rgba(0, 0, 0, 0.2)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 头部 */}
            <div style={{
              padding: '20px 24px',
              borderBottom: '1px solid #E5E5EA',
              display: 'flex',
              alignItems: 'center',
              gap: 16,
            }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ fontSize: 16, fontWeight: 600, color: '#1D1D1F', marginBottom: 2 }}>AI 提取结果</h3>
                <p style={{ fontSize: 13, color: '#86868B' }}>确认信息后保存或同步</p>
              </div>
              <motion.button
                whileHover={{ scale: 1.1, background: '#F5F5F7' }}
                whileTap={{ scale: 0.9 }}
                onClick={handleClose}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: 'transparent',
                  border: 'none',
                  color: '#86868B',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </motion.button>
            </div>

            {/* 步骤指示器 */}
            {(step === 'ocr' || step === 'analyzing' || step === 'ready') && renderStepIndicator()}

            {/* 内容区域 */}
            <div style={{ flex: 1, overflow: 'auto' }}>
              {(step === 'ocr' || step === 'analyzing') && renderLoading()}
              {step === 'success' && renderSuccess()}
              {step === 'error' && renderError()}
              {(step === 'ready' || step === 'syncing') && renderForm()}
            </div>

            {/* 底部按钮 */}
            {(step === 'ready' || step === 'syncing') && (
              <div style={{
                padding: '16px 24px',
                borderTop: '1px solid #E5E5EA',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 12,
              }}>
                <motion.button
                  whileHover={{ scale: 1.02, background: '#E5E5EA' }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleClose}
                  style={{
                    padding: '12px 20px',
                    background: '#F5F5F7',
                    color: '#1D1D1F',
                    border: 'none',
                    borderRadius: 10,
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  取消
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02, background: '#E5E5EA' }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleSaveDraft}
                  style={{
                    padding: '12px 20px',
                    background: '#F5F5F7',
                    color: '#1D1D1F',
                    border: 'none',
                    borderRadius: 10,
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                    <polyline points="17 21 17 13 7 13 7 21" />
                    <polyline points="7 3 7 8 15 8" />
                  </svg>
                  保存草稿
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleSync}
                  disabled={step === 'syncing'}
                  style={{
                    padding: '12px 24px',
                    background: 'linear-gradient(135deg, #34C759 0%, #30D158 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: 10,
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: step === 'syncing' ? 'not-allowed' : 'pointer',
                    opacity: step === 'syncing' ? 0.7 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    boxShadow: '0 2px 8px rgba(52, 199, 89, 0.3)',
                  }}
                >
                  {step === 'syncing' ? (
                    <>
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                        </svg>
                      </motion.div>
                      同步中...
                    </>
                  ) : (
                    <>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      同步到表格
                    </>
                  )}
                </motion.button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
      
      <style>{`
        @keyframes pulse {
          0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(0, 122, 255, 0.4); }
          50% { transform: scale(1.05); box-shadow: 0 0 20px 5px rgba(0, 122, 255, 0.2); }
        }
      `}</style>
    </AnimatePresence>
  );
};

export default ProcessModal;
