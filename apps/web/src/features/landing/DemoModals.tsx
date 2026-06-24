import React from 'react';

// HUD Panel Wrapper
const ModalWrapper = ({ children, onClose, widthClass = "w-full sm:w-[400px]" }: { children: React.ReactNode, onClose: () => void, widthClass?: string }) => {
  const [position, setPosition] = React.useState({ x: 0, y: 0 });
  const [size, setSize] = React.useState({ width: -1, height: -1 }); // -1 means auto
  const [isDragging, setIsDragging] = React.useState(false);
  const [isResizing, setIsResizing] = React.useState(false);
  const [isScrolling, setIsScrolling] = React.useState(false);
  const scrollStartRef = React.useRef({ y: 0, scrollTop: 0 });
  const scrollTargetRef = React.useRef<HTMLElement | null>(null);
  
  const dragStartPos = React.useRef({ x: 0, y: 0 });
  const resizeStart = React.useRef({ w: 0, h: 0, startX: 0, startY: 0 });
  const initialRectTop = React.useRef(0);
  const modalHeightRef = React.useRef(0);
  
  const positionRef = React.useRef(position);
  const sizeRef = React.useRef(size);
  const dragHandleRef = React.useRef<HTMLDivElement>(null);
  const resizeHandleRef = React.useRef<HTMLDivElement>(null);
  const modalRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    positionRef.current = position;
    sizeRef.current = size;
  }, [position, size]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('.resize-handle')) {
      setIsResizing(true);
      const rect = modalRef.current?.getBoundingClientRect();
      resizeStart.current = {
        w: rect ? rect.width : 400,
        h: rect ? rect.height : 300,
        startX: e.clientX,
        startY: e.clientY
      };
      e.stopPropagation();
    } else if (!target.closest('button')) {
      const scrollable = target.closest('.ai-scrollable') as HTMLElement;
      if (scrollable) {
        setIsScrolling(true);
        scrollStartRef.current = { y: e.clientY, scrollTop: scrollable.scrollTop };
        scrollTargetRef.current = scrollable;
        e.stopPropagation();
      } else {
        setIsDragging(true);
        const rect = modalRef.current?.getBoundingClientRect();
        initialRectTop.current = rect?.top || 0;
        modalHeightRef.current = rect?.height || 0;
        dragStartPos.current = {
          x: e.clientX - position.x,
          y: e.clientY - position.y
        };
      }
    }
  };

  const handleMouseMove = React.useCallback((e: MouseEvent) => {
    if (isDragging && modalRef.current) {
      const newX = e.clientX - dragStartPos.current.x;
      const newY = e.clientY - dragStartPos.current.y;
      modalRef.current.style.transform = `translate(${newX}px, ${newY}px)`;
      
      const currentTop = initialRectTop.current + (newY - positionRef.current.y);
      if (currentTop + modalHeightRef.current / 2 > window.innerHeight) {
         modalRef.current.style.opacity = '0.3';
         modalRef.current.style.boxShadow = '0 0 30px rgba(239, 68, 68, 0.8)';
         modalRef.current.classList.add('border-rose-500');
         modalRef.current.classList.remove('border-cyan-500/50');
      } else {
         modalRef.current.style.opacity = '1';
         modalRef.current.style.boxShadow = '';
         modalRef.current.classList.remove('border-rose-500');
         modalRef.current.classList.add('border-cyan-500/50');
      }
    } else if (isResizing && modalRef.current) {
      const newW = Math.max(300, resizeStart.current.w + (e.clientX - resizeStart.current.startX));
      const newH = Math.max(200, resizeStart.current.h + (e.clientY - resizeStart.current.startY));
      modalRef.current.style.width = `${newW}px`;
      modalRef.current.style.height = `${newH}px`;
    } else if (isScrolling && scrollTargetRef.current) {
      const dy = e.clientY - scrollStartRef.current.y;
      scrollTargetRef.current.scrollTop = scrollStartRef.current.scrollTop - dy;
    }
  }, [isDragging, isResizing, isScrolling]);

  const handleMouseUp = React.useCallback((e: MouseEvent) => {
    if (isDragging && modalRef.current) {
      const match = modalRef.current.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/);
      if (match) {
        const currentY = parseFloat(match[2]);
        const currentTop = initialRectTop.current + (currentY - positionRef.current.y);
        if (currentTop + modalHeightRef.current / 2 > window.innerHeight) {
           onClose();
           return;
        }
        setPosition({ x: parseFloat(match[1]), y: currentY });
      }
      
      modalRef.current.style.opacity = '1';
      modalRef.current.style.boxShadow = '';
      modalRef.current.classList.remove('border-rose-500');
      modalRef.current.classList.add('border-cyan-500/50');
    }
    if (isResizing && modalRef.current) {
      setSize({ 
        width: parseInt(modalRef.current.style.width) || size.width, 
        height: parseInt(modalRef.current.style.height) || size.height 
      });
    }
    setIsDragging(false);
    setIsResizing(false);
    setIsScrolling(false);
  }, [isDragging, isResizing, size, onClose]);

  // Standard Mouse Events
  React.useEffect(() => {
    if (isDragging || isResizing || isScrolling) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    } else {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isResizing, isScrolling, handleMouseMove, handleMouseUp]);

  // AI Cursor Events
  React.useEffect(() => {
    const handleAiDown = (e: Event) => {
      const customEvent = e as CustomEvent<{clientX: number, clientY: number}>;
      const { clientX, clientY } = customEvent.detail;
      
      const elements = document.elementsFromPoint(clientX, clientY);
      
      const isOverResizeHandle = elements.some(el => resizeHandleRef.current?.contains(el));
      const isOverButton = elements.some(el => el.tagName?.toLowerCase() === 'button' || el.closest?.('button'));
      const scrollableEl = elements.find(el => el.classList?.contains('ai-scrollable')) as HTMLElement;
      const isOverModal = elements.some(el => modalRef.current?.contains(el));
      
      if (isOverResizeHandle) {
        setIsResizing(true);
        const rect = modalRef.current?.getBoundingClientRect();
        resizeStart.current = {
          w: rect ? rect.width : 400,
          h: rect ? rect.height : 300,
          startX: clientX,
          startY: clientY
        };
      } else if (scrollableEl && !isOverButton) {
        setIsScrolling(true);
        scrollStartRef.current = { y: clientY, scrollTop: scrollableEl.scrollTop };
        scrollTargetRef.current = scrollableEl;
      } else if (isOverModal && !isOverButton) {
        setIsDragging(true);
        const rect = modalRef.current?.getBoundingClientRect();
        initialRectTop.current = rect?.top || 0;
        modalHeightRef.current = rect?.height || 0;
        dragStartPos.current = {
          x: clientX - positionRef.current.x,
          y: clientY - positionRef.current.y
        };
      }
    };

    const handleAiMove = (e: Event) => {
      if (isDragging || isResizing || isScrolling) {
        const customEvent = e as CustomEvent<{clientX: number, clientY: number}>;
        const { clientX, clientY } = customEvent.detail;
        
        if (isDragging && modalRef.current) {
          const newX = clientX - dragStartPos.current.x;
          const newY = clientY - dragStartPos.current.y;
          modalRef.current.style.transform = `translate(${newX}px, ${newY}px)`;
          
          const currentTop = initialRectTop.current + (newY - positionRef.current.y);
          if (currentTop + modalHeightRef.current / 2 > window.innerHeight) {
             modalRef.current.style.opacity = '0.3';
             modalRef.current.style.boxShadow = '0 0 30px rgba(239, 68, 68, 0.8)';
             modalRef.current.classList.add('border-rose-500');
             modalRef.current.classList.remove('border-cyan-500/50');
          } else {
             modalRef.current.style.opacity = '1';
             modalRef.current.style.boxShadow = '';
             modalRef.current.classList.remove('border-rose-500');
             modalRef.current.classList.add('border-cyan-500/50');
          }
        } else if (isResizing && modalRef.current) {
          const newW = Math.max(300, resizeStart.current.w + (clientX - resizeStart.current.startX));
          const newH = Math.max(200, resizeStart.current.h + (clientY - resizeStart.current.startY));
          modalRef.current.style.width = `${newW}px`;
          modalRef.current.style.height = `${newH}px`;
        } else if (isScrolling && scrollTargetRef.current) {
          const dy = clientY - scrollStartRef.current.y;
          scrollTargetRef.current.scrollTop = scrollStartRef.current.scrollTop - dy;
        }
      }
    };

    const handleAiUp = () => {
      if (isDragging && modalRef.current) {
        const match = modalRef.current.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/);
        if (match) {
          const currentY = parseFloat(match[2]);
          const currentTop = initialRectTop.current + (currentY - positionRef.current.y);
          if (currentTop + modalHeightRef.current / 2 > window.innerHeight) {
             onClose();
             return;
          }
          setPosition({ x: parseFloat(match[1]), y: currentY });
        }
        
        modalRef.current.style.opacity = '1';
        modalRef.current.style.boxShadow = '';
        modalRef.current.classList.remove('border-rose-500');
        modalRef.current.classList.add('border-cyan-500/50');
      }
      if (isResizing && modalRef.current) {
        setSize({ 
          width: parseInt(modalRef.current.style.width) || sizeRef.current.width, 
          height: parseInt(modalRef.current.style.height) || sizeRef.current.height 
        });
      }
      setIsDragging(false);
      setIsResizing(false);
      setIsScrolling(false);
    };

    window.addEventListener('aicursor_down', handleAiDown);
    if (isDragging || isResizing || isScrolling) {
      window.addEventListener('aicursor_move', handleAiMove);
      window.addEventListener('aicursor_up', handleAiUp);
    }

    return () => {
      window.removeEventListener('aicursor_down', handleAiDown);
      window.removeEventListener('aicursor_move', handleAiMove);
      window.removeEventListener('aicursor_up', handleAiUp);
    };
  }, [isDragging, isResizing, isScrolling]);

  // Merge style with optional custom size
  const modalStyle: React.CSSProperties = {
    transform: `translate(${position.x}px, ${position.y}px)`,
    ...(size.width !== -1 ? { width: size.width, height: size.height } : {})
  };

  return (
    <div 
      ref={modalRef}
      style={modalStyle}
      className={`relative ${size.width === -1 ? widthClass : ''} bg-cyan-950/40 backdrop-blur-md border-t-2 border-l-2 border-b-2 border-r-2 border-cyan-500/50 shadow-[0_0_30px_rgba(6,182,212,0.2)] p-6 overflow-hidden flex flex-col min-w-[300px] min-h-[200px] max-h-[80vh] max-w-[90vw] ${(isDragging || isResizing) ? 'shadow-[0_0_40px_rgba(6,182,212,0.5)] z-50' : ''}`}
    >
      {/* Drag Handle Area (Header) */}
      <div 
        ref={dragHandleRef}
        className="drag-handle absolute top-0 left-0 right-12 h-12 cursor-grab active:cursor-grabbing z-20 flex items-center pl-4 opacity-50 hover:opacity-100 transition-opacity"
        onMouseDown={handleMouseDown}
        title="Kéo để di chuyển"
      >
        <div className="flex gap-1">
          <div className="w-1 h-1 rounded-full bg-cyan-400"></div>
          <div className="w-1 h-1 rounded-full bg-cyan-400"></div>
          <div className="w-1 h-1 rounded-full bg-cyan-400"></div>
        </div>
      </div>

      {/* Decorative HUD Elements */}
      <div className="absolute top-0 right-0 w-16 h-16 border-t-2 border-r-2 border-cyan-500/30 pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-cyan-500/50 to-transparent pointer-events-none"></div>
      
      {/* Custom Resize Handle at bottom right */}
      <div 
        ref={resizeHandleRef}
        className="resize-handle absolute bottom-0 right-0 w-8 h-8 cursor-se-resize z-20"
        onMouseDown={handleMouseDown}
        title="Kéo để thay đổi kích thước"
      >
        <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-cyan-400 opacity-50 pointer-events-none"></div>
      </div>
      
      <div className="relative z-10 pt-2 h-full flex flex-col overflow-auto">
        {children}
      </div>

      <button 
        onClick={onClose}
        className="absolute top-4 right-4 text-cyan-500/70 hover:text-cyan-400 transition-colors z-30 bg-cyan-950/50 rounded-full p-1"
        title="Đóng"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square"><line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/></svg>
      </button>
    </div>
  );
};

