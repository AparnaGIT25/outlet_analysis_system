let revenueChartInstance = null;
let itemChartInstance = null;
let crossOutletChartInstance = null;
let pieChartInstance = null;
let currentOutletContext = null;

// GLOBAL ANALYSIS
document.getElementById('analyzeBtn').addEventListener('click', async () => {
    const btn = document.getElementById('analyzeBtn');
    const btnText = btn.querySelector('.btn-text');
    const btnLoader = btn.querySelector('.loader');

    try {
        btn.disabled = true;
        btnText.innerText = "Running Apriori...";
        btnLoader.classList.remove('hidden');

        const response = await fetch('/analysis');
        const data = await response.json();

        await new Promise(r => setTimeout(r, 800));

        document.getElementById('outletName').innerText = data.bestOutlet;
        document.getElementById('revenue').innerText = `Total Revenue: $${data.totalRevenue.toFixed(2)}`;
        
        document.getElementById('itemName').innerText = data.bestItem;
        document.getElementById('qty').innerText = `Total Quantity Sold: ${data.totalQuantity}`;

        renderCombos(data.topCombos, 'comboList');
        renderTimes(data.bestItemPerTimeSpan);
        renderCharts(data.outletSales, data.itemQuantities, data.topOutletPerItem);

        document.getElementById('results').classList.remove('hidden');
        btnText.innerText = "Refresh Analysis";
    } catch (error) {
        console.error('Error:', error);
        alert('Could not connect to the server.');
        btnText.innerText = "Run Global Apriori Analysis";
    } finally {
        btn.disabled = false;
        btnLoader.classList.add('hidden');
    }
});


// SPECIFIC OUTLET SEARCH
document.getElementById('searchBtn').addEventListener('click', async () => {
    const input = document.getElementById('outletSearch').value.trim();
    if (!input) return alert("Please enter an outlet name!");

    const btn = document.getElementById('searchBtn');
    const btnText = document.getElementById('searchBtnText');
    const btnLoader = document.getElementById('searchLoader');

    try {
        btn.disabled = true;
        btnText.innerText = "Searching...";
        btnLoader.classList.remove('hidden');

        // Fetch Metrics
        const response = await fetch(`/outlet-analysis/${encodeURIComponent(input)}`);
        const data = await response.json();

        if (response.status === 404) {
            alert(data.error);
            return;
        }

        currentOutletContext = data.outlet; // Save context for reviews
        document.getElementById('specHeroName').innerText = data.heroItem.item;
        document.getElementById('specHeroQty').innerText = `${data.heroItem.quantity} sold`;

        document.getElementById('specPeakTime').innerText = data.peakHour.hour;
        document.getElementById('specPeakQty').innerText = `${data.peakHour.sales} items/hr`;

        renderCombos(data.combos, 'specComboList');
        document.getElementById('outletResults').classList.remove('hidden');

        // Fetch Reviews
        fetchReviews(currentOutletContext);

        btnText.innerText = "Search Again";
    } catch (error) {
        console.error('Error:', error);
        alert('Error fetching outlet data.');
        btnText.innerText = "Inspect Store";
    } finally {
        btn.disabled = false;
        btnLoader.classList.add('hidden');
    }
});

// REVIEWS SYSTEM
async function fetchReviews(outletName) {
    try {
        const res = await fetch(`/reviews/${encodeURIComponent(outletName)}`);
        const data = await res.json();
        
        const container = document.getElementById('reviewsList');
        container.innerHTML = '';
        
        if (!data.reviews || data.reviews.length === 0) {
            container.innerHTML = `<p style="color:var(--text-secondary)">No reviews yet. Be the first!</p>`;
            return;
        }

        data.reviews.forEach(r => {
            const dateStr = new Date(r.date).toLocaleDateString();
            const stars = '⭐'.repeat(r.rating);
            container.innerHTML += `
                <div class="review-card">
                    <div class="review-rating">${stars}</div>
                    <div class="review-text">"${r.text}"</div>
                    <div class="review-date">${dateStr}</div>
                </div>
            `;
        });
    } catch(e) {
        console.error("Failed to load reviews");
    }
}

document.getElementById('submitReviewBtn').addEventListener('click', async () => {
    if (!currentOutletContext) return alert("Search for an outlet first!");

    const rating = document.getElementById('reviewRating').value;
    const text = document.getElementById('reviewText').value.trim();

    if (!text) return alert("Write a review first!");

    try {
        const res = await fetch('/reviews', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ outletName: currentOutletContext, rating, text })
        });
        
        const data = await res.json();
        if (data.success) {
            document.getElementById('reviewText').value = '';
            document.getElementById('reviewSuccess').classList.remove('hidden');
            setTimeout(() => document.getElementById('reviewSuccess').classList.add('hidden'), 3000);
            
            // Refresh 
            fetchReviews(currentOutletContext);
        }
    } catch(e) {
        alert("Failed to submit");
    }
});



