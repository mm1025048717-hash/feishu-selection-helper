import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, HistoryItem, DEFAULT_FIELDS } from '../store/useStore';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';

const { ipcRenderer } = window.require('electron');

// 图标组件
const Icons = {
  Close: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
};

const Dashboard: React.FC = () => {
  const { history, loadHistory, settings, loadSettings, fields, loadFields } = useStore();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ total: 0, today: 0, success: 0, pending: 0 });
  const [detailModal, setDetailModal] = useState<{ visible: boolean; record: HistoryItem | null }>({
    visible: false,
    record: null,
  });

  useEffect(() => {
    loadHistory();
    loadSettings();
    loadFields();
  }, []);

  useEffect(() => {
    const today = dayjs().format('YYYY-MM-DD');
    const todayRecords = history.filter(item => dayjs(item.createdAt).format('YYYY-MM-DD') === today);
    setStats({
      total: history.length,
      today: todayRecords.length,
      success: history.filter(item => item.syncStatus === 'success').length,
      pending: history.filter(item => item.syncStatus === 'draft').length,
    });
  }, [history]);

  const recentRecords = history.slice(0, 5);

  const statCards = [
    { label: '今日采集', value: stats.today, color: '#007AFF' },
    { label: '累计记录', value: stats.total, color: '#5856D6' },
    { label: '已同步', value: stats.success, color: '#34C759' },
    { label: '待处理', value: stats.pending, color: '#FF9500' },
  ];

  const displayFields = fields.length > 0 ? fields : DEFAULT_FIELDS;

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

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      {/* Hero 区域 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="apple-card"
        style={{
          padding: 32,
          marginBottom: 24,
          background: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
          color: 'white',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{
          position: 'absolute',
          top: -50,
          right: -50,
          width: 200,
          height: 200,
          background: 'radial-gradient(circle, rgba(255,255,255,0.15) 0%, transparent 70%)',
          borderRadius: '50%',
        }} />

        <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8, letterSpacing: -0.5 }}>
          欢迎使用框选即整理
        </h1>
        <p style={{ fontSize: 15, opacity: 0.85, marginBottom: 24 }}>
          按下 <kbd style={{
            background: 'rgba(255,255,255,0.2)',
            padding: '4px 10px',
            borderRadius: 6,
            fontSize: 13,
            fontFamily: 'SF Mono, monospace',
          }}>Ctrl+Shift+K</kbd> 快速开始框选
        </p>
        
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => ipcRenderer.send('start-capture')}
          style={{
            background: 'white',
            color: '#007AFF',
            border: 'none',
            padding: '14px 28px',
            borderRadius: 12,
            fontSize: 15,
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.1)',
            fontFamily: 'inherit',
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" strokeDasharray="4 2" />
            <path d="M9 12h6M12 9v6" strokeDasharray="0" />
          </svg>
          立即框选
        </motion.button>
      </motion.div>

      {/* 统计卡片 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
        {statCards.map((card, index) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 * index }}
            className="stat-card-apple apple-card-hover"
          >
            <div style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: `${card.color}15`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 16,
              color: card.color,
            }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
              </svg>
            </div>
            <div className="stat-value">{card.value}</div>
            <div className="stat-label">{card.label}</div>
          </motion.div>
        ))}
      </div>

      {/* 最近记录 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="apple-card"
        style={{ padding: 24 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 style={{ fontSize: 17, fontWeight: 600, color: '#1D1D1F' }}>最近采集</h2>
          <motion.button
            whileHover={{ x: 4 }}
            onClick={() => navigate('/history')}
            style={{
              background: 'none',
              border: 'none',
              color: '#007AFF',
              fontSize: 14,
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              fontFamily: 'inherit',
            }}
          >
            查看全部
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </motion.button>
        </div>

        {recentRecords.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recentRecords.map((record, index) => (
              <motion.div
                key={record.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 * index }}
                onClick={() => setDetailModal({ visible: true, record })}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 16,
                  borderRadius: 12,
                  background: '#F5F5F7',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
                whileHover={{ background: '#EBEBED', scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                    <span className={`apple-tag priority-${record.priority.toLowerCase()}`} style={{ fontSize: 11, padding: '3px 8px' }}>
                      {record.priority}
                    </span>
                    <span style={{ fontSize: 14, fontWeight: 500, color: '#1D1D1F', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {record.taskName || '未命名任务'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#86868B' }}>
                    {dayjs(record.createdAt).format('MM-DD HH:mm')}
                    {record.requester && <span> · {record.requester}</span>}
                  </div>
                </div>
                <span className={`apple-tag apple-tag-${record.syncStatus === 'success' ? 'green' : record.syncStatus === 'draft' ? 'orange' : 'red'}`}>
                  {record.syncStatus === 'success' ? '已同步' : record.syncStatus === 'draft' ? '草稿' : '失败'}
                </span>
              </motion.div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '48px 20px', color: '#86868B' }}>
            <div style={{
              width: 56,
              height: 56,
              margin: '0 auto 16px',
              borderRadius: 14,
              background: '#F5F5F7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="12 2 2 7 12 12 22 7 12 2" />
                <polyline points="2 17 12 22 22 17" />
                <polyline points="2 12 12 17 22 12" />
              </svg>
            </div>
            <p style={{ marginBottom: 16 }}>暂无采集记录</p>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => ipcRenderer.send('start-capture')}
              className="apple-btn apple-btn-primary"
            >
              开始第一次框选
            </motion.button>
          </div>
        )}
      </motion.div>

      {/* 快速入门 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 24 }}>
        {[
          { step: '01', title: '框选内容', desc: '按快捷键或点击按钮，拖动框选需要整理的内容', color: '#007AFF' },
          { step: '02', title: 'AI 智能整理', desc: '自动识别文字并提取关键信息，智能分析优先级', color: '#5856D6' },
          { step: '03', title: '一键同步', desc: '确认后同步到飞书表格，高效管理任务', color: '#34C759' },
        ].map((item, index) => (
          <motion.div
            key={item.step}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 + index * 0.1 }}
            className="apple-card"
            style={{ padding: 24 }}
          >
            <div style={{ fontSize: 28, fontWeight: 700, color: item.color, opacity: 0.2, marginBottom: 12, fontFamily: 'SF Mono, monospace' }}>
              {item.step}
            </div>
            <h3 style={{ fontSize: 15, fontWeight: 600, color: '#1D1D1F', marginBottom: 8 }}>{item.title}</h3>
            <p style={{ fontSize: 13, color: '#86868B', lineHeight: 1.5 }}>{item.desc}</p>
          </motion.div>
        ))}
      </div>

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
                maxWidth: '560px',
                maxHeight: '80vh',
                overflow: 'auto',
                background: 'white',
                borderRadius: '20px',
                boxShadow: '0 24px 80px rgba(0, 0, 0, 0.2)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* 头部 */}
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'space-between',
                padding: '20px 24px',
                borderBottom: '1px solid #F2F2F7',
                position: 'sticky',
                top: 0,
                background: 'white',
                zIndex: 1,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{
                    color: getPriorityStyle(detailModal.record.priority).color,
                    background: getPriorityStyle(detailModal.record.priority).bg,
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 600,
                  }}>
                    {detailModal.record.priority}
                  </span>
                  <span style={{
                    color: getStatusStyle(detailModal.record.syncStatus).color,
                    background: getStatusStyle(detailModal.record.syncStatus).bg,
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 500,
                  }}>
                    {getStatusStyle(detailModal.record.syncStatus).text}
                  </span>
                </div>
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

              {/* 内容区域 */}
              <div style={{ padding: '24px' }}>
                {/* 任务名称 */}
                <h2 style={{ 
                  fontSize: '22px', 
                  fontWeight: 600, 
                  color: '#1D1D1F', 
                  marginBottom: '20px',
                  lineHeight: 1.3,
                }}>
                  {detailModal.record.taskName || '未命名任务'}
                </h2>

                {/* 截图预览 */}
                {detailModal.record.capturedImage && (
                  <div style={{ marginBottom: '24px' }}>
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

                {/* 字段信息网格 */}
                <div style={{ 
                  display: 'grid', 
                  gridTemplateColumns: 'repeat(2, 1fr)', 
                  gap: '16px', 
                  marginBottom: '24px' 
                }}>
                  {displayFields.map(field => {
                    if (field.key === 'taskName' || field.key === 'description') return null;
                    
                    const value = getFieldValue(detailModal.record!, field.key);
                    
                    return (
                      <div 
                        key={field.id}
                        style={{
                          padding: '14px 16px',
                          background: '#F5F5F7',
                          borderRadius: '12px',
                        }}
                      >
                        <div style={{ 
                          fontSize: '12px', 
                          fontWeight: 500, 
                          color: '#86868B', 
                          marginBottom: '6px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.3px',
                        }}>
                          {field.name}
                        </div>
                        <div style={{ fontSize: '15px', fontWeight: 500, color: '#1D1D1F' }}>
                          {value}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 描述字段 */}
                {displayFields.find(f => f.key === 'description') && detailModal.record.description && (
                  <div>
                    <div style={{ 
                      fontSize: '12px', 
                      fontWeight: 600, 
                      color: '#86868B', 
                      marginBottom: '10px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                    }}>
                      {displayFields.find(f => f.key === 'description')?.name || '核心描述'}
                    </div>
                    <div style={{
                      background: '#F5F5F7',
                      padding: '18px',
                      borderRadius: '12px',
                      fontSize: '14px',
                      lineHeight: 1.7,
                      color: '#1D1D1F',
                      whiteSpace: 'pre-wrap',
                    }}>
                      {detailModal.record.description}
                    </div>
                  </div>
                )}

                {/* 底部时间 */}
                <div style={{ 
                  marginTop: '24px', 
                  paddingTop: '16px',
                  borderTop: '1px solid #F2F2F7',
                  fontSize: '13px', 
                  color: '#86868B',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  创建于 {dayjs(detailModal.record.createdAt).format('YYYY年MM月DD日 HH:mm:ss')}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;