export const LearningProgressModal = ({ onClose }: { onClose: () => void }) => {
  return (
    <ModalWrapper onClose={onClose}>
      <h2 className="text-xl font-bold text-cyan-400 mb-4 tracking-wider uppercase border-b border-cyan-900/50 pb-2">Học Tập</h2>
      <div className="space-y-5">
        <div>
          <div className="flex justify-between text-xs mb-1 uppercase tracking-widest font-mono">
            <span className="text-cyan-200/70">SYS.DESIGN</span>
            <span className="text-cyan-400 font-bold">75%</span>
          </div>
          <div className="w-full bg-cyan-950/50 h-[3px]">
            <div className="bg-cyan-400 h-[3px] shadow-[0_0_10px_rgba(34,211,238,0.8)]" style={{ width: '75%' }}></div>
          </div>
        </div>
        
        <div>
          <div className="flex justify-between text-xs mb-1 uppercase tracking-widest font-mono">
            <span className="text-cyan-200/70">DATA.APPS</span>
            <span className="text-cyan-400 font-bold">40%</span>
          </div>
          <div className="w-full bg-cyan-950/50 h-[3px]">
            <div className="bg-cyan-400 h-[3px] shadow-[0_0_10px_rgba(34,211,238,0.8)]" style={{ width: '40%' }}></div>
          </div>
        </div>

        <div className="mt-4 p-3 bg-cyan-900/20 border-l-2 border-cyan-500">
          <p className="text-cyan-100/80 text-xs font-mono leading-relaxed">
            <span className="text-cyan-400 font-bold block mb-1">&gt;&gt; LOG_ANALYSIS:</span> 
            Người dùng đang đi đúng tiến độ. Ghi chú mới nhất: Database Sharding.
          </p>
        </div>
      </div>
    </ModalWrapper>
  );
};

