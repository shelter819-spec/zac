// Automated full-detail import from all 12 Google Sheets
// Reads 교회 and 교목실 tabs from each sheet, parses individual transactions
const BASE_URL = 'http://localhost:3000';

const SHEET_IDS = [
    { id: '1HN_QOKHaxaa3PVHKsMZdjOqOiSEbHzDRRrlEBwYQxHI', label: '3월', year: 2025, baseMonth: 2 },
    { id: '1PXJZXm4K7bCBOA94HiqPrZIkbVJ_3FcXKFMM4dnPDAw', label: '4월', year: 2025, baseMonth: 3 },
    { id: '1NQ726Zr_l2wAmWAokl1QnWYiNq-Q0CL3o6QoIdE7N6Y', label: '5월', year: 2025, baseMonth: 4 },
    { id: '1Vv-7ZFZuEFLCcJvHCsElQ8kIxvwhG3IadmuM-m2Qtac', label: '6월', year: 2025, baseMonth: 5 },
    { id: '1aEdrhcxs5fbsNPYEdlrB-NU3cfTWdZp1ByGjN8v6nxY', label: '7월', year: 2025, baseMonth: 6 },
    { id: '1HousVLxFoDJ0VczwzipgJ6-yZYdIYnUGC2PwH8SN-AE', label: '8월', year: 2025, baseMonth: 7 },
    { id: '1jhVNdUGa4pwlj0Tns8KPPLjpECHZWRhTN6OwLpNFNQw', label: '9월', year: 2025, baseMonth: 8 },
    { id: '1TO_cSHQyc8Zv3pQMCmaot7nlx7wCt8BHeBZzmq7Htgc', label: '10월', year: 2025, baseMonth: 9 },
    { id: '1dc92TcgfUo7CRltVPPKTm67FlcgQEhae7sal35xB2T8', label: '11월', year: 2025, baseMonth: 10 },
    { id: '1uc3Epf-55j4t0h_rtI4EXVqYDrL-iMCYXjKLAc3yTUA', label: '12월', year: 2025, baseMonth: 11 },
    { id: '1hHmF8SDqXaTRgZt8HTMum6qNp0xA3x0lmrGj70EFuVg', label: '1월', year: 2025, baseMonth: 12 },
    { id: '1ph5PX7gsw5LTmTMNIpT16xEw0c6lIFq2CjONlVxL33Y', label: '2월', year: 2026, baseMonth: 1 },
];

function parseCSV(text) {
    const lines = text.split('\n').filter(l => l.trim());
    return lines.map(line => {
        const result = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const c = line[i];
            if (c === '"') {
                if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
                else inQuotes = !inQuotes;
            } else if (c === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
            } else {
                current += c;
            }
        }
        result.push(current.trim());
        return result;
    });
}

function parseAmount(s) {
    if (!s) return 0;
    return parseInt(s.replace(/,/g, '').replace(/[^0-9-]/g, '')) || 0;
}

function parseDate(dateStr, baseYear, baseMonth) {
    if (!dateStr) return null;
    const trimmed = dateStr.trim();
    if (!trimmed) return null;

    let m, d;
    // Handle both "M. D" and "M/D" formats
    if (trimmed.includes('/')) {
        const parts = trimmed.split('/');
        m = parseInt(parts[0].trim());
        d = parseInt(parts[1].trim());
    } else if (trimmed.includes('.')) {
        const parts = trimmed.split('.');
        m = parseInt(parts[0].trim());
        d = parseInt(parts[1].trim());
    } else {
        return null;
    }

    if (!m || !d || m < 1 || m > 12 || d < 1 || d > 31) return null;

    // Determine year based on baseMonth context
    let year = baseYear;
    if (baseMonth >= 10 && m <= 3) year = baseYear + 1;
    if (baseMonth <= 2 && m >= 10) year = baseYear - 1;

    return `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

async function fetchCSV(sheetId, tabName) {
    const encodedTab = encodeURIComponent(tabName);
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodedTab}`;
    try {
        const res = await fetch(url);
        if (!res.ok) return null;
        return await res.text();
    } catch (e) {
        return null;
    }
}

