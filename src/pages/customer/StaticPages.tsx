import React, { useState } from 'react';
import {
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  Truck,
  RotateCcw,
  Sparkles,
  Award,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useStorefront } from '../../contexts/StorefrontContext';
import { apiRequest } from '../../utils/api';

interface PageProps {
  onNavigate: (path: string) => void;
}

export function AboutPage({ onNavigate }: PageProps) {
  const { settings } = useStorefront();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-16 text-left">
      {/* Hero */}
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">
          Heritage & Legacy Since 1994
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#17263D]">
          The Art of Fine Fabric
        </h1>
        <p className="text-xs sm:text-sm text-[#736B5E] leading-relaxed">
          Craftsmanship, Heritage, and Uncompromising Purity in Every Yarn.
        </p>
      </div>

      <div className="relative rounded-2xl overflow-hidden aspect-[16/9] shadow-xl">
        <img
          src="/assets/fabrics/jb_lifestyle.jpg"
          alt="Weaving loom heritage"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#17263D] via-transparent to-transparent opacity-60" />
      </div>

      {/* Philosophy */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12 text-sm text-[#4A4A4A] leading-relaxed">
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-[#17263D]">Subcontinental Prestige</h2>
          <p>
            For generations, the traditional shalwar kameez, kurta pajama, and sherwani have embodied personal dignity, aristocratic poise, and cultural reverence. JUTT BROTHERS was founded with a singular conviction: that unstitched men’s fabrics should remain unadulterated by modern synthetic compromises.
          </p>
          <p>
            We curate genuine mulberry silk for our 8-lb and 10-lb Boski weaves, long-staple Egyptian cotton for summer crispness, and traditional hand-spun Swati wool for winter Khaddar.
          </p>
        </div>

        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-[#17263D]">The 4.5m Bara Arz Standard</h2>
          <p>
            Unlike mass-market fabric suppliers who cut fabric to skimpy 4-meter lengths or narrow 40-inch widths, every single JUTT BROTHERS suit is measured to a generous 4.5 meters in Bara Arz (54-56 inches).
          </p>
          <p>
            This guarantees that master tailors have ample yardage to achieve seamless pleats, regal flares, and structured cuffs without forced compromises.
          </p>
        </div>
      </div>

      {/* Value Pillars */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[#EEE9DF]">
        <div className="p-6 bg-white rounded-xl border border-[#EEE9DF] space-y-2">
          <Award className="w-6 h-6 text-[#B99A63]" />
          <h3 className="font-serif text-base font-bold text-[#17263D]">Artisanal Purity</h3>
          <p className="text-xs text-[#736B5E]">Zero synthetic polyester mixing in our flagship royal collections.</p>
        </div>

        <div className="p-6 bg-white rounded-xl border border-[#EEE9DF] space-y-2">
          <Sparkles className="w-6 h-6 text-[#B99A63]" />
          <h3 className="font-serif text-base font-bold text-[#17263D]">Master Finishes</h3>
          <p className="text-xs text-[#736B5E]">Liquid ammonia and air-jet finishing ensure butter-soft drape.</p>
        </div>

        <div className="p-6 bg-white rounded-xl border border-[#EEE9DF] space-y-2">
          <Truck className="w-6 h-6 text-[#B99A63]" />
          <h3 className="font-serif text-base font-bold text-[#17263D]">Nationwide Legacy</h3>
          <p className="text-xs text-[#736B5E]">Delivered directly to gentlemen across all cities of Pakistan.</p>
        </div>
      </div>
    </div>
  );
}

export function ContactPage({ onNavigate }: PageProps) {
  const { settings } = useStorefront();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-12 text-left">
      <div className="text-center space-y-2 max-w-xl mx-auto">
        <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">
          Customer Concierge
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#17263D]">Contact JUTT BROTHERS</h1>
        <p className="text-xs sm:text-sm text-[#736B5E]">
          Our textile advisors are available daily for fabric inquiries, bespoke cutting, and order assistance.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        {/* Contact Info */}
        <div className="bg-white rounded-2xl border border-[#EEE9DF] p-8 shadow-sm space-y-6">
          <h2 className="font-serif text-xl font-bold text-[#17263D]">Flagship & Concierge</h2>

          <div className="space-y-4 text-xs text-[#736B5E]">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#B99A63] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#17263D] block text-sm">JB Luxury Textile Flagship</strong>
                <span>{settings?.address || 'M.M. Alam Road, Gulberg III, Lahore, Pakistan'}</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#B99A63] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#17263D] block text-sm">Call & WhatsApp Concierge</strong>
                <span>{settings?.phone || '+92 300 8472911'} (9:00 AM – 9:00 PM PST)</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#B99A63] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#17263D] block text-sm">Email Inquiries</strong>
                <span>{settings?.email || 'concierge@juttbrothers.com'}</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#B99A63] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#17263D] block text-sm">Store Hours</strong>
                <span>Monday – Saturday: 11:00 AM – 10:00 PM</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EEE9DF]">
            <a
              href={`https://wa.me/${(settings?.whatsapp || '923008472911').replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="btn-gold text-xs py-3 w-full flex items-center justify-center gap-2"
            >
              <Phone className="w-4 h-4" />
              <span>Chat on WhatsApp Directly</span>
            </a>
          </div>
        </div>

        {/* Message Form */}
        <div className="bg-white rounded-2xl border border-[#EEE9DF] p-8 shadow-sm space-y-5">
          <h2 className="font-serif text-xl font-bold text-[#17263D]">Send a Message</h2>

          {submitted ? (
            <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>Message Received</span>
              </div>
              <p>Thank you! Our concierge will respond to your inquiry within 2 hours.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Asim Jutt"
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. asim@example.com"
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300 1234567"
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
              </div>

              <div>
                <label className="font-semibold text-[#17263D] block mb-1">Message</label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Inquire about bulk orders, wholesale fabric, or custom cutting..."
                  className="w-full p-2.5 bg-[#F8F5EF] border border-[#EEE9DF] rounded-md focus:outline-none focus:border-[#B99A63]"
                />
              </div>

              <button type="submit" className="w-full btn-navy text-xs py-3 font-bold uppercase tracking-wider">
                Send Concierge Inquiry
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function PolicyPage({
  title,
  subtitle,
  content,
}: {
  title: string;
  subtitle: string;
  content: string[];
}) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8 text-left">
      <div className="space-y-1 pb-6 border-b border-[#EEE9DF]">
        <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">
          Official Brand Policy
        </span>
        <h1 className="font-serif text-3xl font-bold text-[#17263D]">{title}</h1>
        <p className="text-xs text-[#736B5E]">{subtitle}</p>
      </div>

      <div className="bg-white rounded-2xl border border-[#EEE9DF] p-8 shadow-sm space-y-4 text-xs sm:text-sm text-[#4A4A4A] leading-relaxed">
        {content.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}
      </div>
    </div>
  );
}
