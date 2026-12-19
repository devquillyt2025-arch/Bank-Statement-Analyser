function computeCategoryAnalytics(txns, debits, catMap) {
  const metrics = [];
  const pushM = (title, val, desc, icon = '📊', type = 'info') => {
    metrics.push({ title, val, desc, icon, type });
  };

  // 1. Data Aggregation
  let totalD = 0;
  const catMonthly = {}; // { cat: { 'YYYY-MM': amt } }
  
  debits.forEach(t => {
    totalD += t.amount;
    if(!t.dateObj) return;
    const yyyymm = t.dateObj.getFullYear() + '-' + String(t.dateObj.getMonth() + 1).padStart(2, '0');
    if(!catMonthly[t.category]) catMonthly[t.category] = {};
    catMonthly[t.category][yyyymm] = (catMonthly[t.category][yyyymm] || 0) + t.amount;
  });

  const allMonths = new Set();
  Object.keys(catMonthly).forEach(c => {
    Object.keys(catMonthly[c]).forEach(m => allMonths.add(m));
  });
  const sortedMonths = Array.from(allMonths).sort();
  const N = sortedMonths.length;

  if (N >= 2) {
    const M1 = sortedMonths[N-1]; // Current
    const M2 = sortedMonths[N-2]; // Prev

    let maxGrowthVal = -Infinity;
    let maxGrowthCat = null;
    let minGrowthVal = Infinity;
    let minGrowthCat = null;

    let maxVolVal = -1;
    let maxVolCat = null;
    let minVolVal = Infinity;
    let minVolCat = null;

    let maxConcentrationVal = -1;
    let maxConcentrationCat = null;
    
    let maxTrendVal = -Infinity;
    let maxTrendCat = null;
    
    let mostSeasonalCat = null;
    let mostSeasonalVal = -1;

    Object.keys(catMonthly).forEach(c => {
      // Concentration
      const catTotal = catMap[c] || 0;
      if (totalD > 0) {
         const concentration = (catTotal / totalD) * 100;
         if (concentration > maxConcentrationVal && catTotal > 0) {
            maxConcentrationVal = concentration;
            maxConcentrationCat = c;
         }
      }

      // Arrays for stats
      const monthlyArr = sortedMonths.map(m => catMonthly[c][m] || 0);
      
      // Growth
      const curr = catMonthly[c][M1] || 0;
      const prev = catMonthly[c][M2] || 0;
      
      if (prev > 100) { // Base threshold of 100 to avoid wild swings
        const growth = ((curr - prev) / prev) * 100;
        if (growth > maxGrowthVal && curr > 1000) { // Current spend > 1000 to be meaningful
           maxGrowthVal = growth;
           maxGrowthCat = c;
        }
        if (growth < minGrowthVal && prev > 1000) {
           minGrowthVal = growth;
           minGrowthCat = c;
        }
      }

      // Volatility (CV)
      const mean = catTotal / N;
      if (mean > 500 && N >= 3) {
        let varianceSum = 0;
        let maxMonthVal = 0;
        monthlyArr.forEach(val => {
           varianceSum += Math.pow(val - mean, 2);
           if (val > maxMonthVal) maxMonthVal = val;
        });
        const stdDev = Math.sqrt(varianceSum / N);
        const cv = stdDev / mean;

        if (cv > maxVolVal) { maxVolVal = cv; maxVolCat = c; }
        if (cv < minVolVal && cv >= 0) { minVolVal = cv; minVolCat = c; }

        // Seasonality check
        const seasonalityRatio = (maxMonthVal / catTotal) * 100;
        if (seasonalityRatio > 40 && N >= 4 && seasonalityRatio > mostSeasonalVal) {
           mostSeasonalVal = seasonalityRatio;
           mostSeasonalCat = c;
        }
      }

      // Trends (Least Squares)
      if (N >= 3 && mean > 500) {
        let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
        for(let i=0; i<N; i++) {
          const x = i+1;
          const y = monthlyArr[i];
          sumX += x;
          sumY += y;
          sumXY += x*y;
          sumX2 += x*x;
        }
        const slope = (N * sumXY - sumX * sumY) / (N * sumX2 - sumX * sumX);
        if (slope > maxTrendVal) {
           maxTrendVal = slope;
           maxTrendCat = c;
        }
      }
    });

    // Push Leaderboard Metrics
    if (maxConcentrationCat) {
      pushM('Highest Concentration', maxConcentrationCat, `${maxConcentrationVal.toFixed(1)}% of your total spend`, '🎯', 'warning');
    }
    
    if (maxGrowthCat && maxGrowthVal > 10) {
      pushM('Fastest Growing', maxGrowthCat, `+${maxGrowthVal.toFixed(0)}% increase this month`, '🔥', 'danger');
    }
    if (minGrowthCat && minGrowthVal < -10) {
      pushM('Top Saver (Declining)', minGrowthCat, `${minGrowthVal.toFixed(0)}% decrease this month`, '📉', 'good');
    }
    
    if (maxVolCat && maxVolVal > 0) {
      pushM('Most Volatile', maxVolCat, `Highly unpredictable spending`, '🎢', 'warning');
    }
    if (minVolCat && minVolVal < Infinity) {
      pushM('Most Predictable', minVolCat, `Very consistent month-to-month`, '⚓', 'good');
    }
    
    if (maxTrendCat && maxTrendVal > 100) {
      pushM('Lifestyle Inflation', maxTrendCat, `Trending upwards by ~₹${maxTrendVal.toFixed(0)}/mo`, '📈', 'danger');
    }
    
    if (mostSeasonalCat) {
      pushM('Highly Seasonal', mostSeasonalCat, `${mostSeasonalVal.toFixed(0)}% of spend in a single month`, '📅', 'info');
    }
    
  } else {
    pushM('Need More Data', 'Insufficient History', 'Upload 2+ months of data for category intelligence', '⚠️', 'danger');
  }

  // Render to DOM
  const container = document.getElementById('categoryAnalyticsGrid');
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
