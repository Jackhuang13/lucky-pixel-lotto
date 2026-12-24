import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { soundEngine } from '../audio/soundEngine';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          soundEngine.playClick();
          void install();
        }}
        aria-label="安裝至主畫面"
        title="安裝 App"
        className="min-w-[44px] min-h-[44px] px-2 bg-[#48A868] hover:bg-[#52B874] text-[#FFFDF7] border-2 border-[#261810] flex items-center justify-center gap-1 cursor-pointer shrink-0"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline text-xs font-bold whitespace-nowrap">安裝</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setShowIOSGuide(true);
          }}
          aria-label="安裝至 iPhone 或 iPad 主畫面"
          title="安裝 App"
          className="min-w-[44px] min-h-[44px] px-2 bg-[#48A868] hover:bg-[#52B874] text-[#FFFDF7] border-2 border-[#261810] flex items-center justify-center gap-1 cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline text-xs font-bold whitespace-nowrap">安裝</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="加入主畫面教學"
            className="fixed inset-0 z-50 bg-[#2A1D15]/75 flex items-center justify-center p-4"
          >
            <div className="w-full max-w-sm bg-[#FFFDF5] pixel-box p-5 space-y-4 text-[#3E2A1E]">
              <div className="flex items-center justify-between gap-2 border-b-2 border-[#3E2A1E] pb-2">
                <h3 className="text-base font-bold">安裝至主畫面</h3>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setShowIOSGuide(false);
                  }}
                  aria-label="關閉教學視窗"
                  className="min-w-[44px] min-h-[44px] bg-[#FCECC9] flex items-center justify-center pixel-btn-sm cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="text-sm font-body space-y-2 list-decimal list-inside leading-relaxed">
                <li>點擊 Safari 下方工具列的「分享」按鈕。</li>
                <li>往下捲動並選擇「加入主畫面」。</li>
                <li>點選右上角「新增」即可像 App 一樣離線開啟！</li>
              </ol>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowIOSGuide(false);
                }}
                className="w-full min-h-[44px] bg-[#F5B041] hover:bg-[#F7BE5C] text-[#3E2A1E] font-bold text-sm pixel-btn cursor-pointer"
              >
                知道了
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
