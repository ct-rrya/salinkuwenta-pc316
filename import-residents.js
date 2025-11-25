// import-residents-final.js
const admin = require('firebase-admin');
const fs = require('fs');
const csv = require('csv-parser');

const serviceAccount = require('./serviceAccountKey.json');
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
const db = admin.firestore();

const results = [];

fs.createReadStream('data/residents_master.csv')
  .pipe(csv())
  .on('data', (data) => results.push(data))
  .on('end', async () => {
    try {
      console.log(`📥 Importing ${results.length} residents...`);
      
      // Track used citizen IDs to prevent duplicates
      const usedCitizenIds = new Set();
      let imported = 0;
      let errors = 0;
      let duplicates = 0;

      for (const row of results) {
        try {
          // Use the citizenId from CSV, ensure proper formatting
          let citizenId;
          
          if (row.citizenId && row.citizenId.trim() !== '') {
            // If CSV has citizenId, use it with CTZN prefix
            citizenId = `CTZN${row.citizenId.padStart(5, '0')}`;
          } else {
            // Generate unique citizenId if not provided in CSV
            let newId;
            do {
              newId = `CTZN${Math.floor(10000 + Math.random() * 90000)}`;
            } while (usedCitizenIds.has(newId));
            citizenId = newId;
          }
          
          // Check for duplicate
          if (usedCitizenIds.has(citizenId)) {
            console.log(`⚠️ Duplicate citizen ID skipped: ${citizenId} - ${row.fullName}`);
            duplicates++;
            continue;
          }
          
          usedCitizenIds.add(citizenId);

          // Map purok names to PRK IDs
          const purokMap = {
            'purok_uno': 'PRK001',
            'purok_dos': 'PRK002', 
            'purok_tres': 'PRK003',
            'purok_cuatro': 'PRK004',
            'purok_cinco': 'PRK005'
          };
          
          const purokId = purokMap[row.purokId] || 'PRK001';
          
          await db.collection('residents_master').doc(citizenId).set({
            citizen_id: citizenId,
            full_name: row.fullName,
            birth_date: row.birthday,
            address: `${row.purokId.replace('_', ' ').toUpperCase()}, Bogo City`,
            precinct_no: row.purokId.replace('purok_', ''),
            purok_id: purokId
          });
          
          console.log(`✅ ${citizenId}: ${row.fullName} → ${purokId}`);
          imported++;
        } catch (err) {
          console.error(`❌ Error importing ${row.fullName}:`, err.message);
          errors++;
        }
      }
      
      console.log(`\n📊 Import Summary:`);
      console.log(`   ✅ Success: ${imported}`);
      console.log(`   ⚠️ Duplicates: ${duplicates}`);
      console.log(`   ❌ Errors: ${errors}`);
      console.log(`   📝 Total: ${results.length}`);
      
      process.exit(0);
    } catch (err) {
      console.error('❌ Import failed:', err);
      process.exit(1);
    }
  });