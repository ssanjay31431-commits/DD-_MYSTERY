import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Search, Package, Calendar, MapPin, Sparkles } from 'lucide-react';
import API from '../services/api';
import { OrderTimeline } from '../components/order/OrderTimeline';
import { EmptyState } from '../components/common/EmptyState';

export const TrackOrder = () => {
  const { orderId: urlOrderId } = useParams();
  const [orderIdInput, setOrderIdInput] = useState(urlOrderId || '');
  const [trackingData, setTrackingData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const fetchTracking = async (idToSearch) => {
    if (!idToSearch) return;
    setLoading(true);
    setSearched(true);
    try {
      const { data } = await API.get(`/orders/tracking/${idToSearch}`);
      setTrackingData(data);
    } catch (err) {
      console.error(err);
      setTrackingData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (urlOrderId) {
      fetchTracking(urlOrderId);
    }
  }, [urlOrderId]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!orderIdInput) return;
    fetchTracking(orderIdInput.trim());
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      
      {/* Header Banner */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="eyebrow inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5F6F8] border border-neutral-200">
          <Sparkles className="w-3.5 h-3.5 text-[#6D7AB2]" /> Real-time Tracking
        </span>
        <h1 className="text-3xl font-semibold text-[#111111]">Track Your Mystery Box</h1>
        <p className="text-neutral-500 text-sm">
          Enter your Order ID (e.g. DDMB-2026-00001) to view real-time preparation and shipping progress.
        </p>
      </div>

      {/* Search Input */}
      <form onSubmit={handleSearch} className="max-w-md mx-auto flex gap-2">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-neutral-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Enter Order ID (DDMB-2026-XXXXX)"
            value={orderIdInput}
            onChange={(e) => setOrderIdInput(e.target.value)}
            className="input pl-12 pr-4 py-3 rounded-full text-sm"
          />
        </div>
        <button
          type="submit"
          className="btn btn-primary px-6 py-3 text-xs uppercase"
        >
          Track
        </button>
      </form>

      {/* Tracking Results */}
      {loading ? (
        <div className="text-center py-12 text-neutral-500">Fetching order tracking information...</div>
      ) : searched && !trackingData ? (
        <EmptyState
          title="Order Not Found"
          description="We couldn't find an order matching that ID. Please verify your order reference number."
          icon={Package}
        />
      ) : trackingData ? (
        <div className="bg-white p-8 rounded-3xl border border-neutral-200 shadow-[var(--shadow-sm)] space-y-8">
          
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-neutral-200">
            <div>
              <span className="text-xs font-semibold text-neutral-500 uppercase">Tracking Order Reference</span>
              <h2 className="text-2xl font-semibold text-[#111111]">{trackingData.orderId}</h2>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-xs font-semibold text-neutral-500 uppercase block">Current Status</span>
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-xs uppercase border border-emerald-200 mt-0.5">
                {trackingData.currentStatus}
              </span>
            </div>
          </div>

          {/* Timeline Component */}
          <OrderTimeline currentStatus={trackingData.currentStatus} trackingHistory={trackingData.trackingHistory} />

          {/* Delivery & Items Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-neutral-200">
            <div>
              <h4 className="font-semibold text-[#111111] text-sm flex items-center gap-2 mb-2">
                <MapPin className="w-4 h-4 text-[#6D7AB2]" /> Delivery Address
              </h4>
              <p className="text-xs text-neutral-600 leading-relaxed">
                <strong className="text-[#111111]">{trackingData.deliveryAddressSnapshot?.fullName}</strong><br />
                {[
                  trackingData.deliveryAddressSnapshot?.houseNo,
                  trackingData.deliveryAddressSnapshot?.street,
                  trackingData.deliveryAddressSnapshot?.area,
                  trackingData.deliveryAddressSnapshot?.landmark ? `(Landmark: ${trackingData.deliveryAddressSnapshot.landmark})` : ''
                ].filter(Boolean).join(', ')}<br />
                {trackingData.deliveryAddressSnapshot?.city}, {trackingData.deliveryAddressSnapshot?.state} - {trackingData.deliveryAddressSnapshot?.pincode}
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-[#111111] text-sm flex items-center gap-2 mb-2">
                <Calendar className="w-4 h-4 text-[#B03A6C]" /> Expected Delivery
              </h4>
              <p className="text-sm font-bold text-emerald-700">
                {trackingData.expectedDeliveryDate ? new Date(trackingData.expectedDeliveryDate).toLocaleDateString('en-IN', { weekday: 'long', month: 'short', day: 'numeric' }) : '3-5 Business Days'}
              </p>
            </div>
          </div>

          {Array.isArray(trackingData.items) && trackingData.items.length > 0 && (
            <div className="pt-6 border-t border-neutral-200 space-y-3">
              <h4 className="font-semibold text-[#111111] text-sm flex items-center gap-2">
                <Package className="w-4 h-4 text-[#B03A6C]" /> Ordered Items
              </h4>
              <div className="space-y-3">
                {trackingData.items.map((item, idx) => {
                  const cust = item.customizationSnapshot || {};
                  const imgSrc = item.variant?.image || item.productSnapshot?.image || '/favicon.svg';
                  return (
                    <div key={idx} className="p-3.5 rounded-2xl bg-[#FFF7FA] border border-[#F3BFD1] flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <img src={imgSrc} alt="" className="w-16 h-16 rounded-xl object-contain bg-white border border-[#F3BFD1] p-1 shrink-0" />
                        <div className="min-w-0 space-y-1">
                          <p className="font-semibold text-[#111111] text-sm truncate">{item.productSnapshot?.name || 'DDMarket Order'}</p>
                          <div className="flex flex-wrap gap-1.5 text-xs">
                            {cust.selectedColor && <span className="px-2 py-0.5 rounded-full bg-[#111111] text-white font-semibold">Colour: {cust.selectedColor}</span>}
                            {cust.selectedSize && <span className="px-2 py-0.5 rounded-full bg-pink-100 text-[#B03A6C] font-semibold">Size: {cust.selectedSize}</span>}
                            <span className="text-neutral-600 font-medium">Qty: {item.quantity || 1}</span>
                          </div>
                        </div>
                      </div>
                      <span className="font-bold text-[#111111] text-sm shrink-0">
                        ₹{(item.unitPrice || item.productSnapshot?.price || 0) * (item.quantity || 1)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      ) : null}

    </div>
  );
};
