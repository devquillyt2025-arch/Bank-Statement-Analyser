function computeMerchantAnalytics(txns, debits, credits, catMap, venMap, dayMap, d0, d1) {
  const metrics = [];
  const msDay = 24 * 60 * 60 * 1000;
  
  const pushM = (title, val, desc, icon = '🏪', type = 'info') => {
    metrics.push({ title, val, desc, icon, type });
  };
  
  const fmtAmt = v => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  const fmtPct = v => `${v.toFixed(1)}%`;
  
  const totalD = debits.reduce((s, t) => s + t.amount, 0);
  
  // 1. Most Used Merchant
  const mostUsed = Object.values(venMap).sort((a,b) => b.count - a.count)[0];
  if (mostUsed) pushM('Most Frequented', mostUsed.name, `${mostUsed.count} visits`, '🔁');
  
  // 2. Most Expensive Merchant
  const mostExp = Object.values(venMap).sort((a,b) => b.total - a.total)[0];
  if (mostExp) pushM('Top Spender', mostExp.name, `${fmtAmt(mostExp.total)} total`, '💸');
  
  // 3. Merchant Dependency Score
  const maxSpend = mostExp ? mostExp.total : 0;
  const depScore = totalD > 0 ? (maxSpend / totalD) * 100 : 0;
  pushM('Merchant Dependency', fmtPct(depScore), 'Max % to a single vendor', '⚖️');
  
  // Create Monthly Buckets
  const merchantMonths = {};
  const globalMonths = new Set();
  debits.forEach(t => {
    if(!t.dateObj) return;
    const yyyymm = t.dateObj.getFullYear() + '-' + String(t.dateObj.getMonth() + 1).padStart(2, '0');
    globalMonths.add(yyyymm);
    if (!merchantMonths[t.name]) merchantMonths[t.name] = { total: 0, months: new Set(), monthlySpend: {} };
    merchantMonths[t.name].total += t.amount;
    merchantMonths[t.name].months.add(yyyymm);
    merchantMonths[t.name].monthlySpend[yyyymm] = (merchantMonths[t.name].monthlySpend[yyyymm] || 0) + t.amount;
  });
  
  const totalMonthsCount = globalMonths.size || 1;
  
  // 4. Merchant Loyalty Score
  // Find highest loyalty among top 10 merchants
  const top10 = Object.values(venMap).sort((a,b)=>b.total - a.total).slice(0, 10);
  let bestLoyal = null;
  let bestLoyalScore = 0;
  top10.forEach(v => {
    const mm = merchantMonths[v.name];
    if(mm) {
      const score = mm.months.size / totalMonthsCount;
      if (score > bestLoyalScore) { bestLoyalScore = score; bestLoyal = v.name; }
    }
  });
  if (bestLoyal) pushM('Most Loyal To', bestLoyal, `Visits in ${fmtPct(bestLoyalScore * 100)} of months`, '❤️');
  
  // 5. Merchant Concentration Index
  let hhi = 0;
  Object.values(venMap).forEach(v => {
    const share = (v.total / totalD) * 100;
    hhi += share * share;
  });
  pushM('Concentration Index', Math.round(hhi), 'Market dominance indicator', '🎯');
  
  // Sort global months
  const sortedMonths = Array.from(globalMonths).sort();
  const currentMonth = sortedMonths.length > 0 ? sortedMonths[sortedMonths.length - 1] : null;
  const prevMonth = sortedMonths.length > 1 ? sortedMonths[sortedMonths.length - 2] : null;
  
  if (currentMonth && prevMonth) {
    // 6. Merchant Growth
    let topGrowth = null;
    let topGrowthVal = -999;
    Object.keys(merchantMonths).forEach(m => {
      const p = merchantMonths[m].monthlySpend[prevMonth] || 0;
      const c = merchantMonths[m].monthlySpend[currentMonth] || 0;
      if (p > 500 && c > p) { // min threshold
        const g = ((c - p) / p) * 100;
        if (g > topGrowthVal) { topGrowthVal = g; topGrowth = m; }
      }
    });
    if (topGrowth) pushM('Fastest Growing', topGrowth, `+${fmtPct(topGrowthVal)} vs last mo.`, '🚀');
    
    // Calculate sets for Retention, New, Inactive
    const currMerchants = new Set();
    const prevMerchants = new Set();
    const allPriorMerchants = new Set();
    
    debits.forEach(t => {
      if(!t.dateObj) return;
      const m = t.dateObj.getFullYear() + '-' + String(t.dateObj.getMonth() + 1).padStart(2, '0');
      if (m === currentMonth) currMerchants.add(t.name);
      if (m === prevMonth) prevMerchants.add(t.name);
      if (m !== currentMonth) allPriorMerchants.add(t.name);
    });
    
    // 7. Merchant Retention
    let retained = 0;
    prevMerchants.forEach(m => { if (currMerchants.has(m)) retained++; });
    const retentionPct = prevMerchants.size > 0 ? (retained / prevMerchants.size) * 100 : 0;
    pushM('Vendor Stickiness', fmtPct(retentionPct), 'Merchants reused this month', '🧲');
    
    // 8. New Merchants
    let newM = 0;
    currMerchants.forEach(m => { if (!allPriorMerchants.has(m)) newM++; });
    pushM('New Discoveries', newM, 'First-time vendors this month', '✨');
    
    // 9. Inactive Merchants (Churn)
    let churned = 0;
    prevMerchants.forEach(m => { if (!currMerchants.has(m)) churned++; });
    pushM('Dropped Services', churned, 'Vendors from last month not used', '🛑');
  }

  // Render to DOM
  const container = document.getElementById('merchantAnalyticsGrid');
  if(container) {
    container.innerHTML = metrics.map(m => {
      const valColor = m.type === 'good' ? 'var(--green)' : m.type === 'warning' ? 'var(--amber)' : m.type === 'danger' ? 'var(--red)' : 'var(--accent)';
      return `
      <div class="insight ${m.type} fade-in" style="border:1px solid rgba(255,255,255,0.05); background:rgba(0,0,0,0.2); padding: 1.2rem; border-radius: 12px;">
        <div class="ins-icon" style="background:rgba(255,255,255,0.05); font-size: 20px; display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:8px; margin-bottom:12px;">${m.icon}</div>
        <div class="ins-title" style="font-size:12px; color:var(--t2); margin-bottom:4px; font-weight: 500;">${m.title}</div>
        <div style="font-size:18px; font-weight:700; color:${valColor}; font-family:'JetBrains Mono',monospace; margin-bottom:6px;">${m.val}</div>
        <div class="ins-body" style="font-size:11px; opacity:0.7; color:var(--t3); line-height: 1.4;">${m.desc}</div>
      </div>
      `;
    }).join('');
  }
}
