import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import admin from "firebase-admin";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";

dotenv.config();

// Load firebase config for admin initialization
const firebaseConfigPath = path.join(process.cwd(), 'firebase-applet-config.json');
let firebaseConfig: any = {};
if (fs.existsSync(firebaseConfigPath)) {
  firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
}

// Initialize Firebase Admin
let adminApp: any;
let adminDb: any;
if (firebaseConfig.projectId) {
  const databaseId = firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)' 
    ? firebaseConfig.firestoreDatabaseId 
    : undefined;
  
  console.log(`Initializing Firebase Admin for project: ${firebaseConfig.projectId}, database: ${databaseId || '(default)'}`);
  
  try {
    // Try to initialize with explicit project ID and application default credentials
    adminApp = initializeApp({
      projectId: firebaseConfig.projectId,
      credential: admin.credential.applicationDefault(),
    });
    
    // Log the options used for initialization
    console.log("Firebase Admin App Options:", JSON.stringify(adminApp.options, null, 2));
    
    // For firebase-admin v13+, getFirestore(app, databaseId) is the correct way
    adminDb = databaseId ? getFirestore(adminApp, databaseId) : getFirestore(adminApp);
    
    console.log("Firebase Admin Firestore initialized successfully.");
    console.log("Firestore Settings:", JSON.stringify(adminDb._settings || {}, null, 2));
    
    // Test query immediately to verify permissions
    (async () => {
      try {
        console.log(`Running startup test query on 'classes' collection in project ${firebaseConfig.projectId}, database ${databaseId || '(default)'}...`);
        const testSnap = await adminDb.collection('classes').limit(1).get();
        console.log(`Startup test query successful. Found ${testSnap.size} classes.`);
      } catch (testErr: any) {
        console.error("Startup test query FAILED:", testErr.message);
        console.error("Error Code:", testErr.code);
        console.error("Error Details:", testErr.details);
        
        if (testErr.message.includes('PERMISSION_DENIED')) {
          console.error("CRITICAL: Service account lacks permissions to access Firestore.");
          console.error("Project ID:", firebaseConfig.projectId);
          console.error("Database ID:", databaseId || '(default)');
          
          // Check if we can list collections
          try {
            console.log("Attempting to list collections...");
            const collections = await adminDb.listCollections();
            console.log(`Successfully listed ${collections.length} collections.`);
            collections.forEach((c: any) => console.log(`- ${c.id}`));
          } catch (listErr: any) {
            console.error("List collections also FAILED:", listErr.message);
          }
        }
      }
    })();
  } catch (error) {
    console.error("Error initializing Firebase Admin:", error);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Email transporter (lazy initialization)
  let transporter: nodemailer.Transporter | null = null;

  function getTransporter() {
    if (!transporter) {
      const host = process.env.EMAIL_HOST;
      const port = process.env.EMAIL_PORT;
      const user = process.env.EMAIL_USER;
      const pass = process.env.EMAIL_PASS;

      if (!host || !port || !user || !pass) {
        console.warn("Email configuration is missing. Email notifications will be disabled.");
        return null;
      }

      transporter = nodemailer.createTransport({
        host,
        port: parseInt(port),
        secure: parseInt(port) === 465,
        auth: {
          user,
          pass,
        },
      });
    }
    return transporter;
  }

  // API Route: Send Email
  app.post("/api/send-email", async (req, res) => {
    const { to, subject, text, html } = req.body;

    if (!to || !subject || (!text && !html)) {
      return res.status(400).json({ error: "Missing required fields: to, subject, text/html" });
    }

    const emailTransporter = getTransporter();
    if (!emailTransporter) {
      return res.status(503).json({ error: "Email service not configured" });
    }

    try {
      await emailTransporter.sendMail({
        from: process.env.EMAIL_FROM || "adminemis@gmail.com",
        to,
        subject,
        text,
        html,
      });
      res.json({ success: true });
    } catch (error) {
      console.error("Error sending email:", error);
      res.status(500).json({ error: "Failed to send email" });
    }
  });

  // Automated Email Reminders
  async function checkAndSendReminders() {
    console.log("Checking for upcoming classes to send reminders...");
    if (!adminDb) {
      console.warn("Firebase Admin Firestore is not initialized. Reminders disabled.");
      return;
    }
    
    try {
      const db = adminDb;
      const emailTransporter = getTransporter();
      if (!emailTransporter) {
        console.warn("Email transporter not configured. Skipping reminders.");
        return;
      }

      const now = new Date();
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      // Query upcoming classes
      console.log("Querying 'classes' collection where status == 'upcoming'...");
      let classesSnap;
      try {
        classesSnap = await db.collection('classes')
          .where('status', '==', 'upcoming')
          .get();
      } catch (err: any) {
        console.error("Failed to query 'classes' collection:", err);
        if (err.message.includes('PERMISSION_DENIED')) {
          console.error("PERMISSION_DENIED: Check if the service account has access to the database and project.");
          console.error(`Current Database ID: ${adminDb.databaseId || '(default)'}`);
          console.error(`Current Project ID: ${adminDb.projectId || 'unknown'}`);
        }
        return;
      }

      console.log(`Found ${classesSnap.size} upcoming classes.`);

      for (const classDoc of classesSnap.docs) {
        const classData = classDoc.data();
        const startTime = new Date(classData.startTime);
        
        // Check if starting in ~24 hours and reminder not yet sent
        if (startTime > now && startTime <= tomorrow && !classData.reminderSent) {
          console.log(`Sending reminders for class: ${classData.title} (ID: ${classDoc.id})`);
          
          const enrolledLearners = classData.enrolledLearners || [];
          console.log(`Class has ${enrolledLearners.length} enrolled learners.`);
          
          for (const learnerId of enrolledLearners) {
            try {
              const userDoc = await db.collection('users').doc(learnerId).get();
              if (userDoc.exists) {
                const userData = userDoc.data();
                if (userData?.email) {
                  await emailTransporter.sendMail({
                    from: process.env.EMAIL_FROM || process.env.EMAIL_USER || "adminemis@gmail.com",
                    to: userData.email,
                    subject: `Reminder: Training Starting Tomorrow - ${classData.title}`,
                    text: `Hello ${userData.displayName || 'Learner'},\n\nThis is a reminder that your training "${classData.title}" is starting tomorrow at ${startTime.toLocaleString()}.\n\nInstitution: ${classData.skillingInstitution}\nMode: ${classData.deliveryMode}\n\nSee you there!`,
                    html: `<h1>Training Reminder</h1>
                           <p>Hello <strong>${userData.displayName || 'Learner'}</strong>,</p>
                           <p>This is a reminder that your training <strong>"${classData.title}"</strong> is starting tomorrow at <strong>${startTime.toLocaleString()}</strong>.</p>
                           <h3>Details:</h3>
                           <ul>
                             <li><strong>Institution:</strong> ${classData.skillingInstitution}</li>
                             <li><strong>Mode:</strong> ${classData.deliveryMode}</li>
                           </ul>
                           <p>See you there!</p>`
                  });
                  console.log(`Reminder sent to ${userData.email}`);
                }
              } else {
                console.warn(`User document not found for learnerId: ${learnerId}`);
              }
            } catch (err) {
              console.error(`Failed to send email to learner ${learnerId}:`, err);
            }
          }
          
          // Mark as reminder sent
          await classDoc.ref.update({ reminderSent: true });
          console.log(`Marked class ${classDoc.id} as reminder sent.`);
        }
      }
    } catch (error) {
      console.error("Error in checkAndSendReminders:", error);
    }
  }

  // Run reminders check every hour
  setInterval(checkAndSendReminders, 60 * 60 * 1000);
  // Also run once on startup (with a small delay to let server initialize)
  setTimeout(checkAndSendReminders, 10000);

  // Automated Job Matching Notifications
  let lastJobCheck = new Date();

  async function checkAndNotifyNewJobs() {
    console.log("Checking for new jobs to notify matching learners...");
    if (!adminDb) {
      console.warn("Firebase Admin Firestore is not initialized. Job notifications disabled.");
      return;
    }

    try {
      const db = adminDb;
      const emailTransporter = getTransporter();
      const now = new Date();

      // Query jobs created since last check
      const jobsSnap = await db.collection('jobs')
        .where('createdAt', '>', lastJobCheck.toISOString())
        .where('status', '==', 'open')
        .get();

      console.log(`Found ${jobsSnap.size} new jobs since ${lastJobCheck.toISOString()}.`);
      lastJobCheck = now;

      if (jobsSnap.empty) return;

      // Fetch all learners and their profiles
      const learnersSnap = await db.collection('users')
        .where('role', '==', 'learner')
        .get();

      for (const jobDoc of jobsSnap.docs) {
        const jobData = jobDoc.data();
        const requiredSkills = (jobData.requiredSkills || []).map((s: string) => s.toLowerCase());
        const requiredCerts = (jobData.requiredCertifications || []).map((s: string) => s.toLowerCase());
        const jobExp = jobData.yearsOfExperienceRequired || 0;
        const jobLevel = jobData.skillingLevelRequired?.toLowerCase() || 'basic';
        const jobType = jobData.jobType || 'remote';

        // Get employer info for location check if needed
        let employerCounty = "";
        if (jobType === 'on-site') {
          const employerSnap = await db.collection('users').doc(jobData.employerId).get();
          if (employerSnap.exists) {
            employerCounty = employerSnap.data().county || "";
          }
        }

        for (const learnerDoc of learnersSnap.docs) {
          const learnerData = learnerDoc.data();
          
          // Get learner profile for skills/interests
          const profileSnap = await db.collection('learnerProfiles').doc(learnerDoc.id).get();
          if (!profileSnap.exists) continue;
          
          const profileData = profileSnap.data();
          const learnerSkills = (profileData.skills || []).map((s: string) => s.toLowerCase());
          const learnerInterests = (profileData.interests || []).map((s: string) => s.toLowerCase());
          const learnerCerts = (profileData.certifications || []).map((c: any) => (c.courseTitle || "").toLowerCase());
          const learnerExp = profileData.yearsOfExperience || 0;
          const learnerLevel = profileData.skillingLevel?.toLowerCase() || 'basic';
          const learnerCounty = learnerData.county || "";

          // 1. Level Compatibility Check
          const levels = ['basic', 'intermediate', 'advanced'];
          const learnerLevelIdx = levels.indexOf(learnerLevel);
          const jobLevelIdx = levels.indexOf(jobLevel);
          
          if (learnerLevelIdx < jobLevelIdx) continue;

          // 2. Experience Check (Soft check for notification)
          if (learnerExp < jobExp - 1) continue; // Allow 1 year difference for notifications

          // 3. Location Check (for on-site jobs)
          if (jobType === 'on-site' && employerCounty && learnerCounty && employerCounty !== learnerCounty) {
            continue;
          }

          // 4. Weighted Skill Score
          let matchScore = 0;
          requiredSkills.forEach((skill: string) => {
            if (learnerSkills.includes(skill)) {
              matchScore += 3; // Direct skill match
            } else if (learnerInterests.includes(skill)) {
              matchScore += 1; // Interest match
            }
          });

          // 5. Certification Bonus
          requiredCerts.forEach((cert: string) => {
            if (learnerCerts.some((lc: string) => lc.includes(cert) || cert.includes(lc))) {
              matchScore += 2;
            }
          });

          // Threshold for notification
          const isMatch = matchScore >= 3;

          if (isMatch) {
            console.log(`Match found! Job: ${jobData.title} (Score: ${matchScore}) for Learner: ${learnerData.displayName}`);

            // 1. Create in-app notification
            await db.collection('notifications').add({
              userId: learnerDoc.id,
              title: "New Job Match!",
              message: `A new job "${jobData.title}" matches your profile (Match Score: ${matchScore}). Check it out!`,
              type: "job_match",
              relatedId: jobDoc.id,
              read: false,
              createdAt: new Date().toISOString()
            });

            // 2. Send email notification
            if (emailTransporter && learnerData.email) {
              try {
                await emailTransporter.sendMail({
                  from: process.env.EMAIL_FROM || process.env.EMAIL_USER || "adminemis@gmail.com",
                  to: learnerData.email,
                  subject: `New Job Opportunity: ${jobData.title}`,
                  text: `Hello ${learnerData.displayName || 'Learner'},\n\nWe found a new job posting that matches your skills: "${jobData.title}".\n\nDescription: ${jobData.description}\n\nLog in to e-MIS to apply!`,
                  html: `<h1>New Job Match!</h1>
                         <p>Hello <strong>${learnerData.displayName || 'Learner'}</strong>,</p>
                         <p>We found a new job posting that matches your skills: <strong>"${jobData.title}"</strong>.</p>
                         <p>${jobData.description}</p>
                         <p><a href="${process.env.APP_URL || 'https://ais-dev-5ubrz65fj2idpvfaogl4hu-30297835735.europe-west2.run.app'}">Log in to e-MIS to apply!</a></p>`
                });
                console.log(`Job notification email sent to ${learnerData.email}`);
              } catch (err) {
                console.error(`Failed to send job email to ${learnerData.email}:`, err);
              }
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in checkAndNotifyNewJobs:", error);
    }
  }

  // Run job check every 5 minutes
  setInterval(checkAndNotifyNewJobs, 5 * 60 * 1000);
  // Also run once on startup
  setTimeout(checkAndNotifyNewJobs, 15000);

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
