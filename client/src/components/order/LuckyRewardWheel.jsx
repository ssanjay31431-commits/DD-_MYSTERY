import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { Gift, Sparkles, Award, RotateCw, CheckCircle2 } from 'lucide-react';
import API from '../../services/api';

export const LuckyRewardWheel = ({ orderId, onRewardClaimed }) => {
  const [spinning, setSpinning] = useState(false);
  const [rewardResult, setRewardResult] = useState(null);
  const [claimed, setClaimed] = useState(false);

  const handleSpin = async () => {
    if (spinning || claimed) return;
    setSpinning(true);

    try {
      setTimeout(async () => {
        const { data } = await API.post('/rewards/spin', { orderId });
        setRewardResult(data.reward);
        setSpinning(false);
        setClaimed(true);

        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.6 }
        });

        if (onRewardClaimed) onRewardClaimed(data.reward);
      }, 2500);
    } catch (error) {
      setSpinning(false);
      console.error(error);
    }
  };

  return (
    <div className="relative frost-card rounded-3xl p-8 border-2 border-[#FFC857]/50 text-center overflow-hidden my-6">
      <div className="absolute -top-12 -left-12 w-40 h-40 bg-[#FFC857]/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-12 -right-12 w-40 h-40 bg-[#E50925]/15 rounded-full blur-3xl pointer-events-none" />

      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFC857]/20 text-[#FFC857] text-xs font-extrabold uppercase tracking-wider mb-4 border border-[#FFC857]/40">
        <Sparkles className="w-4 h-4" /> Winter Christmas Lucky Reward <Sparkles className="w-4 h-4" />
      </div>

      <h3 className="text-2xl font-black text-white font-display mb-2">
        Try Your Lucky Reward!
      </h3>
      <p className="text-xs text-[#EAF8FF]/75 max-w-md mx-auto mb-6">
        As a special holiday gift for your confirmed order, spin the mystery wheel to win cashback vouchers, free keychains, or exclusive discount coupons!
      </p>

      {/* Interactive Wheel / Reveal Visual */}
      <div className="relative w-44 h-44 mx-auto my-4 flex items-center justify-center">
        <div
          className={`w-full h-full rounded-full border-4 border-[#FFC857] p-2 bg-gradient-to-tr from-[#E50925] via-[#153C75] to-[#FFC857] shadow-[0_0_32px_rgba(255,200,87,0.4)] flex items-center justify-center transition-transform duration-[2500ms] ${
            spinning ? 'rotate-[1440deg] ease-in-out' : ''
          }`}
        >
          <div className="w-full h-full rounded-full bg-[#07152F] flex flex-col items-center justify-center p-4 text-center">
            {rewardResult ? (
              <div className="animate-in zoom-in-90 duration-500">
                <Award className="w-10 h-10 text-[#FFC857] mx-auto mb-1 animate-bounce" />
                <span className="text-xs font-black text-[#FFC857] uppercase">{rewardResult.rewardType}</span>
              </div>
            ) : (
              <Gift className="w-12 h-12 text-[#E50925] animate-float" />
            )}
          </div>
        </div>
      </div>

      {/* Spin / Result Action */}
      {!claimed ? (
        <button
          onClick={handleSpin}
          disabled={spinning}
          className="mt-4 btn btn-christmas px-8 py-3.5 text-sm font-black uppercase tracking-wider mx-auto disabled:opacity-50"
        >
          <RotateCw className={`w-5 h-5 ${spinning ? 'animate-spin' : ''}`} />
          {spinning ? 'Revealing Surprise...' : 'Spin & Claim Reward!'}
        </button>
      ) : (
        <div className="mt-4 p-4 rounded-2xl bg-emerald-950/60 border border-emerald-400/40 text-emerald-200 max-w-md mx-auto">
          <div className="flex items-center justify-center gap-2 font-bold text-base mb-1">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>{rewardResult?.rewardTitle}</span>
          </div>
          {rewardResult?.rewardCode && (
            <p className="text-xs mt-1">
              Use Coupon Code: <strong className="text-[#FFC857] font-mono text-sm tracking-wider px-2 py-0.5 bg-[#07152F] rounded">{rewardResult.rewardCode}</strong>
            </p>
          )}
          <p className="text-[11px] text-[#9CEBFF]/70 mt-2">Saved to your account profile rewards!</p>
        </div>
      )}
    </div>
  );
};
