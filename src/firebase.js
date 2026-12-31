import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

export const firebaseConfig = {
  apiKey: "AIzaSyDRE-K83LQwdSK5KHUEv1nt2N9liQsbj8c",
  authDomain: "nota-promedio.firebaseapp.com",
  projectId: "nota-promedio",
  storageBucket: "nota-promedio.firebasestorage.app",
  messagingSenderId: "891129550885",
  appId: "1:891129550885:web:bbed3cc38fa6db795d47cc",
  measurementId: "G-S8BCBHWTJ6",
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Analytics solo se carga en navegador y si el entorno lo soporta, sin romper el build.
export async function getSafeAnalytics() {
  if (typeof window === "undefined") return null;
  try {
    const { getAnalytics, isSupported } = await import("firebase/analytics");
    if (!(await isSupported())) return null;
    return getAnalytics(app);
  } catch (error) {
    console.warn("[notasU] Firebase Analytics no disponible:", error);
    return null;
  }
}
