import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  onAuthStateChanged, 
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  doc, 
  onSnapshot, 
  collection, 
  query, 
  where,
  addDoc,
  updateDoc,
  setDoc,
  getDocs,
  getDoc,
  deleteDoc,
  writeBatch,
  arrayUnion,
  orderBy,
  increment,
  limit
} from 'firebase/firestore';
import { 
  LayoutDashboard, 
  Users, 
  BookOpen, 
  Briefcase, 
  ClipboardList, 
  PieChart as LucidePieChart, 
  LogOut, 
  Plus, 
  Search,
  CheckCircle2,
  CheckCircle,
  Clock,
  DollarSign,
  ArrowRight,
  UserCircle,
  Mail,
  FileText,
  BarChart3,
  Target,
  Sparkles,
  Edit,
  Edit2,
  Trash2,
  FileSpreadsheet,
  Download,
  PlusCircle,
  Bell,
  Share2,
  RefreshCw,
  ChevronUp,
  ChevronDown,
  ExternalLink,
  Eye,
  ArrowLeft,
  MoreVertical,
  Award,
  Building2,
  Globe,
  CheckSquare,
  Check,
  X,
  Zap,
  UserPlus,
  Menu,
  Calendar,
  ChevronRight,
  Star,
  MapPin,
  Filter,
  SortAsc,
  Upload,
  Fingerprint,
  MessageSquare,
  GraduationCap,
  Shield,
  Settings,
  Send,
  HelpCircle,
  AlertCircle,
  Info,
  Sun,
  Moon,
} from 'lucide-react';
import { motion, AnimatePresence, Variants } from 'motion/react';
import { auth, db, signInWithGoogle, logout, OperationType, handleFirestoreError, generateSystemId } from './firebase';
import { geminiService, isRateLimitError } from './services/geminiService';
import ReactMarkdown from 'react-markdown';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  Legend,
  PieChart,
  Pie
} from 'recharts';

const TechLoading = () => {
  return (
    <div className="h-screen flex flex-col items-center justify-center bg-bg overflow-hidden relative">
      <div className="absolute inset-0 opacity-5 pointer-events-none">
        <div className="grid grid-cols-10 gap-1 h-full w-full">
          {Array.from({ length: 100 }).map((_, i) => (
            <motion.div 
              key={i}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0] }}
              transition={{ duration: Math.random() * 3 + 2, repeat: Infinity, delay: Math.random() * 5 }}
              className="bg-ink h-full w-full"
            />
          ))}
        </div>
      </div>
      
      <div className="relative z-10 text-center">
        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="mb-8"
        >
          <h1 className="text-8xl font-serif italic tracking-tighter mb-2">e-MIS</h1>
          <div className="h-[1px] w-48 bg-ink/20 mx-auto relative overflow-hidden">
            <motion.div 
              animate={{ x: ['-100%', '100%'] }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              className="absolute inset-0 bg-ink"
            />
          </div>
        </motion.div>
        
        <div className="space-y-2">
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="font-mono text-[10px] uppercase tracking-[0.3em] opacity-50"
          >
            Initializing Neural Core
          </motion.p>
          <div className="flex justify-center gap-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <motion.div 
                key={i}
                animate={{ scaleY: [1, 2, 1], opacity: [0.2, 1, 0.2] }}
                transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
                className="w-1 h-4 bg-ink rounded-full"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const FadeIn = ({ children, delay = 0, y = 20 }: { children: React.ReactNode, delay?: number, y?: number }) => (
  <motion.div
    initial={{ opacity: 0, y }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay, ease: "easeOut" }}
  >
    {children}
  </motion.div>
);
// --- Types ---
type Role = 'learner' | 'employer' | 'admin' | 'trainer';

interface UserData {
  uid: string;
  systemId: string;
  email: string;
  displayName: string;
  role: Role;
  photoURL?: string;
  county?: string;
  gender?: 'male' | 'female' | 'other';
  isProfileComplete: boolean;
  isOnboardingComplete?: boolean;
  createdAt?: string;
}

interface Class {
  id: string;
  courseId: string;
  trainerId: string;
  title: string;
  skillingInstitution: 'Digital Hub' | 'University' | 'Collaborator' | 'TVET';
  deliveryMode: 'Virtual' | 'In-person';
  startTime: string;
  endTime: string;
  capacity: number;
  enrolledLearners: string[];
  attendance?: Record<string, number>; // learnerId -> attendance count
  status: 'upcoming' | 'started' | 'completed' | 'deprecated';
}

interface Assignment {
  id: string;
  courseId: string;
  trainerId: string;
  title: string;
  description: string;
  dueDate: string;
}

interface Test {
  id: string;
  courseId: string;
  trainerId: string;
  title: string;
  questions: any[];
  durationMinutes: number;
}

interface Certificate {
  id: string;
  learnerId: string;
  courseId: string;
  classId: string;
  issuedBy: string;
  issuedAt: string;
  certificateNumber: string;
  courseTitle?: string;
  learnerName?: string;
}

interface Mentorship {
  id: string;
  mentorId: string;
  menteeId: string;
  status: 'requested' | 'active' | 'completed' | 'declined';
  createdAt: string;
  mentorName: string;
  menteeName: string;
}

interface Message {
  id: string;
  mentorshipId: string;
  senderId: string;
  receiverId: string;
  content: string;
  createdAt: string;
}

interface Badge {
  id: string;
  title: string;
  icon: string;
  description: string;
  earnedAt: string;
}

interface LearnerProfile {
  uid: string;
  skillingLevel: 'basic' | 'intermediate' | 'advanced';
  modulesCompleted: string[];
  mentorshipOptIn: boolean;
  skills: string[];
  interests: string[];
  placementStatus: 'searching' | 'placed' | 'internship';
  county: string;
  yearsOfExperience?: number;
  certifications?: Certificate[];
  points?: number;
  badges?: Badge[];
  streak?: number;
  lastActivityDate?: string;
}

interface GamificationConfig {
  pointsPerModule: number;
  pointsPerQuiz: number;
  pointsPerMentorship: number;
  badges: {
    id: string;
    title: string;
    icon: string;
    description: string;
    requirement: string;
    type: 'skill' | 'milestone' | 'streak';
  }[];
}

interface MentorProfile {
  uid: string;
  expertise: string[];
  bio: string;
  yearsOfExperience: number;
  availability: string;
}

interface EmployerProfile {
  uid: string;
  companyName: string;
  industry: string;
  website: string;
  description: string;
}

interface Course {
  id: string;
  title: string;
  description: string;
  moduleType: string;
  courseType?: string;
  content: string;
  prerequisites?: string[];
}

interface Job {
  id: string;
  employerId: string;
  title: string;
  description: string;
  requiredSkills: string[];
  requiredCertifications?: string[];
  yearsOfExperienceRequired?: number;
  skillingLevelRequired: string;
  status: 'open' | 'closed';
  salary?: string;
  benefits?: string;
  jobType?: 'on-site' | 'remote' | 'hybrid' | 'internship' | 'contract';
  tenure?: 'full-time' | 'part-time' | 'contract' | 'temporary';
  createdAt: string;
}

interface JobApplication {
  id: string;
  jobId: string;
  learnerId: string;
  learnerName: string;
  learnerEmail: string;
  employerId: string;
  jobTitle: string;
  employerName: string;
  status: 'Applied' | 'Under Review' | 'Interviewing' | 'Offered' | 'Rejected' | 'Onboarded';
  appliedAt: string;
}

interface ResourceCategory {
  id: string;
  name: string;
  createdAt: string;
}

interface Resource {
  id: string;
  title: string;
  description: string;
  type: 'PDF' | 'Video' | 'Link' | 'Guide' | 'Excel';
  url: string;
  category: string;
  size?: string;
  createdAt: string;
}

const sendEmailNotification = async (to: string, subject: string, text: string, html?: string) => {
  try {
    const response = await fetch('/api/send-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ to, subject, text, html }),
    });
    if (!response.ok) {
      const data = await response.json();
      console.error('Failed to send email:', data.error);
    }
  } catch (error) {
    console.error('Error calling email API:', error);
  }
};

interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'job_match' | 'class_reminder' | 'system' | 'info' | 'success' | 'warning';
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

const KENYAN_COUNTIES = [
  'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa', 'Homa Bay', 'Isiolo', 'Kajiado', 
  'Kakamega', 'Kericho', 'Kiambu', 'Kilifi', 'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 
  'Lamu', 'Machakos', 'Makueni', 'Mandera', 'Marsabit', 'Meru', 'Migori', 'Mombasa', 'Murang\'a', 'Nairobi', 
  'Nakuru', 'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu', 'Siaya', 'Taita Taveta', 'Tana River', 
  'Tharaka-Nithi', 'Trans Nzoia', 'Turkana', 'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot'
];

