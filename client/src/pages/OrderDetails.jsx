import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Package, MapPin, Calendar, CreditCard, Sparkles, ArrowLeft, ShieldAlert } from 'lucide-react';
import API from '../services/api';
import { OrderTimeline } from '../components/order/OrderTimeline';
import { CardSkeleton } from '../components/common/SkeletonLoader';
import { useToast } from '../context/ToastContext';

export const OrderDetails = () => {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    let pollInterval = null;
    let isPageVisible = true;

    const fetchOrder = async () => {
      try {
        const { data } = await API.get(`/orders/${id}`);
        if (data && data._id && data.totalAmount !== undefined && !data.message) {
          setOrder(data);
        } else {
          const localOrders = JSON.parse(localStorage.getItem('dd_orders') || '[]');
          const found = localOrders.find((o) => o._id === id || o.orderId === id || o.orderNumber === id);
          setOrder(found || null);
        }
      } catch (err) {
        console.warn('Fetch order notice:', err.message);
      } finally {
        setLoading(false);
      }
    };

    const startPolling = () => {
      // Start immediate fetch then poll every 12s
      fetchOrder();
      if (pollInterval) clearInterval(pollInterval);
      pollInterval = setInterval(() => {
        if (isPageVisible) fetchOrder();
      }, 12000);
    };

    const handleVisibility = () => {
      isPageVisible = document.visibilityState === 'visible';
      if (isPageVisible) {
        // Refresh immediately when user comes back
        fetchOrder();
      }
    };

    // Initial start
    startPolling();

    // Pause polling when tab not visible to save network
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (pollInterval) clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [id]);

  const handleCancelOrder = async () => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    try {
      await API.put(`/orders/${order._id}/cancel`, { reason: 'Cancelled by customer from order details' });
      addToast('Order cancelled successfully', 'info');
      setOrder({ ...order, orderStatus: 'Cancelled' });
    } catch (err) {
      addToast(err.response?.data?.message || 'Cancellation failed', 'error');
    }
  };

  if (loading) return <div className="max-w-5xl mx-auto p-8"><CardSkeleton /></div>;
  if (!order) return <div className="text-center py-20 text-white font-bold">Order Not Found</div>;

  const orderNum = order.orderNumber || order.orderId;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <Link to="/my-orders" className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white">
        <ArrowLeft className="w-4 h-4" /> Back to My Orders
      </Link>

      <div className="glass-panel p-8 rounded-3xl border border-purple-500/30 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-slate-800">
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase">Order Reference</span>
            <h1 className="text-2xl font-black text-white font-display">#{orderNum}</h1>
            <span className="text-xs text-slate-400">Placed on: {new Date(order.createdAt).toLocaleString()}</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase bg-purple-500/20 text-purple-300 border border-purple-500/30">
              {order.orderStatus}
            </span>
            {['PENDING', 'ORDER PLACED', 'CONFIRMED', 'ORDER CONFIRMED', 'PREPARING'].includes((order.orderStatus || '').toUpperCase()) && (
              <button
                onClick={handleCancelOrder}
                className="px-3 py-1 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/30 text-xs font-bold"
              >
                Cancel Order
              </button>
            )}
          </div>
        </div>

        {/* Timeline */}
        <OrderTimeline currentStatus={order.orderStatus} trackingHistory={order.trackingHistory} />

        {/* Items & Customizations List */}
        <div>
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-pink-400 mb-4 flex items-center gap-2">
            <Package className="w-4 h-4" /> Ordered Items &amp; Chosen Details
          </h3>

          <div className="space-y-4">
            {order.items?.map((item, idx) => {
              const cust = item.customizationSnapshot || {};
              const imgSrc = item.variant?.image || item.productSnapshot?.image || item.product?.image || '/favicon.svg';
              const unitPrice = item.unitPrice || item.productSnapshot?.price || item.product?.price || 499;
              return (
                <div key={idx} className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <a href={imgSrc} target="_blank" rel="noreferrer" title="View full chosen photo" className="shrink-0">
                      <img src={imgSrc} alt={item.productSnapshot?.name || ''} className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-contain bg-white p-1 border border-slate-700" />
                    </a>
                    <div className="space-y-1.5">
                      <h4 className="font-bold text-white text-sm sm:text-base">{item.productSnapshot?.name || item.product?.name || 'DDMarket Order'}</h4>
                      {(cust.selectedSize || cust.selectedColor) ? (
                        <div className="flex flex-wrap gap-1.5 text-xs">
                          {cust.selectedColor && (
                            <span className="px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-200 border border-pink-400/30 font-semibold">
                              Colour: {cust.selectedColor}
                            </span>
                          )}
                          {cust.selectedSize && (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30 font-semibold">
                              Size: {cust.selectedSize}
                            </span>
                          )}
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-200 font-semibold">
                            Qty: {item.quantity} · ₹{unitPrice} each
                          </span>
                        </div>
                      ) : (
                        <>
                          <p className="text-xs text-pink-300 font-semibold">
                            For: {cust.recipientName || 'Recipient'} • Theme: {cust.theme || 'Theme'}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Color: {cust.favoriteColor || 'Purple'} | Qty: {item.quantity}
                          </p>
                        </>
                      )}
                      {item.variant?.name && (
                        <p className="text-xs text-amber-300 font-semibold">Selected Option: {item.variant.name}</p>
                      )}
                      {cust.personalMessage && (
                        <p className="text-[11px] text-slate-300 italic mt-1">"{cust.personalMessage}"</p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-base font-black text-white font-display">₹{unitPrice * item.quantity}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Delivery & Payment Snapshots */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-slate-800">
          <div>
            <h4 className="font-bold text-white text-sm flex items-center gap-2 mb-2">
              <MapPin className="w-4 h-4 text-pink-400" /> Delivery Address
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              <strong className="text-white">{order.deliveryAddressSnapshot?.fullName || order.user?.name}</strong><br />
              {[
                order.deliveryAddressSnapshot?.houseNo,
                order.deliveryAddressSnapshot?.street,
                order.deliveryAddressSnapshot?.area,
                order.deliveryAddressSnapshot?.landmark ? `(Landmark: ${order.deliveryAddressSnapshot.landmark})` : ''
              ].filter(Boolean).join(', ')}<br />
              {order.deliveryAddressSnapshot?.city}, {order.deliveryAddressSnapshot?.state} - {order.deliveryAddressSnapshot?.pincode}<br />
              <span className="font-mono text-slate-400">Mobile: {order.deliveryAddressSnapshot?.mobileNumber || order.user?.phone}</span>
            </p>
          </div>

          <div>
            <h4 className="font-bold text-white text-sm flex items-center gap-2 mb-2">
              <CreditCard className="w-4 h-4 text-purple-400" /> Payment Details
            </h4>
            <div className="text-xs text-slate-300 space-y-1">
              <p>Status: <span className="font-bold text-emerald-400">{order.paymentInfo?.status || order.paymentStatus || 'CONFIRMED'}</span></p>
              <p>Method: {order.paymentInfo?.method === 'FULL' ? 'Full Online Payment' : 'Advance Payment'}</p>
              <p>Paid Online: <span className="font-bold text-emerald-400">₹{order.pricing?.amountPaid !== undefined ? order.pricing.amountPaid : (order.amountPaid || order.advancePaid || 0)}</span></p>
              <p>Remaining Balance: <span className="font-bold text-amber-300">₹{order.pricing?.remainingBalance !== undefined ? order.pricing.remainingBalance : (order.remainingBalance !== undefined ? order.remainingBalance : (order.remainingCodAmount || 0))}</span></p>
              <p>Total Order Amount: <span className="font-bold text-white">₹{order.totalAmount || order.pricing?.totalAmount || 0}</span></p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
