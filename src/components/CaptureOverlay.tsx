import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const { ipcRenderer } = window.require('electron');

interface SelectionRect {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

const CaptureOverlay: React.FC = () => {
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionComplete, setSelectionComplete] = useState(false);
  const [selection, setSelection] = useState<SelectionRect | null>(null);
  const [screenImage, setScreenImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // 从主进程接收预先截好的屏幕图像
  useEffect(() => {
    console.log('[CaptureOverlay] 组件加载');
    
    const handleScreenCaptured = (_event: any, imageData: string) => {
      console.log('[CaptureOverlay] 收到截图数据, 长度:', imageData?.length);
      if (imageData) {
        setScreenImage(imageData);
      }
    };

    ipcRenderer.on('screen-captured', handleScreenCaptured);

    // 主动请求缓存的截图
    ipcRenderer.invoke('get-cached-screenshot').then((image: string | null) => {
      console.log('[CaptureOverlay] 获取缓存截图:', image ? '成功' : '失败');
      if (image) {
        setScreenImage(image);
      }
    }).catch((err: any) => {
      console.error('[CaptureOverlay] 获取缓存截图失败:', err);
    });

    return () => {
      ipcRenderer.removeListener('screen-captured', handleScreenCaptured);
    };
  }, []);

  // ESC 键取消
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        ipcRenderer.send('cancel-capture');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (selectionComplete || isProcessing) return;
    e.preventDefault();
    setIsSelecting(true);
    setSelection({ startX: e.clientX, startY: e.clientY, endX: e.clientX, endY: e.clientY });
  }, [selectionComplete, isProcessing]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isSelecting || !selection) return;
    setSelection(prev => ({ ...prev!, endX: e.clientX, endY: e.clientY }));
  }, [isSelecting, selection]);

  const handleMouseUp = useCallback(() => {
    if (!isSelecting || !selection) return;
    const width = Math.abs(selection.endX - selection.startX);
    const height = Math.abs(selection.endY - selection.startY);
    if (width > 10 && height > 10) setSelectionComplete(true);
    setIsSelecting(false);
  }, [isSelecting, selection]);

  const handleAIProcess = async () => {
    if (!selection) {
      console.error('[CaptureOverlay] 没有选区');
      return;
    }
    
    if (isProcessing) return;
    setIsProcessing(true);

    const rect = {
      x: Math.min(selection.startX, selection.endX),
      y: Math.min(selection.startY, selection.endY),
      width: Math.abs(selection.endX - selection.startX),
      height: Math.abs(selection.endY - selection.startY),
    };

    console.log('[CaptureOverlay] 处理选区:', rect);

    // 如果有截图，裁剪选区
    if (screenImage && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      
      if (ctx) {
        const img = new Image();
        img.onload = () => {
          const dpr = window.devicePixelRatio || 1;
          canvas.width = rect.width * dpr;
          canvas.height = rect.height * dpr;
          ctx.drawImage(img, rect.x * dpr, rect.y * dpr, rect.width * dpr, rect.height * dpr, 0, 0, rect.width * dpr, rect.height * dpr);
          const croppedImage = canvas.toDataURL('image/png');
          console.log('[CaptureOverlay] 裁剪完成，发送数据');
          ipcRenderer.send('capture-complete', croppedImage, rect);
        };
        img.onerror = () => {
          console.error('[CaptureOverlay] 图片加载失败');
          // 即使图片加载失败，也发送空数据让流程继续
          ipcRenderer.send('capture-complete', screenImage || '', rect);
        };
        img.src = screenImage;
        return;
      }
    }
    
    // 如果没有截图数据，直接发送选区信息
    console.log('[CaptureOverlay] 无截图数据，直接发送选区');
    ipcRenderer.send('capture-complete', screenImage || '', rect);
  };

  const handleCancel = () => ipcRenderer.send('cancel-capture');
  const handleReset = () => { setSelection(null); setSelectionComplete(false); setIsProcessing(false); };

  const getSelectionStyle = () => {
    if (!selection) return { left: 0, top: 0, width: 0, height: 0 };
    return {
      left: Math.min(selection.startX, selection.endX),
      top: Math.min(selection.startY, selection.endY),
      width: Math.abs(selection.endX - selection.startX),
      height: Math.abs(selection.endY - selection.startY),
    };
  };

  const sel = getSelectionStyle();
  const hasSelection = selection && (sel.width > 0 || sel.height > 0);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        cursor: selectionComplete ? 'default' : 'crosshair',
        zIndex: 9999,
        overflow: 'hidden',
        // 如果没有截图，显示一个半透明灰色背景
        background: screenImage ? 'transparent' : 'rgba(128, 128, 128, 0.3)',
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* 屏幕背景图 */}
      {screenImage && (
        <img
          src={screenImage}
          alt=""
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }}
        />
      )}

      {/* 遮罩层 - 用 SVG 实现镂空效果 */}
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
        <defs>
          <mask id="hole">
            <rect width="100%" height="100%" fill="white" />
            {hasSelection && (
              <rect x={sel.left} y={sel.top} width={sel.width} height={sel.height} fill="black" />
            )}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(0,0,0,0.5)" mask="url(#hole)" />
      </svg>

      {/* 调试信息 - 显示截图状态 */}
      <div style={{
        position: 'fixed',
        bottom: 10,
        left: 10,
        background: 'rgba(0,0,0,0.7)',
        color: screenImage ? '#34C759' : '#FF3B30',
        padding: '4px 8px',
        borderRadius: 4,
        fontSize: 11,
        zIndex: 10002,
        fontFamily: 'monospace',
      }}>
        截图: {screenImage ? '✓ 已获取' : '✗ 未获取'}
      </div>

      {/* 顶部提示 - 苹果风格 */}
      <AnimatePresence>
        {!selectionComplete && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            style={{
              position: 'fixed',
              top: 32,
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'rgba(255, 255, 255, 0.95)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              color: '#1d1d1f',
              padding: '14px 28px',
              borderRadius: 16,
              fontSize: 14,
              fontWeight: 500,
              boxShadow: '0 4px 30px rgba(0, 0, 0, 0.1)',
              border: '1px solid rgba(0, 0, 0, 0.06)',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              zIndex: 10001,
              fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif',
            }}
          >
            <div style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" strokeDasharray="4 2" />
              </svg>
            </div>
            <span>框选需要整理的内容</span>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              marginLeft: 8,
              padding: '6px 10px',
              background: 'rgba(0, 0, 0, 0.05)',
              borderRadius: 8,
              fontSize: 12,
              color: '#86868b',
            }}>
              <kbd style={{ fontFamily: 'SF Mono, monospace', fontWeight: 600 }}>ESC</kbd>
              <span>取消</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 选区边框和控制点 */}
      {hasSelection && (
        <>
          {/* 选区边框 */}
          <div
            style={{
              position: 'absolute',
              left: sel.left,
              top: sel.top,
              width: sel.width,
              height: sel.height,
              border: '2px solid #007AFF',
              borderRadius: 2,
              pointerEvents: 'none',
              zIndex: 10000,
              boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.5)',
            }}
          />

          {/* 尺寸标签 - 苹果风格 */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{
              position: 'absolute',
              left: sel.left,
              top: sel.top - 40,
              background: 'rgba(255, 255, 255, 0.95)',
              backdropFilter: 'blur(10px)',
              color: '#1d1d1f',
              padding: '6px 12px',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 600,
              fontFamily: 'SF Mono, Consolas, monospace',
              boxShadow: '0 2px 12px rgba(0, 0, 0, 0.1)',
              zIndex: 10001,
              letterSpacing: '0.3px',
            }}
          >
            {Math.round(sel.width)} × {Math.round(sel.height)}
          </motion.div>

          {/* 角点控制器 */}
          {selectionComplete && ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'].map((pos) => {
            const positions: Record<string, React.CSSProperties> = {
              nw: { left: sel.left - 5, top: sel.top - 5 },
              n: { left: sel.left + sel.width / 2 - 5, top: sel.top - 5 },
              ne: { left: sel.left + sel.width - 5, top: sel.top - 5 },
              w: { left: sel.left - 5, top: sel.top + sel.height / 2 - 5 },
              e: { left: sel.left + sel.width - 5, top: sel.top + sel.height / 2 - 5 },
              sw: { left: sel.left - 5, top: sel.top + sel.height - 5 },
              s: { left: sel.left + sel.width / 2 - 5, top: sel.top + sel.height - 5 },
              se: { left: sel.left + sel.width - 5, top: sel.top + sel.height - 5 },
            };
            return (
              <div
                key={pos}
                style={{
                  position: 'absolute',
                  width: 10,
                  height: 10,
                  background: '#007AFF',
                  border: '2px solid white',
                  borderRadius: 3,
                  boxShadow: '0 1px 4px rgba(0, 0, 0, 0.2)',
                  zIndex: 10001,
                  ...positions[pos],
                }}
              />
            );
          })}

          {/* 底部工具栏 - 苹果风格 */}
          <AnimatePresence>
            {selectionComplete && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                style={{
                  position: 'absolute',
                  left: sel.left + sel.width / 2,
                  top: sel.top + sel.height + 20,
                  transform: 'translateX(-50%)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 14px',
                  background: 'rgba(255, 255, 255, 0.98)',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                  borderRadius: 14,
                  boxShadow: '0 8px 40px rgba(0, 0, 0, 0.12), 0 2px 10px rgba(0, 0, 0, 0.08)',
                  border: '1px solid rgba(0, 0, 0, 0.06)',
                  zIndex: 10001,
                  fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* 重选按钮 */}
                <motion.button
                  whileHover={{ scale: 1.05, background: 'rgba(0, 0, 0, 0.05)' }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleReset}
                  disabled={isProcessing}
                  style={{
                    width: 38,
                    height: 38,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'transparent',
                    border: 'none',
                    borderRadius: 10,
                    color: '#86868b',
                    cursor: isProcessing ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s ease',
                    opacity: isProcessing ? 0.5 : 1,
                  }}
                  title="重新选择"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 2v6h-6M3 12a9 9 0 0 1 15-6.7L21 8M3 22v-6h6M21 12a9 9 0 0 1-15 6.7L3 16" />
                  </svg>
                </motion.button>

                {/* 分隔线 */}
                <div style={{ width: 1, height: 24, background: 'rgba(0, 0, 0, 0.08)' }} />

                {/* AI 整理按钮 - 主按钮 */}
                <motion.button
                  whileHover={{ scale: isProcessing ? 1 : 1.02 }}
                  whileTap={{ scale: isProcessing ? 1 : 0.98 }}
                  onClick={handleAIProcess}
                  disabled={isProcessing}
                  style={{
                    height: 38,
                    padding: '0 20px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    background: isProcessing 
                      ? 'linear-gradient(135deg, #86868b 0%, #999 100%)'
                      : 'linear-gradient(135deg, #007AFF 0%, #5856D6 100%)',
                    border: 'none',
                    borderRadius: 10,
                    color: 'white',
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: isProcessing ? 'not-allowed' : 'pointer',
                    boxShadow: isProcessing ? 'none' : '0 2px 8px rgba(0, 122, 255, 0.3)',
                    transition: 'all 0.2s ease',
                  }}
                >
                  {isProcessing ? (
                    <>
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                        </svg>
                      </motion.div>
                      处理中...
                    </>
                  ) : (
                    <>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                      </svg>
                      AI 整理
                    </>
                  )}
                </motion.button>

                {/* 分隔线 */}
                <div style={{ width: 1, height: 24, background: 'rgba(0, 0, 0, 0.08)' }} />

                {/* 取消按钮 */}
                <motion.button
                  whileHover={{ scale: 1.05, background: 'rgba(255, 59, 48, 0.1)' }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleCancel}
                  disabled={isProcessing}
                  style={{
                    width: 38,
                    height: 38,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'transparent',
                    border: 'none',
                    borderRadius: 10,
                    color: '#FF3B30',
                    cursor: isProcessing ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s ease',
                    opacity: isProcessing ? 0.5 : 1,
                  }}
                  title="取消"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </motion.button>

                {/* 确认按钮 */}
                <motion.button
                  whileHover={{ scale: isProcessing ? 1 : 1.05, background: isProcessing ? 'transparent' : 'rgba(52, 199, 89, 0.1)' }}
                  whileTap={{ scale: isProcessing ? 1 : 0.95 }}
                  onClick={handleAIProcess}
                  disabled={isProcessing}
                  style={{
                    width: 38,
                    height: 38,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'transparent',
                    border: 'none',
                    borderRadius: 10,
                    color: '#34C759',
                    cursor: isProcessing ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s ease',
                    opacity: isProcessing ? 0.5 : 1,
                  }}
                  title="确认"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </div>
  );
};

export default CaptureOverlay;
