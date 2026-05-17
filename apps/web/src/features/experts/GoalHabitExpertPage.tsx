import { Card, CardTitle } from '@/shared/ui/Card';
import { Marginalia } from '@/shared/ui/Marginalia';
import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/lib/cn';
import { BackTrail, SectionTitle } from './ExpertChrome';
import {
  EXPERTS,
} from './mock';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Input } from '@/shared/ui/Input';


const expert = EXPERTS.find((e) => e.type === 'goal-habit')!;

interface Habit {
  id: string;
  title: string;
  description: string | null;
  cadence: 'DAILY' | 'WEEKLY' | 'CUSTOM';
  streakDays: number;
  bestStreak: number;
  todayCheckin: {
    status: 'COMPLETED' | 'FROZEN';
  } | null;
  goalId?: string | null;
  goal?: {
    title: string;
  } | null;
}

interface Goal {
  id: string;
  title: string;
  description: string | null;
  status: 'ACTIVE' | 'COMPLETED' | 'ABANDONED';
  currentLevel?: string | null;
  _count?: {
    habits: number;
  };
}

// ─── OBSIDIAN SKILLS STRUCTURE ──────────────────────────────────────────

interface SkillTask {
  id: string;
  title: string;
  completed: boolean;
}

interface SubSkill {
  id: string;
  title: string;
  tasks: SkillTask[];
}

interface SkillNote {
  id: string;
  title: string;
  emoji: string;
  tags: string[];
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  description: string;
  subSkills: SubSkill[];
}

const DEFAULT_SKILL_NOTES: SkillNote[] = [
  {
    id: 'skill-reactjs',
    title: 'ReactJS Development',
    emoji: '⚛️',
    tags: ['frontend', 'webdev'],
    level: 'Intermediate',
    description: 'Làm chủ các khái niệm nâng cao của React để xây dựng ứng dụng Web quy mô lớn với hiệu năng tối ưu.',
    subSkills: [
      {
        id: 'sub-react-state',
        title: 'State Management',
        tasks: [
          { id: 'task-r-1', title: 'Thấu hiểu Context API & render performance', completed: true },
          { id: 'task-r-2', title: 'Ứng dụng Redux Toolkit trong các dự án phức tạp', completed: false },
          { id: 'task-r-3', title: 'Tối ưu hóa State cục bộ & Global với Zustand', completed: false }
        ]
      },
      {
        id: 'sub-react-hooks',
        title: 'Advanced React Hooks',
        tasks: [
          { id: 'task-r-4', title: 'Viết các Custom Hooks tái sử dụng linh hoạt', completed: true },
          { id: 'task-r-5', title: 'Tránh re-render thừa bằng useMemo & useCallback', completed: false }
        ]
      },
      {
        id: 'sub-react-perf',
        title: 'Performance & Optimization',
        tasks: [
          { id: 'task-r-6', title: 'Code splitting với React.lazy & Suspense', completed: false }
        ]
      }
    ]
  },
  {
    id: 'skill-nodejs',
    title: 'NodeJS Backend Development',
    emoji: '🟢',
    tags: ['backend', 'webdev'],
    level: 'Intermediate',
    description: 'Xây dựng hệ thống backend hiệu năng cao, ổn định và có khả năng mở rộng tốt.',
    subSkills: [
      {
        id: 'sub-node-core',
        title: 'Core Architecture',
        tasks: [
          { id: 'task-n-1', title: 'Hiểu sâu Event Loop & Cluster Module', completed: true },
          { id: 'task-n-2', title: 'Xử lý dữ liệu lớn với Streams API', completed: false }
        ]
      },
      {
        id: 'sub-node-framework',
        title: 'Frameworks & Middlewares',
        tasks: [
          { id: 'task-n-3', title: 'Thiết kế hệ thống route RESTful với Express.js', completed: true },
          { id: 'task-n-4', title: 'Viết Custom Middlewares để kiểm soát request & bảo mật', completed: true }
        ]
      }
    ]
  },
  {
    id: 'skill-ai-tools',
    title: 'AI & Digital Tools Mastery',
    emoji: '🤖',
    tags: ['ai', 'marketing', 'creation'],
    level: 'Intermediate',
    description: 'Sử dụng thành thạo các mô hình AI hàng đầu và công cụ số để tối ưu hiệu suất công việc, sáng tạo nội dung và kiếm tiền.',
    subSkills: [
      {
        id: 'sub-ai-llm',
        title: 'Generative AI & LLMs',
        tasks: [
          { id: 'task-ai-1', title: 'Prompt Engineering nâng cao với Claude 3.5 Sonnet', completed: true },
          { id: 'task-ai-2', title: 'Tích hợp Gemini API trong quy trình xử lý đa phương tiện', completed: false },
          { id: 'task-ai-3', title: 'Tạo video nghệ thuật với mô hình Veo 3 mới nhất', completed: false }
        ]
      },
      {
        id: 'sub-ai-creation',
        title: 'Digital Creation & Editing',
        tasks: [
          { id: 'task-ai-4', title: 'Edit video TikTok/Reels chuyên nghiệp với CapCut', completed: true }
        ]
      },
      {
        id: 'sub-ai-monetize',
        title: 'Monetization & Marketing',
        tasks: [
          { id: 'task-ai-5', title: 'Thiết lập phễu Affiliate Marketing tự động hóa', completed: false }
        ]
      }
    ]
  },
  {
    id: 'skill-english',
    title: 'English Communication',
    emoji: '🇬🇧',
    tags: ['language', 'softskill'],
    level: 'Advanced',
    description: 'Nâng cao khả năng giao tiếp tiếng Anh chuyên nghiệp trong môi trường công sở quốc tế.',
    subSkills: [
      {
        id: 'sub-eng-vocab',
        title: 'Vocabulary & Idioms',
        tasks: [
          { id: 'task-e-1', title: 'Ghi nhớ và ứng dụng 50 Idioms thông dụng', completed: false },
          { id: 'task-e-2', title: 'Làm chủ các thuật ngữ tiếng Anh thương mại (Business English)', completed: true }
        ]
      },
      {
        id: 'sub-eng-pronoun',
        title: 'Pronunciation & Fluency',
        tasks: [
          { id: 'task-e-3', title: 'Luyện nghe nói Shadowing 15 phút mỗi ngày', completed: true },
          { id: 'task-e-4', title: 'Trau chuốt phát âm chuẩn quốc tế qua bảng phiên âm IPA', completed: false }
        ]
      }
    ]
  },
  {
    id: 'skill-dsa',
    title: 'Data Structures & Algorithms',
    emoji: '📊',
    tags: ['computerscience', 'interview'],
    level: 'Intermediate',
    description: 'Rèn luyện tư duy lập trình và giải quyết bài toán tối ưu thuật toán.',
    subSkills: [
      {
        id: 'sub-dsa-sort',
        title: 'Sorting & Searching',
        tasks: [
          { id: 'task-d-1', title: 'Làm chủ thuật toán tìm kiếm nhị phân (Binary Search)', completed: true },
          { id: 'task-d-2', title: 'Cài đặt và so sánh QuickSort & MergeSort', completed: true }
        ]
      },
      {
        id: 'sub-dsa-graph',
        title: 'Trees & Graphs',
        tasks: [
          { id: 'task-d-3', title: 'Duyệt cây nhị phân bằng BFS / DFS', completed: false },
          { id: 'task-d-4', title: 'Giải quyết bài toán đường đi ngắn nhất với Dijkstra', completed: false }
        ]
      }
    ]
  }
];

interface GraphNode {
  id: string;
  label: string;
  type: 'skill' | 'subskill' | 'task';
  x: number;
  y: number;
  color: string;
  size: number;
  glowColor: string;
  completed?: boolean;
  subSkillId?: string;
  taskId?: string;
}

interface GraphLink {
  source: string;
  target: string;
}

