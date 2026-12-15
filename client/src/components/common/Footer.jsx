import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShieldCheck, Truck, Gift, Instagram, PhoneCall, Snowflake } from 'lucide-react';
import { ChristmasLights } from '../christmas/ChristmasLights';

const values = [
  { icon: Gift, title: '100% Customized', body: 'Tailored to favorite colors, themes, festive greetings & personal vibes.' },
  { icon: Truck, title: 'Express Safe Delivery', body: 'Winter-sealed gift packaging guaranteed to protect every surprise.' },
  { icon: ShieldCheck, title: 'Lucky Christmas Rewards', body: 'Unlock real scratch & wheel rewards on every confirmed order!' },
];

const columns = [
  {
    title: 'Quick Links',
    links: [
      { to: '/', label: 'Home' },
      { to: '/shop', label: 'Mystery Box Collection' },
      { to: '/customize/default', label: 'Customize Your Box' },
      { to: '/track', label: 'Track Your Order' },
      { to: '/reviews', label: 'Verified Customer Reviews' },
    ],
  },
  {
    title: 'Support & FAQ',
    links: [
      { to: '/faq', label: 'Frequently Asked Questions' },
      { to: '/contact', label: 'Contact Support' },
      { to: '/my-orders', label: 'Order History' },
      { to: '/saved-addresses', label: 'Saved Shipping Addresses' },
    ],
  },
  {
    title: 'Policies',
    links: [
      { to: '/privacy-policy', label: 'Privacy Policy' },
      { to: '/terms-and-conditions', label: 'Terms & Conditions' },
      { to: '/refund-policy', label: 'Refund / Cancellation Policy' },
    ],
  },
];

export const Footer = () => {
  return (
    <footer className="relative mt-16 lg:mt-24 border-t border-[#9CEBFF]/20 bg-gradient-to-b from-[#07152F] to-[#040C1D] text-white/70 pb-24 md:pb-0 overflow-hidden">
      {/* Top Christmas lights garland */}
      <ChristmasLights className="opacity-90" />

      {/* Ambient festive glow */}
      <div className="pointer-events-none absolute -bottom-24 left-1/2 -translate-x-1/2 w-[540px] h-48 rounded-full bg-[#153C75]/35 blur-3xl" aria-hidden="true" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Brand value propositions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-10 py-10 border-b border-[#9CEBFF]/15">
          {values.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex items-start gap-4">
              <span className="w-11 h-11 rounded-xl bg-[#153C75]/60 border border-[#9CEBFF]/25 flex items-center justify-center text-[#FFC857] shrink-0 shadow-[0_0_20px_rgba(156,235,255,0.12)]">
                <Icon className="w-5 h-5" strokeWidth={1.85} />
              </span>
              <div>
                <h4 className="font-bold text-white text-sm">{title}</h4>
                <p className="mt-1 text-sm text-[#EAF8FF]/65 leading-relaxed">{body}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Navigation columns */}
        <div className="grid grid-cols-2 md:grid-cols-12 gap-x-6 gap-y-10 py-12">
          <div className="col-span-2 md:col-span-4 space-y-4 md:pr-8">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <img
                src="/logo-96.webp"
                alt="DD Mystery Box Logo"
                width="36"
                height="36"
                loading="lazy"
                className="w-9 h-9 rounded-xl object-cover ring-1 ring-[#FFC857]/40"
                onError={(e) => { e.currentTarget.src = '/logo-96.png'; }}
              />
              <span className="font-display text-base font-extrabold text-white tracking-[-0.01em]">
                DD <span className="text-[#FFC857]">MYSTERY BOX</span>
              </span>
            </Link>
            <p className="text-sm font-medium text-[#9CEBFF]">"Unwrap the Magic. Discover the Surprise!"</p>
            <p className="text-sm text-white/60 leading-relaxed">
              Crafting unforgettable surprise mystery boxes for Christmas, birthdays, anniversaries, nostalgia, and every magical winter celebration.
            </p>

            <div className="flex items-center gap-2.5 pt-1">
              <a
                href="https://www.instagram.com/david_op468/"
                target="_blank"
                rel="noreferrer"
                className="icon-btn border border-[#9CEBFF]/25 bg-[#153C75]/40 hover:border-[#FFC857]/60"
                title="Instagram: @david_op468"
                aria-label="Instagram"
              >
                <Instagram className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </a>
              <a
                href="https://wa.me/917904279655?text=Hello%20DD%20Mystery%20Box!%20I%20have%20an%20inquiry."
                target="_blank"
                rel="noreferrer"
                className="icon-btn border border-[#9CEBFF]/25 bg-[#153C75]/40 hover:border-[#FFC857]/60"
                title="WhatsApp: +91 79042 79655"
                aria-label="WhatsApp"
              >
                <PhoneCall className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </a>
            </div>
          </div>

          {columns.map((column, idx) => (
            <div key={column.title} className={['md:col-span-3', 'md:col-span-3', 'col-span-2 md:col-span-2'][idx]}>
              <h5 className="eyebrow mb-4">{column.title}</h5>
              <ul className="space-y-3 text-sm">
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="text-white/65 hover:text-[#FFC857] transition-colors">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="py-6 border-t border-[#9CEBFF]/15 flex flex-col md:flex-row items-center justify-between text-xs text-white/55 gap-3">
          <p className="inline-flex items-center gap-1.5">
            <Snowflake className="w-3.5 h-3.5 text-[#9CEBFF]" />
            <span>© {new Date().getFullYear()} DD MYSTERY BOX · Winter Christmas Event. All Rights Reserved.</span>
          </p>
          <div className="flex items-center gap-1.5">
            <span>Crafted with</span>
            <Heart className="w-3.5 h-3.5 text-[#E50925] fill-[#E50925] inline" />
            <span>for magical surprises across India</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