function renderCombos(combos, targetId) {
    const container = document.getElementById(targetId);
    container.innerHTML = '';
    
    if (!combos || combos.length === 0) {
        container.innerHTML = `<p style="color:var(--text-secondary)">Not enough data to calculate combos.</p>`;
        return;
    }

    combos.forEach(c => {
        container.innerHTML += `
            <div class="combo-item">
                <div class="combo-name">${c.pair}</div>
                <div class="combo-count">${c.count} txns</div>
            </div>
        `;
    });
}

function renderTimes(times) {
    const container = document.getElementById('timeList');
    container.innerHTML = '';
    for (let span in times) {
        container.innerHTML += `
            <div class="time-item">
                <div>
                    <div class="time-title">${span}</div>
                    <div class="time-val">${times[span].bestItem}</div>
                </div>
                <div class="combo-count">${times[span].quantity} sold</div>
            </div>
        `;
    }
}

function renderCharts(outletSales, itemQuantities, crossOutletData) {
    const ctxRevenue = document.getElementById('revenueChart').getContext('2d');
    if (revenueChartInstance) revenueChartInstance.destroy();
    
    const gradientRev = ctxRevenue.createLinearGradient(0, 0, 0, 400);
    gradientRev.addColorStop(0, 'rgba(59, 130, 246, 0.8)');
    gradientRev.addColorStop(1, 'rgba(59, 130, 246, 0.1)');

    revenueChartInstance = new Chart(ctxRevenue, {
        type: 'bar',
        data: {
            labels: Object.keys(outletSales),
            datasets: [{
                label: 'Revenue ($)',
                data: Object.values(outletSales),
                backgroundColor: gradientRev,
                borderColor: '#3b82f6',
                borderWidth: 2,
                borderRadius: 8,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
                x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
            }
        }
    });

    const ctxCross = document.getElementById('crossOutletChart').getContext('2d');
    if (crossOutletChartInstance) crossOutletChartInstance.destroy();

    const itemsLabel = Object.keys(crossOutletData).slice(0, 5);
    const outletsSet = new Set();
    itemsLabel.forEach(it => {
        Object.keys(crossOutletData[it].allSales).forEach(o => outletsSet.add(o));
    });

    const outletColors = {
        'Cafe A': '#3b82f6',
        'Cafe B': '#10b981',
        'Cafe C': '#f59e0b',
        'Cafe D': '#ef4444'
    };

    const datasets = Array.from(outletsSet).map(outlet => {
        return {
            label: outlet,
            backgroundColor: outletColors[outlet] || '#8b5cf6',
            data: itemsLabel.map(it => crossOutletData[it].allSales[outlet] || 0)
        }
    });

    crossOutletChartInstance = new Chart(ctxCross, {
        type: 'bar',
        data: {
            labels: itemsLabel,
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', labels: { color: '#f8fafc' } }
            },
            scales: {
                y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
                x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
            }
        }
    });

    // 3. PIE CHART
    const ctxPie = document.getElementById('itemPieChart').getContext('2d');
    if (pieChartInstance) pieChartInstance.destroy();

    const sortedItems = Object.keys(itemQuantities).sort((a, b) => itemQuantities[b] - itemQuantities[a]);
    const top5Items = sortedItems.slice(0, 5);
    const top5Data = top5Items.map(it => itemQuantities[it]);
    
    const othersItem = sortedItems.slice(5).reduce((sum, item) => sum + itemQuantities[item], 0);
    if (othersItem > 0) {
        top5Items.push('Others');
        top5Data.push(othersItem);
    }

    pieChartInstance = new Chart(ctxPie, {
        type: 'pie',
        data: {
            labels: top5Items,
            datasets: [{
                data: top5Data,
                backgroundColor: [
                    'rgba(59, 130, 246, 0.8)', 
                    'rgba(16, 185, 129, 0.8)', 
                    'rgba(245, 158, 11, 0.8)', 
                    'rgba(239, 68, 68, 0.8)', 
                    'rgba(139, 92, 246, 0.8)', 
                    'rgba(100, 116, 139, 0.6)'
                ],
                borderColor: '#1e293b',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right', labels: { color: '#f8fafc', font: {family: "'Outfit', sans-serif"} } }
            }
        }
    });
}