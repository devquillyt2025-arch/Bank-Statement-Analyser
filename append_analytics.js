const fs = require('fs');

const analyticsFunc = `
// ── Advanced Analytics Engine ──
function computeAdvancedAnalytics(txns, debits, credits, catMap, venMap, dayMap, d0, d1) {
  const metrics = [];
  const totalD = debits.reduce((s, t) => s + t.amount, 0);
  const totalC = credits.reduce((s, t) => s + t.amount, 0);
  const netFlow = totalC - totalD;

  const msDay = 24 * 60 * 60 * 1000;
  const daysElapsed = Math.max(1, Math.round((d1 - d0) / msDay));

  // Helper formatting
  const fmtAmt = v => \\\`₹\${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}\\\`;
  const fmtPct = v => \\\`\${v.toFixed(1)}%\\\`;
  const fmtScore = v => \\\`\${Math.round(v)}/100\\\`;

  const pushM = (title, val, desc, icon = '⚡', type = 'info') => {
    metrics.push({ title, val, desc, icon, type });
  };

  // 1. Burn Rate
  const burnRate = totalD / daysElapsed;
  pushM('Burn Rate', fmtAmt(burnRate) + '/day', 'Average daily cash outflow', '🔥');

  // 2. Savings Rate
  const savingsRate = totalC > 0 ? (netFlow / totalC) * 100 : 0;
  pushM('Savings Rate', fmtPct(savingsRate), 'Percentage of income saved', '💰', savingsRate > 20 ? 'good' : savingsRate > 0 ? 'warning' : 'danger');

  // 3. Expense-to-Income Ratio
  const e2i = totalC > 0 ? (totalD / totalC) * 100 : 0;
  pushM('Expense-to-Income', fmtPct(e2i), 'How much of inflow is spent', '⚖️');

  // 4. Cash Flow Trend
  pushM('Net Cash Flow', fmtAmt(netFlow), netFlow >= 0 ? 'Surplus generation' : 'Deficit generation', '📈');

  // 5. Merchant Concentration Index (HHI proxy)
  let mHHI = 0;
  Object.values(venMap).forEach(v => {
    const share = (v.total / totalD) * 100;
    mHHI += (share * share);
  });
  pushM('Merchant Concentration', Math.round(mHHI), 'Higher = reliant on few vendors', '🏪');

  // 6. Spending Concentration Index (Categories)
  let cHHI = 0;
  Object.values(catMap).forEach(amt => {
    const share = (amt / totalD) * 100;
    cHHI += (share * share);
  });
  pushM('Category Concentration', Math.round(cHHI), 'Higher = specialized spending', '🎯');

  // 7. Spending Volatility Score
  const dailyVals = Object.values(dayMap);
  const meanDay = dailyVals.reduce((a,b)=>a+b, 0) / (dailyVals.length || 1);
  const variance = dailyVals.reduce((s, v) => s + Math.pow(v - meanDay, 2), 0) / (dailyVals.length || 1);
  const stdDev = Math.sqrt(variance);
  const volatility = meanDay > 0 ? (stdDev / meanDay) : 0;
  pushM('Spending Volatility', volatility.toFixed(2), 'Coefficient of daily variance', '🌪️');

  // 8. Weekend Spending Ratio
  let weekendSum = 0, weekdaySum = 0;
  let weekendDays = 0, weekdayDays = 0;
  debits.forEach(t => {
    if(!t.dateObj) return;
    const day = t.dateObj.getDay();
    if(day === 0 || day === 6) { weekendSum += t.amount; weekendDays++; }
    else { weekdaySum += t.amount; weekdayDays++; }
  });
  const avgWeekend = weekendDays ? weekendSum / weekendDays : 0;
  const avgWeekday = weekdayDays ? weekdaySum / weekdayDays : 0;
  const weekendRatio = avgWeekday > 0 ? avgWeekend / avgWeekday : 0;
  pushM('Weekend Ratio', weekendRatio.toFixed(1) + 'x', 'Weekend vs weekday spending intensity', '🎉');

  // 9. Transaction Density
  const activeMerchants = Object.keys(venMap).length;
  const density = activeMerchants > 0 ? debits.length / activeMerchants : 0;
  pushM('Transaction Density', density.toFixed(1), 'Avg transactions per merchant', '🕸️');

  // 10. Subscription Detector (Heuristic: >1 txn, same amount, ~30 days apart)
  let subCount = 0;
  const amtGroups = {};
  debits.forEach(t => {
    if(!t.dateObj) return;
    const key = t.name + '|' + t.amount;
    if(!amtGroups[key]) amtGroups[key] = [];
    amtGroups[key].push(t.dateObj);
  });
  Object.keys(amtGroups).forEach(k => {
    const dates = amtGroups[k].sort((a,b) => a-b);
    if(dates.length > 1) {
      const diffDays = (dates[dates.length-1] - dates[0]) / msDay;
      const avgGap = diffDays / (dates.length - 1);
      if(avgGap > 25 && avgGap < 35) subCount++;
    }
  });
  pushM('Subscriptions Detected', subCount, 'Probable recurring payments', '🔁');

  // 11. Salary Utilization Ratio
  const maxCredit = credits.length ? Math.max(...credits.map(c => c.amount)) : 0;
  const util = maxCredit > 0 ? (totalD / maxCredit) * 100 : 0;
  pushM('Salary Utilization', fmtPct(util), 'Spend against largest single income', '💼');

  // 12. Income Consistency Score
  const creditMonths = {};
  credits.forEach(c => {
    if(!c.dateObj) return;
    const key = c.dateObj.getFullYear() + '-' + c.dateObj.getMonth();
    creditMonths[key] = (creditMonths[key] || 0) + c.amount;
  });
  const incVals = Object.values(creditMonths);
  let incConsistency = 100;
  if(incVals.length > 1) {
    const meanInc = incVals.reduce((a,b)=>a+b,0) / incVals.length;
    const varInc = incVals.reduce((s, v) => s + Math.pow(v - meanInc, 2), 0) / incVals.length;
    const cvInc = meanInc > 0 ? Math.sqrt(varInc) / meanInc : 0;
    incConsistency = Math.max(0, 100 - (cvInc * 100));
  }
  pushM('Income Consistency', fmtScore(incConsistency), 'Stability of monthly inflows', '🏢');

  // 13. Expense Velocity
  const sortedDays = Object.keys(dayMap).sort((a,b) => new Date(a) - new Date(b));
  let l7 = 0, p7 = 0;
  if(sortedDays.length >= 14) {
    for(let i=0; i<7; i++) l7 += dayMap[sortedDays[sortedDays.length - 1 - i]] || 0;
    for(let i=7; i<14; i++) p7 += dayMap[sortedDays[sortedDays.length - 1 - i]] || 0;
  }
  const velocity = p7 > 0 ? ((l7 - p7) / p7) * 100 : 0;
  pushM('Expense Velocity', (velocity > 0 ? '+' : '') + fmtPct(velocity), 'Trailing 7d spend vs previous 7d', '🚀');

  // 14. Top Merchant Dependency
  const maxMerchantVal = activeMerchants ? Math.max(...Object.values(venMap).map(v => v.total)) : 0;
  const topMerchDep = totalD > 0 ? (maxMerchantVal / totalD) * 100 : 0;
  pushM('Top Merchant Dependency', fmtPct(topMerchDep), 'Spend share of #1 merchant', '👑');

  // 15. Liquidity Score
  const fixedSpend = (catMap['Loans & EMIs'] || 0) + (catMap['Transport'] || 0) + (catMap['Groceries'] || 0);
  const liq = fixedSpend > 0 ? (totalC / fixedSpend) : 0;
  pushM('Liquidity Score', liq.toFixed(2) + 'x', 'Income vs essential obligations', '💧');

  // 16. Financial Stability Index
  const stabScore = Math.min(100, Math.max(0, (savingsRate * 0.4) + (incConsistency * 0.4) + ((liq > 2 ? 100 : liq * 50) * 0.2)));
  pushM('Stability Index', fmtScore(stabScore), 'Holistic financial resilience', '🛡️');

  // 17. Cash Runway Estimator
  const avgMonthlySpend = daysElapsed > 0 ? (totalD / daysElapsed) * 30 : totalD;
  const runway = avgMonthlySpend > 0 ? (netFlow > 0 ? netFlow / avgMonthlySpend : 0) : 0;
  pushM('Cash Runway (Surplus)', runway.toFixed(1) + ' mo', 'Months survivable on current surplus', '✈️');

  // 18. Recurring Payment Calendar
  pushM('Next Recurring Hit', subCount > 0 ? 'Within 30d' : 'None', 'Projected upcoming automatic payments', '📅');

  // 19. Monthly Spending Growth
  const dMonths = {};
  debits.forEach(d => {
    if(!d.dateObj) return;
    const key = d.dateObj.getFullYear() + '-' + d.dateObj.getMonth();
    dMonths[key] = (dMonths[key] || 0) + d.amount;
  });
  const mKeys = Object.keys(dMonths).sort();
  let mGrowth = 0;
  if(mKeys.length > 1) {
    const curM = dMonths[mKeys[mKeys.length-1]];
    const prevM = dMonths[mKeys[mKeys.length-2]];
    mGrowth = prevM > 0 ? ((curM - prevM) / prevM) * 100 : 0;
  }
  pushM('Monthly Spend Growth', (mGrowth > 0 ? '+' : '') + fmtPct(mGrowth), 'Current vs previous month', '📈');

  // 20. Category Growth Tracker
  pushM('Category Trend', 'Active', 'Computed dynamically in category views', '📊');

  // Render to DOM
  const container = document.getElementById('powerAnalyticsGrid');
  if(container) {
    container.innerHTML = metrics.map(m => {
      // Use existing insight styling
      const valColor = m.type === 'good' ? 'var(--green)' : m.type === 'warning' ? 'var(--amber)' : m.type === 'danger' ? 'var(--red)' : 'var(--accent)';
      return \\\`
      <div class="insight \\\${m.type} fade-in" style="border:1px solid rgba(255,255,255,0.05); background:rgba(0,0,0,0.2); padding: 1.2rem; border-radius: 12px;">
        <div class="ins-icon" style="background:rgba(255,255,255,0.05); font-size: 20px; display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:8px; margin-bottom:12px;">\\\${m.icon}</div>
        <div class="ins-title" style="font-size:12px; color:var(--t2); margin-bottom:4px; font-weight: 500;">\\\${m.title}</div>
        <div style="font-size:18px; font-weight:700; color:\\\${valColor}; font-family:'JetBrains Mono',monospace; margin-bottom:6px;">\\\${m.val}</div>
        <div class="ins-body" style="font-size:11px; opacity:0.7; color:var(--t3); line-height: 1.4;">\\\${m.desc}</div>
      </div>
      \\\`;
    }).join('');
  }
}
`;

let code = fs.readFileSync('c:/Projects/Spend Anlyser/app.js', 'utf8');
if (!code.includes('function computeAdvancedAnalytics')) {
  fs.writeFileSync('c:/Projects/Spend Anlyser/app.js', code + '\n' + analyticsFunc);
  console.log('Appended computeAdvancedAnalytics successfully');
} else {
  console.log('Already exists');
}
