const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, 'outlets_config.json');
const rawConfig = fs.readFileSync(configPath, 'utf8');
const outlets = JSON.parse(rawConfig);

const data = [];

// Base Prices arbitrarily assigned since user didn't give strict prices
const basePrices = {
  "Poha": 3, "Coffee": 4, "Vada Pav": 2, "Sandwich": 5, "Chai": 2,
  "Onion Pizza": 8, "Garlic Bread": 4, "Meat Balls": 6, "Corn Pizza": 7, "Coke": 2,
  "Masala Dosa": 6, "Panner Dosa": 7, "Idli Sambhar": 4, "Plain Dosa": 5, "Lassi": 3,
  "Aloo Pyaaz Paratha": 4, "Aloo Paratha": 3.5, "Momos": 5, "Panner Momos": 7,
  "Mango Shake": 5, "Oreo Shake": 6, "Banana Shake": 4
};
function getPrice(item) {
    return basePrices[item] || 5;
}

let transactionCounter = 1;

outlets.forEach(outlet => {
   const { name, items, peakHoursStart, peakHoursEnd, heroItem, bestCombo } = outlet;
   
   // Generate 300 transactions for each outlet
   for (let i = 0; i < 300; i++) {
        const transactionId = `T${transactionCounter.toString().padStart(4, '0')}`;
        transactionCounter++;
        
        let isPeak = Math.random() < 0.6; // 60% of sales in peak hours
        let hour;
        if (isPeak) {
             // Peak hour Random
             hour = Math.floor(Math.random() * (peakHoursEnd - peakHoursStart + 1)) + peakHoursStart;
        } else {
             // Non Peak hour Random
             let offPeakHours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22].filter(h => h < peakHoursStart || h > peakHoursEnd);
             if (offPeakHours.length === 0) offPeakHours = [12]; // Fallback
             hour = offPeakHours[Math.floor(Math.random() * offPeakHours.length)];
        }
        
        const timestamp = `2023-11-01T${hour.toString().padStart(2, '0')}:${Math.floor(Math.random() * 60).toString().padStart(2, '0')}:00Z`;

        let txItems = [];
        
        let isComboTx = Math.random() < 0.3; // 30% chance it's the best combo specifically
        if (isComboTx) {
             txItems = [...bestCombo];
        } else {
             // Randomly pick 1 to 3 items
             let numItems = Math.floor(Math.random() * 3) + 1;
             for(let j=0; j<numItems; j++){
                 // Bias towards hero item
                 if (Math.random() < 0.4) {
                     if (!txItems.includes(heroItem)) txItems.push(heroItem);
                 } else {
                     let randItem = items[Math.floor(Math.random() * items.length)];
                     if (!txItems.includes(randItem)) txItems.push(randItem);
                 }
             }
        }
        
        // Push rows
        txItems.forEach(it => {
            let qty = Math.random() < 0.2 ? 2 : 1; // Sometimes they buy 2 of same item
            // Additional quantity bias for hero item
            if (it === heroItem && Math.random() < 0.5) qty += Math.floor(Math.random() * 2) + 1;
            
            data.push({
                transaction_id: transactionId,
                timestamp: timestamp,
                outlet: name,
                item: it,
                price: getPrice(it),
                quantity: qty
            });
        });
   }
});

fs.writeFileSync(path.join(__dirname, 'data.json'), JSON.stringify(data, null, 4));
console.log(`Generated ${data.length} records entirely customized for the 5 selected outlets.`);
