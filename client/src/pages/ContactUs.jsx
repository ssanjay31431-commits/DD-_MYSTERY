import React, { useState } from 'react';
import { Mail, Phone, MapPin, Send, Instagram } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export const ContactUs = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const { addToast } = useToast();

  const handleSubmit = (e) => {
    e.preventDefault();
    addToast('Thank you! Your message has been sent to DD Mystery Box support team.');
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="text-center max-w-xl mx-auto space-y-2">
        <h1 className="text-3xl font-semibold text-[#111111]">Contact DD Mystery Box</h1>
        <p className="text-neutral-500 text-sm">Have a question or special bulk request? Send us a message or chat on WhatsApp!</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-3xl border border-neutral-200 shadow-[var(--shadow-sm)] space-y-6">
          <h3 className="text-lg font-semibold text-[#111111]">Get in Touch</h3>
          
          <div className="space-y-4 text-xs text-neutral-600">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F5F6F8] border border-neutral-200 text-[#6D7AB2] flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-neutral-400">Email Support</span>
                <span className="font-semibold text-[#111111]">support@ddmysterybox.com</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-neutral-400">WhatsApp / Direct Support</span>
                <a
                  href="https://wa.me/917904279655?text=Hello%20DD%20Mystery%20Box!"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-emerald-700 hover:underline"
                >
                  +91 79042 79655 (Click to Chat)
                </a>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <Instagram className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-neutral-400">Instagram Handle</span>
                <a
                  href="https://www.instagram.com/david_op468/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[#111111] hover:underline"
                >
                  @david_op468
                </a>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-neutral-400">Mystery Workshop</span>
                <span className="font-semibold text-[#111111]">DD Mystery Box HQ, Tech Park Hub, India</span>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-white p-8 rounded-3xl border border-neutral-200 shadow-[var(--shadow-sm)] space-y-4">
          <h3 className="text-lg font-semibold text-[#111111]">Send a Message</h3>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Your Name</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="input px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Your Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Message / Inquiry</label>
            <textarea required rows="4" value={message} onChange={(e) => setMessage(e.target.value)} className="input px-3 py-2 text-xs" />
          </div>
          <button type="submit" className="w-full py-3 btn btn-primary font-semibold text-xs uppercase flex items-center justify-center gap-2">
            <Send className="w-4 h-4" /> Send Message
          </button>
        </form>
      </div>
    </div>
  );
};
