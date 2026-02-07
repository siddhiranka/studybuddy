import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyB8FHgzGgrnA69gQznqvt2I_CI41bU1Nzs",
  authDomain: "studybuddy-67b74.firebaseapp.com",
  projectId: "studybuddy-67b74",
  storageBucket: "studybuddy-67b74.firebasestorage.app",
  messagingSenderId: "205040027256",
  appId: "1:205040027256:web:180a51e10601de849bcf8d",
  measurementId: "G-M57ME2XWHH"
};

const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);

export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;