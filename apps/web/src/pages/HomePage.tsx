import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <div className="min-h-screen w-full bg-slate-950 font-sans selection:bg-cyan-500/30 overflow-x-hidden relative">
      {/* Background Ambient Mesh */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-slate-950 z-0"></div>

      {/* Header / Nav */}
      <header className="relative z-20 w-full p-6 md:px-12 flex justify-between items-center">
        <div className="text-xl font-bold tracking-widest text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.8)] uppercase flex items-center gap-4">
          <span className="pulse-dot"></span>
          <span>J.A.V.I.T.S <span className="text-white/50 text-sm">SYS</span></span>
        </div>
        <div className="flex gap-4">
          <Link to="/login" className="px-6 py-2 rounded-full border border-slate-700 text-slate-300 font-mono text-sm tracking-widest uppercase hover:bg-slate-800 transition-colors">
            Log in
          </Link>
          <Link to="/signup" className="px-6 py-2 rounded-full border border-cyan-500/50 bg-cyan-950/30 text-cyan-400 font-mono text-sm tracking-widest uppercase hover:bg-cyan-900/50 hover:text-white transition-all glow">
            Initialize
          </Link>
        </div>
      </header>

      <main className="relative z-10 w-full max-w-6xl mx-auto px-6 py-20 flex flex-col items-center">
        
        {/* === HERO SECTION === */}
        <section className="text-center max-w-4xl mx-auto mb-32 animate-slide-up">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-cyan-500/30 bg-cyan-950/20 text-cyan-300 font-mono text-xs tracking-widest uppercase mb-8">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
            System Online. Awaiting Operator.
          </div>
          
          <h1 className="text-5xl md:text-7xl font-display font-bold text-white tracking-tight leading-[1.1] mb-6">
            Làm chủ cuộc sống với <br />
            <span className="gradient-text italic pr-2">Hệ Điều Hành Cá Nhân.</span>
          </h1>
          
          <p className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed mb-10">
            Hầu hết các ứng dụng đều bắt bạn phải điền form mệt mỏi. Javits tự động hoá việc theo dõi thói quen, quản lý tài chính và khoá mục tiêu làm việc thông qua AI Chatbot.
          </p>

          <Link to="/signup" className="group relative inline-flex px-8 py-4 bg-cyan-950/30 text-cyan-300 font-mono font-bold tracking-widest uppercase rounded-[var(--radius)] border border-cyan-500/50 hover:bg-cyan-900/50 hover:text-white transition-all overflow-hidden glow">
            <div className="absolute inset-0 bg-cyan-400/20 opacity-0 group-hover:opacity-100 transition-opacity blur-md"></div>
            <span className="relative flex items-center gap-3">
              ENTER SYSTEM
              <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </span>
          </Link>
        </section>

        {/* === PAIN POINTS & SOLUTIONS === */}
        <section className="w-full grid grid-cols-1 md:grid-cols-3 gap-8 mb-32">
          
          {/* Feature 1: Ledger */}
          <div className="glass border-gradient p-8 rounded-[var(--radius-lg)] flex flex-col relative overflow-hidden group">
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-moss/10 rounded-full blur-3xl group-hover:bg-moss/20 transition-all"></div>
            <svg className="w-10 h-10 text-moss mb-6 relative z-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
            <h3 className="text-xl font-bold text-white mb-2 relative z-10">Lười Ghi Chép Chi Tiêu?</h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-6 relative z-10 flex-1">
              Bạn không cần tải app quản lý chi tiêu phức tạp. Chỉ cần nhắn "Hôm nay ăn phở 50k" qua Telegram, Javits AI sẽ tự động phân loại và cập nhật vào sổ thu chi của bạn.
            </p>
            <div className="mt-auto pt-6 border-t border-slate-800 font-mono text-xs text-moss tracking-widest uppercase">
              Module: Ledger
            </div>
          </div>

          {/* Feature 2: Streak */}
          <div className="glass border-gradient p-8 rounded-[var(--radius-lg)] flex flex-col relative overflow-hidden group">
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-vermilion/10 rounded-full blur-3xl group-hover:bg-vermilion/20 transition-all"></div>
            <svg className="w-10 h-10 text-vermilion mb-6 relative z-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z" />
            </svg>
            <h3 className="text-xl font-bold text-white mb-2 relative z-10">Hay Bỏ Cuộc Giữa Chừng?</h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-6 relative z-10 flex-1">
              Xây dựng thói quen học code hoặc học ngoại ngữ. Hệ thống theo dõi chuỗi ngày liên tiếp (Streak) sẽ gửi cảnh báo khẩn cấp nếu phát hiện bạn có dấu hiệu lười biếng.
            </p>
            <div className="mt-auto pt-6 border-t border-slate-800 font-mono text-xs text-vermilion tracking-widest uppercase">
              Module: Streak
            </div>
          </div>

          {/* Feature 3: Focus */}
          <div className="glass border-gradient p-8 rounded-[var(--radius-lg)] flex flex-col relative overflow-hidden group">
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-cyan-400/10 rounded-full blur-3xl group-hover:bg-cyan-400/20 transition-all"></div>
            <svg className="w-10 h-10 text-cyan-400 mb-6 relative z-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            <h3 className="text-xl font-bold text-white mb-2 relative z-10">Làm Nhiều Nhưng Không Xong?</h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-6 relative z-10 flex-1">
              Chế độ Deep Work ép bạn chỉ chọn MỘT mục tiêu duy nhất mỗi tuần. Không đa nhiệm. Hoàn thành các phiên 90 phút tập trung cao độ để bẻ khoá mục tiêu.
            </p>
            <div className="mt-auto pt-6 border-t border-slate-800 font-mono text-xs text-cyan-400 tracking-widest uppercase">
              Module: Focus
            </div>
          </div>

        </section>

        {/* === SOCIAL PROOF / FINAL CTA === */}
        <section className="w-full max-w-3xl mx-auto text-center border-t border-slate-800 pt-20 pb-10">
          <h2 className="text-3xl font-display font-bold text-white mb-6">
            "One small entry compounds."
          </h2>
          <p className="text-slate-400 mb-10">
            Ngừng sử dụng những công cụ đứt gãy. Hãy bắt đầu hệ thống điều hành duy nhất bạn cần để kiểm soát cuộc sống.
          </p>
          <Link to="/signup" className="px-10 py-4 bg-white text-slate-950 font-bold tracking-widest uppercase rounded-[var(--radius)] hover:bg-cyan-400 transition-colors">
            Get Started Free
          </Link>
        </section>

      </main>
    </div>
  );
}
