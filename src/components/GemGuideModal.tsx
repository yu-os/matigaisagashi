import { Check, Copy, ExternalLink, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  GEMINI_SKILL_DESCRIPTION,
  GEMINI_SKILL_INSTRUCTIONS,
  GEMINI_SKILL_NAME,
} from '../data/gemPrompt';
import { sound } from '../engine/sound';

interface GemGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function GemGuideModal({ open, onClose }: GemGuideModalProps) {
  const [copiedField, setCopiedField] = useState<'prompt' | 'desc' | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const copyText = async (text: string, field: 'prompt' | 'desc') => {
    sound.playTap();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedField(field);
    setTimeout(() => {
      setCopiedField((curr) => (curr === field ? null : curr));
    }, 2600);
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
                Gemini スキル で「清書＆まちがい絵」を作る方法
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
        <div className="space-y-4 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-[#3A2E28]">
          <ol className="grid gap-3 sm:grid-cols-3">
            <li className="rounded-2xl border-2 border-[#EADFD0] bg-[#FFFBF2] p-3.5">
              <div className="mb-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FF6B57] text-xs font-extrabold text-white">
                1
              </div>
              <p className="font-bold">スキルを1回だけ作る</p>
              <p className="mt-1 text-xs text-[#6E5D54]">
                Geminiの「カスタマイズ ＞ スキル ＞ 作成」を開き、下の名前・説明・カスタム指示を貼って保存します。
              </p>
            </li>
            <li className="rounded-2xl border-2 border-[#EADFD0] bg-[#FFFBF2] p-3.5">
              <div className="mb-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FFC947] text-xs font-extrabold text-[#3A2E28]">
                2
              </div>
              <p className="font-bold">絵を送って1枚保存</p>
              <p className="mt-1 text-xs text-[#6E5D54]">
                チャットで @ や / からスキルを呼び、子供の絵を送ると「左右ならび画像」が一発で出るので保存します。
              </p>
            </li>
            <li className="rounded-2xl border-2 border-[#EADFD0] bg-[#FFFBF2] p-3.5">
              <div className="mb-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#4EC58B] text-xs font-extrabold text-white">
                3
              </div>
              <p className="font-bold">アプリに入れて遊ぶ</p>
              <p className="mt-1 text-xs text-[#6E5D54]">
                「1枚（左右ならび）から作る」にドロップするだけで自動分割＆間違い検出してすぐ遊べます！
              </p>
            </li>
          </ol>

          {/* Skill Metadata (Name & Description) */}
          <div className="rounded-2xl border-2 border-[#EADFD0] bg-[#FFFBF2] p-3.5">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <span className="text-[11px] font-extrabold text-[#6E5D54]">スキル名</span>
                <div className="mt-1 rounded-xl border border-[#EADFD0] bg-white px-3 py-2 text-xs font-extrabold text-[#3A2E28]">
                  {GEMINI_SKILL_NAME}
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-[#6E5D54]">説明（いつ使うか）</span>
                  <button
                    type="button"
                    onClick={() => copyText(GEMINI_SKILL_DESCRIPTION, 'desc')}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-extrabold text-[#1666B8] hover:bg-[#4DA8FF]/10"
                  >
                    {copiedField === 'desc' ? (
                      <>
                        <Check className="h-3 w-3 text-[#4EC58B]" aria-hidden="true" />
                        コピー済み
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        コピー
                      </>
                    )}
                  </button>
                </div>
                <div className="mt-1 rounded-xl border border-[#EADFD0] bg-white px-3 py-2 text-[11px] font-bold leading-snug text-[#3A2E28]">
                  {GEMINI_SKILL_DESCRIPTION}
                </div>
              </div>
            </div>
          </div>

          {/* Skill Instructions */}
          <div className="rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9] p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-[#3A2E28]">
                スキルの「カスタム指示（プロンプト）」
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
                  onClick={() => copyText(GEMINI_SKILL_INSTRUCTIONS, 'prompt')}
                  className={`tactile-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[0_3px_0_rgba(0,0,0,0.15)] ${
                    copiedField === 'prompt' ? 'bg-[#4EC58B]' : 'bg-[#4DA8FF] hover:bg-[#3A97F0]'
                  }`}
                >
                  {copiedField === 'prompt' ? (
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
              {GEMINI_SKILL_INSTRUCTIONS}
            </pre>
            <p className="mt-2.5 text-xs text-[#6E5D54]">
              ※ 1回の返信で確実に左右2枚分を生成できるよう、16:9の左右見開き1枚で出力する設計です。アプリにドロップすると自動で左右に綺麗に切り分けます（2枚別々の画像もそのまま使えます）。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
