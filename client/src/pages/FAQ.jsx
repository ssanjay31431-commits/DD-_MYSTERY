import React, { useState } from 'react';
import { Plus, HelpCircle } from 'lucide-react';

export const FAQ = () => {
  const faqs = [
    {
      q: 'What exactly is inside a DDMarket Mystery Box?',
      a: 'Each mystery box is custom-curated based on your chosen theme, favorite colors, age, and personal preferences! It typically includes assorted chocolates, theme collectibles/toys, custom printed greeting card, stickers, confetti party pack, and a Lucky Reward scratch card.'
    },
    {
      q: 'Can I pick specific gifts for the box?',
      a: 'Yes! During customization, you can specify gift preferences (e.g. "loves anime action figures") as well as things to avoid (e.g. "no nut chocolates"). Our mystery gift team tailors every item to match your instructions.'
    },
    {
      q: 'How long does delivery take?',
      a: 'Standard delivery usually takes 3 to 5 business days across India. Express dispatch is also available upon request.'
    },
    {
      q: 'How does the Lucky Reward system work?',
      a: 'Once an eligible order (₹299+) is confirmed, you get an interactive spin/reveal chance on our website to win instant cashback vouchers, free keychains, or 20% discount codes!'
    },
    {
      q: 'What payment methods do you accept?',
      a: 'We accept all major online payment options including UPI (Google Pay, PhonePe, Paytm), Credit & Debit Cards, Net Banking, and Digital Wallets powered by Cashfree.'
    }
  ];

  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <div data-reveal className="text-center max-w-xl mx-auto space-y-3">
        <span className="eyebrow inline-flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5" /> Help Center
        </span>
        <h1 className="text-3xl sm:text-4xl font-semibold text-[#111111]">Frequently Asked Questions</h1>
        <p className="text-neutral-500 text-sm sm:text-base">Everything you need to know about customizing and ordering DDMarket mystery boxes.</p>
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 divide-y divide-neutral-200">
        {faqs.map((faq, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={idx}
              data-reveal
              style={{ '--reveal-delay': `${idx * 70}ms` }}
            >
              <div>
                <h2 className="text-base">
                  <button
                    id={`faq-q-${idx}`}
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-a-${idx}`}
                    className="w-full px-5 py-5 sm:px-6 text-left font-medium text-[#111111] text-[15px] sm:text-base flex justify-between items-center gap-4 hover:bg-neutral-50 transition-colors"
                  >
                    <span>{faq.q}</span>
                    <span className="accordion-icon w-8 h-8 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-700 shrink-0" aria-hidden="true">
                      <Plus className="w-4 h-4" />
                    </span>
                  </button>
                </h2>
                <div
                  id={`faq-a-${idx}`}
                  role="region"
                  aria-labelledby={`faq-q-${idx}`}
                  className="accordion-panel"
                  data-open={isOpen}
                  inert={isOpen ? undefined : ''}
                >
                  <div>
                    <p className="px-5 sm:px-6 pb-5 -mt-1 text-sm text-neutral-600 leading-relaxed max-w-3xl">
                      {faq.a}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
