import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Package, Star, ShoppingBag, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

export const MobileBottomNav = () => {
  const location = useLocation();
  const { user } = useAuth();
  const { cartCount } = useCart();
  const pathname = location.pathname;

  const navItems = [
    {
      label: 'HOME',
      path: '/',
      icon: Home,
      exact: true
    },
    {
      label: 'BOXES',
      path: '/shop',
      icon: Package,
      match: ['/shop', '/product', '/customize']
    },
    {
      label: 'REVIEWS',
      path: '/reviews',
      icon: Star
    },
    {
      label: 'CART',
      path: '/cart',
      icon: ShoppingBag,
      badge: cartCount
    },
    {
      label: 'PROFILE',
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

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-[#07152F]/95 backdrop-blur-md border-t border-[#9CEBFF]/20 pb-[env(safe-area-inset-bottom)]"
      aria-label="Primary"
    >
      <div className="flex items-stretch justify-around max-w-md mx-auto h-16">
        {navItems.map((item) => {
          const active = isItemActive(item);
          const Icon = item.icon;

          return (
            <Link
              key={item.label}
              to={item.path}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center flex-1 gap-1 transition-colors ${
                active ? 'text-[#FFC857]' : 'text-white/55 hover:text-white/85'
              }`}
            >
              {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-gradient-to-r from-[#E50925] to-[#FFC857]" aria-hidden="true" />}
              <span className="relative">
                <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.1 : 1.75} />
                {item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E50925] text-white font-bold text-[9px] leading-4 text-center ring-2 ring-[#07152F]">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span className={`text-[10px] tracking-wide leading-none ${active ? 'font-bold' : 'font-medium'}`}>
                {item.label.charAt(0) + item.label.slice(1).toLowerCase()}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
