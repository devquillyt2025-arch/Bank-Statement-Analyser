function computeForecastingAnalytics(txns, debits, credits, catMap) {
  const metrics = [];
  const msDay = 24 * 60 * 60 * 1000;
  const pushM = (title, val, desc, icon = '🔮', type = 'info') => {
    metrics.push({ title, val, desc, icon, type });
  };
  const fmtAmt = v => `₹${Math.round(v).toLocaleString('en-IN')}`;
  
  // Create Monthly Buckets
  const monthlyD = {};
  const monthlyC = {};
  const catMonthly = {}; // { category: { 'YYYY-MM': amount } }
  
  debits.forEach(t => {
    if(!t.dateObj) return;
    const yyyymm = t.dateObj.getFullYear() + '-' + String(t.dateObj.getMonth() + 1).padStart(2, '0');
    monthlyD[yyyymm] = (monthlyD[yyyymm] || 0) + t.amount;
    
    if(!catMonthly[t.category]) catMonthly[t.category] = {};
    catMonthly[t.category][yyyymm] = (catMonthly[t.category][yyyymm] || 0) + t.amount;
  });
  
  credits.forEach(t => {
    if(!t.dateObj) return;
    const yyyymm = t.dateObj.getFullYear() + '-' + String(t.dateObj.getMonth() + 1).padStart(2, '0');
    monthlyC[yyyymm] = (monthlyC[yyyymm] || 0) + t.amount;
  });
  
  const sortedMonths = Object.keys(monthlyD).sort();
  
  if (sortedMonths.length >= 2) {
    const M1 = monthlyD[sortedMonths[sortedMonths.length - 1]] || 0;
    const M2 = monthlyD[sortedMonths[sortedMonths.length - 2]] || 0;
    const M3 = sortedMonths.length >= 3 ? (monthlyD[sortedMonths[sortedMonths.length - 3]] || 0) : M2;
    
    // 1. Next Month Spend Prediction (WMA)
    const wmaSpend = ((M1 * 3) + (M2 * 2) + (M3 * 1)) / 6;
    
    // Variance/Confidence for Spend
    const meanSpend = (M1 + M2 + M3) / 3;
    const varSpend = (Math.pow(M1-meanSpend, 2) + Math.pow(M2-meanSpend, 2) + Math.pow(M3-meanSpend, 2)) / 3;
    const stdDevSpend = Math.sqrt(varSpend);
    const confSpend = meanSpend > 0 ? Math.max(0, 100 - (stdDevSpend / meanSpend * 100)) : 0;
    
    pushM('Next Month Projection', fmtAmt(wmaSpend), `${Math.round(confSpend)}% confidence based on WMA`, '📈');
    
    // 2. Category Spend Prediction (Top 3 volatile vs fixed)
    let totalBudgetForecast = 0;
    Object.keys(catMonthly).forEach(cat => {
      const cM1 = catMonthly[cat][sortedMonths[sortedMonths.length - 1]] || 0;
      const cM2 = catMonthly[cat][sortedMonths[sortedMonths.length - 2]] || 0;
      const cM3 = sortedMonths.length >= 3 ? (catMonthly[cat][sortedMonths[sortedMonths.length - 3]] || 0) : cM2;
      const wmaCat = ((cM1 * 3) + (cM2 * 2) + (cM3 * 1)) / 6;
      totalBudgetForecast += wmaCat;
    });
    
    // 3. Monthly Budget Forecast (with 5% buffer)
    const safeBudget = totalBudgetForecast * 1.05;
    pushM('Suggested Budget', fmtAmt(safeBudget), 'Statistical safe limit (+5% buffer)', '🎯');
    
    // 4. Future Cash Balance Projection (Income WMA - Spend WMA)
    const C1 = monthlyC[sortedMonths[sortedMonths.length - 1]] || 0;
    const C2 = monthlyC[sortedMonths[sortedMonths.length - 2]] || 0;
    const C3 = sortedMonths.length >= 3 ? (monthlyC[sortedMonths[sortedMonths.length - 3]] || 0) : C2;
    const wmaIncome = ((C1 * 3) + (C2 * 2) + (C3 * 1)) / 6;
    
    const projectedNetFlow = wmaIncome - wmaSpend;
    pushM('Projected 30d Cash Flow', (projectedNetFlow > 0 ? '+' : '') + fmtAmt(projectedNetFlow), 'Income SMA vs Spend WMA', '💵', projectedNetFlow > 0 ? 'good' : 'warning');
    
  } else {
    pushM('Need More Data', 'Insufficient History', 'Upload 2+ months of data for forecasting', '⚠️', 'danger');
  }
  
  // 5. Recurring Payment Forecast
  const amtGroups = {};
  debits.forEach(t => {
    if(!t.dateObj) return;
    const key = t.name + '|' + t.amount;
    if(!amtGroups[key]) amtGroups[key] = [];
    amtGroups[key].push(t.dateObj);
  });
  
  let nextRecurringTotal = 0;
  let upcomingHits = 0;
  const now = new Date(); 
  let latestTxn = 0;
  debits.forEach(t => { if(t.dateObj && t.dateObj > latestTxn) latestTxn = t.dateObj; });
  if (latestTxn === 0) latestTxn = now;
  
  Object.keys(amtGroups).forEach(k => {
    const dates = amtGroups[k].sort((a,b) => a-b);
    if(dates.length >= 2) {
      const diffs = [];
      for(let i=1; i<dates.length; i++) {
        diffs.push((dates[i] - dates[i-1]) / msDay);
      }
      // Simple median
      diffs.sort((a,b) => a-b);
      const median = diffs[Math.floor(diffs.length/2)];
      
      if(median > 25 && median < 35) {
        // It's monthly recurring
        const lastDate = dates[dates.length-1];
        const nextDate = new Date(lastDate.getTime() + (median * msDay));
        // Check if nextDate is within 30 days of latestTxn
        if ((nextDate - latestTxn) / msDay <= 30 && (nextDate - latestTxn) / msDay > -5) {
           upcomingHits++;
           nextRecurringTotal += Number(k.split('|')[1]);
        }
      }
    }
  });
  if (upcomingHits > 0) {
    pushM('Upcoming Fixed Bills', fmtAmt(nextRecurringTotal), `${upcomingHits} auto-debits expected in next 30d`, '🗓️');
  }

  // Render to DOM
  const container = document.getElementById('forecastingGrid');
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
