// add-puroks.js (UPDATED VERSION)
const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

const PUROKS = [
  { purokId: "PRK001", name: "Purok 1" },
  { purokId: "PRK002", name: "Purok 2" },
  { purokId: "PRK003", name: "Purok 3" },
  { purokId: "PRK004", name: "Purok 4" },
  { purokId: "PRK005", name: "Purok 5" }
];

(async () => {
  try {
    const batch = db.batch();
    for (const p of PUROKS) {
      const ref = db.collection('puroks').doc(p.purokId);
      batch.set(ref, { 
        name: p.name 
        // Remove the 'id' field since the document ID is already the purokId
      });
    }
    await batch.commit();
    console.log('✅ All puroks added with PRK001-PRK005 format!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err);
    process.exit(1);
  }
})();