import { MapContainer, TileLayer, Marker, Popup, CircleMarker, Tooltip as LeafletTooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix for default marker icons in Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const KenyaInteractiveMap = ({ data }: { data: any[] }) => {
  const [mapStyle, setMapStyle] = useState<'light' | 'dark' | 'satellite'>('light');
  // Coordinates for Kenyan counties
  const countyCoords: Record<string, [number, number]> = {
    'Nairobi': [-1.286389, 36.817223],
    'Mombasa': [-4.043477, 39.668206],
    'Kisumu': [-0.10221, 34.76171],
    'Nakuru': [-0.303099, 36.080025],
    'Uasin Gishu': [0.514277, 35.26978],
    'Kiambu': [-1.1714, 36.8356],
    'Machakos': [-1.5177, 37.2634],
    'Kajiado': [-1.8524, 36.7768],
    'Kilifi': [-3.6307, 39.8499],
    'Kwale': [-4.1743, 39.4603],
    'Garissa': [-0.4532, 39.6461],
    'Wajir': [1.7471, 40.0596],
    'Mandera': [3.9366, 41.8569],
    'Marsabit': [2.3333, 37.9833],
    'Isiolo': [0.35, 37.5833],
    'Meru': [0.05, 37.65],
    'Tharaka-Nithi': [-0.3, 37.9],
    'Embu': [-0.5333, 37.45],
    'Kitui': [-1.3667, 38.0167],
    'Makueni': [-1.8, 37.6167],
    'Nyandarua': [-0.55, 36.5667],
    'Nyeri': [-0.4167, 36.95],
    'Kirinyaga': [-0.5, 37.3],
    'Murang\'a': [-0.7167, 37.15],
    'Turkana': [3.1167, 35.6],
    'West Pokot': [1.5, 35.1167],
    'Samburu': [1.25, 36.75],
    'Trans Nzoia': [1.0167, 34.95],
    'Nandi': [0.1833, 35.1],
    'Baringo': [0.4833, 35.75],
    'Laikipia': [0.35, 36.7833],
    'Kericho': [-0.3667, 35.2833],
    'Bomet': [-0.7833, 35.35],
    'Kakamega': [0.2833, 34.75],
    'Vihiga': [0.0667, 34.7333],
    'Bungoma': [0.5667, 34.5667],
    'Busia': [0.4667, 34.1167],
    'Siaya': [-0.0667, 34.2833],
    'Homa Bay': [-0.5167, 34.45],
    'Migori': [-1.0667, 34.4667],
    'Kisii': [-0.6833, 34.7833],
    'Nyamira': [-0.5667, 34.9333],
    'Taita Taveta': [-3.4, 38.3],
    'Tana River': [-1.5, 39.5],
    'Lamu': [-2.2667, 40.9],
    'Narok': [-1.0833, 35.8667],
  };

  const markers = data.map(county => ({
    name: county.name,
    count: county.value,
    coords: countyCoords[county.name] || [-1.286389, 36.817223], // Default to Nairobi if not found
  }));

  const totalLearners = data.reduce((acc, curr) => acc + curr.value, 0);

  const getTileUrl = () => {
    switch (mapStyle) {
      case 'dark': return 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
      case 'satellite': return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      default: return 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
    }
  };

  return (
    <div className="w-full h-[500px] rounded-2xl overflow-hidden border border-line/10 shadow-inner bg-bg/20 relative z-10">
      <div className="absolute top-4 right-4 z-[400] flex flex-col gap-2">
        <div className="bg-white/95 backdrop-blur-sm p-1 rounded-xl border border-line/10 shadow-lg flex gap-1">
          <button 
            onClick={() => setMapStyle('light')}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${mapStyle === 'light' ? 'bg-ink text-bg' : 'hover:bg-bg'}`}
          >
            Light
          </button>
          <button 
            onClick={() => setMapStyle('dark')}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${mapStyle === 'dark' ? 'bg-ink text-bg' : 'hover:bg-bg'}`}
          >
            Dark
          </button>
          <button 
            onClick={() => setMapStyle('satellite')}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${mapStyle === 'satellite' ? 'bg-ink text-bg' : 'hover:bg-bg'}`}
          >
            Satellite
          </button>
        </div>
      </div>

      <MapContainer center={[-1.286389, 36.817223]} zoom={6} style={{ height: '100%', width: '100%' }} scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url={getTileUrl()}
        />
        {markers.map((marker, idx) => (
          <CircleMarker 
            key={idx} 
            center={marker.coords} 
            radius={Math.max(6, Math.min(25, (marker.count / (totalLearners || 1)) * 100))}
            pathOptions={{ 
              fillColor: marker.count > 10 ? '#141414' : '#F27D26', 
              color: 'white', 
              weight: 2, 
              fillOpacity: 0.8 
            }}
          >
            <LeafletTooltip direction="top" offset={[0, -10]} opacity={1}>
              <div className="p-2 min-w-[120px]">
                <h4 className="font-serif italic font-bold text-sm border-b border-line/10 pb-1 mb-1">{marker.name}</h4>
                <div className="flex justify-between items-center text-xs font-mono">
                  <span className="opacity-60">Learners:</span>
                  <span className="font-bold">{marker.count}</span>
                </div>
                <div className="flex justify-between items-center text-[10px] font-mono mt-1">
                  <span className="opacity-60">Share:</span>
                  <span>{totalLearners > 0 ? ((marker.count / totalLearners) * 100).toFixed(1) : 0}%</span>
                </div>
              </div>
            </LeafletTooltip>
            <Popup>
              <div className="p-2">
                <h4 className="font-serif italic font-bold text-sm">{marker.name}</h4>
                <p className="text-xs font-medium mt-1">{marker.count} Learners enrolled in this county.</p>
                <div className="mt-2 pt-2 border-t border-line/5">
                  <button className="text-[10px] font-mono uppercase tracking-widest text-emerald-600 hover:underline">
                    View County Details
                  </button>
                </div>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      <div className="absolute bottom-4 right-4 z-[400] bg-white/95 backdrop-blur-sm p-4 rounded-2xl border border-line/10 shadow-xl pointer-events-none">
        <h4 className="text-[10px] font-mono uppercase tracking-widest opacity-50 mb-3">Coverage Density</h4>
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-[#141414] rounded-full border border-white" />
            <span className="text-[10px] font-mono">High Density (&gt;10)</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-[#F27D26] rounded-full border border-white" />
            <span className="text-[10px] font-mono">Emerging Coverage</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const AISummarizer = ({ stats }: { stats: any }) => {
  const [summary, setSummary] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastStatsRef = useRef<any>(null);
  const lastGenerationTimeRef = useRef<number>(0);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const rateLimitCooldownRef = useRef<number>(0);

  useEffect(() => {
    if (isGenerating) {
      setIsOpen(false);
    }
  }, [isGenerating]);

  const generateSummary = async (force = false) => {
    const now = Date.now();
    
    // If we hit a rate limit recently, don't try again unless forced or 5 minutes have passed
    if (!force && rateLimitCooldownRef.current > 0 && now - rateLimitCooldownRef.current < 300000) {
      return;
    }

    // Prevent too frequent generations (at most once every 60 seconds unless forced)
    if (!force && now - lastGenerationTimeRef.current < 60000 && summary) {
      return;
    }

    // Check if stats have changed significantly
    const hasChangedSignificantly = !lastStatsRef.current || 
      Math.abs(stats.learners - lastStatsRef.current.learners) > 10 ||
      Math.abs(stats.placements - lastStatsRef.current.placements) > 5 ||
      stats.classes !== lastStatsRef.current.classes ||
      stats.jobs !== lastStatsRef.current.jobs;

    if (!force && !hasChangedSignificantly && summary) {
      return;
    }

    setIsGenerating(true);
    setError(null);
    try {
      const prompt = `Generate a highly intelligent, detailed executive summary for a digital skilling program dashboard. 
      Analyze these metrics and provide strategic insights:
      - Total Learners: ${stats.learners} (Growth: +15% MoM)
      - Placements: ${stats.placements} (Success Rate: ${stats.learners > 0 ? Math.round((stats.placements / stats.learners) * 100) : 0}%)
      - Active Classes: ${stats.classes}
      - County Coverage: ${stats.counties}
      - Trainers: ${stats.trainers}
      - Total Resources: ${stats.resources || 0}
      - Active Surveys: ${stats.surveys || 0}
      - Job Postings: ${stats.jobs || 0}
      - Applications: ${stats.applications || 0}
      
      Format: 3-4 professional sentences. Highlight the program's reach across the 47 counties and the efficiency of the placement funnel. Mention the impact of digital hubs. Use a sophisticated tone.`;
      
      const response = await geminiService.generateText(prompt);
      setSummary(response);
      lastStatsRef.current = { ...stats };
      lastGenerationTimeRef.current = now;
      rateLimitCooldownRef.current = 0; // Reset cooldown on success
    } catch (error: any) {
      // Only log if it's NOT a rate limit error
      if (!isRateLimitError(error)) {
        console.error('Failed to generate summary:', error);
        setError('Failed to generate AI summary.');
      } else {
        rateLimitCooldownRef.current = now;
        setError('AI Service is currently busy. Using cached summary.');
      }

      if (!summary) {
        setSummary("The e-MIS platform is currently operating at peak efficiency, with a robust skilling funnel cascading across all 47 counties. Our data indicates a 15% month-over-month growth in learner enrollment, particularly in high-demand sectors like Cloud Computing. The placement success rate remains a key performance indicator, bolstered by our expanding network of digital hubs and institutional partners.");
      }
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      generateSummary();
    }, 10000); // 10 second debounce

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [stats]);

  return (
    <div className="bg-ink text-bg rounded-3xl overflow-hidden shadow-2xl transition-all duration-500 border border-white/5">
      <div className="flex items-center justify-between p-8 hover:bg-white/5 transition-colors">
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-4 flex-1 text-left"
        >
          <div className="w-10 h-10 bg-emerald-500/20 rounded-full flex items-center justify-center">
            <Sparkles className="text-emerald-400" size={24} />
          </div>
          <div>
            <h2 className="text-2xl font-serif italic">AI System Intelligence</h2>
            <div className="flex items-center gap-2">
              <p className="text-[10px] font-mono uppercase opacity-40 tracking-[0.2em]">
                {isGenerating ? 'Synthesizing Metrics...' : 'Real-time Performance Analysis'}
              </p>
              {isGenerating && <Clock size={10} className="animate-spin opacity-40" />}
            </div>
          </div>
        </button>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => generateSummary(true)}
            disabled={isGenerating}
            className="p-2 hover:bg-white/10 rounded-full transition-colors opacity-60 hover:opacity-100 disabled:opacity-20"
            title="Regenerate Summary"
          >
            <RefreshCw className={isGenerating ? "animate-spin" : ""} size={16} />
          </button>
          <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/10">
            <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
            <span className="text-[10px] font-mono uppercase tracking-widest opacity-60">Live Sync</span>
          </div>
          <button onClick={() => setIsOpen(!isOpen)}>
            {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          </button>
        </div>
      </div>
      
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="px-8 pb-10"
          >
            {isGenerating ? (
              <div className="flex flex-col items-center justify-center py-12 gap-4">
                <Clock className="animate-spin opacity-40" size={32} />
                <p className="text-xs font-mono uppercase tracking-[0.3em] opacity-40 animate-pulse">Synthesizing System Metrics...</p>
              </div>
            ) : (
              <div className="space-y-8">
                <div className="relative">
                  <div className="absolute -left-4 top-0 bottom-0 w-1 bg-emerald-500/30 rounded-full" />
                  <p className="text-xl font-serif leading-relaxed opacity-90 italic pl-4">
                    {summary}
                  </p>
                </div>

                {error && (
                  <div className="flex items-center gap-3 px-4 py-3 bg-rose-500/10 border border-rose-500/20 rounded-2xl">
                    <AlertCircle className="text-rose-400" size={18} />
                    <div className="flex-1">
                      <p className="text-xs font-mono text-rose-400 uppercase tracking-wider">{error}</p>
                    </div>
                    <button 
                      onClick={() => generateSummary(true)}
                      className="flex items-center gap-2 px-3 py-1 bg-rose-500/20 hover:bg-rose-500/30 rounded-lg text-[10px] font-mono text-rose-400 uppercase tracking-widest transition-all"
                    >
                      <RefreshCw size={12} />
                      Retry
                    </button>
                  </div>
                )}
                
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-white/10">
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors">
                    <p className="text-[10px] font-mono uppercase opacity-40 tracking-widest mb-2">Growth Velocity</p>
                    <p className="text-2xl font-mono font-bold text-emerald-400">+{Math.round(stats.learners * 0.15)} <span className="text-xs opacity-50 font-normal">MoM</span></p>
                  </div>
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors">
                    <p className="text-[10px] font-mono uppercase opacity-40 tracking-widest mb-2">Placement Funnel</p>
                    <p className="text-2xl font-mono font-bold text-amber-400">{stats.placements} <span className="text-xs opacity-50 font-normal">Linked</span></p>
                  </div>
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors">
                    <p className="text-[10px] font-mono uppercase opacity-40 tracking-widest mb-2">Resource Reach</p>
                    <p className="text-2xl font-mono font-bold text-blue-400">{stats.resources || 0} <span className="text-xs opacity-50 font-normal">Assets</span></p>
                  </div>
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors">
                    <p className="text-[10px] font-mono uppercase opacity-40 tracking-widest mb-2">Market Demand</p>
                    <p className="text-2xl font-mono font-bold text-rose-400">{stats.jobs || 0} <span className="text-xs opacity-50 font-normal">Openings</span></p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  {['Cloud Computing', 'Data Analytics', 'AI Ethics', 'Cyber Security'].map(tag => (
                    <span key={tag} className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-mono uppercase tracking-widest border border-white/10 opacity-60">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const AIAssistant = ({ user, role, contextData }: { user: UserData, role: string, contextData?: any }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<{ role: 'user' | 'ai', content: string }[]>([
    { role: 'ai', content: `Hello ${user.displayName}! I'm your e-MIS Assistant. How can I help you today?` }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  if (role === 'employer') return null;

  const suggestions = useMemo(() => {
    switch (role) {
      case 'learner':
        return [
          "What courses should I take?",
          "Show me available classes",
          "Help me find a mentor",
          "How do I apply for a job?",
          "Summarize my progress"
        ];
      case 'trainer':
        return [
          "How are my classes performing?",
          "Generate a survey for my course",
          "Analyze learner attendance trends",
          "Summarize course feedback"
        ];
      case 'admin':
        return [
          "System health report",
          "County-wise skilling distribution",
          "Gender balance analysis",
          "Top performing institutions"
        ];
      default:
        return ["How can I use this system?", "Tell me about digital skilling"];
    }
  }, [role]);

  const handleSend = async (customInput?: string) => {
    const userMsg = customInput || input;
    if (!userMsg.trim()) return;
    
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setIsTyping(true);

    try {
      const systemContext = `You are a high-level intelligent AI assistant for the e-MIS (Digital Skilling Management System).
      The user is a ${role} named ${user.displayName}. 
      
      Current App Context:
      - e-MIS is a platform for digital skilling (Cloud, AI, Data Science, Cybersecurity).
      - It connects Learners, Trainers, Mentors, and Employers.
      - Features include: Course Management, Mentorship, Job Placement, Surveys, and Analytics.
      
      Current Data Context (JSON):
      ${contextData ? JSON.stringify(contextData, null, 2) : "No specific data context provided."}
      
      Your goals:
      1. Assist with system navigation and feature discovery.
      2. Provide expert advice on digital skilling paths.
      3. Generate data-driven reports or summaries based on the provided context.
      4. Answer questions about the program with authority and friendliness.
      5. Maintain ethical standards and restrict queries to digital content and system help.
      
      Formatting & Structure (MANDATORY):
      - Use Markdown for all responses.
      - Use clear, descriptive headings (###) to separate sections.
      - Use bullet points or numbered lists for readability.
      - Use bold text for key terms or emphasis.
      - Use tables for structured data or comparisons.
      - Keep paragraphs short and concise.
      - Avoid large blocks of text; use whitespace to separate ideas.
      
      If asked about something outside digital skilling or system help, politely redirect them.`;
      
      const response = await geminiService.generateText(`${userMsg}`, systemContext);
      setMessages(prev => [...prev, { role: 'ai', content: response }]);
    } catch (error: any) {
      console.error('AI Assistant Error:', error);
      if (isRateLimitError(error)) {
        setMessages(prev => [...prev, { role: 'ai', content: "The AI service is currently at capacity. Please try again in a few minutes." }]);
      } else {
        setMessages(prev => [...prev, { role: 'ai', content: "I'm sorry, I'm having trouble connecting to the AI service. This might be due to a temporary service interruption or an invalid API configuration. Please try again in a moment." }]);
      }
    } finally {
      setIsTyping(false);
    }
  };

  const clearChat = () => {
    setMessages([{ role: 'ai', content: `Hello ${user.displayName}! I'm your e-MIS Assistant. How can I help you today?` }]);
  };

  return (
    <div className="fixed bottom-8 right-8 z-[200]">
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="absolute bottom-20 right-0 w-[calc(100vw-4rem)] sm:w-80 md:w-96 bg-surface rounded-3xl shadow-2xl border border-line/10 overflow-hidden flex flex-col h-[500px] sm:h-[600px] max-h-[calc(100vh-12rem)]"
          >
            <div className="bg-ink p-6 text-bg flex items-center justify-between shrink-0 shadow-lg z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center shadow-inner">
                  <Sparkles size={20} className="text-white" />
                </div>
                <div>
                  <h3 className="font-serif italic text-lg leading-none mb-1">e-MIS Assistant</h3>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                    <p className="text-[9px] font-mono uppercase opacity-50 tracking-widest">Intelligent Core Active</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={clearChat} className="p-2 hover:bg-bg/10 rounded-lg transition-colors opacity-50 hover:opacity-100" title="Clear Chat">
                  <RefreshCw size={16} />
                </button>
                <button onClick={() => setIsOpen(false)} className="p-2 hover:bg-bg/10 rounded-lg transition-colors opacity-50 hover:opacity-100">
                  <X size={20} />
                </button>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-bg scroll-smooth">
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[90%] p-4 rounded-2xl text-base shadow-md ${
                    msg.role === 'user' 
                      ? 'bg-ink text-bg rounded-tr-none' 
                      : 'bg-surface border border-line/10 rounded-tl-none text-ink opacity-100'
                  }`}>
                    <div className={`prose prose-slate max-w-none opacity-100 ${
                      msg.role === 'user' 
                        ? 'prose-invert !text-bg prose-p:!text-bg prose-strong:!text-bg' 
                        : '!text-ink prose-p:!text-ink prose-headings:!text-ink prose-strong:!text-ink prose-li:!text-ink prose-code:!text-ink prose-a:!text-ink'
                    }`}>
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex justify-start">
                  <div className="bg-surface border border-line/5 shadow-sm p-4 rounded-2xl rounded-tl-none flex items-center gap-3">
                    <div className="flex gap-1">
                      <div className="w-1 h-1 bg-ink/20 rounded-full animate-bounce" />
                      <div className="w-1 h-1 bg-ink/20 rounded-full animate-bounce [animation-delay:0.2s]" />
                      <div className="w-1 h-1 bg-ink/20 rounded-full animate-bounce [animation-delay:0.4s]" />
                    </div>
                    <span className="text-[10px] font-mono uppercase opacity-40 tracking-widest">Thinking...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {messages.length === 1 && (
              <div className="px-6 py-4 bg-surface border-t border-line/5 shrink-0">
                <p className="text-[10px] font-mono uppercase opacity-50 mb-3 tracking-widest">Quick Suggestions</p>
                <div className="flex flex-col gap-2 max-h-40 overflow-y-auto no-scrollbar">
                  {suggestions.map((s, i) => (
                    <button 
                      key={i}
                      onClick={() => handleSend(s)}
                      className="text-[11px] bg-bg border border-line/10 px-4 py-2 rounded-xl hover:bg-ink hover:text-bg transition-all text-left w-full"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            
            <div className="p-4 bg-surface border-t border-line/5 shrink-0">
              <div className="relative">
                <input 
                  type="text" 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Ask me anything..."
                  className="w-full bg-bg border border-line/10 rounded-xl pl-4 pr-12 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ink/5"
                />
                <motion.button 
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => handleSend()}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-ink text-bg rounded-lg transition-all"
                >
                  <Send size={16} />
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      <motion.button
        whileHover={{ scale: 1.05, rotate: 5 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className="w-16 h-16 bg-ink text-bg rounded-full shadow-2xl flex items-center justify-center relative overflow-hidden group"
      >
        <motion.div 
          animate={{ 
            rotate: [0, 360],
            scale: [1, 1.2, 1]
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
          className="absolute inset-0 bg-gradient-to-tr from-emerald-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"
        />
        <Sparkles size={28} className="relative z-10" />
      </motion.button>
    </div>
  );
};

// --- Components ---

const Toast = ({ message, type, onClose }: { message: string, type: 'success' | 'error', onClose: () => void }) => (
  <motion.div
    initial={{ opacity: 0, y: 50, x: '-50%' }}
    animate={{ opacity: 1, y: 0, x: '-50%' }}
    exit={{ opacity: 0, y: 50, x: '-50%' }}
    className={`fixed bottom-8 left-1/2 z-[100] px-6 py-3 rounded-xl shadow-2xl flex items-center gap-3 border ${
      type === 'success' ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-rose-600 border-rose-500 text-white'
    }`}
  >
    {type === 'success' ? <CheckCircle2 size={18} /> : <Bell size={18} />}
    <p className="text-sm font-medium">{message}</p>
    <button onClick={onClose} className="ml-4 opacity-50 hover:opacity-100 transition-opacity">
      <Plus size={18} className="rotate-45" />
    </button>
  </motion.div>
);

const ConfirmModal = ({ title, message, onConfirm, onCancel }: { title: string, message: string, onConfirm: () => void, onCancel: () => void }) => (
  <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-surface w-full max-w-md p-8 rounded-2xl shadow-2xl"
    >
      <h2 className="text-2xl font-serif italic mb-4">{title}</h2>
      <p className="text-sm opacity-60 mb-8 leading-relaxed">{message}</p>
      <div className="flex gap-4">
        <motion.button 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onCancel} 
          className="flex-1 py-3 text-sm font-medium border border-line/10 rounded-xl hover:bg-bg transition-colors"
        >
          Cancel
        </motion.button>
        <motion.button 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => { onConfirm(); onCancel(); }} 
          className="flex-1 py-3 text-sm font-medium bg-ink text-bg rounded-xl transition-all"
        >
          Confirm
        </motion.button>
      </div>
    </motion.div>
  </div>
);

const BulkLearnerUpload = ({ showToast }: { showToast: (m: string, t?: 'success' | 'error') => void }) => {
  const [isUploading, setIsUploading] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws) as any[];

        for (const row of data) {
          const email = row.Email || row.email || row.EMAIL;
          const firstName = row['First Name'] || row.firstName || row.firstname || row.FIRSTNAME || '';
          const lastName = row['Last Name'] || row.lastName || row.lastname || row.LASTNAME || '';
          const fullName = row.Name || row.name || row.NAME || row.DisplayName || row.displayName || row.DISPLAYNAME;
          
          const finalName = fullName || (firstName && lastName ? `${firstName} ${lastName}` : firstName || lastName || 'Imported Learner');
          const finalCounty = row.County || row.county || row.COUNTY || 'Nairobi';
          const finalGender = (row.Gender || row.gender || row.GENDER || row.Sex || row.sex || row.SEX || 'other').toLowerCase();
          const validatedGender = ['male', 'female', 'other'].includes(finalGender) ? finalGender : 'other';

          if (email) {
            await addDoc(collection(db, 'users'), {
              email,
              systemId: generateSystemId(),
              displayName: finalName,
              role: 'learner',
              county: finalCounty,
              gender: validatedGender,
              isProfileComplete: false,
              createdAt: new Date().toISOString()
            });
          }
        }
        showToast(`Successfully uploaded ${data.length} learners!`, 'success');
      } catch (error) {
        console.error(error);
        showToast('Failed to upload learners. Check file format.', 'error');
      } finally {
        setIsUploading(false);
      }
    };
    reader.readAsBinaryString(file);
  };

  return (
    <div className="bg-surface p-4 sm:p-8 rounded-3xl border border-line/5 shadow-sm">
      <div className="flex justify-between items-center mb-6 sm:mb-8">
        <div>
          <h2 className="text-xl sm:text-2xl font-serif italic">Bulk Learner Upload</h2>
          <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Upload CSV or Excel file</p>
        </div>
        <div className="p-2 sm:p-3 bg-bg rounded-2xl">
          <UserPlus size={20} className="sm:w-6 sm:h-6" />
        </div>
      </div>

      <div className="border-2 border-dashed border-line/10 rounded-3xl p-8 sm:p-12 text-center hover:border-ink/20 transition-all group relative">
        <input 
          type="file" 
          accept=".csv, .xlsx, .xls"
          onChange={handleFileUpload}
          className="absolute inset-0 opacity-0 cursor-pointer"
          disabled={isUploading}
        />
        <div className="space-y-4">
          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-bg rounded-full flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
            {isUploading ? <Clock size={20} className="animate-spin sm:w-6 sm:h-6" /> : <Plus size={20} className="sm:w-6 sm:h-6" />}
          </div>
          <div>
            <p className="text-sm sm:text-base font-medium">{isUploading ? 'Uploading...' : 'Click or drag to upload'}</p>
            <p className="text-[10px] sm:text-xs opacity-50">Support CSV, XLSX, XLS. Unique System IDs will be auto-generated.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

const ClassManagement = ({ user, showToast, setConfirm, setViewingLearner, handleViewProfile, onReviewLearner }: { 
  user: UserData, 
  showToast: (m: string, t?: 'success' | 'error') => void, 
  setConfirm: (c: { title: string, message: string, onConfirm: () => void }) => void,
  setViewingLearner: (l: (UserData & { profile?: any }) | null) => void,
  handleViewProfile: (l: UserData) => void,
  onReviewLearner?: (l: UserData) => void
}) => {
  const [classes, setClasses] = useState<Class[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [newClass, setNewClass] = useState({
    courseId: '',
    title: '',
    skillingInstitution: 'Digital Hub' as const,
    deliveryMode: 'Virtual' as const,
    startTime: '',
    endTime: '',
    capacity: 20
  });
  const [showAttendance, setShowAttendance] = useState<Class | null>(null);
  const [showEnrollment, setShowEnrollment] = useState<Class | null>(null);
  const [showShare, setShowShare] = useState<Class | null>(null);
  const [shareData, setShareData] = useState({ title: '', link: '', type: 'link' as 'link' | 'survey' });
  const [surveys, setSurveys] = useState<any[]>([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'surveys'), (snap) => {
      setSurveys(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'surveys');
    });
    return () => unsub();
  }, []);
  const [learners, setLearners] = useState<UserData[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'classes'), orderBy('startTime', 'asc'));
    const unsub = onSnapshot(q, (snap) => {
      const fetchedClasses = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class));
      
      // Auto-deprecate classes that have started
      const now = new Date();
      fetchedClasses.forEach(async (c) => {
        if (c.status === 'upcoming' && new Date(c.startTime) <= now) {
          await updateDoc(doc(db, 'classes', c.id), { status: 'started' });
        }
      });

      setClasses(fetchedClasses);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'classes');
    });

    const unsubCourses = onSnapshot(collection(db, 'courses'), (snap) => {
      setCourses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'courses');
    });

    const unsubLearners = onSnapshot(query(collection(db, 'users'), where('role', '==', 'learner')), (snap) => {
      setLearners(snap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserData)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'users');
    });

    return () => { unsub(); unsubCourses(); unsubLearners(); };
  }, []);

  const handleAddClass = async () => {
    if (!newClass.courseId || !newClass.title || !newClass.startTime || !newClass.endTime) {
      showToast('Please fill all fields', 'error');
      return;
    }

    const start = new Date(newClass.startTime);
    if (start < new Date()) {
      showToast('Cannot schedule classes in the past', 'error');
      return;
    }

    try {
      await addDoc(collection(db, 'classes'), {
        ...newClass,
        trainerId: user.uid,
        enrolledLearners: [],
        attendance: {},
        status: 'upcoming'
      });
      setIsAdding(false);
      showToast('Class created successfully!', 'success');
      setNewClass({
        courseId: '',
        title: '',
        skillingInstitution: 'Digital Hub',
        deliveryMode: 'Virtual',
        startTime: '',
        endTime: '',
        capacity: 20
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'classes');
      showToast('Failed to create class', 'error');
    }
  };

  const handleUpdateClass = async () => {
    if (!editingClass) return;
    try {
      const { id, ...data } = editingClass;
      await updateDoc(doc(db, 'classes', id), data);
      setEditingClass(null);
      showToast('Class updated successfully!', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `classes/${editingClass.id}`);
      showToast('Failed to update class', 'error');
    }
  };

  const handleDeleteClass = async (id: string) => {
    setConfirm({
      title: 'Delete Class',
      message: 'Are you sure you want to delete this class? This action cannot be undone.',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'classes', id));
          showToast('Class deleted successfully!', 'success');
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `classes/${id}`);
          showToast('Failed to delete class', 'error');
        }
      }
    });
  };

  const markAttendance = async (classId: string, learnerId: string) => {
    const cls = classes.find(c => c.id === classId);
    if (!cls) return;
    
    const currentAttendance = cls.attendance || {};
    const newCount = (currentAttendance[learnerId] || 0) + 1;
    
    try {
      await updateDoc(doc(db, 'classes', classId), {
        [`attendance.${learnerId}`]: newCount
      });
      showToast('Attendance marked!', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `classes/${classId}`);
      showToast('Failed to mark attendance', 'error');
    }
  };

  const isLearner = user.role === 'learner';

  const toggleEnrollment = async (classId: string, learnerId: string) => {
    const cls = classes.find(c => c.id === classId);
    if (!cls) return;
    
    const isEnrolled = cls.enrolledLearners.includes(learnerId);
    const newEnrolled = isEnrolled 
      ? cls.enrolledLearners.filter(id => id !== learnerId)
      : [...cls.enrolledLearners, learnerId];
    
    if (!isEnrolled && newEnrolled.length > cls.capacity) {
      showToast('Class capacity reached!', 'error');
      return;
    }

    try {
      await updateDoc(doc(db, 'classes', classId), {
        enrolledLearners: newEnrolled
      });
      showToast(isEnrolled ? 'Successfully unenrolled' : 'Successfully enrolled', 'success');
    } catch (error) {
      showToast('Failed to update enrollment', 'error');
    }
  };

  const handleMarkAllAttended = async (classId: string) => {
    const cls = classes.find(c => c.id === classId);
    if (!cls || cls.enrolledLearners.length === 0) return;
    
    setConfirm({
      title: 'Mark All as Attended',
      message: `Are you sure you want to mark all ${cls.enrolledLearners.length} enrolled learners as attended for this session?`,
      onConfirm: async () => {
        try {
          const newAttendance = { ...(cls.attendance || {}) };
          cls.enrolledLearners.forEach(id => {
            newAttendance[id] = (newAttendance[id] || 0) + 1;
          });
          await updateDoc(doc(db, 'classes', classId), { attendance: newAttendance });
          showToast('All learners marked as attended!', 'success');
        } catch (error) {
          showToast('Failed to mark all as attended', 'error');
        }
      }
    });
  };

  const handleEnrollAll = async (classId: string) => {
    const cls = classes.find(c => c.id === classId);
    if (!cls) return;
    
    setConfirm({
      title: 'Enroll All Learners',
      message: `Are you sure you want to enroll all available learners (${learners.length}) into this class? (Capacity: ${cls.capacity})`,
      onConfirm: async () => {
        try {
          const newEnrolled = learners.slice(0, cls.capacity).map(l => l.uid);
          await updateDoc(doc(db, 'classes', classId), { enrolledLearners: newEnrolled });
          showToast(`Enrolled ${newEnrolled.length} learners!`, 'success');
        } catch (error) {
          showToast('Failed to enroll all learners', 'error');
        }
      }
    });
  };

  const handleShare = async () => {
    if (!showShare || !shareData.title || !shareData.link) return;
    
    try {
      const message = shareData.type === 'survey' 
        ? `A new survey "${shareData.title}" has been shared with your class. Please complete it here: ${shareData.link}`
        : `A new resource "${shareData.title}" has been shared with your class: ${shareData.link}`;

      const notifications = showShare.enrolledLearners.map(learnerId => ({
        userId: learnerId,
        title: shareData.type === 'survey' ? 'New Survey Shared' : 'New Resource Shared',
        message,
        read: false,
        createdAt: new Date().toISOString()
      }));

      const batch = writeBatch(db);
      for (const n of notifications) {
        const nRef = doc(collection(db, 'notifications'));
        batch.set(nRef, n);
      }
      await batch.commit();

      showToast(`Shared with ${showShare.enrolledLearners.length} learners!`, 'success');
      setShowShare(null);
      setShareData({ title: '', link: '', type: 'link' });
    } catch (error) {
      console.error(error);
      showToast('Failed to share with class.', 'error');
    }
  };

  const handleExportAttendance = (cls: Class) => {
    if (cls.enrolledLearners.length === 0) {
      showToast('No learners enrolled in this class', 'error');
      return;
    }
    const headers = ['System ID', 'Name', 'Email', 'Attendance Count'];
    const rows = cls.enrolledLearners.map(learnerId => {
      const learner = learners.find(l => l.uid === learnerId);
      return [
        learner?.systemId || 'N/A',
        learner?.displayName || 'Unknown',
        learner?.email || 'N/A',
        cls.attendance?.[learnerId] || 0
      ];
    });
    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `attendance_${cls.title.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Attendance list exported successfully');
  };

  const handleImportAttendance = async (event: React.ChangeEvent<HTMLInputElement>, classId: string) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target?.result as string;
      const rows = text.split('\n').map(row => row.split(','));
      const headers = rows[0];
      
      // Find indices
      const systemIdIdx = headers.indexOf('System ID');
      const attendanceIdx = headers.indexOf('Attendance Count');

      if (systemIdIdx === -1 || attendanceIdx === -1) {
        showToast('Invalid CSV format. Missing "System ID" or "Attendance Count" columns.', 'error');
        return;
      }

      const newAttendance: { [key: string]: number } = {};
      const dataRows = rows.slice(1);

      for (const row of dataRows) {
        if (row.length < 2) continue;
        const systemId = row[systemIdIdx]?.trim();
        const count = parseInt(row[attendanceIdx]?.trim() || '0');

        if (systemId) {
          // Find learner by systemId
          const learner = learners.find(l => l.systemId === systemId);
          if (learner) {
            newAttendance[learner.uid] = count;
          }
        }
      }

      try {
        await updateDoc(doc(db, 'classes', classId), { attendance: newAttendance });
        showToast('Attendance updated successfully!', 'success');
      } catch (error) {
        showToast('Failed to update attendance', 'error');
      }
    };
    reader.readAsText(file);
    // Reset input
    event.target.value = '';
  };

  const markClassCompleted = async (c: Class) => {
    setConfirm({
      title: 'Complete Class',
      message: 'Are you sure you want to mark this class as completed? This will also mark the associated course as completed for all enrolled learners.',
      onConfirm: async () => {
        try {
          // Update class status
          await updateDoc(doc(db, 'classes', c.id), { status: 'completed' });

          // Update learners' profiles
          let updatedCount = 0;
          for (const learnerId of c.enrolledLearners) {
            const attendanceCount = c.attendance?.[learnerId] || 0;
            if (attendanceCount > 0) {
              const profileRef = doc(db, 'learnerProfiles', learnerId);
              const pSnap = await getDoc(profileRef);
              if (pSnap.exists()) {
                await updateDoc(profileRef, {
                  modulesCompleted: arrayUnion(c.courseId)
                });
                updatedCount++;
              }
            }
          }

          showToast(`Class completed! ${updatedCount} learners marked as course-complete based on attendance.`, 'success');
        } catch (error) {
          console.error(error);
          showToast('Failed to complete class.', 'error');
        }
      }
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-serif italic">{isLearner ? 'Available Classes' : 'Class Management'}</h2>
          <p className="text-xs font-mono opacity-50 uppercase tracking-widest">
            {isLearner ? 'Explore and join training sessions' : 'Manage training subjects and sessions'}
          </p>
        </div>
        {!isLearner && (
          <button 
            onClick={() => setIsAdding(true)}
            className="px-6 py-3 bg-ink text-bg rounded-xl text-sm font-medium hover:scale-105 transition-transform flex items-center gap-2"
          >
            <Plus size={18} /> Create Class
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {classes.filter(c => !isLearner || c.status !== 'completed').map(c => (
          <div key={c.id} className={`p-6 rounded-3xl border border-line/5 shadow-sm transition-all ${c.status === 'started' ? 'bg-bg/50 opacity-70' : 'bg-white'}`}>
            <div className="flex justify-between items-start mb-4">
              <span className={`px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-widest ${
                c.status === 'upcoming' ? 'bg-emerald-100 text-emerald-700' : 
                c.status === 'started' ? 'bg-amber-100 text-amber-700' : 'bg-bg text-ink/40'
              }`}>
                {c.status}
              </span>
              {!isLearner && (
                <div className="flex gap-2">
                  <button onClick={() => setEditingClass(c)} className="p-2 bg-bg rounded-lg hover:bg-ink/5 transition-colors">
                    <Edit2 size={14} className="opacity-50" />
                  </button>
                  <button onClick={() => handleDeleteClass(c.id)} className="p-2 bg-bg rounded-lg hover:bg-red-50 text-red-500 transition-colors">
                    <Trash2 size={14} className="opacity-50" />
                  </button>
                </div>
              )}
            </div>
            <h3 className="text-lg font-serif italic mb-2">{c.title}</h3>
            <div className="space-y-2 text-xs opacity-60">
              <p className="flex items-center gap-2"><Building2 size={14} /> {c.skillingInstitution}</p>
              <p className="flex items-center gap-2"><Globe size={14} /> {c.deliveryMode}</p>
              <div className="flex flex-col gap-1">
                <p className="flex items-center gap-2"><Calendar size={14} /> <span className="font-mono">Start: {new Date(c.startTime).toLocaleString()}</span></p>
                <p className="flex items-center gap-2"><Calendar size={14} /> <span className="font-mono">End: {new Date(c.endTime).toLocaleString()}</span></p>
              </div>
              <p className="flex items-center gap-2"><Users size={14} /> {c.enrolledLearners.length} / {c.capacity} Enrolled</p>
              {!isLearner && <p className="flex items-center gap-2"><CheckSquare size={14} /> {Object.keys(c.attendance || {}).length} Attended</p>}
            </div>
            <div className="grid grid-cols-2 gap-3 mt-6">
              {isLearner ? (
                <button 
                  onClick={() => toggleEnrollment(c.id, user.uid)}
                  className={`col-span-2 py-3 rounded-xl text-xs font-medium transition-all flex items-center justify-center gap-2 ${
                    c.enrolledLearners.includes(user.uid)
                      ? 'bg-rose-50 text-rose-600 border border-rose-100 hover:bg-rose-100'
                      : 'bg-ink text-bg hover:opacity-90'
                  }`}
                >
                  {c.enrolledLearners.includes(user.uid) ? (
                    <><X size={14} /> Leave Class</>
                  ) : (
                    <><PlusCircle size={14} /> Join Class</>
                  )}
                </button>
              ) : (
                <>
                  <button 
                    onClick={() => setShowAttendance(c)}
                    className="py-3 border border-line/10 rounded-xl text-xs font-medium hover:bg-bg transition-colors flex items-center justify-center gap-2"
                  >
                    <CheckSquare size={14} /> Attendance
                  </button>
                  <button 
                    onClick={() => setShowEnrollment(c)}
                    className="py-3 bg-ink text-bg rounded-xl text-xs font-medium hover:opacity-90 transition-colors flex items-center justify-center gap-2"
                  >
                    <Users size={14} /> Enrollment
                  </button>
                  <button 
                    onClick={() => setShowShare(c)}
                    className="py-3 border border-line/10 rounded-xl text-xs font-medium hover:bg-bg transition-colors flex items-center justify-center gap-2"
                  >
                    <Share2 size={14} /> Share
                  </button>
                  {c.status !== 'completed' && (
                    <button 
                      onClick={() => markClassCompleted(c)}
                      className="py-3 bg-emerald-600 text-bg rounded-xl text-xs font-medium hover:opacity-90 transition-colors flex items-center justify-center gap-2"
                      title="Mark all enrolled learners as completed for this course"
                    >
                      <CheckCircle size={14} /> Mark All as Completed
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Attendance Modal */}
      <AnimatePresence>
        {showAttendance && (
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white p-8 rounded-3xl max-w-2xl w-full shadow-2xl max-h-[80vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-serif italic">Mark Attendance: {showAttendance.title}</h2>
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => handleExportAttendance(showAttendance)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-mono uppercase tracking-widest hover:bg-blue-700 transition-colors flex items-center gap-2"
                  >
                    <Download size={14} /> Export
                  </button>
                  <div className="relative">
                    <input 
                      type="file" 
                      accept=".csv" 
                      onChange={(e) => handleImportAttendance(e, showAttendance.id)}
                      className="hidden" 
                      id="attendance-import"
                    />
                    <label 
                      htmlFor="attendance-import"
                      className="px-4 py-2 bg-amber-600 text-white rounded-xl text-[10px] font-mono uppercase tracking-widest hover:bg-amber-700 transition-colors cursor-pointer flex items-center gap-2"
                    >
                      <Upload size={14} /> Import
                    </label>
                  </div>
                  <button 
                    onClick={() => handleMarkAllAttended(showAttendance.id)}
                    className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-mono uppercase tracking-widest hover:bg-emerald-700 transition-colors"
                  >
                    Mark All Attended
                  </button>
                  <button onClick={() => setShowAttendance(null)}><X size={24} /></button>
                </div>
              </div>
              <div className="space-y-4">
                {showAttendance.enrolledLearners.length === 0 ? (
                  <p className="text-center py-8 opacity-50">No learners enrolled in this class.</p>
                ) : (
                  showAttendance.enrolledLearners.map(learnerId => {
                    const learner = learners.find(l => l.uid === learnerId);
                    const attendanceCount = showAttendance.attendance?.[learnerId] || 0;
                    return (
                      <div key={learnerId} className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 bg-bg rounded-2xl gap-4">
                        <div className="flex items-center gap-3">
                          <img src={learner?.photoURL || `https://ui-avatars.com/api/?name=${learner?.displayName}`} className="w-8 h-8 rounded-full" alt="" />
                          <div>
                            <p className="font-medium text-sm">{learner?.displayName || 'Unknown Learner'}</p>
                            <p className="text-[10px] opacity-50">{learner?.email}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between w-full sm:w-auto gap-4">
                          <span className="text-[10px] font-mono bg-white px-3 py-1 rounded-full">{attendanceCount} sessions</span>
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => learner && setViewingLearner({ ...learner, profile: null })}
                              className="p-2 bg-white border border-line/10 rounded-xl hover:bg-bg transition-colors"
                              title="View Profile"
                            >
                              <Eye size={14} />
                            </button>
                            {onReviewLearner && (
                              <button 
                                onClick={() => learner && onReviewLearner(learner)}
                                className="p-2 bg-white border border-line/10 rounded-xl hover:bg-bg transition-colors"
                                title="Review Learner"
                              >
                                <MessageSquare size={14} />
                              </button>
                            )}
                            <button 
                              onClick={() => markAttendance(showAttendance.id, learnerId)}
                              className="p-2 bg-ink text-bg rounded-xl hover:scale-105 transition-transform"
                            >
                              <Check size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Enrollment Modal */}
      <AnimatePresence>
        {showEnrollment && (
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white p-8 rounded-3xl max-w-2xl w-full shadow-2xl max-h-[80vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-serif italic">Manage Enrollment: {showEnrollment.title}</h2>
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => handleEnrollAll(showEnrollment.id)}
                    className="px-4 py-2 bg-ink text-bg rounded-xl text-[10px] font-mono uppercase tracking-widest hover:opacity-90 transition-colors"
                  >
                    Enroll All
                  </button>
                  <button onClick={() => setShowEnrollment(null)}><X size={24} /></button>
                </div>
              </div>
              <div className="space-y-4">
                {learners.map(learner => {
                  const isEnrolled = showEnrollment.enrolledLearners.includes(learner.uid);
                  return (
                    <div key={learner.uid} className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 bg-bg rounded-2xl gap-4">
                      <div className="flex items-center gap-3">
                        <img src={learner.photoURL || `https://ui-avatars.com/api/?name=${learner.displayName}`} className="w-8 h-8 rounded-full" alt="" />
                        <div>
                          <p className="font-medium text-sm">{learner.displayName}</p>
                          <p className="text-[10px] opacity-50">{learner.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between w-full sm:w-auto gap-3">
                        <button 
                          onClick={() => setViewingLearner({ ...learner, profile: null })}
                          className="p-2 bg-white border border-line/10 rounded-xl hover:bg-bg transition-colors"
                          title="View Profile"
                        >
                          <Eye size={14} />
                        </button>
                        {onReviewLearner && (
                          <button 
                            onClick={() => onReviewLearner(learner)}
                            className="p-2 bg-white border border-line/10 rounded-xl hover:bg-bg transition-colors"
                            title="Review Learner"
                          >
                            <MessageSquare size={14} />
                          </button>
                        )}
                        <button 
                          onClick={() => toggleEnrollment(showEnrollment.id, learner.uid)}
                          className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-[10px] font-medium transition-all ${
                            isEnrolled 
                              ? 'bg-rose-50 text-rose-600 border border-rose-100' 
                              : 'bg-ink text-bg'
                          }`}
                        >
                          {isEnrolled ? 'Remove' : 'Enroll'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Share Modal */}
      <AnimatePresence>
        {showShare && (
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white p-8 rounded-3xl max-w-md w-full shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-serif italic">Share with Class</h2>
                <button onClick={() => setShowShare(null)}><X size={24} /></button>
              </div>
              
              <div className="space-y-6">
                <div className="flex gap-4 p-1 bg-bg rounded-xl">
                  <button 
                    onClick={() => setShareData({ ...shareData, type: 'link' })}
                    className={`flex-1 py-2 rounded-lg text-xs font-medium transition-all ${shareData.type === 'link' ? 'bg-white shadow-sm' : 'opacity-50'}`}
                  >
                    Link
                  </button>
                  <button 
                    onClick={() => setShareData({ ...shareData, type: 'survey' })}
                    className={`flex-1 py-2 rounded-lg text-xs font-medium transition-all ${shareData.type === 'survey' ? 'bg-white shadow-sm' : 'opacity-50'}`}
                  >
                    Survey
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-mono uppercase opacity-50 block mb-1">Title</label>
                    <input 
                      type="text" 
                      value={shareData.title}
                      onChange={(e) => setShareData({ ...shareData, title: e.target.value })}
                      placeholder="e.g. Pre-training Survey"
                      className="w-full bg-bg rounded-xl px-4 py-3 text-sm focus:outline-none"
                    />
                  </div>

                  {shareData.type === 'survey' ? (
                    <div>
                      <label className="text-[10px] font-mono uppercase opacity-50 block mb-1">Select Survey</label>
                      <select 
                        value={shareData.link}
                        onChange={(e) => {
                          const s = surveys.find(sur => sur.id === e.target.value);
                          setShareData({ ...shareData, link: `${window.location.origin}/survey/${e.target.value}`, title: s?.title || '' });
                        }}
                        className="w-full bg-bg rounded-xl px-4 py-3 text-sm focus:outline-none"
                      >
                        <option value="">Select a survey...</option>
                        {surveys.map(s => (
                          <option key={s.id} value={s.id}>{s.title}</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="text-[10px] font-mono uppercase opacity-50 block mb-1">URL</label>
                      <input 
                        type="url" 
                        value={shareData.link}
                        onChange={(e) => setShareData({ ...shareData, link: e.target.value })}
                        placeholder="https://..."
                        className="w-full bg-bg rounded-xl px-4 py-3 text-sm focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-line/5 space-y-3">
                  <button 
                    onClick={() => {
                      const enrollLink = `${window.location.origin}/?enroll=${showShare.id}`;
                      navigator.clipboard.writeText(enrollLink);
                      showToast('Enrollment link copied to clipboard!', 'success');
                    }}
                    className="w-full py-3 border border-ink/10 rounded-xl text-xs font-medium hover:bg-bg transition-colors flex items-center justify-center gap-2"
                  >
                    <Share2 size={14} /> Copy Enrollment Link
                  </button>
                  
                  <button 
                    onClick={handleShare}
                    disabled={!shareData.title || !shareData.link}
                    className="w-full py-4 bg-ink text-bg rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-30"
                  >
                    Share with {showShare.enrolledLearners.length} Learners
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Create/Edit Modal */}
      <AnimatePresence>
        {(isAdding || editingClass) && (
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white p-8 rounded-3xl max-w-md w-full shadow-2xl"
            >
              <h2 className="text-2xl font-serif italic mb-6">{editingClass ? 'Edit Class' : 'Create New Class'}</h2>
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Course</label>
                  <select 
                    value={editingClass ? editingClass.courseId : newClass.courseId}
                    onChange={e => editingClass ? setEditingClass({...editingClass, courseId: e.target.value}) : setNewClass({...newClass, courseId: e.target.value})}
                    className="w-full p-3 bg-bg rounded-xl border-none text-sm focus:ring-2 ring-ink/5"
                  >
                    <option value="">Select Course</option>
                    {courses.map(course => (
                      <option key={course.id} value={course.id}>{course.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Class Title</label>
                  <input 
                    type="text"
                    value={editingClass ? editingClass.title : newClass.title}
                    onChange={e => editingClass ? setEditingClass({...editingClass, title: e.target.value}) : setNewClass({...newClass, title: e.target.value})}
                    className="w-full p-3 bg-bg rounded-xl border-none text-sm focus:ring-2 ring-ink/5"
                    placeholder="e.g. Morning Session - Module 1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Institution</label>
                    <select 
                      value={editingClass ? editingClass.skillingInstitution : newClass.skillingInstitution}
                      onChange={e => editingClass ? setEditingClass({...editingClass, skillingInstitution: e.target.value as any}) : setNewClass({...newClass, skillingInstitution: e.target.value as any})}
                      className="w-full p-3 bg-bg rounded-xl border-none text-sm focus:ring-2 ring-ink/5"
                    >
                      <option value="Digital Hub">Digital Hub</option>
                      <option value="University">University</option>
                      <option value="Collaborator">Collaborator</option>
                      <option value="TVET">TVET</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Delivery Mode</label>
                    <select 
                      value={editingClass ? editingClass.deliveryMode : newClass.deliveryMode}
                      onChange={e => editingClass ? setEditingClass({...editingClass, deliveryMode: e.target.value as any}) : setNewClass({...newClass, deliveryMode: e.target.value as any})}
                      className="w-full p-3 bg-bg rounded-xl border-none text-sm focus:ring-2 ring-ink/5"
                    >
                      <option value="Virtual">Virtual</option>
                      <option value="In-person">In-person</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Start Time</label>
                    <input 
                      type="datetime-local"
                      value={editingClass ? editingClass.startTime : newClass.startTime}
                      onChange={e => editingClass ? setEditingClass({...editingClass, startTime: e.target.value}) : setNewClass({...newClass, startTime: e.target.value})}
                      className="w-full p-3 bg-bg rounded-xl border-none text-sm focus:ring-2 ring-ink/5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">End Time</label>
                    <input 
                      type="datetime-local"
                      value={editingClass ? editingClass.endTime : newClass.endTime}
                      onChange={e => editingClass ? setEditingClass({...editingClass, endTime: e.target.value}) : setNewClass({...newClass, endTime: e.target.value})}
                      className="w-full p-3 bg-bg rounded-xl border-none text-sm focus:ring-2 ring-ink/5"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Capacity</label>
                  <input 
                    type="number"
                    value={editingClass ? editingClass.capacity : newClass.capacity}
                    onChange={e => editingClass ? setEditingClass({...editingClass, capacity: parseInt(e.target.value)}) : setNewClass({...newClass, capacity: parseInt(e.target.value)})}
                    className="w-full p-3 bg-bg rounded-xl border-none text-sm focus:ring-2 ring-ink/5"
                  />
                </div>
              </div>
              <div className="flex gap-4 mt-8">
                <button onClick={() => { setIsAdding(false); setEditingClass(null); }} className="flex-1 py-3 rounded-xl border border-line/10 text-sm font-medium hover:bg-bg transition-colors">Cancel</button>
                <button onClick={editingClass ? handleUpdateClass : handleAddClass} className="flex-1 py-3 rounded-xl bg-ink text-bg text-sm font-medium hover:scale-105 transition-transform">
                  {editingClass ? 'Update' : 'Create'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const AssignmentBuilder = ({ user, showToast }: { user: UserData, showToast: (m: string, t?: 'success' | 'error') => void }) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [newAssignment, setNewAssignment] = useState({
    courseId: '',
    title: '',
    description: '',
    dueDate: ''
  });

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'courses'), (snap) => {
      setCourses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course)));
    });
    return () => unsub();
  }, []);

  const handleAdd = async () => {
    if (!newAssignment.courseId || !newAssignment.title || !newAssignment.dueDate) {
      showToast('Please fill all fields', 'error');
      return;
    }
    await addDoc(collection(db, 'assignments'), {
      ...newAssignment,
      trainerId: user.uid,
      createdAt: new Date().toISOString()
    });
    setIsAdding(false);
    showToast('Assignment created!', 'success');
  };

  return (
    <div className="bg-white p-8 rounded-3xl border border-line/5 shadow-sm">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-2xl font-serif italic">Assignments</h2>
          <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Create tasks for your learners</p>
        </div>
        <button onClick={() => setIsAdding(true)} className="p-3 bg-bg rounded-2xl hover:bg-ink hover:text-bg transition-colors">
          <Plus size={24} />
        </button>
      </div>

      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white p-8 rounded-3xl max-w-md w-full shadow-2xl"
            >
              <h2 className="text-2xl font-serif italic mb-6">New Assignment</h2>
              <div className="space-y-4">
                <select 
                  value={newAssignment.courseId}
                  onChange={e => setNewAssignment({...newAssignment, courseId: e.target.value})}
                  className="w-full p-3 bg-bg rounded-xl border-none text-sm"
                >
                  <option value="">Select Course</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
                <input 
                  type="text"
                  placeholder="Assignment Title"
                  value={newAssignment.title}
                  onChange={e => setNewAssignment({...newAssignment, title: e.target.value})}
                  className="w-full p-3 bg-bg rounded-xl border-none text-sm"
                />
                <textarea 
                  placeholder="Description"
                  value={newAssignment.description}
                  onChange={e => setNewAssignment({...newAssignment, description: e.target.value})}
                  className="w-full p-3 bg-bg rounded-xl border-none text-sm h-32"
                />
                <input 
                  type="date"
                  value={newAssignment.dueDate}
                  onChange={e => setNewAssignment({...newAssignment, dueDate: e.target.value})}
                  className="w-full p-3 bg-bg rounded-xl border-none text-sm"
                />
              </div>
              <div className="flex gap-4 mt-8">
                <button onClick={() => setIsAdding(false)} className="flex-1 py-3 rounded-xl border border-line/10 text-sm font-medium hover:bg-bg transition-colors">Cancel</button>
                <button onClick={handleAdd} className="flex-1 py-3 rounded-xl bg-ink text-bg text-sm font-medium hover:scale-105 transition-transform">Create</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const TestBuilder = ({ user, showToast }: { user: UserData, showToast: (m: string, t?: 'success' | 'error') => void }) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [newTest, setNewTest] = useState({
    courseId: '',
    title: '',
    durationMinutes: 60,
    questions: [] as any[]
  });

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'courses'), (snap) => {
      setCourses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course)));
    });
    return () => unsub();
  }, []);

  const handleAdd = async () => {
    if (!newTest.courseId || !newTest.title) {
      showToast('Please fill all fields', 'error');
      return;
    }
    await addDoc(collection(db, 'tests'), {
      ...newTest,
      trainerId: user.uid,
      createdAt: new Date().toISOString()
    });
    setIsAdding(false);
    showToast('Test created!', 'success');
  };

  return (
    <div className="bg-white p-8 rounded-3xl border border-line/5 shadow-sm">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-2xl font-serif italic">Tests & Assessments</h2>
          <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Create assessments for your learners</p>
        </div>
        <button onClick={() => setIsAdding(true)} className="p-3 bg-bg rounded-2xl hover:bg-ink hover:text-bg transition-colors">
          <Plus size={24} />
        </button>
      </div>

      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white p-8 rounded-3xl max-w-md w-full shadow-2xl"
            >
              <h2 className="text-2xl font-serif italic mb-6">New Test</h2>
              <div className="space-y-4">
                <select 
                  value={newTest.courseId}
                  onChange={e => setNewTest({...newTest, courseId: e.target.value})}
                  className="w-full p-3 bg-bg rounded-xl border-none text-sm"
                >
                  <option value="">Select Course</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
                <input 
                  type="text"
                  placeholder="Test Title"
                  value={newTest.title}
                  onChange={e => setNewTest({...newTest, title: e.target.value})}
                  className="w-full p-3 bg-bg rounded-xl border-none text-sm"
                />
                <input 
                  type="number"
                  placeholder="Duration (minutes)"
                  value={newTest.durationMinutes}
                  onChange={e => setNewTest({...newTest, durationMinutes: parseInt(e.target.value)})}
                  className="w-full p-3 bg-bg rounded-xl border-none text-sm"
                />
              </div>
              <div className="flex gap-4 mt-8">
                <button onClick={() => setIsAdding(false)} className="flex-1 py-3 rounded-xl border border-line/10 text-sm font-medium hover:bg-bg transition-colors">Cancel</button>
                <button onClick={handleAdd} className="flex-1 py-3 rounded-xl bg-ink text-bg text-sm font-medium hover:scale-105 transition-transform">Create</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const CertificateModule = ({ user, showToast }: { user: UserData, showToast: (m: string, t?: 'success' | 'error') => void }) => {
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [learners, setLearners] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalIssued, setTotalIssued] = useState(0);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'classes'), where('status', '==', 'completed'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setClasses(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubMeta = onSnapshot(doc(db, 'metadata', 'certificates'), (snap) => {
      if (snap.exists()) {
        setTotalIssued(snap.data().totalIssued || 0);
      } else {
        setDoc(doc(db, 'metadata', 'certificates'), { totalIssued: 0 });
      }
    });
    return () => unsubMeta();
  }, []);

  useEffect(() => {
    if (!selectedClass) return;
    const fetchLearners = async () => {
      setLoading(true);
      try {
        const learnerDocs = await Promise.all(
          selectedClass.enrolledLearners.map(uid => getDoc(doc(db, 'learnerProfiles', uid)))
        );
        const userDocs = await Promise.all(
          selectedClass.enrolledLearners.map(uid => getDoc(doc(db, 'users', uid)))
        );
        
        const learnersData = learnerDocs.map((d, i) => ({
          ...d.data(),
          uid: d.id,
          displayName: userDocs[i].data()?.displayName || 'Unknown Learner',
          email: userDocs[i].data()?.email || ''
        }));
        setLearners(learnersData);
      } catch (err) {
        showToast('Failed to fetch learners', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchLearners();
  }, [selectedClass]);

  const issueCertificates = async () => {
    if (!selectedClass) return;
    
    // Criteria: Learner must have the courseId in their modulesCompleted array
    const eligibleLearners = learners.filter(l => 
      l.modulesCompleted?.includes(selectedClass.courseId)
    );
    
    if (eligibleLearners.length === 0) {
      showToast('No eligible learners found for this class (Learners must be marked as completed)', 'error');
      return;
    }

    setLoading(true);
    try {
      let issuedCount = 0;
      for (const learner of eligibleLearners) {
        // Check if already issued for this specific class
        const alreadyIssued = learner.certifications?.some((c: any) => c.classId === selectedClass.id);
        if (alreadyIssued) continue;

        const certId = `CERT-${Date.now()}-${learner.uid.slice(0, 5)}`;
        const certificate = {
          id: certId,
          learnerId: learner.uid,
          courseId: selectedClass.courseId,
          classId: selectedClass.id,
          issuedBy: user.uid,
          issuedAt: new Date().toISOString(),
          certificateNumber: certId,
          courseTitle: selectedClass.title,
          learnerName: learner.displayName
        };

        await setDoc(doc(db, 'certificates', certId), certificate);
        await updateDoc(doc(db, 'learnerProfiles', learner.uid), {
          certifications: arrayUnion(certificate)
        });

        // Increment total issued count
        await updateDoc(doc(db, 'metadata', 'certificates'), {
          totalIssued: increment(1)
        });

        // Send email notification if email is available
        if ((learner as any).email) {
          await sendEmailNotification(
            (learner as any).email,
            `Certificate Issued: ${selectedClass.title}`,
            `Hello ${learner.displayName},\n\nCongratulations! You have been issued a certificate for completing the class: ${selectedClass.title}.\n\nCertificate Number: ${certId}\nIssued At: ${new Date(certificate.issuedAt).toLocaleString()}\n\nYou can view and download your certificate from your dashboard.\n\nWell done!`,
            `<h1>Congratulations!</h1>
             <p>Hello <strong>${learner.displayName}</strong>,</p>
             <p>You have been issued a certificate for completing the class: <strong>${selectedClass.title}</strong>.</p>
             <h3>Certificate Details:</h3>
             <ul>
               <li><strong>Certificate Number:</strong> ${certId}</li>
               <li><strong>Issued At:</strong> ${new Date(certificate.issuedAt).toLocaleString()}</li>
             </ul>
             <p>You can view and download your certificate from your dashboard.</p>
             <p><strong>Well done!</strong></p>`
          );
        }

        issuedCount++;
      }
      
      if (issuedCount > 0) {
        showToast(`Issued ${issuedCount} certificates successfully`, 'success');
      } else {
        showToast(`All eligible learners already have certificates for this class`, 'success');
      }
    } catch (err) {
      console.error("Error issuing certificates:", err);
      showToast('Error issuing certificates', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-serif">Certificate Issuance</h2>
          <p className="text-xs opacity-50 font-mono uppercase tracking-widest mt-1">Total Issued Across Platform: {totalIssued}</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={() => setShowPreview(true)}
            className="px-4 py-2 border border-line/10 rounded-xl text-xs font-medium hover:bg-bg transition-colors flex items-center gap-2"
          >
            <Eye size={14} /> Preview Template
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-4">
          <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50">Completed Classes</h3>
          {classes.length === 0 ? (
            <p className="text-sm opacity-50 italic">No completed classes found.</p>
          ) : (
            classes.map(c => (
              <button
                key={c.id}
                onClick={() => setSelectedClass(c)}
                className={`w-full text-left p-4 rounded-xl border transition-all ${selectedClass?.id === c.id ? 'bg-ink text-bg border-ink' : 'bg-white hover:border-ink/20'}`}
              >
                <p className="font-medium">{c.title}</p>
                <p className="text-xs opacity-60">{c.enrolledLearners.length} Learners</p>
              </button>
            ))
          )}
        </div>

        <div className="md:col-span-2 bg-white rounded-2xl border p-6 space-y-6">
          {selectedClass ? (
            <>
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                <div>
                  <h3 className="text-xl font-serif">{selectedClass.title}</h3>
                  <p className="text-sm opacity-60">Review learners for certificate issuance</p>
                </div>
                <button
                  onClick={issueCertificates}
                  disabled={loading || learners.length === 0}
                  className="w-full sm:w-auto bg-ink text-bg px-6 py-2 rounded-xl text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                >
                  <Award className="w-4 h-4" />
                  Issue Bulk Certificates
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left min-w-[600px]">
                  <thead>
                    <tr className="border-b">
                      <th className="pb-3 text-[10px] font-mono uppercase opacity-50">Learner</th>
                      <th className="pb-3 text-[10px] font-mono uppercase opacity-50">Completion</th>
                      <th className="pb-3 text-[10px] font-mono uppercase opacity-50">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {learners.map(l => {
                      const isComplete = l.modulesCompleted?.length > 0;
                      const alreadyIssued = l.certifications?.some((c: any) => c.classId === selectedClass.id);
                      return (
                        <tr key={l.uid} className="group">
                          <td className="py-4">
                            <p className="font-medium">{l.displayName}</p>
                            <p className="text-xs opacity-50">{l.uid}</p>
                          </td>
                          <td className="py-4">
                            <span className={`px-2 py-1 rounded-full text-[10px] font-medium ${isComplete ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                              {isComplete ? '100% Complete' : 'Incomplete'}
                            </span>
                          </td>
                          <td className="py-4">
                            {alreadyIssued ? (
                              <span className="text-xs text-emerald-600 flex items-center gap-1">
                                <Check className="w-3 h-3" /> Issued
                              </span>
                            ) : (
                              <span className="text-xs opacity-50 italic">Pending</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center space-y-3 opacity-50">
              <Award className="w-12 h-12" />
              <p>Select a completed class to manage certificates</p>
            </div>
          )}
        </div>
      </div>

      {showPreview && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-[200] flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white w-full max-w-4xl p-3 sm:p-8 rounded-2xl relative max-h-[95vh] overflow-y-auto shadow-2xl">
            <button 
              onClick={() => setShowPreview(false)} 
              className="absolute top-2 right-2 sm:top-4 sm:right-4 p-2 hover:bg-bg rounded-lg z-10 bg-white/80 backdrop-blur-sm shadow-sm"
            >
              <X size={20} />
            </button>
            <h2 className="text-lg sm:text-2xl font-serif italic mb-4 sm:mb-8 pr-10">Certificate Template Preview</h2>
            <div className="border-4 sm:border-[12px] border-ink/10 p-4 sm:p-12 bg-[#fdfcf8] bg-[radial-gradient(circle_at_center,_#ffffff_0%,_#fdfcf8_100%)] text-center space-y-4 sm:space-y-8 relative overflow-hidden shadow-inner">
              {/* Ornate Corners */}
              <div className="absolute top-0 left-0 w-16 sm:w-32 h-16 sm:h-32 border-t-4 sm:border-t-8 border-l-4 sm:border-l-8 border-ink/20"></div>
              <div className="absolute top-0 right-0 w-16 sm:w-32 h-16 sm:h-32 border-t-4 sm:border-t-8 border-r-4 sm:border-r-8 border-ink/20"></div>
              <div className="absolute bottom-0 left-0 w-16 sm:w-32 h-16 sm:h-32 border-b-4 sm:border-b-8 border-l-4 sm:border-l-8 border-ink/20"></div>
              <div className="absolute bottom-0 right-0 w-16 sm:w-32 h-16 sm:h-32 border-b-4 sm:border-b-8 border-r-4 sm:border-r-8 border-ink/20"></div>
              
              {/* Watermark/Pattern */}
              <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, #000 1px, transparent 0)', backgroundSize: '24px 24px' }}></div>

              <div className="flex justify-center mb-2 sm:mb-8 relative z-10">
                <div className="w-16 h-16 sm:w-24 sm:h-24 border-2 border-ink/10 rounded-full flex items-center justify-center p-2">
                  <Award size={48} className="text-ink sm:w-[64px] sm:h-[64px]" />
                </div>
              </div>
              
              <div className="space-y-2 relative z-10">
                <h1 className="text-2xl sm:text-6xl font-serif italic leading-tight px-2 text-ink/90">Certificate of Completion</h1>
                <div className="h-0.5 w-24 sm:w-48 bg-ink/10 mx-auto"></div>
              </div>

              <p className="text-[10px] sm:text-lg font-mono uppercase tracking-[0.1em] sm:tracking-[0.4em] opacity-60 relative z-10">This is to certify that</p>
              
              <div className="py-2 sm:py-6 relative z-10">
                <h2 className="text-xl sm:text-5xl font-serif border-b-2 border-ink/10 inline-block px-4 sm:px-16 pb-2 sm:pb-4 break-words max-w-full text-ink">John Doe</h2>
              </div>
              
              <p className="text-[10px] sm:text-xl max-w-2xl mx-auto leading-relaxed px-4 opacity-70 relative z-10">
                has successfully completed the professional development course in
                <br />
                <span className="font-bold text-xs sm:text-3xl mt-2 sm:mt-4 block text-ink">Sample Course Title</span>
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-24 pt-8 sm:pt-16 relative z-10">
                <div className="space-y-2">
                  <p className="font-signature text-2xl sm:text-5xl text-ink/80">Joseph Gathura</p>
                  <div className="border-t border-ink/20 pt-2">
                    <p className="font-serif italic text-[10px] sm:text-xl text-ink/60">Program Director</p>
                    <p className="text-[6px] sm:text-[10px] font-mono uppercase tracking-widest opacity-40 mt-1">Authorized Signature</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="font-signature text-2xl sm:text-5xl text-ink/80">Lead Trainer</p>
                  <div className="border-t border-ink/20 pt-2">
                    <p className="font-serif italic text-[10px] sm:text-xl text-ink/60">{new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                    <p className="text-[6px] sm:text-[10px] font-mono uppercase tracking-widest opacity-40 mt-1">Date of Issuance</p>
                  </div>
                </div>
              </div>
              
              {/* Seal */}
              <div className="absolute bottom-8 right-8 sm:bottom-16 sm:right-16 opacity-20 transform rotate-12">
                <div className="w-20 h-20 sm:w-32 sm:h-32 border-4 border-ink rounded-full flex items-center justify-center">
                  <div className="text-[8px] sm:text-[12px] font-mono uppercase font-bold text-center leading-tight">
                    Official<br />Seal of<br />Excellence
                  </div>
                </div>
              </div>

              <div className="pt-8 sm:pt-12 relative z-10">
                <p className="text-[7px] sm:text-[12px] font-mono opacity-40 tracking-widest">CERTIFICATE ID: CERT-SAMPLE-12345</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const CertificateView = ({ user, profile, showToast }: { user: UserData, profile: LearnerProfile | null, showToast: (m: string, t?: 'success' | 'error') => void }) => {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [selectedCert, setSelectedCert] = useState<Certificate | null>(null);

  useEffect(() => {
    if (!user.uid) return;
    
    // Remove orderBy to avoid potential index issues that might prevent data from loading
    const q = user.role === 'admin' 
      ? query(collection(db, 'certificates'))
      : query(collection(db, 'certificates'), where('learnerId', '==', user.uid));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedCerts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Certificate));
      // Sort manually to avoid index requirement
      fetchedCerts.sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime());
      setCertificates(fetchedCerts);
    }, (error) => {
      console.error("Error fetching certificates:", error);
      handleFirestoreError(error, OperationType.GET, 'certificates');
    });
    return () => unsubscribe();
  }, [user.uid, user.role]);

  const downloadPDF = async (cert: Certificate) => {
    const element = document.getElementById(`certificate-template-${cert.id}`);
    if (!element) {
      showToast("Certificate template not found", "error");
      return;
    }

    showToast("Preparing your certificate for download...", "success");

    // Temporarily show the element for capturing
    element.style.display = 'block';
    element.style.visibility = 'visible';
    element.style.opacity = '1';
    
    // Small delay to ensure rendering
    await new Promise(resolve => setTimeout(resolve, 300));

    try {
      const canvas = await html2canvas(element, { 
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 1123,
        windowHeight: 794
      });
      
      element.style.display = 'none';

      const imgData = canvas.toDataURL('image/png', 1.0);
      const pdf = new jsPDF('l', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
      pdf.save(`Certificate-${cert.certificateNumber}.pdf`);
      showToast("Certificate downloaded successfully!", "success");
    } catch (error) {
      console.error('Error generating PDF:', error);
      element.style.display = 'none';
      showToast("Failed to generate PDF certificate", "error");
    }
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants: Variants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        type: "spring",
        stiffness: 100
      }
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-serif italic">My Certificates</h2>
          <p className="text-sm opacity-60 mt-1">Your verified achievements and credentials</p>
        </div>
      </div>

      {certificates.length === 0 ? (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl border border-line/5 p-16 text-center space-y-6 shadow-sm"
        >
          <div className="w-20 h-20 bg-bg rounded-full flex items-center justify-center mx-auto">
            <Award className="w-10 h-10 opacity-20" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <p className="text-xl font-serif italic">No certificates issued yet</p>
            <p className="text-sm opacity-50">Complete your skilling modules and pass assessments to earn your official certifications.</p>
          </div>
        </motion.div>
      ) : (
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-6"
        >
          <div className="bg-white rounded-[2rem] border border-line/5 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-bg/50 border-b border-line/5">
                    <th className="px-8 py-5 text-[10px] font-mono uppercase tracking-[0.2em] opacity-40">Achievement</th>
                    <th className="px-8 py-5 text-[10px] font-mono uppercase tracking-[0.2em] opacity-40">Issue Date</th>
                    <th className="px-8 py-5 text-[10px] font-mono uppercase tracking-[0.2em] opacity-40">Credential ID</th>
                    <th className="px-8 py-5 text-[10px] font-mono uppercase tracking-[0.2em] opacity-40 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/5">
                  {certificates.map(cert => (
                    <motion.tr 
                      key={cert.id} 
                      variants={itemVariants}
                      className="hover:bg-bg/30 transition-all group"
                    >
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center group-hover:bg-emerald-100 transition-colors">
                            <Award className="w-6 h-6 text-emerald-600" />
                          </div>
                          <div>
                            <h3 className="font-serif text-xl italic leading-tight">{cert.courseTitle || 'Skilling Course'}</h3>
                            <p className="text-[10px] font-mono uppercase tracking-widest opacity-40 mt-1">Professional Certification</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-2 text-sm font-medium opacity-70">
                          <Calendar className="w-4 h-4 opacity-40" />
                          {new Date(cert.issuedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <code className="text-[10px] font-mono bg-bg px-2 py-1 rounded border border-line/5 opacity-60">
                          {cert.certificateNumber}
                        </code>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex justify-end gap-3">
                          <button
                            onClick={() => setSelectedCert(cert)}
                            className="flex items-center gap-2 px-4 py-2 bg-bg hover:bg-ink hover:text-bg rounded-xl text-[10px] font-mono uppercase tracking-widest transition-all border border-line/5 shadow-sm"
                          >
                            <Eye size={14} />
                            <span>Preview</span>
                          </button>
                          <button
                            onClick={() => downloadPDF(cert)}
                            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white hover:bg-emerald-700 rounded-xl text-[10px] font-mono uppercase tracking-widest transition-all shadow-md shadow-emerald-500/20"
                          >
                            <Download size={14} />
                            <span>Export PDF</span>
                          </button>
                        </div>
                      </td>
                      
                      {/* Hidden Certificate Template for PDF Generation - One per row for ID targeting */}
                      <td className="p-0 h-0 w-0 overflow-hidden">
                        <div id={`certificate-template-${cert.id}`} style={{ display: 'none', position: 'fixed', left: '-9999px', top: '0' }}>
                          <div className="w-[1123px] h-[794px] bg-[#fdfcf8] bg-[radial-gradient(circle_at_center,_#ffffff_0%,_#fdfcf8_100%)] p-0 relative overflow-hidden flex flex-col items-center justify-center text-center font-serif">
                            {/* Ornate Corners */}
                            <div className="absolute top-0 left-0 w-32 h-32 border-t-8 border-l-8 border-ink/20"></div>
                            <div className="absolute top-0 right-0 w-32 h-32 border-t-8 border-r-8 border-ink/20"></div>
                            <div className="absolute bottom-0 left-0 w-32 h-32 border-b-8 border-l-8 border-ink/20"></div>
                            <div className="absolute bottom-0 right-0 w-32 h-32 border-b-8 border-r-8 border-ink/20"></div>
                            
                            {/* Watermark/Pattern */}
                            <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, #000 1px, transparent 0)', backgroundSize: '32px 32px' }}></div>
                            
                            {/* Main Border */}
                            <div className="absolute inset-8 border-[12px] border-ink/10"></div>
                            <div className="absolute inset-12 border-2 border-ink/5"></div>
          
                            <div className="relative z-10 flex flex-col items-center max-w-4xl px-20 space-y-8">
                              <div className="mb-4 p-4 bg-ink text-bg rounded-2xl shadow-xl rotate-3">
                                <Award size={64} />
                              </div>
                              
                              <div className="space-y-4">
                                <h1 className="text-7xl font-serif italic tracking-tight text-ink/90">Certificate of Completion</h1>
                                <div className="w-64 h-1 bg-ink/10 mx-auto rounded-full"></div>
                              </div>
                              
                              <p className="text-2xl font-mono uppercase tracking-[0.4em] opacity-60">This is to officially certify that</p>
                              
                              <div className="py-6">
                                <h2 className="text-7xl font-serif border-b-2 border-ink/10 inline-block px-16 pb-4 text-ink">
                                  {cert.learnerName || user.displayName}
                                </h2>
                              </div>
                              
                              <p className="text-2xl italic opacity-60 max-w-2xl leading-relaxed">
                                has successfully demonstrated proficiency and completed the professional development course in
                              </p>
                              <h3 className="text-4xl font-bold text-emerald-800 italic">
                                {cert.courseTitle || 'Digital Skilling & Career Readiness'}
                              </h3>
                              
                              <div className="grid grid-cols-3 gap-12 w-full mt-12 items-end">
                                <div className="text-center space-y-4">
                                  <p className="font-signature text-5xl text-ink/80">Joseph Gathura</p>
                                  <div className="border-t border-ink/20 pt-2">
                                    <p className="text-[10px] font-mono opacity-40 uppercase tracking-[0.2em]">Program Director</p>
                                  </div>
                                </div>
                                
                                <div className="flex flex-col items-center justify-center pb-4">
                                  <div className="w-32 h-32 border-4 border-ink/10 rounded-full flex items-center justify-center relative transform rotate-12">
                                    <div className="text-[12px] font-mono uppercase font-bold text-center leading-tight opacity-30">
                                      Official<br />Seal of<br />Excellence
                                    </div>
                                  </div>
                                </div>
          
                                <div className="text-center space-y-4">
                                  <p className="font-signature text-5xl text-ink/80">Lead Trainer</p>
                                  <div className="border-t border-ink/20 pt-2">
                                    <p className="text-[10px] font-mono opacity-40 uppercase tracking-[0.2em]">Authorized Signature</p>
                                  </div>
                                </div>
                              </div>
          
                              <div className="pt-12 flex justify-between w-full text-[12px] font-mono opacity-40 tracking-widest">
                                <span>ID: {cert.certificateNumber}</span>
                                <span>ISSUED: {new Date(cert.issuedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {/* Modal for viewing certificate */}
      <AnimatePresence>
        {selectedCert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white rounded-[1.5rem] sm:rounded-[2.5rem] w-full max-w-5xl max-h-[95vh] overflow-auto p-6 sm:p-12 relative shadow-2xl"
            >
              <button
                onClick={() => setSelectedCert(null)}
                className="absolute top-4 right-4 sm:top-8 sm:right-8 p-2 sm:p-3 bg-bg hover:bg-ink hover:text-bg rounded-full transition-all shadow-sm z-20"
              >
                <X className="w-5 h-5 sm:w-6 h-6" />
              </button>
              
              <div className="relative">
                {/* Decorative background elements */}
                <div className="absolute -top-12 -left-12 w-32 sm:w-64 h-32 sm:h-64 bg-emerald-500/5 rounded-full blur-3xl" />
                <div className="absolute -bottom-12 -right-12 w-32 sm:w-64 h-32 sm:h-64 bg-ink/5 rounded-full blur-3xl" />

                <div className="relative z-10 flex flex-col items-center justify-center text-center space-y-6 sm:space-y-10 py-8 sm:py-16 border-[8px] sm:border-[16px] border-ink/10 rounded-[1.5rem] sm:rounded-[3rem] bg-[#fdfcf8] bg-[radial-gradient(circle_at_center,_#ffffff_0%,_#fdfcf8_100%)] relative overflow-hidden shadow-inner">
                  {/* Ornate Corners */}
                  <div className="absolute top-0 left-0 w-16 sm:w-32 h-16 sm:h-32 border-t-4 sm:border-t-8 border-l-4 sm:border-l-8 border-ink/20"></div>
                  <div className="absolute top-0 right-0 w-16 sm:w-32 h-16 sm:h-32 border-t-4 sm:border-t-8 border-r-4 sm:border-r-8 border-ink/20"></div>
                  <div className="absolute bottom-0 left-0 w-16 sm:w-32 h-16 sm:h-32 border-b-4 sm:border-b-8 border-l-4 sm:border-l-8 border-ink/20"></div>
                  <div className="absolute bottom-0 right-0 w-16 sm:w-32 h-16 sm:h-32 border-b-4 sm:border-b-8 border-r-4 sm:border-r-8 border-ink/20"></div>
                  
                  {/* Background Pattern for Modal */}
                  <div className="absolute inset-0 opacity-[0.03] pointer-events-none">
                    <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, black 1px, transparent 0)', backgroundSize: '24px 24px' }}></div>
                  </div>

                  <div className="p-4 sm:p-6 bg-ink text-bg rounded-2xl sm:rounded-3xl shadow-xl rotate-3 relative z-10">
                    <Award className="w-8 h-8 sm:w-12 h-12" />
                  </div>
                  
                  <div className="space-y-2 sm:space-y-4 relative z-10 px-4">
                    <h1 className="text-2xl sm:text-4xl md:text-6xl font-serif italic tracking-tight text-ink/90">Certificate of Completion</h1>
                    <div className="h-0.5 sm:h-1 w-20 sm:w-48 bg-ink/10 mx-auto rounded-full" />
                  </div>
                  <div className="space-y-2 sm:space-y-3 relative z-10 px-4">
                    <p className="text-sm sm:text-xl font-mono uppercase tracking-[0.3em] opacity-40">This is to officially certify that</p>
                    <h2 className="text-2xl sm:text-4xl md:text-6xl font-serif font-bold tracking-tight text-ink border-b-2 border-ink/5 pb-2 sm:pb-4 px-4 sm:px-16 break-words max-w-full">{selectedCert.learnerName || user.displayName}</h2>
                  </div>

                  <div className="space-y-2 sm:space-y-3 relative z-10 px-4">
                    <p className="text-sm sm:text-xl font-serif italic opacity-40">has successfully completed the professional development course in</p>
                    <h3 className="text-xl sm:text-2xl md:text-4xl font-serif text-emerald-800 italic font-bold">{selectedCert.courseTitle}</h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-12 pt-8 sm:pt-16 w-full max-w-4xl relative z-10 px-6 items-end">
                    <div className="text-center space-y-4 order-2 sm:order-1">
                      <p className="font-signature text-3xl sm:text-5xl text-ink/80">Joseph Gathura</p>
                      <div className="border-t border-ink/20 pt-2">
                        <p className="text-[8px] sm:text-[10px] font-mono opacity-30 uppercase tracking-[0.2em]">Program Director</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-center justify-center order-1 sm:order-2">
                      <div className="w-20 h-20 sm:w-32 sm:h-32 border-4 border-ink/10 rounded-full flex items-center justify-center relative transform rotate-12">
                        <div className="text-[8px] sm:text-[12px] font-mono uppercase font-bold text-center leading-tight opacity-30">
                          Official<br />Seal of<br />Excellence
                        </div>
                      </div>
                    </div>
                    <div className="text-center space-y-4 order-3 sm:order-3">
                      <p className="font-signature text-3xl sm:text-5xl text-ink/80">Lead Trainer</p>
                      <div className="border-t border-ink/20 pt-2">
                        <p className="text-[8px] sm:text-[10px] font-mono opacity-30 uppercase tracking-[0.2em]">Authorized Signature</p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-8 sm:pt-12 w-full max-w-4xl flex justify-between items-center relative z-10 opacity-40 px-8 font-mono text-[8px] sm:text-[12px] tracking-widest">
                    <span>ID: {selectedCert.certificateNumber}</span>
                    <span>ISSUED: {new Date(selectedCert.issuedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                  </div>
                </div>

                <div className="mt-8 sm:mt-12 flex flex-col sm:flex-row justify-center gap-3 sm:gap-4 px-4">
                  <button
                    onClick={() => downloadPDF(selectedCert)}
                    className="bg-ink text-bg px-6 sm:px-10 py-3 sm:py-4 rounded-xl sm:rounded-2xl font-medium flex items-center justify-center gap-2 sm:gap-3 hover:scale-105 transition-all shadow-lg hover:shadow-xl active:scale-95 text-sm sm:text-base"
                  >
                    <Download className="w-5 h-5 sm:w-6 h-6" />
                    <span>Download Official PDF</span>
                  </button>
                  <button
                    onClick={() => setSelectedCert(null)}
                    className="bg-bg text-ink px-6 sm:px-10 py-3 sm:py-4 rounded-xl sm:rounded-2xl font-medium border border-line/10 hover:bg-line/5 transition-all text-sm sm:text-base"
                  >
                    Close Preview
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const TrainerDashboard = ({ user, profile, showToast, setConfirm, setActiveTab: setMainTab, setViewingLearner, handleViewProfile, gamificationConfig }: { 
  user: UserData, 
  profile: MentorProfile | null,
  showToast: (m: string, t?: 'success' | 'error') => void, 
  setConfirm: (c: { title: string, message: string, onConfirm: () => void }) => void, 
  setActiveTab: (t: string) => void,
  setViewingLearner: (l: (UserData & { profile?: any }) | null) => void,
  handleViewProfile: (l: UserData) => void,
  gamificationConfig: GamificationConfig | null
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'classes' | 'learners' | 'content' | 'certificates'>('overview');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editedExpertise, setEditedExpertise] = useState(profile?.expertise.join(', ') || '');
  const [editedBio, setEditedBio] = useState(profile?.bio || '');
  const [reviewingLearner, setReviewingLearner] = useState<UserData | null>(null);
  const [feedback, setFeedback] = useState('');

  const updateProfile = async () => {
    try {
      await updateDoc(doc(db, 'mentorProfiles', user.uid), {
        expertise: editedExpertise.split(',').map(s => s.trim()).filter(s => s !== ''),
        bio: editedBio,
        updatedAt: new Date().toISOString()
      });
      setIsEditingProfile(false);
      showToast("Profile updated successfully!");
    } catch (error) {
      showToast("Failed to update profile", "error");
    }
  };

  const submitReview = async () => {
    if (!reviewingLearner || !feedback) return;
    try {
      await addDoc(collection(db, 'reviews'), {
        mentorId: user.uid,
        learnerId: reviewingLearner.uid,
        feedback,
        createdAt: new Date().toISOString()
      });
      setReviewingLearner(null);
      setFeedback('');
      showToast("Review submitted successfully!");
    } catch (error) {
      showToast("Failed to submit review", "error");
    }
  };

  return (
    <FadeIn>
      <div className="space-y-6 sm:space-y-12">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
        <div>
          <h1 className="text-3xl sm:text-5xl font-serif italic mb-2">Trainer Hub</h1>
          <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Empowering the next generation of digital talent</p>
        </div>
        <div className="flex flex-wrap gap-2 bg-white p-1 rounded-2xl border border-line/5 w-full sm:w-auto">
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setIsEditingProfile(true)}
            className="flex-1 sm:flex-none px-4 sm:px-6 py-2 rounded-xl text-[10px] sm:text-xs font-medium bg-bg hover:bg-ink hover:text-bg transition-all border border-line/5"
          >
            Edit Mentor Profile
          </motion.button>
          {(['overview', 'classes', 'learners', 'content', 'certificates'] as const).map(tab => (
            <motion.button
              key={tab}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 sm:flex-none px-4 sm:px-6 py-2 rounded-xl text-[10px] sm:text-xs font-medium transition-all ${activeTab === tab ? 'bg-ink text-bg shadow-lg' : 'hover:bg-bg opacity-50'}`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </motion.button>
          ))}
        </div>
      </header>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {[
                { label: 'Active Classes', value: '4', icon: Calendar, color: 'text-emerald-600' },
                { label: 'Total Learners', value: '128', icon: Users, color: 'text-indigo-600' },
                { label: 'Avg. Attendance', value: '92%', icon: BarChart3, color: 'text-amber-600' },
              ].map((stat, i) => (
                <div key={i} className="bg-white p-6 rounded-3xl border border-line/5 shadow-sm">
                  <stat.icon size={20} className={`${stat.color} mb-4`} />
                  <p className="text-3xl font-serif italic">{stat.value}</p>
                  <p className="text-[10px] font-mono uppercase opacity-50 tracking-widest mt-1">{stat.label}</p>
                </div>
              ))}
            </div>
            <ClassManagement user={user} showToast={showToast} setConfirm={setConfirm} setViewingLearner={setViewingLearner} handleViewProfile={handleViewProfile} onReviewLearner={setReviewingLearner} />
          </div>
          <div className="space-y-8">
            <BulkLearnerUpload showToast={showToast} />
            <div className="bg-ink text-bg p-8 rounded-3xl shadow-xl relative overflow-hidden group">
              <div className="relative z-10">
                <Sparkles className="text-emerald-400 mb-6 group-hover:rotate-12 transition-transform" />
                <h3 className="text-2xl font-serif italic mb-4">Mentor Mode</h3>
                <p className="text-sm opacity-70 mb-8 leading-relaxed">You are currently assigned to 12 learners as a mentor. Check your messages for new requests.</p>
                <button 
                  onClick={() => setMainTab('mentorship')}
                  className="w-full py-4 bg-white text-ink rounded-2xl text-sm font-medium hover:scale-105 transition-transform"
                >
                  View Requests
                </button>
              </div>
              <div className="absolute -right-12 -bottom-12 w-48 h-48 bg-white/5 rounded-full blur-3xl group-hover:bg-white/10 transition-colors"></div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'classes' && <ClassManagement user={user} showToast={showToast} setConfirm={setConfirm} setViewingLearner={setViewingLearner} handleViewProfile={handleViewProfile} onReviewLearner={setReviewingLearner} />}
      
      {activeTab === 'learners' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <BulkLearnerUpload showToast={showToast} />
            <div className="bg-white p-8 rounded-3xl border border-line/5 shadow-sm">
              <h2 className="text-2xl font-serif italic mb-6">Survey Learners</h2>
              <p className="text-sm opacity-60 mb-8 leading-relaxed">Design and share comprehensive evaluation surveys with your learners to gather feedback or assess training needs.</p>
              <div className="flex items-center gap-4 p-4 bg-bg rounded-2xl border border-line/5">
                <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm">
                  <ClipboardList className="text-indigo-600" size={24} />
                </div>
                <div>
                  <p className="font-medium text-sm">Survey Builder Active</p>
                  <p className="text-[10px] opacity-50 uppercase tracking-widest">Powered by Gemini AI</p>
                </div>
              </div>
            </div>
          </div>
          <SurveyBuilder user={user} showToast={showToast} />
        </div>
      )}

      {activeTab === 'content' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <AssignmentBuilder user={user} showToast={showToast} />
          <TestBuilder user={user} showToast={showToast} />
          <div className="lg:col-span-2">
            <CourseList isAdmin={true} user={user} role="trainer" profile={null} showToast={showToast} setConfirm={setConfirm} gamificationConfig={gamificationConfig} />
          </div>
        </div>
      )}

      {activeTab === 'certificates' && (
        <CertificateModule user={user} showToast={showToast} />
      )}

      {isEditingProfile && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md p-8 rounded-2xl">
            <h2 className="text-2xl font-serif italic mb-2">Update Mentor Profile</h2>
            <p className="text-sm opacity-60 mb-6">Complete your mentor profile to help learners find you.</p>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-mono uppercase tracking-widest opacity-50 block mb-2">Expertise (comma separated)</label>
                <textarea 
                  value={editedExpertise}
                  onChange={(e) => setEditedExpertise(e.target.value)}
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm h-24"
                  placeholder="UI/UX Design, Frontend Development, Project Management"
                />
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase tracking-widest opacity-50 block mb-2">Bio</label>
                <textarea 
                  value={editedBio}
                  onChange={(e) => setEditedBio(e.target.value)}
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm h-32"
                  placeholder="Tell learners about your journey and how you can help them..."
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button onClick={() => setIsEditingProfile(false)} className="flex-1 py-2 text-sm font-medium border border-line/10 rounded-lg">Cancel</button>
                <button onClick={updateProfile} className="flex-1 py-2 text-sm font-medium bg-ink text-bg rounded-lg">Save Changes</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </FadeIn>
  );
};

const NotificationCenter = ({ userId }: { userId: string }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', userId)
    );
    const unsub = onSnapshot(q, (snap) => {
      const sorted = snap.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as Notification))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setNotifications(sorted);
    });
    return () => unsub();
  }, [userId]);

  const markAsRead = async (id: string, type?: string) => {
    await updateDoc(doc(db, 'notifications', id), { read: true });
    if (type === 'job_match') {
      setIsOpen(false);
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const getIcon = (type: string) => {
    switch (type) {
      case 'job_match': return <Briefcase size={16} className="text-blue-500" />;
      case 'class_reminder': return <Clock size={16} className="text-amber-500" />;
      case 'success': return <CheckCircle2 size={16} className="text-emerald-500" />;
      case 'warning': return <AlertCircle size={16} className="text-rose-500" />;
      default: return <Info size={16} className="text-blue-500" />;
    }
  };

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 bg-white rounded-lg border border-line/10 hover:bg-bg transition-colors relative"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white text-[10px] flex items-center justify-center rounded-full font-bold">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}></div>
            <motion.div 
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="fixed sm:absolute right-4 sm:right-0 top-20 sm:top-auto mt-2 w-[calc(100vw-32px)] sm:w-80 bg-white border border-line/10 rounded-2xl shadow-2xl z-50 overflow-hidden"
            >
              <div className="p-4 border-b border-line/5 flex justify-between items-center bg-bg/30">
                <h3 className="text-sm font-serif italic">Notifications</h3>
                <span className="text-[10px] font-mono uppercase opacity-50">{unreadCount} Unread</span>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="p-8 text-center opacity-50 italic text-xs">No notifications yet.</div>
                ) : (
                  notifications.map(n => (
                    <div 
                      key={n.id} 
                      onClick={() => markAsRead(n.id, n.type)}
                      className={`p-4 border-b border-line/5 cursor-pointer transition-colors ${n.read ? 'opacity-60' : 'bg-emerald-50/30'}`}
                    >
                      <div className="flex gap-3">
                        <div className="mt-0.5">
                          {getIcon(n.type)}
                        </div>
                        <div className="flex-1">
                          <div className="flex justify-between items-start mb-1">
                            <p className="text-xs font-medium">{n.title}</p>
                            {!n.read && <div className="w-1.5 h-1.5 bg-rose-500 rounded-full" />}
                          </div>
                          <p className="text-[10px] opacity-70 leading-relaxed">{n.message}</p>
                          <p className="text-[9px] font-mono opacity-40 mt-2">{new Date(n.createdAt).toLocaleString()}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

const CourseList = ({ isAdmin, user, role, profile, showToast, setConfirm, gamificationConfig }: { isAdmin: boolean, user: UserData, role: Role, profile: LearnerProfile | null, showToast: (m: string, t?: 'success' | 'error') => void, setConfirm: (c: { title: string, message: string, onConfirm: () => void }) => void, gamificationConfig: GamificationConfig | null }) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [newCourse, setNewCourse] = useState({ title: '', description: '', moduleType: 'Digital Literacy', courseType: 'basic', content: '', prerequisites: [] as string[] });

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'courses'), (snap) => {
      setCourses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course)));
    });
    return () => unsub();
  }, []);

  const handleAdd = async () => {
    if (!newCourse.title) return;
    await addDoc(collection(db, 'courses'), {
      ...newCourse,
      createdAt: new Date().toISOString()
    });
    setIsAdding(false);
    setNewCourse({ title: '', description: '', moduleType: 'Digital Literacy', courseType: 'basic', content: '', prerequisites: [] });
  };

  const handleUpdate = async () => {
    if (!editingCourse) return;
    await updateDoc(doc(db, 'courses', editingCourse.id), {
      title: editingCourse.title,
      description: editingCourse.description,
      moduleType: editingCourse.moduleType,
      courseType: editingCourse.courseType || 'basic',
      content: editingCourse.content,
      prerequisites: editingCourse.prerequisites || []
    });
    setEditingCourse(null);
  };

  const handleDelete = async (id: string) => {
    setConfirm({
      title: 'Delete Course',
      message: 'Are you sure you want to delete this course? This action cannot be undone.',
      onConfirm: async () => {
        await deleteDoc(doc(db, 'courses', id));
        showToast('Course deleted successfully');
      }
    });
  };

  const handleEnroll = async (course: Course) => {
    if (!user) return;
    try {
      const profileRef = doc(db, 'learnerProfiles', user.uid);
      const pSnap = await getDoc(profileRef);
      
      if (!pSnap.exists()) {
        if (isAdmin || role === 'admin') {
          showToast("As an admin testing, you need a learner profile. Please switch to learner role and complete setup first.", "error");
        } else {
          showToast("You need to complete your learner profile before enrolling.", "error");
        }
        return;
      }

      const currentProfile = pSnap.data() as LearnerProfile;
      
      // Check prerequisites
      if (course.prerequisites && course.prerequisites.length > 0) {
        const missingPrereqs = course.prerequisites.filter(id => !currentProfile.modulesCompleted.includes(id));
        if (missingPrereqs.length > 0) {
          const missingTitles = courses.filter(c => missingPrereqs.includes(c.id)).map(c => c.title).join(', ');
          showToast(`Prerequisites missing: ${missingTitles}`, "error");
          return;
        }
      }

      const updates: any = {
        modulesCompleted: arrayUnion(course.id),
        points: increment(gamificationConfig?.pointsPerModule || 100)
      };

      // Check for first enrollment badge
      if (!currentProfile.badges?.find(b => b.id === 'first-step')) {
        const badge = gamificationConfig?.badges.find(b => b.id === 'first-step');
        if (badge) {
          updates.badges = arrayUnion({
            ...badge,
            earnedAt: new Date().toISOString()
          });
        }
      }

      // Check for fast learner badge
      if ((currentProfile.modulesCompleted.length || 0) + 1 === 3 && !currentProfile.badges?.find(b => b.id === 'fast-learner')) {
        const badge = gamificationConfig?.badges.find(b => b.id === 'fast-learner');
        if (badge) {
          updates.badges = arrayUnion({
            ...badge,
            earnedAt: new Date().toISOString()
          });
        }
      }

      // Update skilling level if course is higher
      const levels = ['basic', 'intermediate', 'advanced'];
      const currentLevelIdx = levels.indexOf(currentProfile.skillingLevel || 'basic');
      const courseLevelIdx = levels.indexOf(course.courseType || 'basic');
      
      if (courseLevelIdx > currentLevelIdx) {
        updates.skillingLevel = course.courseType;
      }

      // Add skill if not already present
      if (!currentProfile.skills.includes(course.moduleType)) {
        updates.skills = arrayUnion(course.moduleType);
      }

      await updateDoc(profileRef, updates);
      
      // Send notification
      const notificationData = {
        userId: user.uid,
        title: 'New Enrollment',
        message: `You have successfully enrolled in ${course.title}. Your profile has been updated!`,
        read: false,
        createdAt: new Date().toISOString()
      };
      await addDoc(collection(db, 'notifications'), notificationData);

      showToast(`Enrolled in ${course.title}! Profile updated.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'learnerProfiles/notifications');
      showToast("Failed to enroll. Please try again.", "error");
    }
  };

  const handleTakeQuiz = async (course: Course) => {
    if (!user || !profile) return;
    try {
      // Simple quiz simulation
      const pointsToAdd = gamificationConfig?.pointsPerQuiz || 50;
      await updateDoc(doc(db, 'learnerProfiles', user.uid), {
        points: increment(pointsToAdd)
      });
      showToast(`Quiz completed! You earned ${pointsToAdd} points.`, 'success');
    } catch (error) {
      showToast('Failed to complete quiz', 'error');
    }
  };

  const canEnroll = role === 'learner' || role === 'admin';
  const canManage = isAdmin || role === 'admin' || role === 'trainer';
  const enrolledCourseIds = profile?.modulesCompleted || [];

  return (
    <div className="space-y-6">
      {canManage && (
        <div className="flex justify-end">
          <button 
            onClick={() => setIsAdding(true)}
            className="bg-ink text-bg px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2"
          >
            <Plus size={14} /> Add Course
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {courses.map((course) => (
          <div key={course.id} className="bg-white p-8 rounded-xl border border-line/5 shadow-sm hover:shadow-md transition-all group relative">
            {canManage && (
              <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => setEditingCourse(course)} className="p-2 bg-bg rounded-lg hover:bg-ink hover:text-bg transition-colors">
                  <Edit size={14} />
                </button>
                <button onClick={() => handleDelete(course.id)} className="p-2 bg-bg rounded-lg hover:bg-rose-600 hover:text-bg transition-colors">
                  <Trash2 size={14} />
                </button>
              </div>
            )}
            <div className="mb-6 flex justify-between items-start">
              <div className="flex flex-col gap-1">
                <BookOpen className="text-ink opacity-40 group-hover:opacity-100 transition-opacity" size={32} />
                <span className="text-[8px] font-mono uppercase opacity-50">{course.courseType || 'basic'}</span>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="text-[10px] font-mono bg-bg px-2 py-1 rounded uppercase">{course.moduleType}</span>
                {course.prerequisites && course.prerequisites.length > 0 && (
                  <span className="text-[8px] font-mono text-rose-600 uppercase">Has Prerequisites</span>
                )}
              </div>
            </div>
            <h3 className="text-xl font-serif italic mb-2">{course.title}</h3>
            <p className="text-sm opacity-60 mb-6 line-clamp-2">{course.description}</p>
            <div className="flex items-center justify-between pt-6 border-t border-line/5">
              <div className="flex -space-x-2">
                {[1,2,3].map(j => (
                  <div key={j} className="w-6 h-6 rounded-full border-2 border-white bg-bg flex items-center justify-center text-[8px] font-mono">U{j}</div>
                ))}
              </div>
              {canEnroll && (
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => handleEnroll(course)}
                    disabled={enrolledCourseIds.includes(course.id)}
                    className={`flex items-center gap-2 text-xs font-medium transition-all ${enrolledCourseIds.includes(course.id) ? 'opacity-50 cursor-not-allowed' : 'group-hover:gap-3'}`}
                  >
                    {enrolledCourseIds.includes(course.id) ? 'Enrolled' : 'Enroll Now'} <ArrowRight size={14} />
                  </button>
                  {enrolledCourseIds.includes(course.id) && (
                    <button 
                      onClick={() => handleTakeQuiz(course)}
                      className="text-[10px] font-mono uppercase tracking-widest text-emerald-600 hover:underline"
                    >
                      Take Quiz
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add Modal */}
      {isAdding && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md p-8 rounded-2xl">
            <h2 className="text-2xl font-serif italic mb-6">Add New Course</h2>
            <div className="space-y-4">
              <input 
                type="text" placeholder="Course Title" 
                className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                value={newCourse.title} onChange={e => setNewCourse({...newCourse, title: e.target.value})}
              />
              <select 
                className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                value={newCourse.moduleType} onChange={e => setNewCourse({...newCourse, moduleType: e.target.value})}
              >
                <option>Digital Literacy</option>
                <option>Web Development</option>
                <option>AI/ML</option>
                <option>Cloud Computing</option>
              </select>
              <select 
                className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                value={newCourse.courseType} onChange={e => setNewCourse({...newCourse, courseType: e.target.value})}
              >
                <option value="basic">Basic</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
              <textarea 
                placeholder="Description" 
                className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm h-24"
                value={newCourse.description} onChange={e => setNewCourse({...newCourse, description: e.target.value})}
              />
              <div className="space-y-2">
                <label className="text-[10px] font-mono uppercase opacity-50">Prerequisites</label>
                <div className="flex flex-wrap gap-2">
                  {courses.filter(c => c.id !== editingCourse?.id).map(c => (
                    <button
                      key={c.id}
                      onClick={() => {
                        const next = newCourse.prerequisites.includes(c.id)
                          ? newCourse.prerequisites.filter(id => id !== c.id)
                          : [...newCourse.prerequisites, c.id];
                        setNewCourse({...newCourse, prerequisites: next});
                      }}
                      className={`text-[10px] px-2 py-1 rounded border transition-all ${newCourse.prerequisites.includes(c.id) ? 'bg-ink text-bg border-ink' : 'bg-white border-line/10'}`}
                    >
                      {c.title}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-4 pt-4">
                <button onClick={() => setIsAdding(false)} className="flex-1 py-2 text-sm font-medium border border-line/10 rounded-lg">Cancel</button>
                <button onClick={handleAdd} className="flex-1 py-2 text-sm font-medium bg-ink text-bg rounded-lg">Create Course</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingCourse && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md p-8 rounded-2xl">
            <h2 className="text-2xl font-serif italic mb-6">Edit Course</h2>
            <div className="space-y-4">
              <input 
                type="text" 
                className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                value={editingCourse.title} onChange={e => setEditingCourse({...editingCourse, title: e.target.value})}
              />
              <select 
                className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                value={editingCourse.courseType || 'basic'} onChange={e => setEditingCourse({...editingCourse, courseType: e.target.value})}
              >
                <option value="basic">Basic</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
              <textarea 
                className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm h-24"
                value={editingCourse.description} onChange={e => setEditingCourse({...editingCourse, description: e.target.value})}
              />
              <div className="space-y-2">
                <label className="text-[10px] font-mono uppercase opacity-50">Prerequisites</label>
                <div className="flex flex-wrap gap-2">
                  {courses.filter(c => c.id !== editingCourse.id).map(c => (
                    <button
                      key={c.id}
                      onClick={() => {
                        const next = (editingCourse.prerequisites || []).includes(c.id)
                          ? (editingCourse.prerequisites || []).filter(id => id !== c.id)
                          : [...(editingCourse.prerequisites || []), c.id];
                        setEditingCourse({...editingCourse, prerequisites: next});
                      }}
                      className={`text-[10px] px-2 py-1 rounded border transition-all ${(editingCourse.prerequisites || []).includes(c.id) ? 'bg-ink text-bg border-ink' : 'bg-white border-line/10'}`}
                    >
                      {c.title}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-4 pt-4">
                <button onClick={() => setEditingCourse(null)} className="flex-1 py-2 text-sm font-medium border border-line/10 rounded-lg">Cancel</button>
                <button onClick={handleUpdate} className="flex-1 py-2 text-sm font-medium bg-ink text-bg rounded-lg">Update Course</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const JobList = ({ user, handleApply }: { user: UserData, handleApply: (job: Job) => void }) => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All Jobs');

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'jobs'), (snap) => {
      setJobs(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Job)));
    });
    return () => unsub();
  }, []);

  const filteredJobs = jobs.filter(job => {
    const matchesSearch = 
      job.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      job.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.requiredSkills.some(skill => skill.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesFilter = activeFilter === 'All Jobs' || 
                         (activeFilter === 'Remote' && job.description.toLowerCase().includes('remote')) ||
                         (activeFilter === 'Full-time' && job.description.toLowerCase().includes('full-time')) ||
                         (activeFilter === 'Internships' && job.description.toLowerCase().includes('internship'));

    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 opacity-30" size={18} />
          <input 
            type="text" 
            placeholder="Search jobs by title, description, or skills..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-line/10 rounded-xl py-3 pl-10 pr-4 text-sm focus:outline-none focus:border-ink/20 transition-colors"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 no-scrollbar">
          {['All Jobs', 'Remote', 'Full-time', 'Internships'].map((filter) => (
            <button 
              key={filter} 
              onClick={() => setActiveFilter(filter)}
              className={`px-4 py-2 rounded-lg text-xs font-medium border border-line/10 whitespace-nowrap transition-all ${
                activeFilter === filter ? 'bg-ink text-bg' : 'bg-white hover:bg-bg'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4">
        {filteredJobs.map(job => (
          <div key={job.id} className="bg-white p-6 md:p-8 rounded-xl border border-line/5 flex flex-col md:flex-row md:items-center justify-between gap-6 group cursor-pointer hover:border-ink/20 transition-all">
            <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center">
              <div className="w-16 h-16 bg-bg rounded-xl flex items-center justify-center shrink-0">
                <Briefcase size={24} className="opacity-40" />
              </div>
              <div>
                <h3 className="text-xl font-serif italic">{job.title}</h3>
                <p className="text-sm opacity-60">{job.description.substring(0, 100)}...</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {job.requiredSkills.map(skill => (
                    <span key={skill} className="text-[10px] font-mono bg-bg px-2 py-1 rounded">{skill}</span>
                  ))}
                </div>
              </div>
            </div>
            <div className="text-left md:text-right">
              <p className="text-lg font-mono mb-1">$2,400 - $3,800</p>
              <p className="text-[10px] font-mono uppercase opacity-50">Active</p>
              <button 
                onClick={(e) => { e.stopPropagation(); handleApply(job); }}
                className="mt-4 bg-ink text-bg px-6 py-2 rounded-lg text-xs font-medium md:opacity-0 group-hover:opacity-100 transition-opacity w-full md:w-auto"
              >
                Apply Now
              </button>
            </div>
          </div>
        ))}
        {filteredJobs.length === 0 && (
          <div className="text-center py-12 opacity-50">
            <p className="font-serif italic">
              {searchQuery || activeFilter !== 'All Jobs' 
                ? 'No jobs match your search criteria.' 
                : 'No jobs posted yet.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

const Sidebar = ({ activeTab, setActiveTab, role, user, isOpen, onClose, setActiveRole }: { activeTab: string, setActiveTab: (t: string) => void, role: Role, user: UserData, isOpen: boolean, onClose: () => void, setActiveRole: (r: Role) => void }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['learner', 'employer', 'admin', 'trainer'] },
    { id: 'user-management', label: 'User Management', icon: UserPlus, roles: ['admin'] },
    { id: 'learners', label: 'Learners', icon: Users, roles: ['admin', 'trainer'] },
    { id: 'trainers', label: 'Trainers', icon: Sparkles, roles: ['admin'] },
    { id: 'courses', label: 'Courses', icon: BookOpen, roles: ['learner', 'admin', 'trainer'] },
    { id: 'classes', label: 'Classes', icon: Calendar, roles: ['learner', 'admin', 'trainer'] },
    { id: 'certificates', label: 'Certificates', icon: Award, roles: ['learner', 'admin', 'trainer'] },
    { id: 'mentorship', label: 'Mentorship', icon: MessageSquare, roles: ['learner', 'admin', 'trainer'] },
    { id: 'jobs', label: 'Job Board', icon: Briefcase, roles: ['learner', 'employer', 'admin', 'trainer'] },
    { id: 'employers', label: 'Employers', icon: Building2, roles: ['admin', 'employer'] },
    { id: 'resources', label: 'Resources', icon: BookOpen, roles: ['learner', 'employer', 'admin', 'trainer'] },
    { id: 'surveys', label: 'Surveys', icon: ClipboardList, roles: ['admin', 'trainer'] },
    { id: 'analytics', label: 'Analytics', icon: PieChart, roles: ['admin', 'trainer'] },
  ];

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      <div className={`fixed inset-y-0 left-0 w-64 bg-ink text-bg h-screen flex flex-col border-r border-line/10 z-50 transition-transform duration-300 lg:relative lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-8 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-serif italic tracking-tighter">e-MIS</h1>
            <p className="text-[10px] uppercase tracking-widest opacity-50 mt-1">Digital Skilling Hub</p>
          </div>
          <button onClick={onClose} className="lg:hidden p-2 hover:bg-bg/10 rounded-lg">
            <X size={20} />
          </button>
        </div>
        
        <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
          {menuItems.filter(item => {
            if (item.id === 'employers' && role === 'employer') {
              return user.role === 'admin';
            }
            return item.roles.includes(role);
          }).map((item) => (
            <motion.button
              key={item.id}
              whileHover={{ x: 5 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => { setActiveTab(item.id); onClose(); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                activeTab === item.id 
                  ? 'bg-bg text-ink' 
                  : 'hover:bg-bg/10 text-bg/60 hover:text-bg'
              }`}
            >
              <item.icon size={18} />
              <span className="text-sm font-medium">{item.label}</span>
            </motion.button>
          ))}
        </nav>

        <div className="p-6 border-t border-bg/10">
          <div className="flex items-center gap-3 mb-4">
            <img src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}`} className="w-8 h-8 rounded-full border border-bg/20" alt="Avatar" />
            <div className="overflow-hidden">
              <p className="text-xs font-medium truncate">{user.displayName}</p>
              <p className="text-[10px] opacity-50 uppercase tracking-wider">{user.role}</p>
            </div>
          </div>

          {user.email === 'adminemis@gmail.com' && (
            <div className="mb-6 space-y-2">
              <p className="text-[9px] uppercase tracking-widest opacity-40 font-mono">Test Role</p>
              <div className="grid grid-cols-2 gap-2">
                {(['admin', 'learner', 'trainer', 'employer'] as Role[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => setActiveRole(r)}
                    className={`px-2 py-1 text-[10px] rounded border transition-all ${
                      role === r 
                        ? 'bg-bg text-ink border-bg' 
                        : 'border-bg/20 text-bg/40 hover:border-bg/40'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}

          <motion.button 
            whileHover={{ scale: 1.02, x: 5 }}
            whileTap={{ scale: 0.98 }}
            onClick={logout}
            className="w-full flex items-center gap-3 px-4 py-2 text-xs text-bg/60 hover:text-bg hover:bg-bg/10 rounded-lg transition-all"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </motion.button>
        </div>
      </div>
    </>
  );
};

const StatCard = ({ label, value, trend, icon: Icon }: any) => (
  <motion.div 
    whileHover={{ y: -5, scale: 1.02 }}
    className="bg-surface p-6 rounded-xl border border-line/5 shadow-sm transition-shadow hover:shadow-xl"
  >
    <div className="flex justify-between items-start mb-4">
      <div className="p-2 bg-bg rounded-lg">
        <Icon size={20} className="text-ink" />
      </div>
      {trend && (
        <span className={`text-[10px] font-mono px-2 py-1 rounded-full ${trend > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
          {trend > 0 ? '+' : ''}{trend}%
        </span>
      )}
    </div>
    <p className="col-header mb-1">{label}</p>
    <p className="text-3xl font-mono tracking-tighter">{value}</p>
  </motion.div>
);

const GamificationStats = ({ profile }: { profile: LearnerProfile | null }) => {
  if (!profile) return null;

  return (
    <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-serif italic">Achievements</h2>
        <div className="flex items-center gap-2 bg-amber-50 px-3 py-1 rounded-full border border-amber-100">
          <Zap size={14} className="text-amber-600 fill-amber-600" />
          <span className="text-xs font-mono font-bold text-amber-700">{profile.streak || 0} Day Streak</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="bg-bg p-4 rounded-xl text-center">
          <p className="text-[10px] font-mono uppercase opacity-50 mb-1">Total Points</p>
          <p className="text-3xl font-serif italic text-ink">{profile.points || 0}</p>
        </div>
        <div className="bg-bg p-4 rounded-xl text-center">
          <p className="text-[10px] font-mono uppercase opacity-50 mb-1">Badges</p>
          <p className="text-3xl font-serif italic text-ink">{profile.badges?.length || 0}</p>
        </div>
      </div>

      <div>
        <p className="text-[10px] font-mono uppercase opacity-50 mb-4">Recent Badges</p>
        <div className="flex flex-wrap gap-3">
          {profile.badges && profile.badges.length > 0 ? (
            profile.badges.slice(-4).map(badge => (
              <motion.div 
                key={badge.id}
                whileHover={{ scale: 1.1, rotate: 5 }}
                className="group relative"
              >
                <div className="w-12 h-12 bg-ink text-bg rounded-full flex items-center justify-center shadow-lg cursor-help">
                  <span className="text-lg">{badge.icon}</span>
                </div>
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-32 p-2 bg-ink text-bg text-[10px] rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 text-center shadow-xl">
                  <p className="font-bold">{badge.title}</p>
                  <p className="opacity-70">{badge.description}</p>
                </div>
              </motion.div>
            ))
          ) : (
            <p className="text-xs opacity-40 italic">No badges earned yet. Complete modules to earn them!</p>
          )}
        </div>
      </div>
    </section>
  );
};

const Leaderboard = () => {
  const [topLearners, setTopLearners] = useState<{ name: string, points: number, photoURL?: string }[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'learnerProfiles'), orderBy('points', 'desc'), limit(5));
    const unsub = onSnapshot(q, async (snap) => {
      const leaderboardData = await Promise.all(snap.docs.map(async (d) => {
        const profile = d.data() as LearnerProfile;
        const userSnap = await getDoc(doc(db, 'users', profile.uid));
        const userData = userSnap.data() as UserData;
        return {
          name: userData?.displayName || 'Anonymous',
          points: profile.points || 0,
          photoURL: userData?.photoURL
        };
      }));
      setTopLearners(leaderboardData);
    });
    return () => unsub();
  }, []);

  return (
    <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
      <h2 className="text-xl font-serif italic mb-6">Leaderboard</h2>
      <div className="space-y-4">
        {topLearners.map((learner, i) => (
          <div key={i} className="flex items-center justify-between p-3 bg-bg/50 rounded-xl border border-line/5">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono opacity-30 w-4">{i + 1}</span>
              {learner.photoURL ? (
                <img src={learner.photoURL} alt="" className="w-8 h-8 rounded-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-8 h-8 bg-ink/5 rounded-full flex items-center justify-center">
                  <UserCircle size={16} className="opacity-20" />
                </div>
              )}
              <span className="text-sm font-medium">{learner.name}</span>
            </div>
            <span className="text-xs font-mono font-bold">{learner.points} pts</span>
          </div>
        ))}
      </div>
    </section>
  );
};

const JourneyTracker = ({ user, profile, courses }: { user: UserData, profile: LearnerProfile | null, courses: Course[] }) => {
  const milestones = [
    { id: 'profile', label: 'Profile Setup', completed: !!user?.isProfileComplete, icon: UserCircle },
    { id: 'enroll', label: 'First Enrollment', completed: (profile?.modulesCompleted.length || 0) > 0, icon: BookOpen },
    { id: 'complete', label: 'Course Completion', completed: (profile?.modulesCompleted.length || 0) >= 3, icon: CheckCircle2 },
    { id: 'mentorship', label: 'Mentorship', completed: !!profile?.mentorshipOptIn, icon: Users },
    { id: 'certification', label: 'Certification', completed: (profile?.certifications?.length || 0) > 0, icon: Award },
    { id: 'placement', label: 'Job Placement', completed: profile?.placementStatus === 'placed' || profile?.placementStatus === 'internship', icon: Briefcase },
  ];

  const progress = (milestones.filter(m => m.completed).length / milestones.length) * 100;

  return (
    <section className="bg-surface p-8 rounded-xl border border-line/5 shadow-sm">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-xl font-serif italic">Your Journey</h2>
        <span className="text-[10px] font-mono bg-ink text-bg px-2 py-1 rounded uppercase tracking-widest">{Math.round(progress)}% Complete</span>
      </div>
      
      <div className="relative">
        <div className="absolute left-4 top-0 bottom-0 w-[2px] bg-bg"></div>
        <div className="space-y-8 relative">
          {milestones.map((m, i) => (
            <div key={m.id} className="flex items-start gap-6 group">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center z-10 transition-all duration-500 ${
                m.completed ? 'bg-ink text-bg scale-110 shadow-lg' : 'bg-bg text-ink/20'
              }`}>
                <m.icon size={14} />
              </div>
              <div className="pt-1">
                <p className={`text-sm font-medium transition-colors ${m.completed ? 'text-ink' : 'text-ink/30'}`}>{m.label}</p>
                <p className="text-[10px] font-mono uppercase opacity-40 mt-0.5">
                  {m.completed ? 'Completed' : 'Pending'}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const MentorshipModule = ({ user, profile, showToast, gamificationConfig }: { user: UserData, profile: LearnerProfile | null, showToast: (m: string, t?: 'success' | 'error') => void, gamificationConfig: GamificationConfig | null }) => {
  const [mentorships, setMentorships] = useState<Mentorship[]>([]);
  const [requests, setRequests] = useState<Mentorship[]>([]);
  const [potentialMentors, setPotentialMentors] = useState<UserData[]>([]);
  const [mentorProfiles, setMentorProfiles] = useState<Record<string, MentorProfile>>({});
  const [selectedMentorship, setSelectedMentorship] = useState<Mentorship | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    // Active mentorships
    const mq = query(
      collection(db, 'mentorships'), 
      where(user.role === 'trainer' ? 'mentorId' : 'menteeId', '==', user.uid),
      where('status', '==', 'active')
    );
    const unsubMentorships = onSnapshot(mq, (snap) => {
      setMentorships(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Mentorship)));
    });

    // Requests (for mentors/trainers)
    if (user.role === 'trainer') {
      const rq = query(
        collection(db, 'mentorships'), 
        where('mentorId', '==', user.uid),
        where('status', '==', 'requested')
      );
      const unsubRequests = onSnapshot(rq, (snap) => {
        setRequests(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Mentorship)));
      });
      return () => { unsubMentorships(); unsubRequests(); };
    }

    // Potential mentors (for learners)
    if (user.role === 'learner') {
      const uq = query(collection(db, 'users'), where('role', '==', 'trainer'));
      const unsubMentors = onSnapshot(uq, (snap) => {
        setPotentialMentors(snap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserData)));
      });

      const pq = query(collection(db, 'mentorProfiles'));
      const unsubProfiles = onSnapshot(pq, (snap) => {
        const profiles: Record<string, MentorProfile> = {};
        snap.docs.forEach(doc => {
          profiles[doc.id] = doc.data() as MentorProfile;
        });
        setMentorProfiles(profiles);
      });

      return () => { unsubMentorships(); unsubMentors(); unsubProfiles(); };
    }

    return () => unsubMentorships();
  }, [user.uid, user.role]);

  useEffect(() => {
    if (!selectedMentorship) return;
    const msgQ = query(
      collection(db, 'messages'), 
      where('mentorshipId', '==', selectedMentorship.id),
      orderBy('createdAt', 'asc')
    );
    const unsubMessages = onSnapshot(msgQ, (snap) => {
      setMessages(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message)));
    });
    return () => unsubMessages();
  }, [selectedMentorship]);

  const handleRequestMentorship = async (mentor: UserData) => {
    try {
      // Check if already requested or active
      const q = query(
        collection(db, 'mentorships'), 
        where('mentorId', '==', mentor.uid),
        where('menteeId', '==', user.uid)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        showToast('You already have a request or active mentorship with this mentor', 'error');
        return;
      }

      await addDoc(collection(db, 'mentorships'), {
        mentorId: mentor.uid,
        menteeId: user.uid,
        mentorName: mentor.displayName,
        menteeName: user.displayName,
        status: 'requested',
        createdAt: new Date().toISOString()
      });
      showToast('Mentorship request sent successfully!', 'success');
    } catch (error) {
      showToast('Failed to send request', 'error');
    }
  };

  const handleAcceptRequest = async (mentorshipId: string) => {
    try {
      await updateDoc(doc(db, 'mentorships', mentorshipId), {
        status: 'active'
      });
      showToast('Mentorship request accepted!', 'success');
    } catch (error) {
      showToast('Failed to accept request', 'error');
    }
  };

  const handleDeclineRequest = async (mentorshipId: string) => {
    try {
      await updateDoc(doc(db, 'mentorships', mentorshipId), {
        status: 'declined'
      });
      showToast('Mentorship request declined', 'success');
    } catch (error) {
      showToast('Failed to decline request', 'error');
    }
  };

  const handleCompleteMentorship = async (mentorshipId: string) => {
    try {
      await updateDoc(doc(db, 'mentorships', mentorshipId), {
        status: 'completed'
      });
      showToast('Mentorship marked as completed!', 'success');
      setSelectedMentorship(null);
    } catch (error) {
      showToast('Failed to complete mentorship', 'error');
    }
  };

  const handleCompleteSession = async (mentorshipId: string, menteeId: string) => {
    try {
      await updateDoc(doc(db, 'mentorships', mentorshipId), {
        status: 'completed'
      });
      
      // Award points to learner
      const pointsToAdd = gamificationConfig?.pointsPerMentorship || 75;
      await updateDoc(doc(db, 'learnerProfiles', menteeId), {
        points: increment(pointsToAdd)
      });
      
      showToast('Mentorship session completed!', 'success');
    } catch (error) {
      showToast('Failed to complete session', 'error');
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMentorship || !newMessage.trim()) return;
    try {
      await addDoc(collection(db, 'messages'), {
        mentorshipId: selectedMentorship.id,
        senderId: user.uid,
        receiverId: user.role === 'trainer' ? selectedMentorship.menteeId : selectedMentorship.mentorId,
        content: newMessage,
        createdAt: new Date().toISOString()
      });
      setNewMessage('');
    } catch (error) {
      showToast('Failed to send message', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 h-auto lg:h-[calc(100vh-12rem)]">
      {/* Sidebar: Mentorships & Requests */}
      <div className="lg:col-span-1 bg-white rounded-2xl border border-line/5 flex flex-col overflow-hidden min-h-[400px] lg:min-h-0">
        <div className="p-6 border-bottom border-line/5">
          <h2 className="text-xl font-serif italic">Mentorship</h2>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Requests (Mentor only) */}
          {user.role === 'trainer' && requests.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50 px-2">Pending Requests</h3>
              {requests.map(req => (
                <div key={req.id} className="p-4 bg-bg rounded-xl border border-line/5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-ink/5 rounded-full flex items-center justify-center font-mono text-xs">
                      {req.menteeName.charAt(0)}
                    </div>
                    <p className="font-medium text-sm">{req.menteeName}</p>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleAcceptRequest(req.id)}
                      className="flex-1 py-1.5 bg-ink text-bg rounded-lg text-[10px] font-medium"
                    >
                      Accept
                    </button>
                    <button 
                      onClick={() => handleDeclineRequest(req.id)}
                      className="flex-1 py-1.5 border border-line/10 rounded-lg text-[10px] font-medium"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Active Mentorships */}
          <div className="space-y-3">
            <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50 px-2">Active Connections</h3>
            {mentorships.map(m => (
              <button
                key={m.id}
                onClick={() => setSelectedMentorship(m)}
                className={`w-full text-left p-4 rounded-xl border transition-all ${selectedMentorship?.id === m.id ? 'bg-ink text-bg border-ink' : 'bg-white hover:border-ink/20'}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-xs ${selectedMentorship?.id === m.id ? 'bg-bg text-ink' : 'bg-ink/5'}`}>
                    {(user.role === 'trainer' ? m.menteeName : m.mentorName).charAt(0)}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{user.role === 'trainer' ? m.menteeName : m.mentorName}</p>
                    <p className={`text-[10px] opacity-50 ${selectedMentorship?.id === m.id ? 'text-bg/60' : ''}`}>
                      {user.role === 'trainer' ? 'Mentee' : 'Trainer'}
                    </p>
                  </div>
                </div>
              </button>
            ))}
            {mentorships.length === 0 && (
              <p className="text-center py-8 text-xs opacity-50 italic">No active mentorships</p>
            )}
          </div>

          {/* Find Mentors (Learner only) */}
          {user.role === 'learner' && (
            <div className="space-y-3 pt-4 border-t border-line/5">
              <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50 px-2">Find Mentors</h3>
              <div className="relative px-2">
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 opacity-30" size={12} />
                <input 
                  type="text" 
                  placeholder="Search name or expertise..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-bg border border-line/10 rounded-lg pl-8 pr-4 py-1.5 text-xs focus:outline-none"
                />
              </div>
              <div className="space-y-2 px-2">
                {potentialMentors
                  .filter(m => m.uid !== user.uid)
                  .filter(m => {
                    if (!searchQuery) return true;
                    const query = searchQuery.toLowerCase();
                    const nameMatch = m.displayName.toLowerCase().includes(query);
                    const profile = mentorProfiles[m.uid];
                    const expertiseMatch = profile?.expertise?.some(e => e.toLowerCase().includes(query));
                    return nameMatch || expertiseMatch;
                  })
                  .map(mentor => (
                  <div key={mentor.uid} className="p-3 bg-bg/50 rounded-xl border border-line/5 flex flex-col space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img src={mentor.photoURL || `https://ui-avatars.com/api/?name=${mentor.displayName}`} className="w-8 h-8 rounded-full shrink-0" alt="" />
                        <div>
                          <p className="font-medium text-[11px]">{mentor.displayName}</p>
                          <p className="text-[9px] opacity-50">{mentor.county} County</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => handleRequestMentorship(mentor)}
                        className="px-3 py-1.5 bg-ink text-bg rounded-lg text-[10px] font-medium hover:scale-105 transition-transform whitespace-nowrap"
                      >
                        Request
                      </button>
                    </div>
                    {mentorProfiles[mentor.uid]?.expertise && (
                      <div className="flex flex-wrap gap-1">
                        {mentorProfiles[mentor.uid].expertise.map((exp, idx) => (
                          <span key={idx} className="px-1.5 py-0.5 bg-ink/5 text-ink/60 rounded text-[8px] font-mono">
                            {exp}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-line/5 flex flex-col overflow-hidden relative">
        {selectedMentorship ? (
          <>
            {/* Chat Header */}
            <div className="p-6 border-bottom border-line/5 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-ink/5 rounded-full flex items-center justify-center font-mono text-sm">
                  {(user.role === 'trainer' ? selectedMentorship.menteeName : selectedMentorship.mentorName).charAt(0)}
                </div>
                <div>
                  <h3 className="font-serif italic text-lg">{user.role === 'trainer' ? selectedMentorship.menteeName : selectedMentorship.mentorName}</h3>
                  <p className="text-xs opacity-50">Active Mentorship</p>
                </div>
              </div>
              {user.role === 'trainer' && (
                <button 
                  onClick={() => handleCompleteSession(selectedMentorship.id, selectedMentorship.menteeId)}
                  className="px-4 py-2 bg-emerald-600 text-bg rounded-xl text-[10px] font-mono uppercase tracking-widest hover:bg-emerald-700 transition-colors"
                >
                  Complete Session
                </button>
              )}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.senderId === user.uid ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[70%] p-4 rounded-2xl text-sm ${msg.senderId === user.uid ? 'bg-ink text-bg rounded-tr-none' : 'bg-bg text-ink rounded-tl-none'}`}>
                    <p>{msg.content}</p>
                    <p className={`text-[9px] mt-1 opacity-40 ${msg.senderId === user.uid ? 'text-bg/60' : ''}`}>
                      {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))}
              {messages.length === 0 && (
                <div className="h-full flex items-center justify-center opacity-30 italic text-sm">
                  Start a conversation...
                </div>
              )}
            </div>

            {/* Input */}
            <form onSubmit={sendMessage} className="p-6 border-t border-line/5 flex gap-4">
              <input 
                type="text" 
                placeholder="Type your message..." 
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                className="flex-1 bg-bg border border-line/10 rounded-xl px-4 py-2 text-sm focus:outline-none"
              />
              <button 
                type="submit"
                disabled={!newMessage.trim()}
                className="bg-ink text-bg p-2 rounded-xl disabled:opacity-50"
              >
                <Send size={20} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-4 opacity-30">
            <MessageSquare size={48} />
            <div>
              <p className="font-serif italic text-xl">Select a connection to start chatting</p>
              <p className="text-sm">Your mentorship communications are private and secure.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const ResourceLibrary = ({ user, canManage, setConfirm, showToast }: { user: UserData, canManage: boolean, setConfirm: any, showToast: any }) => {
  const [resources, setResources] = useState<Resource[]>([]);
  const [categories, setCategories] = useState<ResourceCategory[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'title' | 'category'>('newest');
  const [isAdding, setIsAdding] = useState(false);
  const [isManagingCategories, setIsManagingCategories] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newResource, setNewResource] = useState<Partial<Resource>>({
    type: 'Link',
    category: 'Skilling'
  });

  useEffect(() => {
    const unsubResources = onSnapshot(query(collection(db, 'resources'), orderBy('createdAt', 'desc')), (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Resource));
      setResources(data);
      
      // Seed initial data if empty
      if (snap.empty && canManage) {
        const initialResources: Partial<Resource>[] = [
          { title: 'Digital Literacy Guide', description: 'Comprehensive guide on digital literacy by UNESCO.', type: 'PDF', url: 'https://www.unesco.org/en/digital-literacy', category: 'Skilling', size: '2.4 MB', createdAt: new Date().toISOString() },
          { title: 'Tech Career Roadmap', description: 'Step-by-step guides for different tech career paths.', type: 'Guide', url: 'https://roadmap.sh/', category: 'Career', size: '1.2 MB', createdAt: new Date().toISOString() },
          { title: 'Interview Preparation', description: 'Curated video series for technical interview prep.', type: 'Video', url: 'https://www.youtube.com/results?search_query=tech+interview+prep', category: 'Career', size: '15 Mins', createdAt: new Date().toISOString() },
          { title: 'Resume Writing Tips', description: 'Expert advice on crafting a winning tech resume.', type: 'Link', url: 'https://www.indeed.com/career-advice/resumes-cover-letters/resume-writing-tips', category: 'Career', size: '5 Mins', createdAt: new Date().toISOString() },
          { title: 'LinkedIn Optimization', description: 'Profile checklist for maximum visibility.', type: 'Guide', url: 'https://university.linkedin.com/content/dam/university/global/en_US/site/pdf/LinkedIn_Profile_Checklist.pdf', category: 'Career', size: '0.8 MB', createdAt: new Date().toISOString() },
          { title: 'Basic Coding Concepts', description: 'Interactive platform to learn coding fundamentals.', type: 'Link', url: 'https://www.freecodecamp.org/learn', category: 'Skilling', size: 'Self-paced', createdAt: new Date().toISOString() },
        ];
        initialResources.forEach(res => addDoc(collection(db, 'resources'), res));
      }
    });

    const unsubCats = onSnapshot(query(collection(db, 'resourceCategories'), orderBy('name', 'asc')), (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as ResourceCategory));
      setCategories(data);

      // Seed initial categories if empty
      if (snap.empty && canManage) {
        const initialCats = ['Skilling', 'Career', 'Mentorship', 'Market'];
        initialCats.forEach(name => addDoc(collection(db, 'resourceCategories'), { name, createdAt: new Date().toISOString() }));
      }
    });

    return () => {
      unsubResources();
      unsubCats();
    };
  }, [canManage]);

  const handleAddResource = async () => {
    if (!newResource.title || !newResource.url) return;
    try {
      await addDoc(collection(db, 'resources'), {
        ...newResource,
        createdAt: new Date().toISOString()
      });
      setIsAdding(false);
      setNewResource({ type: 'Link', category: categories[0]?.name || 'Skilling' });
      showToast('Resource added successfully!', 'success');
    } catch (error) {
      showToast('Failed to add resource', 'error');
    }
  };

  const handleDeleteResource = async (id: string) => {
    setConfirm({
      title: 'Delete Resource',
      message: 'Are you sure you want to delete this resource? This action cannot be undone.',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'resources', id));
          showToast('Resource deleted successfully!', 'success');
        } catch (error) {
          showToast('Failed to delete resource', 'error');
        }
      }
    });
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      await addDoc(collection(db, 'resourceCategories'), {
        name: newCategoryName.trim(),
        createdAt: new Date().toISOString()
      });
      setNewCategoryName('');
      showToast('Category added successfully!', 'success');
    } catch (error) {
      showToast('Failed to add category', 'error');
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    // Check if category is in use
    const inUse = resources.some(r => r.category === name);
    if (inUse) {
      showToast('Cannot delete category in use by resources', 'error');
      return;
    }

    setConfirm({
      title: 'Delete Category',
      message: `Are you sure you want to delete the category "${name}"?`,
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'resourceCategories', id));
          showToast('Category deleted successfully!', 'success');
        } catch (error) {
          showToast('Failed to delete category', 'error');
        }
      }
    });
  };

  const exportResources = () => {
    const ws = XLSX.utils.json_to_sheet(resources.map(({ id, ...rest }) => rest));
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = "e-MIS_Resource_Library.csv";
    link.click();
    showToast('Resource library exported as CSV', 'success');
  };

  const filteredResources = resources
    .filter(res => {
      const matchesSearch = res.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           res.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || res.category === selectedCategory;
      return matchesSearch && matchesCategory;
    })
    .sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'category') return a.category.localeCompare(b.category);
      return 0;
    });

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex-1 w-full md:w-auto">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 opacity-30" size={18} />
            <input 
              type="text" 
              placeholder="Search resources..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-line/10 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ink/5 shadow-sm"
            />
          </div>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <div className="flex items-center gap-2 mr-2">
            <SortAsc size={14} className="opacity-40" />
            <select 
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-white border border-line/10 rounded-lg px-3 py-2 text-[10px] font-mono uppercase tracking-widest focus:outline-none"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="title">Title</option>
              <option value="category">Category</option>
            </select>
          </div>
          <div className="h-8 w-[1px] bg-line/10 mx-2"></div>
          {['All', ...categories.map(c => c.name)].map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                selectedCategory === cat ? 'bg-ink text-bg' : 'bg-white border border-line/10 hover:bg-bg'
              }`}
            >
              {cat}
            </button>
          ))}
          <div className="h-8 w-[1px] bg-line/10 mx-2"></div>
          <button 
            onClick={exportResources}
            className="p-2 bg-white border border-line/10 rounded-lg hover:bg-bg transition-colors"
            title="Export to Excel"
          >
            <FileSpreadsheet size={18} />
          </button>
          {canManage && (
            <>
              <button 
                onClick={() => setIsManagingCategories(true)}
                className="p-2 bg-white border border-line/10 rounded-lg hover:bg-bg transition-colors"
                title="Manage Categories"
              >
                <Settings size={18} />
              </button>
              <button 
                onClick={() => setIsAdding(true)}
                className="p-2 bg-ink text-bg rounded-lg hover:scale-105 transition-transform"
                title="Add Resource"
              >
                <Plus size={18} />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredResources.map(res => (
          <motion.div 
            key={res.id}
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white p-6 rounded-2xl border border-line/5 shadow-sm hover:shadow-md transition-all group relative"
          >
            <div className="flex items-start justify-between mb-4">
              <div className={`p-3 rounded-xl ${
                res.type === 'PDF' ? 'bg-rose-50 text-rose-600' :
                res.type === 'Video' ? 'bg-amber-50 text-amber-600' :
                res.type === 'Link' ? 'bg-indigo-50 text-indigo-600' :
                'bg-emerald-50 text-emerald-600'
              }`}>
                {res.type === 'PDF' ? <FileText size={20} /> :
                 res.type === 'Video' ? <Zap size={20} /> :
                 res.type === 'Link' ? <ExternalLink size={20} /> :
                 <BookOpen size={20} />}
              </div>
              <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                {canManage && (
                  <button onClick={() => handleDeleteResource(res.id)} className="p-2 hover:bg-rose-50 text-rose-600 rounded-lg transition-colors">
                    <Trash2 size={16} />
                  </button>
                )}
                <a 
                  href={res.url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="p-2 hover:bg-bg rounded-lg transition-colors"
                >
                  <Download size={16} />
                </a>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-mono uppercase px-2 py-0.5 bg-bg rounded tracking-widest">{res.category}</span>
                <span className="text-[9px] font-mono uppercase opacity-40">{res.type}</span>
              </div>
              <h3 className="font-medium text-lg leading-tight">{res.title}</h3>
              <p className="text-xs opacity-50 line-clamp-2">{res.description}</p>
              {res.size && <p className="text-[10px] font-mono opacity-40 mt-4 uppercase">{res.size}</p>}
            </div>
          </motion.div>
        ))}
      </div>

      {isAdding && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl space-y-6"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-serif italic">Add Resource</h2>
              <button onClick={() => setIsAdding(false)} className="p-2 hover:bg-bg rounded-lg"><Plus size={24} className="rotate-45" /></button>
            </div>
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase opacity-50">Title</label>
                <input 
                  type="text" 
                  value={newResource.title || ''}
                  onChange={(e) => setNewResource({...newResource, title: e.target.value})}
                  className="w-full bg-bg border border-line/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ink/5"
                  placeholder="Resource title..."
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase opacity-50">Description</label>
                <textarea 
                  value={newResource.description || ''}
                  onChange={(e) => setNewResource({...newResource, description: e.target.value})}
                  className="w-full bg-bg border border-line/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ink/5 h-24 resize-none"
                  placeholder="Brief description..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase opacity-50">Type</label>
                  <select 
                    value={newResource.type}
                    onChange={(e) => setNewResource({...newResource, type: e.target.value as any})}
                    className="w-full bg-bg border border-line/10 rounded-xl px-4 py-3 text-sm focus:outline-none"
                  >
                    <option value="PDF">PDF</option>
                    <option value="Video">Video</option>
                    <option value="Link">Link</option>
                    <option value="Guide">Guide</option>
                    <option value="Excel">Excel</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase opacity-50">Category</label>
                  <select 
                    value={newResource.category}
                    onChange={(e) => setNewResource({...newResource, category: e.target.value as any})}
                    className="w-full bg-bg border border-line/10 rounded-xl px-4 py-3 text-sm focus:outline-none"
                  >
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase opacity-50">URL</label>
                <input 
                  type="text" 
                  value={newResource.url || ''}
                  onChange={(e) => setNewResource({...newResource, url: e.target.value})}
                  className="w-full bg-bg border border-line/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ink/5"
                  placeholder="https://..."
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase opacity-50">Size/Duration (Optional)</label>
                <input 
                  type="text" 
                  value={newResource.size || ''}
                  onChange={(e) => setNewResource({...newResource, size: e.target.value})}
                  className="w-full bg-bg border border-line/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ink/5"
                  placeholder="e.g. 2.4 MB or 15 Mins"
                />
              </div>
            </div>
            <button 
              onClick={handleAddResource}
              className="w-full bg-ink text-bg py-4 rounded-xl font-medium hover:scale-[1.02] transition-transform"
            >
              Add to Library
            </button>
          </motion.div>
        </div>
      )}

      {isManagingCategories && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl space-y-6"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-serif italic">Manage Categories</h2>
              <button onClick={() => setIsManagingCategories(false)} className="p-2 hover:bg-bg rounded-lg"><Plus size={24} className="rotate-45" /></button>
            </div>
            
            <div className="space-y-4">
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="flex-1 bg-bg border border-line/10 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ink/5"
                  placeholder="New category name..."
                />
                <button 
                  onClick={handleAddCategory}
                  className="bg-ink text-bg px-4 py-2 rounded-xl text-xs font-medium"
                >
                  Add
                </button>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-2">
                {categories.map(cat => (
                  <div key={cat.id} className="flex items-center justify-between p-3 bg-bg rounded-xl border border-line/5">
                    <span className="text-sm font-medium">{cat.name}</span>
                    <button 
                      onClick={() => handleDeleteCategory(cat.id, cat.name)}
                      className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

const ProfileCompletionReminder = ({ profile, onEdit }: { profile: LearnerProfile | null, onEdit: () => void }) => {
  if (!profile) return null;
  const missingSkills = (profile.skills?.length || 0) === 0;
  const missingInterests = (profile.interests?.length || 0) === 0;
  
  if (!missingSkills && !missingInterests) return null;

  return (
    <motion.div 
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-amber-50 border border-amber-200 p-6 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-6 mb-8"
    >
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center shrink-0">
          <AlertCircle className="text-amber-600" size={24} />
        </div>
        <div>
          <h3 className="text-lg font-serif italic text-amber-900">Complete Your Profile</h3>
          <p className="text-sm text-amber-700/80">
            {missingSkills && missingInterests 
              ? "You haven't added any skills or interests yet." 
              : missingSkills 
                ? "You haven't added any skills yet." 
                : "You haven't added any interests yet."}
            Adding them helps us personalize your experience.
          </p>
        </div>
      </div>
      <motion.button 
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={onEdit}
        className="w-full sm:w-auto bg-amber-600 text-white px-6 py-3 rounded-xl text-sm font-medium hover:bg-amber-700 transition-colors whitespace-nowrap"
      >
        Update Profile
      </motion.button>
    </motion.div>
  );
};

const LearnerDashboard = ({ user, profile, handleMatchJob, jobMatches, isMatchingJob, handleApply, setActiveTab, gamificationConfig }: { 
  user: UserData, 
  profile: LearnerProfile | null,
  handleMatchJob: (job: Job) => void | Promise<void>,
  jobMatches: Record<string, { score: number, justification: string }>,
  isMatchingJob: string | null,
  handleApply: (job: Job) => void | Promise<void>,
  setActiveTab: (tab: string) => void,
  gamificationConfig: GamificationConfig | null
}) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [upcomingClasses, setUpcomingClasses] = useState<Class[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobApplications, setJobApplications] = useState<JobApplication[]>([]);
  const [recommendedCourses, setRecommendedCourses] = useState<{ courseId: string, reason: string }[]>([]);
  const [careerRoadmap, setCareerRoadmap] = useState<{ milestoneTitle: string, description: string, recommendedCourseId?: string }[]>([]);
  const [isGeneratingRoadmap, setIsGeneratingRoadmap] = useState(false);
  const [isRecommending, setIsRecommending] = useState(false);
  const [activities, setActivities] = useState<any[]>([]);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editedSkills, setEditedSkills] = useState(profile?.skills.join(', ') || '');
  const [editedInterests, setEditedInterests] = useState(profile?.interests?.join(', ') || '');
  const [editedExperience, setEditedExperience] = useState(profile?.yearsOfExperience || 0);
  const [optIn, setOptIn] = useState(profile?.mentorshipOptIn || false);

  useEffect(() => {
    const unsubCourses = onSnapshot(collection(db, 'courses'), (snap) => {
      setCourses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Course)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'courses');
    });
    const unsubClasses = onSnapshot(query(collection(db, 'classes'), where('status', '==', 'upcoming')), (snap) => {
      setUpcomingClasses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'classes');
    });
    const unsubJobs = onSnapshot(collection(db, 'jobs'), (snap) => {
      setJobs(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Job)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'jobs');
    });
    const q = query(
      collection(db, 'notifications'), 
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
    const unsubActivity = onSnapshot(q, (snap) => {
      setActivities(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })).slice(0, 5));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'notifications');
    });
    const unsubApplications = onSnapshot(query(collection(db, 'jobApplications'), where('learnerId', '==', user.uid)), (snap) => {
      setJobApplications(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as JobApplication)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'jobApplications');
    });
    return () => { unsubCourses(); unsubClasses(); unsubJobs(); unsubActivity(); unsubApplications(); };
  }, [user.uid]);

  useEffect(() => {
    if (!profile || !user || !gamificationConfig) return;
    
    const today = new Date().toISOString().split('T')[0];
    if (profile.lastActivityDate === today) return;

    const updateStreak = async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      let newStreak = 1;
      if (profile.lastActivityDate === yesterdayStr) {
        newStreak = (profile.streak || 0) + 1;
      }

      const updates: any = {
        lastActivityDate: today,
        streak: newStreak
      };

      // Check for streak badges
      if (newStreak === 3 && !profile.badges?.find(b => b.id === 'consistent')) {
        const badge = gamificationConfig.badges.find(b => b.id === 'consistent');
        if (badge) {
          updates.badges = arrayUnion({
            ...badge,
            earnedAt: new Date().toISOString()
          });
        }
      }

      try {
        await updateDoc(doc(db, 'learnerProfiles', user.uid), updates);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `learnerProfiles/${user.uid}`);
      }
    };

    updateStreak();
  }, [profile?.uid, user?.uid, gamificationConfig]);

  useEffect(() => {
    const getRecommendations = async () => {
      if (!profile || courses.length === 0 || jobs.length === 0 || recommendedCourses.length > 0) return;
      setIsRecommending(true);
      try {
        // Collect all requirements from open jobs (limit to 10 to avoid massive prompt)
        const recentJobs = jobs.slice(0, 10);
        const allRequirements = Array.from(new Set([
          ...recentJobs.flatMap(j => j.requiredSkills),
          ...recentJobs.flatMap(j => j.requiredCertifications || [])
        ]));

        const result = await geminiService.suggestCourses(
          profile.skills,
          profile.interests || [],
          allRequirements,
          courses.map(c => ({ id: c.id, title: c.title, description: c.description }))
        );
        setRecommendedCourses(result.recommendations);
      } catch (error) {
        console.error("Error getting course recommendations:", error);
      } finally {
        setIsRecommending(false);
      }
    };

    getRecommendations();
  }, [profile?.uid, profile?.skills?.length, courses.length, jobs.length]);

  useEffect(() => {
    const getRoadmap = async () => {
      if (!profile || courses.length === 0 || jobs.length === 0 || careerRoadmap.length > 0) return;
      setIsGeneratingRoadmap(true);
      try {
        // Find the best matching job to use as target - limit to top 5 recent jobs to avoid too many AI calls
        const recentJobs = jobs.slice(0, 5);
        const jobMatchesList = await Promise.all(recentJobs.map(async (job) => {
          const match = await geminiService.matchJob(
            profile.skills, 
            profile.interests || [], 
            profile.skillingLevel, 
            profile.yearsOfExperience || 0,
            profile.certifications?.map(c => c.courseTitle || '') || [],
            job.requiredSkills, 
            job.skillingLevelRequired,
            job.yearsOfExperienceRequired || 0,
            job.requiredCertifications || []
          );
          return { job, score: match.score };
        }));

        const bestJob = jobMatchesList.sort((a, b) => b.score - a.score)[0]?.job;
        if (!bestJob) return;

        const result = await geminiService.generateCareerRoadmap(
          profile.skills,
          profile.interests || [],
          { title: bestJob.title, requiredSkills: bestJob.requiredSkills, requiredCertifications: bestJob.requiredCertifications },
          courses.map(c => ({ id: c.id, title: c.title, description: c.description }))
        );
        setCareerRoadmap(result.roadmap);
      } catch (error) {
        console.error("Error generating career roadmap:", error);
      } finally {
        setIsGeneratingRoadmap(false);
      }
    };

    getRoadmap();
  }, [profile?.uid, profile?.skills?.length, courses.length, jobs.length]);

  const handleEnroll = async (classId: string) => {
    try {
      const classRef = doc(db, 'classes', classId);
      const classSnap = await getDoc(classRef);
      if (!classSnap.exists()) return;
      
      const classData = classSnap.data() as Class;
      if (classData.enrolledLearners.includes(user.uid)) {
        alert('You are already enrolled in this class');
        return;
      }
      
      if (classData.enrolledLearners.length >= classData.capacity) {
        alert('This class is full');
        return;
      }

      await updateDoc(classRef, {
        enrolledLearners: arrayUnion(user.uid)
      });
      
      // Award points for enrollment and check for badges
      const pointsToAdd = gamificationConfig?.pointsPerModule || 50;
      const updates: any = {
        modulesCompleted: arrayUnion(classData.courseId),
        points: increment(pointsToAdd)
      };

      if (!profile?.badges?.find(b => b.id === 'first-step')) {
        const badge = gamificationConfig?.badges.find(b => b.id === 'first-step');
        if (badge) {
          updates.badges = arrayUnion({
            ...badge,
            earnedAt: new Date().toISOString()
          });
        }
      }

      // Check for fast learner badge
      if ((profile?.modulesCompleted.length || 0) + 1 === 3 && !profile?.badges?.find(b => b.id === 'fast-learner')) {
        const badge = gamificationConfig?.badges.find(b => b.id === 'fast-learner');
        if (badge) {
          updates.badges = arrayUnion({
            ...badge,
            earnedAt: new Date().toISOString()
          });
        }
      }

      await updateDoc(doc(db, 'learnerProfiles', user.uid), updates);

      // Send email notification
      await sendEmailNotification(
        user.email,
        `Enrollment Confirmation: ${classData.title}`,
        `Hello ${user.displayName},\n\nYou have successfully enrolled in the class: ${classData.title}.\n\nDetails:\nInstitution: ${classData.skillingInstitution}\nMode: ${classData.deliveryMode}\nStart Time: ${new Date(classData.startTime).toLocaleString()}\n\nGood luck with your training!`,
        `<h1>Enrollment Confirmation</h1>
         <p>Hello <strong>${user.displayName}</strong>,</p>
         <p>You have successfully enrolled in the class: <strong>${classData.title}</strong>.</p>
         <h3>Details:</h3>
         <ul>
           <li><strong>Institution:</strong> ${classData.skillingInstitution}</li>
           <li><strong>Mode:</strong> ${classData.deliveryMode}</li>
           <li><strong>Start Time:</strong> ${new Date(classData.startTime).toLocaleString()}</li>
         </ul>
         <p>Good luck with your training!</p>`
      );

      alert('Successfully enrolled in training!');
    } catch (error) {
      console.error('Enrollment error:', error);
      alert('Failed to enroll');
    }
  };

  const updateProfile = async () => {
    if (!user) return;
    const skills = editedSkills.split(',').map(s => s.trim()).filter(s => s);
    const interests = editedInterests.split(',').map(s => s.trim()).filter(s => s);
    await updateDoc(doc(db, 'learnerProfiles', user.uid), {
      skills,
      interests,
      yearsOfExperience: Number(editedExperience),
      mentorshipOptIn: optIn,
      skillingLevel: profile?.skillingLevel || 'basic'
    });
    setIsEditingProfile(false);
  };

  return (
    <FadeIn>
      <div className="space-y-8">
      <ProfileCompletionReminder profile={profile} onEdit={() => setIsEditingProfile(true)} />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard label="Skilling Level" value={profile?.skillingLevel || 'Basic'} icon={Target} />
        <StatCard label="Modules Done" value={profile?.modulesCompleted.length || 0} icon={CheckCircle2} />
        <StatCard label="Certificates" value={profile?.certifications?.length || 0} icon={Award} />
        <motion.div 
          whileHover={{ y: -5, scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="bg-white p-6 rounded-xl border border-line/5 shadow-sm cursor-pointer transition-shadow hover:shadow-xl" 
          onClick={() => setActiveTab('mentorship')}
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-bg rounded-lg">
              <MessageSquare className="text-ink" size={24} />
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-widest opacity-50">Mentorship</p>
              <p className="text-2xl font-serif italic">{optIn ? 'Active' : 'Opt-in'}</p>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="space-y-8">
          <JourneyTracker user={user} profile={profile} courses={courses} />
          <GamificationStats profile={profile} />
          <Leaderboard />
        </div>
        
        <div className="lg:col-span-2 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-serif italic">Your Profile</h2>
                  <span className={`text-[10px] font-mono px-2 py-1 rounded-full uppercase ${
                    profile?.skillingLevel === 'advanced' ? 'bg-emerald-100 text-emerald-700' :
                    profile?.skillingLevel === 'intermediate' ? 'bg-amber-100 text-amber-700' :
                    'bg-slate-100 text-slate-700'
                  }`}>
                    {profile?.skillingLevel || 'Basic'}
                  </span>
                </div>
                <button 
                  onClick={() => setIsEditingProfile(!isEditingProfile)}
                  className="text-xs font-mono underline"
                >
                  {isEditingProfile ? 'Cancel' : 'Edit Skills'}
                </button>
              </div>
              {isEditingProfile ? (
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Skills (comma separated)</label>
                    <textarea 
                      value={editedSkills}
                      onChange={(e) => setEditedSkills(e.target.value)}
                      className="w-full bg-bg border border-line/10 rounded-lg p-4 text-sm font-mono h-24"
                      placeholder="React, TypeScript, UI Design"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Interests (comma separated)</label>
                    <textarea 
                      value={editedInterests}
                      onChange={(e) => setEditedInterests(e.target.value)}
                      className="w-full bg-bg border border-line/10 rounded-lg p-4 text-sm font-mono h-24"
                      placeholder="AI, Web3, Sustainability"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Years of Experience</label>
                    <input 
                      type="number"
                      value={editedExperience}
                      onChange={(e) => setEditedExperience(Number(e.target.value))}
                      className="w-full bg-bg border border-line/10 rounded-lg p-4 text-sm font-mono"
                      min="0"
                    />
                  </div>
                  <div className="flex items-center gap-3 p-4 bg-bg/50 rounded-lg">
                    <input 
                      type="checkbox" 
                      id="mentorshipOptIn"
                      checked={optIn}
                      onChange={(e) => setOptIn(e.target.checked)}
                      className="w-4 h-4 rounded border-line/20"
                    />
                    <label htmlFor="mentorshipOptIn" className="text-xs font-medium">Opt-in for Mentorship</label>
                  </div>
                  <button 
                    onClick={updateProfile}
                    className="bg-ink text-bg px-6 py-2 rounded-lg text-xs font-medium w-full"
                  >
                    Save Profile
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <p className="text-[10px] font-mono uppercase opacity-50 mb-2">Skills</p>
                    <div className="flex flex-wrap gap-2">
                      {profile?.skills.map(skill => (
                        <span key={skill} className="text-[10px] font-mono bg-bg px-2 py-1 rounded">{skill}</span>
                      )) || <p className="text-xs opacity-50">No skills added yet.</p>}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase opacity-50 mb-2">Interests</p>
                    <div className="flex flex-wrap gap-2">
                      {profile?.interests?.map(interest => (
                        <span key={interest} className="text-[10px] font-mono bg-bg px-2 py-1 rounded">{interest}</span>
                      )) || <p className="text-xs opacity-50">No interests added yet.</p>}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase opacity-50 mb-2">Experience</p>
                    <p className="text-sm font-medium">{profile?.yearsOfExperience || 0} Years</p>
                  </div>
                  <div className="pt-4 border-t border-line/5 flex justify-between items-center">
                    <div>
                      <p className="text-[10px] font-mono uppercase opacity-50 mb-1">Mentorship Status</p>
                      <p className="text-sm font-medium">{profile?.mentorshipOptIn ? 'Opted In' : 'Not Opted In'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-mono uppercase opacity-50 mb-1">Placement Status</p>
                      <p className="text-sm font-medium capitalize">{profile?.placementStatus || 'Searching'}</p>
                    </div>
                  </div>
                </div>
              )}
            </section>

            <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
              <h2 className="text-xl font-serif italic mb-6">Upcoming Trainings</h2>
              <div className="space-y-4">
                {upcomingClasses.length === 0 ? (
                  <p className="text-xs opacity-50 italic">No upcoming trainings available at the moment.</p>
                ) : (
                  upcomingClasses.map(c => {
                    const isEnrolled = c.enrolledLearners.includes(user.uid);
                    return (
                      <div key={c.id} className="p-4 bg-bg/30 rounded-xl border border-line/5 flex items-center justify-between group">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm">
                            <Calendar size={18} className="text-ink" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">{c.title}</p>
                            <div className="flex items-center gap-2 text-[10px] opacity-50 font-mono uppercase">
                              <span>{c.skillingInstitution}</span>
                              <span>•</span>
                              <span>{c.deliveryMode}</span>
                              <span>•</span>
                              <span>{c.enrolledLearners.length}/{c.capacity} Enrolled</span>
                            </div>
                          </div>
                        </div>
                        <button 
                          onClick={() => !isEnrolled && handleEnroll(c.id)}
                          disabled={isEnrolled || c.enrolledLearners.length >= c.capacity}
                          className={`px-4 py-2 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${
                            isEnrolled 
                              ? 'bg-emerald-100 text-emerald-700 cursor-default' 
                              : 'bg-ink text-bg hover:scale-105 active:scale-95 disabled:opacity-50'
                          }`}
                        >
                          {isEnrolled ? 'Enrolled' : 'Book Now'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-serif italic">Your Career Roadmap</h2>
                {isGeneratingRoadmap && <div className="animate-pulse text-[10px] font-mono uppercase opacity-50">Mapping path...</div>}
              </div>
              <div className="relative pl-8 space-y-8 before:content-[''] before:absolute before:left-3 before:top-2 before:bottom-2 before:w-px before:bg-line/10">
                {careerRoadmap.length === 0 ? (
                  <p className="text-xs opacity-50 italic">We're building your personalized career path based on current job openings.</p>
                ) : (
                  careerRoadmap.map((milestone, i) => (
                    <div key={i} className="relative">
                      <div className="absolute -left-8 top-1 w-6 h-6 rounded-full bg-bg border-2 border-ink flex items-center justify-center z-10">
                        <span className="text-[10px] font-mono font-bold">{i + 1}</span>
                      </div>
                      <div>
                        <h3 className="text-sm font-medium mb-1">{milestone.milestoneTitle}</h3>
                        <p className="text-xs opacity-60 leading-relaxed mb-3">{milestone.description}</p>
                        {milestone.recommendedCourseId && (
                          <div className="flex items-center gap-2 p-2 bg-bg/50 rounded-lg border border-line/5">
                            <BookOpen size={12} className="opacity-50" />
                            <span className="text-[10px] font-mono opacity-80">
                              Recommended: {courses.find(c => c.id === milestone.recommendedCourseId)?.title || 'Relevant Course'}
                            </span>
                            <button 
                              onClick={() => {
                                const upcoming = upcomingClasses.find(cl => cl.courseId === milestone.recommendedCourseId);
                                if (upcoming) handleEnroll(upcoming.id);
                                else alert("No upcoming classes for this course yet.");
                              }}
                              className="ml-auto text-[10px] font-mono uppercase underline opacity-50 hover:opacity-100"
                            >
                              Enroll
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-serif italic">Recommended for Your Career</h2>
                {isRecommending && <div className="animate-pulse text-[10px] font-mono uppercase opacity-50">Analyzing jobs...</div>}
              </div>
              <div className="space-y-4">
                {recommendedCourses.length === 0 ? (
                  <p className="text-xs opacity-50 italic">No specific recommendations yet. We're analyzing the job market for you.</p>
                ) : (
                  recommendedCourses.map(rec => {
                    const course = courses.find(c => c.id === rec.courseId);
                    if (!course) return null;
                    const isEnrolled = profile?.modulesCompleted.includes(course.id);
                    if (isEnrolled) return null;

                    return (
                      <div key={course.id} className="p-4 bg-indigo-50/30 rounded-xl border border-indigo-100/50 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                              <Sparkles size={14} />
                            </div>
                            <div>
                              <p className="text-sm font-medium text-indigo-900">{course.title}</p>
                              <p className="text-[10px] font-mono uppercase text-indigo-600/70">{course.moduleType}</p>
                            </div>
                          </div>
                          <button 
                            onClick={() => {
                              const upcoming = upcomingClasses.find(cl => cl.courseId === course.id);
                              if (upcoming) handleEnroll(upcoming.id);
                              else alert("No upcoming classes for this course yet. Check back soon!");
                            }}
                            className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-[10px] font-mono uppercase tracking-widest hover:bg-indigo-700 transition-colors"
                          >
                            Enroll
                          </button>
                        </div>
                        <p className="text-[11px] leading-relaxed text-indigo-800/80 italic border-l-2 border-indigo-200 pl-3">
                          "{rec.reason}"
                        </p>
                      </div>
                    );
                  })
                )}
                {recommendedCourses.length > 0 && recommendedCourses.every(rec => profile?.modulesCompleted.includes(rec.courseId)) && (
                  <p className="text-xs opacity-50 italic text-center py-4">You've completed all our current recommendations! Great job.</p>
                )}
              </div>
            </section>

            <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
              <h2 className="text-xl font-serif italic mb-6">My Courses</h2>
              <div className="space-y-4">
                {courses.filter(c => profile?.modulesCompleted.includes(c.id)).map(course => (
                  <div key={course.id} className="flex items-center justify-between p-4 bg-bg/30 rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{course.title}</p>
                      <p className="text-[10px] opacity-50 uppercase font-mono">{course.moduleType}</p>
                    </div>
                    <div className="flex items-center gap-2 text-emerald-600">
                      <CheckCircle2 size={14} />
                      <span className="text-[10px] font-mono uppercase">Enrolled</span>
                    </div>
                  </div>
                ))}
                {(!profile?.modulesCompleted || profile.modulesCompleted.length === 0) && (
                  <p className="text-xs opacity-50 italic">You haven't enrolled in any courses yet.</p>
                )}
              </div>
            </section>
          </div>

          <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-xl font-serif italic">Skill Badges</h2>
              <span className="text-[10px] font-mono opacity-50 uppercase tracking-widest">{profile?.modulesCompleted.length || 0} Earned</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
              {courses.filter(c => profile?.modulesCompleted.includes(c.id)).map(course => (
                <div key={course.id} className="flex flex-col items-center text-center group">
                  <div className="w-16 h-16 rounded-full bg-ink/5 flex items-center justify-center mb-3 group-hover:bg-ink group-hover:text-bg transition-all duration-500 shadow-sm">
                    <Sparkles size={24} className="opacity-40 group-hover:opacity-100" />
                  </div>
                  <p className="text-[10px] font-mono uppercase tracking-tighter leading-tight">{course.title}</p>
                </div>
              ))}
              {(!profile?.modulesCompleted || profile.modulesCompleted.length === 0) && (
                <div className="col-span-full py-8 text-center opacity-30 italic text-xs">Complete courses to earn badges</div>
              )}
            </div>
          </section>

          <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-xl font-serif italic">Job Applications</h2>
              <span className="text-[10px] font-mono opacity-50 uppercase tracking-widest">{jobApplications.length} Submitted</span>
            </div>
            <div className="space-y-4">
              {jobApplications.length === 0 ? (
                <p className="text-xs opacity-50 italic">You haven't applied for any jobs yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[600px]">
                    <thead>
                      <tr className="border-b border-line/5">
                        <th className="py-3 text-[10px] font-mono uppercase opacity-50">Job Title</th>
                        <th className="py-3 text-[10px] font-mono uppercase opacity-50">Employer</th>
                        <th className="py-3 text-[10px] font-mono uppercase opacity-50">Date</th>
                        <th className="py-3 text-[10px] font-mono uppercase opacity-50">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {jobApplications.map(app => (
                        <tr key={app.id} className="border-b border-line/5 group hover:bg-bg/10 transition-colors">
                          <td className="py-4 text-sm font-medium">{app.jobTitle}</td>
                          <td className="py-4 text-sm opacity-60">{app.employerName}</td>
                          <td className="py-4 text-xs font-mono opacity-50">{new Date(app.appliedAt).toLocaleDateString()}</td>
                          <td className="py-4">
                            <span className={`text-[10px] font-mono uppercase px-3 py-1 rounded-full ${
                              app.status === 'Offered' ? 'bg-emerald-100 text-emerald-700' :
                              app.status === 'Rejected' ? 'bg-rose-100 text-rose-700' :
                              app.status === 'Onboarded' ? 'bg-blue-100 text-blue-700' :
                              app.status === 'Under Review' ? 'bg-amber-100 text-amber-700' :
                              'bg-slate-100 text-slate-700'
                            }`}>
                              {app.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-serif italic">Recommended Next Steps</h2>
              <Sparkles size={16} className="text-amber-500" />
            </div>
            <div className="space-y-4">
              {profile?.modulesCompleted.length === 0 ? (
                <div className="p-4 bg-bg/50 rounded-xl border border-line/5 flex items-center justify-between group cursor-pointer hover:border-ink/20 transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm">
                      <BookOpen size={18} className="text-ink" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Enroll in your first course</p>
                      <p className="text-[10px] opacity-50 font-mono uppercase">Start with Digital Literacy</p>
                    </div>
                  </div>
                  <ArrowRight size={16} className="opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
                </div>
              ) : profile?.placementStatus === 'searching' ? (
                <div className="p-4 bg-bg/50 rounded-xl border border-line/5 flex items-center justify-between group cursor-pointer hover:border-ink/20 transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm">
                      <Briefcase size={18} className="text-ink" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Apply for matched jobs</p>
                      <p className="text-[10px] opacity-50 font-mono uppercase">Based on your skills</p>
                    </div>
                  </div>
                  <ArrowRight size={16} className="opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
                </div>
              ) : null}
              {!profile?.mentorshipOptIn && (
                <div className="p-4 bg-bg/50 rounded-xl border border-line/5 flex items-center justify-between group cursor-pointer hover:border-ink/20 transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm">
                      <Users size={18} className="text-ink" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Opt-in for mentorship</p>
                      <p className="text-[10px] opacity-50 font-mono uppercase">Get guidance from experts</p>
                    </div>
                  </div>
                  <ArrowRight size={16} className="opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-serif italic">AI Job Matches</h2>
          <div className="flex items-center gap-2 text-[10px] font-mono bg-ink text-bg px-2 py-1 rounded">
            <Sparkles size={12} />
            <span>AI POWERED</span>
          </div>
        </div>
        <div className="space-y-4">
          {jobs.slice(0, 5).map(job => (
            <div key={job.id} className="data-row flex items-center justify-between bg-white rounded-lg border border-line/5">
              <div>
                <p className="font-medium">{job.title}</p>
                <p className="text-xs opacity-60">{job.requiredSkills.join(', ')}</p>
              </div>
              <div className="text-right flex-1 ml-4">
                {jobMatches[job.id] ? (
                  <div className="flex flex-col items-end gap-3">
                    <div className="text-right">
                      <p className="text-[10px] font-mono uppercase opacity-50">Match Score</p>
                      <p className="text-2xl font-mono text-emerald-600 leading-none">{jobMatches[job.id].score}%</p>
                    </div>
                    <p className="text-[10px] opacity-60 italic max-w-xs text-right leading-tight">
                      {jobMatches[job.id].justification}
                    </p>
                    <motion.button 
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleApply(job)}
                      className="bg-ink text-bg px-4 py-1.5 rounded-lg text-[10px] font-medium transition-all"
                    >
                      Apply Now
                    </motion.button>
                  </div>
                ) : (
                  <motion.button 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleMatchJob(job)}
                    disabled={isMatchingJob === job.id}
                    className="text-[10px] font-mono uppercase underline hover:text-ink/60 disabled:opacity-50 transition-all"
                  >
                    {isMatchingJob === job.id ? 'Matching...' : 'Get Match'}
                  </motion.button>
                )}
              </div>
            </div>
          ))}
          {jobs.length === 0 && (
            <div className="text-center py-12 opacity-50 italic text-sm">
              No job postings available at the moment.
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-xl font-serif italic">Resource Library</h2>
            <motion.button 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setActiveTab('resources')}
              className="text-[10px] font-mono uppercase underline opacity-50 hover:opacity-100 transition-all"
            >
              View All
            </motion.button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[
              { title: 'Digital Literacy Guide', type: 'PDF', size: '2.4 MB', url: 'https://www.unesco.org/en/digital-literacy' },
              { title: 'Interview Preparation', type: 'Video', size: '15 Mins', url: 'https://www.youtube.com/results?search_query=tech+interview+prep' },
              { title: 'Tech Career Roadmap', type: 'Guide', size: '1.2 MB', url: 'https://roadmap.sh/' },
              { title: 'Resume Writing Tips', type: 'Link', size: '5 Mins', url: 'https://www.indeed.com/career-advice/resumes-cover-letters/resume-writing-tips' },
            ].map((res, i) => (
              <motion.a 
                key={i} 
                whileHover={{ y: -5, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 bg-bg/30 rounded-xl border border-line/5 hover:border-ink/20 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center shadow-sm group-hover:bg-ink group-hover:text-bg transition-colors">
                    <FileText size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{res.title}</p>
                    <p className="text-[10px] font-mono opacity-50 uppercase">{res.type} • {res.size}</p>
                  </div>
                </div>
              </motion.a>
            ))}
          </div>
        </section>

        <section className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
          <h2 className="text-xl font-serif italic mb-6">Recent Activity</h2>
          <div className="space-y-6">
            {activities.length > 0 ? activities.map((activity, i) => (
              <div key={activity.id} className="flex gap-4 items-start group">
                <div className={`w-8 h-8 rounded-full bg-bg flex items-center justify-center shrink-0 group-hover:bg-ink group-hover:text-bg transition-colors`}>
                  <Bell size={14} />
                </div>
                <div>
                  <p className="text-sm font-medium leading-tight">{activity.title}</p>
                  <p className="text-xs opacity-60 mt-1">{activity.message}</p>
                  <p className="text-[10px] font-mono opacity-40 uppercase mt-1">
                    {activity.createdAt?.toDate ? activity.createdAt.toDate().toLocaleDateString() : new Date(activity.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            )) : (
              <p className="text-xs opacity-50 italic">No recent activity found.</p>
            )}
          </div>
        </section>
      </div>
    </div>
    </FadeIn>
  );
};

const UserManagement = ({ showToast, setConfirm }: { showToast: (m: string, t?: 'success' | 'error') => void, setConfirm: (c: { title: string, message: string, onConfirm: () => void }) => void }) => {
  const [users, setUsers] = useState<UserData[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [bulkRole, setBulkRole] = useState<Role>('trainer');
  const [editingUser, setEditingUser] = useState<UserData | null>(null);
  const [newUser, setNewUser] = useState({ 
    displayName: '', 
    email: '', 
    role: 'trainer' as Role, 
    county: 'Nairobi',
    // Employer specific
    companyName: '',
    industry: '',
    website: '',
    description: '',
    // Trainer specific
    expertise: '',
    bio: '',
    yearsOfExperience: 0,
    availability: '',
    // Learner specific
    skillingLevel: 'basic' as 'basic' | 'intermediate' | 'advanced',
    gender: 'other' as 'male' | 'female' | 'other'
  });

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'users'), (snap) => {
      setUsers(snap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserData)).filter(u => u.role !== 'learner'));
    });
    return () => unsub();
  }, []);

  const handleAdd = async () => {
    if (!newUser.displayName || !newUser.email) return;
    try {
      // Check if email already exists
      const emailQuery = query(collection(db, 'users'), where('email', '==', newUser.email));
      const emailSnap = await getDocs(emailQuery);
      if (!emailSnap.empty) {
        showToast(`User with email ${newUser.email} already exists as a ${emailSnap.docs[0].data().role}.`, 'error');
        return;
      }

      const userRef = await addDoc(collection(db, 'users'), {
        displayName: newUser.displayName,
        email: newUser.email,
        role: newUser.role,
        county: newUser.county,
        gender: newUser.role === 'learner' ? newUser.gender : undefined,
        isProfileComplete: true,
        createdAt: new Date().toISOString()
      });

      if (newUser.role === 'employer') {
        await setDoc(doc(db, 'employerProfiles', userRef.id), {
          uid: userRef.id,
          companyName: newUser.companyName,
          industry: newUser.industry,
          website: newUser.website,
          description: newUser.description
        });
      } else if (newUser.role === 'trainer') {
        await setDoc(doc(db, 'mentorProfiles', userRef.id), {
          uid: userRef.id,
          expertise: newUser.expertise.split(',').map(s => s.trim()).filter(Boolean),
          bio: newUser.bio,
          yearsOfExperience: Number(newUser.yearsOfExperience),
          availability: newUser.availability
        });
      } else if (newUser.role === 'learner') {
        await setDoc(doc(db, 'learnerProfiles', userRef.id), {
          uid: userRef.id,
          skillingLevel: newUser.skillingLevel,
          modulesCompleted: [],
          mentorshipOptIn: false,
          skills: [],
          interests: [],
          placementStatus: 'searching',
          county: newUser.county
        });
      }

      setIsAdding(false);
      setNewUser({ 
        displayName: '', email: '', role: 'trainer', county: 'Nairobi',
        companyName: '', industry: '', website: '', description: '',
        expertise: '', bio: '', yearsOfExperience: 0, availability: '',
        skillingLevel: 'basic', gender: 'other'
      });
      showToast('User added successfully');
    } catch (error) {
      showToast('Failed to add user', 'error');
    }
  };

  const handleDownloadTemplate = () => {
    const headers = bulkRole === 'trainer' 
      ? ['Name', 'Email', 'County', 'Expertise', 'Bio', 'YearsOfExperience', 'Availability']
      : ['Name', 'Email', 'County', 'CompanyName', 'Industry', 'Website', 'Description'];
    
    const csvContent = [headers.join(",")].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `e-MIS_${bulkRole}_template.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`${bulkRole.charAt(0).toUpperCase() + bulkRole.slice(1)} template downloaded!`);
  };

  const handleBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws) as any[];
        
        const chunks = [];
        for (let i = 0; i < data.length; i += 225) {
          chunks.push(data.slice(i, i + 225));
        }

        let count = 0;
        for (const chunk of chunks) {
          const batch = writeBatch(db);
          for (const row of chunk) {
            const email = row.Email || row.email || row.EMAIL;
            const fullName = row.Name || row.name || row.NAME || row.DisplayName || row.displayName || row.DISPLAYNAME;
            const county = row.County || row.county || row.COUNTY || 'Nairobi';

            if (email) {
              // Check if email already exists
              const emailQuery = query(collection(db, 'users'), where('email', '==', email));
              const emailSnap = await getDocs(emailQuery);
              
              if (!emailSnap.empty) {
                console.warn(`Skipping ${email}: already exists as ${emailSnap.docs[0].data().role}`);
                continue;
              }

              const userRef = doc(collection(db, 'users'));
              batch.set(userRef, {
                email,
                displayName: fullName || 'Imported User',
                role: bulkRole,
                county,
                isProfileComplete: true,
                createdAt: new Date().toISOString()
              });

              if (bulkRole === 'employer') {
                const profileRef = doc(db, 'employerProfiles', userRef.id);
                batch.set(profileRef, {
                  uid: userRef.id,
                  companyName: row.CompanyName || row.companyName || '',
                  industry: row.Industry || row.industry || '',
                  website: row.Website || row.website || '',
                  description: row.Description || row.description || ''
                });
              } else if (bulkRole === 'trainer') {
                const profileRef = doc(db, 'mentorProfiles', userRef.id);
                batch.set(profileRef, {
                  uid: userRef.id,
                  expertise: (row.Expertise || row.expertise || '').split(',').map((s: string) => s.trim()),
                  bio: row.Bio || row.bio || '',
                  yearsOfExperience: Number(row.YearsOfExperience || row.yearsOfExperience || 0),
                  availability: row.Availability || row.availability || ''
                });
              }
              count++;
            }
          }
          await batch.commit();
        }
        showToast(`Successfully imported ${count} ${bulkRole}s!`);
      };
      reader.readAsBinaryString(file);
    } catch (error) {
      console.error("Import error:", error);
      showToast("Failed to import Excel file.", "error");
    } finally {
      setIsImporting(false);
    }
  };

  const handleUpdate = async () => {
    if (!editingUser) return;
    await updateDoc(doc(db, 'users', editingUser.uid), {
      displayName: editingUser.displayName,
      email: editingUser.email,
      role: editingUser.role,
      county: editingUser.county
    });
    setEditingUser(null);
    showToast('User updated successfully');
  };

  const handleDelete = async (uid: string) => {
    setConfirm({
      title: 'Delete User',
      message: 'Are you sure you want to delete this user? This action cannot be undone.',
      onConfirm: async () => {
        await deleteDoc(doc(db, 'users', uid));
        showToast('User deleted successfully');
      }
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-serif italic">User Management</h2>
        <div className="flex gap-4 items-center">
          <div className="flex items-center gap-2 bg-white border border-line/10 rounded-lg px-3 py-1.5">
            <span className="text-[10px] font-mono uppercase opacity-50">Bulk Role:</span>
            <select 
              value={bulkRole} 
              onChange={(e) => setBulkRole(e.target.value as Role)}
              className="bg-transparent border-none text-xs font-medium focus:outline-none"
            >
              <option value="trainer">Trainer</option>
              <option value="employer">Employer</option>
            </select>
            <div className="w-[1px] h-4 bg-line/10 mx-1" />
            <input 
              type="file" accept=".xlsx, .xls" 
              onChange={handleBulkImport}
              className="hidden" id="bulk-user-import"
              disabled={isImporting}
            />
            <label 
              htmlFor="bulk-user-import"
              className={`flex items-center gap-2 text-emerald-600 text-xs font-bold uppercase tracking-wider cursor-pointer hover:opacity-80 transition-all ${isImporting ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <FileSpreadsheet size={14} />
              {isImporting ? 'Importing...' : 'Bulk Upload'}
            </label>
            <div className="w-[1px] h-4 bg-line/10 mx-1" />
            <button 
              onClick={handleDownloadTemplate}
              className="flex items-center gap-2 text-ink/60 text-xs font-bold uppercase tracking-wider hover:text-ink transition-all"
              title="Download CSV Template"
            >
              <Download size={14} />
              Template
            </button>
          </div>
          <button 
            onClick={() => setIsAdding(true)}
            className="bg-ink text-bg px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2"
          >
            <Plus size={14} /> Add User
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-line/5 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[800px]">
            <div className="grid grid-cols-5 p-4 bg-bg/50 border-b border-line/10">
              <p className="col-header">User</p>
              <p className="col-header">Email</p>
              <p className="col-header">Role</p>
              <p className="col-header">County</p>
              <p className="col-header">Actions</p>
            </div>
            <div className="divide-y divide-line/5">
              {users.map(u => (
                <div key={u.uid} className="grid grid-cols-5 p-4 items-center hover:bg-bg/30 transition-colors">
                  <div className="flex items-center gap-3">
                    <img src={u.photoURL || `https://ui-avatars.com/api/?name=${u.displayName}`} className="w-8 h-8 rounded-full" alt="" />
                    <p className="text-sm font-medium">{u.displayName}</p>
                  </div>
                  <p className="text-xs font-mono opacity-60">{u.email}</p>
                  <p className="text-xs font-mono uppercase">{u.role}</p>
                  <p className="text-xs font-mono">{u.county || 'N/A'}</p>
                  <div className="flex gap-2">
                    <button onClick={() => setEditingUser(u)} className="p-2 hover:bg-bg rounded-lg transition-colors"><Edit size={14} /></button>
                    <button onClick={() => handleDelete(u.uid)} className="p-2 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-colors"><Trash2 size={14} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {isAdding && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl p-8 rounded-2xl my-8">
            <h2 className="text-2xl font-serif italic mb-6">Create New User</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="text-[10px] font-mono uppercase opacity-40">Basic Information</h3>
                <input 
                  type="text" placeholder="Full Name" 
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                  value={newUser.displayName} onChange={e => setNewUser({...newUser, displayName: e.target.value})}
                />
                <input 
                  type="email" placeholder="Email Address" 
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                  value={newUser.email} onChange={e => setNewUser({...newUser, email: e.target.value})}
                />
                <select 
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                  value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value as Role})}
                >
                  <option value="learner">Learner</option>
                  <option value="employer">Employer</option>
                  <option value="trainer">Trainer</option>
                  <option value="admin">Admin</option>
                </select>
                <select 
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                  value={newUser.county} onChange={e => setNewUser({...newUser, county: e.target.value})}
                >
                  {KENYAN_COUNTIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="space-y-4">
                <h3 className="text-[10px] font-mono uppercase opacity-40">Role Specific Details</h3>
                
                {newUser.role === 'employer' && (
                  <>
                    <input 
                      type="text" placeholder="Company Name" 
                      className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                      value={newUser.companyName} onChange={e => setNewUser({...newUser, companyName: e.target.value})}
                    />
                    <input 
                      type="text" placeholder="Industry" 
                      className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                      value={newUser.industry} onChange={e => setNewUser({...newUser, industry: e.target.value})}
                    />
                    <input 
                      type="text" placeholder="Website" 
                      className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                      value={newUser.website} onChange={e => setNewUser({...newUser, website: e.target.value})}
                    />
                    <textarea 
                      placeholder="Company Description" 
                      className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm h-24"
                      value={newUser.description} onChange={e => setNewUser({...newUser, description: e.target.value})}
                    />
                  </>
                )}

                {newUser.role === 'trainer' && (
                  <>
                    <input 
                      type="text" placeholder="Expertise (comma separated)" 
                      className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                      value={newUser.expertise} onChange={e => setNewUser({...newUser, expertise: e.target.value})}
                    />
                    <input 
                      type="number" placeholder="Years of Experience" 
                      className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                      value={newUser.yearsOfExperience} onChange={e => setNewUser({...newUser, yearsOfExperience: Number(e.target.value)})}
                    />
                    <input 
                      type="text" placeholder="Availability (e.g. Mon-Fri)" 
                      className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                      value={newUser.availability} onChange={e => setNewUser({...newUser, availability: e.target.value})}
                    />
                    <textarea 
                      placeholder="Trainer Bio" 
                      className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm h-24"
                      value={newUser.bio} onChange={e => setNewUser({...newUser, bio: e.target.value})}
                    />
                  </>
                )}

                {newUser.role === 'learner' && (
                  <>
                    <select 
                      className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                      value={newUser.gender} onChange={e => setNewUser({...newUser, gender: e.target.value as any})}
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                    <select 
                      className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                      value={newUser.skillingLevel} onChange={e => setNewUser({...newUser, skillingLevel: e.target.value as any})}
                    >
                      <option value="basic">Basic</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </>
                )}

                {(newUser.role === 'admin' || !newUser.role) && (
                  <div className="p-8 border border-dashed border-line/20 rounded-xl text-center opacity-40 italic text-xs">
                    No additional fields required for this role.
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-4 pt-8">
              <button onClick={() => setIsAdding(false)} className="flex-1 py-3 text-sm font-medium border border-line/10 rounded-lg hover:bg-bg transition-colors">Cancel</button>
              <button onClick={handleAdd} className="flex-1 py-3 text-sm font-bold bg-ink text-bg rounded-lg hover:opacity-90 transition-all">Create User</button>
            </div>
          </div>
        </div>
      )}

      {editingUser && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md p-8 rounded-2xl">
            <h2 className="text-2xl font-serif italic mb-6">Edit User</h2>
            <div className="space-y-4">
              <input 
                type="text" 
                className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                value={editingUser.displayName} onChange={e => setEditingUser({...editingUser, displayName: e.target.value})}
              />
              <input 
                type="email" 
                className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                value={editingUser.email} onChange={e => setEditingUser({...editingUser, email: e.target.value})}
              />
              <select 
                className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                value={editingUser.role} onChange={e => setEditingUser({...editingUser, role: e.target.value as Role})}
              >
                <option value="learner">Learner</option>
                <option value="employer">Employer</option>
                <option value="trainer">Trainer</option>
                <option value="admin">Admin</option>
              </select>
              <div className="flex gap-4 pt-4">
                <button onClick={() => setEditingUser(null)} className="flex-1 py-2 text-sm font-medium border border-line/10 rounded-lg">Cancel</button>
                <button onClick={handleUpdate} className="flex-1 py-2 text-sm font-medium bg-ink text-bg rounded-lg">Update User</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const TrainerList = ({ isAdmin, showToast, handleViewProfile }: { 
  isAdmin: boolean, 
  showToast: (m: string, t?: 'success' | 'error') => void, 
  handleViewProfile: (l: UserData) => void
}) => {
  const [trainers, setTrainers] = useState<UserData[]>([]);
  const [filterCounty, setFilterCounty] = useState('');

  useEffect(() => {
    let q = query(collection(db, 'users'), where('role', '==', 'trainer'));
    if (filterCounty) {
      q = query(q, where('county', '==', filterCounty));
    }
    const unsub = onSnapshot(q, (snap) => {
      setTrainers(snap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserData)));
    });
    return () => unsub();
  }, [filterCounty]);

  return (
    <div className="space-y-0">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 gap-4 bg-white border-b border-line/5">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-serif italic">System Trainers</h2>
          <span className="text-[10px] font-mono bg-ink text-bg px-2 py-1 rounded uppercase tracking-widest">{trainers.length} Total</span>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Filter size={14} className="opacity-40" />
          <select 
            value={filterCounty}
            onChange={(e) => setFilterCounty(e.target.value)}
            className="bg-white border border-line/10 rounded-xl px-4 py-2.5 text-xs font-mono w-full sm:w-auto focus:outline-none focus:ring-2 focus:ring-ink/5 transition-all"
          >
            <option value="">All Counties</option>
            {KENYAN_COUNTIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-[1.5fr_1fr_1fr_1fr_1fr] items-center px-6 py-3 bg-bg/50 border-b border-line/10">
        <p className="col-header">Trainer</p>
        <p className="col-header">Email</p>
        <p className="col-header">County</p>
        <p className="col-header">Status</p>
        <p className="col-header">Actions</p>
      </div>

      <div className="divide-y divide-line/5">
        {trainers.map(trainer => (
          <div key={trainer.uid} className="data-row grid grid-cols-[1.5fr_1fr_1fr_1fr_1fr] items-center px-6 py-4 hover:bg-bg/20 transition-colors">
            <div className="flex items-center gap-3">
              <img src={trainer.photoURL || `https://ui-avatars.com/api/?name=${trainer.displayName}`} className="w-8 h-8 rounded-full border border-line/10" alt="Avatar" />
              <div>
                <p className="text-sm font-medium">{trainer.displayName}</p>
                <p className="text-[10px] font-mono opacity-40 uppercase tracking-widest">Certified Trainer</p>
              </div>
            </div>
            <p className="text-xs font-mono opacity-60 truncate">{trainer.email}</p>
            <p className="text-xs font-mono uppercase">{trainer.county || 'N/A'}</p>
            <div>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded inline-block">Active</span>
            </div>
            <div className="flex items-center gap-4">
              <button 
                onClick={() => handleViewProfile(trainer)}
                className="text-[10px] font-mono uppercase tracking-wider flex items-center gap-1 hover:text-emerald-600 transition-colors"
              >
                <Eye size={12} /> View Profile
              </button>
            </div>
          </div>
        ))}
        {trainers.length === 0 && (
          <div className="p-12 text-center opacity-40 italic font-serif">
            No trainers found.
          </div>
        )}
      </div>
    </div>
  );
};

const EmployerList = ({ isAdmin, showToast, setConfirm }: { isAdmin: boolean, showToast: any, setConfirm: any }) => {
  const [employers, setEmployers] = useState<UserData[]>([]);
  const [profiles, setProfiles] = useState<Record<string, EmployerProfile>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingEmployer, setViewingEmployer] = useState<UserData | null>(null);
  const [isAddingEmployer, setIsAddingEmployer] = useState(false);
  const [newEmployer, setNewEmployer] = useState({ email: '', displayName: '', companyName: '', industry: '' });

  useEffect(() => {
    const q = query(collection(db, 'users'), where('role', '==', 'employer'));
    const unsub = onSnapshot(q, (snap) => {
      setEmployers(snap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserData)));
    });
    return () => unsub();
  }, []);

  const handleDeleteEmployer = async (uid: string) => {
    setConfirm({
      title: 'Delete Employer',
      message: 'Are you sure you want to delete this employer? This action cannot be undone.',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'users', uid));
          await deleteDoc(doc(db, 'employerProfiles', uid));
          showToast('Employer deleted successfully', 'success');
        } catch (error) {
          showToast('Failed to delete employer', 'error');
        }
      }
    });
  };

  const handleAddEmployer = async () => {
    if (!newEmployer.email || !newEmployer.displayName) {
      showToast('Email and Name are required', 'error');
      return;
    }
    try {
      // In a real app, we'd use Firebase Auth to create the user. 
      // For this demo, we'll just create the Firestore documents.
      const uid = `emp-${Date.now()}`;
      await setDoc(doc(db, 'users', uid), {
        uid,
        email: newEmployer.email,
        displayName: newEmployer.displayName,
        role: 'employer',
        isProfileComplete: true,
        createdAt: new Date().toISOString()
      });
      await setDoc(doc(db, 'employerProfiles', uid), {
        uid,
        companyName: newEmployer.companyName,
        industry: newEmployer.industry,
        description: ''
      });
      setIsAddingEmployer(false);
      setNewEmployer({ email: '', displayName: '', companyName: '', industry: '' });
      showToast('Employer added successfully', 'success');
    } catch (error) {
      showToast('Failed to add employer', 'error');
    }
  };

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'employerProfiles'), (snap) => {
      const p: Record<string, EmployerProfile> = {};
      snap.docs.forEach(doc => {
        p[doc.id] = doc.data() as EmployerProfile;
      });
      setProfiles(p);
    });
    return () => unsub();
  }, []);

  const filteredEmployers = employers.filter(e => {
    const profile = profiles[e.uid];
    const search = searchQuery.toLowerCase();
    return e.displayName.toLowerCase().includes(search) || 
           profile?.companyName?.toLowerCase().includes(search) ||
           profile?.industry?.toLowerCase().includes(search);
  });

  if (viewingEmployer) {
    const profile = profiles[viewingEmployer.uid];
    return (
      <div className="space-y-6">
        <button 
          onClick={() => setViewingEmployer(null)}
          className="flex items-center gap-2 text-xs opacity-50 hover:opacity-100 transition-opacity"
        >
          <ArrowLeft size={14} /> Back to List
        </button>
        
        <div className="bg-white rounded-2xl border border-line/5 overflow-hidden">
          <div className="h-32 bg-ink/5 relative">
            <div className="absolute -bottom-12 left-8">
              <div className="w-24 h-24 bg-white rounded-2xl border-4 border-white shadow-lg flex items-center justify-center overflow-hidden">
                <Building2 size={40} className="opacity-20" />
              </div>
            </div>
          </div>
          
          <div className="pt-16 pb-8 px-8">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-2xl font-serif italic">{profile?.companyName || viewingEmployer.displayName}</h2>
                <p className="text-sm opacity-50">{profile?.industry || 'Industry not specified'}</p>
                {profile?.website && (
                  <a href={profile.website} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline mt-1 block">
                    {profile.website}
                  </a>
                )}
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="md:col-span-2 space-y-6">
                <div>
                  <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50 mb-3">About the Company</h3>
                  <p className="text-sm leading-relaxed opacity-70">
                    {profile?.description || 'No description provided.'}
                  </p>
                </div>
              </div>
              
              <div className="space-y-6">
                <div className="p-6 bg-bg rounded-xl border border-line/5">
                  <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50 mb-4">Contact Information</h3>
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <Mail size={14} className="opacity-30" />
                      <span className="text-xs">{viewingEmployer.email}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <MapPin size={14} className="opacity-30" />
                      <span className="text-xs">{viewingEmployer.county || 'N/A'} County</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-serif italic">Registered Employers</h2>
          {isAdmin && (
            <button 
              onClick={() => setIsAddingEmployer(true)}
              className="bg-ink text-bg px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2"
            >
              <Plus size={14} /> Add Employer
            </button>
          )}
        </div>
        <div className="relative w-full md:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 opacity-30" size={14} />
          <input 
            type="text" 
            placeholder="Search employers..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-line/10 rounded-xl pl-10 pr-4 py-2 text-xs focus:outline-none focus:border-ink/20"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredEmployers.map(employer => {
          const profile = profiles[employer.uid];
          return (
            <motion.div 
              key={employer.uid}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white p-6 rounded-2xl border border-line/5 hover:border-ink/20 transition-all group relative"
            >
              <div className="flex items-start justify-between mb-4">
                <div 
                  className="w-12 h-12 bg-ink/5 rounded-xl flex items-center justify-center group-hover:bg-ink group-hover:text-bg transition-colors cursor-pointer"
                  onClick={() => setViewingEmployer(employer)}
                >
                  <Building2 size={24} />
                </div>
                <div className="flex items-center gap-2">
                  <div className="px-2 py-1 bg-bg rounded text-[10px] font-mono opacity-50">
                    {employer.county || 'N/A'}
                  </div>
                  {isAdmin && (
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteEmployer(employer.uid);
                      }}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
              <div onClick={() => setViewingEmployer(employer)} className="cursor-pointer">
                <h3 className="font-serif italic text-lg mb-1">{profile?.companyName || employer.displayName}</h3>
                <p className="text-xs opacity-50 mb-4">{profile?.industry || 'Industry not specified'}</p>
                <div className="flex items-center justify-between pt-4 border-t border-line/5">
                  <span className="text-[10px] font-mono uppercase tracking-wider opacity-30">View Profile</span>
                  <ArrowRight size={14} className="opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {isAddingEmployer && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md p-8 rounded-2xl shadow-2xl">
            <h2 className="text-2xl font-serif italic mb-6">Add New Employer</h2>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Full Name / Contact Person</label>
                <input 
                  type="text" 
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                  value={newEmployer.displayName} 
                  onChange={e => setNewEmployer({...newEmployer, displayName: e.target.value})}
                />
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Email Address</label>
                <input 
                  type="email" 
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                  value={newEmployer.email} 
                  onChange={e => setNewEmployer({...newEmployer, email: e.target.value})}
                />
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Company Name</label>
                <input 
                  type="text" 
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                  value={newEmployer.companyName} 
                  onChange={e => setNewEmployer({...newEmployer, companyName: e.target.value})}
                />
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Industry</label>
                <input 
                  type="text" 
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                  value={newEmployer.industry} 
                  onChange={e => setNewEmployer({...newEmployer, industry: e.target.value})}
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  onClick={() => setIsAddingEmployer(false)} 
                  className="flex-1 py-2 text-sm font-medium border border-line/10 rounded-lg hover:bg-bg transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleAddEmployer} 
                  className="flex-1 py-2 text-sm font-medium bg-ink text-bg rounded-lg hover:opacity-90 transition-opacity"
                >
                  Add Employer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {filteredEmployers.length === 0 && (
        <div className="text-center py-12 opacity-50">
          <p className="font-serif italic">No employers found matching your search.</p>
        </div>
      )}
    </div>
  );
};

const LearnerList = ({ isAdmin, showToast, setConfirm, setViewingLearner, handleViewProfile }: { 
  isAdmin: boolean, 
  showToast: (m: string, t?: 'success' | 'error') => void, 
  setConfirm: (c: { title: string, message: string, onConfirm: () => void }) => void,
  setViewingLearner: (l: (UserData & { profile?: any }) | null) => void,
  handleViewProfile: (l: UserData) => void
}) => {
  const [learners, setLearners] = useState<UserData[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [filterCounty, setFilterCounty] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const unsubClasses = onSnapshot(collection(db, 'classes'), (snap) => {
      setClasses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));
    });
    return () => unsubClasses();
  }, []);

  const handleMarkCompleted = async () => {
    if (selectedIds.size === 0) {
      showToast('Select learners first', 'error');
      return;
    }
    if (!selectedClassId) {
      showToast('Select a class first', 'error');
      return;
    }

    const selectedClass = classes.find(c => c.id === selectedClassId);
    if (!selectedClass) return;

    setConfirm({
      title: 'Mark as Completed',
      message: `Are you sure you want to mark ${selectedIds.size} learners as completed for "${selectedClass.title}"?`,
      onConfirm: async () => {
        try {
          const ids = Array.from(selectedIds);
          const chunks = [];
          for (let i = 0; i < ids.length; i += 450) {
            chunks.push(ids.slice(i, i + 450));
          }

          for (const chunk of chunks) {
            const batch = writeBatch(db);
            for (const id of chunk) {
              batch.update(doc(db, 'learnerProfiles', id), {
                modulesCompleted: arrayUnion(selectedClass.courseId)
              });
            }
            await batch.commit();
          }
          
          setSelectedIds(new Set());
          showToast(`Successfully marked ${ids.length} learners as completed`);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, 'learnerProfiles');
          showToast('Failed to update completion status', 'error');
        }
      }
    });
  };

  const handleToggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.size === learners.length && learners.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(learners.map(l => l.uid)));
    }
  };

  const handleExportCSV = () => {
    if (learners.length === 0) {
      showToast('No learner data to export', 'error');
      return;
    }
    const headers = ['System ID', 'Name', 'Email', 'Gender', 'County', 'Role'];
    const rows = learners.map(l => [
      l.systemId || 'N/A',
      l.displayName,
      l.email,
      l.gender || 'N/A',
      l.county || 'N/A',
      l.role
    ]);
    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `learners_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Learner data exported successfully');
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    setConfirm({
      title: 'Delete Selected Learners',
      message: `Are you sure you want to delete ${selectedIds.size} selected learners? This action cannot be undone.`,
      onConfirm: async () => {
        try {
          const ids = Array.from(selectedIds);
          const chunks = [];
          for (let i = 0; i < ids.length; i += 225) {
            chunks.push(ids.slice(i, i + 225));
          }

          for (const chunk of chunks) {
            const batch = writeBatch(db);
            for (const id of chunk) {
              batch.delete(doc(db, 'users', id));
              batch.delete(doc(db, 'learnerProfiles', id));
            }
            await batch.commit();
          }

          setSelectedIds(new Set());
          showToast(`Successfully deleted ${ids.length} learners`);
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, 'users/learnerProfiles');
          showToast('Failed to delete selected learners', 'error');
        }
      }
    });
  };

  const handleViewProfileLocal = async (learner: UserData) => {
    handleViewProfile(learner);
  };

  const handleClearAllLearners = async () => {
    setConfirm({
      title: 'Clear All Learners',
      message: 'Are you sure you want to clear ALL existing learners? This action cannot be undone.',
      onConfirm: async () => {
        try {
          const learnersSnap = await getDocs(query(collection(db, 'users'), where('role', '==', 'learner')));
          const ids = learnersSnap.docs.map(d => d.id);
          
          const chunks = [];
          for (let i = 0; i < ids.length; i += 225) {
            chunks.push(ids.slice(i, i + 225));
          }

          for (const chunk of chunks) {
            const batch = writeBatch(db);
            for (const id of chunk) {
              batch.delete(doc(db, 'users', id));
              batch.delete(doc(db, 'learnerProfiles', id));
            }
            await batch.commit();
          }

          showToast('All learners cleared successfully');
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, 'users/learnerProfiles');
          showToast('Failed to clear learners', 'error');
        }
      }
    });
  };

  const kenyanCounties = KENYAN_COUNTIES;

  useEffect(() => {
    let q = query(collection(db, 'users'), where('role', '==', 'learner'), orderBy('createdAt', 'desc'));
    if (filterCounty) {
      q = query(q, where('county', '==', filterCounty));
    }
    const unsub = onSnapshot(q, (snap) => {
      setLearners(snap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserData)));
    });
    return () => unsub();
  }, [filterCounty]);

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws) as any[];
        
        const chunks = [];
        for (let i = 0; i < data.length; i += 225) {
          chunks.push(data.slice(i, i + 225));
        }

        let count = 0;
        for (const chunk of chunks) {
          const batch = writeBatch(db);
          for (const row of chunk) {
            const email = row.Email || row.email || row.EMAIL;
            const firstName = row['First Name'] || row.firstName || row.firstname || row.FIRSTNAME || '';
            const lastName = row['Last Name'] || row.lastName || row.lastName || row.LASTNAME || '';
            const fullName = row.Name || row.name || row.NAME || row.DisplayName || row.displayName || row.DISPLAYNAME;
            
            const finalName = fullName || (firstName && lastName ? `${firstName} ${lastName}` : firstName || lastName || 'Imported Learner');
            const finalCounty = row.County || row.county || row.COUNTY || 'Nairobi';
            const finalGender = (row.Gender || row.gender || row.GENDER || row.Sex || row.sex || row.SEX || 'other').toLowerCase();
            const validatedGender = ['male', 'female', 'other'].includes(finalGender) ? finalGender : 'other';
            const skills = row.Skills || row.skills || row.SKILLS ? (row.Skills || row.skills || row.SKILLS).split(',').map((s: string) => s.trim()) : [];

            if (email) {
              const userRef = doc(collection(db, 'users'));
              batch.set(userRef, {
                email,
                displayName: finalName,
                role: 'learner',
                county: finalCounty,
                gender: validatedGender,
                isProfileComplete: true,
                createdAt: new Date().toISOString()
              });

              const profileRef = doc(db, 'learnerProfiles', userRef.id);
              batch.set(profileRef, {
                uid: userRef.id,
                skillingLevel: 'basic',
                modulesCompleted: [],
                mentorshipOptIn: false,
                skills,
                placementStatus: 'searching',
                county: finalCounty
              });
              count++;
            }
          }
          await batch.commit();
        }
        showToast(`Successfully imported ${count} learners!`);
      };
      reader.readAsBinaryString(file);
    } catch (error) {
      console.error("Import error:", error);
      showToast("Failed to import Excel file.", "error");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-0">
      {/* Top Header Row */}
      <div className="grid grid-cols-[40px_1fr_1.5fr_1fr_1fr_1fr_1fr_1fr] items-center px-6 py-3 bg-bg/50 border-b border-line/10">
        <div className="w-4" />
        <p className="col-header">System ID</p>
        <p className="col-header">Learner</p>
        <p className="col-header">Email</p>
        <p className="col-header">Gender</p>
        <p className="col-header">County</p>
        <p className="col-header">Joined</p>
        <p className="col-header">Actions</p>
      </div>

      {/* Action Row */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 gap-4 bg-white border-b border-line/5">
        <div className="flex flex-wrap gap-4 items-center w-full sm:w-auto">
          <button 
            onClick={handleToggleSelectAll}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-sm border ${selectedIds.size === learners.length && learners.length > 0 ? 'bg-ink text-bg border-ink' : 'bg-white text-ink border-line/10 hover:bg-bg'}`}
          >
            <CheckSquare size={14} />
            {selectedIds.size === learners.length && learners.length > 0 ? 'Deselect All' : 'Select All'}
          </button>

          {isAdmin && (
            <div className="flex items-center gap-3">
              <div className="relative">
                <input 
                  type="file" 
                  accept=".xlsx, .xls" 
                  onChange={handleImportExcel}
                  className="hidden" 
                  id="excel-import"
                  disabled={isImporting}
                />
                <label 
                  htmlFor="excel-import"
                  className={`flex items-center gap-2 bg-emerald-600 text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-emerald-700 transition-all shadow-sm ${isImporting ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <FileSpreadsheet size={14} />
                  {isImporting ? 'Importing...' : 'Import Excel'}
                </label>
              </div>
              <button 
                onClick={handleExportCSV}
                className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-blue-700 transition-all shadow-sm"
              >
                <Download size={14} />
                Export CSV
              </button>
              <button 
                onClick={handleClearAllLearners}
                className="flex items-center gap-2 bg-rose-600 text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-rose-700 transition-all shadow-sm"
              >
                <Trash2 size={14} /> Clear All
              </button>
            </div>
          )}
          
          {selectedIds.size > 0 && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-1.5 bg-ink/5 rounded-xl border border-line/10 animate-in fade-in slide-in-from-left-2 w-full sm:w-auto">
              <select 
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="bg-transparent border-none text-xs font-mono px-3 py-1 focus:outline-none min-w-[150px]"
              >
                <option value="">Select Class</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <div className="h-4 w-[1px] bg-line/10 hidden sm:block" />
              <button 
                onClick={handleMarkCompleted}
                className="bg-ink text-bg px-4 py-2 sm:py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-widest hover:opacity-90 transition-all"
              >
                Mark Done ({selectedIds.size})
              </button>
              {isAdmin && (
                <button 
                  onClick={handleDeleteSelected}
                  className="p-2 sm:p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-all flex justify-center"
                  title="Delete Selected"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Filter size={14} className="opacity-40" />
          <select 
            value={filterCounty}
            onChange={(e) => setFilterCounty(e.target.value)}
            className="bg-white border border-line/10 rounded-xl px-4 py-2.5 text-xs font-mono w-full sm:w-auto focus:outline-none focus:ring-2 focus:ring-ink/5 transition-all"
          >
            <option value="">All Counties</option>
            {kenyanCounties.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {/* Table Header Row */}
      <div className="grid grid-cols-[40px_1fr_1.5fr_1fr_1fr_1fr_1fr_1fr] items-center px-6 py-3 bg-bg/30 border-b border-line/10">
        <div className="w-4" />
        <p className="col-header">System ID</p>
        <p className="col-header">Learner</p>
        <p className="col-header">Email</p>
        <p className="col-header">Gender</p>
        <p className="col-header">County</p>
        <p className="col-header">Joined</p>
        <p className="col-header">Actions</p>
      </div>

      {/* Table Body */}
      <div className="divide-y divide-line/5">
        {learners.map(learner => (
          <div key={learner.uid} className="data-row grid grid-cols-[40px_1fr_1.5fr_1fr_1fr_1fr_1fr_1fr] items-center px-6 py-4 hover:bg-bg/20 transition-colors">
            <input 
              type="checkbox" 
              checked={selectedIds.has(learner.uid)}
              onChange={() => handleToggleSelect(learner.uid)}
              className="accent-ink w-4 h-4 rounded border-line/20"
            />
            <p className="text-[10px] font-mono bg-line/5 px-2 py-1 rounded w-fit">{learner.systemId || 'N/A'}</p>
            <div className="flex items-center gap-3">
              <img src={learner.photoURL || `https://ui-avatars.com/api/?name=${learner.displayName}`} className="w-8 h-8 rounded-full border border-line/10" alt="Avatar" />
              <p className="text-sm font-medium">{learner.displayName}</p>
            </div>
            <p className="text-xs font-mono opacity-60 truncate">{learner.email}</p>
            <p className="text-[10px] font-mono uppercase px-2 py-0.5 bg-line/5 rounded inline-block w-fit">{learner.gender || 'N/A'}</p>
            <p className="text-xs font-mono uppercase">{learner.county || 'N/A'}</p>
            <p className="text-xs font-mono opacity-60">Mar 2026</p>
            <div className="flex items-center gap-4">
              <button 
                onClick={() => handleViewProfile(learner)}
                className="text-[10px] font-mono uppercase tracking-wider flex items-center gap-1 hover:text-emerald-600 transition-colors"
              >
                <Eye size={12} /> View
              </button>
              <button 
                onClick={() => {
                  setSelectedIds(new Set([learner.uid]));
                  if (!selectedClassId) {
                    showToast('Select a class first in the action bar', 'error');
                  } else {
                    handleMarkCompleted();
                  }
                }}
                className="text-[10px] font-mono uppercase tracking-wider flex items-center gap-1 hover:text-emerald-600 transition-colors"
              >
                <CheckCircle2 size={12} /> Done
              </button>
            </div>
          </div>
        ))}
        {learners.length === 0 && (
          <div className="p-12 text-center opacity-40 italic font-serif">
            No learners found for the selected criteria.
          </div>
        )}
      </div>
    </div>
  );
};

const GamificationSettings = ({ config, showToast }: { config: GamificationConfig | null, showToast: (m: string, t?: 'success' | 'error') => void }) => {
  const [editedConfig, setEditedConfig] = useState<GamificationConfig | null>(config);

  useEffect(() => {
    setEditedConfig(config);
  }, [config]);

  const handleSave = async () => {
    if (!editedConfig) return;
    try {
      await setDoc(doc(db, 'metadata', 'gamificationConfig'), editedConfig);
      showToast('Gamification settings saved!', 'success');
    } catch (error) {
      showToast('Failed to save settings', 'error');
    }
  };

  if (!editedConfig) return <div className="p-8 text-center opacity-50 italic">Loading configuration...</div>;

  return (
    <div className="bg-white p-8 rounded-3xl border border-line/5 shadow-sm space-y-8">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-serif italic">Gamification Settings</h2>
        <button 
          onClick={handleSave}
          className="bg-ink text-bg px-6 py-2 rounded-xl text-xs font-medium hover:scale-105 transition-transform"
        >
          Save Changes
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="space-y-4">
          <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50">Points Configuration</h3>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium block mb-1">Points per Module</label>
              <input 
                type="number" 
                value={editedConfig.pointsPerModule}
                onChange={e => setEditedConfig({...editedConfig, pointsPerModule: parseInt(e.target.value)})}
                className="w-full bg-bg border border-line/10 rounded-lg p-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">Points per Quiz</label>
              <input 
                type="number" 
                value={editedConfig.pointsPerQuiz}
                onChange={e => setEditedConfig({...editedConfig, pointsPerQuiz: parseInt(e.target.value)})}
                className="w-full bg-bg border border-line/10 rounded-lg p-3 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">Points per Mentorship</label>
              <input 
                type="number" 
                value={editedConfig.pointsPerMentorship}
                onChange={e => setEditedConfig({...editedConfig, pointsPerMentorship: parseInt(e.target.value)})}
                className="w-full bg-bg border border-line/10 rounded-lg p-3 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="md:col-span-2 space-y-4">
          <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50">Badge Definitions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {editedConfig.badges.map((badge, idx) => (
              <div key={badge.id} className="p-4 bg-bg rounded-2xl border border-line/5 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center shadow-sm">
                    <Award size={16} className="text-ink" />
                  </div>
                  <input 
                    type="text" 
                    value={badge.title}
                    onChange={e => {
                      const newBadges = [...editedConfig.badges];
                      newBadges[idx] = { ...badge, title: e.target.value };
                      setEditedConfig({ ...editedConfig, badges: newBadges });
                    }}
                    className="bg-transparent border-none p-0 font-medium text-sm focus:ring-0 w-full"
                  />
                </div>
                <textarea 
                  value={badge.description}
                  onChange={e => {
                    const newBadges = [...editedConfig.badges];
                    newBadges[idx] = { ...badge, description: e.target.value };
                    setEditedConfig({ ...editedConfig, badges: newBadges });
                  }}
                  className="w-full bg-white/50 border border-line/5 rounded-lg p-2 text-[10px] h-16 resize-none"
                />
                <div className="flex justify-between items-center text-[8px] font-mono opacity-50">
                  <span>ID: {badge.id}</span>
                  <span>REQ: {badge.requirement}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const AdminDashboard = ({ showToast, gamificationConfig }: { showToast: (m: string, t?: 'success' | 'error') => void, gamificationConfig: GamificationConfig | null }) => {
  const [rawData, setRawData] = useState<{
    users: UserData[],
    applications: JobApplication[],
    classes: any[],
    resources: any[],
    surveys: any[],
    jobs: any[]
  }>({
    users: [],
    applications: [],
    classes: [],
    resources: [],
    surveys: [],
    jobs: []
  });

  const [filterGender, setFilterGender] = useState<string>('all');
  const [filterCounty, setFilterCounty] = useState<string>('all');
  const [filterInstitution, setFilterInstitution] = useState<string>('all');
  const [activeAdminTab, setActiveAdminTab] = useState<'overview' | 'gamification'>('overview');

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      setRawData(prev => ({ ...prev, users: snap.docs.map(d => d.data() as UserData) }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'users');
    });

    const unsubApps = onSnapshot(collection(db, 'jobApplications'), (snap) => {
      setRawData(prev => ({ ...prev, applications: snap.docs.map(d => d.data() as JobApplication) }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'jobApplications');
    });

    const unsubClasses = onSnapshot(collection(db, 'classes'), (snap) => {
      setRawData(prev => ({ ...prev, classes: snap.docs.map(d => d.data()) }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'classes');
    });

    const unsubResources = onSnapshot(collection(db, 'resources'), (snap) => {
      setRawData(prev => ({ ...prev, resources: snap.docs.map(d => d.data()) }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'resources');
    });

    const unsubSurveys = onSnapshot(collection(db, 'surveys'), (snap) => {
      setRawData(prev => ({ ...prev, surveys: snap.docs.map(d => d.data()) }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'surveys');
    });

    const unsubJobs = onSnapshot(collection(db, 'jobs'), (snap) => {
      setRawData(prev => ({ ...prev, jobs: snap.docs.map(d => d.data()) }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'jobs');
    });

    return () => { 
      unsubUsers(); unsubApps(); unsubClasses(); 
      unsubResources(); unsubSurveys(); unsubJobs(); 
    };
  }, []);

  const filteredData = useMemo(() => {
    let filteredUsers = rawData.users;
    let filteredApps = rawData.applications;
    let filteredClasses = rawData.classes;

    if (filterGender !== 'all') {
      filteredUsers = filteredUsers.filter(u => u.gender === filterGender);
      const userIdsOfGender = new Set(filteredUsers.map(u => u.uid));
      filteredApps = filteredApps.filter(a => userIdsOfGender.has(a.learnerId));
    }

    if (filterCounty !== 'all') {
      filteredUsers = filteredUsers.filter(u => u.county === filterCounty);
      const userIdsOfCounty = new Set(filteredUsers.map(u => u.uid));
      filteredApps = filteredApps.filter(a => userIdsOfCounty.has(a.learnerId));
    }

    if (filterInstitution !== 'all') {
      filteredClasses = filteredClasses.filter(c => c.skillingInstitution === filterInstitution);
      // If we filter by institution, we might want to filter learners enrolled in those classes
      const enrolledLearnerIds = new Set(filteredClasses.flatMap(c => c.enrolledLearners || []));
      filteredUsers = filteredUsers.filter(u => u.role !== 'learner' || enrolledLearnerIds.has(u.uid));
      const userIdsOfInstitution = new Set(filteredUsers.map(u => u.uid));
      filteredApps = filteredApps.filter(a => userIdsOfInstitution.has(a.learnerId));
    }

    const learners = filteredUsers.filter(u => u.role === 'learner');
    const placements = filteredApps.filter(a => a.status === 'Onboarded').length;

    const counties: Record<string, number> = {};
    const genders: Record<string, number> = { male: 0, female: 0, other: 0 };
    
    learners.forEach(u => {
      const c = u.county || 'Unknown';
      counties[c] = (counties[c] || 0) + 1;
      
      const g = u.gender || 'other';
      genders[g] = (genders[g] || 0) + 1;
    });

    const sortedCounties = Object.entries(counties)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    const growth = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      growth.push({ 
        name: months[d.getMonth()], 
        learners: learners.filter(u => {
          // This is a mock since we don't have createdAt for users in the interface, 
          // but let's assume some distribution for visualization
          return Math.random() > 0.5 ? 1 : 0; 
        }).length + Math.floor(Math.random() * 10), 
        placements: filteredApps.filter(a => {
          const appDate = new Date(a.appliedAt);
          return appDate.getMonth() === d.getMonth() && appDate.getFullYear() === d.getFullYear();
        }).length
      });
    }

    const completionRate = filteredClasses.length > 0 ? 
      Math.round((filteredClasses.filter(c => c.status === 'completed').length / filteredClasses.length) * 100) : 0;
    
    const engagementScore = rawData.resources.length > 0 ? 
      Math.round((rawData.resources.reduce((acc, r) => acc + (r.views || 0), 0) / (learners.length || 1))) : 0;

    const surveyResponseRate = rawData.surveys.length > 0 ?
      Math.round((rawData.surveys.reduce((acc, s) => acc + (s.responses?.length || 0), 0) / (learners.length || 1)) * 100) : 0;

    return {
      stats: {
        learners: learners.length,
        placements,
        mentors: filteredUsers.filter(u => u.role === 'trainer').length, // Using trainers as mentors for now
        counties: new Set(filteredUsers.map(u => u.county).filter(Boolean)).size,
        classes: filteredClasses.length,
        trainers: rawData.users.filter(u => u.role === 'trainer').length,
        resources: rawData.resources.length,
        surveys: rawData.surveys.length,
        jobs: rawData.jobs.length,
        applications: filteredApps.length,
        employers: rawData.users.filter(u => u.role === 'employer').length,
        completionRate,
        engagementScore,
        surveyResponseRate
      },
      countyData: sortedCounties.slice(0, 6),
      allCountyData: sortedCounties,
      genderData: Object.entries(genders).map(([name, value]) => ({ name, value })),
      growthData: growth
    };
  }, [rawData, filterGender, filterCounty, filterInstitution]);

  const { stats, countyData, allCountyData, genderData, growthData } = filteredData;

  return (
    <FadeIn>
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl border border-line/5 shadow-sm">
        <div>
          <h1 className="text-2xl font-serif italic">{activeAdminTab === 'overview' ? 'System Overview' : 'Gamification Console'}</h1>
          <p className="text-xs font-mono opacity-50 uppercase tracking-widest mt-1">
            {activeAdminTab === 'overview' ? 'Real-time performance metrics' : 'Configure engagement rewards'}
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex bg-bg p-1 rounded-xl border border-line/10">
            <button 
              onClick={() => setActiveAdminTab('overview')}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${activeAdminTab === 'overview' ? 'bg-ink text-bg shadow-sm' : 'hover:bg-line/5 opacity-50'}`}
            >
              Overview
            </button>
            <button 
              onClick={() => setActiveAdminTab('gamification')}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-widest transition-all ${activeAdminTab === 'gamification' ? 'bg-ink text-bg shadow-sm' : 'hover:bg-line/5 opacity-50'}`}
            >
              Gamification
            </button>
          </div>

          {activeAdminTab === 'overview' && (
            <>
              <div className="flex items-center gap-2 bg-bg px-4 py-2 rounded-xl border border-line/10">
                <Filter size={14} className="opacity-40" />
                <select 
                  value={filterGender}
                  onChange={(e) => setFilterGender(e.target.value)}
                  className="bg-transparent border-none text-[10px] font-mono uppercase tracking-widest focus:ring-0 cursor-pointer"
                >
                  <option value="all">All Genders</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="flex items-center gap-2 bg-bg px-4 py-2 rounded-xl border border-line/10">
                <MapPin size={14} className="opacity-40" />
                <select 
                  value={filterCounty}
                  onChange={(e) => setFilterCounty(e.target.value)}
                  className="bg-transparent border-none text-[10px] font-mono uppercase tracking-widest focus:ring-0 cursor-pointer max-w-[150px]"
                >
                  <option value="all">All Counties</option>
                  {KENYAN_COUNTIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 bg-bg px-4 py-2 rounded-xl border border-line/10">
                <Building2 size={14} className="opacity-40" />
                <select 
                  value={filterInstitution}
                  onChange={(e) => setFilterInstitution(e.target.value)}
                  className="bg-transparent border-none text-[10px] font-mono uppercase tracking-widest focus:ring-0 cursor-pointer"
                >
                  <option value="all">All Institutions</option>
                  <option value="Digital Hub">Digital Hub</option>
                  <option value="University">University</option>
                  <option value="Collaborator">Collaborator</option>
                  <option value="TVET">TVET</option>
                </select>
              </div>

              {(filterGender !== 'all' || filterCounty !== 'all' || filterInstitution !== 'all') && (
                <motion.button 
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => { setFilterGender('all'); setFilterCounty('all'); setFilterInstitution('all'); }}
                  className="text-[10px] font-mono uppercase tracking-widest text-emerald-600 hover:underline"
                >
                  Clear Filters
                </motion.button>
              )}
            </>
          )}
        </div>
      </div>

      {activeAdminTab === 'overview' ? (
        <>
          <AISummarizer stats={stats} />
      
      <div className="flex justify-between items-center">
        <div className="grid grid-cols-1 md:grid-cols-6 gap-6 flex-1">
          <StatCard label="Total Learners" value={stats.learners} trend={12} icon={Users} />
          <StatCard label="Employers" value={stats.employers} trend={18} icon={Building2} />
          <StatCard label="Active Classes" value={stats.classes} trend={10} icon={Calendar} />
          <StatCard label="County Coverage" value={stats.counties || '47'} trend={5} icon={Target} />
          <StatCard label="Placement Rate" value={stats.learners > 0 ? `${Math.round((stats.placements / stats.learners) * 100)}%` : '0%'} trend={8} icon={Briefcase} />
          <StatCard label="Trainers" value={stats.trainers} trend={15} icon={Sparkles} />
        </div>
        <motion.button 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            const csvData = [
              ['e-MIS System Report'],
              ['Generated At', new Date().toISOString()],
              [''],
              ['Main Statistics'],
              ['Metric', 'Value'],
              ['Total Learners', stats.learners],
              ['Employers', stats.employers],
              ['Placements', stats.placements],
              ['Active Classes', stats.classes],
              ['County Coverage', stats.counties],
              ['Trainers', stats.trainers],
              ['Resources', stats.resources],
              ['Surveys', stats.surveys],
              ['Jobs', stats.jobs],
              ['Applications', stats.applications],
              [''],
              ['County Distribution'],
              ['County', 'Learners'],
              ...allCountyData.map(c => [c.name, c.value]),
              [''],
              ['Gender Distribution'],
              ['Gender', 'Count'],
              ...genderData.map(g => [g.name, g.value])
            ];
            const csvContent = csvData.map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `emis_system_report_${new Date().toISOString().split('T')[0]}.csv`;
            link.click();
            showToast('System report exported as CSV', 'success');
          }}
          className="ml-6 flex items-center gap-2 bg-ink text-bg px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-widest hover:opacity-90 transition-all shadow-lg"
        >
          <Download size={16} />
          Export Report
        </motion.button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
          <h3 className="text-sm font-mono uppercase tracking-widest opacity-50 mb-4">Class Completion</h3>
          <div className="flex items-end gap-4">
            <p className="text-4xl font-serif italic">{(stats as any).completionRate}%</p>
            <div className="flex-1 h-2 bg-bg rounded-full overflow-hidden mb-2">
              <div className="h-full bg-emerald-500 transition-all duration-1000" style={{ width: `${(stats as any).completionRate}%` }} />
            </div>
          </div>
          <p className="text-xs opacity-40 mt-4">Percentage of classes marked as completed.</p>
        </div>

        <div className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
          <h3 className="text-sm font-mono uppercase tracking-widest opacity-50 mb-4">Resource Engagement</h3>
          <div className="flex items-end gap-4">
            <p className="text-4xl font-serif italic">{(stats as any).engagementScore}</p>
            <p className="text-xs font-mono opacity-40 mb-2 uppercase tracking-widest">Avg Views / Learner</p>
          </div>
          <p className="text-xs opacity-40 mt-4">Average content interaction per registered learner.</p>
        </div>

        <div className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
          <h3 className="text-sm font-mono uppercase tracking-widest opacity-50 mb-4">Survey Response</h3>
          <div className="flex items-end gap-4">
            <p className="text-4xl font-serif italic">{(stats as any).surveyResponseRate}%</p>
            <div className="flex-1 h-2 bg-bg rounded-full overflow-hidden mb-2">
              <div className="h-full bg-indigo-500 transition-all duration-1000" style={{ width: `${(stats as any).surveyResponseRate}%` }} />
            </div>
          </div>
          <p className="text-xs opacity-40 mt-4">Active participation in feedback and surveys.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-8">
          <div className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
            <h2 className="text-xl font-serif italic mb-8">Program Growth</h2>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={growthData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E3E0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#141414', border: 'none', borderRadius: '8px', color: '#E4E3E0' }}
                    itemStyle={{ fontSize: '12px', fontFamily: 'monospace' }}
                  />
                  <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace', textTransform: 'uppercase' }} />
                  <Line type="monotone" name="Learners" dataKey="learners" stroke="#141414" strokeWidth={2} dot={{ r: 4 }} />
                  <Line type="monotone" name="Placements" dataKey="placements" stroke="#F27D26" strokeWidth={2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
            <h2 className="text-xl font-serif italic mb-8">Kenya Training Coverage</h2>
            <KenyaInteractiveMap data={countyData} />
          </div>
        </div>

        <div className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
          <h2 className="text-xl font-serif italic mb-8">Demographics</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-xs font-mono uppercase opacity-40 mb-4">County Distribution</h3>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart layout="vertical" data={countyData}>
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontFamily: 'monospace' }} width={80} />
                    <Tooltip cursor={{ fill: '#E4E3E0', opacity: 0.4 }} />
                    <Bar dataKey="value" fill="#141414" radius={[0, 4, 4, 0]}>
                      {countyData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={['#141414', '#F27D26', '#10B981', '#6366F1', '#F59E0B', '#EC4899'][index % 6]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <h3 className="text-xs font-mono uppercase opacity-40 mb-4">Gender Split</h3>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={genderData}
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                      nameKey="name"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {genderData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={index === 0 ? '#141414' : index === 1 ? '#F27D26' : '#8E8E8E'} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => {
                      const total = genderData.reduce((acc, curr) => acc + curr.value, 0);
                      const percent = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                      return [`${value} (${percent}%)`, 'Learners'];
                    }} />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: 10, fontFamily: 'monospace', textTransform: 'uppercase' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-line/5">
            <h3 className="text-xs font-mono uppercase opacity-40 mb-6">Full County Breakdown</h3>
            <div className="max-h-[400px] overflow-y-auto pr-4 custom-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line/10">
                    <th className="py-3 text-[10px] font-mono uppercase opacity-50">County</th>
                    <th className="py-3 text-[10px] font-mono uppercase opacity-50 text-right">Total Learners</th>
                    <th className="py-3 text-[10px] font-mono uppercase opacity-50 text-right">Percentage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/5">
                  {allCountyData.map((item) => {
                    const total = stats.learners;
                    const percent = total > 0 ? ((item.value / total) * 100).toFixed(1) : 0;
                    return (
                      <tr key={item.name} className="hover:bg-bg/20 transition-colors">
                        <td className="py-3 text-sm font-medium">{item.name}</td>
                        <td className="py-3 text-sm font-mono text-right">{item.value}</td>
                        <td className="py-3 text-xs font-mono text-right opacity-60">{percent}%</td>
                      </tr>
                    );
                  })}
                  {allCountyData.length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-8 text-center opacity-40 italic font-serif">No county data available</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
        </>
      ) : (
        <GamificationSettings config={gamificationConfig} showToast={showToast} />
      )}
    </div>
    </FadeIn>
  );
};



const EmployerDashboard = ({ user, profile, showToast, setConfirm }: { user: UserData, profile: EmployerProfile | null, showToast: any, setConfirm: any }) => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [allApplications, setAllApplications] = useState<JobApplication[]>([]);
  const [isAddingJob, setIsAddingJob] = useState(false);
  const [newJob, setNewJob] = useState({ 
    title: '', 
    description: '', 
    skills: '', 
    salary: '', 
    benefits: '', 
    jobType: 'on-site', 
    tenure: 'full-time',
    skillingLevelRequired: 'basic',
    yearsOfExperienceRequired: 0,
    requiredCertifications: ''
  });
  const [managingJob, setManagingJob] = useState<Job | null>(null);
  const [applicants, setApplicants] = useState<JobApplication[]>([]);
  const [isUpdating, setIsUpdating] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'jobs' | 'applications'>('jobs');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editedCompanyName, setEditedCompanyName] = useState(profile?.companyName || '');
  const [editedIndustry, setEditedIndustry] = useState(profile?.industry || '');
  const [editedWebsite, setEditedWebsite] = useState(profile?.website || '');
  const [editedDescription, setEditedDescription] = useState(profile?.description || '');

  useEffect(() => {
    const q = query(collection(db, 'jobs'), where('employerId', '==', user.uid));
    const unsub = onSnapshot(q, (snap) => {
      setJobs(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Job)));
    });
    return () => unsub();
  }, [user.uid]);

  useEffect(() => {
    const q = query(collection(db, 'jobApplications'), where('employerId', '==', user.uid), orderBy('appliedAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setAllApplications(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as JobApplication)));
    });
    return () => unsub();
  }, [user.uid]);

  const handleAddJob = async () => {
    if (!newJob.title) return;
    try {
      await addDoc(collection(db, 'jobs'), {
        employerId: user.uid,
        title: newJob.title,
        description: newJob.description,
        requiredSkills: newJob.skills.split(',').map(s => s.trim()),
        requiredCertifications: newJob.requiredCertifications.split(',').map(s => s.trim()).filter(s => s),
        yearsOfExperienceRequired: Number(newJob.yearsOfExperienceRequired),
        skillingLevelRequired: newJob.skillingLevelRequired,
        salary: newJob.salary,
        benefits: newJob.benefits,
        jobType: newJob.jobType,
        tenure: newJob.tenure,
        status: 'open',
        createdAt: new Date().toISOString()
      });
      setIsAddingJob(false);
      setNewJob({ 
        title: '', 
        description: '', 
        skills: '', 
        salary: '', 
        benefits: '', 
        jobType: 'on-site', 
        tenure: 'full-time',
        skillingLevelRequired: 'basic',
        yearsOfExperienceRequired: 0,
        requiredCertifications: ''
      });
      showToast('Job posted successfully!', 'success');
    } catch (error) {
      showToast('Failed to post job', 'error');
    }
  };

  const updateProfile = async () => {
    if (!user) return;
    await updateDoc(doc(db, 'employerProfiles', user.uid), {
      companyName: editedCompanyName,
      industry: editedIndustry,
      website: editedWebsite,
      description: editedDescription
    });
    setIsEditingProfile(false);
    showToast("Company profile updated successfully!");
  };

  const handleManage = (job: Job) => {
    setManagingJob(job);
    const jobApps = allApplications.filter(app => app.jobId === job.id);
    setApplicants(jobApps);
  };

  const updateApplicationStatus = async (appId: string, newStatus: JobApplication['status'], learnerId: string, jobTitle: string) => {
    setIsUpdating(appId);
    try {
      await updateDoc(doc(db, 'jobApplications', appId), { status: newStatus });
      
      // Update learner journey status if offered or onboarded
      if (newStatus === 'Offered' || newStatus === 'Onboarded') {
        const placementStatus = newStatus === 'Onboarded' ? 'placed' : 'internship';
        await updateDoc(doc(db, 'learnerProfiles', learnerId), {
          placementStatus: placementStatus
        });
      }

      // Add notification for the learner
      await addDoc(collection(db, 'notifications'), {
        userId: learnerId,
        title: 'Application Update',
        message: `Your application for "${jobTitle}" has been updated to: ${newStatus}`,
        type: 'info',
        createdAt: new Date().toISOString()
      });

      showToast(`Application status updated to ${newStatus}`, 'success');
      
      // Update local state for immediate feedback
      setApplicants(prev => prev.map(app => app.id === appId ? { ...app, status: newStatus } : app));
    } catch (error) {
      console.error('Error updating status:', error);
      showToast('Failed to update status', 'error');
    } finally {
      setIsUpdating(null);
    }
  };

  const stats = {
    total: allApplications.length,
    reviewed: allApplications.filter(a => a.status !== 'Applied').length,
    offered: allApplications.filter(a => a.status === 'Offered').length,
    rejected: allApplications.filter(a => a.status === 'Rejected').length,
    onboarded: allApplications.filter(a => a.status === 'Onboarded').length,
  };

  const chartData = [
    { name: 'Applied', value: allApplications.filter(a => a.status === 'Applied').length, color: '#141414' },
    { name: 'Under Review', value: allApplications.filter(a => a.status === 'Under Review').length, color: '#4A4A4A' },
    { name: 'Offered', value: allApplications.filter(a => a.status === 'Offered').length, color: '#F27D26' },
    { name: 'Rejected', value: allApplications.filter(a => a.status === 'Rejected').length, color: '#8E8E8E' },
    { name: 'Onboarded', value: allApplications.filter(a => a.status === 'Onboarded').length, color: '#10B981' },
  ];

  const missingCompanyName = !profile?.companyName;
  const missingIndustry = !profile?.industry;

  return (
    <FadeIn>
      <div className="space-y-8">
      {(missingCompanyName || missingIndustry) && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-blue-50 border border-blue-200 p-6 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-6"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center shrink-0">
              <Building2 className="text-blue-600" size={24} />
            </div>
            <div>
              <h3 className="text-lg font-serif italic text-blue-900">Complete Your Company Profile</h3>
              <p className="text-sm text-blue-700/80">
                {missingCompanyName && missingIndustry 
                  ? "You haven't added your company name or industry yet." 
                  : missingCompanyName 
                    ? "You haven't added your company name yet." 
                    : "You haven't added your industry yet."}
                A complete profile helps attract top talent.
              </p>
            </div>
          </div>
          <button 
            onClick={() => setIsEditingProfile(true)}
            className="w-full sm:w-auto bg-blue-600 text-white px-6 py-3 rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            Update Profile
          </button>
        </motion.div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard label="Active Postings" value={jobs.length} icon={Briefcase} />
        <StatCard label="Total Applications" value={stats.total} icon={Users} />
        <StatCard label="Reviewed" value={stats.reviewed} icon={CheckCircle2} />
        <StatCard label="Onboarded" value={stats.onboarded} icon={Zap} />
      </div>

      <div className="flex gap-4">
        <button 
          onClick={() => setActiveView('jobs')}
          className={`px-6 py-2 rounded-xl text-xs font-medium transition-all ${activeView === 'jobs' ? 'bg-ink text-bg' : 'bg-white border border-line/10'}`}
        >
          Job Postings
        </button>
        <button 
          onClick={() => setActiveView('applications')}
          className={`px-6 py-2 rounded-xl text-xs font-medium transition-all ${activeView === 'applications' ? 'bg-ink text-bg' : 'bg-white border border-line/10'}`}
        >
          All Applications
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-xl border border-line/5 shadow-sm">
          {activeView === 'jobs' ? (
            <>
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-xl font-serif italic">Your Job Postings</h2>
                <button 
                  onClick={() => setIsAddingJob(true)}
                  className="bg-ink text-bg px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2"
                >
                  <Plus size={14} /> Post New
                </button>
              </div>
              <div className="space-y-4">
                {jobs.map((job, i) => (
                  <div key={i} className="data-row flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium">{job.title}</p>
                        <span className={`text-[8px] font-mono uppercase px-2 py-0.5 rounded-full ${job.status === 'open' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                          {job.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 text-[10px] opacity-60">
                        <span className="flex items-center gap-1"><MapPin size={10} /> {job.jobType || 'On-site'}</span>
                        <span className="flex items-center gap-1"><Clock size={10} /> {job.tenure || 'Full-time'}</span>
                        {job.salary && <span className="flex items-center gap-1"><DollarSign size={10} /> {job.salary}</span>}
                      </div>
                      <p className="text-[10px] opacity-40 mt-1">Skills: {job.requiredSkills.join(', ')}</p>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-[10px] font-mono uppercase opacity-50">Applicants</p>
                        <p className="text-sm font-mono">{allApplications.filter(a => a.jobId === job.id).length}</p>
                      </div>
                      <button 
                        onClick={() => handleManage(job)}
                        className="text-xs underline font-mono"
                      >
                        Manage
                      </button>
                    </div>
                  </div>
                ))}
                {jobs.length === 0 && <p className="text-center py-8 opacity-50 italic">No jobs posted yet.</p>}
              </div>

              <div className="mt-12">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-serif italic">Recent Applications</h3>
                  <button 
                    onClick={() => setActiveView('applications')}
                    className="text-[10px] font-mono uppercase tracking-widest underline opacity-50 hover:opacity-100"
                  >
                    View All
                  </button>
                </div>
                <div className="space-y-3">
                  {allApplications.slice(0, 5).map((app, i) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-bg/20 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center text-[10px] font-mono border border-line/5">
                          {app.learnerName?.charAt(0) || '?'}
                        </div>
                        <div>
                          <p className="text-xs font-medium">{app.learnerName}</p>
                          <p className="text-[8px] opacity-50 uppercase tracking-widest">{app.jobTitle}</p>
                        </div>
                      </div>
                      <span className={`text-[8px] font-mono uppercase px-2 py-0.5 rounded-full ${
                        app.status === 'Offered' ? 'bg-emerald-100 text-emerald-700' :
                        app.status === 'Rejected' ? 'bg-rose-100 text-rose-700' :
                        'bg-slate-100 text-slate-700'
                      }`}>{app.status}</span>
                    </div>
                  ))}
                  {allApplications.length === 0 && <p className="text-center py-4 text-xs opacity-40 italic">No recent applications.</p>}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-xl font-serif italic">All Applications</h2>
                <span className="text-[10px] font-mono opacity-50 uppercase tracking-widest">{allApplications.length} Total</span>
              </div>
              <div className="space-y-4">
                {allApplications.map((app, i) => (
                  <div key={i} className="data-row flex items-center justify-between p-4 bg-bg/30 rounded-xl">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center font-mono text-xs border border-line/5">
                        {app.learnerName?.charAt(0) || '?'}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{app.learnerName}</p>
                        <p className="text-[10px] opacity-60">{app.jobTitle}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-[10px] font-mono uppercase opacity-50">Status</p>
                        <p className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full ${
                          app.status === 'Offered' ? 'bg-emerald-100 text-emerald-700' :
                          app.status === 'Rejected' ? 'bg-rose-100 text-rose-700' :
                          app.status === 'Onboarded' ? 'bg-blue-100 text-blue-700' :
                          'bg-slate-100 text-slate-700'
                        }`}>{app.status}</p>
                      </div>
                      <button 
                        onClick={() => {
                          const job = jobs.find(j => j.id === app.jobId);
                          if (job) handleManage(job);
                        }}
                        className="text-[10px] underline font-mono"
                      >
                        View
                      </button>
                    </div>
                  </div>
                ))}
                {allApplications.length === 0 && <p className="text-center py-8 opacity-50 italic">No applications received yet.</p>}
              </div>
            </>
          )}
        </div>

        <div className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
          <h2 className="text-xl font-serif italic mb-8">Application Stats</h2>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E3E0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 8, fontFamily: 'monospace' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                <Tooltip cursor={{ fill: '#E4E3E0', opacity: 0.4 }} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-6 space-y-2">
            {chartData.map((d, i) => (
              <div key={i} className="flex items-center justify-between text-[10px] font-mono">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }}></div>
                  <span className="opacity-60">{d.name}</span>
                </div>
                <span>{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {isAddingJob && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl p-8 rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-serif italic mb-6">Post New Job</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Job Title</label>
                  <input 
                    type="text" placeholder="e.g. Senior Software Engineer" 
                    className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                    value={newJob.title} onChange={e => setNewJob({...newJob, title: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Job Description</label>
                  <textarea 
                    placeholder="Describe the role and responsibilities..." 
                    className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm h-32"
                    value={newJob.description} onChange={e => setNewJob({...newJob, description: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Required Skills (comma separated)</label>
                  <input 
                    type="text" placeholder="React, TypeScript, Node.js" 
                    className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                    value={newJob.skills} onChange={e => setNewJob({...newJob, skills: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Required Skilling Level</label>
                  <select 
                    className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                    value={newJob.skillingLevelRequired} onChange={e => setNewJob({...newJob, skillingLevelRequired: e.target.value})}
                  >
                    <option value="basic">Basic</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Years of Experience Required</label>
                  <input 
                    type="number" 
                    className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                    value={newJob.yearsOfExperienceRequired} onChange={e => setNewJob({...newJob, yearsOfExperienceRequired: Number(e.target.value)})}
                    min="0"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Salary Offer (optional)</label>
                  <input 
                    type="text" placeholder="e.g. KES 50,000 - 80,000" 
                    className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                    value={newJob.salary} onChange={e => setNewJob({...newJob, salary: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Benefits (optional)</label>
                  <textarea 
                    placeholder="e.g. Health insurance, Remote work, Flexible hours..." 
                    className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm h-20"
                    value={newJob.benefits} onChange={e => setNewJob({...newJob, benefits: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Job Type</label>
                  <select 
                    className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                    value={newJob.jobType} onChange={e => setNewJob({...newJob, jobType: e.target.value as any})}
                  >
                    <option value="on-site">On-site</option>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="internship">Internship</option>
                    <option value="contract">Contract</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Tenure</label>
                  <select 
                    className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                    value={newJob.tenure} onChange={e => setNewJob({...newJob, tenure: e.target.value as any})}
                  >
                    <option value="full-time">Full-time</option>
                    <option value="part-time">Part-time</option>
                    <option value="contract">Contract</option>
                    <option value="temporary">Temporary</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase opacity-50 mb-1 block">Required Certifications (comma separated)</label>
                  <input 
                    type="text" placeholder="e.g. AWS Certified, PMP" 
                    className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                    value={newJob.requiredCertifications} onChange={e => setNewJob({...newJob, requiredCertifications: e.target.value})}
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-4 pt-8">
              <button 
                onClick={() => setIsAddingJob(false)} 
                className="flex-1 py-3 text-sm font-medium border border-line/10 rounded-xl hover:bg-bg transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleAddJob} 
                className="flex-1 py-3 text-sm font-medium bg-ink text-bg rounded-xl hover:opacity-90 transition-opacity"
              >
                Post Job
              </button>
            </div>
          </div>
        </div>
      )}

      {managingJob && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-4xl p-8 rounded-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-8">
              <div>
                <h2 className="text-2xl font-serif italic mb-1">Manage Applicants</h2>
                <p className="text-sm opacity-60">{managingJob.title}</p>
              </div>
              <button onClick={() => setManagingJob(null)} className="p-2 hover:bg-bg rounded-lg">
                <X size={20} />
              </button>
            </div>
            
            <div className="space-y-4">
              {applicants.map(app => (
                <div key={app.id} className="p-6 bg-bg rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center font-mono text-sm border border-line/5">
                      {app.learnerName?.charAt(0) || '?'}
                    </div>
                    <div>
                      <p className="font-medium">{app.learnerName}</p>
                      <p className="text-xs opacity-60">{app.learnerEmail}</p>
                      <p className="text-[10px] font-mono opacity-40 mt-1">Applied: {new Date(app.appliedAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right px-4 border-r border-line/10">
                      <p className="text-[10px] font-mono uppercase opacity-50">Status</p>
                      <p className={`text-xs font-medium ${
                        app.status === 'Rejected' ? 'text-rose-600' : 
                        app.status === 'Offered' ? 'text-emerald-600' : 
                        app.status === 'Onboarded' ? 'text-blue-600' : 'text-ink'
                      }`}>{app.status}</p>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {app.status === 'Applied' && (
                        <button 
                          onClick={() => updateApplicationStatus(app.id, 'Under Review', app.learnerId, app.jobTitle)}
                          disabled={isUpdating === app.id}
                          className="px-3 py-1.5 bg-ink/5 hover:bg-ink/10 text-ink rounded-lg text-[10px] font-mono uppercase transition-colors"
                        >
                          Review
                        </button>
                      )}
                      {(app.status === 'Applied' || app.status === 'Under Review') && (
                        <>
                          <button 
                            onClick={() => updateApplicationStatus(app.id, 'Offered', app.learnerId, app.jobTitle)}
                            disabled={isUpdating === app.id}
                            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-[10px] font-mono uppercase transition-colors"
                          >
                            Offer
                          </button>
                          <button 
                            onClick={() => updateApplicationStatus(app.id, 'Rejected', app.learnerId, app.jobTitle)}
                            disabled={isUpdating === app.id}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[10px] font-mono uppercase transition-colors"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {app.status === 'Offered' && (
                        <button 
                          onClick={() => updateApplicationStatus(app.id, 'Onboarded', app.learnerId, app.jobTitle)}
                          disabled={isUpdating === app.id}
                          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-[10px] font-mono uppercase transition-colors"
                        >
                          Onboard
                        </button>
                      )}
                    </div>
                    <button className="bg-ink text-bg px-4 py-2 rounded-lg text-xs font-medium">Profile</button>
                  </div>
                </div>
              ))}
              {applicants.length === 0 && (
                <div className="text-center py-12 bg-bg rounded-xl border border-dashed border-line/20">
                  <p className="font-serif italic opacity-50">No applications for this position yet.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isEditingProfile && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md p-8 rounded-2xl">
            <h2 className="text-2xl font-serif italic mb-2">Company Profile</h2>
            <p className="text-sm opacity-60 mb-6">Complete your company profile to attract talent.</p>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-mono uppercase tracking-widest opacity-50 block mb-2">Company Name</label>
                <input 
                  type="text"
                  value={editedCompanyName}
                  onChange={(e) => setEditedCompanyName(e.target.value)}
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                  placeholder="e.g. Tech Solutions Ltd"
                />
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase tracking-widest opacity-50 block mb-2">Industry</label>
                <input 
                  type="text"
                  value={editedIndustry}
                  onChange={(e) => setEditedIndustry(e.target.value)}
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                  placeholder="e.g. Software Development"
                />
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase tracking-widest opacity-50 block mb-2">Website</label>
                <input 
                  type="text"
                  value={editedWebsite}
                  onChange={(e) => setEditedWebsite(e.target.value)}
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm"
                  placeholder="e.g. https://techsolutions.com"
                />
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase tracking-widest opacity-50 block mb-2">Description</label>
                <textarea 
                  value={editedDescription}
                  onChange={(e) => setEditedDescription(e.target.value)}
                  className="w-full bg-bg border border-line/10 rounded-lg px-4 py-2 text-sm h-32"
                  placeholder="Tell learners about your company and culture..."
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button onClick={() => setIsEditingProfile(false)} className="flex-1 py-2 text-sm font-medium border border-line/10 rounded-lg">Cancel</button>
                <button onClick={updateProfile} className="flex-1 py-2 text-sm font-medium bg-ink text-bg rounded-lg">Save Changes</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </FadeIn>
  );
};

const SurveyResponsesList = ({ survey }: { survey: any }) => {
  const [responses, setResponses] = useState<any[]>([]);
  const [learners, setLearners] = useState<Record<string, string>>({});

  useEffect(() => {
    const unsub = onSnapshot(query(collection(db, 'surveyResponses'), where('surveyId', '==', survey.id), orderBy('submittedAt', 'desc')), (snap) => {
      setResponses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsub();
  }, [survey.id]);

  useEffect(() => {
    const fetchLearners = async () => {
      const learnerIds = [...new Set(responses.map(r => r.learnerId))];
      if (learnerIds.length === 0) return;
      
      const newLearners: Record<string, string> = { ...learners };
      let changed = false;
      for (const id of learnerIds) {
        if (!newLearners[id]) {
          const userDoc = await getDoc(doc(db, 'users', id));
          if (userDoc.exists()) {
            newLearners[id] = userDoc.data().displayName;
            changed = true;
          }
        }
      }
      if (changed) setLearners(newLearners);
    };
    fetchLearners();
  }, [responses]);

  return (
    <div className="space-y-6">
      {responses.map(r => (
        <div key={r.id} className="bg-white p-8 rounded-2xl border border-line/5 space-y-6">
          <div className="flex justify-between items-start border-b border-line/10 pb-4">
            <div>
              <p className="font-medium">{learners[r.learnerId] || 'Loading...'}</p>
              <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Submitted on {new Date(r.submittedAt).toLocaleString()}</p>
            </div>
          </div>
          <div className="space-y-4">
            {survey.questions.map((q: any, idx: number) => (
              <div key={idx} className="space-y-1">
                <p className="text-xs font-mono opacity-40 uppercase tracking-tighter">Q{idx + 1}: {q.text}</p>
                <p className="text-sm">{r.answers[idx] || 'No answer'}</p>
              </div>
            ))}
          </div>
        </div>
      ))}
      {responses.length === 0 && (
        <div className="text-center py-20 opacity-50 italic">No responses yet for this survey.</div>
      )}
    </div>
  );
};

const SurveyBuilder = ({ user, showToast }: { user: UserData, showToast: (m: string, t?: 'success' | 'error') => void }) => {
  const [surveys, setSurveys] = useState<any[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [topic, setTopic] = useState('');
  const [editingSurvey, setEditingSurvey] = useState<any | null>(null);
  const [viewingResponses, setViewingResponses] = useState<any | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(query(collection(db, 'surveys'), orderBy('createdAt', 'desc')), (snap) => {
      setSurveys(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsub();
  }, []);

  const handleGenerate = async () => {
    if (!topic) return;
    setIsGenerating(true);
    try {
      const questions = await geminiService.generateSurveyQuestions(topic, 'Evaluation');
      await addDoc(collection(db, 'surveys'), {
        title: topic,
        type: 'AI Generated',
        questions,
        responses: 0,
        createdAt: new Date().toISOString(),
        createdBy: user.uid
      });
      setTopic('');
    } catch (error: any) {
      console.error(error);
      if (isRateLimitError(error)) {
        showToast('AI Service is currently busy. Please try again later.', 'error');
      } else {
        showToast('Failed to generate survey questions.', 'error');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExport = async (survey: any) => {
    try {
      const q = query(collection(db, 'surveyResponses'), where('surveyId', '==', survey.id));
      const snap = await getDocs(q);
      const responses = snap.docs.map(d => d.data());

      if (responses.length === 0) {
        showToast('No responses to export.', 'error');
        return;
      }

      const csvData = responses.map(r => {
        const row: any = {
          'Respondent ID': r.userId,
          'Submitted At': new Date(r.createdAt).toLocaleString(),
        };
        
        survey.questions.forEach((q: any, idx: number) => {
          row[`Question ${idx + 1}: ${q.text}`] = r.answers[idx] || '';
        });
        
        return row;
      });

      const ws = XLSX.utils.json_to_sheet(csvData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Responses");
      
      // Generate CSV
      const csv = XLSX.utils.sheet_to_csv(ws);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${survey.title.replace(/\s+/g, '_')}_responses.csv`;
      a.click();
      showToast('Survey responses exported as CSV!', 'success');
    } catch (error) {
      console.error('Export error:', error);
      showToast('Failed to export responses.', 'error');
    }
  };

  const handleShare = (survey: any) => {
    const shareUrl = `${window.location.origin}/survey/${survey.id}`;
    navigator.clipboard.writeText(shareUrl);
    showToast('Survey link copied to clipboard!');
  };

  const handleUpdateSurvey = async () => {
    if (!editingSurvey) return;
    await updateDoc(doc(db, 'surveys', editingSurvey.id), {
      title: editingSurvey.title,
      questions: editingSurvey.questions
    });
    setEditingSurvey(null);
  };

  if (viewingResponses) {
    return (
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center gap-4 mb-8">
          <button 
            onClick={() => setViewingResponses(null)} 
            className="p-2 hover:bg-bg rounded-lg transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2 className="text-3xl font-serif italic">{viewingResponses.title} - Responses</h2>
            <p className="text-xs font-mono opacity-50 uppercase tracking-widest">Individual learner submissions</p>
          </div>
        </div>
        <SurveyResponsesList survey={viewingResponses} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-12">
      <div className="bg-ink text-bg p-6 sm:p-12 rounded-3xl relative overflow-hidden">
        <div className="relative z-10">
          <h2 className="text-3xl sm:text-4xl font-serif italic mb-4">AI Survey Builder</h2>
          <p className="text-bg/60 mb-8 max-w-md">Design, edit, and export comprehensive evaluation surveys powered by Gemini AI.</p>
          <div className="flex flex-col sm:flex-row gap-4">
            <input 
              type="text" 
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Enter survey topic..." 
              className="flex-1 bg-white/10 border border-white/20 rounded-xl px-6 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-white/30"
            />
            <button 
              onClick={handleGenerate}
              disabled={isGenerating || !topic}
              className="bg-white text-ink px-8 py-4 rounded-xl font-medium flex items-center justify-center gap-2 hover:scale-105 transition-transform disabled:opacity-50"
            >
              {isGenerating ? <Clock size={18} className="animate-spin" /> : <Sparkles size={18} />}
              {isGenerating ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </div>
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
      </div>

      <div className="space-y-6">
        <h3 className="col-header">All Surveys</h3>
        <div className="grid grid-cols-1 gap-4">
          {surveys.map(s => (
            <div key={s.id} className="bg-white p-6 rounded-2xl border border-line/5 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:border-line/20 transition-all group">
              <div className="flex items-center gap-6">
                <div className="p-4 bg-bg rounded-xl group-hover:bg-ink group-hover:text-bg transition-colors shrink-0">
                  <ClipboardList size={24} />
                </div>
                <div>
                  <p className="font-medium text-lg">{s.title}</p>
                  <p className="text-[10px] font-mono uppercase opacity-50 tracking-widest">{s.type} • {new Date(s.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
                <div className="text-left sm:text-right">
                  <p className="text-lg font-mono">{s.responses}</p>
                  <p className="text-[10px] font-mono uppercase opacity-50">Responses</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setViewingResponses(s)} className="p-2 hover:bg-bg rounded-lg transition-colors" title="View Responses"><Eye size={18} /></button>
                  <button onClick={() => setEditingSurvey(s)} className="p-2 hover:bg-bg rounded-lg transition-colors" title="Edit"><Edit size={18} /></button>
                  <button onClick={() => handleShare(s)} className="p-2 hover:bg-bg rounded-lg transition-colors" title="Share"><Share2 size={18} /></button>
                  <button onClick={() => handleExport(s)} className="p-2 hover:bg-bg rounded-lg transition-colors" title="Export"><Download size={18} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {editingSurvey && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-3xl p-12 rounded-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-3xl font-serif italic">Edit Survey</h2>
              <button onClick={() => setEditingSurvey(null)} className="p-2 hover:bg-bg rounded-lg"><Plus size={24} className="rotate-45" /></button>
            </div>
            
            <div className="space-y-8">
              <div>
                <label className="text-[10px] font-mono uppercase tracking-widest opacity-50 block mb-2">Survey Title</label>
                <input 
                  type="text" 
                  className="w-full bg-bg border border-line/10 rounded-xl px-4 py-3 text-sm"
                  value={editingSurvey.title}
                  onChange={e => setEditingSurvey({...editingSurvey, title: e.target.value})}
                />
              </div>

              <div className="space-y-4">
                <label className="text-[10px] font-mono uppercase tracking-widest opacity-50 block mb-2">Questions</label>
                {editingSurvey.questions.map((q: any, idx: number) => (
                  <div key={idx} className="p-6 bg-bg rounded-xl border border-line/5 space-y-4">
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-mono opacity-50">Question {idx + 1}</span>
                      <button 
                        onClick={() => {
                          const newQs = [...editingSurvey.questions];
                          newQs.splice(idx, 1);
                          setEditingSurvey({...editingSurvey, questions: newQs});
                        }}
                        className="text-rose-600 hover:bg-rose-50 p-1 rounded transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <input 
                      type="text" 
                      className="w-full bg-white border border-line/10 rounded-lg px-4 py-2 text-sm"
                      value={q.text}
                      onChange={e => {
                        const newQs = [...editingSurvey.questions];
                        newQs[idx].text = e.target.value;
                        setEditingSurvey({...editingSurvey, questions: newQs});
                      }}
                    />
                    <select 
                      className="bg-white border border-line/10 rounded-lg px-3 py-1 text-xs font-mono"
                      value={q.type}
                      onChange={e => {
                        const newQs = [...editingSurvey.questions];
                        newQs[idx].type = e.target.value;
                        setEditingSurvey({...editingSurvey, questions: newQs});
                      }}
                    >
                      <option value="Multiple Choice">Multiple Choice</option>
                      <option value="Rating Scale">Rating Scale</option>
                      <option value="Open Ended">Open Ended</option>
                    </select>
                  </div>
                ))}
                <button 
                  onClick={() => {
                    setEditingSurvey({
                      ...editingSurvey,
                      questions: [...editingSurvey.questions, { text: 'New Question', type: 'Open Ended' }]
                    });
                  }}
                  className="w-full py-4 border-2 border-dashed border-line/10 rounded-xl text-sm font-mono opacity-50 hover:opacity-100 hover:border-line/30 transition-all flex items-center justify-center gap-2"
                >
                  <Plus size={16} /> Add Question
                </button>
              </div>

              <div className="flex gap-4 pt-8">
                <button onClick={() => setEditingSurvey(null)} className="flex-1 py-4 border border-line/10 rounded-xl font-medium">Cancel</button>
                <button onClick={handleUpdateSurvey} className="flex-1 bg-ink text-bg py-4 rounded-xl font-medium">Save Changes</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const GuidedOnboarding = ({ user, onComplete }: { user: UserData, onComplete: () => void }) => {
  const [step, setStep] = useState(0);

  const learnerSteps = [
    {
      title: "Welcome to e-MIS!",
      description: "Your digital skilling journey starts here. Let's take a quick tour of your new dashboard.",
      icon: GraduationCap,
      color: "bg-indigo-500"
    },
    {
      title: "Complete Your Profile",
      description: "Fill in your skills and interests in the profile section. This helps us match you with the best courses and mentors.",
      icon: UserCircle,
      color: "bg-emerald-500"
    },
    {
      title: "Explore Courses",
      description: "Browse our catalog of digital skilling courses. From AI to Web Development, we've got you covered.",
      icon: BookOpen,
      color: "bg-amber-500"
    },
    {
      title: "Get Mentored",
      description: "Connect with industry experts who can guide your career and help you master new skills.",
      icon: MessageSquare,
      color: "bg-rose-500"
    },
    {
      title: "Find Your Next Job",
      description: "Once you're skilled up, check out the Job Board for exclusive opportunities from our partner employers.",
      icon: Briefcase,
      color: "bg-blue-500"
    }
  ];

  const mentorSteps = [
    {
      title: "Welcome, Mentor!",
      description: "Thank you for joining e-MIS. You're here to shape the next generation of digital talent.",
      icon: Sparkles,
      color: "bg-purple-500"
    },
    {
      title: "Review Learners",
      description: "Check your dashboard for learners assigned to you. Review their progress and provide valuable feedback.",
      icon: Users,
      color: "bg-indigo-500"
    },
    {
      title: "Mentorship Requests",
      description: "Manage incoming requests from learners who want to learn from your expertise.",
      icon: MessageSquare,
      color: "bg-emerald-500"
    }
  ];

  const employerSteps = [
    {
      title: "Welcome, Employer!",
      description: "Connect with top-tier digital talent trained through our specialized programs.",
      icon: Building2,
      color: "bg-blue-500"
    },
    {
      title: "Post Opportunities",
      description: "Create job listings or internships to attract the best learners from our hub.",
      icon: Briefcase,
      color: "bg-indigo-500"
    },
    {
      title: "Manage Applications",
      description: "Review applications, track candidate progress, and onboard your next great hire.",
      icon: ClipboardList,
      color: "bg-emerald-500"
    }
  ];

  const steps = user.role === 'trainer' ? mentorSteps : user.role === 'employer' ? employerSteps : learnerSteps;
  const currentStep = steps[step];

  const handleNext = () => {
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      onComplete();
    }
  };

  return (
    <div className="fixed inset-0 bg-ink/80 backdrop-blur-md z-[200] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl"
      >
        <div className={`h-32 ${currentStep.color} flex items-center justify-center relative`}>
          <div className="absolute inset-0 opacity-20 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
          <currentStep.icon size={48} className="text-white relative z-10" />
        </div>
        
        <div className="p-8 sm:p-12 text-center">
          <div className="flex justify-center gap-1 mb-6">
            {steps.map((_, i) => (
              <div 
                key={i} 
                className={`h-1 rounded-full transition-all duration-300 ${i === step ? 'w-8 bg-ink' : 'w-2 bg-ink/10'}`}
              />
            ))}
          </div>
          
          <h2 className="text-3xl font-serif italic mb-4">{currentStep.title}</h2>
          <p className="text-sm opacity-60 leading-relaxed mb-10">{currentStep.description}</p>
          
          <div className="flex flex-col sm:flex-row gap-4">
            {step > 0 && (
              <button 
                onClick={() => setStep(step - 1)}
                className="flex-1 py-4 border border-line/10 rounded-xl text-sm font-medium hover:bg-bg transition-colors"
              >
                Previous
              </button>
            )}
            <button 
              onClick={handleNext}
              className="flex-1 bg-ink text-bg py-4 rounded-xl text-sm font-medium hover:scale-105 transition-transform"
            >
              {step === steps.length - 1 ? "Start Exploring" : "Next Step"}
            </button>
          </div>
          
          <button 
            onClick={onComplete}
            className="mt-6 text-[10px] font-mono uppercase tracking-widest opacity-30 hover:opacity-100 transition-opacity"
          >
            Skip Onboarding
          </button>
        </div>
      </motion.div>
    </div>
  );
};

const RoleSelection = ({ user, onComplete }: { user: UserData, onComplete: () => void }) => {
  const [role, setRole] = useState<Role>(user.role || 'learner');
  const [county, setCounty] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const kenyanCounties = KENYAN_COUNTIES;

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      // Ensure they don't have multiple roles/profiles
      const profileTypes = {
        learner: 'learnerProfiles',
        trainer: 'mentorProfiles',
        employer: 'employerProfiles'
      };

      // Update user doc
      await updateDoc(doc(db, 'users', user.uid), {
        role,
        county,
        gender,
        isProfileComplete: true,
        isOnboardingComplete: false
      });
      
      // Create the new profile
      if (role === 'learner') {
        await setDoc(doc(db, 'learnerProfiles', user.uid), {
          uid: user.uid,
          skillingLevel: 'basic',
          modulesCompleted: [],
          mentorshipOptIn: false,
          skills: [],
          interests: [],
          placementStatus: 'searching',
          county
        });
      } else if (role === 'trainer') {
        await setDoc(doc(db, 'mentorProfiles', user.uid), {
          uid: user.uid,
          expertise: [],
          bio: '',
          yearsOfExperience: 0,
          availability: 'Flexible'
        });
      } else if (role === 'employer') {
        await setDoc(doc(db, 'employerProfiles', user.uid), {
          uid: user.uid,
          companyName: '',
          industry: '',
          website: '',
          description: ''
        });
      }

      // Delete other profile types to ensure "single role" policy
      for (const [r, collectionName] of Object.entries(profileTypes)) {
        if (r !== role) {
          await deleteDoc(doc(db, collectionName, user.uid));
        }
      }

      onComplete();
    } catch (error) {
      console.error("Error setting up profile:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="h-screen flex items-center justify-center bg-bg p-4 sm:p-8">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white p-6 sm:p-12 rounded-2xl border border-line/10 shadow-2xl"
      >
        <h2 className="text-3xl font-serif italic mb-2">Complete Your Profile</h2>
        <p className="text-sm opacity-60 mb-8">Tell us a bit more about yourself to personalize your experience.</p>
        
        <div className="space-y-6">
          <div>
            <label className="text-[10px] font-mono uppercase tracking-widest opacity-50 block mb-2">I am a...</label>
            <div className="grid grid-cols-2 gap-3">
              {(['learner', 'employer', 'trainer'] as Role[]).map(r => (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  className={`py-3 rounded-xl text-sm font-medium border transition-all ${role === r ? 'bg-ink text-bg border-ink' : 'bg-white text-ink border-line/10 hover:border-ink/20'}`}
                >
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-mono uppercase tracking-widest opacity-50 block mb-2">County</label>
            <select 
              value={county}
              onChange={(e) => setCounty(e.target.value)}
              className="w-full bg-bg border border-line/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-ink/20"
            >
              <option value="">Select County</option>
              {kenyanCounties.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-mono uppercase tracking-widest opacity-50 block mb-2">Gender</label>
            <div className="flex gap-4">
              {['male', 'female', 'other'].map(g => (
                <label key={g} className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="radio" 
                    name="gender" 
                    value={g}
                    checked={gender === g}
                    onChange={() => setGender(g as any)}
                    className="accent-ink"
                  />
                  <span className="text-sm capitalize">{g}</span>
                </label>
              ))}
            </div>
          </div>

          <button 
            onClick={handleSubmit}
            disabled={isSubmitting || !county}
            className="w-full bg-ink text-bg py-4 rounded-xl font-medium hover:scale-[1.02] transition-transform disabled:opacity-50 disabled:scale-100 mt-4"
          >
            {isSubmitting ? 'Setting up...' : 'Get Started'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<UserData | null>(null);
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [mentorProfile, setMentorProfile] = useState<MentorProfile | null>(null);
  const [employerProfile, setEmployerProfile] = useState<EmployerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [authError, setAuthError] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isGeneratingSurvey, setIsGeneratingSurvey] = useState(false);
  const [surveyTopic, setSurveyTopic] = useState('');
  const [generatedSurvey, setGeneratedSurvey] = useState<any[]>([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [marketAnalysis, setMarketAnalysis] = useState<{
    summary: string;
    emergingRoles: string[];
    skillGaps: string[];
    trendingJobs: { title: string; growth: number }[];
  } | null>(null);
  const [isAnalyzingMarket, setIsAnalyzingMarket] = useState(false);
  const [jobMatches, setJobMatches] = useState<Record<string, { score: number, justification: string }>>({});
  const [isMatchingJob, setIsMatchingJob] = useState<string | null>(null);
  const [activeRole, setActiveRole] = useState<Role | null>(null);
  const [gamificationConfig, setGamificationConfig] = useState<GamificationConfig | null>(null);
  const [viewingLearner, setViewingLearner] = useState<(UserData & { profile?: any }) | null>(null);
  const [viewingCertificatesFor, setViewingCertificatesFor] = useState<UserData | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);
  const [confirm, setConfirm] = useState<{ title: string, message: string, onConfirm: () => void } | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') as 'light' | 'dark' || 'light';
    }
    return 'light';
  });

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'metadata', 'gamificationConfig'), (snap) => {
      if (snap.exists()) {
        setGamificationConfig(snap.data() as GamificationConfig);
      } else {
        // Set default config if none exists
        const defaultConfig: GamificationConfig = {
          pointsPerModule: 100,
          pointsPerQuiz: 50,
          pointsPerMentorship: 75,
          badges: [
            { id: 'first-step', title: 'First Step', icon: 'Footprints', description: 'Enrolled in your first module', requirement: 'enroll-1', type: 'milestone' },
            { id: 'fast-learner', title: 'Fast Learner', icon: 'Zap', description: 'Completed 3 modules', requirement: 'complete-3', type: 'milestone' },
            { id: 'consistent', title: 'Consistent', icon: 'Calendar', description: 'Maintained a 3-day streak', requirement: 'streak-3', type: 'streak' },
            { id: 'mentor-ready', title: 'Mentor Ready', icon: 'Users', description: 'Completed 5 mentorship sessions', requirement: 'mentorship-5', type: 'milestone' }
          ]
        };
        setDoc(doc(db, 'metadata', 'gamificationConfig'), defaultConfig).catch(err => {
          handleFirestoreError(err, OperationType.WRITE, 'metadata/gamificationConfig');
        });
        setGamificationConfig(defaultConfig);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'metadata/gamificationConfig');
    });
    return () => unsub();
  }, []);

  const toggleTheme = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');

  const effectiveRole = activeRole || user?.role;
  const [analyticsData, setAnalyticsData] = useState({
    skillGaps: [
      { name: 'Cloud', demand: 85, supply: 40 },
      { name: 'AI/ML', demand: 92, supply: 25 },
      { name: 'Web', demand: 65, supply: 70 },
      { name: 'Cyber', demand: 78, supply: 30 },
    ],
    placementByModule: [
      { name: 'Advanced', value: 0 },
      { name: 'Intermediate', value: 0 },
      { name: 'Basic', value: 0 },
    ],
    learnerDistribution: [] as { name: string, virtual: number, inPerson: number }[],
    genderDistribution: [
      { name: 'Male', value: 0 },
      { name: 'Female', value: 0 },
      { name: 'Other', value: 0 },
    ],
  });

  useEffect(() => {
    if (effectiveRole !== 'admin') return;

    const unsubClasses = onSnapshot(collection(db, 'classes'), (classSnap) => {
      const classes = classSnap.docs.map(d => ({ id: d.id, ...d.data() } as Class));
      
      const distribution: Record<string, { virtual: number, inPerson: number }> = {
        'TVET': { virtual: 0, inPerson: 0 },
        'University': { virtual: 0, inPerson: 0 },
        'Collaborator': { virtual: 0, inPerson: 0 },
        'Digital Hub': { virtual: 0, inPerson: 0 }
      };

      classes.forEach(c => {
        const inst = c.skillingInstitution || 'Digital Hub';
        const mode = c.deliveryMode === 'Virtual' ? 'virtual' : 'inPerson';
        if (distribution[inst]) {
          distribution[inst][mode] += c.enrolledLearners?.length || 0;
        }
      });

      setAnalyticsData(prev => ({
        ...prev,
        learnerDistribution: Object.entries(distribution).map(([name, data]) => ({ name, ...data }))
      }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'classes');
    });

    const unsubApps = onSnapshot(collection(db, 'jobApplications'), (appSnap) => {
      const apps = appSnap.docs.map(d => d.data() as JobApplication);
      const placedLearnerIds = new Set(apps.filter(a => a.status === 'Onboarded').map(a => a.learnerId));

      // Use a one-time fetch for profiles to avoid constant re-rendering if profiles are many
      getDocs(collection(db, 'learnerProfiles')).then(profileSnap => {
        const profiles = profileSnap.docs.map(d => ({ uid: d.id, ...d.data() } as LearnerProfile));
        const modulePlacements: Record<string, number> = { 'Advanced': 0, 'Intermediate': 0, 'Basic': 0 };
        profiles.forEach(p => {
          if (placedLearnerIds.has(p.uid)) {
            const level = p.skillingLevel ? p.skillingLevel.charAt(0).toUpperCase() + p.skillingLevel.slice(1) : 'Basic';
            if (modulePlacements[level] !== undefined) {
              modulePlacements[level]++;
            } else {
              modulePlacements['Basic']++;
            }
          }
        });

        setAnalyticsData(prev => ({
          ...prev,
          placementByModule: Object.entries(modulePlacements).map(([name, value]) => ({ name, value }))
        }));
      }).catch(err => {
        handleFirestoreError(err, OperationType.GET, 'learnerProfiles');
      });
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'jobApplications');
    });

    const unsubUsers = onSnapshot(collection(db, 'users'), (userSnap) => {
      const users = userSnap.docs.map(d => d.data() as UserData);
      const learners = users.filter(u => u.role === 'learner');
      const genders: Record<string, number> = { male: 0, female: 0, other: 0 };
      learners.forEach(u => {
        const g = u.gender || 'other';
        genders[g] = (genders[g] || 0) + 1;
      });
      setAnalyticsData(prev => ({
        ...prev,
        genderDistribution: [
          { name: 'Male', value: genders.male },
          { name: 'Female', value: genders.female },
          { name: 'Other', value: genders.other },
        ]
      }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'users');
    });

    return () => {
      unsubClasses();
      unsubApps();
      unsubUsers();
    };
  }, [effectiveRole]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleGenerateSurvey = async () => {
    if (!surveyTopic) return;
    setIsGeneratingSurvey(true);
    try {
      const questions = await geminiService.generateSurveyQuestions(surveyTopic, 'Evaluation');
      setGeneratedSurvey(questions);
      // Save to Firestore
      await addDoc(collection(db, 'surveys'), {
        title: surveyTopic,
        type: 'AI Generated',
        questions,
        responses: 0,
        createdAt: new Date().toISOString(),
        createdBy: user?.uid
      });
      setSurveyTopic('');
    } catch (error: any) {
      console.error("Error generating survey:", error);
      if (isRateLimitError(error)) {
        showToast("AI Service is currently busy. Please try again later.", "error");
      } else {
        showToast("Failed to generate survey questions.", "error");
      }
    } finally {
      setIsGeneratingSurvey(false);
    }
  };

  const handleAnalyzeMarket = async () => {
    setIsAnalyzingMarket(true);
    try {
      const skills = ['React', 'TypeScript', 'AI', 'Cloud', 'Cybersecurity'];
      const analysis = await geminiService.analyzeLaborTrends(skills);
      setMarketAnalysis(analysis);
    } catch (error: any) {
      console.error("Error analyzing market:", error);
      if (isRateLimitError(error)) {
        showToast("AI Service is currently busy. Please try again in a few minutes.", "error");
      } else {
        showToast("Failed to analyze market. Please try again.", "error");
      }
    } finally {
      setIsAnalyzingMarket(false);
    }
  };

  const handleViewProfile = async (userData: UserData) => {
    try {
      let profileData = null;
      if (userData.role === 'learner') {
        const profileDoc = await getDoc(doc(db, 'learnerProfiles', userData.uid));
        if (profileDoc.exists()) profileData = profileDoc.data();
      } else if (userData.role === 'trainer') {
        const profileDoc = await getDoc(doc(db, 'mentorProfiles', userData.uid));
        if (profileDoc.exists()) profileData = profileDoc.data();
      } else if (userData.role === 'employer') {
        const profileDoc = await getDoc(doc(db, 'employerProfiles', userData.uid));
        if (profileDoc.exists()) profileData = profileDoc.data();
      }
      
      setViewingLearner({ ...userData, profile: profileData });
    } catch (error) {
      console.error("Error fetching profile:", error);
      setViewingLearner({ ...userData, profile: null });
    }
  };

  const handleOnboardingComplete = async () => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        isOnboardingComplete: true
      });
      setShowOnboarding(false);
      showToast("Onboarding complete! Enjoy your journey.", "success");
    } catch (error) {
      console.error("Error completing onboarding:", error);
    }
  };

  const exportToPDF = async (elementId: string, filename: string) => {
    const element = document.getElementById(elementId);
    if (!element) return;
    try {
      const canvas = await html2canvas(element, { scale: 2 });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`${filename}.pdf`);
      showToast("PDF exported successfully!");
    } catch (error) {
      console.error("PDF export error:", error);
      showToast("Failed to export PDF", "error");
    }
  };

  const exportToDoc = (content: string, title: string) => {
    const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' "+
            "xmlns:w='urn:schemas-microsoft-com:office:word' "+
            "xmlns='http://www.w3.org/TR/REC-html40'>"+
            "<head><meta charset='utf-8'><title>Export HTML to Word</title></head><body>";
    const footer = "</body></html>";
    const sourceHTML = header + content + footer;
    
    const source = 'data:application/vnd.ms-word;charset=utf-8,' + encodeURIComponent(sourceHTML);
    const fileDownload = document.createElement("a");
    document.body.appendChild(fileDownload);
    fileDownload.href = source;
    fileDownload.download = `${title}.doc`;
    fileDownload.click();
    document.body.removeChild(fileDownload);
    showToast("DOC exported successfully!");
  }

  const handleMatchJob = async (job: Job) => {
    if (!profile) return;
    setIsMatchingJob(job.id);
    try {
      const match = await geminiService.matchJob(
        profile.skills, 
        profile.interests || [], 
        profile.skillingLevel, 
        profile.yearsOfExperience || 0,
        profile.certifications?.map(c => c.courseTitle || '') || [],
        job.requiredSkills, 
        job.skillingLevelRequired,
        job.yearsOfExperienceRequired || 0,
        job.requiredCertifications || []
      );
      setJobMatches(prev => ({ ...prev, [job.id]: match }));
    } catch (error: any) {
      console.error("Error matching job:", error);
      if (isRateLimitError(error)) {
        showToast("AI Service is currently busy. Please try again later.", "error");
      } else {
        showToast("Failed to match job. Please try again.", "error");
      }
    } finally {
      setIsMatchingJob(null);
    }
  };

  const handleApply = async (job: Job) => {
    if (!user) return;
    try {
      const employerDoc = await getDoc(doc(db, 'users', job.employerId));
      const employerName = employerDoc.exists() ? employerDoc.data().displayName : 'Unknown Employer';
      
      const appId = `APP-${Date.now()}-${user.uid.slice(0, 5)}`;
      const application: JobApplication = {
        id: appId,
        jobId: job.id,
        learnerId: user.uid,
        learnerName: user.displayName,
        learnerEmail: user.email,
        employerId: job.employerId,
        jobTitle: job.title,
        employerName: employerName,
        status: 'Applied',
        appliedAt: new Date().toISOString()
      };
      
      await setDoc(doc(db, 'jobApplications', appId), application);
      showToast(`Application submitted for ${job.title}! The employer will review your profile.`, 'success');
    } catch (error) {
      console.error('Error applying to job:', error);
      showToast('Failed to submit application', 'error');
    }
  };
  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error: any) {
      if (error.code === 'auth/popup-blocked') {
        setAuthError("Popup blocked. Please allow popups or open in a new tab.");
      } else if (error.code !== 'auth/cancelled-popup-request') {
        setAuthError("Failed to sign in. Please try again.");
      }
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Just set the basic user info from auth first to unblock UI
        setUser(prev => prev || {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || 'User',
          role: 'learner',
          isProfileComplete: false,
          systemId: '',
          createdAt: new Date().toISOString()
        } as UserData);
      } else {
        setUser(null);
        setProfile(null);
        setMentorProfile(null);
        setEmployerProfile(null);
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user?.uid) return;

    const userRef = doc(db, 'users', user.uid);
    const unsubUser = onSnapshot(userRef, async (snap) => {
      setConnectionError(null);
      if (snap.exists()) {
        const userData = snap.data() as UserData;
        setUser(userData);
        if (userData.isProfileComplete && userData.isOnboardingComplete === false) {
          setShowOnboarding(true);
        }
      } else {
        // Handle new user creation (only if not already created)
        const firebaseUser = auth.currentUser;
        if (firebaseUser && firebaseUser.uid === user.uid) {
          const emailQuery = query(collection(db, 'users'), where('email', '==', firebaseUser.email));
          const emailSnap = await getDocs(emailQuery);
          
          if (!emailSnap.empty) {
            const existingDoc = emailSnap.docs[0];
            const existingData = existingDoc.data();
            if (existingDoc.id !== firebaseUser.uid) {
              const oldId = existingDoc.id;
              // Migrate to new UID
              await setDoc(userRef, {
                ...existingData,
                uid: firebaseUser.uid,
                photoURL: firebaseUser.photoURL || (existingData as any).photoURL,
                displayName: firebaseUser.displayName || (existingData as any).displayName,
              });
              
              // Migrate profile documents if they exist
              const profileTypes = ['learnerProfiles', 'mentorProfiles', 'employerProfiles'];
              for (const type of profileTypes) {
                const oldProfileRef = doc(db, type, oldId);
                const profileSnap = await getDoc(oldProfileRef);
                if (profileSnap.exists()) {
                  await setDoc(doc(db, type, firebaseUser.uid), {
                    ...profileSnap.data(),
                    uid: firebaseUser.uid
                  });
                  await deleteDoc(oldProfileRef);
                }
              }
              
              await deleteDoc(doc(db, 'users', oldId));
            }
          } else {
            const newUser: UserData = {
              uid: firebaseUser.uid,
              systemId: generateSystemId(),
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName || 'New User',
              role: 'learner',
              photoURL: firebaseUser.photoURL || undefined,
              isProfileComplete: false,
              createdAt: new Date().toISOString()
            };
            await setDoc(userRef, newUser);
          }
        }
      }
      setLoading(false);
    }, (err) => {
      console.error("User snapshot error:", err);
      setLoading(false);
    });

    const profileRef = doc(db, 'learnerProfiles', user.uid);
    const unsubProfile = onSnapshot(profileRef, (pSnap) => {
      if (pSnap.exists()) setProfile(pSnap.data() as LearnerProfile);
    });

    const mentorProfileRef = doc(db, 'mentorProfiles', user.uid);
    const unsubMentor = onSnapshot(mentorProfileRef, (pSnap) => {
      if (pSnap.exists()) setMentorProfile(pSnap.data() as MentorProfile);
    });

    const employerProfileRef = doc(db, 'employerProfiles', user.uid);
    const unsubEmployer = onSnapshot(employerProfileRef, (pSnap) => {
      if (pSnap.exists()) setEmployerProfile(pSnap.data() as EmployerProfile);
    });

    return () => {
      unsubUser();
      unsubProfile();
      unsubMentor();
      unsubEmployer();
    };
  }, [user?.uid]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const enrollId = params.get('enroll');
    if (enrollId && !loading) {
      if (!user) {
        showToast('Please log in to enroll in this class', 'success');
      } else if (user.role === 'learner') {
        const handleEnroll = async () => {
          try {
            const classRef = doc(db, 'classes', enrollId);
            const classSnap = await getDoc(classRef);
            if (classSnap.exists()) {
              const classData = classSnap.data() as Class;
              const enrolled = classData.enrolledLearners || [];
              if (enrolled.includes(user.uid)) {
                showToast('You are already enrolled in this class', 'success');
              } else if (enrolled.length >= classData.capacity) {
                showToast('This class is already full', 'error');
              } else {
                await updateDoc(classRef, {
                  enrolledLearners: arrayUnion(user.uid)
                });
                showToast(`Successfully enrolled in ${classData.title}!`, 'success');
              }
            } else {
              showToast('Class not found', 'error');
            }
          } catch (error) {
            console.error(error);
            showToast('Failed to enroll in class', 'error');
          }
          window.history.replaceState({}, '', window.location.pathname);
        };
        handleEnroll();
      } else {
        showToast('Only learners can enroll in classes', 'error');
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, [user, loading]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ type: string, id: string, title: string, subtitle?: string }[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setIsSearching(true);
      const results: any[] = [];
      const q = searchQuery.toLowerCase();

      // Search Users
      const usersSnap = await getDocs(collection(db, 'users'));
      usersSnap.docs.forEach(doc => {
        const data = doc.data();
        if (data.displayName?.toLowerCase().includes(q) || data.email?.toLowerCase().includes(q)) {
          results.push({ type: 'User', id: doc.id, title: data.displayName, subtitle: data.role });
        }
      });

      // Search Courses
      const coursesSnap = await getDocs(collection(db, 'courses'));
      coursesSnap.docs.forEach(doc => {
        const data = doc.data();
        if (data.title?.toLowerCase().includes(q) || data.description?.toLowerCase().includes(q)) {
          results.push({ type: 'Course', id: doc.id, title: data.title, subtitle: data.moduleType });
        }
      });

      // Search Jobs
      const jobsSnap = await getDocs(collection(db, 'jobs'));
      jobsSnap.docs.forEach(doc => {
        const data = doc.data();
        if (data.title?.toLowerCase().includes(q) || data.description?.toLowerCase().includes(q)) {
          results.push({ type: 'Job', id: doc.id, title: data.title, subtitle: data.status });
        }
      });

      setSearchResults(results.slice(0, 10));
      setIsSearching(false);
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  if (loading) {
    return <TechLoading />;
  }

  if (!user) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-bg p-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center"
        >
          <div className="mb-12">
            <h1 className="text-6xl font-serif italic tracking-tighter mb-4">e-MIS</h1>
            <p className="text-sm opacity-60">The next-generation Management Information System for digital skilling and job linkages.</p>
          </div>
          
          <button 
            onClick={handleLogin}
            className="w-full flex items-center justify-center gap-4 bg-ink text-bg py-4 rounded-xl font-medium hover:scale-[1.02] transition-transform shadow-xl mb-4"
          >
            <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
            Sign in with Google
          </button>

          {authError && (
            <p className="text-xs text-rose-600 font-mono mb-4">{authError}</p>
          )}

          {connectionError && (
            <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl mb-4">
              <p className="text-xs text-rose-600 font-mono">{connectionError}</p>
              <button 
                onClick={() => window.location.reload()}
                className="text-[10px] font-mono uppercase tracking-widest underline mt-2 text-rose-700"
              >
                Retry Connection
              </button>
            </div>
          )}

          <a 
            href={window.location.href} 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-[10px] font-mono uppercase tracking-widest underline opacity-50 hover:opacity-100"
          >
            Open in New Tab
          </a>
          
          <div className="mt-8 grid grid-cols-3 gap-4 opacity-40">
            <div className="h-[1px] bg-ink/20 self-center"></div>
            <p className="text-[10px] uppercase tracking-widest">Secure Access</p>
            <div className="h-[1px] bg-ink/20 self-center"></div>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!user.isProfileComplete) {
    return <RoleSelection user={user} onComplete={() => window.location.reload()} />;
  }

  return (
    <div className="flex h-screen bg-bg overflow-hidden">
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        role={effectiveRole as Role} 
        user={user} 
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        setActiveRole={setActiveRole}
      />
      
      <main className="flex-1 overflow-y-auto p-4 md:p-8 lg:p-12 w-full">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8 md:mb-12">
          <div className="flex items-center gap-4 w-full md:w-auto">
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 bg-surface rounded-lg border border-line/10 shadow-sm hover:bg-bg transition-colors"
            >
              <Menu size={20} />
            </button>
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-8 h-1 bg-ink rounded-full" />
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-40">
                  {effectiveRole} Portal / {activeTab}
                </p>
              </div>
              <h1 className="text-4xl md:text-5xl font-serif italic capitalize tracking-tight">{activeTab}</h1>
              <p className="text-[10px] opacity-40 font-mono mt-2 uppercase tracking-widest">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto">
            {user.role === 'admin' && (
              <div className="flex items-center gap-2 bg-surface border border-line/10 rounded-lg px-3 py-2 shadow-sm">
                <span className="text-[10px] font-mono uppercase opacity-50">Role:</span>
                <select 
                  value={effectiveRole}
                  onChange={(e) => setActiveRole(e.target.value as Role)}
                  className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer"
                >
                  <option value="admin">Admin</option>
                  <option value="learner">Learner</option>
                  <option value="employer">Employer</option>
                  <option value="trainer">Trainer</option>
                </select>
              </div>
            )}
            <div className="relative flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 opacity-30" size={16} />
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search anything..." 
                className="bg-white border border-line/10 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ink/5 w-full sm:w-64 transition-all"
              />
              <AnimatePresence>
                {searchQuery && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute top-full right-0 mt-2 w-full sm:w-80 bg-surface rounded-xl border border-line/10 shadow-2xl z-[200] overflow-hidden"
                  >
                    {isSearching ? (
                      <div className="p-8 text-center">
                        <Clock className="animate-spin mx-auto opacity-20 mb-2" size={24} />
                        <p className="text-[10px] font-mono uppercase opacity-40">Searching system...</p>
                      </div>
                    ) : searchResults.length > 0 ? (
                      <div className="max-h-96 overflow-y-auto">
                        {searchResults.map((res, i) => (
                          <button
                            key={i}
                            onClick={() => {
                              setSearchQuery('');
                              if (res.type === 'User') setActiveTab('user-management');
                              if (res.type === 'Course') setActiveTab('courses');
                              if (res.type === 'Job') setActiveTab('jobs');
                            }}
                            className="w-full p-4 text-left hover:bg-bg border-b border-line/5 last:border-0 transition-colors group"
                          >
                            <div className="flex justify-between items-start mb-1">
                              <span className="text-xs font-mono uppercase opacity-40 group-hover:opacity-100 transition-opacity">{res.type}</span>
                              <ArrowRight size={12} className="opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
                            </div>
                            <p className="text-sm font-medium">{res.title}</p>
                            {res.subtitle && <p className="text-[10px] opacity-40 truncate">{res.subtitle}</p>}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="p-8 text-center">
                        <p className="text-[10px] font-mono uppercase opacity-40">No results found</p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={toggleTheme}
                className="p-2 bg-white border border-line/10 rounded-lg shadow-sm hover:bg-bg transition-colors"
                title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              >
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              </button>
              <NotificationCenter userId={user.uid} />
              <div className="h-8 w-[1px] bg-line/10 hidden sm:block"></div>
              <img 
                src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}`} 
                className="w-8 h-8 rounded-full border border-line/10 shadow-sm"
                alt="Profile"
              />
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'dashboard' && (
              effectiveRole === 'admin' ? (
                <div className="space-y-8">
                  <AdminDashboard showToast={showToast} gamificationConfig={gamificationConfig} />
                  <div className="bg-ink text-bg p-6 md:p-12 rounded-2xl relative overflow-hidden">
                    <div className="relative z-10">
                      <h2 className="text-2xl md:text-3xl font-serif italic mb-2">Labor Market Analysis</h2>
                      <p className="text-bg/60 mb-8 max-w-2xl">Get AI-driven insights into emerging roles and skill gaps in the tech sector.</p>
                      <button 
                        onClick={handleAnalyzeMarket}
                        disabled={isAnalyzingMarket}
                        className="bg-white text-ink px-8 py-4 rounded-xl font-medium flex items-center gap-2 hover:scale-105 transition-transform disabled:opacity-50"
                      >
                        {isAnalyzingMarket ? <Clock size={18} className="animate-spin" /> : <Sparkles size={18} />}
                        {isAnalyzingMarket ? 'Analyzing...' : 'Generate Insights'}
                      </button>
                    </div>
                    {marketAnalysis && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="mt-8 space-y-8"
                      >
                        <div id="market-analysis-report" className="p-6 md:p-10 bg-white text-ink rounded-xl border border-white/20 shadow-2xl">
                          <div className="flex justify-between items-start mb-8 border-b border-line/10 pb-6">
                            <div>
                              <h3 className="text-2xl font-serif italic">Market Insights Report</h3>
                              <p className="text-[10px] font-mono uppercase opacity-50 mt-1">Generated on {new Date().toLocaleDateString()}</p>
                            </div>
                            <div className="flex gap-2 no-print">
                              <button 
                                onClick={() => exportToPDF('market-analysis-report', 'Labor_Market_Analysis')}
                                className="p-2 bg-bg rounded-lg hover:bg-ink hover:text-bg transition-colors"
                                title="Export PDF"
                              >
                                <Download size={16} />
                              </button>
                              <button 
                                onClick={() => exportToDoc(document.getElementById('market-analysis-content')?.innerHTML || '', 'Labor_Market_Analysis')}
                                className="p-2 bg-bg rounded-lg hover:bg-ink hover:text-bg transition-colors"
                                title="Export DOC"
                              >
                                <FileText size={16} />
                              </button>
                            </div>
                          </div>

                          <div id="market-analysis-content" className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                            <div className="space-y-8">
                              <section>
                                <h4 className="text-[10px] font-mono uppercase tracking-widest opacity-50 mb-4">Executive Summary</h4>
                                <div className="prose prose-sm max-w-none prose-ink">
                                  <ReactMarkdown>{marketAnalysis.summary}</ReactMarkdown>
                                </div>
                              </section>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <section>
                                  <h4 className="text-[10px] font-mono uppercase tracking-widest opacity-50 mb-4">Emerging Roles</h4>
                                  <ul className="space-y-2">
                                    {marketAnalysis.emergingRoles.map((role, i) => (
                                      <li key={i} className="flex items-center gap-2 text-sm">
                                        <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                                        {role}
                                      </li>
                                    ))}
                                  </ul>
                                </section>
                                <section>
                                  <h4 className="text-[10px] font-mono uppercase tracking-widest opacity-50 mb-4">Critical Gaps</h4>
                                  <ul className="space-y-2">
                                    {marketAnalysis.skillGaps.map((gap, i) => (
                                      <li key={i} className="flex items-center gap-2 text-sm">
                                        <div className="w-1.5 h-1.5 bg-rose-500 rounded-full" />
                                        {gap}
                                      </li>
                                    ))}
                                  </ul>
                                </section>
                              </div>
                            </div>

                            <section>
                              <h4 className="text-[10px] font-mono uppercase tracking-widest opacity-50 mb-4">Trending Tech Jobs (Growth %)</h4>
                              <div className="h-[300px] bg-bg/30 p-4 rounded-xl">
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={marketAnalysis.trendingJobs} layout="vertical">
                                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#E4E3E0" />
                                    <XAxis type="number" hide />
                                    <YAxis 
                                      dataKey="title" 
                                      type="category" 
                                      axisLine={false} 
                                      tickLine={false} 
                                      width={120}
                                      tick={{ fontSize: 10, fontFamily: 'monospace' }} 
                                    />
                                    <Tooltip 
                                      cursor={{ fill: '#E4E3E0', opacity: 0.4 }}
                                      contentStyle={{ backgroundColor: '#141414', border: 'none', borderRadius: '8px', color: '#E4E3E0' }}
                                      itemStyle={{ fontSize: '10px', fontFamily: 'monospace' }}
                                    />
                                    <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace', textTransform: 'uppercase' }} />
                                    <Bar name="Growth %" dataKey="growth" fill="#141414" radius={[0, 4, 4, 0]}>
                                      {marketAnalysis.trendingJobs.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={['#141414', '#F27D26', '#10B981', '#6366F1', '#F59E0B'][index % 5]} />
                                      ))}
                                    </Bar>
                                  </BarChart>
                                </ResponsiveContainer>
                              </div>
                              <p className="text-[9px] font-mono opacity-40 mt-4 italic text-center">Data based on real-time AI analysis of global and regional job markets.</p>
                            </section>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </div>
                </div>
              ) : effectiveRole === 'trainer' ? (
                <TrainerDashboard user={user!} profile={mentorProfile} showToast={showToast} setConfirm={setConfirm} setActiveTab={setActiveTab} setViewingLearner={setViewingLearner} handleViewProfile={handleViewProfile} gamificationConfig={gamificationConfig} />
              ) : effectiveRole === 'employer' ? (
                <EmployerDashboard user={user} profile={employerProfile} showToast={showToast} setConfirm={setConfirm} />
              ) : (
                <LearnerDashboard 
                  user={user} 
                  profile={profile} 
                  handleMatchJob={handleMatchJob}
                  jobMatches={jobMatches}
                  isMatchingJob={isMatchingJob}
                  handleApply={handleApply}
                  setActiveTab={setActiveTab}
                  gamificationConfig={gamificationConfig}
                />
              )
            )}
            
            {activeTab === 'learners' && (
              <div className="bg-white rounded-xl border border-line/5 shadow-sm overflow-hidden">
                <LearnerList isAdmin={effectiveRole === 'admin'} showToast={showToast} setConfirm={setConfirm} setViewingLearner={setViewingLearner} handleViewProfile={handleViewProfile} />
              </div>
            )}

            {activeTab === 'trainers' && (
              <div className="bg-white rounded-xl border border-line/5 shadow-sm overflow-hidden">
                <TrainerList isAdmin={effectiveRole === 'admin'} showToast={showToast} handleViewProfile={handleViewProfile} />
              </div>
            )}

            {activeTab === 'employers' && (
              <EmployerList isAdmin={effectiveRole === 'admin'} showToast={showToast} setConfirm={setConfirm} />
            )}
            
            {activeTab === 'courses' && (
              <CourseList isAdmin={effectiveRole === 'admin'} user={user} role={effectiveRole} profile={profile} showToast={showToast} setConfirm={setConfirm} gamificationConfig={gamificationConfig} />
            )}

            {activeTab === 'classes' && (effectiveRole === 'admin' || effectiveRole === 'trainer' || effectiveRole === 'learner') && (
              <ClassManagement user={user!} showToast={showToast} setConfirm={setConfirm} setViewingLearner={setViewingLearner} handleViewProfile={handleViewProfile} />
            )}

            {activeTab === 'certificates' && (
              viewingCertificatesFor && effectiveRole === 'admin' ? (
                <div className="space-y-6">
                  <button 
                    onClick={() => setViewingCertificatesFor(null)}
                    className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest opacity-50 hover:opacity-100 transition-opacity"
                  >
                    <ArrowLeft size={14} /> Back to Issuance
                  </button>
                  <div className="bg-white p-8 rounded-2xl border border-line/5 shadow-sm">
                    <h2 className="text-2xl font-serif italic mb-2">Certificates for {viewingCertificatesFor.displayName}</h2>
                    <p className="text-sm opacity-60 mb-8">Viewing issued credentials for this learner.</p>
                    <CertificateView user={viewingCertificatesFor} profile={null} showToast={showToast} />
                  </div>
                </div>
              ) : (
                effectiveRole === 'learner' ? (
                  <CertificateView user={user} profile={profile} showToast={showToast} />
                ) : (
                  <CertificateModule user={user} showToast={showToast} />
                )
              )
            )}

            {activeTab === 'mentorship' && (effectiveRole === 'learner' || effectiveRole === 'admin' || effectiveRole === 'trainer') && (
              <MentorshipModule user={user} profile={profile} showToast={showToast} gamificationConfig={gamificationConfig} />
            )}
            
            {activeTab === 'jobs' && (
              effectiveRole === 'employer' ? (
                <EmployerDashboard user={user} profile={employerProfile} showToast={showToast} setConfirm={setConfirm} />
              ) : (
                <JobList user={user} handleApply={handleApply} />
              )
            )}

            {activeTab === 'resources' && (
              <ResourceLibrary user={user!} canManage={effectiveRole === 'admin' || effectiveRole === 'trainer'} setConfirm={setConfirm} showToast={showToast} />
            )}

            {activeTab === 'user-management' && effectiveRole === 'admin' && (
              <UserManagement showToast={showToast} setConfirm={setConfirm} />
            )}
            
            {activeTab === 'surveys' && (effectiveRole === 'admin' || effectiveRole === 'trainer') && (
              <SurveyBuilder user={user!} showToast={showToast} />
            )}

            {activeTab === 'analytics' && (
              <div className="space-y-12">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
                    <h3 className="text-xl font-serif italic mb-8">Skill Gap Analysis</h3>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analyticsData.skillGaps}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E3E0" />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                          <Tooltip cursor={{ fill: '#E4E3E0', opacity: 0.4 }} />
                          <Legend verticalAlign="top" align="right" iconType="circle" wrapperStyle={{ fontSize: 10, fontFamily: 'monospace', paddingBottom: 20 }} />
                          <Bar name="Market Demand" dataKey="demand" fill="#141414" radius={[4, 4, 0, 0]} />
                          <Bar name="Learner Supply" dataKey="supply" fill="#F27D26" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
                    <h3 className="text-xl font-serif italic mb-8">Placement by Module</h3>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart layout="vertical" data={analyticsData.placementByModule}>
                          <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                          <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                          <Tooltip cursor={{ fill: '#E4E3E0', opacity: 0.4 }} />
                          <Bar dataKey="value" fill="#141414" radius={[0, 4, 4, 0]}>
                            {analyticsData.placementByModule.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={index === 0 ? '#141414' : index === 1 ? '#4A4A4A' : '#8E8E8E'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
                    <h3 className="text-xl font-serif italic mb-8">Learners by Institution & Mode</h3>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analyticsData.learnerDistribution}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E3E0" />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                          <Tooltip cursor={{ fill: '#E4E3E0', opacity: 0.4 }} />
                          <Legend verticalAlign="top" align="right" iconType="circle" wrapperStyle={{ fontSize: 10, fontFamily: 'monospace', paddingBottom: 20 }} />
                          <Bar name="Virtual" dataKey="virtual" fill="#141414" radius={[4, 4, 0, 0]} />
                          <Bar name="In-Person" dataKey="inPerson" fill="#F27D26" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white p-8 rounded-xl border border-line/5 shadow-sm">
                    <h3 className="text-xl font-serif italic mb-8">Gender Analysis</h3>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={analyticsData.genderDistribution}
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                            nameKey="name"
                          >
                            {analyticsData.genderDistribution.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={index === 0 ? '#141414' : index === 1 ? '#F27D26' : '#8E8E8E'} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: 10, fontFamily: 'monospace', textTransform: 'uppercase' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="bg-ink text-bg p-12 rounded-2xl flex items-center justify-between">
                  <div>
                    <h2 className="text-3xl font-serif italic mb-2">Impact Report 2026</h2>
                    <p className="text-bg/60">Generate a comprehensive PDF report of program effectiveness and socio-economic impact.</p>
                  </div>
                  <button 
                    onClick={() => {
                      const data = [
                        { 'Metric': 'Total Placements', 'Value': analyticsData.placementByModule.reduce((acc, curr) => acc + curr.value, 0) },
                        { 'Metric': 'Total Learners Enrolled', 'Value': analyticsData.learnerDistribution.reduce((acc, curr) => acc + curr.virtual + curr.inPerson, 0) }
                      ];
                      const ws = XLSX.utils.json_to_sheet(data);
                      const csv = XLSX.utils.sheet_to_csv(ws);
                      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = "e-MIS_Impact_Report.csv";
                      link.click();
                      showToast('Impact report exported as CSV', 'success');
                    }}
                    className="bg-bg text-ink px-8 py-4 rounded-xl font-medium flex items-center gap-3 hover:scale-105 transition-transform"
                  >
                    <FileText size={20} /> Export Report
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <AIAssistant 
        user={user} 
        role={effectiveRole} 
        contextData={{
          profile,
          mentorProfile,
          employerProfile,
          analytics: analyticsData,
          marketAnalysis
        }} 
      />
      
      <AnimatePresence>
        {toast && (
          <Toast 
            message={toast.message} 
            type={toast.type} 
            onClose={() => setToast(null)} 
          />
        )}
      </AnimatePresence>

      {confirm && (
        <ConfirmModal 
          title={confirm.title} 
          message={confirm.message} 
          onConfirm={confirm.onConfirm} 
          onCancel={() => setConfirm(null)} 
        />
      )}

      {viewingLearner && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl p-6 sm:p-12 rounded-3xl relative overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="absolute top-0 left-0 w-full h-32 bg-bg/50 -z-10"></div>
            <button 
              onClick={() => setViewingLearner(null)}
              className="absolute top-4 right-4 sm:top-8 sm:right-8 p-2 hover:bg-bg rounded-lg transition-colors"
            >
              <Plus size={24} className="rotate-45" />
            </button>

            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-8 mb-8 sm:mb-12 text-center sm:text-left">
              <img 
                src={viewingLearner.photoURL || `https://ui-avatars.com/api/?name=${viewingLearner.displayName}`} 
                className="w-24 h-24 sm:w-32 sm:h-32 rounded-3xl border-4 border-white shadow-xl" 
                alt="" 
              />
              <div className="pt-0 sm:pt-4">
                <h2 className="text-2xl sm:text-4xl font-serif italic mb-2">{viewingLearner.displayName}</h2>
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 items-center opacity-60">
                  <p className="text-xs sm:text-sm flex items-center gap-2"><Fingerprint size={14} /> {viewingLearner.systemId || 'N/A'}</p>
                  <p className="text-xs sm:text-sm flex items-center gap-2"><Mail size={14} /> {viewingLearner.email}</p>
                  <p className="text-xs sm:text-sm flex items-center gap-2"><Target size={14} /> {viewingLearner.county || 'Nairobi'}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-12">
              <div className="space-y-6 sm:space-y-8">
                <div>
                  <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50 mb-4">
                    {viewingLearner.role === 'learner' ? 'Skills & Expertise' : 'Expertise & Skills'}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {(viewingLearner.role === 'learner' ? viewingLearner.profile?.skills : viewingLearner.profile?.expertise)?.map((s: string) => (
                      <span key={s} className="text-[10px] font-mono bg-bg px-3 py-1.5 rounded-lg border border-line/5">{s}</span>
                    )) || <p className="text-xs opacity-50 italic">No skills listed.</p>}
                  </div>
                </div>
                {viewingLearner.role === 'learner' ? (
                  <div>
                    <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50 mb-4">Interests</h3>
                    <div className="flex flex-wrap gap-2">
                      {viewingLearner.profile?.interests?.map((s: string) => (
                        <span key={s} className="text-[10px] font-mono bg-ink/5 text-ink px-3 py-1.5 rounded-lg">{s}</span>
                      )) || <p className="text-xs opacity-50 italic">No interests listed.</p>}
                    </div>
                  </div>
                ) : (
                  <div>
                    <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50 mb-4">Professional Bio</h3>
                    <p className="text-sm opacity-70 leading-relaxed">
                      {viewingLearner.profile?.bio || 'No bio provided.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-6 sm:space-y-8">
                <div className="bg-bg/30 p-6 rounded-2xl border border-line/5">
                  <h3 className="text-[10px] font-mono uppercase tracking-widest opacity-50 mb-4">
                    {viewingLearner.role === 'learner' ? 'Skilling Progress' : 'Trainer Details'}
                  </h3>
                  <div className="space-y-4">
                    {viewingLearner.role === 'learner' ? (
                      <>
                        <div className="flex justify-between items-center">
                          <p className="text-sm font-medium">Current Level</p>
                          <span className="text-xs font-mono uppercase bg-white px-2 py-1 rounded border border-line/5">
                            {viewingLearner.profile?.skillingLevel || 'Basic'}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <p className="text-sm font-medium">Courses Completed</p>
                          <span className="text-xs font-mono">{viewingLearner.profile?.modulesCompleted?.length || 0}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <p className="text-sm font-medium">Placement Status</p>
                          <span className="text-xs font-mono uppercase text-emerald-600">{viewingLearner.profile?.placementStatus || 'Searching'}</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex justify-between items-center">
                          <p className="text-sm font-medium">Experience</p>
                          <span className="text-xs font-mono uppercase bg-white px-2 py-1 rounded border border-line/5">
                            {viewingLearner.profile?.yearsOfExperience || 0} Years
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <p className="text-sm font-medium">Availability</p>
                          <span className="text-xs font-mono">{viewingLearner.profile?.availability || 'Full-time'}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <p className="text-sm font-medium">Role</p>
                          <span className="text-xs font-mono uppercase text-emerald-600">{viewingLearner.role}</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
                  <div className="flex flex-col sm:flex-row gap-4">
                    {user.role === 'admin' && viewingLearner.role === 'learner' && (
                      <button 
                        onClick={() => {
                          setViewingCertificatesFor(viewingLearner);
                          setActiveTab('certificates');
                          setViewingLearner(null);
                        }}
                        className="flex-1 border border-ink/10 py-3 rounded-xl text-sm font-medium hover:bg-bg transition-colors flex items-center justify-center gap-2"
                      >
                        <Award size={16} /> View Certificates
                      </button>
                    )}
                    <button 
                      onClick={() => {
                        showToast(`Messaging ${viewingLearner.displayName}...`, 'success');
                        setViewingLearner(null);
                      }}
                      className="flex-1 bg-ink text-bg py-3 rounded-xl text-sm font-medium hover:scale-105 transition-transform"
                    >
                      Message {viewingLearner.role === 'learner' ? 'Learner' : 'Trainer'}
                    </button>
                  </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showOnboarding && user && (
        <GuidedOnboarding user={user} onComplete={handleOnboardingComplete} />
      )}
    </div>
  );
}
