
import { initializeApp } from "firebase-admin/app";
import admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";

const config = JSON.parse(fs.readFileSync("firebase-applet-config.json", "utf8"));

async function run() {
  console.log("--- Firebase Admin Test ---");
  console.log("Project ID from config:", config.projectId);
  console.log("Database ID from config:", config.firestoreDatabaseId);
  
  // Test 1: Default initialization
  console.log("\nTest 1: Default initialization");
  try {
    const app = initializeApp();
    console.log("Default App Project ID:", app.options.projectId);
    const db = getFirestore(app);
    const snap = await db.collection('classes').limit(1).get();
    console.log("Success! Found", snap.size, "documents.");
  } catch (e: any) {
    console.error("Failed:", e.message);
  }

  // Test 5: Write to Firestore
  console.log("\nTest 5: Write to Firestore");
  try {
    const app = initializeApp({
      projectId: config.projectId,
      credential: admin.credential.applicationDefault(),
    }, "write-app");
    const db = getFirestore(app, config.firestoreDatabaseId);
    const docRef = db.collection('classes').doc('test-doc');
    await docRef.set({ name: 'Test Class', createdAt: admin.firestore.FieldValue.serverTimestamp() });
    console.log("Success! Document written to 'classes/test-doc'.");
    
    const snap = await docRef.get();
    console.log("Success! Read back document:", snap.data());
  } catch (e: any) {
    console.error("Failed:", e.message);
    console.error("Error Code:", e.code);
  }
}

run();
