import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Heart,
  User,
  LogOut,
  Package,
  MapPin,
  Shield,
  ChevronDown,
  Menu,
  X,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';

const desktopLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/shop', label: 'Mystery Boxes' },
  { to: '/clothing', label: 'DD Clothing' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/faq', label: 'FAQ' },
  { to: '/contact', label: 'Contact' },
];

const mobileLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/shop', label: 'All Mystery Boxes' },
  { to: '/clothing', label: 'DD Clothing' },
  { to: '/reviews', label: 'Customer Reviews' },
  { to: '/faq', label: 'FAQ' },
  { to: '/contact', label: 'Contact Us' },
  { to: '/track', label: 'Track Order' },
];

const ICON = { className: 'w-[19px] h-[19px]', strokeWidth: 1.75 };

const CountBadge = ({ count }) =>
  count > 0 ? <span className="count-badge">{count > 99 ? '99+' : count}</span> : null;

const getSafeProfileImageSrc = (user) => {
  const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'User')}&background=111111&color=fff`;
  const raw = user?.profileImage;

  if (!raw || typeof raw !== 'string') return fallback;

  try {
    const parsed = new URL(raw, window.location.origin);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'http:' || protocol === 'https:') {
      return parsed.href;
    }
  } catch (e) {}

  return fallback;
};

export const Navbar = () => {
  const { user, logout } = useAuth();
  const { cartItems = [] } = useCart();
  const { wishlist = [] } = useWishlist();
  const cartCount = cartItems.reduce((sum, item) => sum + (Number(item?.quantity) || 1), 0);
  const wishlistCount = Array.isArray(wishlist) ? wishlist.length : 0;
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setDropdownOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && setMobileMenuOpen(false);
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileMenuOpen]);

  const handleLogout = () => {
    setDropdownOpen(false);
    setMobileMenuOpen(false);
    logout();
    navigate('/');
  };

  const dropdownItem =
    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 transition-colors';

  return (
    <header className={`site-header sticky top-0 z-50 ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 lg:h-[72px] flex items-center justify-between gap-4">

        {/* Mobile toggle + clean brand wordmark */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="icon-btn md:hidden -ml-2 shrink-0 w-9 h-9"
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            <Menu {...ICON} />
          </button>

          <Link to="/" className="flex items-center gap-2 min-w-0" aria-label="DDMarket home">
            <img
              src="/logo-96.webp"
              alt=""
              width="32"
              height="32"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover border border-neutral-200 shrink-0"
              onError={(e) => { e.currentTarget.src = '/logo-96.png'; }}
            />
            <span className="font-bold text-[15px] sm:text-[17px] text-[#111111] tracking-[-0.02em] truncate">
              DDMarket
            </span>
          </Link>
        </div>

        {/* Desktop navigation */}
        <nav className="hidden md:flex items-center gap-7 lg:gap-8" aria-label="Main">
          {desktopLinks.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className="nav-link whitespace-nowrap">
              {link.label}
            </NavLink>
          ))}
        </nav>

        {/* Wishlist, cart, account */}
        <div className="flex items-center justify-end gap-0 sm:gap-1.5 shrink-0 md:flex-1">
          <Link to="/wishlist" className="icon-btn w-9 h-9 sm:w-10 sm:h-10" title="Wishlist" aria-label={`Wishlist (${wishlistCount} items)`}>
            <Heart {...ICON} />
            <CountBadge count={wishlistCount} />
          </Link>

          <Link to="/cart" className="icon-btn w-9 h-9 sm:w-10 sm:h-10" title="Shopping Cart" aria-label={`Cart (${cartCount} items)`}>
            <ShoppingBag {...ICON} />
            <CountBadge count={cartCount} />
          </Link>

          {user ? (
            <div className="relative ml-1" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-1.5 h-10 pl-1 pr-1.5 sm:pr-2.5 rounded-full border border-neutral-200 hover:bg-neutral-50 transition-colors"
                aria-haspopup="menu"
                aria-expanded={dropdownOpen}
                aria-label="Account menu"
              >
                <img
                  src={getSafeProfileImageSrc(user)}
                  alt=""
                  className="w-8 h-8 rounded-full object-cover"
                />
                <ChevronDown className={`w-4 h-4 text-neutral-500 hidden sm:block transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl p-1.5 z-50 shadow-[var(--shadow-lg)] border border-neutral-200" role="menu">
                  <div className="px-3 py-3 mb-1 border-b border-neutral-100">
                    <span className="block font-semibold text-neutral-950 text-sm truncate">{user.name}</span>
                    <span className="block text-xs text-neutral-500 truncate">{user.email}</span>
                  </div>

                  <Link to="/profile" onClick={() => setDropdownOpen(false)} className={dropdownItem}>
                    <User className="w-4 h-4 text-neutral-500" strokeWidth={1.75} /> My Profile
                  </Link>
                  <Link to="/my-orders" onClick={() => setDropdownOpen(false)} className={dropdownItem}>
                    <Package className="w-4 h-4 text-neutral-500" strokeWidth={1.75} /> My Orders
                  </Link>
                  <Link to="/saved-addresses" onClick={() => setDropdownOpen(false)} className={dropdownItem}>
                    <MapPin className="w-4 h-4 text-neutral-500" strokeWidth={1.75} /> Saved Addresses
                  </Link>

                  {user.role === 'admin' && (
                    <Link to="/admin" onClick={() => setDropdownOpen(false)} className={dropdownItem}>
                      <Shield className="w-4 h-4 text-neutral-500" strokeWidth={1.75} /> Admin Panel
                    </Link>
                  )}

                  <div className="my-1 divider" />
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-rose-600 hover:bg-rose-50 transition-colors text-left"
                  >
                    <LogOut className="w-4 h-4" strokeWidth={1.75} /> Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="btn btn-secondary h-8 sm:h-9 px-3 sm:px-5 ml-1 text-[12px] sm:text-[13px] font-medium border-neutral-300"
            >
              <User className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Login</span>
            </Link>
          )}
        </div>
      </div>

      {/* Mobile menu sheet */}
      {mobileMenuOpen &&
        createPortal(
          <div className="md:hidden fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <button
              className="sheet-backdrop absolute inset-0 w-full h-full cursor-default"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="sheet bg-white absolute inset-x-0 bottom-0 rounded-t-[24px] border-t border-neutral-200 px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-300" aria-hidden="true" />
              <div className="flex items-center justify-between mb-2 px-1">
                <span className="eyebrow">Menu</span>
                <button onClick={() => setMobileMenuOpen(false)} className="icon-btn" aria-label="Close navigation menu">
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>
              <nav className="flex flex-col" aria-label="Mobile">
                {mobileLinks.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-2 py-3.5 border-b border-neutral-100 last:border-b-0 text-[15px] font-medium transition-colors ${
                        isActive ? 'text-[#111111] font-semibold' : 'text-neutral-600'
                      }`
                    }
                  >
                    {link.label}
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </NavLink>
                ))}
              </nav>
            </div>
          </div>,
          document.body
        )}
    </header>
  );
};
