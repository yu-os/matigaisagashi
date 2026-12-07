import { Check, Copy, ExternalLink, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GEMINI_GEM_INSTRUCTIONS } from '../data/gemPrompt';
import { sound } from '../engine/sound';

interface GemGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function GemGuideModal({ open, onClose }: GemGuideModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    sound.playTap();
    try {
      await navigator.clipboard.writeText(GEMINI_GEM_INSTRUCTIONS);
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    } catch {
      // Fallback selection copy
      const ta = document.createElement('textarea');
      ta.value = GEMINI_GEM_INSTRUCTIONS;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A2E28]/50 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gem-guide-title"
      onClick={onClose}
    >
      <div
        className="storybook-card animate-pop-in relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#EADFD0] bg-[#FDF6E9] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#4DA8FF]/15 text-[#1B76D1]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="gem-guide-title" className="text-lg font-extrabold text-[#3A2E28]">
                Gemini Gem で「清書＆まちがい絵」を作る方法
              </h2>
              <p className="text-xs font-medium text-[#6E5D54]">
                API設定不要・完全無料で、お子さまの絵から2枚の画像を作れます
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="とじる"
            className="tactile-btn flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#EADFD0] bg-white text-[#3A2E28] hover:bg-[#FDF6E9]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-[#3A2E28]">
          <ol className="grid gap-3 sm:grid-cols-3">
            <li className="rounded-2xl border-2 border-[#EADFD0] bg-[#FFFBF2] p-3.5">
              <div className="mb-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FF6B57] text-xs font-extrabold text-white">
                1
              </div>
              <p className="font-bold">Gemを1回だけ作る</p>
              <p className="mt-1 text-xs text-[#6E5D54]">
                Geminiで「Gemを作成」を開き、下のカスタム指示を貼り付けて保存します。
              </p>
            </li>
            <li className="rounded-2xl border-2 border-[#EADFD0] bg-[#FFFBF2] p-3.5">
              <div className="mb-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FFC947] text-xs font-extrabold text-[#3A2E28]">
                2
              </div>
              <p className="font-bold">絵を送って2枚保存</p>
              <p className="mt-1 text-xs text-[#6E5D54]">
                子供の絵の写真を送ると、清書とまちがい絵の2枚が出ます。両方保存します。
              </p>
            </li>
            <li className="rounded-2xl border-2 border-[#EADFD0] bg-[#FFFBF2] p-3.5">
              <div className="mb-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#4EC58B] text-xs font-extrabold text-white">
                3
              </div>
              <p className="font-bold">アプリに入れて遊ぶ</p>
              <p className="mt-1 text-xs text-[#6E5D54]">
                「あたらしい え を つくる」に2枚をドロップするだけで自動検出して遊べます！
              </p>
            </li>
          </ol>

          <div className="rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9] p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-[#3A2E28]">
                Gem の「カスタム指示」に貼るテキスト
              </span>
              <div className="flex items-center gap-2">
                <a
                  href="https://gemini.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tactile-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-[#EADFD0] bg-white px-3 py-1.5 text-xs font-bold text-[#3A2E28] hover:bg-[#FFFBF2]"
                >
                  Geminiを開く
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`tactile-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[0_3px_0_rgba(0,0,0,0.15)] ${
                    copied ? 'bg-[#4EC58B]' : 'bg-[#4DA8FF] hover:bg-[#3A97F0]'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      コピーしました！
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      プロンプトをコピー
                    </>
                  )}
                </button>
              </div>
            </div>
            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#EADFD0] bg-white p-3.5 font-sans text-xs leading-relaxed text-[#3A2E28]">
              {GEMINI_GEM_INSTRUCTIONS}
            </pre>
            <p className="mt-2.5 text-xs text-[#6E5D54]">
              ※ もしGeminiが1枚の画像に左右2つ並べて描いてしまった場合は、「1枚目と2枚目を別々の単体画像として1枚ずつ出して」と追加で伝えると綺麗に出力されます。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
