const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.static('public'));
app.use(express.json()); // Allow parsing JSON bodies for reviews

// Helper to load and save JSON reliably
function loadJSON(filename) {
    const p = path.join(__dirname, filename);
    if (!fs.existsSync(p)) return [];
    return JSON.parse(fs.readFileSync(p, 'utf8'));
}

// 1. GLOBAL / DEEP ANALYSIS Endpoint (Original)
app.get('/analysis', (req, res) => {
    try {
        const data = loadJSON('data.json');
        
        let outletSales = {};
        let itemQuantities = {};
        let transactions = {};
        let itemSalesCrossOutlet = {};
        let timeSpanSales = {
            "Morning (7AM-11AM)": {},
            "Afternoon (12PM-4PM)": {},
            "Evening (5PM-8PM)": {}
        };

        data.forEach(row => {
            const revenue = row.quantity * row.price;
            outletSales[row.outlet] = (outletSales[row.outlet] || 0) + revenue;
            itemQuantities[row.item] = (itemQuantities[row.item] || 0) + row.quantity;
            if (!transactions[row.transaction_id]) transactions[row.transaction_id] = [];
            transactions[row.transaction_id].push(row.item);
            if (!itemSalesCrossOutlet[row.item]) itemSalesCrossOutlet[row.item] = {};
            itemSalesCrossOutlet[row.item][row.outlet] = (itemSalesCrossOutlet[row.item][row.outlet] || 0) + row.quantity;
            const hour = new Date(row.timestamp).getHours();
            let timeSpan = "";
            if (hour >= 7 && hour <= 11) timeSpan = "Morning (7AM-11AM)";
            else if (hour >= 12 && hour <= 16) timeSpan = "Afternoon (12PM-4PM)";
            else timeSpan = "Evening (5PM-8PM)";
            timeSpanSales[timeSpan][row.item] = (timeSpanSales[timeSpan][row.item] || 0) + row.quantity;
        });

        let pairCounts = {};
        Object.values(transactions).forEach(itemsInTxn => {
            let txItems = [...new Set(itemsInTxn)].sort();
            if (txItems.length >= 2) {
                for (let i = 0; i < txItems.length; i++) {
                    for (let j = i + 1; j < txItems.length; j++) {
                        let pair = `${txItems[i]} + ${txItems[j]}`;
                        pairCounts[pair] = (pairCounts[pair] || 0) + 1;
                    }
                }
            }
        });
        
        let combosArray = Object.keys(pairCounts).map(pair => ({ pair, count: pairCounts[pair] }));
        combosArray.sort((a, b) => b.count - a.count);
        
        let topOutletPerItem = {};
        for (let item in itemSalesCrossOutlet) {
            let outlets = itemSalesCrossOutlet[item];
            let bestOutlet = Object.keys(outlets).reduce((a, b) => outlets[a] > outlets[b] ? a : b);
            topOutletPerItem[item] = { bestOutlet, allSales: outlets };
        }

        let bestItemPerTimeSpan = {};
        for (let span in timeSpanSales) {
            let items = timeSpanSales[span];
            if (Object.keys(items).length === 0) continue;
            let bestItem = Object.keys(items).reduce((a, b) => items[a] > items[b] ? a : b);
            bestItemPerTimeSpan[span] = { bestItem, quantity: items[bestItem] };
        }

        const bestOutletGlobal = Object.keys(outletSales).reduce((a, b) => outletSales[a] > outletSales[b] ? a : b);
        const bestItemGlobal = Object.keys(itemQuantities).reduce((a, b) => itemQuantities[a] > itemQuantities[b] ? a : b);

        res.json({
            bestOutlet: bestOutletGlobal,
            totalRevenue: outletSales[bestOutletGlobal],
            bestItem: bestItemGlobal,
            totalQuantity: itemQuantities[bestItemGlobal],
            outletSales,
            itemQuantities,
            topCombos: combosArray.slice(0, 3),
            topOutletPerItem,
            bestItemPerTimeSpan
        });

    } catch (error) {
        console.error("Error processing data:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
});


// 2. SPECIFIC OUTLET ENDPOINT
app.get('/outlet-analysis/:name', (req, res) => {
    try {
        const outletName = req.params.name.toLowerCase();
        const data = loadJSON('data.json');
        
        // Filter transactions for this outlet
        const outletData = data.filter(row => row.outlet.toLowerCase() === outletName);
        
        if (outletData.length === 0) {
            return res.status(404).json({ error: "Outlet not found or has no sales." });
        }

        let itemQuantities = {};
        let hourlySales = {};
        let transactions = {};
        let actualName = outletData[0].outlet; // Get proper case

        outletData.forEach(row => {
            // Count Items
            itemQuantities[row.item] = (itemQuantities[row.item] || 0) + row.quantity;
            
            // Build Transactions for Apriori
            if (!transactions[row.transaction_id]) transactions[row.transaction_id] = [];
            transactions[row.transaction_id].push(row.item);
            
            // Peak Hours
            const hour = new Date(row.timestamp).getHours();
            let timeStr = "";
            if (hour < 12) timeStr = `${hour} AM`;
            else if (hour === 12) timeStr = `12 PM`;
            else timeStr = `${hour - 12} PM`;
            
            hourlySales[timeStr] = (hourlySales[timeStr] || 0) + row.quantity;
        });

        // 1. Hero Item
        const heroItem = Object.keys(itemQuantities).reduce((a, b) => itemQuantities[a] > itemQuantities[b] ? a : b);
        
        // 2. Best Selling Hour
        let peakHour = "N/A";
        if (Object.keys(hourlySales).length > 0) {
            peakHour = Object.keys(hourlySales).reduce((a, b) => hourlySales[a] > hourlySales[b] ? a : b);
        }

        // 3. Recommended Combos
        let pairCounts = {};
        Object.values(transactions).forEach(itemsInTxn => {
            let txItems = [...new Set(itemsInTxn)].sort();
            if (txItems.length >= 2) {
                for (let i = 0; i < txItems.length; i++) {
                    for (let j = i + 1; j < txItems.length; j++) {
                        let pair = `${txItems[i]} + ${txItems[j]}`;
                        pairCounts[pair] = (pairCounts[pair] || 0) + 1;
                    }
                }
            }
        });
        
        let combosArray = Object.keys(pairCounts).map(pair => ({ pair, count: pairCounts[pair] }));
        combosArray.sort((a, b) => b.count - a.count);

        res.json({
            outlet: actualName,
            heroItem: { item: heroItem, quantity: itemQuantities[heroItem] },
            peakHour: { hour: peakHour, sales: hourlySales[peakHour] },
            combos: combosArray.slice(0, 3)
        });

    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Internal Server Error" });
    }
});


// 3. REVIEWS ENDPOINTS
app.get('/reviews/:name', (req, res) => {
    try {
        const outletName = req.params.name.toLowerCase();
        const reviewsData = loadJSON('reviews.json'); // reviewsData is Object
        
        // Object keys mapping format
        const existingReviews = reviewsData[outletName] || [];
        res.json({ reviews: existingReviews });
    } catch(e) {
        res.status(500).json({ error: "Could not load reviews" });
    }
});

app.post('/reviews', (req, res) => {
    try {
        const { outletName, rating, text } = req.body;
        if (!outletName || !rating || !text) return res.status(400).json({ error: "Missing fields" });

        const searchKey = outletName.toLowerCase();
        let reviewsData = loadJSON('reviews.json'); 
        if (Array.isArray(reviewsData)) reviewsData = {}; // safety fallback if file is empty array
        
        if (!reviewsData[searchKey]) {
            reviewsData[searchKey] = [];
        }

        const newReview = {
            rating: Number(rating),
            text: text,
            date: new Date().toISOString()
        };

        reviewsData[searchKey].unshift(newReview); // Add to top

        fs.writeFileSync(path.join(__dirname, 'reviews.json'), JSON.stringify(reviewsData, null, 2));

        res.json({ success: true, review: newReview });
    } catch(e) {
        console.error(e);
        res.status(500).json({ error: "Could not post review" });
    }
});


process.on('uncaughtException', (err) => {
    console.error('UNCAUGHT EXCEPTION:', err);
});

const server = app.listen(PORT, () => {
    console.log(`Server LIVE at http://localhost:${PORT}`);
});

server.on('error', (err) => {
    console.error('Server failed to start:', err);
});