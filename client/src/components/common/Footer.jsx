import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShieldCheck, Truck, Gift, Instagram, PhoneCall } from 'lucide-react';

const values = [
  { icon: Gift, title: '100% Customized', body: 'Tailored to favorite colors, themes & personal birthday vibes.' },
  { icon: Truck, title: 'Fast Safe Shipping', body: 'Secure packaging guaranteed to keep the birthday surprise safe.' },
  { icon: ShieldCheck, title: 'Lucky Rewards', body: 'Unlock scratch card rewards & cashbacks on eligible orders!' },
];

const columns = [
  {
    title: 'Quick Links',
    links: [
      { to: '/', label: 'Home' },
      { to: '/shop', label: 'Shop All Mystery Boxes' },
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
    <footer className="mt-16 lg:mt-20 border-t border-white/[0.08] bg-[#05060a] text-white/55 pb-24 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Brand value propositions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-10 py-10 border-b border-white/[0.08]">
          {values.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex items-start gap-4">
              <span className="w-10 h-10 rounded-xl border border-white/10 flex items-center justify-center text-white/80 shrink-0">
                <Icon className="w-5 h-5" strokeWidth={1.75} />
              </span>
              <div>
                <h4 className="font-semibold text-white text-sm">{title}</h4>
                <p className="mt-1 text-sm text-white/50 leading-relaxed">{body}</p>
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
                className="w-9 h-9 rounded-full object-cover ring-1 ring-white/10"
                onError={(e) => { e.currentTarget.src = '/logo-96.png'; }}
              />
              <span className="text-base font-bold text-white tracking-[-0.01em]">DD MYSTERY BOX</span>
            </Link>
            <p className="text-sm text-white/75">"Not Just a Gift. A Mystery Waiting to Be Yours!"</p>
            <p className="text-sm text-white/45 leading-relaxed">
              Crafting unforgettable surprise mystery boxes for birthdays, anniversaries, celebrations, nostalgia, thank-you moments, and every special occasion.
            </p>

            <div className="flex items-center gap-2 pt-1">
              <a
                href="https://www.instagram.com/david_op468/"
                target="_blank"
                rel="noreferrer"
                className="icon-btn border border-white/10"
                title="Instagram: @david_op468"
                aria-label="Instagram"
              >
                <Instagram className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </a>
              <a
                href="https://wa.me/917904279655?text=Hello%20DD%20Mystery%20Box!%20I%20have%20an%20inquiry."
                target="_blank"
                rel="noreferrer"
                className="icon-btn border border-white/10"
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
                    <Link to={link.to} className="text-white/60 hover:text-white transition-colors">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="py-6 border-t border-white/[0.08] flex flex-col md:flex-row items-center justify-between text-xs text-white/40 gap-3">
          <p>© {new Date().getFullYear()} DD MYSTERY BOX. All Rights Reserved.</p>
          <div className="flex items-center gap-1">
            <span>Crafted with</span>
            <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400 inline" />
            <span>for magical birthday surprises</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
