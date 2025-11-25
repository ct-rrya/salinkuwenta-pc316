// check-csv-structure.js
const fs = require('fs');
const csv = require('csv-parser');

const results = [];

fs.createReadStream('data/residents_master.csv')
  .pipe(csv())
  .on('data', (data) => results.push(data))
  .on('end', () => {
    if (results.length > 0) {
      console.log('📋 Your CSV Headers:', Object.keys(results[0]));
      console.log('📝 First row sample:', results[0]);
    } else {
      console.log('❌ No data found in CSV');
    }
    process.exit(0);
  });