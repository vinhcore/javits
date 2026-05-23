import { Card, CardEyebrow, CardHeader, CardTitle } from '@/shared/ui/Card';
import { Marginalia } from '@/shared/ui/Marginalia';
import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/lib/cn';
import { BackTrail, SectionTitle } from './ExpertChrome';
import { EXPERTS } from './mock';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { ChatBox } from '@/shared/ui/ChatBox';
import { Input } from '@/shared/ui/Input';
import { useState, useEffect } from 'react';
import { ProjectHealthStat, AiInsightBox, TimelineBar } from './components/PmExpertComponents';

interface TaskRow {
  id: string;
  title: string;
  status: 'TODO' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  dueDate: string | null;
  project?: { name: string };
}

interface ProjectRow {
  id: string;
  name: string;
  description: string | null;
  status: 'OPEN' | 'CLOSED' | 'ARCHIVED';
  deadline: string | null;
  goal?: { title: string };
  tasks: TaskRow[];
}

interface DbExpert {
  id: string;
  type: 'MONEY' | 'GOAL_HABIT' | 'PM' | 'CONCIERGE' | 'CUSTOM';
  name: string;
  prompt: string;
  isEnabled: boolean;
  isBuiltin: boolean;
}

const expert = EXPERTS.find((e) => e.type === 'pm')!;

const statusColor: Record<ProjectRow['status'], string> = {
  'OPEN': 'text-moss',
  'CLOSED': 'text-ink-soft',
  'ARCHIVED': 'text-ink-faint',
};

