import { Component, type ReactNode } from 'react';

/** Shows a way out instead of a blank page when a screen fails to load or crashes. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="app-shell max-w-md mx-auto px-4 flex flex-col items-center justify-center text-center">
        <p className="text-base font-bold text-[#2C241D] mb-2">页面没能打开</p>
        <p className="text-xs text-[#786B5D] mb-5">可能是网络不稳，或网站刚更新过。牌局保存在服务器上，刷新就能接着玩。</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl bg-[#D97706] text-white px-5 py-2.5 text-sm font-semibold"
        >
          刷新页面
        </button>
      </div>
    );
  }
}
