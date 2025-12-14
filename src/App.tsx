import React, { useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard';
import Settings from './pages/Settings';
import History from './pages/History';
import FieldManage from './pages/FieldManage';
import TableSettings from './pages/TableSettings';
import FloatButton from './components/FloatButton';
import CaptureOverlay from './components/CaptureOverlay';
import ProcessModal from './components/ProcessModal';

const { ipcRenderer } = window.require('electron');

function App() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // 监听导航事件
    const handleNavigate = (_event: any, path: string) => {
      navigate(path);
    };

    ipcRenderer.on('navigate', handleNavigate);

    return () => {
      ipcRenderer.removeListener('navigate', handleNavigate);
    };
  }, [navigate]);

  // 根据路由渲染不同组件
  if (location.pathname === '/float') {
    return <FloatButton />;
  }

  if (location.pathname === '/capture') {
    return <CaptureOverlay />;
  }

  return (
    <div className="h-full w-full bg-gray-50">
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="settings" element={<Settings />} />
          <Route path="history" element={<History />} />
          <Route path="fields" element={<FieldManage />} />
          <Route path="table-settings" element={<TableSettings />} />
        </Route>
      </Routes>
      <ProcessModal />
    </div>
  );
}

export default App;

