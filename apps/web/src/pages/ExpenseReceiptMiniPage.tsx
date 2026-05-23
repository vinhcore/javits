import { useState, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '@/shared/lib/api';
import { formatMoney } from '@/shared/lib/format';
import { Card } from '@/shared/ui/Card';
import { cn } from '@/shared/lib/cn';
import { useAuthStore, type AuthUser } from '@/shared/lib/auth-store';
import JSZip from 'jszip';

interface BudgetStatus {
  categoryId: string;
  categoryName: string;
  categoryCode: string | null;
  spent: number;
  budgetCap: number | null;
  percentUsed: number | null;
  isOverBudget: boolean;
  icon?: string | null;
}

interface MonthlyFinancialSummary {
  period: string;
  userName: string | null;
  totalSpent: number;
  totalBudget: number;
  totalRemaining: number;
  todayTotal: number;
  categories: BudgetStatus[];
}

interface MiniNode {
  id: string;
  label: string;
  type: 'vault' | 'category' | 'date' | 'expense';
  x: number;
  y: number;
  color: string;
  size: number;
}

interface MiniLink {
  source: string;
  target: string;
}

function MiniLocalGraphView({
  amount,
  categoryCode,
  categoryName,
  categoryIcon,
  note,
  spentAt,
}: {
  amount: number;
  categoryCode: string;
  categoryName: string;
  categoryIcon: string;
  note: string;
  spentAt: string;
}) {
  const [nodes, setNodes] = useState<MiniNode[]>([]);
  const [links, setLinks] = useState<MiniLink[]>([]);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const dragOffset = useRef({ x: 0, y: 0 });
  const dragPos = useRef<{ x: number; y: number } | null>(null);

  // Initialize
  useEffect(() => {
    const dateStr = spentAt.slice(0, 10);
    const amountStr = amount.toLocaleString('vi-VN') + 'đ';
    const label = note !== '—' && note.trim() !== '' ? `📄 ${note}` : `💰 ${amountStr}`;

    const initialNodes: MiniNode[] = [
      { id: 'vault', label: '📂 Vault Core', type: 'vault', x: 200, y: 150, color: '#ffffff', size: 11 },
      { id: 'category', label: `${categoryIcon} #${categoryCode}`, type: 'category', x: 120, y: 80, color: '#06b6d4', size: 9 },
      { id: 'date', label: `📅 ${dateStr}`, type: 'date', x: 280, y: 80, color: '#f59e0b', size: 8 },
      { id: 'expense', label, type: 'expense', x: 200, y: 220, color: '#a855f7', size: 6.5 },
    ];

    const initialLinks: MiniLink[] = [
      { source: 'category', target: 'vault' },
      { source: 'date', target: 'vault' },
      { source: 'expense', target: 'category' },
      { source: 'expense', target: 'date' },
    ];

    setNodes(initialNodes);
    setLinks(initialLinks);
  }, [amount, categoryCode, categoryName, categoryIcon, note, spentAt]);

  // Physics Loop
  useEffect(() => {
    let animationFrameId: number;

    const updatePhysics = () => {
      setNodes((prevNodes) => {
        if (prevNodes.length === 0) return prevNodes;
        const updated = prevNodes.map(n => ({ ...n }));

        // Apply direct dragging position update in physics frame to avoid delay
        if (draggedNodeId && dragPos.current) {
          const dNode = updated.find(n => n.id === draggedNodeId);
          if (dNode) {
            dNode.x = dragPos.current.x;
            dNode.y = dragPos.current.y;
          }
        }

        // 1. Repulsion between all nodes
        for (let i = 0; i < updated.length; i++) {
          for (let j = i + 1; j < updated.length; j++) {
            const nI = updated[i];
            const nJ = updated[j];
            if (!nI || !nJ) continue;

            const dx = nJ.x - nI.x;
            const dy = nJ.y - nI.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const minDistance = 75;

            if (dist < minDistance) {
              const force = (minDistance - dist) * 0.05;
              const fx = (dx / dist) * force;
              const fy = (dy / dist) * force;

              if (nI.id !== draggedNodeId && nI.type !== 'vault') {
                nI.x -= fx;
                nI.y -= fy;
              }
              if (nJ.id !== draggedNodeId && nJ.type !== 'vault') {
                nJ.x += fx;
                nJ.y += fy;
              }
            }
          }
        }

        // 2. Spring forces on links
        links.forEach((link) => {
          const sourceNode = updated.find(n => n.id === link.source);
          const targetNode = updated.find(n => n.id === link.target);
          if (!sourceNode || !targetNode) return;

          const dx = targetNode.x - sourceNode.x;
          const dy = targetNode.y - sourceNode.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const springLength = 80;
          const springK = 0.04;

          const force = (dist - springLength) * springK;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;

          if (sourceNode.id !== draggedNodeId && sourceNode.type !== 'vault') {
            sourceNode.x += fx;
            sourceNode.y += fy;
          }
          if (targetNode.id !== draggedNodeId && targetNode.type !== 'vault') {
            targetNode.x -= fx;
            targetNode.y -= fy;
          }
        });

        // 3. Center gravity attraction
        const centerX = 200;
        const centerY = 150;
        updated.forEach((node) => {
          if (node.id === draggedNodeId) return;
          if (node.type === 'vault') {
            node.x += (centerX - node.x) * 0.15;
            node.y += (centerY - node.y) * 0.15;
            return;
          }

          node.x += (centerX - node.x) * 0.02;
          node.y += (centerY - node.y) * 0.02;

          node.x = Math.max(30, Math.min(370, node.x));
          node.y = Math.max(30, Math.min(270, node.y));
        });

        return updated;
      });

      animationFrameId = requestAnimationFrame(updatePhysics);
    };

    animationFrameId = requestAnimationFrame(updatePhysics);
    return () => cancelAnimationFrame(animationFrameId);
  }, [draggedNodeId, links]);

  const handleMouseDown = (nodeId: string, e: React.MouseEvent | React.TouchEvent) => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;

    const svg = (e.currentTarget as any).ownerSVGElement as SVGSVGElement | null;
    if (!svg) return;

    let clientX = 0;
    let clientY = 0;
    if ('touches' in e) {
      if (e.touches && e.touches[0]) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else {
        return;
      }
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;

    const ctm = svg.getScreenCTM();
    if (!ctm) return;

    const svgPoint = point.matrixTransform(ctm.inverse());
    dragOffset.current = {
      x: svgPoint.x - node.x,
      y: svgPoint.y - node.y,
    };
    dragPos.current = {
      x: node.x,
      y: node.y,
    };

    setDraggedNodeId(nodeId);
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) => {
    if (!draggedNodeId) return;

    const svg = e.currentTarget;
    let clientX = 0;
    let clientY = 0;
    if ('touches' in e) {
      if (e.touches && e.touches[0]) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else {
        return;
      }
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;

    const ctm = svg.getScreenCTM();
    if (!ctm) return;

    const svgPoint = point.matrixTransform(ctm.inverse());
    const x = svgPoint.x - dragOffset.current.x;
    const y = svgPoint.y - dragOffset.current.y;

    dragPos.current = { x, y };
  };

  const handleMouseUpOrLeave = () => {
    setDraggedNodeId(null);
    dragPos.current = null;
  };

  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 backdrop-blur-md relative overflow-hidden mb-6">
      <div className="absolute top-2 left-3 text-[0.6rem] font-bold uppercase tracking-widest text-zinc-500 flex items-center gap-1.5 z-10 select-none">
        <span className="h-2 w-2 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.5)] animate-pulse" />
        🕸️ Interactive Obsidian Graph
      </div>
      
      <svg
        className="w-full h-[240px] cursor-grab active:cursor-grabbing select-none"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        onTouchMove={handleMouseMove}
        onTouchEnd={handleMouseUpOrLeave}
        viewBox="0 0 400 300"
      >
        <defs>
          <filter id="glow-mini" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Links */}
        {links.map((link, idx) => {
          const sourceNode = nodes.find((n) => n.id === link.source);
          const targetNode = nodes.find((n) => n.id === link.target);
          if (!sourceNode || !targetNode) return null;

          return (
            <line
              key={idx}
              x1={sourceNode.x}
              y1={sourceNode.y}
              x2={targetNode.x}
              y2={targetNode.y}
              stroke="rgba(168, 85, 247, 0.22)"
              strokeWidth="1.2"
            />
          );
        })}

        {/* Nodes */}
        {nodes.map((node) => (
          <g
            key={node.id}
            transform={`translate(${node.x}, ${node.y})`}
            onMouseDown={(e) => handleMouseDown(node.id, e)}
            onTouchStart={(e) => handleMouseDown(node.id, e)}
            className="group cursor-pointer"
          >
            <circle
              r={node.size + 5}
              fill="transparent"
              stroke={node.color}
              strokeWidth="1.2"
              strokeDasharray="4 2"
              className="opacity-0 group-hover:opacity-30 transition-opacity duration-300 animate-spin"
              style={{ animationDuration: '10s' }}
            />
            <circle
              r={node.size}
              fill={node.color}
              filter="url(#glow-mini)"
              className="transition-transform duration-200 group-hover:scale-110 shadow-lg"
              style={{
                filter: `drop-shadow(0 0 5px ${node.color})`,
              }}
            />
            <text
              y={node.size + 13}
              textAnchor="middle"
              fill="#e4e4e7"
              className="text-[0.58rem] font-medium font-mono select-none pointer-events-none drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.9)]"
            >
              {node.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="text-[0.5rem] text-zinc-500 font-mono text-center select-none">
        💡 Chạm và kéo các nút để xem vật lý đàn hồi
      </div>
    </div>
  );
}

export function ExpenseReceiptMiniPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'receipt' | 'insights' | 'obsidian'>('receipt');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  
  const { user, setSession, clear: clearAuth } = useAuthStore();
  
  const amountStr = searchParams.get('amount');
  const amount = amountStr ? parseFloat(amountStr) : 0;
  const categoryStr = searchParams.get('category') || 'Không rõ';
  const note = searchParams.get('note') || '—';
  const expenseId = searchParams.get('expenseId');

  const { data: liveExpenseData } = useQuery({
    queryKey: ['expenses', expenseId, user?.id],
    queryFn: () => api.get<{ expense: any; markdown: string }>(`/api/v1/expenses/${expenseId}`),
    enabled: !!expenseId && !!user && !isAuthenticating,
  });

  const generateClientMarkdown = () => {
    const amountStr = amount.toLocaleString('vi-VN');
    const spentDate = new Date();
    const timeStr = spentDate.toLocaleTimeString('vi-VN') + ', ' + spentDate.toLocaleDateString('vi-VN');
    const categoryCode = categoryData?.categoryCode || 'misc';
    const categoryName = catName;
    const categoryIcon = categoryData?.icon || '📦';
    
    return `---
type: expense
amount: ${amount}
currency: VND
category: ${categoryCode}
spentAt: ${spentDate.toISOString()}
tags:
  - expense/${categoryCode}
  - source/bot
---

# 💸 Chi tiêu: ${amountStr} VND (${note})

> [!info] Chi tiết giao dịch
> - **Số tiền:** ==${amountStr} VND==
> - **Hạng mục:** ${categoryIcon} ${categoryName} (\`${categoryCode}\`)
> - **Thời gian:** ${timeStr}
> - **Ghi chú:** ${note}
> - **Nguồn:** BOT 🤖

%% 
Mã giao dịch: \`exp-preview-only\`
%%`;
  };

  const handleCopyMarkdown = () => {
    const md = liveExpenseData?.markdown || generateClientMarkdown();
    navigator.clipboard.writeText(md);
    alert('Đã sao chép Obsidian Markdown vào Clipboard! 🎉');
  };

  const handleDownloadNote = () => {
    const md = liveExpenseData?.markdown || generateClientMarkdown();
    const categoryCode = categoryData?.categoryCode || 'misc';
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `${dateStr}_${categoryCode}.md`;

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportVault = async () => {
    try {
      const response = await api.get<{ notes: Array<{ path: string; content: string }> }>('/api/v1/expenses/export');
      const zip = new JSZip();
      
      response.notes.forEach((note) => {
        zip.file(note.path, note.content);
      });
      
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Javits_Obsidian_Vault.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      alert('Đã xuất thành công toàn bộ Vault chi tiêu của bạn thành file Javits_Obsidian_Vault.zip! 🎒 Hãy giải nén và mở trong Obsidian.');
    } catch (err) {
      console.error('Failed to export vault:', err);
      alert('Có lỗi khi tải vault chi tiêu. Hãy chắc chắn bạn đã đồng bộ tài khoản!');
    }
  };

  const handleClose = () => {
    // @ts-ignore - Telegram WebApp SDK
    window.Telegram?.WebApp?.close();
  };

  const handleLogout = () => {
    clearAuth();
    queryClient.clear();
    navigate('/login');
  };

  // Telegram Auto-login logic
  useEffect(() => {
    // @ts-ignore
    const tg = window.Telegram?.WebApp;
    const initData = tg?.initData;
    
    if (initData && !isAuthenticating && !user) {
      const attemptAutoLogin = async () => {
        try {
          setIsAuthenticating(true);
          setAuthError(null);
          const session = await api.post<{ access: string; refresh: string; user: AuthUser }>(
            '/api/v1/auth/telegram',
            { initData }
          );
          
          setSession(session.user, session.access, session.refresh);
          queryClient.invalidateQueries({ queryKey: ['money'] });
        } catch (err: any) {
          console.error('Telegram auto-login failed:', err);
          if (err.status === 404) {
            setAuthError('unlinked');
          } else {
            setAuthError('failed');
          }
        } finally {
          setIsAuthenticating(false);
        }
      };

      attemptAutoLogin();
    }
  }, [user]); 

  // Fallback redirect ONLY if no Telegram environment at all
  useEffect(() => {
    // @ts-ignore
    const hasTg = !!window.Telegram?.WebApp?.initData;
    if (!user && !hasTg && !isAuthenticating && !authError) {
      navigate('/login');
    }
  }, [user, isAuthenticating, navigate, authError]);

  const { data: summary, isLoading, error: queryError } = useQuery({
    queryKey: ['money', 'summary', user?.id],
    queryFn: () => api.get<MonthlyFinancialSummary>('/api/v1/money/summary'),
    enabled: !!user && !isAuthenticating,
  });

  if (isLoading || isAuthenticating) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-paper text-ink-soft">
        <span className="pulse-dot mb-4 h-3 w-3 bg-vermilion shadow-[0_0_15px_oklch(0.65_0.25_25)]" />
        <span className="font-mono text-[0.7rem] uppercase tracking-widest animate-pulse">
          {isAuthenticating ? 'Syncing Telegram...' : 'Loading Data...'}
        </span>
      </div>
    );
  }

  if (authError === 'unlinked' || (!user && !isAuthenticating)) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-paper px-8 text-center">
        <span className="mb-6 text-5xl">🔗</span>
        <h2 className="mb-3 font-display text-xl font-bold uppercase tracking-tight text-ink">Chưa kết nối tài khoản</h2>
        <p className="mb-8 text-sm leading-relaxed text-ink-soft">
          Telegram của bạn chưa được liên kết với Javits. Hãy quay lại Bot và thực hiện lệnh <code className="bg-paper-3 px-1.5 py-0.5 rounded text-vermilion">/start</code> để bắt đầu.
        </p>
        <div className="flex flex-col gap-3 w-full max-w-[240px]">
          <button 
            onClick={handleClose}
            className="rounded-xl bg-vermilion py-4 font-mono text-[0.75rem] font-bold uppercase tracking-widest text-paper shadow-glow active:scale-95 transition-transform"
          >
            Quay lại Bot
          </button>
          <button 
            onClick={() => navigate('/login')}
            className="text-[0.65rem] font-mono uppercase tracking-widest text-ink-faint hover:text-ink transition-colors"
          >
            Hoặc đăng nhập thủ công
          </button>
        </div>
      </div>
    );
  }

  if (queryError || authError === 'failed') {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-paper px-8 text-center">
        <span className="mb-4 text-4xl">⚠️</span>
        <h2 className="mb-2 font-display text-lg font-bold">Lỗi xác thực</h2>
        <p className="mb-6 text-sm text-ink-soft">Không thể tự động đăng nhập qua Telegram. Thử lại sau hoặc dùng Google.</p>
        <button 
          onClick={() => navigate('/login')}
          className="rounded-xl bg-paper-3 border border-ink/10 px-8 py-3 font-mono text-[0.7rem] font-bold uppercase tracking-widest text-ink shadow-sm"
        >
          Đăng nhập thủ công
        </button>
      </div>
    );
  }

  // Find current category data
  const categoryData = summary?.categories.find(
    (c) => c.categoryName.toLowerCase() === categoryStr.toLowerCase() || c.categoryCode === categoryStr.toLowerCase()
  );

  const catName = categoryData?.categoryName || categoryStr;
  const budgetCap = categoryData?.budgetCap || 0;
  const spent = categoryData?.spent || 0;
  
  // Category calculations
  const remaining = Math.max(0, budgetCap - spent);
  const percentUsed = budgetCap > 0 ? Math.min(100, Math.round((spent / budgetCap) * 100)) : 0;
  const isOver = spent > budgetCap && budgetCap > 0;

  // Global calculations
  const totalSpent = summary?.totalSpent || 0;
  const totalBudget = summary?.totalBudget || 0;
  const totalPercent = totalBudget > 0 ? Math.min(100, Math.round((totalSpent / totalBudget) * 100)) : 0;

  // Days remaining
  const today = new Date();
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const remainingDays = lastDay.getDate() - today.getDate() + 1;
  const dailyRemaining = remainingDays > 0 ? Math.floor(remaining / remainingDays) : remaining;

  return (
    <div className="min-h-screen bg-paper pb-24 font-sans text-ink selection:bg-vermilion/20 overflow-x-hidden">
      {/* Dynamic Header */}
      <div className="sticky top-0 z-10 bg-paper/80 backdrop-blur-xl border-b border-[oklch(1_0_0_/_0.06)] px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <span className="h-2 w-2 flex-shrink-0 rounded-full bg-vermilion animate-pulse shadow-[0_0_8px_oklch(0.65_0.25_25)]" />
            <div className="flex flex-col min-w-0">
               <span className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-ink-soft truncate">
                 {summary?.userName || 'Tài khoản Javits'}
               </span>
               <span className="font-display text-[0.65rem] font-bold uppercase tracking-widest text-ink/40">
                 {activeTab === 'receipt' ? 'Transaction' : 'Insights'}
               </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={handleLogout}
              className="group flex h-8 w-8 items-center justify-center rounded-lg bg-paper-3 hover:bg-vermilion/10 transition-colors"
              title="Đăng xuất"
            >
              <svg className="w-4 h-4 text-ink-faint group-hover:text-vermilion" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
            <span className="font-mono text-[0.65rem] text-ink-faint whitespace-nowrap">
              {new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}
            </span>
          </div>
        </div>
      </div>

      <main className="px-4 py-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        {activeTab === 'receipt' ? (
          /* RECEIPT VIEW */
          <Card className="mx-auto max-w-md border-[oklch(1_0_0_/_0.06)] bg-paper shadow-[0_32px_64px_-16px_oklch(0_0_0_/_0.2)] relative overflow-hidden p-8">
            <div className="absolute top-0 right-0 p-4">
              <span className="text-3xl opacity-20 filter grayscale">📈</span>
            </div>

            <div className="mb-8 border-b border-[oklch(1_0_0_/_0.06)] pb-6 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-vermilion/5 text-vermilion shadow-inner">
                <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 14l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h1 className="font-display text-[1rem] font-bold uppercase tracking-[0.25em] text-ink">
                Cập nhật chi tiêu
              </h1>
              <h2 className="mt-2 font-serif italic text-vermilion text-2xl">
                {catName}
              </h2>
            </div>

            <div className="space-y-6 mb-8">
              <div className="flex justify-between items-end border-b border-dashed border-ink/5 pb-4">
                <span className="text-ink-soft text-[0.65rem] uppercase tracking-widest">💰 Ngân sách mục</span>
                <span className="font-mono text-ink text-sm">
                  {budgetCap > 0 ? formatMoney(budgetCap, 'VND', 'vi-VN') : '—'}
                </span>
              </div>

              <div className="flex justify-between items-end border-b border-dashed border-ink/5 pb-4">
                <span className="text-ink-soft text-[0.65rem] uppercase tracking-widest">💸 Vừa chi</span>
                <div className="text-right">
                  <div className="font-mono text-vermilion font-bold text-2xl tracking-tight">
                    {formatMoney(amount, 'VND', 'vi-VN')}
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-start pt-2">
                <span className="text-ink-soft text-[0.65rem] uppercase tracking-widest pt-1">📝 Nội dung</span>
                <span className="text-ink-2 text-right max-w-[60%] font-serif italic leading-relaxed text-sm">{note}</span>
              </div>
            </div>

            <div className="rounded-2xl bg-paper-2 p-6 border border-ink/5 shadow-inner">
              <h3 className="mb-4 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-ink-soft flex items-center gap-2">
                <span className="h-1 w-1 bg-moss rounded-full" /> Tình trạng danh mục
              </h3>
              
              <div className="space-y-4">
                <div className="flex justify-between items-baseline text-sm">
                  <span className="text-ink-2">Đã dùng {percentUsed}%</span>
                  <span className={cn("font-mono font-bold", isOver ? "text-vermilion" : "text-ink")}>
                    {formatMoney(spent, 'VND', 'vi-VN')}
                  </span>
                </div>
                
                {budgetCap > 0 && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-3 shadow-inner">
                    <div
                      className={cn("h-full rounded-full transition-all duration-1000 ease-out", isOver ? 'bg-vermilion' : 'bg-moss')}
                      style={{ width: `${Math.min(100, percentUsed)}%` }}
                    />
                  </div>
                )}

                <div className="flex justify-between text-[0.7rem] pt-2 border-t border-ink/5">
                  <span className="text-ink-soft">Dự kiến còn lại</span>
                  <span className={cn("font-mono font-semibold", isOver ? "text-vermilion" : "text-moss")}>
                    {formatMoney(remaining, 'VND', 'vi-VN')}
                  </span>
                </div>
              </div>
            </div>

            {budgetCap > 0 && remaining > 0 && !isOver && (
              <div className="mt-6 rounded-xl border border-moss/10 bg-moss/5 px-4 py-3 text-[0.75rem] text-ink-2 flex items-start gap-3">
                <span className="text-lg leading-none">💡</span>
                <p className="font-serif italic leading-relaxed">
                  Bạn còn khoảng <strong className="font-mono text-moss font-bold">{formatMoney(dailyRemaining, 'VND', 'vi-VN')}</strong>/ngày để duy trì ngân sách mục này.
                </p>
              </div>
            )}
            
            {isOver && (
              <div className="mt-6 rounded-xl border border-vermilion/20 bg-vermilion/5 px-4 py-3 text-[0.75rem] text-vermilion flex items-start gap-3">
                <span className="text-lg leading-none">⚠️</span>
                <p className="font-bold leading-relaxed">
                  Bạn đã chi vượt hạn mức cho mục {catName}! Hãy cân đối lại các khoản khác.
                </p>
              </div>
            )}
          </Card>
        ) : activeTab === 'insights' ? (
          /* INSIGHTS VIEW */
          <div className="mx-auto max-w-md space-y-6">
            {/* Global Progress Card */}
            <Card className="bg-paper border-ink/5 p-8 shadow-xl overflow-hidden relative">
               <div className="absolute top-0 right-0 -mr-8 -mt-8 h-32 w-32 rounded-full bg-vermilion/5 blur-3xl" />
               
               <h3 className="mb-6 font-mono text-[0.65rem] uppercase tracking-[0.25em] text-ink-soft">
                 Tháng {new Date().getMonth() + 1} · Tổng Quan
               </h3>

               <div className="flex items-center gap-6 mb-8">
                 <div className="relative flex-shrink-0">
                    <svg className="w-24 h-24 transform -rotate-90">
                      <circle cx="48" cy="48" r="44" stroke="currentColor" strokeWidth="6" fill="transparent" className="text-paper-3" />
                      <circle 
                        cx="48" cy="48" r="44" stroke="currentColor" strokeWidth="6" fill="transparent" 
                        strokeDasharray={276}
                        strokeDashoffset={276 - (276 * totalPercent) / 100}
                        strokeLinecap="round"
                        className={cn("transition-all duration-1000", totalPercent > 90 ? "text-vermilion" : "text-moss")}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-mono text-xl font-bold leading-none">{totalPercent}%</span>
                    </div>
                 </div>
                 <div className="space-y-1">
                   <div className="text-[0.7rem] text-ink-soft uppercase tracking-widest">Đã chi tiêu</div>
                   <div className="font-display text-2xl font-bold">{formatMoney(totalSpent, 'VND', 'vi-VN')}</div>
                   <div className="text-[0.7rem] text-moss font-mono">
                     Còn lại {formatMoney(summary?.totalRemaining || 0, 'VND', 'vi-VN')}
                   </div>
                 </div>
               </div>

               <div className="grid grid-cols-2 gap-4 pt-6 border-t border-ink/5">
                  <div className="bg-paper-2 p-4 rounded-xl border border-ink/5">
                    <div className="text-[0.6rem] text-ink-soft uppercase tracking-widest mb-1">Hôm nay</div>
                    <div className="font-mono text-lg font-bold text-ink">
                      {formatMoney(summary?.todayTotal || 0, 'VND', 'vi-VN')}
                    </div>
                  </div>
                  <div className="bg-paper-2 p-4 rounded-xl border border-ink/5">
                    <div className="text-[0.6rem] text-ink-soft uppercase tracking-widest mb-1">Ngân sách</div>
                    <div className="font-mono text-lg font-bold text-ink-soft">
                      {totalBudget > 0 ? formatMoney(totalBudget, 'VND', 'vi-VN') : '—'}
                    </div>
                  </div>
               </div>
            </Card>

            {/* Top Categories */}
            <Card className="bg-paper border-ink/5 p-8 shadow-xl">
              <h3 className="mb-6 font-mono text-[0.65rem] uppercase tracking-[0.25em] text-ink-soft">
                Phân bổ chi tiêu
              </h3>
              <div className="space-y-6">
                {summary?.categories.filter(cat => cat.spent > 0).map((cat, idx) => (
                  <div key={cat.categoryId} className="group">
                    <div className="flex justify-between items-baseline mb-2">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[0.6rem] text-ink-faint">{String(idx + 1).padStart(2, '0')}</span>
                        <span className="text-sm font-medium text-ink-2">{cat.categoryName}</span>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className="font-mono text-sm text-ink">
                          {formatMoney(cat.spent, 'VND', 'vi-VN')}
                        </span>
                        <span className="font-mono text-[0.65rem] text-ink-faint">
                          / {cat.budgetCap ? formatMoney(cat.budgetCap, 'VND', 'vi-VN') : '—'}
                        </span>
                      </div>
                    </div>
                    <div className="h-1 w-full bg-paper-3 rounded-full overflow-hidden">
                      <div 
                        className={cn(
                          "h-full transition-all duration-500", 
                          cat.isOverBudget ? "bg-vermilion" : "bg-moss/40 group-hover:bg-moss"
                        )}
                        style={{ width: `${Math.min(100, (cat.spent / (cat.budgetCap || totalSpent || 1)) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        ) : (
          /* OBSIDIAN VIEW */
          <div className="mx-auto max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-zinc-100 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.8)] relative overflow-hidden font-mono text-sm leading-relaxed">
            {/* Obsidian Window Border */}
            <div className="mb-6 flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-red-500/80 shadow-[0_0_8px_rgba(239,68,68,0.4)] animate-pulse" />
                <span className="h-3 w-3 rounded-full bg-yellow-500/80 shadow-[0_0_8px_rgba(234,179,8,0.4)]" />
                <span className="h-3 w-3 rounded-full bg-green-500/80 shadow-[0_0_8px_rgba(34,197,94,0.4)]" />
              </div>
              <div className="text-[0.65rem] font-bold uppercase tracking-widest text-zinc-500 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-purple-500 animate-ping" />
                Obsidian Note View
              </div>
              <div className="w-12" />
            </div>

            {/* Interactive Elastic Local Graph */}
            <MiniLocalGraphView 
              amount={amount}
              categoryCode={categoryData?.categoryCode || 'misc'}
              categoryName={catName}
              categoryIcon={categoryData?.icon || '📦'}
              note={note}
              spentAt={liveExpenseData?.expense?.spentAt || new Date().toISOString()}
            />

            {/* Obsidian properties panel */}
            <div className="mb-6 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-4 backdrop-blur-md">
              <h4 className="mb-3 text-[0.65rem] font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1">
                📋 Properties (YAML)
              </h4>
              <div className="space-y-2.5 text-xs text-zinc-400">
                <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5">
                  <span className="font-semibold text-zinc-500">type</span>
                  <span className="rounded bg-zinc-800 px-2 py-0.5 font-bold text-zinc-300">expense</span>
                </div>
                <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5">
                  <span className="font-semibold text-zinc-500">amount</span>
                  <span className="rounded bg-zinc-800 px-2 py-0.5 font-bold text-amber-400">{amount.toLocaleString('vi-VN')}</span>
                </div>
                <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5">
                  <span className="font-semibold text-zinc-500">category</span>
                  <span className="rounded bg-purple-950/60 border border-purple-800/50 px-2 py-0.5 font-bold text-purple-300">{categoryData?.categoryCode || 'misc'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-500">tags</span>
                  <div className="flex gap-1">
                    <span className="rounded bg-zinc-850 border border-zinc-800 px-2 py-0.5 text-[0.65rem] text-zinc-400">#expense/{categoryData?.categoryCode || 'misc'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Rendered Obsidian Callout Card */}
            <div className="mb-6 rounded-xl border-l-4 border-purple-500 bg-purple-950/20 p-5 shadow-[0_8px_32px_rgba(168,85,247,0.05)] border border-purple-800/20">
              <div className="mb-3 flex items-center gap-2 font-bold text-purple-300 text-sm">
                <span>⚡</span>
                <span>Chi tiết giao dịch (Callout)</span>
              </div>
              <div className="space-y-2 text-xs text-zinc-300">
                <div className="flex justify-between border-b border-zinc-900 pb-1">
                  <span>Số tiền:</span>
                  <span className="bg-amber-400/20 text-amber-300 px-1.5 py-0.5 rounded border border-amber-400/30 font-bold shadow-[0_0_12px_rgba(251,191,36,0.15)]">
                    {amount.toLocaleString('vi-VN')} VND
                  </span>
                </div>
                <div className="flex justify-between border-b border-zinc-900 pb-1">
                  <span>Hạng mục:</span>
                  <span className="text-zinc-200">{categoryData?.icon || '📦'} {catName}</span>
                </div>
                <div className="flex justify-between border-b border-zinc-900 pb-1">
                  <span>Ghi chú:</span>
                  <span className="italic text-purple-200">{note}</span>
                </div>
                <div className="flex justify-between">
                  <span>Nguồn:</span>
                  <span className="text-zinc-400">BOT 🤖</span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              <button
                onClick={handleCopyMarkdown}
                className="flex items-center justify-center gap-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold py-3.5 text-[0.7rem] uppercase tracking-wider transition-all shadow-[0_4px_20px_rgba(147,51,234,0.3)] active:scale-95 cursor-pointer"
              >
                📄 Copy Note
              </button>
              <button
                onClick={handleDownloadNote}
                className="flex items-center justify-center gap-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-bold py-3.5 text-[0.7rem] uppercase tracking-wider transition-all border border-zinc-800 active:scale-95 cursor-pointer"
              >
                💾 Tải File .md
              </button>
            </div>

            <button
              onClick={handleExportVault}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-800 to-indigo-800 hover:from-purple-700 hover:to-indigo-700 text-white font-bold py-4 text-[0.7rem] uppercase tracking-widest transition-all shadow-[0_4px_24px_rgba(99,102,241,0.2)] active:scale-95 border border-purple-500/30 cursor-pointer"
            >
              🎒 Xuất Toàn Bộ Vault (Zip)
            </button>
          </div>
        )}
      </main>

      {/* FIXED BOTTOM NAV */}
      <nav className="fixed bottom-0 left-0 right-0 z-20 px-4 pb-6 pt-2">
        <div className="mx-auto max-w-md rounded-2xl bg-paper/70 backdrop-blur-2xl border border-[oklch(1_0_0_/_0.08)] shadow-[0_-12px_40px_-10px_oklch(0_0_0_/_0.15)] flex items-center justify-around p-2">
          <button 
            onClick={() => setActiveTab('receipt')}
            className={cn(
              "flex flex-col items-center gap-1 py-2 px-5 rounded-xl transition-all duration-300",
              activeTab === 'receipt' ? "text-vermilion bg-vermilion/5" : "text-ink-soft hover:text-ink"
            )}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span className="font-mono text-[0.55rem] uppercase tracking-widest font-bold">Bill</span>
          </button>

          <button 
            onClick={() => setActiveTab('insights')}
            className={cn(
              "flex flex-col items-center gap-1 py-2 px-5 rounded-xl transition-all duration-300",
              activeTab === 'insights' ? "text-vermilion bg-vermilion/5" : "text-ink-soft hover:text-ink"
            )}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
            </svg>
            <span className="font-mono text-[0.55rem] uppercase tracking-widest font-bold">Data</span>
          </button>

          <button 
            onClick={() => setActiveTab('obsidian')}
            className={cn(
              "flex flex-col items-center gap-1 py-2 px-5 rounded-xl transition-all duration-300",
              activeTab === 'obsidian' ? "text-purple-500 bg-purple-500/5 font-bold" : "text-ink-soft hover:text-ink"
            )}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            <span className="font-mono text-[0.55rem] uppercase tracking-widest font-bold">Obsidian</span>
          </button>

          <button 
            onClick={handleClose}
            className="flex flex-col items-center gap-1 py-2 px-5 rounded-xl text-ink-faint hover:text-vermilion transition-all duration-300"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span className="font-mono text-[0.55rem] uppercase tracking-widest font-bold">Exit</span>
          </button>
        </div>
      </nav>

      {/* Decorative footer */}
      <div className="mt-8 text-center text-[0.6rem] font-mono uppercase tracking-[0.3em] text-ink-faint pb-12">
        Javits Financial Assistant · Beta
      </div>
    </div>
  );
}