export function PmExpertPage() {
  const queryClient = useQueryClient();
  const [showNewProject, setShowNewProject] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>();

  const { data: expertsData, isLoading: expertsLoading } = useQuery({
    queryKey: ['experts'],
    queryFn: () => api.get<{ experts: DbExpert[] }>('/api/v1/experts'),
  });

  const pmExpert = expertsData?.experts.find(e => e.type === 'PM');

  const [promptText, setPromptText] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);

  useEffect(() => {
    if (pmExpert) {
      setPromptText(pmExpert.prompt);
      setIsEnabled(pmExpert.isEnabled);
    }
  }, [pmExpert]);

  const updateExpertMutation = useMutation({
    mutationFn: (vars: { prompt: string; isEnabled: boolean }) =>
      api.patch(`/api/v1/experts/${pmExpert!.id}`, vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['experts'] });
    },
  });

  const isChanged = pmExpert && (promptText !== pmExpert.prompt || isEnabled !== pmExpert.isEnabled);

  const handleDiscard = () => {
    if (pmExpert) {
      setPromptText(pmExpert.prompt);
      setIsEnabled(pmExpert.isEnabled);
    }
  };

  const { data: projects, isLoading: projectsLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get<ProjectRow[]>('/api/v1/projects'),
  });

  const { data: tasks, isLoading: tasksLoading } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => api.get<TaskRow[]>('/api/v1/tasks'),
  });

  // Mutations
  const addTask = useMutation({
    mutationFn: (data: Partial<TaskRow> & { projectId?: string }) => api.post('/api/v1/tasks', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setNewTaskTitle('');
    },
  });

  const updateTask = useMutation({
    mutationFn: ({ id, ...data }: Partial<TaskRow>) => api.patch(`/api/v1/tasks/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const addProject = useMutation({
    mutationFn: (data: Partial<ProjectRow>) => api.post('/api/v1/projects', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setShowNewProject(false);
    },
  });

  const activeProjects = projects?.filter(p => p.status === 'OPEN') || [];
  const upcomingTasks = tasks?.filter(t => t.status !== 'DONE').sort((a, b) => {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
  }).slice(0, 5) || [];

  const handleQuickAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    addTask.mutate({ title: newTaskTitle, projectId: selectedProjectId });
  };

  // Stats calculation
  const totalOpenTasks = tasks?.filter(t => t.status !== 'DONE').length || 0;
  const overdueTasks = tasks?.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'DONE').length || 0;
  const completionRate = projects && projects.length > 0 
    ? Math.round((projects.filter(p => p.status === 'CLOSED').length / projects.length) * 100) 
    : 0;

  // Passive Income Strategy Hub states
  const [activePassiveTab, setActivePassiveTab] = useState<'affiliate' | 'youtube' | 'tiktok'>('affiliate');
  
  // Affiliate Estimator states
  const [affClicks, setAffClicks] = useState(2500);
  const [affCommission, setAffCommission] = useState(60000);
  const [affConvRate, setAffConvRate] = useState(1.8); // 1.8%

  // YouTube Checklist state
  const [ytMilestones, setYtMilestones] = useState([
    { id: 1, label: 'Định vị ngách (niche) & chân dung khán giả lý tưởng', checked: true },
    { id: 2, label: 'Lên outline & viết kịch bản chi tiết cho 5 video đầu tiên', checked: false },
    { id: 3, label: 'Master kĩ năng quay dựng cơ bản (âm thanh, ánh sáng, nhịp cắt)', checked: false },
    { id: 4, label: 'Quay nháp và đăng tải 3 video/Shorts đầu tiên để test thuật toán', checked: false },
    { id: 5, label: 'Thiết kế thumbnail CTR cao & tối ưu SEO tiêu đề, mô tả YouTube', checked: false },
  ]);

  // TikTok Strength state
  const [tiktokStrength, setTiktokStrength] = useState<'tech' | 'finance' | 'lifestyle' | 'education'>('tech');

  // Success / notification state
  const [provisionMessage, setProvisionMessage] = useState<string | null>(null);

  const handleToggleYtMilestone = (id: number) => {
    setYtMilestones(prev => prev.map(m => m.id === id ? { ...m, checked: !m.checked } : m));
  };

  const handleProvisionPassiveProject = (name: string, description: string) => {
    addProject.mutate({
      name,
      description,
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
    }, {
      onSuccess: () => {
        setProvisionMessage(`🚀 Kích hoạt thành công: "${name}" đã được thêm vào Active Initiatives!`);
        setTimeout(() => setProvisionMessage(null), 5000);
      }
    });
  };

  return (
    <article className="space-y-16 ink-rise">
      <BackTrail />

      <header className="grid grid-cols-12 gap-6 items-start">
        <div className="col-span-12 md:col-span-8">
          <div className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.2em] text-vermilion mb-4">
            <span className="pulse-dot" /> operations center · pm expert
          </div>
          <h1 className="font-display font-semibold text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.9] tracking-[-0.035em] mb-6">
            Project <span className="gradient-text">Intelligence</span>.
          </h1>
          <p className="font-sans text-[1.1rem] leading-relaxed text-ink-2 max-w-[55ch]">
            Hệ thống điều phối dự án thông minh. {expert.voiceTagline}
          </p>
        </div>
        <div className="col-span-12 md:col-span-4 flex justify-end pt-2">
          <Button variant="seal" onClick={() => setShowNewProject(true)} className="seal-press">
            + New Initiative
          </Button>
        </div>
      </header>

      {/* Section 0: Project Intelligence Stats */}
      <section className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <ProjectHealthStat 
            label="Active Scope" 
            value={activeProjects.length} 
            trend="+2 this week" 
            trendType="neutral" 
          />
          <ProjectHealthStat 
            label="Open Tasks" 
            value={totalOpenTasks} 
            trend={`${overdueTasks} overdue`} 
            trendType={overdueTasks > 0 ? "negative" : "positive"} 
          />
          <ProjectHealthStat 
            label="Global Velocity" 
            value={`${completionRate}%`} 
            trend="Stable" 
            trendType="positive" 
          />
        </div>
        <div className="col-span-12 lg:col-span-5">
          <AiInsightBox 
            title="Expert Insight"
            insight="Bạn đang có 3 task quan trọng sắp đến hạn trong 48h tới. Nên ưu tiên hoàn thành 'Launch Javits' trước khi bắt đầu Initiative mới."
            action="Xem phân tích chi tiết scope"
          />
        </div>
      </section>

      {/* New Project Overlay */}
      {showNewProject && (
        <section className="glass border-gradient p-8 rounded-[var(--radius-lg)] space-y-6 animate-in fade-in zoom-in duration-300">
          <SectionTitle eyebrow="initiate" title="Dự án mới" />
          <form onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const name = fd.get('name') as string;
            const rawDesc = fd.get('description') as string;
            const estimate = fd.get('estimate') as string;
            const deadline = fd.get('deadline') as string || null;

            const finalDesc = estimate.trim() 
              ? `[Estimate: ${estimate.trim()}] ${rawDesc}`
              : rawDesc;

            addProject.mutate({
              name,
              description: finalDesc,
              deadline,
            });
          }} className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <Input label="Tên dự án" name="name" required placeholder="Tên dự án tập trung vào kết quả..." />
              <Input label="Mô tả" name="description" placeholder="Mục tiêu cốt lõi của dự án này là gì?" />
              <Input label="Thời lượng ước tính" name="estimate" placeholder="Ví dụ: 12h, 5 ngày, 30 ngày..." />
            </div>
            <div className="space-y-4">
              <Input label="Deadline" name="deadline" type="date" />
              <div className="flex gap-3 justify-end pt-6">
                <Button variant="ghost" type="button" onClick={() => setShowNewProject(false)}>Hủy</Button>
                <Button variant="seal" type="submit" isLoading={addProject.isPending}>Khởi tạo</Button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* === Section 1: Active Initiatives Timeline & Cards === */}
      <section className="space-y-8">
        <SectionTitle eyebrow="i · dự án" title="Active board" />
        
        {projectsLoading ? (
          <div className="text-ink-soft font-mono text-[0.86rem] animate-pulse">Đang tải dự án...</div>
        ) : activeProjects.length === 0 ? (
          <Card className="p-12 text-center border-dashed">
            <p className="text-ink-soft">Chưa có dự án nào đang chạy.</p>
          </Card>
        ) : (
          <div className="space-y-10">
            {/* Visual Timeline Bar */}
            <Card className="glass !p-2">
              <div className="divide-y divide-ink-faint/10">
                {activeProjects.map(p => {
                  const total = p.tasks.length;
                  const done = p.tasks.filter(t => t.status === 'DONE').length;
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                  const daysLeft = p.deadline ? Math.ceil((new Date(p.deadline).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)) : null;
                  return (
                    <TimelineBar 
                      key={p.id} 
                      name={p.name} 
                      progress={pct} 
                      daysLeft={daysLeft} 
                      status={p.status} 
                    />
                  );
                })}
              </div>
            </Card>

            {/* Project Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {activeProjects.map((p) => (
                <ProjectCard 
                  key={p.id} 
                  row={p} 
                  onToggleTask={(tId, currentStatus) => updateTask.mutate({ id: tId, status: currentStatus === 'DONE' ? 'TODO' : 'DONE' })}
                  onAddTask={(title) => addTask.mutate({ title, projectId: p.id })}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* === Section 2: Critical Tasks === */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <SectionTitle eyebrow="ii · task" title="Sắp tới hạn" />
          <form onSubmit={handleQuickAddTask} className="flex gap-2 w-full max-w-md">
            <select 
              className="bg-paper-2 border border-ink-faint rounded-sm px-2 text-[0.8rem] text-ink-soft outline-none"
              value={selectedProjectId || ''}
              onChange={(e) => setSelectedProjectId(e.target.value || undefined)}
            >
              <option value="">No Project</option>
              {activeProjects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <Input 
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Thêm nhanh task..." 
              className="!bg-transparent h-9"
            />
            <Button type="submit" variant="ghost" size="sm" className="h-9 shrink-0">Add</Button>
          </form>
        </div>

        <Card className="glass !p-0 overflow-hidden">
          {tasksLoading ? (
            <div className="px-6 py-5 text-ink-soft animate-pulse font-mono">Syncing tasks...</div>
          ) : upcomingTasks.length === 0 ? (
            <div className="px-6 py-8 text-center text-ink-soft italic text-[0.92rem]">
              Mọi thứ đã được xử lý xong! 🎉
            </div>
          ) : (
            <ul className="divide-y divide-ink-faint/10">
              {upcomingTasks.map((t) => (
                <li key={t.id} className="px-6 py-4 group hover:bg-vermilion/[0.03] transition-colors">
                  <TaskRowView 
                    row={t} 
                    onToggle={() => updateTask.mutate({ id: t.id, status: 'DONE' })} 
                    onUpdate={(data) => updateTask.mutate({ id: t.id, ...data })}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {/* === Section 2.5: Passive Income & Brand Engine === */}
      <section className="space-y-6">
        <SectionTitle eyebrow="digital income" title="Hệ thống Thu nhập Thụ động & Brand cá nhân" />
        
        <Card className="glass border-gradient p-8 rounded-[var(--radius-lg)] space-y-8">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 border-b border-ink-faint/10 pb-6">
            <div>
              <h3 className="font-display font-semibold text-2xl text-ink">3 Nguồn Thu Nhập Thụ Động Thời Đại Số</h3>
              <p className="text-ink-soft text-sm mt-1 max-w-[65ch]">
                Một Founder thực thụ không phụ thuộc vào 1 nguồn thu nhập duy nhất. Hãy tận dụng kĩ năng làm video và thế mạnh bản thân để xây dựng cỗ máy tài sản số.
              </p>
            </div>
            
            {/* Tab pill selectors */}
            <div className="flex bg-paper-3/40 p-1 rounded-xl border border-ink-faint/10 self-stretch lg:self-auto shrink-0 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActivePassiveTab('affiliate')}
                className={cn(
                  "px-4 py-2 text-xs font-mono uppercase tracking-wider rounded-lg transition-all duration-300 cursor-pointer whitespace-nowrap",
                  activePassiveTab === 'affiliate' 
                    ? "bg-ochre text-black font-bold shadow-[0_0_12px_rgba(234,179,8,0.25)]" 
                    : "text-ink-soft hover:text-ink hover:bg-paper-3/20"
                )}
              >
                🔗 Affiliate Marketing
              </button>
              <button
                type="button"
                onClick={() => setActivePassiveTab('youtube')}
                className={cn(
                  "px-4 py-2 text-xs font-mono uppercase tracking-wider rounded-lg transition-all duration-300 cursor-pointer whitespace-nowrap",
                  activePassiveTab === 'youtube' 
                    ? "bg-ochre text-black font-bold shadow-[0_0_12px_rgba(234,179,8,0.25)]" 
                    : "text-ink-soft hover:text-ink hover:bg-paper-3/20"
                )}
              >
                🎥 YouTube Channel
              </button>
              <button
                type="button"
                onClick={() => setActivePassiveTab('tiktok')}
                className={cn(
                  "px-4 py-2 text-xs font-mono uppercase tracking-wider rounded-lg transition-all duration-300 cursor-pointer whitespace-nowrap",
                  activePassiveTab === 'tiktok' 
                    ? "bg-ochre text-black font-bold shadow-[0_0_12px_rgba(234,179,8,0.25)]" 
                    : "text-ink-soft hover:text-ink hover:bg-paper-3/20"
                )}
              >
                📱 Video & TikTok Brand
              </button>
            </div>
          </div>

          {/* Success Toast */}
          {provisionMessage && (
            <div className="bg-moss-3/35 border border-moss text-ink p-4 rounded-lg flex items-center justify-between animate-in fade-in slide-in-from-bottom-4 duration-300 shadow-glow">
              <span className="text-sm font-medium flex items-center gap-2">
                <span className="pulse-dot bg-moss" /> {provisionMessage}
              </span>
              <button 
                type="button"
                onClick={() => setProvisionMessage(null)} 
                className="text-ink-soft hover:text-ink text-xs font-bold font-mono px-2 py-1 rounded hover:bg-paper-3/30"
              >
                Đóng
              </button>
            </div>
          )}

          {/* TAB 1: AFFILIATE MARKETING */}
          {activePassiveTab === 'affiliate' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-300">
              <div className="lg:col-span-7 space-y-6">
                <h4 className="font-display font-semibold text-xl text-ink">
                  Mô hình Affiliate Marketing (Shopee, Lazada, SaaS)
                </h4>
                <p className="text-ink-soft text-sm leading-relaxed">
                  Thiết lập các liên kết tiếp thị (affiliate links) trong phần Bio của bạn trên mạng xã hội hoặc xây dựng nội dung review đánh giá sản phẩm chất lượng cao. Khi có lượt mua hàng, bạn sẽ nhận được hoa hồng trực tiếp.
                </p>
                
                {/* Sliders for income estimation */}
                <div className="space-y-5 bg-paper-2/40 p-6 rounded-xl border border-ink-faint/10">
                  <span className="font-mono text-[0.68rem] uppercase tracking-wider text-ochre">Ước tính hiệu suất & hoa hồng</span>
                  
                  {/* Slider 1: Clicks */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-soft">Lượng click vào link hàng tháng</span>
                      <span className="num text-ochre font-bold">{affClicks.toLocaleString('vi-VN')} clicks</span>
                    </div>
                    <input 
                      type="range" 
                      min="100" 
                      max="20000" 
                      step="100" 
                      value={affClicks}
                      onChange={(e) => setAffClicks(Number(e.target.value))}
                      className="w-full h-1 bg-paper-3 rounded-lg appearance-none cursor-pointer accent-ochre"
                    />
                  </div>

                  {/* Slider 2: Conversion Rate */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-soft">Tỷ lệ mua hàng thành công (Conversion Rate)</span>
                      <span className="num text-ochre font-bold">{affConvRate}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0.5" 
                      max="8" 
                      step="0.1" 
                      value={affConvRate}
                      onChange={(e) => setAffConvRate(Number(e.target.value))}
                      className="w-full h-1 bg-paper-3 rounded-lg appearance-none cursor-pointer accent-ochre"
                    />
                  </div>

                  {/* Slider 3: Commission */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-soft">Hoa hồng trung bình / đơn hàng</span>
                      <span className="num text-ochre font-bold">{affCommission.toLocaleString('vi-VN')} ₫</span>
                    </div>
                    <input 
                      type="range" 
                      min="5000" 
                      max="300000" 
                      step="5000" 
                      value={affCommission}
                      onChange={(e) => setAffCommission(Number(e.target.value))}
                      className="w-full h-1 bg-paper-3 rounded-lg appearance-none cursor-pointer accent-ochre"
                    />
                  </div>
                </div>
              </div>

              {/* Commission estimation result */}
              <div className="lg:col-span-5 flex flex-col justify-between bg-gradient-to-br from-paper-2 to-paper-3/40 border border-ochre/20 p-6 rounded-xl relative overflow-hidden shadow-glow-v">
                <div className="absolute top-0 right-0 w-24 h-24 bg-ochre/5 blur-2xl rounded-full" />
                
                <div className="space-y-4 relative z-10">
                  <div className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-soft">
                    Ước tính thu nhập thụ động
                  </div>
                  <div className="space-y-1">
                    <div className="num text-[2.5rem] font-bold text-ochre leading-tight">
                      {Math.round(affClicks * (affConvRate / 100) * affCommission).toLocaleString('vi-VN')} ₫
                    </div>
                    <div className="text-xs text-ink-soft">/ mỗi tháng thụ động</div>
                  </div>
                  <p className="text-[0.82rem] text-ink-soft leading-relaxed italic">
                    "Với khoảng {Math.round(affClicks * (affConvRate / 100))} đơn hàng thành công mỗi tháng, dòng tiền thụ động này có thể chi trả cho các chi phí cố định hoặc tái đầu tư tự động."
                  </p>
                </div>

                <div className="mt-8 pt-4 border-t border-ink-faint/10 flex flex-col gap-3 relative z-10">
                  <div className="text-xs text-ink-soft font-mono">
                    💡 Đề xuất: Đăng ký Shopee Affiliate hoặc đăng ký các chiến dịch SaaS với hoa hồng trọn đời.
                  </div>
                  <Button 
                    type="button"
                    variant="seal" 
                    className="w-full !bg-ochre hover:!bg-ochre/80 !text-black shadow-[0_0_12px_rgba(234,179,8,0.2)]"
                    onClick={() => handleProvisionPassiveProject('Chiến dịch Affiliate Marketing v1', 'Xây dựng phễu traffic, review sản phẩm và chèn link affiliate tối ưu chuyển đổi để tạo nguồn thu nhập thụ động.')}
                    isLoading={addProject.isPending}
                  >
                    🚀 Kích hoạt dự án này
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: YOUTUBE CHANNEL */}
          {activePassiveTab === 'youtube' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-300">
              <div className="lg:col-span-7 space-y-6">
                <h4 className="font-display font-semibold text-xl text-ink">
                  Xây dựng Kênh YouTube (AdSense & Sponsor)
                </h4>
                <p className="text-ink-soft text-sm leading-relaxed">
                  YouTube là "bất động sản số" bền vững nhất. Mỗi video chất lượng cao hoạt động như một cỗ máy tự động mang lại lượt xem, AdSense và cơ hội quảng cáo trọn đời cho bạn.
                </p>

                {/* Milestone Checklist */}
                <div className="space-y-3">
                  <span className="font-mono text-[0.68rem] uppercase tracking-wider text-ochre">Lộ trình triển khai 5 cột mốc</span>
                  <ul className="space-y-2">
                    {ytMilestones.map(m => (
                      <li 
                        key={m.id} 
                        onClick={() => handleToggleYtMilestone(m.id)}
                        className="flex items-start gap-3 p-3 rounded-lg bg-paper-2/20 border border-ink-faint/5 hover:border-ochre/30 transition-all cursor-pointer group"
                      >
                        <div className={cn(
                          "w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-all duration-300",
                          m.checked ? "bg-ochre border-ochre text-black" : "border-ink-faint group-hover:border-ochre"
                        )}>
                          {m.checked && (
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </div>
                        <span className={cn(
                          "text-[0.88rem] leading-relaxed transition-colors",
                          m.checked ? "text-ink-soft line-through" : "text-ink group-hover:text-ochre"
                        )}>
                          {m.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* YouTube Ready Score */}
              <div className="lg:col-span-5 flex flex-col justify-between bg-gradient-to-br from-paper-2 to-paper-3/40 border border-ochre/20 p-6 rounded-xl relative overflow-hidden shadow-glow-v">
                <div className="absolute top-0 right-0 w-24 h-24 bg-ochre/5 blur-2xl rounded-full" />
                
                <div className="space-y-6 relative z-10">
                  <div className="font-mono text-[0.62rem] uppercase tracking-[0.2em] text-ink-soft">
                    YouTube Ready-Score
                  </div>
                  
                  {/* Progress Bar & Percentage */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-baseline">
                      <span className="num text-[3rem] font-bold text-ochre leading-none">
                        {Math.round((ytMilestones.filter(m => m.checked).length / ytMilestones.length) * 100)}%
                      </span>
                      <span className="text-xs text-ink-soft font-mono">
                        {ytMilestones.filter(m => m.checked).length} / {ytMilestones.length} thói quen
                      </span>
                    </div>
                    
                    {/* Progress track */}
                    <div className="h-2 w-full bg-paper-3 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-ochre transition-all duration-500 ease-out"
                        style={{ width: `${(ytMilestones.filter(m => m.checked).length / ytMilestones.length) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Dynamic advice */}
                  <div className="rounded-lg bg-paper-3/40 border border-ink-faint/10 p-4">
                    <p className="text-xs text-ochre font-semibold mb-1 uppercase tracking-wider font-mono">AI PM feedback:</p>
                    <p className="text-[0.82rem] text-ink-soft leading-relaxed italic">
                      {(() => {
                        const count = ytMilestones.filter(m => m.checked).length;
                        if (count <= 1) return "Cơ hội bắt đầu từ những bước đầu tiên. Hãy làm rõ thế mạnh và vẽ chân dung khán giả!";
                        if (count <= 3) return "Nền tảng dần hình thành! Lên kịch bản và thử ghi hình những khung hình đầu tiên.";
                        return "Hệ thống cực kỳ vững vàng. Kênh đã sẵn sàng bùng nổ, hãy upload video đầu tiên ngay!";
                      })()}
                    </p>
                  </div>
                </div>

                <div className="mt-8 pt-4 border-t border-ink-faint/10 flex flex-col gap-3 relative z-10">
                  <Button 
                    type="button"
                    variant="seal" 
                    className="w-full !bg-ochre hover:!bg-ochre/80 !text-black shadow-[0_0_12px_rgba(234,179,8,0.2)]"
                    onClick={() => handleProvisionPassiveProject('Xây dựng Kênh YouTube Startup', 'Khởi tạo kênh YouTube, xác định ngách nội dung, viết kịch bản và sản xuất 5 video chất lượng cao đầu tiên để xây dựng thương hiệu.')}
                    isLoading={addProject.isPending}
                  >
                    🚀 Kích hoạt dự án YouTube
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TIKTOK PERSONAL BRAND & VIDEO SKILLS */}
          {activePassiveTab === 'tiktok' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-300">
              <div className="lg:col-span-12 space-y-6">
                <div className="space-y-2">
                  <h4 className="font-display font-semibold text-xl text-ink">
                    TikTok Personal Brand & Video Production Mastery
                  </h4>
                  <p className="text-ink-soft text-sm leading-relaxed">
                    Thuật toán TikTok cho phép phân phối video của bạn đến hàng vạn người ngay lập tức mà không cần follower sẵn có. Chìa khóa là **Làm rõ thế mạnh bản thân** và **Nắm vững kĩ năng làm video ngắn** (Hook 3 giây đầu, nhịp cắt, âm thanh rõ ràng).
                  </p>
                </div>

                {/* Strength Picker Grid */}
                <div className="space-y-4">
                  <span className="font-mono text-[0.68rem] uppercase tracking-wider text-ochre">Chọn thế mạnh cốt lõi của bạn</span>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { id: 'tech', label: 'Lập trình & Công nghệ', icon: '💻' },
                      { id: 'finance', label: 'Tài chính & Đầu tư', icon: '📈' },
                      { id: 'lifestyle', label: 'Sáng tạo & Lối sống', icon: '🎨' },
                      { id: 'education', label: 'Chia sẻ kiến thức', icon: '📚' },
                    ].map(st => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setTiktokStrength(st.id as any)}
                        className={cn(
                          "p-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all duration-300 cursor-pointer text-center",
                          tiktokStrength === st.id 
                            ? "bg-ochre/15 border-ochre shadow-[0_0_12px_rgba(234,179,8,0.15)]" 
                            : "glass border-ink-faint hover:border-ochre/30 hover:bg-paper-3/20"
                        )}
                      >
                        <span className="text-2xl">{st.icon}</span>
                        <span className="text-xs font-semibold text-ink">{st.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dynamic strategy report based on strength */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4">
                  {(() => {
                    const strategy = {
                      tech: {
                        niche: "Công nghệ hiệu suất & Dev Vlog",
                        value: "Giúp người đi làm tăng gấp đôi năng suất bằng công cụ AI và tự động hóa; chia sẻ cuộc sống lập trình viên.",
                        hooks: [
                          "Ý tưởng 1: 'Đừng học lập trình năm 2026 nữa, trừ khi bạn biết 3 công cụ AI này...'",
                          "Ý tưởng 2: '1 ngày làm việc của Kỹ sư phần mềm rảnh tay nhờ viết script tự động hóa.'",
                          "Ý tưởng 3: 'Làm thế nào tôi tự động hóa con bot gửi báo cáo tài chính chỉ trong 2 tiếng?'",
                        ],
                        affiliate: "Sách công nghệ, khóa học AI, phụ kiện công thái học, hosting giới thiệu."
                      },
                      finance: {
                        niche: "Tài chính tinh gọn cho thế hệ trẻ",
                        value: "Chia sẻ cách phân bổ ngân sách thông minh, kiểm soát chi tiêu tối đa, đầu tư tích sản dài hạn kỷ luật.",
                        hooks: [
                          "Ý tưởng 1: 'Vì sao tiết kiệm 5 triệu/tháng kiểu truyền thống đang khiến bạn nghèo đi...'",
                          "Ý tưởng 2: 'Quy tắc 50-30-20 đã lỗi thời. Đây là cách tôi phân bổ dòng tiền thế hệ mới.'",
                          "Ý tưởng 3: 'Mất 5 năm đi làm tôi mới ngộ ra: 3 món đồ cực kỳ lãng phí nhưng ai cũng mua.'"
                        ],
                        affiliate: "Sách tài chính cá nhân, app quản lý dòng tiền, các app tích lũy uy tín."
                      },
                      lifestyle: {
                        niche: "Xây dựng thói quen & Setup góc làm việc tối giản",
                        value: "Truyền cảm hứng về lối sống kỷ luật, tối giản, decor góc làm việc tăng tính thẩm mỹ và sự tập trung cao độ.",
                        hooks: [
                          "Ý tưởng 1: 'Setup lại bàn làm việc 2m2 chỉ với 500k giúp tăng 100% độ tập trung.'",
                          "Ý tưởng 2: 'Thói quen dậy lúc 5h30 sáng đã thay đổi hoàn toàn thu nhập của tôi thế nào?'",
                          "Ý tưởng 3: 'Review 3 món đồ decor công nghệ cực đáng tiền mua thử 1 lần.'"
                        ],
                        affiliate: "Đồ decor tối giản, giá đỡ ipad/laptop, đèn bàn học, thảm lót phím."
                      },
                      education: {
                        niche: "Master kĩ năng tự học hiệu quả",
                        value: "Cung cấp phương pháp ghi nhớ sâu, đọc sách nhanh, học một ngôn ngữ/kĩ năng mới trong thời gian ngắn nhất.",
                        hooks: [
                          "Ý tưởng 1: 'Phương pháp Ultra-Learning giúp tôi nói được Tiếng Anh trôi chảy chỉ sau 6 tháng.'",
                          "Ý tưởng 2: 'Dừng ghi chú kiểu truyền thống đi. Đây là cách bộ não ghi nhớ trọn đời.'",
                          "Ý tưởng 3: '3 cuốn sách thay đổi hoàn toàn tư duy của một người từ tay trắng đi lên.'"
                        ],
                        affiliate: "Sách tư duy, sổ journal, khóa học kỹ năng mềm, app học tập."
                      }
                    }[tiktokStrength];

                    return (
                      <>
                        {/* Box 1: Brand Niche */}
                        <div className="glass border-gradient p-5 rounded-xl space-y-2">
                          <span className="font-mono text-[0.62rem] uppercase tracking-wider text-ochre">Định vị ngách & Giá trị cốt lõi</span>
                          <h5 className="font-display font-semibold text-lg text-ink">{strategy.niche}</h5>
                          <p className="text-xs text-ink-soft leading-relaxed">{strategy.value}</p>
                          <div className="mt-4 pt-3 border-t border-ink-faint/10 text-xs">
                            <strong className="text-ochre">Mục tiêu:</strong> Đạt 10.000 followers đầu tiên trong 60 ngày.
                          </div>
                        </div>

                        {/* Box 2: First 3 Video Hooks */}
                        <div className="glass border-gradient p-5 rounded-xl space-y-2 lg:col-span-2 flex flex-col justify-between">
                          <div className="space-y-2">
                            <span className="font-mono text-[0.62rem] uppercase tracking-wider text-ochre">Ý tưởng & Kịch bản 3 Video Đầu Tiên</span>
                            <ul className="space-y-2">
                              {strategy.hooks.map((h, i) => (
                                <li key={i} className="text-xs text-ink-2 flex items-start gap-2">
                                  <span className="text-ochre font-bold font-mono">0{i+1}.</span>
                                  <span>{h}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                          
                          <div className="pt-3 border-t border-ink-faint/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                            <div className="text-xs text-ink-soft">
                              <strong className="text-ochre">Affiliate liên kết: </strong> {strategy.affiliate}
                            </div>
                            <Button 
                              type="button"
                              variant="seal" 
                              size="sm"
                              className="!bg-ochre hover:!bg-ochre/80 !text-black shadow-[0_0_12px_rgba(234,179,8,0.2)] shrink-0 self-stretch sm:self-auto"
                              onClick={() => handleProvisionPassiveProject(`TikTok Brand & Kĩ năng Video: ${strategy.niche}`, `Luyện kĩ năng quay dựng video ngắn, xây dựng thương hiệu cá nhân trên TikTok ngách ${strategy.niche} dựa trên thế mạnh của bản thân.`)}
                              isLoading={addProject.isPending}
                            >
                              🚀 Kích hoạt dự án TikTok
                            </Button>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
        </Card>
      </section>

      {/* === Section 3: Training & System Prompt === */}
      <section className="space-y-6">
        <SectionTitle eyebrow="iii · train" title="Voice & instructions" />

        {expertsLoading ? (
          <div className="py-8 text-center text-ink-soft font-mono text-xs animate-pulse">Loading assistant settings...</div>
        ) : !pmExpert ? (
          <div className="py-8 text-center text-vermilion font-mono text-xs">Không tìm thấy cấu hình Trợ lý trong hệ thống.</div>
        ) : (
          <Card className="glass border-gradient">
            <CardHeader className="flex flex-row items-center justify-between border-b border-ink-faint/10 pb-3 mb-3">
              <div>
                <CardEyebrow>system prompt</CardEyebrow>
                <span className="font-mono text-[0.7rem] tracking-[0.2em] text-ink-soft">
                  {promptText.length} chars
                </span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-mono text-[0.75rem] uppercase tracking-wider text-ink-soft select-none hover:text-ink transition-colors">
                <input
                  type="checkbox"
                  checked={isEnabled}
                  onChange={(e) => setIsEnabled(e.target.checked)}
                  className="rounded border-ink-faint text-ochre focus:ring-ochre"
                />
                Hoạt động (Enabled)
              </label>
            </CardHeader>
            <textarea
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              rows={6}
              className={cn(
                'block w-full font-mono text-[0.86rem] leading-[1.55] text-ink',
                'bg-paper-2/30 border border-ink-faint/10',
                'rounded-[var(--radius-sm)] p-4 resize-none',
                'focus:outline-none focus:border-ochre transition-colors',
              )}
            />
            <div className="mt-4 flex items-center justify-end gap-3">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleDiscard}
                disabled={!isChanged || updateExpertMutation.isPending}
              >
                Hủy thay đổi
              </Button>
              <Button 
                variant="seal" 
                size="sm" 
                onClick={() => updateExpertMutation.mutate({ prompt: promptText, isEnabled })}
                isLoading={updateExpertMutation.isPending}
                disabled={!isChanged}
              >
                Lưu cấu hình
              </Button>
            </div>
          </Card>
        )}
      </section>

      <div className="rule font-mono text-[0.65rem] uppercase tracking-[0.2em]">
        <span>automated project intelligence system v1.0</span>
      </div>

      {/* === Section 4: AI Command Center === */}
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 md:col-span-8 space-y-6">
          <div className="space-y-4">
            <h2 className="font-display font-semibold text-[1.4rem]">
              Command <span className="gradient-text">Center</span> · PM Expert
            </h2>
            <p className="text-[1rem] leading-[1.65] text-ink-2 max-w-[60ch]">
              Trao đổi với PM Expert để thêm dự án, task mới hoặc nhận tư vấn về việc điều phối scope khi trễ tiến độ.
            </p>
          </div>
          
          <ChatBox 
            title="PM Expert"
            placeholder="Ví dụ: Phân tích giúp tôi scope của dự án Javits..."
            className="glass border-gradient"
            expertType="PM"
          />
        </div>
        <Marginalia number="07" className="col-span-12 md:col-span-4">
          A timeline that never moves doesn't track time — it tracks denial. PM ép user nhìn
          deadline thẳng, đối thoại bằng số ngày.
        </Marginalia>
      </div>
    </article>
  );
}

function ProjectCard({ 
  row, 
  onToggleTask,
  onAddTask
}: { 
  row: ProjectRow; 
  onToggleTask: (taskId: string, currentStatus: TaskRow['status']) => void;
  onAddTask: (title: string) => void;
}) {
  const totalTasks = row.tasks.length;
  const doneTasks = row.tasks.filter(t => t.status === 'DONE').length;
  const progressPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  
  const now = new Date();
  const deadlineDate = row.deadline ? new Date(row.deadline) : null;
  const daysLeft = deadlineDate ? Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : null;

  // Local state for inline task adding
  const [inlineTaskTitle, setInlineTaskTitle] = useState('');

  // Project estimate parsing
  const parseProjectEstimate = (desc: string | null) => {
    if (!desc) return { cleanDesc: '', estimate: null };
    const match = desc.match(/\[Estimate:\s*([^\]]+)\]/);
    if (match && match[0] && match[1]) {
      const estimate = match[1];
      const cleanDesc = desc.replace(match[0], '').trim();
      return { cleanDesc, estimate };
    }
    return { cleanDesc: desc, estimate: null };
  };

  const { cleanDesc, estimate: projectEstimate } = parseProjectEstimate(row.description);

  // Helper to parse individual task estimates (e.g. [2h], [4h], [1 ngày])
  const parseEstimate = (title: string) => {
    const match = title.match(/\[(\d+(?:\.\d+)?)\s*(h|giờ|g|ngày|d)\]/i);
    if (match && match[0] && match[1] && match[2]) {
      const value = parseFloat(match[1]);
      const unit = match[2].toLowerCase();
      const cleanTitle = title.replace(match[0], '').trim();
      return { cleanTitle, value, unit };
    }
    return null;
  };

  // Calculate task hours / result measurement
  let totalHours = 0;
  let doneHours = 0;
  row.tasks.forEach(t => {
    const est = parseEstimate(t.title);
    if (est) {
      // Treat days/d as 8 hours, else treat as raw hours
      const hours = est.unit.startsWith('n') || est.unit === 'd' ? est.value * 8 : est.value;
      totalHours += hours;
      if (t.status === 'DONE') {
        doneHours += hours;
      }
    }
  });

  const handleInlineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineTaskTitle.trim()) return;
    onAddTask(inlineTaskTitle.trim());
    setInlineTaskTitle('');
  };

  return (
    <Card className="glass hover:border-vermilion/50 transition-all duration-300 flex flex-col justify-between space-y-6">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex justify-between items-start">
          <CardEyebrow>
            <span className="flex items-center gap-1.5">
              📅 {deadlineDate ? deadlineDate.toLocaleDateString('vi-VN') : 'Không có deadline'}
            </span>
          </CardEyebrow>
          <span
            className={cn(
              'font-mono text-[0.66rem] uppercase tracking-[0.22em] px-2.5 py-0.5 rounded-full bg-paper-3/50 border border-ink-faint/10',
              statusColor[row.status] || 'text-ink-soft',
            )}
          >
            {row.status}
          </span>
        </div>

        {/* Title & Description */}
        <div className="space-y-2">
          <CardTitle className="!text-[1.4rem] group-hover:text-vermilion transition-colors">{row.name}</CardTitle>
          {cleanDesc && <p className="text-xs text-ink-soft leading-relaxed italic">{cleanDesc}</p>}
          
          <div className="flex flex-wrap gap-2 pt-1">
            {projectEstimate && (
              <span className="inline-flex items-center gap-1 text-[0.7rem] font-mono text-ochre bg-ochre/10 border border-ochre/25 px-2 py-0.5 rounded-md uppercase font-semibold">
                ⏱️ Dự kiến: {projectEstimate}
              </span>
            )}
            {row.goal?.title && (
              <span className="inline-flex items-center gap-1 text-[0.7rem] font-mono text-vermilion bg-vermilion/10 border border-vermilion/25 px-2 py-0.5 rounded-md uppercase font-semibold">
                🎯 {row.goal.title}
              </span>
            )}
          </div>
        </div>

        {/* Dynamic Measurement Progress */}
        <div className="space-y-2 bg-paper-3/20 border border-ink-faint/5 p-4 rounded-xl">
          <div className="flex justify-between items-baseline text-xs">
            <span className="text-ink-soft font-mono uppercase tracking-wider text-[0.68rem] font-bold">
              {totalHours > 0 ? "⏱️ Đo lường kết quả (Hours)" : "📈 Tiến độ dự án (Tasks)"}
            </span>
            <span className="num text-ochre font-bold">
              {totalHours > 0 
                ? `${doneHours}h / ${totalHours}h (${Math.round((doneHours / totalHours) * 100)}%)`
                : `${doneTasks} / ${totalTasks} tasks (${progressPct}%)`
              }
            </span>
          </div>

          <div className="h-1.5 w-full bg-paper-3 rounded-full overflow-hidden">
            <div
              className={cn(
                'h-full transition-all duration-1000',
                daysLeft !== null && daysLeft < 7 ? 'bg-vermilion shadow-glow' : 'bg-moss'
              )}
              style={{ 
                width: `${totalHours > 0 
                  ? Math.round((doneHours / totalHours) * 100) 
                  : progressPct}%` 
              }}
            />
          </div>

          <div className="flex justify-between text-[0.75rem] text-ink-soft pt-1">
            <span className="flex items-center gap-1">
              ⌛ {daysLeft !== null ? (
                <span>Còn <span className="num text-ink font-bold">{daysLeft}</span> ngày</span>
              ) : (
                'Không giới hạn thời gian'
              )}
            </span>
            <span>
              {totalTasks - doneTasks > 0 ? `${totalTasks - doneTasks} tasks chưa xong` : 'Đã hoàn thành! 🎉'}
            </span>
          </div>
        </div>

        {/* Project Tasks List Roadmap */}
        <div className="space-y-2 pt-2">
          <span className="font-mono text-[0.66rem] uppercase tracking-wider text-ink-soft block border-b border-ink-faint/10 pb-1.5">
            📋 Danh sách nhiệm vụ ({totalTasks} tasks)
          </span>
          
          {totalTasks === 0 ? (
            <p className="text-xs text-ink-soft italic py-2 text-center">Chưa có task nào được lên lịch.</p>
          ) : (
            <ul className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1 scrollbar-thin">
              {row.tasks.map(t => {
                const est = parseEstimate(t.title);
                const displayTitle = est ? est.cleanTitle : t.title;
                return (
                  <li 
                    key={t.id} 
                    className="flex items-center justify-between gap-3 p-2 rounded-lg bg-paper-2/20 border border-ink-faint/5 hover:border-ink-faint/20 transition-all group/task"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <button 
                        type="button"
                        onClick={() => onToggleTask(t.id, t.status)}
                        className={cn(
                          "w-4 h-4 rounded border flex items-center justify-center transition-all cursor-pointer shrink-0",
                          t.status === 'DONE' 
                            ? "bg-moss border-moss text-paper" 
                            : "border-ink-faint hover:border-moss"
                        )}
                      >
                        {t.status === 'DONE' && (
                          <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={4}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                      
                      <span className={cn(
                        "text-[0.82rem] truncate transition-colors",
                        t.status === 'DONE' ? "text-ink-soft line-through" : "text-ink group-hover/task:text-vermilion"
                      )}>
                        {displayTitle}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {est && (
                        <span className="text-[0.62rem] font-mono bg-paper-3 text-ochre px-1.5 py-0.5 rounded border border-ink-faint/10">
                          ⏱️ {est.value}{est.unit}
                        </span>
                      )}
                      <span className={cn(
                        "text-[0.55rem] px-1 rounded font-mono font-bold tracking-tighter uppercase",
                        t.priority === 'URGENT' ? "bg-vermilion/10 text-vermilion" :
                        t.priority === 'HIGH' ? "bg-ochre/10 text-ochre" : "bg-ink-faint/30 text-ink-soft"
                      )}>
                        {t.priority}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Inline Quick Add Task to Project */}
      <form onSubmit={handleInlineSubmit} className="pt-3 border-t border-ink-faint/15 flex gap-2">
        <input 
          type="text"
          value={inlineTaskTitle}
          onChange={(e) => setInlineTaskTitle(e.target.value)}
          placeholder="+ Thêm task (ví dụ: Viết kịch bản [3h])..." 
          className="flex-1 bg-paper-3/40 border border-ink-faint/10 rounded-lg px-3 py-1.5 text-xs text-ink placeholder:text-ink-soft/60 focus:outline-none focus:border-vermilion/30 transition-colors"
        />
        <Button 
          type="submit" 
          variant="ghost" 
          size="sm" 
          className="h-8 shrink-0 !px-3"
          disabled={!inlineTaskTitle.trim()}
        >
          Add
        </Button>
      </form>
    </Card>
  );
}

function TaskRowView({ row, onToggle, onUpdate }: { row: TaskRow, onToggle: () => void, onUpdate: (data: Partial<TaskRow>) => void }) {
  const now = new Date();
  const dueDate = row.dueDate ? new Date(row.dueDate) : null;
  const isOverdue = dueDate && dueDate < now;
  
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(row.title);

  const handleSave = () => {
    if (editTitle.trim() && editTitle !== row.title) {
      onUpdate({ title: editTitle });
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSave();
    if (e.key === 'Escape') {
      setEditTitle(row.title);
      setIsEditing(false);
    }
  };

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0 flex-1">
        <button 
          onClick={onToggle}
          className="w-5 h-5 rounded-md border border-ink-faint flex items-center justify-center hover:border-moss hover:bg-moss/10 transition-all shrink-0"
        >
          <div className="w-2 h-2 bg-moss opacity-0 group-hover:opacity-40 transition-opacity" />
        </button>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[0.62rem] uppercase tracking-wider text-ink-faint truncate max-w-[120px]">
              {row.project?.name || 'No Project'}
            </span>
            <span className={cn(
              "text-[0.55rem] px-1.5 py-0.5 rounded-full font-mono font-bold uppercase tracking-tighter",
              row.priority === 'URGENT' ? "bg-vermilion/10 text-vermilion" : 
              row.priority === 'HIGH' ? "bg-ochre/10 text-ochre" : "bg-ink-faint/30 text-ink-soft"
            )}>
              {row.priority}
            </span>
          </div>
          
          {isEditing ? (
            <input 
              autoFocus
              className="w-full bg-paper-3/50 border-b border-vermilion outline-none font-sans text-ink text-[0.95rem] font-medium px-1 py-0.5"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onBlur={handleSave}
              onKeyDown={handleKeyDown}
            />
          ) : (
            <p 
              className="font-sans text-ink text-[0.95rem] font-medium truncate group-hover:text-vermilion transition-colors cursor-text"
              onClick={() => setIsEditing(true)}
            >
              {row.title}
            </p>
          )}
        </div>
      </div>
      <span
        className={cn(
          'font-mono text-[0.75rem] tabular shrink-0',
          isOverdue ? 'text-vermilion' : 'text-ink-soft'
        )}
      >
        {dueDate ? dueDate.toLocaleDateString('vi-VN', { day: 'numeric', month: 'short' }) : '—'}
      </span>
    </div>
  );
}