async function main() {
    console.log('=== DETAILED FULL YEAR IMPORT ===\n');

    // Step 1: Delete all existing transactions
    console.log('Step 1: Deleting all existing transactions...');
    const months = [];
    for (let y = 2025; y <= 2026; y++) {
        for (let m = 1; m <= 12; m++) {
            months.push(`${y}-${String(m).padStart(2, '0')}`);
        }
    }
    const allIds = new Set();
    for (const m of months) {
        try {
            const r = await fetch(`${BASE_URL}/api/transactions?month=${m}`);
            const txs = await r.json();
            if (Array.isArray(txs)) txs.forEach(t => allIds.add(t.id));
        } catch (e) { }
    }
    console.log(`Found ${allIds.size} transactions to delete`);
    for (const id of allIds) {
        await fetch(`${BASE_URL}/api/transactions/${id}`, { method: 'DELETE' });
    }
    console.log('All transactions deleted.\n');

    // Step 2: Get categories
    const catRes = await fetch(`${BASE_URL}/api/categories`);
    const categories = await catRes.json();
    const subCatMap = {};
    for (const cat of categories) {
        for (const sub of cat.subCategories) {
            subCatMap[`${cat.type}:${sub.name}`] = sub.id;
        }
    }

    // Common aliases
    const expenseAliases = {
        '교내 사역': '교회 사역',
        '교회사역': '교회 사역',
        '유지보수': '유지보수비',
    };
    const incomeAliases = {
        '주일헌금': '주일 헌금',
        '주일현금': '주일 헌금',
    };

    function getExpenseSubId(cat) {
        const mapped = expenseAliases[cat] || cat;
        return subCatMap[`expense:${mapped}`];
    }
    function getIncomeSubId(cat) {
        const mapped = incomeAliases[cat] || cat;
        return subCatMap[`income:${mapped}`];
    }

    // Get account IDs
    const accRes = await fetch(`${BASE_URL}/api/accounts`);
    const accs = await accRes.json();
    const CHURCH = accs.find(a => a.name.includes('교회'))?.id || 1;
    const CHAPLAINCY = accs.find(a => a.name.includes('교목'))?.id || 2;

    let totalCreated = 0;
    let totalErrors = 0;

    // Step 3: Import from each sheet
    for (const sheet of SHEET_IDS) {
        console.log(`\n=== ${sheet.label} (Sheet: ${sheet.id.substring(0, 10)}...) ===`);

        for (const [tabName, accountId, accountLabel] of [['교회', CHURCH, '교회'], ['교목실', CHAPLAINCY, '교목실']]) {
            const csv = await fetchCSV(sheet.id, tabName);
            if (!csv) {
                console.log(`  ⚠ ${accountLabel} tab not found`);
                continue;
            }

            const rows = parseCSV(csv);
            if (rows.length < 2) continue;

            // Parse header to find column indices
            const header = rows[0];
            // Expense columns: col 1=date, 2=amount, 3=description, 4=category, 5=memo
            // Income columns:  col 7=date, 8=amount, 9=donor, 10=category, 11=receipt
            let expCount = 0, incCount = 0;
            let inheritedExpCount = 0, inheritedIncCount = 0;

            // 2-pass date resolution: handles both missing dates (merged cells)
            // Pass 1: Forward fill (inherit from previous row)
            // Pass 2: Backward fill (if still no date, use next valid date below)
            const expDates = new Array(rows.length).fill(null);
            const incDates = new Array(rows.length).fill(null);

            // Pass 1: Parse actual dates & forward-fill
            let lastExp = null, lastInc = null;
            for (let i = 1; i < rows.length; i++) {
                const d = parseDate(rows[i][1], sheet.year, sheet.baseMonth);
                if (d) lastExp = d;
                expDates[i] = lastExp;

                const d2 = parseDate(rows[i][7], sheet.year, sheet.baseMonth);
                if (d2) lastInc = d2;
                incDates[i] = lastInc;
            }
            // Pass 2: Backward-fill for rows still null (at the start of tab)
            let nextExp = null, nextInc = null;
            for (let i = rows.length - 1; i >= 1; i--) {
                if (!expDates[i] && nextExp) expDates[i] = nextExp;
                if (expDates[i]) nextExp = expDates[i];

                if (!incDates[i] && nextInc) incDates[i] = nextInc;
                if (incDates[i]) nextInc = incDates[i];
            }

            for (let i = 1; i < rows.length; i++) {
                const row = rows[i];

                // Parse expense entry (left side)
                const expDate = expDates[i]; // Pre-resolved date (forward + backward fill)
                const expAmount = parseAmount(row[2]);
                const expDesc = row[3] || '';
                const expCat = row[4] || '';
                const expMemo = row[5] || '';

                if (expDate && expAmount > 0 && expCat) {
                    const subId = getExpenseSubId(expCat);
                    if (!subId) {
                        console.log(`  ✗ Unknown expense cat: "${expCat}" (${expDesc})`);
                        totalErrors++;
                    } else {
                        const wasInherited = !parseDate(row[1], sheet.year, sheet.baseMonth);
                        const desc = expMemo ? `${expDesc} - ${expMemo}` : expDesc;
                        const res = await fetch(`${BASE_URL}/api/transactions`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                date: expDate, amount: String(expAmount),
                                description: desc,
                                accountId: String(accountId),
                                subCategoryId: String(subId),
                            }),
                        });
                        if (res.ok) { expCount++; totalCreated++; if (wasInherited) inheritedExpCount++; }
                        else { console.log(`  ✗ Failed: ${expDesc}`); totalErrors++; }
                    }
                }

                // Parse income entry (right side)
                const incDate = incDates[i]; // Pre-resolved date (forward + backward fill)
                const incAmount = parseAmount(row[8]);
                const incDonor = row[9] || '';
                const incCat = row[10] || '';
                const incReceipt = (row[11] || '').trim().toUpperCase() === 'O';

                if (incDate && incAmount > 0 && incCat) {
                    const subId = getIncomeSubId(incCat);
                    if (!subId) {
                        console.log(`  ✗ Unknown income cat: "${incCat}" (${incDonor})`);
                        totalErrors++;
                    } else {
                        const wasInherited = !parseDate(row[7], sheet.year, sheet.baseMonth);
                        const res = await fetch(`${BASE_URL}/api/transactions`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                date: incDate, amount: String(incAmount),
                                description: '',
                                donorName: incDonor,
                                needsReceipt: incReceipt,
                                accountId: String(accountId),
                                subCategoryId: String(subId),
                            }),
                        });
                        if (res.ok) { incCount++; totalCreated++; if (wasInherited) inheritedIncCount++; }
                        else { console.log(`  ✗ Failed: ${incDonor}`); totalErrors++; }
                    }
                }
            }
            const inherited = inheritedExpCount + inheritedIncCount;
            console.log(`  ✓ ${accountLabel}: ${expCount} expenses + ${incCount} income` + (inherited > 0 ? ` (${inherited} with inherited dates)` : ''));
        }
    }

    // Step 4: Set carryover for March 2025
    console.log('\n=== Setting carryover ===');
    await fetch(`${BASE_URL}/api/notes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year: 2025, month: 3, type: 'church', income: 11418427, expense: 0, content: '전년도 이월금' }),
    });
    await fetch(`${BASE_URL}/api/notes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year: 2025, month: 3, type: 'chaplaincy', income: 14924985, expense: 0, content: '전년도 이월금' }),
    });
    console.log('  ✓ 교회 이월금: 11,418,427원');
    console.log('  ✓ 교목실 이월금: 14,924,985원');

    console.log(`\n=== IMPORT COMPLETE ===`);
    console.log(`Total created: ${totalCreated}`);
    console.log(`Total errors: ${totalErrors}`);
}

main().catch(console.error);
