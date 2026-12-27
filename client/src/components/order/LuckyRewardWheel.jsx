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
    <div className="relative bg-white rounded-3xl p-8 border border-neutral-200 text-center overflow-hidden my-6 shadow-[var(--shadow-md)]">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold uppercase tracking-wider mb-4 border border-amber-200">
        <Sparkles className="w-4 h-4" /> Mystery Lucky Reward <Sparkles className="w-4 h-4" />
      </div>

      <h3 className="text-2xl font-bold text-[#111111] mb-2">
        Try Your Lucky Reward!
      </h3>
      <p className="text-xs text-neutral-500 max-w-md mx-auto mb-6">
        As a special gift for your confirmed order, spin the mystery wheel to win cashback vouchers, free keychains, or exclusive discount coupons!
      </p>

      <div className="relative w-44 h-44 mx-auto my-4 flex items-center justify-center">
        <div
          className={`w-full h-full rounded-full border-4 border-amber-400 p-2 bg-gradient-to-tr from-[#6CA1DA] via-[#98C595] to-[#F6B37F] shadow-xl flex items-center justify-center transition-transform duration-[2500ms] ${
            spinning ? 'rotate-[1440deg] ease-in-out' : ''
          }`}
        >
          <div className="w-full h-full rounded-full bg-white flex flex-col items-center justify-center p-4 text-center">
            {rewardResult ? (
              <div className="animate-in zoom-in-90 duration-500">
                <Award className="w-10 h-10 text-amber-500 mx-auto mb-1 animate-bounce" />
                <span className="text-xs font-bold text-amber-700 uppercase">{rewardResult.rewardType}</span>
              </div>
            ) : (
              <Gift className="w-12 h-12 text-[#111111] animate-float" />
            )}
          </div>
        </div>
      </div>

      {!claimed ? (
        <button
          onClick={handleSpin}
          disabled={spinning}
          className="mt-4 btn btn-primary px-8 py-3.5 text-sm font-semibold mx-auto disabled:opacity-50"
        >
          <RotateCw className={`w-5 h-5 ${spinning ? 'animate-spin' : ''}`} />
          {spinning ? 'Revealing Surprise...' : 'Spin & Claim Reward!'}
        </button>
      ) : (
        <div className="mt-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 max-w-md mx-auto">
          <div className="flex items-center justify-center gap-2 font-bold text-base mb-1">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>{rewardResult?.rewardTitle}</span>
          </div>
          {rewardResult?.rewardCode && (
            <p className="text-xs mt-1">
              Use Coupon Code: <strong className="text-[#111111] font-mono text-sm tracking-wider px-2 py-0.5 bg-white border border-emerald-200 rounded">{rewardResult.rewardCode}</strong>
            </p>
          )}
          <p className="text-[11px] text-emerald-700 mt-2">Saved to your account profile rewards!</p>
        </div>
      )}
    </div>
  );
};
