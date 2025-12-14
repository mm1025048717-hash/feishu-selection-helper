import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, HistoryItem, DEFAULT_FIELDS } from '../store/useStore';
import { syncToFeishu } from '../services/feishuService';
import { analyzeContent } from '../services/aiService';
import dayjs from 'dayjs';

// 图标组件
const Icons = {
  Search: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  AI: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
    </svg>
  ),
  Filter: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </svg>
  ),
  Trash: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  ),
  Sync: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12a9 9 0 0 1-9 9m0 0a9 9 0 0 1-9-9m9 9V3m0 0L9 6m3-3l3 3" />
    </svg>
  ),
  Eye: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  Copy: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  ),
  Edit: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  Export: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
  Close: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  ClearAll: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
  ),
  Sparkles: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3z" />
      <path d="M5 19l1 3 1-3 3-1-3-1-1-3-1 3-3 1 3 1z" />
      <path d="M19 13l1 2 1-2 2-1-2-1-1-2-1 2-2 1 2 1z" />
    </svg>
  ),
  Send: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  ),
};

const History: React.FC = () => {
  const { history, loadHistory, deleteHistory, updateHistory, clearHistory, feishuConfig, fields, loadFields } = useStore();
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [detailModal, setDetailModal] = useState<{ visible: boolean; record: HistoryItem | null }>({
    visible: false,
    record: null,
  });
  const [syncing, setSyncing] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  
  // AI 搜索相关状态
  const [aiSearchMode, setAiSearchMode] = useState(false);
  const [aiQuery, setAiQuery] = useState('');
  const [aiSearching, setAiSearching] = useState(false);
  const [aiResults, setAiResults] = useState<{ answer: string; relatedRecords: HistoryItem[] } | null>(null);

  useEffect(() => {
    loadHistory();
    loadFields();
  }, []);

  // 获取显示的字段列表（显示所有配置的字段）
  const displayFields = fields.length > 0 ? fields : DEFAULT_FIELDS;
  
  // 表格显示的字段（除了描述）
  const tableFields = displayFields.filter(f => f.key !== 'description');

  const filteredData = history.filter(item => {
    const matchSearch = !searchText || 
      item.taskName.toLowerCase().includes(searchText.toLowerCase()) ||
      item.description.toLowerCase().includes(searchText.toLowerCase()) ||
      item.requester.toLowerCase().includes(searchText.toLowerCase());

    const matchStatus = statusFilter === 'all' || item.syncStatus === statusFilter;
    const matchPriority = priorityFilter === 'all' || item.priority === priorityFilter;

    return matchSearch && matchStatus && matchPriority;
  });

  // AI 智能搜索
  const handleAISearch = async () => {
    if (!aiQuery.trim()) return;
    
    setAiSearching(true);
    setAiResults(null);
    
    const query = aiQuery.toLowerCase();
    
    // 智能匹配关键词
    const keywords = query.split(/[\s,，、]+/).filter(k => k.length > 0);
    
    // 检测查询意图
    const isAskingUnsync = query.includes('没同步') || query.includes('未同步') || query.includes('同步失败') || query.includes('失败');
    const isAskingDraft = query.includes('草稿');
    const isAskingUrgent = query.includes('紧急') || query.includes('p1') || query.includes('优先');
    const isAskingImportant = query.includes('重要') || query.includes('p2');
    const isAskingThisWeek = query.includes('本周') || query.includes('这周') || query.includes('最近');
    const isAskingStats = query.includes('统计') || query.includes('数量') || query.includes('多少');
    const isAskingByPerson = keywords.some(k => history.some(h => h.requester?.toLowerCase().includes(k)));
    
    let relatedRecords: HistoryItem[] = [];
    let answer = '';
    
    // 根据意图筛选记录
    if (isAskingUnsync) {
      relatedRecords = history.filter(r => r.syncStatus === 'failed' || r.syncStatus === 'draft');
      answer = relatedRecords.length > 0 
        ? `找到 ${relatedRecords.length} 条未同步/失败的记录：`
        : '所有记录都已成功同步！';
    } else if (isAskingDraft) {
      relatedRecords = history.filter(r => r.syncStatus === 'draft');
      answer = relatedRecords.length > 0 
        ? `找到 ${relatedRecords.length} 条草稿记录：`
        : '没有草稿记录。';
    } else if (isAskingUrgent) {
      relatedRecords = history.filter(r => r.priority === 'P1');
      answer = relatedRecords.length > 0 
        ? `找到 ${relatedRecords.length} 条紧急任务（P1）：`
        : '没有紧急任务。';
    } else if (isAskingImportant) {
      relatedRecords = history.filter(r => r.priority === 'P2');
      answer = relatedRecords.length > 0 
        ? `找到 ${relatedRecords.length} 条重要任务（P2）：`
        : '没有重要任务。';
    } else if (isAskingThisWeek) {
      const weekAgo = dayjs().subtract(7, 'day');
      relatedRecords = history.filter(r => dayjs(r.createdAt).isAfter(weekAgo));
      answer = relatedRecords.length > 0 
        ? `最近一周共有 ${relatedRecords.length} 条记录：`
        : '最近一周没有新记录。';
    } else if (isAskingStats) {
      const p1Count = history.filter(r => r.priority === 'P1').length;
      const p2Count = history.filter(r => r.priority === 'P2').length;
      const p3Count = history.filter(r => r.priority === 'P3').length;
      const successCount = history.filter(r => r.syncStatus === 'success').length;
      const failedCount = history.filter(r => r.syncStatus === 'failed').length;
      const draftCount = history.filter(r => r.syncStatus === 'draft').length;
      
      answer = `📊 统计信息：
      
总记录数：${history.length} 条

按优先级：
• P1 紧急：${p1Count} 条
• P2 重要：${p2Count} 条  
• P3 普通：${p3Count} 条

按状态：
• ✅ 已同步：${successCount} 条
• ❌ 失败：${failedCount} 条
• 📝 草稿：${draftCount} 条`;
      
      relatedRecords = [];
    } else if (isAskingByPerson) {
      // 按提出人搜索
      const personKeyword = keywords.find(k => history.some(h => h.requester?.toLowerCase().includes(k)));
      if (personKeyword) {
        relatedRecords = history.filter(r => r.requester?.toLowerCase().includes(personKeyword));
        answer = relatedRecords.length > 0 
          ? `找到 ${relatedRecords.length} 条与"${personKeyword}"相关的记录：`
          : `没有找到"${personKeyword}"相关的记录。`;
      }
    } else {
      // 通用关键词搜索
      relatedRecords = history.filter(record => {
        const searchText = `${record.taskName} ${record.description} ${record.requester} ${record.source || ''}`.toLowerCase();
        return keywords.some(keyword => searchText.includes(keyword));
      });
      
      if (relatedRecords.length > 0) {
        answer = `找到 ${relatedRecords.length} 条相关记录：`;
      } else {
        answer = `没有找到与"${aiQuery}"相关的记录。\n\n💡 提示：您可以尝试：\n• 使用关键词搜索，如任务名称、提出人\n• 询问"哪些任务没同步"\n• 询问"统计各优先级数量"`;
      }
    }
    
    // 模拟思考时间
    await new Promise(resolve => setTimeout(resolve, 500));
    
    setAiResults({
      answer,
      relatedRecords: relatedRecords.slice(0, 10),
    });
    
    setAiSearching(false);
  };

  const handleResync = async (record: HistoryItem) => {
    setSyncing(record.id);
    try {
      await syncToFeishu({
        taskName: record.taskName,
        requester: record.requester,
        deadline: record.deadline,
        priority: record.priority,
        description: record.description,
        source: record.source,
      }, feishuConfig);

      await updateHistory(record.id, { syncStatus: 'success', errorMessage: undefined });
    } catch (error: any) {
      await updateHistory(record.id, { syncStatus: 'failed', errorMessage: error.message });
    } finally {
      setSyncing(null);
    }
  };

  const handleCopyRecord = (record: HistoryItem) => {
    const text = `任务：${record.taskName}\n提出人：${record.requester}\n截止：${record.deadline}\n优先级：${record.priority}\n描述：${record.description}`;
    navigator.clipboard.writeText(text);
  };

  const handleExportJSON = (record: HistoryItem) => {
    const dataStr = JSON.stringify(record, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${record.taskName}_${dayjs().format('YYYYMMDD')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getPriorityStyle = (priority: string) => {
    switch (priority) {
      case 'P1': return { color: '#FF3B30', bg: 'rgba(255, 59, 48, 0.1)' };
      case 'P2': return { color: '#FF9500', bg: 'rgba(255, 149, 0, 0.1)' };
      case 'P3': return { color: '#34C759', bg: 'rgba(52, 199, 89, 0.1)' };
      default: return { color: '#86868B', bg: '#F5F5F7' };
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'success': return { color: '#34C759', bg: 'rgba(52, 199, 89, 0.1)', text: '已同步' };
      case 'failed': return { color: '#FF3B30', bg: 'rgba(255, 59, 48, 0.1)', text: '失败' };
      case 'draft': return { color: '#FF9500', bg: 'rgba(255, 149, 0, 0.1)', text: '草稿' };
      default: return { color: '#86868B', bg: '#F5F5F7', text: '未知' };
    }
  };

  const getFieldValue = (record: HistoryItem, fieldKey: string): string => {
    return (record as any)[fieldKey] || '-';
  };

  const renderFieldValue = (record: HistoryItem, field: { key: string; name: string }) => {
    const value = getFieldValue(record, field.key);
    
    if (field.key === 'priority') {
      const style = getPriorityStyle(value);
      return (
        <span style={{ 
          display: 'inline-block',
          padding: '4px 10px',
          borderRadius: '6px',
          fontSize: '12px',
          fontWeight: 600,
          background: style.bg, 
          color: style.color,
          whiteSpace: 'nowrap',
        }}>
          {value}
        </span>
      );
    }

    if (field.key === 'taskName') {
      return (
        <div style={{ minWidth: '150px' }}>
          <div style={{ fontWeight: 500, color: '#1D1D1F', marginBottom: '2px' }}>
            {value || '未命名任务'}
          </div>
          <div style={{ fontSize: '11px', color: '#86868B' }}>
            {dayjs(record.createdAt).format('YYYY-MM-DD HH:mm:ss')}
          </div>
        </div>
      );
    }

    return <span style={{ color: '#1D1D1F', whiteSpace: 'nowrap' }}>{value}</span>;
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
      {/* 头部 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '24px',
        }}
      >
        <div>
          <h1 style={{ 
            fontSize: '28px', 
            fontWeight: 700, 
            color: '#1D1D1F',
            marginBottom: '8px',
          }}>
            历史记录
          </h1>
          <p style={{ fontSize: '15px', color: '#86868B' }}>
            {aiSearchMode ? '🤖 AI 智能问答 - 像和助手对话一样搜索' : '查看和管理所有采集记录'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              setAiSearchMode(!aiSearchMode);
              setAiResults(null);
              setAiQuery('');
            }}
            style={{
              background: aiSearchMode ? 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)' : 'white',
              color: aiSearchMode ? 'white' : '#007AFF',
              border: aiSearchMode ? 'none' : '1px solid #007AFF',
              padding: '12px 20px',
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Icons.Sparkles />
            {aiSearchMode ? '返回列表' : 'AI 问答'}
          </motion.button>
          {history.length > 0 && !aiSearchMode && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setShowClearConfirm(true)}
              style={{
                background: 'rgba(255, 59, 48, 0.1)',
                color: '#FF3B30',
                border: '1px solid rgba(255, 59, 48, 0.2)',
                padding: '12px 20px',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Icons.ClearAll />
              清除全部
            </motion.button>
          )}
        </div>
      </motion.div>

      {/* AI 搜索模式 */}
      <AnimatePresence>
        {aiSearchMode && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            {/* AI 搜索框 */}
            <motion.div
              style={{ 
                background: 'linear-gradient(135deg, rgba(0, 122, 255, 0.05) 0%, rgba(88, 86, 214, 0.05) 100%)',
                borderRadius: '20px',
                padding: '32px',
                marginBottom: '24px',
                border: '1px solid rgba(0, 122, 255, 0.1)',
              }}
            >
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '12px',
                marginBottom: '16px',
              }}>
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Icons.AI />
                </div>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 600, color: '#1D1D1F', marginBottom: '4px' }}>
                    AI 知识库问答
                  </h3>
                  <p style={{ fontSize: '13px', color: '#86868B' }}>
                    共 {history.length} 条记录 · 用自然语言提问
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <input
                  type="text"
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAISearch()}
                  placeholder="例如：最近一周有哪些紧急任务？李鹏提出了什么需求？"
                  style={{
                    flex: 1,
                    padding: '16px 20px',
                    background: 'white',
                    border: '2px solid #E5E5EA',
                    borderRadius: '14px',
                    fontSize: '15px',
                    color: '#1D1D1F',
                    outline: 'none',
                  }}
                />
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleAISearch}
                  disabled={aiSearching || !aiQuery.trim()}
                  style={{
                    padding: '16px 28px',
                    background: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '14px',
                    fontSize: '15px',
                    fontWeight: 600,
                    cursor: aiSearching ? 'wait' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    opacity: aiSearching || !aiQuery.trim() ? 0.7 : 1,
                  }}
                >
                  {aiSearching ? (
                    <>
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                      >
                        <Icons.AI />
                      </motion.div>
                      思考中...
                    </>
                  ) : (
                    <>
                      <Icons.Send />
                      提问
                    </>
                  )}
                </motion.button>
              </div>

              {/* 快捷问题 */}
              <div style={{ marginTop: '16px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '13px', color: '#86868B', marginRight: '8px' }}>快捷提问：</span>
                {[
                  '本周有哪些任务？',
                  '哪些任务还没同步？',
                  '最近的紧急任务',
                  '统计各优先级数量',
                ].map((q) => (
                  <motion.button
                    key={q}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setAiQuery(q);
                      setTimeout(() => handleAISearch(), 100);
                    }}
                    style={{
                      padding: '6px 14px',
                      background: 'white',
                      border: '1px solid #E5E5EA',
                      borderRadius: '20px',
                      fontSize: '13px',
                      color: '#1D1D1F',
                      cursor: 'pointer',
                    }}
                  >
                    {q}
                  </motion.button>
                ))}
              </div>
            </motion.div>

            {/* AI 回答结果 */}
            {aiResults && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                style={{ 
                  background: 'white',
                  borderRadius: '16px',
                  padding: '24px',
                  marginBottom: '24px',
                  boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06)',
                  border: '1px solid rgba(0, 0, 0, 0.04)',
                }}
              >
                <div style={{ display: 'flex', gap: '16px', marginBottom: '20px' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                    </svg>
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ 
                      fontSize: '15px', 
                      color: '#1D1D1F', 
                      lineHeight: 1.7,
                      whiteSpace: 'pre-wrap',
                    }}>
                      {aiResults.answer}
                    </p>
                  </div>
                </div>

                {aiResults.relatedRecords.length > 0 && (
                  <div>
                    <h4 style={{ 
                      fontSize: '13px', 
                      fontWeight: 600, 
                      color: '#86868B', 
                      marginBottom: '12px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                    }}>
                      相关记录 ({aiResults.relatedRecords.length})
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {aiResults.relatedRecords.map((record) => (
                        <motion.div
                          key={record.id}
                          whileHover={{ scale: 1.01 }}
                          onClick={() => setDetailModal({ visible: true, record })}
                          style={{
                            padding: '14px 16px',
                            background: '#F5F5F7',
                            borderRadius: '12px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <span style={{
                              ...getPriorityStyle(record.priority),
                              background: getPriorityStyle(record.priority).bg,
                              padding: '4px 8px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: 600,
                            }}>
                              {record.priority}
                            </span>
                            <span style={{ fontWeight: 500, color: '#1D1D1F' }}>
                              {record.taskName}
                            </span>
                          </div>
                          <span style={{ fontSize: '12px', color: '#86868B' }}>
                            {dayjs(record.createdAt).format('MM-DD HH:mm')}
                          </span>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 普通搜索模式 */}
      {!aiSearchMode && (
        <>
          {/* 筛选区域 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            style={{ 
              background: 'white',
              borderRadius: '16px',
              padding: '20px',
              marginBottom: '20px',
              boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06)',
              border: '1px solid rgba(0, 0, 0, 0.04)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              {/* 搜索框 */}
              <div style={{
                flex: 1,
                minWidth: '200px',
                maxWidth: '320px',
                position: 'relative',
              }}>
                <div style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#86868B',
                }}>
                  <Icons.Search />
                </div>
                <input
                  type="text"
                  style={{
                    width: '100%',
                    padding: '12px 14px 12px 44px',
                    background: '#F5F5F7',
                    border: '1px solid #E5E5EA',
                    borderRadius: '10px',
                    fontSize: '14px',
                    color: '#1D1D1F',
                    outline: 'none',
                  }}
                  placeholder="搜索任务名称、描述..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
              </div>

              {/* 状态筛选 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#86868B' }}>
                <Icons.Filter />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{
                    padding: '12px 16px',
                    background: '#F5F5F7',
                    border: '1px solid #E5E5EA',
                    borderRadius: '10px',
                    fontSize: '14px',
                    color: '#1D1D1F',
                    cursor: 'pointer',
                    outline: 'none',
                  }}
                >
                  <option value="all">全部状态</option>
                  <option value="success">已同步</option>
                  <option value="failed">同步失败</option>
                  <option value="draft">草稿</option>
                </select>
              </div>

              {/* 优先级筛选 */}
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                style={{
                  padding: '12px 16px',
                  background: '#F5F5F7',
                  border: '1px solid #E5E5EA',
                  borderRadius: '10px',
                  fontSize: '14px',
                  color: '#1D1D1F',
                  cursor: 'pointer',
                  outline: 'none',
                }}
              >
                <option value="all">全部优先级</option>
                <option value="P1">P1 紧急</option>
                <option value="P2">P2 重要</option>
                <option value="P3">P3 普通</option>
              </select>

              {/* 记录数 */}
              <div style={{ 
                marginLeft: 'auto', 
                fontSize: '14px', 
                color: '#86868B',
                fontWeight: 500,
              }}>
                共 {filteredData.length} 条记录
              </div>
            </div>
          </motion.div>

          {/* 数据列表 - 横向滚动 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            style={{ 
              background: 'white',
              borderRadius: '16px',
              overflow: 'hidden',
              boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06)',
              border: '1px solid rgba(0, 0, 0, 0.04)',
            }}
          >
            {filteredData.length > 0 ? (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '900px' }}>
                  <thead>
                    <tr style={{ background: '#FBFBFD', borderBottom: '1px solid #E5E5EA' }}>
                      {tableFields.map(field => (
                        <th key={field.id} style={{ 
                          textAlign: 'left', 
                          padding: '14px 16px', 
                          fontSize: '12px', 
                          fontWeight: 600, 
                          color: '#86868B', 
                          textTransform: 'uppercase', 
                          letterSpacing: '0.5px',
                          whiteSpace: 'nowrap',
                        }}>
                          {field.name}
                        </th>
                      ))}
                      <th style={{ textAlign: 'left', padding: '14px 16px', fontSize: '12px', fontWeight: 600, color: '#86868B', whiteSpace: 'nowrap' }}>状态</th>
                      <th style={{ textAlign: 'left', padding: '14px 16px', fontSize: '12px', fontWeight: 600, color: '#86868B', whiteSpace: 'nowrap', position: 'sticky', right: 0, background: '#FBFBFD' }}>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredData.map((record, index) => {
                      const statusStyle = getStatusStyle(record.syncStatus);
                      
                      return (
                        <motion.tr
                          key={record.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.02 }}
                          style={{ borderBottom: '1px solid #F2F2F7' }}
                        >
                          {tableFields.map(field => (
                            <td key={field.id} style={{ padding: '14px 16px' }}>
                              {renderFieldValue(record, field)}
                            </td>
                          ))}
                          <td style={{ padding: '14px 16px' }}>
                            <span style={{ 
                              display: 'inline-block',
                              padding: '4px 10px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: 500,
                              background: statusStyle.bg, 
                              color: statusStyle.color,
                              whiteSpace: 'nowrap',
                            }}>
                              {statusStyle.text}
                            </span>
                          </td>
                          <td style={{ 
                            padding: '14px 16px', 
                            position: 'sticky', 
                            right: 0, 
                            background: 'white',
                            boxShadow: '-4px 0 8px rgba(0,0,0,0.04)',
                          }}>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <motion.button
                                whileHover={{ scale: 1.1, background: '#F5F5F7' }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => setDetailModal({ visible: true, record })}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: '#86868B',
                                  cursor: 'pointer',
                                  padding: '6px',
                                  borderRadius: '6px',
                                }}
                                title="查看详情"
                              >
                                <Icons.Eye />
                              </motion.button>
                              <motion.button
                                whileHover={{ scale: 1.1, background: '#F5F5F7' }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => handleCopyRecord(record)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: '#86868B',
                                  cursor: 'pointer',
                                  padding: '6px',
                                  borderRadius: '6px',
                                }}
                                title="复制内容"
                              >
                                <Icons.Copy />
                              </motion.button>
                              <motion.button
                                whileHover={{ scale: 1.1, background: '#F5F5F7' }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => handleExportJSON(record)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: '#86868B',
                                  cursor: 'pointer',
                                  padding: '6px',
                                  borderRadius: '6px',
                                }}
                                title="导出 JSON"
                              >
                                <Icons.Export />
                              </motion.button>
                              {record.syncStatus !== 'success' && (
                                <motion.button
                                  whileHover={{ scale: 1.1, background: 'rgba(0, 122, 255, 0.1)' }}
                                  whileTap={{ scale: 0.9 }}
                                  onClick={() => handleResync(record)}
                                  disabled={syncing === record.id}
                                  style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: '#007AFF',
                                    cursor: 'pointer',
                                    padding: '6px',
                                    borderRadius: '6px',
                                    opacity: syncing === record.id ? 0.5 : 1,
                                  }}
                                  title="重新同步"
                                >
                                  <motion.div
                                    animate={syncing === record.id ? { rotate: 360 } : {}}
                                    transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                                  >
                                    <Icons.Sync />
                                  </motion.div>
                                </motion.button>
                              )}
                              <motion.button
                                whileHover={{ scale: 1.1, background: 'rgba(255, 59, 48, 0.1)' }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => deleteHistory(record.id)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: '#FF3B30',
                                  cursor: 'pointer',
                                  padding: '6px',
                                  borderRadius: '6px',
                                }}
                                title="删除"
                              >
                                <Icons.Trash />
                              </motion.button>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{
                textAlign: 'center',
                padding: '80px 20px',
                color: '#86868B',
              }}>
                <div style={{
                  width: '64px',
                  height: '64px',
                  margin: '0 auto 20px',
                  borderRadius: '16px',
                  background: '#F5F5F7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Icons.Search />
                </div>
                <p style={{ fontSize: '15px' }}>暂无历史记录</p>
              </div>
            )}
          </motion.div>
        </>
      )}

      {/* 详情弹窗 */}
      <AnimatePresence>
        {detailModal.visible && detailModal.record && (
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
              padding: '20px',
            }}
            onClick={() => setDetailModal({ visible: false, record: null })}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              style={{
                width: '100%',
                maxWidth: '600px',
                maxHeight: '80vh',
                overflow: 'auto',
                background: 'white',
                borderRadius: '20px',
                padding: '28px',
                boxShadow: '0 24px 80px rgba(0, 0, 0, 0.2)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'space-between',
                marginBottom: '24px',
              }}>
                <h3 style={{ fontSize: '20px', fontWeight: 600, color: '#1D1D1F' }}>
                  记录详情
                </h3>
                <motion.button
                  whileHover={{ scale: 1.1, background: '#F5F5F7' }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setDetailModal({ visible: false, record: null })}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#86868B',
                    cursor: 'pointer',
                    padding: '8px',
                    borderRadius: '8px',
                  }}
                >
                  <Icons.Close />
                </motion.button>
              </div>

              {detailModal.record.capturedImage && (
                <div style={{ marginBottom: '24px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#86868B', marginBottom: '10px', display: 'block', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    截图
                  </label>
                  <img
                    src={detailModal.record.capturedImage}
                    alt="截图"
                    style={{
                      width: '100%',
                      borderRadius: '12px',
                      border: '1px solid #E5E5EA',
                    }}
                  />
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
                {displayFields.map(field => {
                  if (field.key === 'description') return null;
                  const value = getFieldValue(detailModal.record!, field.key);
                  
                  return (
                    <div key={field.id}>
                      <label style={{ fontSize: '12px', fontWeight: 600, color: '#86868B', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        {field.name}
                      </label>
                      <div style={{ marginTop: '6px' }}>
                        {field.key === 'priority' ? (
                          <span style={{ 
                            display: 'inline-block',
                            padding: '5px 12px',
                            borderRadius: '8px',
                            fontSize: '13px',
                            fontWeight: 600,
                            ...getPriorityStyle(value),
                            background: getPriorityStyle(value).bg,
                          }}>
                            {value}
                          </span>
                        ) : (
                          <span style={{ fontWeight: 500, color: '#1D1D1F', fontSize: '15px' }}>{value}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {displayFields.find(f => f.key === 'description') && (
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#86868B', marginBottom: '10px', display: 'block', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    {displayFields.find(f => f.key === 'description')?.name || '核心描述'}
                  </label>
                  <div style={{
                    background: '#F5F5F7',
                    padding: '18px',
                    borderRadius: '12px',
                    fontSize: '14px',
                    lineHeight: 1.7,
                    color: '#1D1D1F',
                    whiteSpace: 'pre-wrap',
                  }}>
                    {detailModal.record.description || '-'}
                  </div>
                </div>
              )}

              <div style={{ 
                marginTop: '20px', 
                fontSize: '13px', 
                color: '#86868B',
                textAlign: 'right',
              }}>
                创建时间：{dayjs(detailModal.record.createdAt).format('YYYY-MM-DD HH:mm:ss')}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 清除确认弹窗 */}
      <AnimatePresence>
        {showClearConfirm && (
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
            }}
            onClick={() => setShowClearConfirm(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              style={{ 
                background: 'white',
                borderRadius: '20px',
                padding: '32px', 
                maxWidth: '400px', 
                textAlign: 'center',
                boxShadow: '0 24px 80px rgba(0, 0, 0, 0.2)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{
                width: '64px',
                height: '64px',
                margin: '0 auto 20px',
                borderRadius: '50%',
                background: 'rgba(255, 59, 48, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FF3B30',
              }}>
                <Icons.ClearAll />
              </div>
              <h3 style={{ fontSize: '20px', fontWeight: 600, color: '#1D1D1F', marginBottom: '12px' }}>
                确认清除全部记录？
              </h3>
              <p style={{ fontSize: '15px', color: '#86868B', marginBottom: '28px', lineHeight: 1.5 }}>
                此操作不可恢复，所有历史记录将被永久删除
              </p>
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setShowClearConfirm(false)}
                  style={{
                    background: '#F5F5F7',
                    color: '#1D1D1F',
                    border: 'none',
                    padding: '14px 28px',
                    borderRadius: '12px',
                    fontSize: '15px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  取消
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  style={{
                    background: '#FF3B30',
                    color: 'white',
                    border: 'none',
                    padding: '14px 28px',
                    borderRadius: '12px',
                    fontSize: '15px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                  onClick={() => {
                    clearHistory();
                    setShowClearConfirm(false);
                  }}
                >
                  确认清除
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default History;