function SkillGraphView({
  skill,
  onToggleTask,
}: {
  skill: SkillNote;
  onToggleTask: (subSkillId: string, taskId: string) => void;
}) {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const dragOffset = useRef({ x: 0, y: 0 });
  const dragPos = useRef<{ x: number; y: number } | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  // Reset selected node to null when skill note changes (so it doesn't automatically block/cover the nodes)
  useEffect(() => {
    setSelectedNodeId(null);
  }, [skill.id]);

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

  const links = useMemo(() => {
    const list: GraphLink[] = [];
    skill.subSkills.forEach((ss) => {
      list.push({ source: 'center', target: ss.id });
      ss.tasks.forEach((t) => {
        list.push({ source: ss.id, target: t.id });
      });
    });
    return list;
  }, [skill]);

  useEffect(() => {
    setNodes((prev) => {
      const posMap = new Map<string, { x: number; y: number }>();
      prev.forEach((n) => posMap.set(n.id, { x: n.x, y: n.y }));

      const list: GraphNode[] = [];

      // 1. Center node
      const centerPos = posMap.get('center') || { x: 250, y: 175 };
      list.push({
        id: 'center',
        label: `${skill.title.replace(/\s+/g, '')}.md`,
        type: 'skill',
        size: 14,
        color: '#c084fc', // purple
        glowColor: 'rgba(192, 132, 252, 0.4)',
        x: centerPos.x,
        y: centerPos.y,
      });

      // 2. Sub-skills
      skill.subSkills.forEach((ss, ssIdx) => {
        const ssPos = posMap.get(ss.id) || {
          x: 250 + 110 * Math.cos((ssIdx / skill.subSkills.length) * 2 * Math.PI),
          y: 175 + 110 * Math.sin((ssIdx / skill.subSkills.length) * 2 * Math.PI)
        };
        list.push({
          id: ss.id,
          label: `#${ss.title.toLowerCase().replace(/\s+/g, '_')}`,
          type: 'subskill',
          size: 9,
          color: '#60a5fa', // blue
          glowColor: 'rgba(96, 165, 251, 0.4)',
          x: ssPos.x,
          y: ssPos.y,
        });

        // 3. Tasks
        ss.tasks.forEach((t, tIdx) => {
          const tPos = posMap.get(t.id) || {
            x: ssPos.x + 55 * Math.cos((tIdx / ss.tasks.length) * 2 * Math.PI + Math.random() * 0.1),
            y: ssPos.y + 55 * Math.sin((tIdx / ss.tasks.length) * 2 * Math.PI + Math.random() * 0.1)
          };
          list.push({
            id: t.id,
            label: t.title,
            type: 'task',
            size: 7,
            color: t.completed ? '#4ade80' : '#fb923c', // green/orange
            glowColor: t.completed ? 'rgba(74, 222, 128, 0.4)' : 'rgba(251, 146, 60, 0.4)',
            completed: t.completed,
            subSkillId: ss.id,
            taskId: t.id,
            x: tPos.x,
            y: tPos.y,
          });
        });
      });

      return list;
    });
  }, [skill]);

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

        // 1. Repulsion
        for (let i = 0; i < updated.length; i++) {
          for (let j = i + 1; j < updated.length; j++) {
            const nodeI = updated[i];
            const nodeJ = updated[j];
            if (!nodeI || !nodeJ) continue;

            const dx = nodeJ.x - nodeI.x;
            const dy = nodeJ.y - nodeI.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;

            const minDistance = nodeI.type === 'skill' || nodeJ.type === 'skill' ? 110 : 70;
            if (dist < minDistance) {
              const force = (minDistance - dist) * 0.08;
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

        // 2. Springs
        links.forEach((link) => {
          const sourceNode = updated.find((n) => n.id === link.source);
          const targetNode = updated.find((n) => n.id === link.target);
          if (!sourceNode || !targetNode) return;

          const dx = targetNode.x - sourceNode.x;
          const dy = targetNode.y - sourceNode.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;

          let springLength = 80;
          let springK = 0.04;

          if (sourceNode.type === 'subskill' && targetNode.type === 'task') {
            springLength = 45;
            springK = 0.06;
          }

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

        // 3. Center gravity
        const centerX = 250;
        const centerY = 175;
        updated.forEach((node) => {
          if (node.id === draggedNodeId) return;
          node.x += (centerX - node.x) * 0.02;
          node.y += (centerY - node.y) * 0.02;

          node.x = Math.max(30, Math.min(470, node.x));
          node.y = Math.max(30, Math.min(320, node.y));
        });

        return updated;
      });

      animationFrameId = requestAnimationFrame(updatePhysics);
    };

    animationFrameId = requestAnimationFrame(updatePhysics);
    return () => cancelAnimationFrame(animationFrameId);
  }, [draggedNodeId, links]);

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

  const handleNodeClick = (node: GraphNode, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedNodeId(node.id);
    if (node.type === 'task' && node.subSkillId && node.taskId) {
      onToggleTask(node.subSkillId, node.taskId);
    }
  };

  const selectedNode = useMemo(() => {
    return nodes.find((n) => n.id === selectedNodeId);
  }, [nodes, selectedNodeId]);

  const selectedNodeDetails = useMemo(() => {
    if (!selectedNodeId || !selectedNode) return null;

    const handleClose = () => setSelectedNodeId(null);

    // 1. Center Skill Node
    if (selectedNode.type === 'skill') {
      const totalTasks = skill.subSkills.reduce((sum, sub) => sum + sub.tasks.length, 0);
      const completedTasks = skill.subSkills.reduce((sum, sub) => sum + sub.tasks.filter(t => t.completed).length, 0);
      const percent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      return (
        <div className={cn(
          "absolute bg-zinc-950/95 border border-purple-900/30 rounded-xl p-4 backdrop-blur-md z-30 flex flex-col justify-between shadow-2xl animate-in slide-in-from-right-4 duration-300 font-sans",
          isFullScreen 
            ? "top-20 bottom-20 right-8 w-80 p-5 border-purple-500/20" 
            : "top-12 bottom-12 right-3 w-64 text-xs"
        )}>
          {/* Header */}
          <div className="flex items-start justify-between border-b border-zinc-900 pb-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xl shrink-0">{skill.emoji}</span>
              <div className="min-w-0">
                <h4 className="font-bold text-white truncate text-[0.85rem] sm:text-[0.95rem]">
                  {skill.title}
                </h4>
                <span className="text-[0.62rem] text-purple-400 font-mono font-semibold uppercase tracking-wider block">
                  Main Skill Note
                </span>
              </div>
            </div>
            <button 
              onClick={handleClose} 
              className="text-zinc-500 hover:text-zinc-300 transition-colors p-1 cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin select-text">
            <div>
              <span className="text-[0.65rem] font-bold text-zinc-500 uppercase tracking-widest block mb-0.5">
                Định hướng năng lực
              </span>
              <p className="text-zinc-300 leading-relaxed italic text-[0.75rem] sm:text-[0.8rem]">
                "{skill.description}"
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-zinc-900/50 border border-zinc-800/40 rounded-lg p-2 text-center">
                <span className="text-[0.55rem] text-zinc-500 uppercase tracking-wider block">Trình độ</span>
                <span className="font-bold text-purple-400 text-[0.78rem] block mt-0.5">
                  {skill.level} 🔥
                </span>
              </div>
              <div className="bg-zinc-900/50 border border-zinc-800/40 rounded-lg p-2 text-center">
                <span className="text-[0.55rem] text-zinc-500 uppercase tracking-wider block">Tiến trình</span>
                <span className="font-bold text-green-400 text-[0.78rem] block mt-0.5">
                  {percent}% Đạt
                </span>
              </div>
            </div>

            {/* Progress bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-[0.62rem] text-zinc-500">
                <span>Nhiệm vụ hoàn thành</span>
                <span>{completedTasks}/{totalTasks}</span>
              </div>
              <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                <div 
                  className="h-full bg-gradient-to-r from-purple-500 to-green-400 transition-all duration-500" 
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>

            {/* Tags */}
            <div className="flex flex-wrap gap-1 pt-1">
              {skill.tags.map(t => (
                <span key={t} className="text-[0.6rem] px-1.5 py-0.5 rounded bg-purple-950/30 border border-purple-900/20 text-purple-300 font-mono">
                  #{t}
                </span>
              ))}
            </div>
          </div>

          {/* Footer coach tip */}
          <div className="border-t border-zinc-900/60 pt-2 mt-2 text-[0.62rem] text-zinc-500 leading-normal italic">
            💡 Click các nút thắt liên kết xung quanh để xem thông tin chi tiết từng kỹ năng nhỏ!
          </div>
        </div>
      );
    }

    // 2. Subskill Node
    if (selectedNode.type === 'subskill') {
      const subSkill = skill.subSkills.find((ss) => ss.id === selectedNode.id);
      if (!subSkill) return null;

      const totalTasks = subSkill.tasks.length;
      const completedTasks = subSkill.tasks.filter((t) => t.completed).length;
      const percent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      return (
        <div className={cn(
          "absolute bg-zinc-950/95 border border-blue-900/30 rounded-xl p-4 backdrop-blur-md z-30 flex flex-col justify-between shadow-2xl animate-in slide-in-from-right-4 duration-300 font-sans",
          isFullScreen 
            ? "top-20 bottom-20 right-8 w-80 p-5 border-purple-500/20" 
            : "top-12 bottom-12 right-3 w-64 text-xs"
        )}>
          {/* Header */}
          <div className="flex items-start justify-between border-b border-zinc-900 pb-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xl shrink-0">🎯</span>
              <div className="min-w-0">
                <h4 className="font-bold text-white truncate text-[0.85rem] sm:text-[0.95rem]">
                  {subSkill.title}
                </h4>
                <span className="text-[0.62rem] text-blue-400 font-mono font-semibold uppercase tracking-wider block">
                  Sub-Skill Element
                </span>
              </div>
            </div>
            <button 
              onClick={handleClose} 
              className="text-zinc-500 hover:text-zinc-300 transition-colors p-1 cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin select-text">
            <div>
              <span className="text-[0.65rem] font-bold text-zinc-500 uppercase tracking-widest block mb-1">
                Trạng thái năng lực
              </span>
              <div className="flex justify-between items-center bg-zinc-900/50 border border-zinc-800/40 rounded-lg p-2 text-[0.72rem]">
                <span className="text-zinc-400">Đã chinh phục:</span>
                <span className={cn(
                  "font-bold font-mono",
                  percent === 100 ? "text-green-400" : "text-blue-400"
                )}>
                  {completedTasks}/{totalTasks} ({percent}%)
                </span>
              </div>
            </div>

            {/* List of Tasks */}
            <div className="space-y-1.5 flex-1 min-h-0 flex flex-col">
              <span className="text-[0.65rem] font-bold text-zinc-500 uppercase tracking-widest block">
                Nhiệm vụ chi tiết
              </span>
              <div className="space-y-1 overflow-y-auto scrollbar-thin pr-1 text-[0.7rem] sm:text-[0.75rem] flex-1">
                {subSkill.tasks.map((task) => (
                  <div 
                    key={task.id} 
                    onClick={() => onToggleTask(subSkill.id, task.id)}
                    className="flex items-center gap-2 p-1.5 rounded bg-zinc-900/35 border border-zinc-900 hover:border-blue-900/30 transition-all cursor-pointer select-none"
                  >
                    <div className={cn(
                      "w-3.5 h-3.5 rounded border transition-all flex items-center justify-center shrink-0",
                      task.completed ? "bg-green-500 border-green-500 text-white" : "border-zinc-700 bg-zinc-900"
                    )}>
                      {task.completed && (
                        <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                    <span className={cn(
                      "truncate transition-all",
                      task.completed ? "line-through text-zinc-600 opacity-60" : "text-zinc-300"
                    )}>
                      {task.title}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer coach tip */}
          <div className="border-t border-zinc-900/60 pt-2 mt-2 text-[0.62rem] text-zinc-500 leading-normal italic">
            💡 Tích chọn các checkbox nhiệm vụ ở trên để hoàn thiện nhanh năng lực của bạn!
          </div>
        </div>
      );
    }

    // 3. Task Node
    if (selectedNode.type === 'task') {
      let foundTask: any = null;
      let foundSub: any = null;
      for (const ss of skill.subSkills) {
        const t = ss.tasks.find((tk) => tk.id === selectedNode.id);
        if (t) {
          foundTask = t;
          foundSub = ss;
          break;
        }
      }

      if (!foundTask || !foundSub) return null;

      return (
        <div className={cn(
          "absolute bg-zinc-950/95 border border-orange-900/30 rounded-xl p-4 backdrop-blur-md z-30 flex flex-col justify-between shadow-2xl animate-in slide-in-from-right-4 duration-300 font-sans",
          isFullScreen 
            ? "top-20 bottom-20 right-8 w-80 p-5 border-purple-500/20" 
            : "top-12 bottom-12 right-3 w-64 text-xs"
        )}>
          {/* Header */}
          <div className="flex items-start justify-between border-b border-zinc-900 pb-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xl shrink-0">⚡</span>
              <div className="min-w-0">
                <h4 className="font-bold text-white truncate text-[0.85rem] sm:text-[0.95rem]">
                  {foundTask.title}
                </h4>
                <span className="text-[0.62rem] text-orange-400 font-mono font-semibold uppercase tracking-wider block">
                  Skill Capability Task
                </span>
              </div>
            </div>
            <button 
              onClick={handleClose} 
              className="text-zinc-500 hover:text-zinc-300 transition-colors p-1 cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin select-text">
            <div>
              <span className="text-[0.65rem] font-bold text-zinc-500 uppercase tracking-widest block mb-0.5">
                Kỹ năng cha liên quan
              </span>
              <div className="text-[0.75rem] text-zinc-300 font-medium bg-zinc-900/50 border border-zinc-800/40 rounded-lg px-2.5 py-1.5 inline-block">
                🎯 {foundSub.title}
              </div>
            </div>

            <div>
              <span className="text-[0.65rem] font-bold text-zinc-500 uppercase tracking-widest block mb-1">
                Trạng thái thực hiện
              </span>
              <div className="flex items-center gap-2">
                <span className={cn(
                  "px-2.5 py-1 rounded text-[0.65rem] font-bold uppercase tracking-wider border",
                  foundTask.completed
                    ? "bg-green-950/40 border-green-900/30 text-green-400"
                    : "bg-orange-950/40 border-orange-900/30 text-orange-400"
                )}>
                  {foundTask.completed ? "🏆 Đã hoàn thành" : "⏳ Chưa hoàn thành"}
                </span>
              </div>
            </div>

            {/* Toggle Button */}
            <div className="pt-2">
              <button
                onClick={() => onToggleTask(foundSub.id, foundTask.id)}
                className={cn(
                  "w-full py-2 px-3 rounded-lg font-bold text-[0.72rem] sm:text-[0.78rem] transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-97",
                  foundTask.completed
                    ? "bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300"
                    : "bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white font-bold shadow-[0_0_15px_rgba(249,115,22,0.25)] hover:shadow-[0_0_20px_rgba(249,115,22,0.4)]"
                )}
              >
                {foundTask.completed ? (
                  <>
                    <span>↩️</span>
                    <span>Đánh dấu chưa hoàn thành</span>
                  </>
                ) : (
                  <>
                    <span>🏆</span>
                    <span>Chinh phục kỹ năng ngay</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Footer coach tip */}
          <div className="border-t border-orange-900/20 pt-2 mt-2 text-[0.62rem] text-zinc-500 leading-normal italic">
            💡 Hoàn thành mọi nhiệm vụ để nâng cao vị thế và hồ sơ năng lực của bạn trong hệ thống Javits!
          </div>
        </div>
      );
    }

    return null;
  }, [selectedNodeId, selectedNode, skill, onToggleTask, isFullScreen]);

  const graphContent = (
    <div className={cn(
      "rounded-xl border border-zinc-800/80 bg-zinc-950/40 p-4 backdrop-blur-md relative overflow-hidden transition-all duration-300",
      isFullScreen 
        ? "fixed inset-0 z-[9999] border-none rounded-none w-screen h-screen flex flex-col p-8 bg-zinc-950" 
        : "h-[360px]"
    )}>
      {isFullScreen && (
        <div className="absolute top-0 right-0 -mr-24 -mt-24 h-72 w-72 rounded-full bg-purple-500/5 blur-3xl pointer-events-none" />
      )}
      
      <div className={cn(
        "absolute text-[0.62rem] font-bold uppercase tracking-widest text-zinc-500 flex items-center gap-1.5 z-10",
        isFullScreen ? "top-6 left-8 text-xs text-purple-400" : "top-2 left-3"
      )}>
        <span className={cn("rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.5)] animate-pulse", isFullScreen ? "h-3 w-3" : "h-2 w-2")} />
        🕸️ Graph View: {skill.title}
      </div>

      <button
        onClick={() => setIsFullScreen(!isFullScreen)}
        className={cn(
          "absolute z-20 px-2.5 py-1.5 rounded-xl font-mono text-[0.68rem] font-bold transition-all border flex items-center gap-1 active:scale-95 cursor-pointer",
          isFullScreen
            ? "top-6 right-8 border-purple-500 bg-purple-950/40 text-purple-300 hover:bg-purple-900/60 hover:text-white"
            : "top-2 right-3 border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-400 hover:text-white"
        )}
        title={isFullScreen ? "Thu nhỏ (Esc)" : "Toàn màn hình"}
      >
        {isFullScreen ? "🗗 Thu nhỏ" : "⛶ Toàn màn hình"}
      </button>
      
      <svg
        className="w-full flex-1 min-h-0 cursor-grab active:cursor-grabbing select-none"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        viewBox="0 0 500 350"
      >
        <defs>
          <filter id="glow-purple" x="-30%" y="-30%" width="160%" height="160%">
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
              stroke={sourceNode.type === 'skill' ? 'rgba(168, 85, 247, 0.22)' : 'rgba(96, 165, 251, 0.22)'}
              strokeWidth="1.5"
            />
          );
        })}

        {/* Nodes */}
        {nodes.map((node) => {
          const isSelected = selectedNodeId === node.id;
          return (
            <g
              key={node.id}
              transform={`translate(${node.x}, ${node.y})`}
              onMouseDown={(e) => handleMouseDown(node.id, e)}
              onClick={(e) => handleNodeClick(node, e)}
              className="group cursor-pointer"
            >
              {/* Pulsing ring for selected node */}
              {(isSelected || node.id === draggedNodeId) && (
                <circle
                  r={node.size + 10}
                  fill="transparent"
                  stroke={node.color}
                  strokeWidth="1.5"
                  className="animate-ping opacity-40"
                  style={{ animationDuration: '2s' }}
                />
              )}
              <circle
                r={node.size + 6}
                fill="transparent"
                stroke={node.color}
                strokeWidth="1.2"
                strokeDasharray={isSelected ? "none" : "3 2"}
                className={cn(
                  "transition-opacity duration-300 animate-spin",
                  isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-60"
                )}
                style={{ animationDuration: '8s' }}
              />
              <circle
                r={node.size}
                fill={node.color}
                className={cn(
                  "transition-transform duration-200 shadow-lg",
                  isSelected ? "scale-120" : "group-hover:scale-115"
                )}
                style={{
                  filter: isSelected
                    ? `drop-shadow(0 0 12px ${node.color})`
                    : node.type === 'skill' 
                    ? 'drop-shadow(0 0 7px rgba(168, 85, 247, 0.6))'
                    : node.type === 'subskill'
                    ? 'drop-shadow(0 0 4px rgba(96, 165, 251, 0.4))'
                    : node.completed 
                    ? 'drop-shadow(0 0 6px rgba(74, 222, 128, 0.6))'
                    : 'drop-shadow(0 0 6px rgba(251, 146, 60, 0.6))',
                }}
              />
              <text
                y={node.size + 14}
                textAnchor="middle"
                fill={isSelected ? "#ffffff" : "#f4f4f5"}
                className={cn(
                  "select-none pointer-events-none font-mono drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.85)]",
                  node.type === 'skill' ? "text-[0.68rem] font-bold" : "text-[0.55rem]",
                  isSelected ? "font-bold text-white fill-white" : ""
                )}
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className={cn(
        "text-[0.52rem] text-zinc-500 font-mono text-center select-none pointer-events-none",
        isFullScreen ? "absolute bottom-6 left-0 right-0 text-xs" : "absolute bottom-2 left-0 right-0"
      )}>
        💡 Kéo thả các nút · Click vào các nút để xem thông tin năng lực chi tiết!
      </div>

      {/* Selected Node Details Side Card */}
      {selectedNodeDetails}
    </div>
  );

  if (isFullScreen && mounted) {
    return createPortal(graphContent, document.body);
  }

  return graphContent;
}


const serializeSkillToMarkdown = (subSkills: SubSkill[]): string => {
  return subSkills
    .map((sub) => {
      const tasksMarkdown = sub.tasks.map((task) => `- ${task.title}`).join('\n');
      return `${sub.title}\n${tasksMarkdown}`;
    })
    .join('\n\n');
};

export function GoalHabitExpertPage() {
  const queryClient = useQueryClient();
  const [showNewGoal, setShowNewGoal] = useState(false);
  const [guideTab, setGuideTab] = useState<'web' | 'telegram'>('web');
  const [currentLevel, setCurrentLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Custom Optimization States
  const [activeTab, setActiveTab] = useState<'daily' | 'goals' | 'skills' | 'guide'>('daily');
  const [expandedGoalIds, setExpandedGoalIds] = useState<Record<string, boolean>>({});

  // ─── OBSIDIAN SKILLS STATES ───────────────────────────────────────────
  const [skills, setSkills] = useState<SkillNote[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('javits_obsidian_skills');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          console.error('Failed to parse saved skills:', e);
        }
      }
    }
    return DEFAULT_SKILL_NOTES;
  });

  const [activeSkillId, setActiveSkillId] = useState<string>(() => {
    return skills[0]?.id || 'skill-reactjs';
  });

  const [workspaceMode, setWorkspaceMode] = useState<'note' | 'graph'>('graph');
  const [showNewSkillModal, setShowNewSkillModal] = useState(false);
  const [editingSkill, setEditingSkill] = useState<SkillNote | null>(null);

  const startNewSkill = () => {
    setEditingSkill(null);
    setShowNewSkillModal(true);
  };

  const startEditSkill = (skill: SkillNote) => {
    setEditingSkill(skill);
    setShowNewSkillModal(true);
  };

  // Sync to local storage
  useEffect(() => {
    localStorage.setItem('javits_obsidian_skills', JSON.stringify(skills));
  }, [skills]);

  const activeSkill = useMemo(() => {
    return skills.find(s => s.id === activeSkillId) || skills[0];
  }, [skills, activeSkillId]);

  const handleToggleTask = (subSkillId: string, taskId: string) => {
    setSkills((prev) =>
      prev.map((skill) => {
        if (skill.id !== activeSkillId) return skill;
        return {
          ...skill,
          subSkills: skill.subSkills.map((sub) => {
            if (sub.id !== subSkillId) return sub;
            return {
              ...sub,
              tasks: sub.tasks.map((task) => {
                if (task.id !== taskId) return task;
                return { ...task, completed: !task.completed };
              }),
            };
          }),
        };
      })
    );
  };


  const startEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setCurrentLevel((goal.currentLevel as any) || 'beginner');
    setErrorMsg(null);
    setShowNewGoal(true);
  };

  const startNewGoal = () => {
    setEditingGoal(null);
    setCurrentLevel('beginner');
    setErrorMsg(null);
    setShowNewGoal(true);
  };

  const toggleGoalExpand = (goalId: string) => {
    setExpandedGoalIds(prev => ({
      ...prev,
      [goalId]: !prev[goalId]
    }));
  };

  const { data: goals, isLoading: goalsLoading } = useQuery({
    queryKey: ['goals'],
    queryFn: () => api.get<Goal[]>('/api/v1/goals'),
  });

  const { data: habits, isLoading: habitsLoading } = useQuery({
    queryKey: ['habits', 'daily'],
    queryFn: () => api.get<Habit[]>('/api/v1/habits'),
  });

  const addGoal = useMutation({
    mutationFn: (data: Partial<Goal>) => api.post('/api/v1/goals', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      setShowNewGoal(false);
      setErrorMsg(null);
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Có lỗi xảy ra khi tạo mục tiêu học tập.');
    }
  });

  const updateGoal = useMutation({
    mutationFn: ({ id, ...data }: Partial<Goal> & { id: string }) => api.patch(`/api/v1/goals/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      setShowNewGoal(false);
      setEditingGoal(null);
      setErrorMsg(null);
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Có lỗi xảy ra khi cập nhật mục tiêu.');
    }
  });

  const deleteGoal = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/goals/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['habits', 'daily'] });
      setShowNewGoal(false);
      setEditingGoal(null);
      setErrorMsg(null);
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Có lỗi xảy ra khi xoá mục tiêu.');
    }
  });

  const updateHabit = useMutation({
    mutationFn: ({ id, ...data }: Partial<Habit> & { id: string }) => api.patch(`/api/v1/habits/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits', 'daily'] });
      setEditingHabit(null);
      setErrorMsg(null);
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Có lỗi xảy ra khi cập nhật thói quen.');
    }
  });

  const deleteHabit = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/habits/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits', 'daily'] });
      setEditingHabit(null);
      setErrorMsg(null);
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Có lỗi xảy ra khi xoá thói quen.');
    }
  });

  const checkinMutation = useMutation({
    mutationFn: (vars: { habitId: string; status: 'COMPLETED' | 'FROZEN' | null }) =>
      api.post('/api/v1/habits/checkin', vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits', 'daily'] });
    },
  });

  const totalStreak = habits?.reduce((sum, h) => sum + h.streakDays, 0) || 0;
  const longest = habits?.reduce(
    (best, h) => (h.streakDays > (best?.streakDays || 0) ? h : best),
    habits[0],
  );

  return (
    <article className="space-y-10 ink-rise">
      <BackTrail />

      <header className="grid grid-cols-12 gap-6 items-start">
        <div className="col-span-12 md:col-span-8">
          <div className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.2em] text-moss mb-3">
            <span className="pulse-dot" /> department · {expert.routeSection} · goal-habit
          </div>
          <h1 className="font-display font-semibold text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.9] tracking-[-0.035em] mb-4">
            <span className="gradient-text">Goal</span> &amp; Habit.
          </h1>
          <p className="font-sans text-[1.05rem] leading-relaxed text-ink-2 max-w-[55ch]">
            {expert.voiceTagline} Đếm streak, không đếm guilt. {expert.sampleQuote}
          </p>
        </div>
        <div className="col-span-12 md:col-span-4 flex justify-end pt-2">
          {activeTab === 'goals' && (
            <Button variant="seal" onClick={startNewGoal} className="seal-press shadow-[0_4px_14px_rgba(34,197,94,0.15)]">
              + New Learning Goal
            </Button>
          )}
        </div>
      </header>

      {/* New/Edit Goal Modal */}
      {showNewGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-paper/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl glass border-gradient p-8 rounded-[var(--radius-lg)] space-y-6 shadow-2xl animate-in zoom-in-95 duration-300">
            <button
              onClick={() => { setShowNewGoal(false); setEditingGoal(null); setErrorMsg(null); }}
              className="absolute top-4 right-4 text-ink-soft hover:text-ink transition-colors cursor-pointer text-lg p-2"
            >
              ✕
            </button>
            <SectionTitle eyebrow="initiate" title={editingGoal ? "Chỉnh sửa mục tiêu" : "Mục tiêu mới"} />
            
            {errorMsg && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-4 text-sm text-red-400 font-sans">
                ⚠️ {errorMsg}
              </div>
            )}

            <form onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const data = {
                title: fd.get('title') as string,
                description: fd.get('description') as string,
                currentLevel,
              };
              if (editingGoal) {
                updateGoal.mutate({ id: editingGoal.id, ...data });
              } else {
                addGoal.mutate(data);
              }
            }} className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <Input 
                  label="Tên mục tiêu" 
                  name="title" 
                  required 
                  defaultValue={editingGoal?.title || ''} 
                  placeholder="Ví dụ: Master React.js trong 3 tháng" 
                />
                <Input 
                  label="Mô tả / Lộ trình" 
                  name="description" 
                  defaultValue={editingGoal?.description || ''} 
                  placeholder="Bạn muốn đạt được điều gì cụ thể?" 
                />
                
                <div className="space-y-2">
                  <label className="block font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-soft pl-1">
                    Trình độ hiện tại của bạn
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'beginner', label: 'Mới bắt đầu', desc: 'Chưa có nền tảng' },
                      { id: 'intermediate', label: 'Cơ bản', desc: 'Đã biết sơ qua' },
                      { id: 'advanced', label: 'Nâng cao', desc: 'Đã có kinh nghiệm' },
                    ].map((level) => (
                      <button
                        key={level.id}
                        type="button"
                        onClick={() => setCurrentLevel(level.id as any)}
                        className={cn(
                          "flex flex-col items-center justify-center p-3 rounded-lg border text-center transition-all duration-300 cursor-pointer",
                          currentLevel === level.id
                            ? "bg-moss/10 border-moss text-moss shadow-[0_0_12px_rgba(34,197,94,0.15)]"
                            : "bg-paper-3/40 border-ink-faint/10 text-ink-soft hover:text-ink hover:border-ink-faint/30"
                        )}
                      >
                        <span className="font-sans text-[0.85rem] font-semibold">{level.label}</span>
                        <span className="text-[0.6rem] opacity-75 mt-0.5">{level.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="space-y-4 flex flex-col justify-between">
                <div className="rounded-lg bg-moss/5 border border-moss/10 p-4 text-sm text-ink-soft italic">
                  💡 Sau khi khởi tạo hoặc cập nhật, Expert sẽ đồng bộ lộ trình của bạn để hướng dẫn hiệu quả nhất.
                </div>
                <div className="flex gap-3 justify-end pt-6 items-center">
                  {editingGoal && (
                    <Button 
                      variant="ghost" 
                      type="button" 
                      className="text-red-500 hover:text-white hover:bg-red-500/20 border-red-500/20 mr-auto !px-3"
                      onClick={() => {
                        if (confirm("Bạn có chắc chắn muốn xoá mục tiêu này cùng toàn bộ các thói quen liên kết không? Hành động này không thể hoàn tác.")) {
                          deleteGoal.mutate(editingGoal.id);
                        }
                      }}
                      isLoading={deleteGoal.isPending}
                    >
                      🗑️ Xoá
                    </Button>
                  )}
                  <Button variant="ghost" type="button" onClick={() => { setShowNewGoal(false); setEditingGoal(null); setErrorMsg(null); }}>Hủy</Button>
                  <Button variant="seal" type="submit" isLoading={addGoal.isPending || updateGoal.isPending}>
                    {editingGoal ? "Lưu" : "Bắt đầu"}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Habit Modal */}
      {editingHabit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-paper/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl glass border-gradient p-8 rounded-[var(--radius-lg)] space-y-6 shadow-2xl animate-in zoom-in-95 duration-300">
            <button
              onClick={() => { setEditingHabit(null); setErrorMsg(null); }}
              className="absolute top-4 right-4 text-ink-soft hover:text-ink transition-colors cursor-pointer text-lg p-2"
            >
              ✕
            </button>
            <SectionTitle eyebrow="refine" title="Chỉnh sửa thói quen" />

            {errorMsg && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-4 text-sm text-red-400 font-sans">
                ⚠️ {errorMsg}
              </div>
            )}

            <form onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              updateHabit.mutate({
                id: editingHabit.id,
                title: fd.get('title') as string,
                description: fd.get('description') as string,
                cadence: fd.get('cadence') as any,
              });
            }} className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <Input 
                  label="Tên thói quen / Nhiệm vụ" 
                  name="title" 
                  required 
                  defaultValue={editingHabit.title} 
                  placeholder="Ví dụ: Đọc 2 trang sách React" 
                />
                <Input 
                  label="Mô tả chi tiết" 
                  name="description" 
                  defaultValue={editingHabit.description || ''} 
                  placeholder="Giải thích tại sao thói quen này quan trọng" 
                />
              </div>
              <div className="space-y-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <label className="block font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-soft pl-1">
                    Tần suất (Cadence)
                  </label>
                  <select 
                    name="cadence" 
                    defaultValue={editingHabit.cadence}
                    className="w-full font-sans text-ink rounded-[var(--radius-sm)] h-11 px-3.5 py-2 text-[0.95rem] bg-[oklch(1_0_0_/_0.03)] border border-[oklch(1_0_0_/_0.10)] focus:border-vermilion outline-none transition-[border-color,box-shadow]"
                  >
                    <option value="DAILY" className="bg-paper text-ink">Hàng ngày (DAILY)</option>
                    <option value="WEEKLY" className="bg-paper text-ink">Hàng tuần (WEEKLY)</option>
                    <option value="CUSTOM" className="bg-paper text-ink">Tùy chỉnh (CUSTOM)</option>
                  </select>
                </div>
                <div className="flex gap-3 justify-end pt-6 items-center">
                  <Button 
                    variant="ghost" 
                    type="button" 
                    className="text-red-500 hover:text-white hover:bg-red-500/20 border-red-500/20 mr-auto !px-3"
                    onClick={() => {
                      if (confirm("Bạn có chắc chắn muốn xoá thói quen này không?")) {
                        deleteHabit.mutate(editingHabit.id);
                      }
                    }}
                    isLoading={deleteHabit.isPending}
                  >
                    🗑️ Xoá
                  </Button>
                  <Button variant="ghost" type="button" onClick={() => { setEditingHabit(null); setErrorMsg(null); }}>Hủy</Button>
                  <Button variant="seal" type="submit" isLoading={updateHabit.isPending}>Lưu</Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Premium Main Tab Switcher */}
      <div className="flex border-b border-ink-faint/10 pb-1">
        <div className="flex bg-paper-3/20 p-1 rounded-xl border border-ink-faint/5 backdrop-blur-sm">
          {[
            { id: 'daily', label: '⚡ Hôm nay', count: habits?.length || 0 },
            { id: 'goals', label: '🎯 Lộ trình', count: goals?.length || 0 },
            { id: 'skills', label: '🧠 Kỹ năng (Obsidian)', count: skills.length },
            { id: 'guide', label: '📘 Hướng dẫn', count: null },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "px-5 py-2 text-sm font-sans font-medium rounded-lg transition-all duration-300 cursor-pointer flex items-center gap-2",
                activeTab === tab.id
                  ? "bg-moss text-white shadow-[0_4px_12px_rgba(34,197,94,0.2)] font-semibold"
                  : "text-ink-soft hover:text-ink hover:bg-paper-3/30"
              )}
            >
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span className={cn(
                  "text-[0.7rem] px-1.5 py-0.5 rounded-full font-mono font-bold leading-none",
                  activeTab === tab.id ? "bg-white/20 text-white" : "bg-paper-3 text-ink-soft"
                )}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Render Tab Contents */}
      {activeTab === 'daily' && (
        <div className="space-y-10 animate-in fade-in duration-300">
          {/* Streak Horizontal Overview Banner */}
          <Card className="glass border-gradient !p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)]">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center divide-y md:divide-y-0 md:divide-x divide-ink-faint/10">
              {/* Column 1: Longest Active */}
              <div className="pb-4 md:pb-0 flex flex-col justify-center">
                <span className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-soft mb-1.5 block">longest active streak</span>
                {longest ? (
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-[2.2rem] font-bold num text-ink leading-none">{longest.streakDays}</span>
                    <span className="font-display italic text-ink-soft text-[1.1rem]">days</span>
                    <span className="text-moss text-[0.75rem] font-serif italic truncate max-w-[15ch]" title={longest.title}>
                      ({longest.title})
                    </span>
                  </div>
                ) : (
                  <span className="text-sm text-ink-faint italic py-1">Chưa có streak nào</span>
                )}
              </div>

              {/* Column 2: Active Habits */}
              <div className="py-4 md:py-0 md:pl-6 flex flex-col justify-center">
                <span className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-moss mb-1.5 block">checked-in today</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-[2.2rem] font-bold num text-ink leading-none">
                    {habits?.filter((h) => h.todayCheckin?.status === 'COMPLETED').length || 0}
                  </span>
                  <span className="text-ink-soft text-[1.1rem]">/ {habits?.length || 0} active</span>
                </div>
              </div>

              {/* Column 3: Aggregate Days */}
              <div className="pt-4 md:pt-0 md:pl-6 flex flex-col justify-center">
                <span className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-soft mb-1.5 block">aggregate consistency</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-[2.2rem] font-bold num text-ink leading-none">{totalStreak}</span>
                  <span className="text-ink-soft text-[1.1rem]">days total</span>
                </div>
              </div>
            </div>
          </Card>

          {/* Daily Checklist */}
          <div className="space-y-4">
            <SectionTitle eyebrow="daily checklists" title="Nhiệm vụ hôm nay" />

            <Card className="glass border-gradient !p-0 overflow-hidden shadow-lg">
              {habitsLoading ? (
                <div className="p-12 text-center text-ink-soft font-mono animate-pulse">Syncing habits...</div>
              ) : habits?.length === 0 ? (
                <div className="p-12 text-center text-ink-soft font-serif italic">
                  Hãy thêm mục tiêu học tập ở Tab "Lộ trình" và nhấp "Tạo thói quen AI" để bắt đầu.
                </div>
              ) : (
                <ul className="divide-y divide-ink-faint/10">
                  {habits?.map((h) => (
                    <li key={h.id} className="px-6 py-4 group hover:bg-moss/[0.02] transition-all duration-300">
                      <HabitRowView 
                        row={h} 
                        onToggle={() => checkinMutation.mutate({ habitId: h.id, status: h.todayCheckin?.status === 'COMPLETED' ? null : 'COMPLETED' })} 
                        onEdit={() => setEditingHabit(h)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* AI Learning Mentor */}
          <div className="grid grid-cols-12 gap-8 pt-4">
            <div className="col-span-12 md:col-span-8 space-y-4">
              <SectionTitle eyebrow="iii · coach" title="Trợ lý AI Learning Mentor" />
              <Card className="glass border-gradient p-6 shadow-md">
                <div className="flex items-center gap-3 mb-4">
                  <div className="pulse-dot" />
                  <h3 className="font-display font-semibold text-xl text-moss">Chiến lược học tập</h3>
                </div>
                <p className="text-ink-2 text-[0.96rem] leading-relaxed mb-6">
                  Dựa trên tiến độ hiện tại, bạn đang duy trì rất tốt thói quen 'Học React'. 
                  Tuy nhiên, thói quen 'Giải thuật' đã trễ 3 ngày. Đề xuất: Giảm thời gian học React xuống 15 phút 
                  để dành 15 phút cho Giải thuật, giữ cho "mạch" tư duy không bị đứt đoạn.
                </p>
                <div className="flex gap-3">
                  <Button variant="ghost" size="sm" className="text-xs">Xem phân tích sâu</Button>
                  <Button variant="seal" size="sm" className="text-xs">Điều chỉnh lộ trình</Button>
                </div>
              </Card>
            </div>
            <Marginalia number="01" className="col-span-12 md:col-span-4 flex items-center">
              "Ý nghĩa thực sự của chuỗi Streak không nằm ở con số. Nó là minh chứng cho sự kiên trì trung thực được lưu lại trong một hệ thống bạn không thể tự nói dối bản thân."
            </Marginalia>
          </div>
        </div>
      )}

      {activeTab === 'goals' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="flex justify-between items-center">
            <SectionTitle eyebrow="ii · goals" title="Lộ trình học tập" />
            <Button variant="seal" onClick={startNewGoal} className="seal-press shadow-[0_4px_14px_rgba(34,197,94,0.15)] md:hidden">
              + New Goal
            </Button>
          </div>

          {goalsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2].map(i => <div key={i} className="h-32 bg-paper-3 rounded-xl animate-pulse" />)}
            </div>
          ) : goals?.length === 0 ? (
            <Card className="p-12 text-center border-dashed border-ink-faint">
              <p className="text-ink-soft font-serif italic mb-4">Chưa có mục tiêu học tập nào.</p>
              <Button variant="seal" onClick={startNewGoal}>+ Khởi tạo mục tiêu đầu tiên</Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {goals?.map((g) => {
                const goalHabits = habits?.filter(h => h.goalId === g.id || h.goal?.title === g.title) || [];
                return (
                  <GoalCard 
                    key={g.id} 
                    row={g} 
                    habits={goalHabits}
                    isExpanded={!!expandedGoalIds[g.id]}
                    onToggleExpand={() => toggleGoalExpand(g.id)}
                    onEdit={() => startEditGoal(g)} 
                    onEditHabit={(h) => setEditingHabit(h)}
                    onCheckinHabit={(vars) => checkinMutation.mutate(vars)}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'guide' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <SectionTitle eyebrow="iv · guide" title="Hướng dẫn sử dụng" />
          
          <Card className="glass border-gradient p-8 rounded-[var(--radius-lg)] space-y-8 shadow-xl">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-ink-faint/10 pb-6">
              <div>
                <h3 className="font-display font-semibold text-2xl text-ink">Bắt đầu dễ dàng cùng Javits</h3>
                <p className="text-ink-soft text-sm mt-1">Làm quen với các tính năng cốt lõi của phòng ban Goal & Habit.</p>
              </div>
              <div className="flex bg-paper-3/40 p-1 rounded-xl border border-ink-faint/10 self-stretch sm:self-auto shadow-inner">
                <button
                  onClick={() => setGuideTab('web')}
                  className={cn(
                    "flex-1 sm:flex-none px-4 py-2 text-xs font-mono uppercase tracking-wider rounded-lg transition-all duration-300 cursor-pointer",
                    guideTab === 'web' 
                      ? "bg-moss text-white shadow-[0_0_12px_rgba(34,197,94,0.25)]" 
                      : "text-ink-soft hover:text-ink hover:bg-paper-3/20"
                  )}
                >
                  💻 Web Console
                </button>
                <button
                  onClick={() => setGuideTab('telegram')}
                  className={cn(
                    "flex-1 sm:flex-none px-4 py-2 text-xs font-mono uppercase tracking-wider rounded-lg transition-all duration-300 cursor-pointer",
                    guideTab === 'telegram' 
                      ? "bg-moss text-white shadow-[0_0_12px_rgba(34,197,94,0.25)]" 
                      : "text-ink-soft hover:text-ink hover:bg-paper-3/20"
                  )}
                >
                  📱 Telegram Bot & App
                </button>
              </div>
            </div>

            {guideTab === 'web' ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="glass border-gradient hover:border-moss/30 p-6 rounded-xl flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 shadow-sm">
                  <div className="space-y-4">
                    <div className="w-10 h-10 rounded-lg bg-moss/10 border border-moss/20 flex items-center justify-center text-moss font-mono font-bold text-lg shadow-[0_0_10px_rgba(34,197,94,0.1)]">
                      01
                    </div>
                    <h4 className="font-display font-semibold text-lg text-ink">1. Đặt mục tiêu học tập</h4>
                    <p className="text-ink-soft text-sm leading-relaxed">
                      Chuyển sang tab <strong className="text-moss font-medium hover:underline cursor-pointer" onClick={() => setActiveTab('goals')}>🎯 Lộ trình</strong> và bấm nút <strong>+ New Learning Goal</strong> để thiết lập mục tiêu lớn của bạn.
                    </p>
                  </div>
                  <div className="mt-6 text-[0.7rem] font-mono text-ink-faint uppercase tracking-widest border-t border-ink-faint/5 pt-4">
                    Xác định đích đến
                  </div>
                </div>

                <div className="glass border-gradient hover:border-moss/30 p-6 rounded-xl flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 shadow-sm">
                  <div className="space-y-4">
                    <div className="w-10 h-10 rounded-lg bg-moss/10 border border-moss/20 flex items-center justify-center text-moss font-mono font-bold text-lg shadow-[0_0_10px_rgba(34,197,94,0.1)]">
                      02
                    </div>
                    <h4 className="font-display font-semibold text-lg text-ink">2. AI đề xuất thói quen</h4>
                    <p className="text-ink-soft text-sm leading-relaxed">
                      Tại mục tiêu vừa tạo, nhấp chọn <strong className="text-moss font-medium">Tạo thói quen AI</strong>. Trí tuệ nhân tạo sẽ tự động phân tích lộ trình và đề xuất các thói quen lặp lại tối ưu.
                    </p>
                  </div>
                  <div className="mt-6 text-[0.7rem] font-mono text-ink-faint uppercase tracking-widest border-t border-ink-faint/5 pt-4">
                    Lộ trình tự động hóa
                  </div>
                </div>

                <div className="glass border-gradient hover:border-moss/30 p-6 rounded-xl flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 shadow-sm">
                  <div className="space-y-4">
                    <div className="w-10 h-10 rounded-lg bg-moss/10 border border-moss/20 flex items-center justify-center text-moss font-mono font-bold text-lg shadow-[0_0_10px_rgba(34,197,94,0.1)]">
                      03
                    </div>
                    <h4 className="font-display font-semibold text-lg text-ink">3. Check-in & Streak</h4>
                    <p className="text-ink-soft text-sm leading-relaxed">
                      Theo dõi hàng ngày tại tab <strong className="text-moss font-medium hover:underline cursor-pointer" onClick={() => setActiveTab('daily')}>⚡ Hôm nay</strong>. Nhấp checkbox hoàn thành để duy trì chuỗi Streak liên tục <strong className="text-ochre">🔥</strong>.
                    </p>
                  </div>
                  <div className="mt-6 text-[0.7rem] font-mono text-ink-faint uppercase tracking-widest border-t border-ink-faint/5 pt-4">
                    Kỷ luật & Tăng trưởng
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="glass border-gradient hover:border-moss/30 p-6 rounded-xl flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 shadow-sm">
                  <div className="space-y-4">
                    <div className="w-10 h-10 rounded-lg bg-moss/10 border border-moss/20 flex items-center justify-center text-moss font-mono font-bold text-lg shadow-[0_0_10px_rgba(34,197,94,0.1)]">
                      01
                    </div>
                    <h4 className="font-display font-semibold text-lg text-ink">1. Kết nối Telegram Bot</h4>
                    <p className="text-ink-soft text-sm leading-relaxed">
                      Bật Javits Bot trên Telegram, gửi lệnh <code>/start</code> và nhập mã liên kết tài khoản để kích hoạt trợ lý ảo đồng hành rảnh tay trên di động.
                    </p>
                  </div>
                  <div className="mt-6 text-[0.7rem] font-mono text-ink-faint uppercase tracking-widest border-t border-ink-faint/5 pt-4">
                    Liên kết đa nền tảng
                  </div>
                </div>

                <div className="glass border-gradient hover:border-moss/30 p-6 rounded-xl flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 shadow-sm">
                  <div className="space-y-4">
                    <div className="w-10 h-10 rounded-lg bg-moss/10 border border-moss/20 flex items-center justify-center text-moss font-mono font-bold text-lg shadow-[0_0_10px_rgba(34,197,94,0.1)]">
                      02
                    </div>
                    <h4 className="font-display font-semibold text-lg text-ink">2. Mini App & Đóng băng</h4>
                    <p className="text-ink-soft text-sm leading-relaxed">
                      Mở Mini App trực tiếp trong Telegram để check-in cực nhanh. Vào những ngày nghỉ lễ hoặc bận đột xuất, bấm nút <code>❄️</code> để bảo toàn chuỗi Streak của bạn.
                    </p>
                  </div>
                  <div className="mt-6 text-[0.7rem] font-mono text-ink-faint uppercase tracking-widest border-t border-ink-faint/5 pt-4">
                    Giữ mạch thói quen rảnh tay
                  </div>
                </div>

                <div className="glass border-gradient hover:border-moss/30 p-6 rounded-xl flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 shadow-sm">
                  <div className="space-y-4">
                    <div className="w-10 h-10 rounded-lg bg-moss/10 border border-moss/20 flex items-center justify-center text-moss font-mono font-bold text-lg shadow-[0_0_10px_rgba(34,197,94,0.1)]">
                      03
                    </div>
                    <h4 className="font-display font-semibold text-lg text-ink">3. AI nhắc nhở & Điều phối</h4>
                    <p className="text-ink-soft text-sm leading-relaxed">
                      AI Concierge sẽ phân tích nhịp sinh học và tiến trình của bạn để gửi lời nhắc nhở nhẹ nhàng vào thời điểm vàng, cam kết đồng hành không đem lại cảm giác tội lỗi.
                    </p>
                  </div>
                  <div className="mt-6 text-[0.7rem] font-mono text-ink-faint uppercase tracking-widest border-t border-ink-faint/5 pt-4">
                    Proactive Advisor
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'skills' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <SectionTitle eyebrow="v · vault" title="Obsidian Skill Workspace" />
            <Button 
              variant="seal" 
              onClick={startNewSkill} 
              className="seal-press shadow-[0_4px_14px_rgba(168,85,247,0.15)] bg-purple-600 hover:bg-purple-500 border-purple-500 text-white"
            >
              + New Skill Note (.md)
            </Button>
          </div>

          <div className="grid grid-cols-12 gap-6 items-start">
            {/* Left Column: Obsidian File Explorer Sidebar */}
            <div className="col-span-12 md:col-span-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4 font-mono text-zinc-200 shadow-lg min-h-[500px] flex flex-col justify-between relative overflow-hidden">
              <div>
                {/* Vault Title */}
                <div className="flex items-center gap-2 pb-3 mb-4 border-b border-zinc-800/80">
                  <span className="text-zinc-500">📂</span>
                  <span className="font-bold text-[0.8rem] uppercase tracking-wider text-purple-400">Javits Skills Vault</span>
                </div>

                {/* Subfolder */}
                <div className="pl-2 mb-2 flex items-center gap-1.5 text-zinc-400 text-xs font-semibold">
                  <span>📂</span>
                  <span>Skills</span>
                </div>

                {/* File List */}
                <div className="space-y-1.5 pl-4">
                  {skills.map((s) => {
                    const totalTasks = s.subSkills.reduce((sum, sub) => sum + sub.tasks.length, 0);
                    const completedTasks = s.subSkills.reduce((sum, sub) => sum + sub.tasks.filter(t => t.completed).length, 0);
                    const percent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

                    return (
                      <button
                        key={s.id}
                        onClick={() => {
                          setActiveSkillId(s.id);
                          setWorkspaceMode('note');
                        }}
                        className={cn(
                          "w-full text-left px-3 py-2 rounded-lg text-[0.75rem] flex items-center justify-between border transition-all cursor-pointer",
                          activeSkillId === s.id
                            ? "bg-purple-950/30 border-purple-800/80 text-purple-200 font-semibold"
                            : "bg-transparent border-transparent text-zinc-400 hover:bg-zinc-900/30 hover:text-zinc-200"
                        )}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span>{s.emoji}</span>
                          <span className="truncate">{s.title}.md</span>
                        </div>
                        <span className={cn(
                          "text-[0.62rem] px-1.5 py-0.5 rounded-full font-bold font-mono",
                          percent === 100
                            ? "bg-green-950/60 text-green-400 border border-green-900/50"
                            : percent > 0
                            ? "bg-purple-950/60 text-purple-400 border border-purple-900/50"
                            : "bg-zinc-900 text-zinc-500"
                        )}>
                          {percent}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Utility reset button */}
              <div className="pt-4 border-t border-zinc-900 flex justify-between gap-2 mt-6">
                <Button
                  variant="ghost"
                  onClick={() => {
                    if (confirm("Bạn có chắc chắn muốn khôi phục toàn bộ Note kỹ năng về trạng thái mặc định ban đầu không? Mọi thay đổi của bạn sẽ bị xóa.")) {
                      setSkills(DEFAULT_SKILL_NOTES);
                      setActiveSkillId('skill-reactjs');
                    }
                  }}
                  className="w-full text-[0.68rem] text-zinc-500 hover:text-red-400 hover:bg-red-950/10 border-zinc-800/40"
                  size="sm"
                >
                  ♻️ Reset Vault
                </Button>
              </div>
            </div>

            {/* Right Column: Active Note Reader / Editor */}
            <div className="col-span-12 md:col-span-8 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.85)] font-mono text-sm leading-relaxed overflow-hidden min-h-[500px] relative">
              {/* Glowing decorative blur background */}
              <div className="absolute top-0 right-0 -mr-20 -mt-20 h-56 w-56 rounded-full bg-purple-500/5 blur-3xl pointer-events-none" />

              {/* Mac window header chrome */}
              <div className="px-5 py-3 flex items-center justify-between border-b border-zinc-900/80 bg-zinc-900/20">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-green-500/70" />
                </div>
                
                {/* Active filename */}
                <div className="text-[0.72rem] font-bold text-zinc-400 bg-zinc-900/60 px-3 py-1 rounded-md border border-zinc-800/60 flex items-center gap-1.5 select-none">
                  {activeSkill ? (
                    <>
                      <span>{activeSkill?.emoji}</span>
                      <span>{activeSkill?.title}.md</span>
                    </>
                  ) : (
                    <span>empty_vault.md</span>
                  )}
                </div>

                {activeSkill ? (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => startEditSkill(activeSkill)}
                      className="px-2.5 py-1 rounded text-[0.68rem] font-semibold border border-purple-800/60 bg-purple-950/20 text-purple-300 hover:bg-purple-950/40 transition-colors cursor-pointer"
                      title="Sửa Note kỹ năng này"
                    >
                      ✏️ Sửa
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Bạn có chắc chắn muốn xóa kỹ năng "${activeSkill.title}" không? Hành động này không thể hoàn tác.`)) {
                          setSkills((prev) => {
                            const next = prev.filter((s) => s.id !== activeSkill.id);
                            if (next.length > 0 && next[0]) {
                              setActiveSkillId(next[0].id);
                            } else {
                              setActiveSkillId('');
                            }
                            return next;
                          });
                        }
                      }}
                      className="px-2.5 py-1 rounded text-[0.68rem] font-semibold border border-red-900/50 bg-red-950/10 text-red-400 hover:bg-red-950/20 transition-colors cursor-pointer"
                      title="Xóa Note kỹ năng này"
                    >
                      🗑️ Xóa
                    </button>
                  </div>
                ) : (
                  <div className="w-16" />
                )}
              </div>

              {!activeSkill ? (
                <div className="flex flex-col items-center justify-center text-center p-12 min-h-[440px] space-y-4 font-sans select-none animate-in fade-in duration-300">
                  <div className="w-16 h-16 rounded-2xl bg-purple-950/30 border border-purple-900/50 flex items-center justify-center text-3xl shadow-[0_0_20px_rgba(168,85,247,0.15)] animate-bounce" style={{ animationDuration: '3s' }}>
                    📂
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display font-bold text-lg text-purple-300">Vault Kỹ Năng Trống</h3>
                    <p className="text-zinc-500 text-xs max-w-[35ch] mx-auto leading-relaxed">
                      Javits Skill Vault của bạn hiện chưa có note kỹ năng nào. Hãy tạo một note mới hoặc khôi phục vault mặc định để bắt đầu!
                    </p>
                  </div>
                  <div className="flex gap-3 pt-2">
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setSkills(DEFAULT_SKILL_NOTES);
                        setActiveSkillId('skill-reactjs');
                      }}
                      className="text-xs border-zinc-800 hover:bg-zinc-900/45 text-zinc-300"
                    >
                      ♻️ Khôi phục Mặc định
                    </Button>
                    <Button
                      variant="seal"
                      onClick={startNewSkill}
                      className="text-xs bg-purple-600 hover:bg-purple-500 border-purple-500 text-white"
                    >
                      + New Skill Note (.md)
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Mode Selector Tab Bar */}
                  <div className="flex border-b border-zinc-900 bg-zinc-950">
                    <button
                      onClick={() => setWorkspaceMode('note')}
                      className={cn(
                        "flex-1 py-3 text-[0.68rem] uppercase tracking-wider font-bold border-b-2 transition-all cursor-pointer font-sans",
                        workspaceMode === 'note'
                          ? "border-purple-500 text-purple-400 bg-purple-950/5"
                          : "border-transparent text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/20"
                      )}
                    >
                      📝 Note View (Markdown)
                    </button>
                    <button
                      onClick={() => setWorkspaceMode('graph')}
                      className={cn(
                        "flex-1 py-3 text-[0.68rem] uppercase tracking-wider font-bold border-b-2 transition-all cursor-pointer font-sans",
                        workspaceMode === 'graph'
                          ? "border-purple-500 text-purple-400 bg-purple-950/5"
                          : "border-transparent text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/20"
                      )}
                    >
                      🕸️ Local Graph (Interactive physics)
                    </button>
                  </div>

                  {/* View Content Workspace */}
                  <div className="p-6">
                    {workspaceMode === 'note' ? (
                      <div className="space-y-6">
                        {/* YAML Properties Frontmatter */}
                        <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-4 backdrop-blur-md">
                          <div className="mb-3 text-[0.65rem] font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                            <span>📋</span>
                            <span>Properties (YAML Frontmatter)</span>
                          </div>
                          
                          <div className="space-y-2 text-xs text-zinc-400 font-mono">
                            <div className="flex items-center justify-between border-b border-zinc-900/60 pb-1.5">
                              <span className="font-semibold text-zinc-500">tags</span>
                              <div className="flex gap-1">
                                {activeSkill?.tags.map((tag) => (
                                  <span key={tag} className="rounded bg-purple-950/40 border border-purple-900/40 px-2 py-0.5 text-[0.62rem] text-purple-300">
                                    #skill/{tag}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-center justify-between border-b border-zinc-900/60 pb-1.5">
                              <span className="font-semibold text-zinc-500">level</span>
                              <span className={cn(
                                "rounded border px-2 py-0.5 font-bold text-[0.65rem]",
                                activeSkill?.level === 'Advanced'
                                  ? "bg-red-950/40 border-red-900/30 text-red-300"
                                  : activeSkill?.level === 'Intermediate'
                                  ? "bg-purple-950/40 border-purple-900/30 text-purple-300"
                                  : "bg-blue-950/40 border-blue-900/30 text-blue-300"
                              )}>
                                {activeSkill?.level}
                              </span>
                            </div>

                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-zinc-500">completion</span>
                              <div className="flex items-center gap-3 w-1/2 justify-end">
                                {(() => {
                                  const total = activeSkill?.subSkills.reduce((sum, sub) => sum + sub.tasks.length, 0) || 0;
                                  const done = activeSkill?.subSkills.reduce((sum, sub) => sum + sub.tasks.filter(t => t.completed).length, 0) || 0;
                                  const rate = total > 0 ? Math.round((done / total) * 100) : 0;
                                  return (
                                    <>
                                      <div className="w-full h-1.5 rounded-full bg-zinc-900 overflow-hidden border border-zinc-800">
                                        <div 
                                          className="h-full bg-gradient-to-r from-purple-500 to-green-400 rounded-full transition-all duration-500" 
                                          style={{ width: `${rate}%` }}
                                        />
                                      </div>
                                      <span className="text-[0.68rem] font-bold text-zinc-300 w-8 text-right">{rate}%</span>
                                    </>
                                  );
                                })()}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* RENDER NOTE CONTENT BODY */}
                        <div className="space-y-6 pt-2 select-text font-sans">
                          {/* Document Title Header */}
                          <h1 className="font-display font-semibold text-2xl leading-tight text-white border-b border-zinc-900 pb-3 flex items-center gap-3">
                            <span>{activeSkill?.emoji}</span>
                            <span>{activeSkill?.title}</span>
                          </h1>

                          {/* Callout Info box */}
                          <div className="rounded-r-lg border-l-4 border-purple-500 bg-purple-950/10 p-4 font-sans text-sm text-zinc-300">
                            <div className="font-bold text-purple-400 mb-1 flex items-center gap-1.5 uppercase tracking-wider text-[0.65rem]">
                              <span>💡</span>
                              <span>Goal & Skill Strategy</span>
                            </div>
                            <p className="text-[0.88rem] leading-relaxed italic">{activeSkill?.description}</p>
                          </div>

                          {/* Sub-skills H2 sections */}
                          <div className="space-y-6">
                            {activeSkill?.subSkills.map((sub) => {
                              const totalSub = sub.tasks.length;
                              const doneSub = sub.tasks.filter(t => t.completed).length;
                              const rateSub = totalSub > 0 ? Math.round((doneSub / totalSub) * 100) : 0;

                              return (
                                <div key={sub.id} className="rounded-xl border border-zinc-900 bg-zinc-900/10 p-4 space-y-4 hover:border-zinc-800/60 transition-colors">
                                  {/* Sub-skill Header */}
                                  <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                                    <h3 className="font-display font-bold text-md text-purple-300 flex items-center gap-2">
                                      <span className="h-1.5 w-1.5 rounded-full bg-purple-400" />
                                      {sub.title}
                                    </h3>
                                    <span className="font-mono text-[0.62rem] text-zinc-500 font-semibold bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
                                      {doneSub}/{totalSub} tasks completed ({rateSub}%)
                                    </span>
                                  </div>

                                  {/* Tasks Checkbox List */}
                                  <ul className="space-y-2.5">
                                    {sub.tasks.map((task) => (
                                      <li 
                                        key={task.id} 
                                        onClick={() => handleToggleTask(sub.id, task.id)}
                                        className="flex items-center gap-3 group/task cursor-pointer py-1 px-2 rounded-lg hover:bg-purple-950/10 transition-all duration-200"
                                      >
                                        <div className={cn(
                                          "w-5 h-5 rounded border transition-all flex items-center justify-center shrink-0",
                                          task.completed
                                            ? "bg-green-500 border-green-500 text-white shadow-[0_0_8px_rgba(34,197,94,0.35)] animate-in zoom-in-95 duration-100"
                                            : "border-zinc-700 bg-zinc-900 hover:border-purple-500/70"
                                        )}>
                                          {task.completed && (
                                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={4}>
                                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                            </svg>
                                          )}
                                        </div>

                                        <span className={cn(
                                          "text-[0.88rem] font-medium transition-all duration-300 font-sans",
                                          task.completed
                                            ? "line-through text-zinc-600 opacity-60"
                                            : "text-zinc-300 group-hover/task:text-white"
                                        )}>
                                          {task.title}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {activeSkill && (
                          <SkillGraphView skill={activeSkill} onToggleTask={handleToggleTask} />
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit/Create Obsidian Skill Note Modal */}
      {showNewSkillModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-paper/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-xl glass border-gradient p-8 rounded-[var(--radius-lg)] space-y-6 shadow-2xl animate-in zoom-in-95 duration-300 bg-zinc-950 border border-zinc-800 text-zinc-100 font-sans">
            <button
              onClick={() => { setShowNewSkillModal(false); setEditingSkill(null); }}
              className="absolute top-4 right-4 text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer text-lg p-2"
            >
              ✕
            </button>
            <SectionTitle eyebrow={editingSkill ? "refine" : "create"} title={editingSkill ? "Chỉnh sửa Skill Note (.md)" : "New Skill Note (.md)"} />

            <form onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const title = fd.get('skillTitle') as string;
              const emoji = fd.get('skillEmoji') as string || '🧠';
              const level = fd.get('skillLevel') as any || 'Intermediate';
              const tagsInput = fd.get('skillTags') as string || '';
              const tags = tagsInput.split(',').map(t => t.trim()).filter(Boolean);
              const description = fd.get('skillDesc') as string || '';
              const contentMarkdown = fd.get('skillMarkdown') as string || '';

              // Gather old tasks' completion state to preserve them
              const oldTasksMap = new Map<string, boolean>();
              if (editingSkill) {
                editingSkill.subSkills.forEach((sub) => {
                  sub.tasks.forEach((t) => {
                    oldTasksMap.set(t.title, t.completed);
                  });
                });
              }

              // Parse custom markdown structure
              const parseMarkdownInput = (text: string) => {
                const lines = text.split('\n');
                const subSkillsList: SubSkill[] = [];
                let currentSubSkill: SubSkill | null = null;
                let subIdx = 0;
                let taskIdx = 0;

                lines.forEach((line) => {
                  const trimmed = line.trim();
                  if (!trimmed) return;

                  if (trimmed.startsWith('-')) {
                    const taskTitle = trimmed.substring(1).trim();
                    if (currentSubSkill && taskTitle) {
                      currentSubSkill.tasks.push({
                        id: `task-custom-${Date.now()}-${taskIdx++}`,
                        title: taskTitle,
                        completed: oldTasksMap.get(taskTitle) || false,
                      });
                    }
                  } else {
                    currentSubSkill = {
                      id: `sub-custom-${Date.now()}-${subIdx++}`,
                      title: trimmed,
                      tasks: [],
                    };
                    subSkillsList.push(currentSubSkill);
                  }
                });

                return subSkillsList;
              };

              const parsedSubSkills = parseMarkdownInput(contentMarkdown);

              if (editingSkill) {
                const updatedNote: SkillNote = {
                  ...editingSkill,
                  title,
                  emoji,
                  tags,
                  level,
                  description,
                  subSkills: parsedSubSkills,
                };
                setSkills(prev => prev.map(s => s.id === editingSkill.id ? updatedNote : s));
                if (activeSkillId === editingSkill.id) {
                  setActiveSkillId(updatedNote.id);
                }
                setWorkspaceMode('note');
                setShowNewSkillModal(false);
                setEditingSkill(null);
              } else {
                const newNote: SkillNote = {
                  id: `skill-custom-${Date.now()}`,
                  title,
                  emoji,
                  tags,
                  level,
                  description,
                  subSkills: parsedSubSkills,
                };

                setSkills(prev => [...prev, newNote]);
                setActiveSkillId(newNote.id);
                setWorkspaceMode('note');
                setShowNewSkillModal(false);
              }
            }} className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-purple-400 mb-1">Tên kỹ năng</label>
                  <input
                    name="skillTitle"
                    required
                    defaultValue={editingSkill?.title || ''}
                    placeholder="Ví dụ: Figma Design"
                    className="w-full font-sans text-white rounded-lg h-10 px-3.5 bg-zinc-900 border border-zinc-800 focus:border-purple-500 outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-purple-400 mb-1">Emoji đại diện</label>
                  <input
                    name="skillEmoji"
                    defaultValue={editingSkill?.emoji || ''}
                    placeholder="Ví dụ: 🎨"
                    maxLength={2}
                    className="w-full font-sans text-center text-white rounded-lg h-10 px-3.5 bg-zinc-900 border border-zinc-800 focus:border-purple-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-purple-400 mb-1">Trình độ</label>
                  <select
                    name="skillLevel"
                    defaultValue={editingSkill?.level || 'Intermediate'}
                    className="w-full font-sans text-white rounded-lg h-10 px-3.5 bg-zinc-900 border border-zinc-800 focus:border-purple-500 outline-none transition-all"
                  >
                    <option value="Beginner" className="bg-zinc-950">Mới bắt đầu (Beginner)</option>
                    <option value="Intermediate" className="bg-zinc-950">Cơ bản/Trung cấp (Intermediate)</option>
                    <option value="Advanced" className="bg-zinc-950">Nâng cao (Advanced)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-purple-400 mb-1">Tags (cách nhau bởi dấu phẩy)</label>
                  <input
                    name="skillTags"
                    defaultValue={editingSkill?.tags.join(', ') || ''}
                    placeholder="design, UIUX"
                    className="w-full font-sans text-white rounded-lg h-10 px-3.5 bg-zinc-900 border border-zinc-800 focus:border-purple-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-purple-400 mb-1">Mô tả định hướng kỹ năng</label>
                <textarea
                  name="skillDesc"
                  rows={2}
                  defaultValue={editingSkill?.description || ''}
                  placeholder="Làm chủ các nguyên lý thiết kế UI/UX trên Figma để tạo ra sản phẩm hoàn hảo..."
                  className="w-full font-sans text-white rounded-lg p-2.5 bg-zinc-900 border border-zinc-800 focus:border-purple-500 outline-none transition-all resize-none text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-purple-400 mb-1.5 flex items-center justify-between">
                  <span>Kỹ năng nhỏ & Task (Định dạng Markdown)</span>
                  <span className="text-[0.62rem] text-zinc-500 font-normal normal-case">Tên kỹ năng nhỏ viết thường · Task bắt đầu bằng dấu gạch ngang (-)</span>
                </label>
                <textarea
                  name="skillMarkdown"
                  rows={6}
                  required
                  defaultValue={editingSkill ? serializeSkillToMarkdown(editingSkill.subSkills) : ''}
                  placeholder={`Thiết kế Giao diện\n- Vẽ Wireframe cơ bản\n- Tạo Component & Auto Layout\n\nHiệu ứng & Prototype\n- Làm quen Smart Animate\n- Thực hành Prototype ứng dụng`}
                  className="w-full font-mono text-zinc-300 rounded-lg p-3 bg-zinc-900 border border-zinc-800 focus:border-purple-500 outline-none transition-all resize-none text-xs leading-relaxed"
                />
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <Button variant="ghost" type="button" onClick={() => { setShowNewSkillModal(false); setEditingSkill(null); }} className="text-zinc-400 hover:text-zinc-200 border-zinc-800 hover:bg-zinc-900/30">Hủy</Button>
                <Button variant="seal" type="submit" className="bg-purple-600 hover:bg-purple-500 border-purple-500 text-white">
                  {editingSkill ? "Cập nhật Skill Note" : "Tạo Skill Note (.md)"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="rule font-mono text-[0.65rem] uppercase tracking-[0.2em] pt-6">
        <span>Javits Goal & Habit Intelligence Engine v1.0</span>
      </div>
    </article>
  );
}

function HabitRowView({ row, onToggle, onEdit }: { row: Habit; onToggle: () => void; onEdit: () => void }) {
  const isCompleted = row.todayCheckin?.status === 'COMPLETED';

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <button 
          onClick={onToggle}
          className={cn(
            "w-6 h-6 rounded-lg border transition-all duration-300 flex items-center justify-center cursor-pointer",
            isCompleted 
              ? "bg-moss border-moss text-white shadow-[0_0_8px_rgba(34,197,94,0.3)] scale-105" 
              : "border-ink-faint/30 hover:border-moss bg-paper-3/20"
          )}
        >
          {isCompleted && (
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          )}
        </button>
        
        <div className="space-y-1 min-w-0">
          <div className="flex items-baseline gap-2 flex-wrap sm:flex-nowrap">
            <span className={cn(
              "font-sans text-[1rem] font-medium transition-all duration-300",
              isCompleted ? "text-ink-soft line-through opacity-60" : "text-ink group-hover:text-moss"
            )}>
              {row.title}
            </span>
            <span className="font-mono text-[0.6rem] uppercase tracking-wider bg-paper-3/45 px-1.5 py-0.5 rounded text-ink-faint shrink-0">
              {row.cadence}
            </span>
          </div>
          
          {row.description && (
            <p className={cn(
              "text-[0.8rem] text-ink-soft line-clamp-1 transition-all",
              isCompleted && "opacity-50"
            )}>
              {row.description}
            </p>
          )}

          <p className="text-[0.72rem] text-ink-soft flex items-center gap-2">
            <span className="font-sans font-medium uppercase tracking-tight text-[0.62rem] bg-moss/10 text-moss/90 px-2 py-0.5 rounded">
              {row.goal?.title || 'Cá nhân'}
            </span>
            <span className="text-ink-faint">· last check-in: {isCompleted ? 'today' : '—'}</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <button
          onClick={onEdit}
          className="h-8 w-8 rounded-full border border-ink-faint/10 hover:border-moss/45 hover:bg-moss/[0.04] text-xs flex items-center justify-center transition-all cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100 shrink-0"
          title="Chỉnh sửa thói quen"
        >
          ✏️
        </button>
        <div className="text-right flex flex-col justify-center items-end min-w-[70px]">
          <div className="flex items-center gap-1">
            <span className={cn("text-[1.3rem] font-bold num transition-colors", isCompleted ? "text-moss" : "text-ink")}>
              {row.streakDays}
            </span>
            <span className="text-[0.85rem] text-ochre">🔥</span>
          </div>
          <div className="font-mono text-[0.55rem] uppercase tracking-[0.1em] text-ink-faint">
            best · {row.bestStreak}d
          </div>
        </div>
      </div>
    </div>
  );
}

function GoalCard({ 
  row, 
  onEdit, 
  habits = [], 
  isExpanded, 
  onToggleExpand,
  onEditHabit,
  onCheckinHabit
}: { 
  row: Goal; 
  onEdit: () => void; 
  habits: Habit[]; 
  isExpanded: boolean; 
  onToggleExpand: () => void;
  onEditHabit: (h: Habit) => void;
  onCheckinHabit: (vars: { habitId: string; status: 'COMPLETED' | 'FROZEN' | null }) => void;
}) {
  const queryClient = useQueryClient();
  const generateHabits = useMutation({
    mutationFn: (goalId: string) => api.post('/api/v1/habits/generate', { goalId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits', 'daily'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
    },
  });

  const levelLabels: Record<string, string> = {
    beginner: 'Beginner 🌟',
    intermediate: 'Intermediate 🚀',
    advanced: 'Advanced 🔥',
  };

  return (
    <Card 
      className={cn(
        "glass hover:border-moss/50 transition-all duration-300 flex flex-col justify-between overflow-hidden shadow-sm",
        isExpanded ? "border-moss/40 shadow-[0_4px_20px_rgba(34,197,94,0.04)]" : ""
      )}
    >
      {/* Main card header and body (Clickable to expand) */}
      <div className="cursor-pointer p-6 pb-4" onClick={onToggleExpand}>
        <div className="flex items-center justify-between gap-4 mb-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[0.62rem] uppercase tracking-wider bg-paper-3 px-2 py-0.5 rounded text-ink-soft">
              {row.status}
            </span>
            {row.currentLevel && (
              <span className="font-mono text-[0.6rem] tracking-wider bg-moss/10 text-moss px-2 py-0.5 rounded uppercase">
                {levelLabels[row.currentLevel] || row.currentLevel}
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[0.7rem] tracking-[0.1em] text-ink-soft">
              {habits.length} habits
            </span>
            <span className={cn(
              "text-[0.65rem] transition-transform duration-300 text-ink-soft",
              isExpanded ? "rotate-180" : ""
            )}>
              ▼
            </span>
          </div>
        </div>

        <CardTitle className="!text-[1.35rem] group-hover:text-moss transition-colors leading-tight">
          {row.title}
        </CardTitle>
        
        {row.description && (
          <p className="mt-2 text-[0.82rem] text-ink-soft italic line-clamp-2 leading-relaxed">
            {row.description}
          </p>
        )}
      </div>

      {/* Collapsible Nested Habits Section */}
      {isExpanded && (
        <div className="border-t border-ink-faint/10 bg-moss/[0.01] px-6 py-4 space-y-3 animate-in slide-in-from-top-2 duration-300">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-ink-faint">
              linked habits list
            </span>
            {habits.length === 0 && (
              <Button 
                variant="ghost" 
                size="sm" 
                className="text-[0.6rem] uppercase tracking-wider py-1 !px-2 h-auto"
                onClick={(e) => {
                  e.stopPropagation();
                  generateHabits.mutate(row.id);
                }}
                isLoading={generateHabits.isPending}
              >
                ⚡ Auto-Generate
              </Button>
            )}
          </div>

          {habits.length === 0 ? (
            <p className="text-xs text-ink-faint italic py-2">Chưa có thói quen nào. Hãy nhấp Tạo thói quen AI để đề xuất tự động.</p>
          ) : (
            <div className="divide-y divide-ink-faint/5">
              {habits.map(h => (
                <div key={h.id} className="py-2.5 flex items-center justify-between gap-3 text-xs group/item">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onCheckinHabit({ habitId: h.id, status: h.todayCheckin?.status === 'COMPLETED' ? null : 'COMPLETED' });
                      }}
                      className={cn(
                        "w-4.5 h-4.5 rounded border transition-all flex items-center justify-center cursor-pointer shrink-0",
                        h.todayCheckin?.status === 'COMPLETED' ? "bg-moss border-moss text-white" : "border-ink-faint/40 hover:border-moss bg-paper-3/20"
                      )}
                    >
                      {h.todayCheckin?.status === 'COMPLETED' && (
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={4}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </button>
                    <span className={cn(
                      "font-sans transition-all truncate",
                      h.todayCheckin?.status === 'COMPLETED' ? "line-through text-ink-faint opacity-60" : "text-ink-soft group-hover/item:text-ink"
                    )}>
                      {h.title}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-[0.65rem] text-ink-faint">
                      {h.streakDays}d 🔥
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditHabit(h);
                      }}
                      className="opacity-0 group-hover/item:opacity-100 hover:text-moss text-[0.7rem] transition-all cursor-pointer p-0.5"
                      title="Sửa thói quen"
                    >
                      ✏️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Card footer (actions bar) */}
      <div className="p-6 pt-2.5 border-t border-ink-faint/5 flex items-center justify-between">
        <div className="flex -space-x-1.5">
          {Array.from({ length: Math.min(habits.length, 5) }).map((_, i) => (
            <div 
              key={i} 
              className={cn(
                "w-2.5 h-2.5 rounded-full border border-paper shadow-sm",
                habits[i]?.todayCheckin?.status === 'COMPLETED' ? "bg-moss" : "bg-moss/30"
              )} 
            />
          ))}
          {habits.length > 5 && (
            <span className="text-[0.6rem] font-mono text-ink-faint pl-2">+{habits.length - 5}</span>
          )}
        </div>

        <div className="flex gap-2">
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-[0.65rem] uppercase tracking-wider !px-2.5 h-7"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            title="Chỉnh sửa mục tiêu"
          >
            ✏️ Sửa
          </Button>
          
          {habits.length === 0 && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="text-[0.65rem] uppercase tracking-wider h-7"
              onClick={(e) => {
                e.stopPropagation();
                generateHabits.mutate(row.id);
              }}
              isLoading={generateHabits.isPending}
            >
              Tạo thói quen AI
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
