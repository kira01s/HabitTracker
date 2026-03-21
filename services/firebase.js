import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyB6WUrVBsuk7HWvhzEj7ZkuSkJLAIXq1c0",
  authDomain: "habittracker-774f2.firebaseapp.com",
  projectId: "habittracker-774f2",
  storageBucket: "habittracker-774f2.firebasestorage.app",
  messagingSenderId: "778739594055",
  appId: "1:778739594055:web:a1064c40fc37e407051262",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