export const FinanceModal = ({ onClose }: { onClose: () => void }) => {
  const [showDetails, setShowDetails] = React.useState(false);

  return (
    <ModalWrapper onClose={onClose}>
      <h2 className="text-xl font-bold text-cyan-400 mb-4 tracking-wider uppercase border-b border-cyan-900/50 pb-2">Báo Cáo Tài Chính</h2>
      
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="p-3 bg-cyan-950/40 border border-cyan-800/50">
          <p className="text-[10px] text-cyan-500/80 uppercase tracking-widest mb-1 font-mono">Số dư tài khoản</p>
          <p className="text-lg font-bold text-cyan-400 font-mono">154.20M</p>
        </div>
        <div className="p-3 bg-cyan-950/40 border border-cyan-800/50">
          <p className="text-[10px] text-cyan-500/80 uppercase tracking-widest mb-1 font-mono">Profit (Tuần)</p>
          <p className="text-lg font-bold text-emerald-400 font-mono">+12.5M</p>
        </div>
      </div>

      <div className="space-y-2 mb-4">
        <div className="flex justify-between items-center py-1 text-xs font-mono border-b border-cyan-900/30">
          <span className="text-cyan-200/70">TRX_0894_SALARY</span>
          <span className="text-emerald-400">+25M</span>
        </div>
        <div className="flex justify-between items-center py-1 text-xs font-mono border-b border-cyan-900/30">
          <span className="text-cyan-200/70">TRX_0895_INVEST</span>
          <span className="text-emerald-400">+5M</span>
        </div>
      </div>

      <div className="mb-4">
        <button 
          onClick={() => setShowDetails(!showDetails)}
          className="w-full py-2 text-xs font-mono text-cyan-400 hover:text-cyan-300 border border-cyan-900/50 hover:bg-cyan-900/20 rounded transition-colors flex justify-between px-3 items-center"
        >
          <span>{showDetails ? 'Ẩn chi tiết' : 'Xem chi tiết'}</span>
          <svg className={`w-4 h-4 transform transition-transform ${showDetails ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
        </button>
        
        {showDetails && (
          <div className="mt-3 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="p-3 bg-cyan-950/30 border border-cyan-800/30 rounded">
              <p className="text-[10px] text-cyan-500/80 uppercase tracking-widest mb-1 font-mono">Tổng chi tiêu (Tháng)</p>
              <p className="text-sm font-bold text-rose-400 font-mono">-12.45M</p>
            </div>
            
            <div className="p-3 bg-cyan-950/30 border border-cyan-800/30 rounded">
              <p className="text-[10px] text-cyan-500/80 uppercase tracking-widest mb-2 font-mono">Thu nhập thụ động</p>
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs font-mono">
                  <span className="text-cyan-200/80 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF0000]"></span>
                    YouTube
                  </span>
                  <span className="text-emerald-400">+4.2M</span>
                </div>
                <div className="flex justify-between items-center text-xs font-mono">
                  <span className="text-cyan-200/80 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00f2fe]"></span>
                    TikTok
                  </span>
                  <span className="text-emerald-400">+1.8M</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="p-3 bg-cyan-900/20 border-l-2 border-emerald-500">
        <p className="text-cyan-100/80 text-xs font-mono leading-relaxed">
          <span className="text-emerald-400 font-bold block mb-1">&gt;&gt; SYSTEM_OK:</span> 
          Tăng trưởng tốt. Các nguồn thu nhập thụ động đang đóng góp 32% tổng thu nhập tuần.
        </p>
      </div>
    </ModalWrapper>
  );
};

export const YoutubeModal = ({ onClose, query }: { onClose: () => void, query: string }) => {
  const [videoUrl, setVideoUrl] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!query) return;
    
    let isMounted = true;
    
    fetch('/api/v1/public/youtube', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    })
      .then(res => res.json())
      .then(data => {
        if (!isMounted) return;
        if (data.success && data.data) {
          // Attempt to extract videoId from Composio response
          // Handle both old and new response shapes
          const responseData = data.data.responseData || data.data;
          const items = responseData.items || responseData;
          if (items && items.length > 0) {
            const videoId = items[0].id?.videoId || items[0].id;
            if (videoId && typeof videoId === 'string') {
              setVideoUrl(`https://www.youtube.com/embed/${videoId}?autoplay=1`);
            } else {
               setError('Không tìm thấy Video ID');
            }
          } else {
            setError('Không tìm thấy kết quả nào.');
          }
        } else {
          setError(data.error || 'Lỗi lấy dữ liệu từ Composio');
        }
      })
      .catch(err => {
        if (isMounted) setError(err.message || 'Lỗi mạng');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
      
    return () => { isMounted = false; };
  }, [query]);

  return (
    <ModalWrapper onClose={onClose} widthClass="w-full sm:w-[500px]">
      <h2 className="text-xl font-bold text-cyan-400 mb-4 tracking-wider uppercase border-b border-cyan-900/50 pb-2 flex items-center justify-between">
        <span>YouTube: {query}</span>
        <span className="text-[10px] bg-cyan-900/50 px-2 py-1 rounded-full text-cyan-300">MEDIA.STREAM</span>
      </h2>
      <div className="w-full aspect-video bg-black/60 border border-cyan-500/30 flex items-center justify-center relative overflow-hidden group shadow-[inset_0_0_20px_rgba(6,182,212,0.1)]">
        {/* Decorative corner brackets inside the video container */}
        <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-cyan-400 opacity-50 z-10"></div>
        <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-cyan-400 opacity-50 z-10"></div>
        <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-cyan-400 opacity-50 z-10"></div>
        <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-cyan-400 opacity-50 z-10"></div>

        {loading && (
          <div className="flex flex-col items-center justify-center gap-2">
             <div className="w-8 h-8 rounded-full border-2 border-t-cyan-400 border-cyan-900 animate-spin"></div>
             <span className="text-xs text-cyan-500 font-mono tracking-widest">CONNECTING_COMPOSIO...</span>
          </div>
        )}
        {error && (
          <div className="text-rose-400 text-xs font-mono text-center p-4">
             {error}
          </div>
        )}
        {!loading && !error && videoUrl && (
          <iframe 
            src={videoUrl} 
            className="w-full h-full border-none relative z-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          ></iframe>
        )}
      </div>
      
      <div className="mt-4 p-3 bg-cyan-900/20 border-l-2 border-cyan-500">
        <p className="text-cyan-100/80 text-xs font-mono leading-relaxed">
          <span className="text-cyan-400 font-bold block mb-1">&gt;&gt; SYSTEM_LOG:</span> 
          Lấy dữ liệu thông qua Composio (ca_ruo1xUb-Qf37).
        </p>
      </div>
    </ModalWrapper>
  );
};

