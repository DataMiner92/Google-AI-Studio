import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { initializeFirestore, doc, getDoc, setDoc, collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, getDocFromServer, getDocs } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Use initializeFirestore with long polling for better connectivity in iframe environments
const databaseId = firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)' 
  ? firebaseConfig.firestoreDatabaseId 
  : undefined;

console.log(`Initializing Firestore with databaseId: ${databaseId || '(default)'}`);

export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
}, databaseId);

console.log(`Firestore initialized with database: ${databaseId || '(default)'}`);

export const googleProvider = new GoogleAuthProvider();

export const generateSystemId = () => {
  const prefix = 'EMIS';
  const randomNum = Math.floor(10000 + Math.random() * 90000);
  return `${prefix}-${randomNum}`;
};

let isSigningIn = false;

export const signInWithGoogle = async () => {
  if (isSigningIn) return;
  isSigningIn = true;
  
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    
    // Check if user exists in Firestore, if not create
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    const isAdminEmail = user.email === 'adminemis@gmail.com';
    
    if (!userSnap.exists()) {
      // Check if email already exists under a different UID (e.g. added by admin)
      const emailQuery = query(collection(db, 'users'), where('email', '==', user.email));
      const emailSnap = await getDocs(emailQuery);
      
      if (!emailSnap.empty) {
        // Email already exists! 
        const existingDoc = emailSnap.docs[0];
        const existingData = existingDoc.data();
        
        // If it's a different UID, we should migrate it to the Google UID
        if (existingDoc.id !== user.uid) {
          const oldId = existingDoc.id;
          await setDoc(userRef, {
            ...existingData,
            uid: user.uid,
            photoURL: user.photoURL || existingData.photoURL,
            displayName: user.displayName || existingData.displayName,
          });
          
          // Migrate profile documents if they exist
          const profileTypes = ['learnerProfiles', 'mentorProfiles', 'employerProfiles'];
          for (const type of profileTypes) {
            const oldProfileRef = doc(db, type, oldId);
            const profileSnap = await getDoc(oldProfileRef);
            if (profileSnap.exists()) {
              await setDoc(doc(db, type, user.uid), {
                ...profileSnap.data(),
                uid: user.uid
              });
              await deleteDoc(oldProfileRef);
            }
          }
          
          // Delete the old document that had a random ID
          await deleteDoc(doc(db, 'users', oldId));
        }
      } else {
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email,
          systemId: generateSystemId(),
          displayName: user.displayName,
          photoURL: user.photoURL,
          role: isAdminEmail ? 'admin' : 'learner',
          isProfileComplete: false,
          createdAt: new Date().toISOString()
        });
      }
    } else {
      const existingData = userSnap.data();
      const updates: any = {};
      if (!existingData?.systemId) {
        updates.systemId = generateSystemId();
      }
      if (isAdminEmail && existingData?.role !== 'admin') {
        updates.role = 'admin';
      } else if (!isAdminEmail && existingData?.role === 'admin') {
        updates.role = 'learner';
      }
      if (Object.keys(updates).length > 0) {
        await updateDoc(userRef, updates);
      }
    }
    return user;
  } catch (error: any) {
    if (error.code === 'auth/popup-blocked') {
      alert("Sign-in popup was blocked by your browser. Please allow popups for this site or open the app in a new tab.");
    } else if (error.code === 'auth/cancelled-popup-request') {
      console.log("Sign-in request was cancelled.");
    } else {
      console.error("Error signing in with Google", error);
      throw error;
    }
  } finally {
    isSigningIn = false;
  }
};

export const logout = () => signOut(auth);

// Test connection with retries
async function testConnection(retries = 5) {
  console.log("Starting Firestore connection test...");
  for (let i = 0; i < retries; i++) {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      console.log("Firestore connection successful.");
      return;
    } catch (error: any) {
      if (error.message.includes('the client is offline')) {
        console.warn(`Firestore connection attempt ${i + 1} failed: Client is offline. Retrying in 3s...`);
        await new Promise(resolve => setTimeout(resolve, 3000));
      } else {
        // Other errors are fine, usually just means the 'test/connection' doc doesn't exist
        console.log("Firestore reached (document may not exist). Error: ", error.message);
        return;
      }
    }
  }
  console.error("Please check your Firebase configuration. The client remains offline after 5 retries.");
}
testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
