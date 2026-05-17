import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/shared/lib/cn';
import { Input } from '@/shared/ui/Input';
import type { Expense } from '../ExpensesPage';

interface GlobalNode {
  id: string;
  label: string;
  type: 'vault' | 'category' | 'date' | 'expense' | 'halo';
  x: number;
  y: number;
  color: string;
  size: number;
  glowColor: string;
  angle?: number;
  meta?: string;
}

interface GlobalLink {
  source: string;
  target: string;
}

export function GlobalGraphView({
  expenses,
  onShowObsidian,
}: {
  expenses: Expense[];
  onShowObsidian?: (expense: Expense) => void;
}) {
  const [nodes, setNodes] = useState<GlobalNode[]>([]);
  const [links, setLinks] = useState<GlobalLink[]>([]);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const dragOffset = useRef({ x: 0, y: 0 });
  const dragPos = useRef<{ x: number; y: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNode, setSelectedNode] = useState<GlobalNode | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);
  
  // Zoom & Pan states
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Controls
  const [showHalo, setShowHalo] = useState(true);
  const [showDates, setShowDates] = useState(true);
  const [repulsionPower] = useState(0.06);

  // Escape key & body overflow lock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullScreen(false);
      }
    };
    if (isFullScreen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullScreen]);

  // Initialize graph
  useEffect(() => {
    if (expenses.length === 0) return;

    const newNodes: GlobalNode[] = [];
    const newLinks: GlobalLink[] = [];

    // 1. Vault Center
    newNodes.push({
      id: 'vault',
      label: '📂 Javits Obsidian Vault',
      type: 'vault',
      x: 300,
      y: 300,
      color: '#ffffff',
      size: 12,
      glowColor: 'rgba(255,255,255,0.8)',
    });

    // 2. Categories
    const categories = Array.from(new Set(expenses.map(e => e.category?.name || 'Khác')));
    categories.forEach((cat, idx) => {
      const angle = (idx / categories.length) * 2 * Math.PI;
      const x = 300 + 70 * Math.cos(angle);
      const y = 300 + 70 * Math.sin(angle);
      
      const catId = `cat-${cat}`;
      newNodes.push({
        id: catId,
        label: `#expense/${cat.toLowerCase().replace(/\s+/g, '_')}`,
        type: 'category',
        x,
        y,
        color: '#06b6d4', // vibrant cyan
        size: 9,
        glowColor: 'rgba(6, 182, 212, 0.6)',
      });

      newLinks.push({ source: 'vault', target: catId });
    });

    // 3. Dates
    const dates = Array.from(new Set(expenses.map(e => e.spentAt.slice(0, 10)))).sort();
    dates.forEach((date, idx) => {
      const angle = (idx / dates.length) * 2 * Math.PI;
      const x = 300 + 140 * Math.cos(angle);
      const y = 300 + 140 * Math.sin(angle);
      
      const dateId = `date-${date}`;
      newNodes.push({
        id: dateId,
        label: `📅 ${date}`,
        type: 'date',
        x,
        y,
        color: '#f59e0b', // warm amber
        size: 7,
        glowColor: 'rgba(245, 158, 11, 0.5)',
      });
    });

    // Link consecutive dates to make a beautiful timeline thread!
    for (let i = 0; i < dates.length - 1; i++) {
      const d1 = dates[i];
      const d2 = dates[i+1];
      if (d1 && d2) {
        newLinks.push({ source: `date-${d1}`, target: `date-${d2}` });
      }
    }

    // 4. Expenses (Individual Notes)
    expenses.forEach((exp, idx) => {
      const amountVal = parseFloat(exp.amount);
      const amountStr = isNaN(amountVal) ? exp.amount : amountVal.toLocaleString('vi-VN') + 'đ';
      const catName = exp.category?.name || 'Khác';
      const dateStr = exp.spentAt.slice(0, 10);

      const angle = (idx / expenses.length) * 2 * Math.PI + Math.random() * 0.2;
      const x = 300 + 200 * Math.cos(angle);
      const y = 300 + 200 * Math.sin(angle);

      const expId = `exp-${exp.id}`;
      newNodes.push({
        id: expId,
        label: exp.note ? `📄 ${exp.note}` : `💰 ${amountStr}`,
        type: 'expense',
        x,
        y,
        color: '#c084fc', // purple
        size: 5,
        glowColor: 'rgba(192, 132, 252, 0.5)',
        meta: `${amountStr} | ${catName} | ${dateStr} ${exp.note || ''}`,
      });

      // Links to Category and Date
      newLinks.push({ source: expId, target: `cat-${catName}` });
      newLinks.push({ source: expId, target: `date-${dateStr}` });
    });

    // 5. Halo of Orphans (Outer Star Ring) to perfectly mirror user's screenshot!
    const haloCount = 120;
    const haloColors = ['#93c5fd', '#c084fc', '#fde047', '#86efac', '#fda4af', '#cbd5e1'];
    for (let i = 0; i < haloCount; i++) {
      const angle = (i / haloCount) * 2 * Math.PI;
      const radius = 270 + (Math.sin(i * 3) * 6);
      const x = 300 + radius * Math.cos(angle);
      const y = 300 + radius * Math.sin(angle);

      newNodes.push({
        id: `halo-${i}`,
        label: `orphan-${i}.md`,
        type: 'halo',
        x,
        y,
        angle,
        color: haloColors[i % haloColors.length] || '#cbd5e1',
        size: 1.8 + Math.random() * 1.5,
        glowColor: 'rgba(203, 213, 225, 0.2)',
      });
    }

    setNodes(newNodes);
    setLinks(newLinks);
  }, [expenses]);

  // Physics Loop
  useEffect(() => {
    let animationFrameId: number;
    let t = 0;

    const updatePhysics = () => {
      t += 1;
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

        // 1. Repulsion between central nodes (except halo)
        const centralNodes = updated.filter(n => n.type !== 'halo');
        for (let i = 0; i < centralNodes.length; i++) {
          const nI = centralNodes[i];
          if (!nI) continue;
          for (let j = i + 1; j < centralNodes.length; j++) {
            const nJ = centralNodes[j];
            if (!nJ) continue;

            const dx = nJ.x - nI.x;
            const dy = nJ.y - nI.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            
            let minDistance = 60;
            if (nI.type === 'vault' || nJ.type === 'vault') minDistance = 100;
            if (nI.type === 'category' || nJ.type === 'category') minDistance = 80;

            if (dist < minDistance) {
              const force = (minDistance - dist) * repulsionPower;
              const fx = (dx / dist) * force;
              const fy = (dy / dist) * force;

              if (draggedNodeId !== nI.id && nI.type !== 'vault') {
                nI.x -= fx;
                nI.y -= fy;
              }
              if (draggedNodeId !== nJ.id && nJ.type !== 'vault') {
                nJ.x += fx;
                nJ.y += fy;
              }
            }
          }
        }

        // Create a fast lookup map for all nodes in O(N) once per frame
        const nodeMap = new Map<string, GlobalNode>();
        updated.forEach((node) => nodeMap.set(node.id, node));

        // 2. Spring forces on links
        links.forEach((link) => {
          const sourceNode = nodeMap.get(link.source);
          const targetNode = nodeMap.get(link.target);
          if (!sourceNode || !targetNode) return;

          const dx = targetNode.x - sourceNode.x;
          const dy = targetNode.y - sourceNode.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;

          let springLength = 80;
          let springK = 0.03;

          if (sourceNode.type === 'expense' && targetNode.type === 'category') {
            springLength = 65;
            springK = 0.04;
          }

          const force = (dist - springLength) * springK;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;

          if (draggedNodeId !== sourceNode.id && sourceNode.type !== 'vault') {
            sourceNode.x += fx;
            sourceNode.y += fy;
          }
          if (draggedNodeId !== targetNode.id && targetNode.type !== 'vault') {
            targetNode.x -= fx;
            targetNode.y -= fy;
          }
        });

        // 3. Gravity center attraction
        const centerX = 300;
        const centerY = 300;
        
        updated.forEach((node) => {
          if (node.type === 'halo') return;

          if (node.id === draggedNodeId) return;
          if (node.type === 'vault') {
            node.x += (centerX - node.x) * 0.1;
            node.y += (centerY - node.y) * 0.1;
            return;
          }

          node.x += (centerX - node.x) * 0.012;
          node.y += (centerY - node.y) * 0.012;

          node.x = Math.max(50, Math.min(550, node.x));
          node.y = Math.max(50, Math.min(550, node.y));
        });

        return updated;
      });

      animationFrameId = requestAnimationFrame(updatePhysics);
    };

    animationFrameId = requestAnimationFrame(updatePhysics);
    return () => cancelAnimationFrame(animationFrameId);
  }, [draggedNodeId, links, repulsionPower]);

  const handleMouseDown = (nodeId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;

    const svg = (e.currentTarget as any).ownerSVGElement as SVGSVGElement | null;
    if (!svg) return;

    const point = svg.createSVGPoint();
    point.x = e.clientX;
    point.y = e.clientY;

    const ctm = svg.getScreenCTM();
    if (!ctm) return;

    const svgPoint = point.matrixTransform(ctm.inverse());
    
    const nodeXInZoomPan = (svgPoint.x - pan.x) / zoom;
    const nodeYInZoomPan = (svgPoint.y - pan.y) / zoom;

    dragOffset.current = {
      x: nodeXInZoomPan - node.x,
      y: nodeYInZoomPan - node.y,
    };
    dragPos.current = {
      x: node.x,
      y: node.y,
    };

    setDraggedNodeId(nodeId);
  };

  const handleNodeClick = (node: GlobalNode, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedNode(node);
  };

  const handleSVGMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if ((e.target as SVGElement).tagName === 'svg' || (e.target as SVGElement).id === 'svg-bg') {
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleSVGMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (draggedNodeId) {
      const svg = e.currentTarget;
      const point = svg.createSVGPoint();
      point.x = e.clientX;
      point.y = e.clientY;

      const ctm = svg.getScreenCTM();
      if (!ctm) return;

      const svgPoint = point.matrixTransform(ctm.inverse());
      const x = (svgPoint.x - pan.x) / zoom - dragOffset.current.x;
      const y = (svgPoint.y - pan.y) / zoom - dragOffset.current.y;

      dragPos.current = { x, y };
    } else if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y
      });
    }
  };

  const handleSVGMouseUp = () => {
    setDraggedNodeId(null);
    dragPos.current = null;
    setIsPanning(false);
  };

  // Filter nodes
  const filteredNodes = nodes.filter((node) => {
    if (node.type === 'halo' && !showHalo) return false;
    if (node.type === 'date' && !showDates) return false;
    
    if (searchQuery.trim() !== '') {
      if (node.type === 'halo') return false;
      const term = searchQuery.toLowerCase();
      const matchLabel = node.label.toLowerCase().includes(term);
      const matchMeta = node.meta?.toLowerCase().includes(term);
      return matchLabel || !!matchMeta || node.id === 'vault';
    }
    return true;
  });

  // Split nodes for performance optimization (CSS orbit rotating for halos)
  const haloNodes = filteredNodes.filter((node) => node.type === 'halo');
  const mainNodes = filteredNodes.filter((node) => node.type !== 'halo');

  const graphContent = (
    <div className={cn(
      "border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.9)] overflow-hidden relative transition-all duration-300",
      isFullScreen 
        ? "fixed inset-0 z-[9999] border-none rounded-none w-screen h-screen flex flex-col p-8 bg-zinc-950" 
        : "rounded-2xl p-6"
    )}>
      <div className="absolute top-0 right-0 -mr-24 -mt-24 h-72 w-72 rounded-full bg-purple-500/5 blur-3xl pointer-events-none" />
      
      {/* Header controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-zinc-800/80 pb-4">
        <div>
          <div className="font-mono text-[0.62rem] uppercase tracking-[0.22em] text-purple-400 mb-1 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-purple-500 animate-ping" />
            Obsidian Core Engine
          </div>
          <h3 className="font-display text-[1.25rem] leading-none text-zinc-100 flex items-center gap-2">
            🕸️ Global Knowledge Graph
          </h3>
        </div>
        
        {/* Interactive Controls */}
        <div className="flex flex-wrap items-center gap-4">
          <Input
            placeholder="🔍 Tìm ghi chú, số tiền..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8.5 w-48 text-xs bg-zinc-900/60 border-zinc-800 focus:border-purple-500 rounded-xl"
          />
          
          <div className="flex items-center gap-3 font-mono text-[0.65rem] text-zinc-400 bg-zinc-900/40 px-3 py-1.5 rounded-xl border border-zinc-900">
            <label className="flex items-center gap-1.5 cursor-pointer hover:text-zinc-200 select-none">
              <input
                type="checkbox"
                checked={showHalo}
                onChange={(e) => setShowHalo(e.target.checked)}
                className="accent-purple-500 rounded cursor-pointer"
              />
              Halo Ring
            </label>
            <div className="w-px h-3 bg-zinc-800" />
            <label className="flex items-center gap-1.5 cursor-pointer hover:text-zinc-200 select-none">
              <input
                type="checkbox"
                checked={showDates}
                onChange={(e) => setShowDates(e.target.checked)}
                className="accent-purple-500 rounded cursor-pointer"
              />
              Timeline
            </label>
          </div>

          {/* Full Screen Toggle Button */}
          <button
            onClick={() => setIsFullScreen(!isFullScreen)}
            className={cn(
              "h-8.5 px-3 flex items-center gap-1.5 rounded-xl border font-mono text-xs font-medium transition-all cursor-pointer active:scale-95",
              isFullScreen 
                ? "border-purple-500 bg-purple-950/40 text-purple-300 hover:bg-purple-900/60 hover:text-white" 
                : "border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 hover:text-white"
            )}
            title={isFullScreen ? "Thu nhỏ (Esc)" : "Toàn màn hình"}
          >
            {isFullScreen ? "🗗 Thu nhỏ" : "⛶ Toàn màn hình"}
          </button>
        </div>
      </div>

      {/* Split grid: Graph left, Inspector right */}
      <div className={cn(
        "grid grid-cols-1 gap-6",
        isFullScreen ? "flex-1 min-h-0 lg:grid-cols-12" : "lg:grid-cols-12"
      )}>
        {/* SVG Canvas Area */}
        <div className={cn(
          "relative rounded-xl border border-zinc-900 bg-black/40 overflow-hidden",
          isFullScreen ? "lg:col-span-9 h-full flex flex-col" : "lg:col-span-8"
        )}
             style={{ background: 'radial-gradient(circle at center, rgba(16,10,35,0.75) 0%, rgba(5,5,10,0.98) 100%)' }}>
          <svg
            className={cn(
              "w-full cursor-grab active:cursor-grabbing select-none transition-all",
              isFullScreen ? "flex-1 h-full min-h-0" : "aspect-square md:h-[500px]"
            )}
            onMouseDown={handleSVGMouseDown}
            onMouseMove={handleSVGMouseMove}
            onMouseUp={handleSVGMouseUp}
            onMouseLeave={handleSVGMouseUp}
            viewBox="0 0 600 600"
          >
            <defs>
              <filter id="glow-heavy" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="8" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            <rect id="svg-bg" width="600" height="600" fill="transparent" />

            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {/* Render links connecting non-halo nodes */}
              {links.map((link, idx) => {
                const sourceNode = filteredNodes.find((n) => n.id === link.source);
                const targetNode = filteredNodes.find((n) => n.id === link.target);
                if (!sourceNode || !targetNode) return null;

                const isHighlighted = searchQuery.trim() !== '' && 
                  (sourceNode.id !== 'vault' && targetNode.id !== 'vault');

                const isSelected = selectedNode && 
                  (sourceNode.id === selectedNode.id || targetNode.id === selectedNode.id);

                return (
                  <line
                    key={idx}
                    x1={sourceNode.x}
                    y1={sourceNode.y}
                    x2={targetNode.x}
                    y2={targetNode.y}
                    stroke={isSelected ? "rgba(168, 85, 247, 0.85)" : (isHighlighted ? "rgba(168, 85, 247, 0.7)" : "rgba(168, 85, 247, 0.14)")}
                    strokeWidth={isSelected ? "2.8" : (isHighlighted ? "2.5" : "1.2")}
                    className="transition-all duration-300"
                  />
                );
              })}

              {/* Render Halo Nodes inside a single GPU-accelerated group */}
              {haloNodes.length > 0 && (
                <g className="animate-orbit" style={{ transformOrigin: '300px 300px' }}>
                  {haloNodes.map((node) => {
                    const isSelected = selectedNode && selectedNode.id === node.id;
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onMouseDown={(e) => handleMouseDown(node.id, e)}
                        onClick={(e) => handleNodeClick(node, e)}
                        className="group cursor-pointer"
                      >
                        <circle
                          r={node.size}
                          fill={node.color}
                          className="transition-transform duration-200 group-hover:scale-125 opacity-75"
                          style={{
                            stroke: isSelected ? '#ffffff' : 'transparent',
                            strokeWidth: isSelected ? 1.5 : 0,
                          }}
                        />
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Render Central / Main Nodes (Vault, Category, Date, Expense) */}
              {mainNodes.map((node) => {
                const isMatch = searchQuery.trim() !== '' && node.type !== 'vault';
                const isSelected = selectedNode && selectedNode.id === node.id;
                
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onMouseDown={(e) => handleMouseDown(node.id, e)}
                    onClick={(e) => handleNodeClick(node, e)}
                    className="group cursor-pointer"
                  >
                    {isSelected && (
                      <circle
                        r={node.size + 9}
                        fill="transparent"
                        stroke="#a855f7"
                        strokeWidth="2"
                        className="animate-ping"
                        style={{ animationDuration: '3s' }}
                      />
                    )}
                    <circle
                      r={node.size + 7}
                      fill="transparent"
                      stroke={node.color}
                      strokeWidth="1.5"
                      strokeDasharray="4 2"
                      className="opacity-0 group-hover:opacity-40 transition-opacity duration-300 animate-spin"
                      style={{ animationDuration: '10s' }}
                    />
                    <circle
                      r={node.size}
                      fill={node.color}
                      filter="url(#glow-heavy)"
                      className="transition-transform duration-200 group-hover:scale-125 shadow-lg"
                      style={{
                        filter: `drop-shadow(0 0 ${node.size > 5 ? '8px' : '4px'} ${node.color})`,
                        opacity: isMatch || isSelected ? 1 : (searchQuery.trim() !== '' && node.type !== 'vault' ? 0.3 : 0.85),
                        stroke: isSelected ? '#ffffff' : 'transparent',
                        strokeWidth: isSelected ? 1.5 : 0,
                      }}
                    />
                    <text
                      y={node.size + 13}
                      textAnchor="middle"
                      fill={isMatch || isSelected ? "#ffffff" : "#c8c8d2"}
                      className={cn(
                        "font-mono select-none pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] transition-all",
                        node.type === 'vault' ? "text-[0.62rem] font-bold" : "text-[0.52rem] font-medium",
                        isMatch || isSelected ? "scale-110 fill-white font-bold" : "opacity-75 group-hover:opacity-100"
                      )}
                    >
                      {node.label}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>

          {/* Floating Zoom & Pan Controls */}
          <div className="absolute bottom-4 left-4 flex items-center gap-1.5 bg-black/60 border border-zinc-800/80 px-2 py-1.5 rounded-xl backdrop-blur-md z-20">
            <button
              onClick={() => setZoom(z => Math.min(3, z + 0.15))}
              title="Phóng to"
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-300 hover:text-white transition-all active:scale-90 cursor-pointer"
            >
              ＋
            </button>
            <button
              onClick={() => setZoom(z => Math.max(0.4, z - 0.15))}
              title="Thu nhỏ"
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-300 hover:text-white transition-all active:scale-90 cursor-pointer"
            >
              －
            </button>
            <div className="w-px h-4 bg-zinc-800" />
            <button
              onClick={() => {
                setZoom(1.0);
                setPan({ x: 0, y: 0 });
              }}
              title="Đặt lại zoom"
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-[0.68rem] font-medium text-zinc-400 hover:text-white transition-all active:scale-90 cursor-pointer"
            >
              ↺
            </button>
            <span className="font-mono text-[0.55rem] text-zinc-500 px-1 select-none">
              {Math.round(zoom * 100)}%
            </span>
          </div>

          <div className="absolute bottom-4 right-4 font-mono text-[0.55rem] text-zinc-500 bg-black/60 px-3 py-1.5 rounded-xl border border-zinc-800/60 pointer-events-none">
            💡 Kéo nền để di chuyển graph
          </div>
        </div>

        {/* Sidebar Inspector Panel */}
        <div className={cn(
          "rounded-xl border border-zinc-800/80 bg-zinc-900/20 p-5 backdrop-blur-md relative overflow-hidden flex flex-col justify-between",
          isFullScreen ? "lg:col-span-3 h-full overflow-y-auto" : "lg:col-span-4 min-h-[350px]"
        )}>
          <div className="absolute top-0 right-0 -mr-16 -mt-16 h-36 w-36 rounded-full bg-purple-500/5 blur-2xl pointer-events-none" />
          
          <div className="space-y-4 flex-1">
            <div className="text-[0.6rem] font-bold uppercase tracking-[0.2em] text-zinc-500 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.5)]" />
              Inspector Panel
            </div>

            {!selectedNode ? (
              <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-10">
                <div className="w-12 h-12 rounded-full border border-dashed border-zinc-800 flex items-center justify-center text-zinc-600 animate-pulse text-lg">
                  🕸️
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold text-zinc-400 font-mono">Chưa chọn nút nào</p>
                  <p className="text-[0.65rem] text-zinc-500 leading-normal max-w-[200px]">
                    Hãy nhấp vào một nút trên đồ thị để khám phá thông tin liên kết chi tiết trong Vault.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4 animate-fade-in">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded text-[0.55rem] font-bold font-mono uppercase tracking-widest bg-zinc-800 border border-zinc-700"
                        style={{ color: selectedNode.color }}>
                    {selectedNode.type}
                  </span>
                  <h4 className="text-sm font-bold font-mono text-zinc-200 mt-2 truncate break-all selection:bg-purple-950/60"
                        style={{ textShadow: `0 0 10px ${selectedNode.color}30` }}>
                    {selectedNode.label}
                  </h4>
                </div>

                <div className="w-full h-px bg-zinc-900" />

                {selectedNode.type === 'vault' && (
                  <div className="space-y-3 font-mono text-xs text-zinc-400">
                    <p className="text-[0.65rem] leading-normal text-zinc-500 italic">
                      Lõi lưu trữ tri thức tài chính Javits. Bao gồm toàn bộ liên kết thời gian và hạng mục.
                    </p>
                    <div className="space-y-1.5 bg-zinc-950/40 p-3 rounded-lg border border-zinc-900">
                      <div className="flex justify-between">
                        <span>Tổng số giao dịch:</span>
                        <span className="text-zinc-200 font-bold">{expenses.length} bản ghi</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Tổng chi tháng này:</span>
                        <span className="text-amber-400 font-bold">
                          {expenses.reduce((s, e) => s + parseFloat(e.amount), 0).toLocaleString('vi-VN')}₫
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {selectedNode.type === 'category' && (() => {
                  const catName = selectedNode.label.replace('#expense/', '');
                  const catExpenses = expenses.filter(e => {
                    const name = e.category?.name || 'Khác';
                    return name.toLowerCase().replace(/\s+/g, '_') === catName;
                  });
                  const catTotal = catExpenses.reduce((s, e) => s + parseFloat(e.amount), 0);

                  return (
                    <div className="space-y-3 font-mono text-xs text-zinc-400">
                      <div className="space-y-1.5 bg-zinc-950/40 p-3 rounded-lg border border-zinc-900">
                        <div className="flex justify-between">
                          <span>Số lượng chi tiêu:</span>
                          <span className="text-zinc-200 font-bold">{catExpenses.length} lần</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Tổng đã chi:</span>
                          <span className="text-cyan-400 font-bold">{catTotal.toLocaleString('vi-VN')}₫</span>
                        </div>
                      </div>
                      
                      {catExpenses.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[0.62rem] text-zinc-500 uppercase tracking-widest font-bold">Giao dịch gần đây:</div>
                          <div className="max-h-[140px] overflow-y-auto pr-1 space-y-1.5 scrollbar-thin">
                            {catExpenses.slice(0, 4).map(e => (
                              <div key={e.id} className="flex justify-between items-center text-[0.68rem] bg-zinc-900/60 px-2.5 py-1.5 rounded border border-zinc-950">
                                <span className="truncate text-zinc-300 max-w-[110px]">{e.note || 'Không note'}</span>
                                <span className="text-zinc-400 font-bold">{parseFloat(e.amount).toLocaleString('vi-VN')}đ</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {selectedNode.type === 'date' && (() => {
                  const dateStr = selectedNode.label.replace('📅 ', '');
                  const dateExpenses = expenses.filter(e => e.spentAt.slice(0, 10) === dateStr);
                  const dateTotal = dateExpenses.reduce((s, e) => s + parseFloat(e.amount), 0);

                  return (
                    <div className="space-y-3 font-mono text-xs text-zinc-400">
                      <div className="space-y-1.5 bg-zinc-950/40 p-3 rounded-lg border border-zinc-900">
                        <div className="flex justify-between">
                          <span>Tổng chi trong ngày:</span>
                          <span className="text-amber-400 font-bold">{dateTotal.toLocaleString('vi-VN')}₫</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Số lượng bản ghi:</span>
                          <span className="text-zinc-200 font-bold">{dateExpenses.length} giao dịch</span>
                        </div>
                      </div>

                      {dateExpenses.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[0.62rem] text-zinc-500 uppercase tracking-widest font-bold">Chi tiết ngày:</div>
                          <div className="max-h-[140px] overflow-y-auto pr-1 space-y-1.5 scrollbar-thin">
                            {dateExpenses.map(e => (
                              <div key={e.id} className="flex justify-between items-center text-[0.68rem] bg-zinc-900/60 px-2.5 py-1.5 rounded border border-zinc-950">
                                <span className="truncate text-zinc-300 max-w-[80px]">{e.note || 'Không note'}</span>
                                <span className="text-purple-400 text-[0.6rem]">#{e.category?.name || 'Khác'}</span>
                                <span className="text-zinc-400 font-bold">{parseFloat(e.amount).toLocaleString('vi-VN')}đ</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {selectedNode.type === 'expense' && (() => {
                  const expId = selectedNode.id.replace('exp-', '');
                  const exp = expenses.find(e => e.id === expId);
                  if (!exp) return <p className="text-[0.65rem] text-zinc-500">Không tìm thấy thông tin chi tiết.</p>;

                  return (
                    <div className="space-y-3.5 font-mono text-xs text-zinc-400">
                      <div className="space-y-2 bg-zinc-950/40 p-3.5 rounded-lg border border-zinc-900">
                        <div className="flex justify-between">
                          <span>Số tiền:</span>
                          <span className="text-emerald-400 font-bold">{parseFloat(exp.amount).toLocaleString('vi-VN')}₫</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Hạng mục:</span>
                          <span className="text-cyan-400 font-bold">#{exp.category?.name || 'Khác'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Ngày spent:</span>
                          <span className="text-zinc-300">{exp.spentAt.slice(0, 10)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Ghi chú:</span>
                          <span className="text-purple-300 italic truncate max-w-[120px]">{exp.note || '—'}</span>
                        </div>
                      </div>

                      {onShowObsidian && (
                        <div className="space-y-2 pt-2">
                          <button
                            onClick={() => onShowObsidian(exp)}
                            className="w-full py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-lg text-[0.65rem] uppercase tracking-wider transition-all cursor-pointer active:scale-95 text-center flex items-center justify-center gap-1.5 shadow-[0_4px_12px_rgba(168,85,247,0.2)]"
                          >
                            ⚡ Mở Obsidian Note (.md)
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {selectedNode.type === 'halo' && (
                  <div className="space-y-3 font-mono text-xs text-zinc-400">
                    <p className="text-[0.65rem] leading-normal text-zinc-500 italic">
                      Đây là một trang tri thức lưu trữ riêng biệt (Simulated Orphan Page) nằm ở rìa ngoài Vault giúp định hình cấu trúc dữ liệu tổng quan.
                    </p>
                    <div className="bg-zinc-950/30 p-3 rounded-lg border border-zinc-900 text-[0.65rem] leading-relaxed">
                      Trạng thái liên kết: <span className="text-amber-500 font-bold">Isolated (Độc lập)</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          
          <div className="mt-4 border-t border-zinc-900 pt-3 text-[0.55rem] text-zinc-600 font-mono flex items-center justify-between">
            <span>© Javits Graph v1.4</span>
            <span>Obsidian Core</span>
          </div>
        </div>
      </div>
    </div>
  );

  if (isFullScreen && mounted) {
    return createPortal(graphContent, document.body);
  }

  return graphContent;
}
