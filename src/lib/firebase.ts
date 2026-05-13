import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { getFirestore, collection, doc, getDoc, setDoc, updateDoc, deleteDoc, query, where, onSnapshot, serverTimestamp, orderBy } from 'firebase/firestore';

// Fallback mock for when Firebase setup is pending/failed
const mockConfig = {
  apiKey: "mock-api-key",
  authDomain: "mock-auth-domain",
  projectId: "mock-project-id",
  storageBucket: "mock-storage-bucket",
  messagingSenderId: "mock-sender-id",
  appId: "mock-app-id",
  firestoreDatabaseId: "(default)"
};

// Safe optional import of firebase config
const configs = import.meta.glob('../../firebase-applet-config.json', { eager: true });
// @ts-ignore
const importedConfig = (Object.values(configs)[0] as any)?.default;

export const isFirebaseConfigured = !!importedConfig && importedConfig.apiKey !== "mock-api-key";

const firebaseConfig = importedConfig || mockConfig;

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);

// Auth Helpers
export const loginWithGoogle = async () => {
  if (!isFirebaseConfigured) {
    throw new Error("Firebase is not fully configured. Please ensure setup is complete.");
  }
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (error: any) {
    if (error.code === 'auth/cancelled-popup-request') {
      console.warn("Sign-in popup was cancelled or overlapping request.");
    }
    throw error;
  }
};
export const logout = () => signOut(auth);

export { onAuthStateChanged, collection, doc, getDoc, setDoc, updateDoc, deleteDoc, query, where, onSnapshot, serverTimestamp, orderBy };
export type { FirebaseUser };
