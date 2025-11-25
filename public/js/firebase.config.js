// firebase-config.js
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyDLQHTijgVX1N39kXS_VIIXgHsSzFMI_Yw",
  authDomain: "salinkuwenta-brgy.firebaseapp.com",
  projectId: "salinkuwenta-brgy",
  storageBucket: "salinkuwenta-brgy.firebasestorage.app",
  messagingSenderId: "1032887981188",
  appId: "1:1032887981188:web:6e6f971c286502b914ded1",
  measurementId: "G-RTLY8J741F"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

export { auth, db, storage };