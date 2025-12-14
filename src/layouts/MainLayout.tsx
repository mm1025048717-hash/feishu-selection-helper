import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';

const { ipcRenderer } = window.require('electron');

// 菜单配置
const menuItems = [
  { 
    path: '/', 
    label: '工作台',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },
  { 
    path: '/history', 
    label: '历史记录',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    ),
  },
  { 
    path: '/fields', 
    label: '字段管理',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="7" height="7" />
        <rect x="14" y="3" width="7" height="7" />
        <rect x="3" y="14" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" />
      </svg>
    ),
  },
  { 
    path: '/table-settings', 
    label: '表格设置',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <line x1="3" y1="9" x2="21" y2="9" />
        <line x1="3" y1="15" x2="21" y2="15" />
        <line x1="9" y1="3" x2="9" y2="21" />
      </svg>
    ),
  },
  { 
    path: '/settings', 
    label: '设置',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83" />
      </svg>
    ),
  },
];

const MainLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div style={{ 
      height: '100%', 
      display: 'flex', 
      flexDirection: 'column',
      background: '#F5F5F7',
      fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif',
    }}>
      {/* 标题栏 - macOS 风格 */}
      <div 
        className="drag-region"
        style={{
          height: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          background: 'rgba(255, 255, 255, 0.8)',
          backdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgba(0, 0, 0, 0.06)',
        }}
      >
        {/* 窗口控制按钮 - 左侧 (macOS 风格) */}
        <div className="no-drag" style={{ display: 'flex', gap: 8 }}>
          <motion.div 
            whileHover={{ scale: 1.1 }}
            onClick={() => ipcRenderer.send('close-window')}
            style={{ width: 12, height: 12, borderRadius: '50%', background: '#FF5F57', cursor: 'pointer' }}
          />
          <motion.div 
            whileHover={{ scale: 1.1 }}
            onClick={() => ipcRenderer.send('minimize-window')}
            style={{ width: 12, height: 12, borderRadius: '50%', background: '#FEBC2E', cursor: 'pointer' }}
          />
          <motion.div 
            whileHover={{ scale: 1.1 }}
            onClick={() => ipcRenderer.send('maximize-window')}
            style={{ width: 12, height: 12, borderRadius: '50%', background: '#28C840', cursor: 'pointer' }}
          />
        </div>

        {/* 标题 */}
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: 10,
          position: 'absolute',
          left: '50%',
          transform: 'translateX(-50%)',
        }}>
          <div style={{
            width: 28,
            height: 28,
            borderRadius: 8,
            background: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <span style={{ fontSize: 14, fontWeight: 600, color: '#1D1D1F' }}>框选即整理</span>
        </div>

        <div style={{ width: 60 }} />
      </div>

      {/* 主内容区 */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* 侧边栏 */}
        <div style={{
          width: 220,
          background: 'rgba(255, 255, 255, 0.6)',
          backdropFilter: 'blur(20px)',
          borderRight: '1px solid rgba(0, 0, 0, 0.06)',
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
        }}>
          {/* 快速操作按钮 */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => ipcRenderer.send('start-capture')}
            style={{
              width: '100%',
              padding: '14px 20px',
              marginBottom: 24,
              borderRadius: 12,
              border: 'none',
              background: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
              color: 'white',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              boxShadow: '0 4px 14px rgba(0, 122, 255, 0.25)',
              fontFamily: 'inherit',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" strokeDasharray="4 2" />
              <path d="M9 12h6M12 9v6" strokeDasharray="0" />
            </svg>
            开始框选
          </motion.button>

          {/* 导航菜单 */}
          <nav style={{ flex: 1 }}>
            {menuItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <motion.div
                  key={item.path}
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => navigate(item.path)}
                  className={`apple-nav-item ${isActive ? 'active' : ''}`}
                  style={{ marginBottom: 4 }}
                >
                  <div style={{ width: 20, height: 20 }}>{item.icon}</div>
                  <span>{item.label}</span>
                </motion.div>
              );
            })}
          </nav>

          {/* 底部信息 */}
          <div style={{
            paddingTop: 16,
            borderTop: '1px solid rgba(0, 0, 0, 0.06)',
            textAlign: 'center',
          }}>
            <p style={{ fontSize: 11, color: '#86868B' }}>v1.0.0</p>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              marginTop: 4,
              padding: '4px 8px',
              background: 'rgba(0, 0, 0, 0.03)',
              borderRadius: 6,
              fontSize: 11,
              color: '#86868B',
            }}>
              <kbd style={{ fontFamily: 'SF Mono, monospace', fontWeight: 600 }}>⌘⇧K</kbd>
              <span>快捷键</span>
            </div>
          </div>
        </div>

        {/* 内容区域 */}
        <div style={{ 
          flex: 1, 
          overflow: 'auto', 
          padding: 32,
          background: '#F5F5F7',
        }}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            style={{ height: '100%' }}
          >
            <Outlet />
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default MainLayout;
