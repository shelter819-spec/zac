// Read the xlsx file and examine its contents
const XLSX = require('xlsx');
const path = require('path');

const filePath = path.resolve(__dirname, '..', '교인등록카드 정리.xlsx');
const workbook = XLSX.readFile(filePath);

console.log('=== Sheet Names ===');
console.log(workbook.SheetNames);

// Read each sheet
for (const sheetName of workbook.SheetNames) {
    console.log(`\n\n=== Sheet: "${sheetName}" ===`);
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    
    console.log(`Total rows: ${data.length}`);
    console.log('--- First 10 rows ---');
    for (let i = 0; i < Math.min(10, data.length); i++) {
        console.log(`Row ${i}: ${JSON.stringify(data[i])}`);
    }
}
