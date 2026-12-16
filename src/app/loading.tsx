export default function Loading() {
  return (
    <div className="min-h-screen bg-[#0B0F19] text-white flex flex-col items-center justify-center p-6">
      <div className="relative flex items-center justify-center w-16 h-16 mb-5">
        <div className="absolute inset-0 rounded-2xl border-2 border-sky-400/30 animate-ping" />
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-sky-400/40 flex items-center justify-center shadow-lg shadow-sky-500/20">
          <span className="text-xl font-bold tracking-wider text-sky-400">AB</span>
        </div>
      </div>
      <h2 className="text-sm font-semibold tracking-[0.25em] uppercase text-slate-200">
        Autoboutique Phuket
      </h2>
      <p className="text-xs text-slate-400 mt-2 animate-pulse">
        กำลังเตรียมระบบจองคิวและสถานะสตูดิโอ...
      </p>
    </div>
  );
}
