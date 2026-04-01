/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, LabelList, ComposedChart, Line
} from 'recharts';
import { 
  LayoutDashboard, 
  Brain, 
  Landmark, 
  Zap, 
  TrendingUp, 
  Users, 
  ChevronRight,
  Info,
  Settings,
  Activity,
  Target
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Constants & Parameters (from R Code) ---
const N_CUST = 4000;
const SEG_COUNTS = { low: 2001, medium: 1395, high: 604 };
const ADOPT_BASE = { low: 0.062, medium: 0.183, high: 0.358 };
const BETA_D = Math.log(0.5) / 1000;
const REDEEM_BASE = { low: 0.339, medium: 0.514, high: 0.450 };
const VISIT_UPLIFT = 1.06;
const TXN_ANNUAL_BASE = 39628;
const AVG_MARGIN = 0.6364;
const AVG_BILL_BASE = 416;
const BASKET_UPLIFT = 1.04;
const TREASURY_YIELD = 13925.46 / 1136000;
const BREAKAGE_RATE = 0.370;

const getPctEligible = (T: number) => {
  const x = [299, 399, 449, 499];
  const y = [0.22, 0.468, 0.58, 0.67];
  if (T <= x[0]) return y[0];
  if (T >= x[3]) return y[3];
  for (let i = 0; i < 3; i++) {
    if (T >= x[i] && T <= x[i+1]) {
      return y[i] + (y[i+1] - y[i]) * (T - x[i]) / (x[i+1] - x[i]);
    }
  }
  return y[1];
};

// --- Mock Data for Market Overview ---
const monthlyData = [
  { month: 'Jan', revenue: 1250000, txn: 3100 },
  { month: 'Feb', revenue: 1320000, txn: 3250 },
  { month: 'Mar', revenue: 1450000, txn: 3500 },
  { month: 'Apr', revenue: 1580000, txn: 3800 },
  { month: 'May', revenue: 1620000, txn: 3950 },
  { month: 'Jun', revenue: 1410000, txn: 3400 },
  { month: 'Jul', revenue: 1380000, txn: 3350 },
  { month: 'Aug', revenue: 1350000, txn: 3280 },
  { month: 'Sep', revenue: 1280000, txn: 3150 },
  { month: 'Oct', revenue: 1490000, txn: 3600 },
  { month: 'Nov', revenue: 1410000, txn: 3450 },
  { month: 'Dec', revenue: 1650000, txn: 4000 },
];

// --- Sub-Components ---

const KPICard = ({ title, value, icon: Icon, color = "text-slate-900" }: { title: string, value: string, icon: any, color?: string }) => (
  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col">
    <div className="flex items-center justify-between mb-3">
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{title}</span>
      <div className="p-2 bg-slate-50 rounded-lg">
        <Icon className="w-4 h-4 text-slate-500" />
      </div>
    </div>
    <div className={`text-2xl font-black tracking-tight ${color}`}>{value}</div>
  </div>
);

const SidebarItem = ({ id, label, icon: Icon, activeTab, setActiveTab }: { id: string, label: string, icon: any, activeTab: string, setActiveTab: (id: string) => void }) => (
  <button
    onClick={() => setActiveTab(id)}
    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 ${
      activeTab === id 
        ? 'bg-red-600 text-white shadow-lg shadow-red-200' 
        : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
    }`}
  >
    <Icon className={`w-5 h-5 ${activeTab === id ? 'text-white' : 'text-slate-400'}`} />
    <span className="font-bold text-sm">{label}</span>
    {activeTab === id && <motion.div layoutId="active-pill" className="ml-auto w-1.5 h-1.5 bg-white rounded-full" />}
  </button>
);

// --- Dot Plot Component (Canvas for Performance) ---
const DotPlot = ({ adoptersSeg }: { adoptersSeg: { low: number, medium: number, high: number } }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, rect.width, rect.height);

    const dotSize = 3;
    const gap = 1.5;
    const cols = 130;
    const segments = [
      { total: SEG_COUNTS.low, adopted: adoptersSeg.low, label: "Low", yStart: 10 },
      { total: SEG_COUNTS.medium, adopted: adoptersSeg.medium, label: "Med", yStart: 85 },
      { total: SEG_COUNTS.high, adopted: adoptersSeg.high, label: "High", yStart: 160 }
    ];

    segments.forEach((seg) => {
      ctx.fillStyle = "#64748b";
      ctx.font = "bold 10px Inter";
      ctx.fillText(seg.label, 5, seg.yStart + 10);

      for (let i = 0; i < seg.total; i++) {
        const x = (i % cols) * (dotSize + gap) + 40;
        const y = Math.floor(i / cols) * (dotSize + gap) + seg.yStart;
        
        ctx.fillStyle = i < seg.adopted ? "#10b981" : "#e2e8f0";
        ctx.fillRect(x, y, dotSize, dotSize);
      }
    });
  }, [adoptersSeg]);

  return (
    <div className="w-full h-[250px] relative">
      <canvas ref={canvasRef} className="w-full h-full" />
    </div>
  );
};

// --- Main Application ---

export default function App() {
  const [activeTab, setActiveTab] = useState('market');

  // Simulation Inputs
  const [D, setD] = useState(1500);
  const [c, setC] = useState(100);
  const [n, setN] = useState(4);
  const [T, setT] = useState(299);

  // Predictive Inputs
  const [pSeg, setPSeg] = useState('medium');
  const [pVisits, setPVisits] = useState(15);
  const [pBill, setPBill] = useState(450);

  // Simulation Logic
  const sim = useMemo(() => {
    // Adoption
    const lo_new = {
      low: Math.log(ADOPT_BASE.low / (1 - ADOPT_BASE.low)) + BETA_D * (D - 2000),
      medium: Math.log(ADOPT_BASE.medium / (1 - ADOPT_BASE.medium)) + BETA_D * (D - 2000),
      high: Math.log(ADOPT_BASE.high / (1 - ADOPT_BASE.high)) + BETA_D * (D - 2000)
    };

    const adopt_rates = {
      low: Math.max(0.01, Math.min(0.95, 1 / (1 + Math.exp(-lo_new.low)))),
      medium: Math.max(0.01, Math.min(0.95, 1 / (1 + Math.exp(-lo_new.medium)))),
      high: Math.max(0.01, Math.min(0.95, 1 / (1 + Math.exp(-lo_new.high))))
    };

    const n_adopters_seg = {
      low: Math.round(SEG_COUNTS.low * adopt_rates.low),
      medium: Math.round(SEG_COUNTS.medium * adopt_rates.medium),
      high: Math.round(SEG_COUNTS.high * adopt_rates.high)
    };

    const n_adopters = n_adopters_seg.low + n_adopters_seg.medium + n_adopters_seg.high;

    // Financials
    const total_deposits = n_adopters * D;
    const treasury_benefit = total_deposits * TREASURY_YIELD;

    const adopter_frac = n_adopters / N_CUST;
    const total_visits = TXN_ANNUAL_BASE * ((1 - adopter_frac) * 1.0 + adopter_frac * VISIT_UPLIFT);

    const pct_elig = getPctEligible(T);
    const wallet_visits = total_visits * adopter_frac * VISIT_UPLIFT;
    const eligible_wallet = wallet_visits * pct_elig;

    const avg_redeem = (
      REDEEM_BASE.low * n_adopters_seg.low + 
      REDEEM_BASE.medium * n_adopters_seg.medium + 
      REDEEM_BASE.high * n_adopters_seg.high
    ) / n_adopters;

    const coupons_redeemed = Math.min(eligible_wallet * avg_redeem, n_adopters * n);
    const coupon_cost = coupons_redeemed * c;

    const total_issued = n_adopters * n * c;
    const breakage = (total_issued - coupon_cost) * BREAKAGE_RATE;

    const avg_bill = AVG_BILL_BASE * BASKET_UPLIFT;
    const gross_revenue = total_visits * avg_bill;
    const gross_profit = gross_revenue * AVG_MARGIN;

    const net_promo_cost = coupon_cost - breakage - treasury_benefit;
    const net_profit = gross_profit - net_promo_cost;

    return {
      adopters: n_adopters,
      adoptersSeg: n_adopters_seg,
      coupon_cost,
      breakage,
      net_profit,
      gross_profit,
      net_promo_cost
    };
  }, [D, n, c, T]);

  // Predictive Logic
  const prediction = useMemo(() => {
    const bases: Record<string, number> = { low: 5, medium: 16, high: 35 };
    let prob = bases[pSeg] + (pVisits * 0.4) - (pBill * 0.01);
    return Math.min(Math.max(prob, 1), 99).toFixed(1);
  }, [pSeg, pVisits, pBill]);

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB', maximumFractionDigits: 0 }).format(val);

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-72 bg-white border-r border-slate-200 flex flex-col p-8 z-10">
        <div className="flex items-center space-x-3 mb-12">
          <div className="w-10 h-10 bg-red-600 rounded-2xl flex items-center justify-center shadow-lg shadow-red-200">
            <Zap className="text-white w-6 h-6 fill-current" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tighter text-slate-900 leading-none">PROMO HUB</h1>
            <p className="text-[10px] font-bold text-slate-400 tracking-widest mt-1">SWENSEN'S ANALYTICS</p>
          </div>
        </div>
        
        <nav className="flex-1 space-y-3">
          <SidebarItem id="market" label="Market Overview" icon={LayoutDashboard} activeTab={activeTab} setActiveTab={setActiveTab} />
          <SidebarItem id="predictive" label="Predictive Insights" icon={Brain} activeTab={activeTab} setActiveTab={setActiveTab} />
          <SidebarItem id="simulator" label="Promotion Simulator" icon={Activity} activeTab={activeTab} setActiveTab={setActiveTab} />
        </nav>

        <div className="mt-auto p-5 bg-slate-900 rounded-3xl text-white shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">System Status</p>
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          </div>
          <p className="text-sm font-bold">Live Simulation</p>
          <p className="text-[10px] text-slate-400 mt-1">Engine v2.4.1 Active</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-10 relative">
        <header className="flex justify-between items-end mb-10">
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <div className="w-1 h-4 bg-red-600 rounded-full" />
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em]">Operational Intelligence</p>
            </div>
            <h2 className="text-4xl font-black text-slate-900 tracking-tight">
              {activeTab === 'market' && 'Market Performance'}
              {activeTab === 'predictive' && 'Adoption Forecaster'}
              {activeTab === 'simulator' && 'Promotion Simulator'}
            </h2>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-right">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Last Updated</p>
              <p className="text-xs font-bold text-slate-700">31 Mar 2026, 11:59</p>
            </div>
            <button className="p-3 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm">
              <Settings className="w-5 h-5 text-slate-400" />
            </button>
          </div>
        </header>

        <AnimatePresence mode="wait">
          {/* Tab Content: Market Overview */}
          {activeTab === 'market' && (
            <motion.div 
              key="market"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <KPICard title="Total Revenue" value="16.38M THB" icon={TrendingUp} color="text-red-600" />
                <KPICard title="Total Transactions" value="39,628" icon={Users} />
                <KPICard title="Avg Basket Size" value="416 THB" icon={Target} />
                <KPICard title="Active Adopters" value="1,248" icon={Brain} color="text-emerald-600" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-8">
                    <h3 className="text-lg font-black tracking-tight">Monthly Revenue Trends</h3>
                    <div className="flex items-center space-x-4">
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-red-600 rounded-full" />
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Revenue</span>
                      </div>
                    </div>
                  </div>
                  <div className="h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={monthlyData}>
                        <defs>
                          <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#E63946" stopOpacity={0.1}/>
                            <stop offset="95%" stopColor="#E63946" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 700}} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 700}} tickFormatter={(v) => `${v/1000}k`} />
                        <Tooltip 
                          contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '15px' }}
                          itemStyle={{ fontWeight: 800, fontSize: '12px' }}
                        />
                        <Area type="monotone" dataKey="revenue" stroke="#E63946" strokeWidth={4} fillOpacity={1} fill="url(#colorRev)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                  <h3 className="text-lg font-black tracking-tight mb-8">Transaction Volume</h3>
                  <div className="h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 700}} />
                        <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 700}} />
                        <Tooltip 
                          contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                        />
                        <Bar dataKey="txn" fill="#1e293b" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Tab Content: Predictive Insights */}
          {activeTab === 'predictive' && (
            <motion.div 
              key="predictive"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-8"
            >
              <div className="bg-white p-10 rounded-3xl border border-slate-200 shadow-sm space-y-10">
                <h3 className="text-xl font-black tracking-tight">Profile Parameters</h3>
                
                <div className="space-y-3">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Customer Segment</label>
                  <select 
                    value={pSeg} 
                    onChange={(e) => setPSeg(e.target.value)}
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-red-100 outline-none font-bold text-slate-700 appearance-none"
                  >
                    <option value="low">Low Spending</option>
                    <option value="medium">Medium Spending</option>
                    <option value="high">High Spending</option>
                  </select>
                </div>

                <div className="space-y-6">
                  <div className="flex justify-between items-end">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Annual Visits</label>
                    <span className="text-2xl font-black text-red-600">{pVisits}</span>
                  </div>
                  <input 
                    type="range" min="1" max="100" value={pVisits} 
                    onChange={(e) => setPVisits(parseInt(e.target.value))}
                    className="w-full h-2 bg-slate-100 rounded-full appearance-none cursor-pointer accent-red-600"
                  />
                </div>

                <div className="space-y-6">
                  <div className="flex justify-between items-end">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Mean Bill (THB)</label>
                    <span className="text-2xl font-black text-red-600">{pBill}</span>
                  </div>
                  <input 
                    type="range" min="100" max="1500" value={pBill} 
                    onChange={(e) => setPBill(parseInt(e.target.value))}
                    className="w-full h-2 bg-slate-100 rounded-full appearance-none cursor-pointer accent-red-600"
                  />
                </div>
              </div>

              <div className="lg:col-span-2 bg-white p-10 rounded-3xl border border-slate-200 shadow-sm flex flex-col items-center justify-center text-center relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-red-600 opacity-10" />
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.4em] mb-6">Adoption Probability</h3>
                <div className="relative">
                  <motion.span 
                    key={prediction}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-[160px] leading-none font-black text-red-600 tracking-tighter"
                  >
                    {prediction}%
                  </motion.span>
                  <div className="absolute -bottom-8 left-0 right-0 h-3 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${prediction}%` }}
                      transition={{ duration: 1, ease: "easeOut" }}
                      className="h-full bg-red-600" 
                    />
                  </div>
                </div>
                <p className="mt-20 text-slate-500 max-w-md font-medium leading-relaxed">
                  Calculated likelihood of this specific profile adopting the digital wallet based on historical spending behaviors and segment-specific conversion factors.
                </p>
              </div>
            </motion.div>
          )}

          {/* Tab Content: Promotion Simulator */}
          {activeTab === 'simulator' && (
            <motion.div 
              key="simulator"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <KPICard title="Adopters" value={new Intl.NumberFormat().format(sim.adopters)} icon={Users} color="text-slate-900" />
                <KPICard title="Coupon Cost" value={formatCurrency(sim.coupon_cost)} icon={Zap} color="text-red-600" />
                <KPICard title="Breakage" value={formatCurrency(sim.breakage)} icon={Landmark} color="text-amber-600" />
                <KPICard title="Net Profit" value={formatCurrency(sim.net_profit)} icon={TrendingUp} color="text-emerald-600" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-8">
                  <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest">Customer Base (Colored by Adoption)</h3>
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-2">
                          <div className="w-3 h-3 bg-emerald-500 rounded-sm" />
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Adopted</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-3 h-3 bg-slate-200 rounded-sm" />
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Non-Adopted</span>
                        </div>
                      </div>
                    </div>
                    <DotPlot adoptersSeg={sim.adoptersSeg} />
                  </div>

                  <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-8">Financial Impact Analysis</h3>
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart layout="vertical" data={[
                          { name: 'Promo Cost (Net)', value: sim.net_promo_cost, fill: '#fda4af' },
                          { name: 'Gross Profit', value: sim.gross_profit, fill: '#1e293b' },
                          { name: 'Final Net Profit', value: sim.net_profit, fill: '#10b981' }
                        ]} margin={{ left: 40, right: 60 }}>
                          <XAxis type="number" hide />
                          <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontWeight: 700, fontSize: 10, fill: '#64748b' }} />
                          <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={30}>
                            <LabelList dataKey="value" position="right" formatter={(v: number) => formatCurrency(v)} style={{ fontWeight: 800, fontSize: 12, fill: '#1e293b' }} />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-10 rounded-3xl border border-slate-200 shadow-sm space-y-10">
                  <h3 className="text-xl font-black tracking-tight">Strategy Controls</h3>
                  
                  <div className="space-y-6">
                    <div className="flex justify-between items-end">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Deposit (D)</label>
                      <span className="text-xl font-black text-red-600">{D}</span>
                    </div>
                    <input 
                      type="range" min="1000" max="3000" step="250" value={D} 
                      onChange={(e) => setD(parseInt(e.target.value))}
                      className="w-full h-2 bg-slate-100 rounded-full appearance-none cursor-pointer accent-red-600"
                    />
                  </div>

                  <div className="space-y-6">
                    <div className="flex justify-between items-end">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Val per Coupon (c)</label>
                      <span className="text-xl font-black text-red-600">{c}</span>
                    </div>
                    <input 
                      type="range" min="25" max="200" step="25" value={c} 
                      onChange={(e) => setC(parseInt(e.target.value))}
                      className="w-full h-2 bg-slate-100 rounded-full appearance-none cursor-pointer accent-red-600"
                    />
                  </div>

                  <div className="space-y-6">
                    <div className="flex justify-between items-end">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Coupons (n)</label>
                      <span className="text-xl font-black text-red-600">{n}</span>
                    </div>
                    <input 
                      type="range" min="1" max="8" step="1" value={n} 
                      onChange={(e) => setN(parseInt(e.target.value))}
                      className="w-full h-2 bg-slate-100 rounded-full appearance-none cursor-pointer accent-red-600"
                    />
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Threshold (T)</label>
                    <select 
                      value={T} 
                      onChange={(e) => setT(parseInt(e.target.value))}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-red-100 outline-none font-bold text-slate-700 appearance-none"
                    >
                      <option value="299">299 THB</option>
                      <option value="399">399 THB</option>
                      <option value="449">449 THB</option>
                      <option value="499">499 THB</option>
                    </select>
                  </div>

                  <div className="pt-8 border-t border-slate-100">
                    <button className="w-full py-5 bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl transition-all shadow-xl shadow-red-200 active:scale-95">
                      DEPLOY STRATEGY
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