export const FacebookModal = ({ onClose }: { onClose: () => void }) => {
  return (
    <ModalWrapper onClose={onClose} widthClass="w-[380px] sm:w-[480px] h-[90vh] sm:h-[95vh] max-h-[1000px]">
      {/* Title placed on top border */}
      <div className="absolute -top-3 left-6 bg-slate-950 px-3 py-1 text-cyan-400 text-xs font-bold tracking-widest uppercase border border-cyan-500/50 rounded shadow-[0_0_10px_rgba(6,182,212,0.3)] flex items-center gap-2 z-40">
        <span>Facebook APP</span>
        <span className="text-[9px] bg-cyan-900/50 px-1.5 py-0.5 rounded text-cyan-300">SOCIAL.NET</span>
      </div>
      
      <div className="flex justify-center flex-1 min-h-0 w-full h-full">
        {/* iPhone 16 Pro Max Frame */}
        <div className="relative h-full aspect-[430/932] max-w-full bg-black rounded-[40px] sm:rounded-[55px] border-[6px] sm:border-[10px] border-slate-800 shadow-[0_0_40px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col">
          
          {/* Hardware Buttons */}
          <div className="absolute -left-[6px] top-[15%] w-[3px] h-[4%] bg-slate-700 rounded-l-md"></div>
          <div className="absolute -left-[6px] top-[22%] w-[3px] h-[7%] bg-slate-700 rounded-l-md"></div>
          <div className="absolute -left-[6px] top-[30%] w-[3px] h-[7%] bg-slate-700 rounded-l-md"></div>
          <div className="absolute -right-[6px] top-[25%] w-[3px] h-[10%] bg-slate-700 rounded-r-md"></div>

          {/* Dynamic Island */}
          <div className="absolute top-[2%] left-1/2 -translate-x-1/2 w-[35%] h-[4%] min-h-[20px] max-h-[30px] bg-black rounded-full z-20 flex items-center justify-between px-2">
            <div className="w-2 h-2 rounded-full bg-slate-800/80 shadow-[inset_0_0_2px_rgba(255,255,255,0.2)] ml-1"></div>
            <div className="w-1 h-1 rounded-full bg-indigo-500/50 mr-1"></div>
          </div>

          {/* Screen Content - Mock Native Facebook App */}
          <div className="w-full h-full bg-slate-100 relative z-10 pt-[10%] pb-[5%] overflow-hidden flex flex-col rounded-[28px] sm:rounded-[40px]">
            
            {/* Facebook Header */}
            <div className="bg-white px-3 pt-1 pb-2 flex justify-between items-center shadow-sm z-10 flex-shrink-0">
              <h1 className="text-blue-600 font-bold text-xl sm:text-2xl tracking-tighter">facebook</h1>
              <div className="flex gap-1.5 sm:gap-2">
                <button className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-800">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                </button>
                <button className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-800">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>
                </button>
              </div>
            </div>

            {/* Scrollable Feed Area */}
            <div className="ai-scrollable flex-1 overflow-y-auto overflow-x-hidden pb-12 sm:pb-16" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
              <style>{`.overflow-y-auto::-webkit-scrollbar { display: none; }`}</style>
              
              {/* Create Post Section */}
              <div className="bg-white p-2.5 sm:p-3 flex gap-2 sm:gap-3 items-center mb-1.5 sm:mb-2">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-indigo-500 overflow-hidden flex-shrink-0 border border-slate-200 flex justify-center items-center text-white font-bold text-xs sm:text-sm">
                  VL
                </div>
                <input type="text" placeholder="Bạn đang nghĩ gì?" className="bg-slate-100 rounded-full px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm flex-1 outline-none text-slate-800" readOnly />
                <button className="text-green-500">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                </button>
              </div>

              {/* Stories Section */}
              <div className="bg-white py-2 px-1.5 sm:py-3 sm:px-2 mb-1.5 sm:mb-2 flex gap-1.5 sm:gap-2 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
                <div className="w-20 h-32 sm:w-24 sm:h-40 flex-shrink-0 rounded-lg sm:rounded-xl relative overflow-hidden bg-slate-200 border border-slate-200 shadow-sm cursor-pointer">
                  <div className="absolute top-0 left-0 w-full h-2/3 bg-indigo-500"></div>
                  <div className="absolute bottom-1.5 sm:bottom-2 left-1/2 -translate-x-1/2 w-6 h-6 sm:w-8 sm:h-8 bg-blue-500 rounded-full border-2 border-white flex items-center justify-center text-white font-bold text-sm sm:text-lg leading-none pb-0.5">+</div>
                  <span className="absolute bottom-1 sm:bottom-2 w-full text-center text-[10px] sm:text-xs font-semibold text-slate-800 z-10 mt-6 scale-90 sm:scale-100">Tạo tin</span>
                </div>
                {[1, 2, 3].map(i => (
                  <div key={i} className="w-20 h-32 sm:w-24 sm:h-40 flex-shrink-0 rounded-lg sm:rounded-xl relative overflow-hidden bg-slate-800 cursor-pointer group">
                    <img src={`https://picsum.photos/seed/fb${i}/200/300`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt="Story" />
                    <div className="absolute top-1.5 sm:top-2 left-1.5 sm:left-2 w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 border-blue-500 overflow-hidden bg-white">
                      <img src={`https://picsum.photos/seed/user${i}/50/50`} className="w-full h-full object-cover" alt="User" />
                    </div>
                    <span className="absolute bottom-1 sm:bottom-2 left-1.5 sm:left-2 text-white text-[10px] sm:text-xs font-semibold drop-shadow-md">Người dùng {i}</span>
                  </div>
                ))}
              </div>

              {/* Posts Feed */}
              {[
                { name: "J.A.V.I.T.S AI", time: "Vừa xong", text: "Giao diện Native App mô phỏng Facebook siêu nét, tối ưu responsive trên mọi kích thước màn hình!", likes: 999, comments: 120 },
                { name: "Cộng đồng Dev", time: "2 giờ trước", text: "Lập trình React JS thật thú vị. Bạn có đồng ý không?", img: "https://picsum.photos/seed/tech/400/300", likes: 856, comments: 234 },
              ].map((post, i) => (
                <div key={i} className="bg-white mb-1.5 sm:mb-2 pb-1.5 sm:pb-2">
                  <div className="p-2 sm:p-3 flex justify-between items-start">
                    <div className="flex gap-2 items-center">
                      <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-slate-200 overflow-hidden">
                        <img src={`https://picsum.photos/seed/puser${i}/50/50`} className="w-full h-full object-cover" alt="User" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-xs sm:text-sm text-slate-800">{post.name}</h4>
                        <div className="flex items-center text-[10px] sm:text-xs text-slate-500">
                          <span>{post.time}</span>
                          <span className="mx-1">•</span>
                          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                        </div>
                      </div>
                    </div>
                    <button className="text-slate-500">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
                    </button>
                  </div>
                  
                  <div className="px-2.5 sm:px-3 pb-1.5 sm:pb-2 text-[11px] sm:text-sm leading-relaxed text-slate-800">
                    {post.text}
                  </div>
                  
                  {post.img && (
                    <div className="w-full max-h-[200px] sm:max-h-[300px] overflow-hidden bg-slate-100">
                      <img src={post.img} className="w-full object-cover" alt="Post content" />
                    </div>
                  )}
                  
                  <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 flex justify-between text-slate-500 text-[10px] sm:text-xs border-b border-slate-100 mx-2.5 sm:mx-3">
                    <div className="flex items-center gap-1">
                      <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-blue-500 flex items-center justify-center text-white">
                        <svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>
                      </div>
                      <span>{post.likes}</span>
                    </div>
                    <span>{post.comments} bình luận</span>
                  </div>
                  
                  <div className="flex justify-between px-3 sm:px-4 pt-1">
                    <button className="flex items-center gap-1.5 sm:gap-2 text-slate-600 text-[10px] sm:text-sm py-1 sm:py-1.5 font-medium hover:bg-slate-50 px-2 rounded-md transition-colors">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>
                      Thích
                    </button>
                    <button className="flex items-center gap-1.5 sm:gap-2 text-slate-600 text-[10px] sm:text-sm py-1 sm:py-1.5 font-medium hover:bg-slate-50 px-2 rounded-md transition-colors">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                      Bình luận
                    </button>
                    <button className="flex items-center gap-1.5 sm:gap-2 text-slate-600 text-[10px] sm:text-sm py-1 sm:py-1.5 font-medium hover:bg-slate-50 px-2 rounded-md transition-colors">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
                      Chia sẻ
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Navigation */}
            <div className="absolute bottom-0 left-0 w-full bg-white border-t border-slate-200 px-3 sm:px-4 py-1.5 sm:py-2 flex justify-between items-center z-20 pb-4 sm:pb-6">
              <button className="text-blue-600 flex flex-col items-center">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
              </button>
              <button className="text-slate-500 flex flex-col items-center">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12h20"/><path d="M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="m4 8 16-4"/><path d="m8.86 6.78-.45-1.81a2 2 0 0 1 1.45-2.43l1.94-.48a2 2 0 0 1 2.43 1.46l.45 1.8"/></svg>
              </button>
              <button className="text-slate-500 flex flex-col items-center relative">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M16 16s-1.5-2-4-2-4 2-4 2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 sm:w-4 sm:h-4 bg-red-500 rounded-full text-[8px] sm:text-[10px] text-white flex items-center justify-center font-bold">3</span>
              </button>
              <button className="text-slate-500 flex flex-col items-center">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              </button>
              <button className="text-slate-500 flex flex-col items-center">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
              </button>
            </div>
          </div>

          {/* Home Indicator */}
          <div className="absolute bottom-[2%] left-1/2 -translate-x-1/2 w-[30%] h-[3px] bg-slate-300/50 rounded-full z-20 pointer-events-none"></div>
        </div>
      </div>
    </ModalWrapper>
  );
};

export const TutorModal = ({ onClose }: { onClose: () => void }) => {
  const [selectedTutor, setSelectedTutor] = React.useState<number | null>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleSwipeLeft = () => {
      if (listRef.current) {
        // Vẫy tay sang trái -> Cuộn nội dung sang phải để xem item tiếp theo
        listRef.current.scrollBy({ left: 260, behavior: 'smooth' });
      }
    };
    const handleSwipeRight = () => {
      if (listRef.current) {
        // Vẫy tay sang phải -> Cuộn nội dung về bên trái
        listRef.current.scrollBy({ left: -260, behavior: 'smooth' });
      }
    };

    window.addEventListener('aiswipe_left', handleSwipeLeft);
    window.addEventListener('aiswipe_right', handleSwipeRight);
    
    return () => {
      window.removeEventListener('aiswipe_left', handleSwipeLeft);
      window.removeEventListener('aiswipe_right', handleSwipeRight);
    };
  }, []);

  const tutors = [
    {
      id: 1,
      name: "Nguyễn Vũ Linh",
      subject: "Tiếng Anh Giao Tiếp",
      rating: "4.9",
      experience: "5 năm kinh nghiệm",
      avatar: "https://picsum.photos/seed/tutor1/150/150",
      description: "Chuyên luyện thi IELTS và tiếng Anh giao tiếp cho người đi làm.",
      education: "Thạc sĩ TESOL - Đại học Melbourne",
      price: "250.000đ/giờ",
      skills: ["IELTS", "Giao tiếp", "Business English"],
      location: { lat: 21.0285, lon: 105.8542, address: "Quận Hoàn Kiếm, Hà Nội" }
    },
    {
      id: 2,
      name: "Trần Mai Anh",
      subject: "Tiếng Anh Trẻ Em",
      rating: "4.8",
      experience: "3 năm kinh nghiệm",
      avatar: "https://picsum.photos/seed/tutor2/150/150",
      description: "Yêu trẻ nhỏ, phương pháp học qua trò chơi sinh động.",
      education: "Cử nhân Sư phạm Tiếng Anh - ĐH Sư Phạm HN",
      price: "180.000đ/giờ",
      skills: ["Starters", "Movers", "Flyers"],
      location: { lat: 21.0031, lon: 105.8201, address: "Quận Đống Đa, Hà Nội" }
    },
    {
      id: 3,
      name: "Lê Hoàng Yến",
      subject: "IELTS Intensive",
      rating: "5.0",
      experience: "7 năm kinh nghiệm",
      avatar: "https://picsum.photos/seed/tutor3/150/150",
      description: "Cựu giám khảo IELTS, cam kết đầu ra 7.0+.",
      education: "Cử nhân Ngôn ngữ Anh - ĐH KHXH&NV",
      price: "400.000đ/giờ",
      skills: ["IELTS Writing", "IELTS Speaking"],
      location: { lat: 10.7626, lon: 106.6601, address: "Quận 10, TP. Hồ Chí Minh" }
    },
    {
      id: 4,
      name: "Phạm Quang Dũng",
      subject: "Tiếng Anh Căn Bản",
      rating: "4.7",
      experience: "2 năm kinh nghiệm",
      avatar: "https://picsum.photos/seed/tutor4/150/150",
      description: "Giúp lấy lại gốc tiếng Anh nhanh chóng cho sinh viên.",
      education: "Sinh viên năm cuối ĐH Ngoại Thương",
      price: "150.000đ/giờ",
      skills: ["Ngữ pháp", "Phát âm", "TOEIC"],
      location: { lat: 21.0383, lon: 105.7828, address: "Quận Cầu Giấy, Hà Nội" }
    },
    {
      id: 5,
      name: "Đặng Thị Hương",
      subject: "Tiếng Anh Thi THPT",
      rating: "4.9",
      experience: "10 năm kinh nghiệm",
      avatar: "https://picsum.photos/seed/tutor5/150/150",
      description: "Giáo viên chuyên trách luyện thi THPT Quốc Gia.",
      education: "Thạc sĩ Ngôn ngữ học - ĐH Quốc Gia",
      price: "300.000đ/giờ",
      skills: ["Luyện đề", "Ngữ pháp chuyên sâu"],
      location: { lat: 10.7960, lon: 106.6775, address: "Quận Phú Nhuận, TP. Hồ Chí Minh" }
    }
  ];

  const selected = selectedTutor ? tutors.find(t => t.id === selectedTutor) : null;

  return (
    <ModalWrapper onClose={onClose} widthClass="w-[90vw] max-w-[800px]">
      <div className="flex items-center justify-between border-b border-cyan-900/50 pb-2 mb-4">
        <h2 className="text-xl font-bold text-cyan-400 tracking-wider uppercase">
          {selectedTutor ? "Hồ Sơ Gia Sư" : "Tìm Gia Sư Tiếng Anh"}
        </h2>
        {selectedTutor && (
          <button 
            onClick={(e) => { e.stopPropagation(); setSelectedTutor(null); }}
            className="text-xs bg-cyan-900/40 hover:bg-cyan-800 text-cyan-300 px-3 py-1.5 rounded border border-cyan-700/50 transition-colors flex items-center gap-1 z-20"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
            Quay lại
          </button>
        )}
      </div>

      {!selectedTutor ? (
        <div className="relative">
          <div ref={listRef} className="flex flex-nowrap overflow-x-auto gap-4 pb-4 px-2 snap-x snap-mandatory ai-scrollable" style={{ scrollbarWidth: 'thin', scrollbarColor: '#06b6d4 transparent' }}>
            {tutors.map(tutor => (
              <div 
                key={tutor.id} 
                onClick={(e) => { e.stopPropagation(); setSelectedTutor(tutor.id); }}
                className="flex-none w-[240px] bg-cyan-950/30 border border-cyan-800/50 rounded-xl overflow-hidden hover:border-cyan-400/80 hover:shadow-[0_0_15px_rgba(6,182,212,0.4)] transition-all cursor-pointer snap-center group"
              >
                <div className="h-24 bg-gradient-to-br from-indigo-900/80 to-cyan-900/80 relative">
                  <div className="absolute -bottom-8 left-4 w-16 h-16 rounded-full border-2 border-cyan-500 overflow-hidden bg-slate-800">
                    <img src={tutor.avatar} alt={tutor.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                  </div>
                  <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] font-bold text-amber-400 flex items-center gap-1 border border-amber-500/30">
                    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    {tutor.rating}
                  </div>
                </div>
                <div className="pt-10 p-4">
                  <h3 className="font-bold text-cyan-50 text-sm">{tutor.name}</h3>
                  <p className="text-xs text-cyan-400 font-mono mt-0.5 mb-2">{tutor.subject}</p>
                  <p className="text-[11px] text-cyan-200/70 line-clamp-2 min-h-[32px]">{tutor.description}</p>
                  
                  <div className="mt-3 pt-3 border-t border-cyan-900/50 flex justify-between items-center">
                    <span className="text-[10px] text-slate-400 bg-slate-900/50 px-2 py-1 rounded">{tutor.experience}</span>
                    <span className="text-[11px] font-bold text-emerald-400">{tutor.price}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-12 h-full bg-gradient-to-l from-cyan-950/80 to-transparent pointer-events-none"></div>
        </div>
      ) : selected ? (
        <div className="flex flex-col sm:flex-row gap-6 animate-in fade-in slide-in-from-right-8 duration-300 overflow-y-auto ai-scrollable max-h-[60vh] pr-2" style={{ scrollbarWidth: 'thin' }}>
          <div className="sm:w-1/3 flex flex-col items-center text-center space-y-3">
            <div className="w-32 h-32 rounded-full border-4 border-cyan-500/50 overflow-hidden shadow-[0_0_20px_rgba(6,182,212,0.3)]">
              <img src={selected.avatar} alt={selected.name} className="w-full h-full object-cover" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">{selected.name}</h3>
              <div className="flex items-center justify-center gap-1 text-amber-400 mt-1">
                {[...Array(5)].map((_, i) => (
                  <svg key={i} xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill={i < Math.floor(parseFloat(selected.rating)) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                ))}
                <span className="text-xs ml-1 font-mono text-amber-200">({selected.rating})</span>
              </div>
            </div>
            <button className="w-full py-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-sm font-bold rounded-lg shadow-[0_0_15px_rgba(6,182,212,0.4)] transition-all">
              Đặt Lịch Học
            </button>
          </div>
          
          <div className="sm:w-2/3 space-y-4 pb-4">
            <div className="bg-cyan-950/30 p-4 rounded-xl border border-cyan-800/30">
              <h4 className="text-xs uppercase tracking-widest text-cyan-500 mb-2 font-bold">Chuyên môn</h4>
              <p className="text-cyan-50 text-lg">{selected.subject}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                {selected.skills.map((skill, idx) => (
                  <span key={idx} className="text-[10px] bg-cyan-900/50 text-cyan-300 border border-cyan-700/50 px-2 py-1 rounded-full">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-cyan-950/30 p-3 rounded-xl border border-cyan-800/30">
                <h4 className="text-[10px] uppercase tracking-widest text-slate-400 mb-1">Học phí</h4>
                <p className="text-sm font-bold text-emerald-400">{selected.price}</p>
              </div>
              <div className="bg-cyan-950/30 p-3 rounded-xl border border-cyan-800/30">
                <h4 className="text-[10px] uppercase tracking-widest text-slate-400 mb-1">Kinh nghiệm</h4>
                <p className="text-sm font-bold text-cyan-200">{selected.experience}</p>
              </div>
            </div>
            
            <div className="bg-cyan-950/30 p-4 rounded-xl border border-cyan-800/30">
              <h4 className="text-xs uppercase tracking-widest text-cyan-500 mb-2 font-bold">Học vấn & Chứng chỉ</h4>
              <p className="text-sm text-cyan-100/90">{selected.education}</p>
            </div>
            
            <div className="bg-cyan-950/30 p-4 rounded-xl border border-cyan-800/30">
              <h4 className="text-xs uppercase tracking-widest text-cyan-500 mb-2 font-bold">Giới thiệu chung</h4>
              <p className="text-sm text-cyan-100/80 leading-relaxed">{selected.description}</p>
            </div>
            
            {selected.location && (
              <div className="bg-cyan-950/30 p-4 rounded-xl border border-cyan-800/30 relative overflow-hidden group">
                <h4 className="text-xs uppercase tracking-widest text-cyan-500 mb-2 font-bold flex items-center justify-between">
                  Vị trí giảng dạy
                  <span className="text-[10px] text-emerald-400 bg-emerald-900/30 px-2 py-0.5 rounded border border-emerald-500/30">MAP_CONNECTED</span>
                </h4>
                <p className="text-sm text-cyan-100/90 mb-3">{selected.location.address}</p>
                <div className="w-full h-[180px] rounded-lg overflow-hidden border border-cyan-500/30 shadow-[inset_0_0_10px_rgba(6,182,212,0.2)]">
                  <iframe 
                    width="100%" 
                    height="100%" 
                    frameBorder="0" 
                    scrolling="no" 
                    marginHeight={0} 
                    marginWidth={0} 
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${selected.location.lon-0.01},${selected.location.lat-0.01},${selected.location.lon+0.01},${selected.location.lat+0.01}&layer=mapnik&marker=${selected.location.lat},${selected.location.lon}`} 
                    className="opacity-80 hover:opacity-100 transition-opacity"
                  ></iframe>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </ModalWrapper>
  );
};
