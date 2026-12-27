import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Package, Shirt, Star, ShoppingBag, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

export const MobileBottomNav = () => {
  const location = useLocation();
  const { user } = useAuth();
  const { cartItems = [] } = useCart();
  const cartCount = cartItems.reduce((sum, item) => sum + (Number(item?.quantity) || 1), 0);
  const pathname = location.pathname;

  const navItems = [
    {
      label: 'Home',
      path: '/',
      icon: Home,
      exact: true
    },
    {
      label: 'Boxes',
      path: '/shop',
      icon: Package,
      match: ['/shop', '/product', '/customize']
    },
    {
      label: 'Clothing',
      path: '/clothing',
      icon: Shirt,
      match: ['/clothing']
    },
    {
      label: 'Reviews',
      path: '/reviews',
      icon: Star
    },
    {
      label: 'Cart',
      path: '/cart',
      icon: ShoppingBag,
      badge: cartCount
    },
    {
      label: 'Profile',
      path: user ? '/profile' : '/login',
      icon: User,
      match: ['/profile', '/my-orders', '/order', '/saved-addresses', '/login', '/register']
    }
  ];

  const isItemActive = (item) => {
    if (item.exact) {
      return pathname === '/';
    }
    if (item.match) {
      return item.match.some((p) => pathname.startsWith(p));
    }
    return pathname.startsWith(item.path);
  };

  const foundIndex = navItems.findIndex(isItemActive);
  const activeIndex = foundIndex >= 0 ? foundIndex : 0;

  const prevIndexRef = useRef(activeIndex);
  const [glideDirection, setGlideDirection] = useState(0);

  useEffect(() => {
    if (prevIndexRef.current !== activeIndex) {
      setGlideDirection(activeIndex > prevIndexRef.current ? 1 : -1);
      prevIndexRef.current = activeIndex;
      const timer = window.setTimeout(() => setGlideDirection(0), 340);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [activeIndex]);

  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-50 px-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none">
      <nav
        className="pointer-events-auto relative max-w-md mx-auto rounded-full p-1.5 bg-[#FFF5F8]/95 backdrop-blur-xl border border-[#F3BFD1] shadow-[0_14px_38px_-10px_rgba(176,58,108,0.24),inset_0_1px_0_rgba(255,255,255,0.95)]"
        aria-label="Primary"
      >
        <div className="relative grid grid-cols-6 items-center h-14">
          {/* Gliding Elastic Active Pill */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1/6 pointer-events-none transition-transform duration-[420ms] ease-[cubic-bezier(0.34,1.38,0.64,1)]"
            style={{
              transform: `translate3d(${activeIndex * 100}%, 0, 0)`
            }}
          >
            <div
              className={`w-full h-full rounded-full bg-[#111111] shadow-[0_6px_18px_-4px_rgba(17,17,17,0.45)] transition-transform duration-300 ease-out ${
                glideDirection !== 0 ? 'scale-x-[1.16] scale-y-[0.92]' : 'scale-100'
              }`}
            />
          </div>

          {navItems.map((item, idx) => {
            const active = idx === activeIndex;
            const Icon = item.icon;

            return (
              <Link
                key={item.label}
                to={item.path}
                aria-current={active ? 'page' : undefined}
                className={`relative z-10 flex flex-col items-center justify-center h-full rounded-full gap-0.5 transition-colors duration-200 select-none active:scale-95 ${
                  active ? 'mobile-dock-active text-white' : 'text-neutral-500 hover:text-[#111111]'
                }`}
                style={active ? { color: '#FFFFFF' } : undefined}
              >
                <span className="relative">
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.15 : 1.75} />
                  {item.badge > 0 && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full font-bold text-[9px] leading-[15px] text-center ring-2 ${
                        active
                          ? 'bg-white text-[#111111] ring-[#111111]'
                          : 'bg-[#111111] text-white ring-white'
                      }`}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </span>
                <span className={`text-[9.5px] tracking-tight leading-none ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
