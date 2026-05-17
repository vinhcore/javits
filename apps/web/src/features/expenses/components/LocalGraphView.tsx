import { useState, useRef, useEffect } from 'react';
import type { Expense } from '../ExpensesPage';

interface GraphNode {
  id: string;
  label: string;
  x: number;
  y: number;
  color: string;
  size: number;
  glowColor: string;
}

interface GraphLink {
  source: string;
  target: string;
}

export function LocalGraphView({
  expense,
}: {
  expense: Expense;
}) {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const dragOffset = useRef({ x: 0, y: 0 });
  const dragPos = useRef<{ x: number; y: number } | null>(null);

  const amountVal = parseFloat(expense.amount);
  const amountStr = isNaN(amountVal) ? expense.amount : amountVal.toLocaleString('vi-VN') + 'đ';
  const dateStr = expense.spentAt.slice(0, 10);
  const categoryName = expense.category?.name || 'Khác';

  const links: GraphLink[] = [
    { source: 'note', target: 'category' },
    { source: 'note', target: 'date' },
    { source: 'note', target: 'amount' },
    { source: 'note', target: 'vault' },
  ];

  useEffect(() => {
    setNodes([
      {
        id: 'note',
        label: `${dateStr}_${categoryName.toLowerCase().replace(/\s+/g, '_')}.md`,
        size: 14,
        color: '#c084fc', // purple
        glowColor: 'rgba(192, 132, 252, 0.4)',
        x: 200,
        y: 150,
      },
      {
        id: 'category',
        label: `#expense/${categoryName}`,
        size: 9,
        color: '#60a5fa', // blue
        glowColor: 'rgba(96, 165, 251, 0.4)',
        x: 120,
        y: 80,
      },
      {
        id: 'date',
        label: `📅 ${dateStr}`,
        size: 9,
        color: '#fb923c', // orange
        glowColor: 'rgba(251, 146, 60, 0.4)',
        x: 280,
        y: 80,
      },
      {
        id: 'amount',
        label: `💰 ${amountStr}`,
        size: 9,
        color: '#4ade80', // green
        glowColor: 'rgba(74, 222, 128, 0.4)',
        x: 120,
        y: 220,
      },
      {
        id: 'vault',
        label: `📂 Ledger Vault`,
        size: 11,
        color: '#a1a1aa', // zinc
        glowColor: 'rgba(161, 161, 170, 0.3)',
        x: 280,
        y: 220,
      },
    ]);
  }, [expense, dateStr, categoryName, amountStr]);

  useEffect(() => {
    let animationFrameId: number;

    const updatePhysics = () => {
      setNodes((prevNodes) => {
        if (prevNodes.length === 0) return prevNodes;
        const updated = prevNodes.map((n) => ({ ...n }));

        // Apply direct dragging position update in physics frame to avoid delay
        if (draggedNodeId && dragPos.current) {
          const dNode = updated.find((n) => n.id === draggedNodeId);
          if (dNode) {
            dNode.x = dragPos.current.x;
            dNode.y = dragPos.current.y;
          }
        }

        // 1. Repulsion force
        for (let i = 0; i < updated.length; i++) {
          for (let j = i + 1; j < updated.length; j++) {
            const nodeI = updated[i];
            const nodeJ = updated[j];
            if (!nodeI || !nodeJ) continue;

            const dx = nodeJ.x - nodeI.x;
            const dy = nodeJ.y - nodeI.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;

            if (dist < 110) {
              const force = (110 - dist) * 0.08;
              const fx = (dx / dist) * force;
              const fy = (dy / dist) * force;

              if (draggedNodeId !== nodeI.id) {
                nodeI.x -= fx;
                nodeI.y -= fy;
              }
              if (draggedNodeId !== nodeJ.id) {
                nodeJ.x += fx;
                nodeJ.y += fy;
              }
            }
          }
        }

        // 2. Spring forces
        const springLength = 85;
        const springK = 0.06;

        // Create a fast lookup map for all nodes in O(N) once per frame
        const nodeMap = new Map<string, GraphNode>();
        updated.forEach((node) => nodeMap.set(node.id, node));

        links.forEach((link) => {
          const sourceNode = nodeMap.get(link.source);
          const targetNode = nodeMap.get(link.target);
          if (!sourceNode || !targetNode) return;

          const dx = targetNode.x - sourceNode.x;
          const dy = targetNode.y - sourceNode.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const force = (dist - springLength) * springK;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;

          if (draggedNodeId !== sourceNode.id) {
            sourceNode.x += fx;
            sourceNode.y += fy;
          }
          if (draggedNodeId !== targetNode.id) {
            targetNode.x -= fx;
            targetNode.y -= fy;
          }
        });

        // 3. Gravity center attraction
        const centerX = 200;
        const centerY = 150;
        updated.forEach((node) => {
          if (node.id === draggedNodeId) return;
          node.x += (centerX - node.x) * 0.03;
          node.y += (centerY - node.y) * 0.03;

          node.x = Math.max(30, Math.min(370, node.x));
          node.y = Math.max(30, Math.min(270, node.y));
        });

        return updated;
      });

      animationFrameId = requestAnimationFrame(updatePhysics);
    };

    animationFrameId = requestAnimationFrame(updatePhysics);
    return () => cancelAnimationFrame(animationFrameId);
  }, [draggedNodeId]);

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

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!draggedNodeId) return;

    const svg = e.currentTarget;
    const point = svg.createSVGPoint();
    point.x = e.clientX;
    point.y = e.clientY;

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
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 backdrop-blur-md relative overflow-hidden">
      <div className="absolute top-2 left-3 text-[0.62rem] font-bold uppercase tracking-widest text-zinc-500 flex items-center gap-1.5 z-10">
        <span className="h-2 w-2 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.5)]" />
        🕸️ Local Graph View
      </div>
      
      <svg
        className="w-full h-[240px] cursor-grab active:cursor-grabbing select-none"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        viewBox="0 0 400 300"
      >
        <defs>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="blur" />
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
              stroke="rgba(168, 85, 247, 0.25)"
              strokeWidth="1.5"
            />
          );
        })}

        {/* Nodes */}
        {nodes.map((node) => (
          <g
            key={node.id}
            transform={`translate(${node.x}, ${node.y})`}
            onMouseDown={(e) => handleMouseDown(node.id, e)}
            className="group cursor-pointer"
          >
            <circle
              r={node.size + 6}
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
              filter="url(#glow)"
              className="transition-transform duration-200 group-hover:scale-110 shadow-lg"
              style={{
                filter: `drop-shadow(0 0 6px ${node.color})`,
              }}
            />
            <text
              y={node.size + 14}
              textAnchor="middle"
              fill="#e4e4e7"
              className="text-[0.65rem] font-medium font-mono select-none pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
            >
              {node.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="text-[0.55rem] text-zinc-500 font-mono text-center mt-2 select-none">
        💡 Kéo các nút để xem tương tác vật lý đàn hồi
      </div>
    </div>
  );
}
