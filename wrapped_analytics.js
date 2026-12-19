function triggerWrapped() {
  if (!window.wrappedData) return;
  const { debits, catMap, venMap, txns } = window.wrappedData;
  if (!debits || debits.length === 0) return;
  
  let totalD = 0;
  debits.forEach(t => totalD += t.amount);
  
  const cards = [];
  const addCard = (title, val, desc, gradient, icon) => {
    cards.push(`
      <div style="background: ${gradient}; padding: 24px; border-radius: 20px; color: white; display:flex; flex-direction:column; justify-content:space-between; min-height: 200px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); transform: translateY(0); transition: transform 0.2s;" onmouseover="this.style.transform='translateY(-5px)'" onmouseout="this.style.transform='translateY(0)'">
        <div>
          <div style="font-size: 32px; margin-bottom: 12px;">${icon}</div>
          <div style="font-size: 14px; text-transform: uppercase; letter-spacing: 1px; opacity: 0.8; font-weight: 600;">${title}</div>
        </div>
        <div>
          <div style="font-size: 36px; font-weight: 800; line-height: 1.1; margin: 12px 0; font-family:'JetBrains Mono', monospace;">${val}</div>
          <div style="font-size: 14px; opacity: 0.9; line-height: 1.4;">${desc}</div>
        </div>
      </div>
    `);
  };

  const fmtAmt = v => `₹${Math.round(v).toLocaleString('en-IN')}`;

  // 1. Total Burn
  addCard('Total Outflow', fmtAmt(totalD), `You moved a lot of money this period.`, 'linear-gradient(135deg, #000000 0%, #434343 100%)', '💰');

  // 2. Top Merchant
  let topVen = '';
  let topVenVal = -1;
  Object.keys(venMap).forEach(v => {
    if (venMap[v].total > topVenVal && v.toLowerCase() !== 'unknown') {
      topVenVal = venMap[v].total;
      topVen = v;
    }
  });
  if (topVen) {
    addCard('Top Merchant', topVen, `You spent ${fmtAmt(topVenVal)} here. True loyalty.`, 'linear-gradient(135deg, #f12711 0%, #f5af19 100%)', '🏆');
  }

  // 3. Top Category
  let topCat = '';
  let topCatVal = -1;
  Object.keys(catMap).forEach(c => {
    if (catMap[c] > topCatVal) {
      topCatVal = catMap[c];
      topCat = c;
    }
  });
  if (topCat) {
    addCard('Top Category', topCat, `${fmtAmt(topCatVal)} went straight to ${topCat}.`, 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)', '📊');
  }

  // 4. Biggest Purchase
  let maxTxn = null;
  debits.forEach(t => {
    if (!maxTxn || t.amount > maxTxn.amount) maxTxn = t;
  });
  if (maxTxn) {
    addCard('Biggest Purchase', fmtAmt(maxTxn.amount), `At ${maxTxn.name || maxTxn.desc} on ${maxTxn.date}`, 'linear-gradient(135deg, #8E2DE2 0%, #4A00E0 100%)', '💸');
  }

  // 5. Most Active Day (Count)
  const dayCounts = {};
  debits.forEach(t => {
    dayCounts[t.date] = (dayCounts[t.date] || 0) + 1;
  });
  let maxDay = '';
  let maxDayCount = 0;
  Object.keys(dayCounts).forEach(d => {
    if (dayCounts[d] > maxDayCount) {
      maxDayCount = dayCounts[d];
      maxDay = d;
    }
  });
  if (maxDayCount > 0) {
    addCard('Most Active Day', maxDayCount + ' swipes', `On ${maxDay}, your wallet didn't rest.`, 'linear-gradient(135deg, #FC466B 0%, #3F5EFB 100%)', '🔥');
  }

  // 6. Weekend Personality & Night Owl
  let weekendSum = 0;
  let lateNightCount = 0;
  debits.forEach(t => {
    if (t.dateObj) {
      const day = t.dateObj.getDay();
      if (day === 0 || day === 6) weekendSum += t.amount;
      const h = t.dateObj.getHours();
      if (h >= 22 || h < 5) lateNightCount++;
    }
  });
  
  if (totalD > 0) {
    const weekendPct = (weekendSum / totalD) * 100;
    if (weekendPct > 40) {
      addCard('Spending DNA', 'Weekend Warrior', `${Math.round(weekendPct)}% of your spending happens on weekends.`, 'linear-gradient(135deg, #FF9933 0%, #66B2FF 100%)', '🎉');
    } else {
      addCard('Spending DNA', 'Weekday Worker', `${Math.round(100 - weekendPct)}% of your spending is strictly weekday business.`, 'linear-gradient(135deg, #654ea3 0%, #eaafc8 100%)', '💼');
    }
  }

  // 7. Late night
  if (debits.length > 0) {
    const nightPct = (lateNightCount / debits.length) * 100;
    if (nightPct > 10) {
      addCard('Vibe Check', 'Night Owl', `${Math.round(nightPct)}% of transactions happen after 10 PM.`, 'linear-gradient(135deg, #232526 0%, #414345 100%)', '🦉');
    }
  }

  // 8. Food Addiction Index & Shopping & Travel
  let foodSum = 0;
  let shopSum = 0;
  let travelSum = 0;
  debits.forEach(t => {
    if (t.category === 'Food') foodSum += t.amount;
    if (t.category === 'Shopping') shopSum += t.amount;
    if (t.category === 'Travel') travelSum += t.amount;
  });
  if (totalD > 0) {
    if (foodSum > totalD * 0.15) {
      addCard('Food Addiction', Math.round((foodSum/totalD)*100) + '%', `Of your total spend went straight to your stomach.`, 'linear-gradient(135deg, #FF416C 0%, #FF4B2B 100%)', '🍔');
    }
    if (shopSum > totalD * 0.15) {
      addCard('Shopping Index', Math.round((shopSum/totalD)*100) + '%', `Retail therapy is your middle name.`, 'linear-gradient(135deg, #00B4DB 0%, #0083B0 100%)', '🛍️');
    }
    if (travelSum > totalD * 0.05) {
      addCard('Travel Bug', Math.round((travelSum/totalD)*100) + '%', `You're always on the move.`, 'linear-gradient(135deg, #56CCF2 0%, #2F80ED 100%)', '✈️');
    }
  }

  document.getElementById('wrappedContent').innerHTML = cards.join('');
  document.getElementById('wrappedModal').style.display = 'block';
}
