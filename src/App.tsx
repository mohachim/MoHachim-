/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut, 
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  onSnapshot, 
  query, 
  where, 
  orderBy, 
  addDoc, 
  updateDoc,
  deleteDoc,
  Timestamp
} from 'firebase/firestore';
import { 
  Calendar as CalendarIcon, 
  LayoutDashboard, 
  Package, 
  Users, 
  LogOut, 
  Plus, 
  Check, 
  X, 
  Clock, 
  ChevronLeft, 
  ChevronRight,
  Info,
  AlertCircle,
  Search,
  Filter,
  MoreVertical,
  Settings,
  ShieldCheck,
  History,
  Menu,
  Trash2,
  User,
  GraduationCap,
  Phone,
  FileText,
  Upload,
  Camera,
  Bell
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, addDays, startOfWeek, endOfWeek, eachDayOfInterval, isSameDay, parseISO, isWithinInterval, addHours, startOfDay, endOfDay, isAfter, isBefore, addMonths, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { fr } from 'date-fns/locale';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';

import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { cn } from './lib/utils';
import { 
  UserProfile, 
  Resource, 
  Booking, 
  UserRole, 
  ResourceType, 
  ResourceStatus, 
  BookingStatus,
  Notification,
  NotificationType
} from './types';

// --- Error Boundary ---
interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: any;
}

class ErrorBoundary extends React.Component<any, any> {
  state = { hasError: false, error: null };
  props: any;

  constructor(props: any) {
    super(props);
    this.props = props;
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      let errorMessage = "L'application a rencontré un problème inattendu.";
      let isConnectionError = false;

      try {
        const errorData = JSON.parse(this.state.error.message);
        if (errorData.error && (errorData.error.includes('offline') || errorData.error.includes('Could not reach Cloud Firestore backend'))) {
          errorMessage = "Impossible de se connecter à la base de données. Veuillez vérifier votre configuration Firebase ou réessayer plus tard.";
          isConnectionError = true;
        }
      } catch (e) {
        // Not a JSON error message, use default
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-red-50 p-4">
          <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-xl border border-red-100">
            <div className="flex items-center gap-3 text-red-600 mb-4">
              <AlertCircle size={32} />
              <h1 className="text-2xl font-bold">
                {isConnectionError ? "Erreur de connexion" : "Une erreur est survenue"}
              </h1>
            </div>
            <p className="text-gray-600 mb-6">
              {errorMessage}
            </p>
            <pre className="bg-gray-100 p-4 rounded-lg text-xs overflow-auto max-h-40 mb-6 font-mono">
              {typeof this.state.error === 'object' ? JSON.stringify(this.state.error, null, 2) : String(this.state.error)}
            </pre>
            <div className="space-y-3">
              <button 
                onClick={() => window.location.reload()}
                className="w-full py-3 bg-red-600 text-white rounded-xl font-semibold hover:bg-red-700 transition-colors"
              >
                Recharger l'application
              </button>
              {isConnectionError && (
                <p className="text-[10px] text-center text-gray-400">
                  Si le problème persiste, vérifiez que votre projet Firebase est correctement configuré.
                </p>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- Components ---

const Button = ({ 
  children, 
  className, 
  variant = 'primary', 
  size = 'md', 
  ...props 
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger', size?: 'sm' | 'md' | 'lg' }) => {
  const variants = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-700',
    secondary: 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200',
    outline: 'border border-gray-300 text-gray-700 hover:bg-gray-50',
    ghost: 'text-gray-600 hover:bg-gray-100',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2',
    lg: 'px-6 py-3 text-lg',
  };
  return (
    <button 
      className={cn(
        'rounded-xl font-medium transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

const Card = ({ children, className }: { children: React.ReactNode, className?: string }) => (
  <div className={cn('bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden', className)}>
    {children}
  </div>
);

const Badge = ({ children, variant = 'neutral' }: { children: React.ReactNode, variant?: 'neutral' | 'success' | 'warning' | 'error' | 'info' }) => {
  const variants = {
    neutral: 'bg-gray-100 text-gray-700',
    success: 'bg-emerald-100 text-emerald-700',
    warning: 'bg-amber-100 text-amber-700',
    error: 'bg-rose-100 text-rose-700',
    info: 'bg-sky-100 text-sky-700',
  };
  return (
    <span className={cn('px-2.5 py-0.5 rounded-full text-xs font-semibold', variants[variant])}>
      {children}
    </span>
  );
};

// --- Main App ---

export default function App() {
  return (
    <ErrorBoundary>
      <ReservaHub />
    </ErrorBoundary>
  );
}

function ReservaHub() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'calendar' | 'resources' | 'admin' | 'profile'>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const [resources, setResources] = useState<Resource[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const sendNotification = async (userId: string, title: string, message: string, type: NotificationType) => {
    try {
      await addDoc(collection(db, 'notifications'), {
        userId,
        title,
        message,
        type,
        read: false,
        createdAt: new Date().toISOString()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'notifications');
    }
  };

  const markNotificationAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  const clearAllNotifications = async () => {
    try {
      const unread = notifications.filter(n => !n.read);
      await Promise.all(unread.map(n => updateDoc(doc(db, 'notifications', n.id), { read: true })));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  };

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        // Sync Profile
        const profileRef = doc(db, 'users', firebaseUser.uid);
        try {
          const profileSnap = await getDoc(profileRef);
          if (profileSnap.exists()) {
            setProfile(profileSnap.data() as UserProfile);
          } else {
            // Create default profile
            const newProfile: UserProfile = {
              uid: firebaseUser.uid,
              displayName: firebaseUser.displayName || 'Utilisateur',
              email: firebaseUser.email || '',
              role: firebaseUser.email === 'hachim32mohamed18@gmail.com' ? 'admin' : 'user',
              createdAt: new Date().toISOString(),
            };
            await setDoc(profileRef, newProfile);
            setProfile(newProfile);
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
        }
      } else {
        setUser(null);
        setProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Data Listeners
  useEffect(() => {
    if (!user) return;

    const unsubResources = onSnapshot(collection(db, 'resources'), (snap) => {
      setResources(snap.docs.map(d => ({ id: d.id, ...d.data() } as Resource)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'resources'));

    const unsubBookings = onSnapshot(collection(db, 'bookings'), (snap) => {
      setBookings(snap.docs.map(d => ({ id: d.id, ...d.data() } as Booking)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'bookings'));

    const unsubNotifications = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', user.uid)), 
      (snap) => {
        setNotifications(snap.docs.map(d => ({ id: d.id, ...d.data() } as Notification))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      }, 
      (err) => {
        // Ignore permission errors on logout
        if (err.code === 'permission-denied' && !auth.currentUser) return;
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      }
    );

    let unsubUsers: (() => void) | undefined;
    if (profile?.role === 'admin') {
      unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
        setUsers(snap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile)));
      }, (err) => handleFirestoreError(err, OperationType.LIST, 'users'));
    }

    return () => {
      unsubResources();
      unsubBookings();
      unsubNotifications();
      if (unsubUsers) unsubUsers();
    };
  }, [user, profile]);

  // Automatic cleanup for Sunday bookings
  useEffect(() => {
    if (bookings.length === 0) return;
    
    const cleanupSundays = async () => {
      const sundayBookings = bookings.filter(b => {
        try {
          const date = parseISO(b.startAt);
          return date.getDay() === 0;
        } catch (e) {
          return false;
        }
      });

      for (const booking of sundayBookings) {
        try {
          // We delete them as requested "supprimé automatique"
          await deleteDoc(doc(db, 'bookings', booking.id));
          console.log(`Auto-deleted Sunday booking: ${booking.id}`);
        } catch (err) {
          console.error(`Failed to auto-delete Sunday booking ${booking.id}`, err);
        }
      }
    };

    cleanupSundays();
  }, [bookings]);

  const handleLogin = async () => {
    if (loginLoading) return;
    setLoginLoading(true);
    setLoginError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      console.error('Login failed', error);
      if (error.code === 'auth/cancelled-popup-request') {
        setLoginError("La fenêtre de connexion a été fermée. Veuillez réessayer.");
      } else if (error.code === 'auth/popup-blocked') {
        setLoginError("Le popup de connexion a été bloqué par votre navigateur. Veuillez l'autoriser.");
      } else {
        setLoginError("Une erreur est survenue lors de la connexion. Veuillez réessayer.");
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => signOut(auth);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500 font-medium">Chargement de Ge-IT...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 relative overflow-hidden">
        {/* Decorative background elements */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none opacity-5">
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-indigo-600 rounded-full blur-3xl" />
          <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-indigo-600 rounded-full blur-3xl" />
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="max-w-xl w-full text-center relative z-10"
        >
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="w-24 h-24 bg-indigo-600 rounded-[2rem] flex items-center justify-center mx-auto mb-10 shadow-2xl shadow-indigo-200 rotate-3"
          >
            <CalendarIcon className="text-white" size={48} />
          </motion.div>
          
          <h1 className="text-4xl md:text-5xl font-black text-gray-900 mb-6 tracking-tight">
            Bienvenue sur <span className="text-indigo-600">Ge-IT</span>
          </h1>
          
          <p className="text-lg md:text-xl text-gray-600 mb-12 leading-relaxed max-w-lg mx-auto">
            La plateforme moderne pour gérer vos salles et matériels en toute simplicité. 
            Connectez-vous pour commencer à planifier vos activités.
          </p>
          
          <div className="space-y-4">
            <Button 
              size="lg" 
              className="w-full py-5 text-lg shadow-xl shadow-indigo-100 bg-indigo-600 hover:bg-indigo-700 transition-all transform hover:-translate-y-1" 
              onClick={handleLogin}
              disabled={loginLoading}
            >
              {loginLoading ? (
                <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin mr-3" />
              ) : (
                <img src="https://www.google.com/favicon.ico" className="w-6 h-6 mr-3" alt="Google" />
              )}
              {loginLoading ? 'Connexion en cours...' : 'Se connecter avec Google'}
            </Button>

            {loginError && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-sm"
              >
                <AlertCircle size={18} />
                <p>{loginError}</p>
              </motion.div>
            )}
            
            <p className="text-sm text-gray-400 font-medium">
              Accès sécurisé via votre compte professionnel ou personnel
            </p>
          </div>
          
          <div className="mt-20 grid grid-cols-3 gap-8 border-t border-gray-100 pt-12">
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">100%</p>
              <p className="text-xs text-gray-400 uppercase tracking-widest font-bold mt-1">Fiable</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">24/7</p>
              <p className="text-xs text-gray-400 uppercase tracking-widest font-bold mt-1">Disponible</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-900">Simple</p>
              <p className="text-xs text-gray-400 uppercase tracking-widest font-bold mt-1">Intuitif</p>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500 font-medium">Chargement de votre profil...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-md shadow-indigo-100">
            <CalendarIcon className="text-white" size={16} />
          </div>
          <span className="text-lg font-bold text-gray-900 tracking-tight">Ge-IT</span>
        </div>
        <button 
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 hover:bg-gray-50 rounded-xl transition-colors"
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 w-72 bg-white border-r border-gray-100 flex flex-col z-50 transition-transform duration-300 lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen",
        mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-8 hidden lg:flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-100">
            <CalendarIcon className="text-white" size={20} />
          </div>
          <span className="text-xl font-bold text-gray-900 tracking-tight">Ge-IT</span>
        </div>

        <nav className="flex-1 px-4 py-6 lg:py-0 space-y-2">
          <SidebarItem 
            active={activeTab === 'dashboard'} 
            icon={<LayoutDashboard size={20} />} 
            label="Tableau de bord" 
            onClick={() => { setActiveTab('dashboard'); setMobileMenuOpen(false); }} 
          />
          <SidebarItem 
            active={activeTab === 'calendar'} 
            icon={<CalendarIcon size={20} />} 
            label="Calendrier" 
            onClick={() => { setActiveTab('calendar'); setMobileMenuOpen(false); }} 
          />
          <SidebarItem 
            active={activeTab === 'resources'} 
            icon={<Package size={20} />} 
            label="Ressources" 
            onClick={() => { setActiveTab('resources'); setMobileMenuOpen(false); }} 
          />
          <SidebarItem 
            active={activeTab === 'profile'} 
            icon={<User size={20} />} 
            label="Mon Profil" 
            onClick={() => { setActiveTab('profile'); setMobileMenuOpen(false); }} 
          />
          {(profile?.role === 'admin' || profile?.role === 'validator') && (
            <SidebarItem 
              active={activeTab === 'admin'} 
              icon={<ShieldCheck size={20} />} 
              label="Administration" 
              onClick={() => { setActiveTab('admin'); setMobileMenuOpen(false); }} 
            />
          )}
        </nav>

        <div className="p-6 mt-auto border-t border-gray-50">
          <div className="flex items-center gap-3 mb-6 p-2 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer">
            <img src={user.photoURL || ''} className="w-10 h-10 rounded-full border-2 border-white shadow-sm" alt="Avatar" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-gray-900 truncate">{profile?.displayName}</p>
              <p className="text-xs text-gray-500 truncate capitalize">{profile?.role}</p>
            </div>
          </div>
          <Button variant="ghost" className="w-full justify-start text-red-600 hover:bg-red-50 hover:text-red-700" onClick={handleLogout}>
            <LogOut size={18} />
            Déconnexion
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 lg:p-10 overflow-y-auto">
        <div className="flex justify-end mb-6">
          <NotificationCenter 
            notifications={notifications} 
            onMarkAsRead={markNotificationAsRead} 
            onClearAll={clearAllNotifications} 
          />
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'dashboard' && <Dashboard profile={profile!} resources={resources} bookings={bookings} onSendNotification={sendNotification} />}
            {activeTab === 'calendar' && <CalendarView bookings={bookings} resources={resources} profile={profile!} onSendNotification={sendNotification} />}
            {activeTab === 'resources' && <ResourceCatalog resources={resources} profile={profile!} bookings={bookings} onSendNotification={sendNotification} />}
            {activeTab === 'profile' && <ProfileView profile={profile!} />}
            {activeTab === 'admin' && <AdminPanel resources={resources} bookings={bookings} users={users} profile={profile!} onSendNotification={sendNotification} />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

function SidebarItem({ active, icon, label, onClick }: { active: boolean, icon: React.ReactNode, label: string, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        'w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all',
        active 
          ? 'bg-indigo-50 text-indigo-700 shadow-sm shadow-indigo-50/50' 
          : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
      )}
    >
      {icon}
      {label}
    </button>
  );
}

// --- Notification Center ---

function NotificationCenter({ notifications, onMarkAsRead, onClearAll }: { notifications: Notification[], onMarkAsRead: (id: string) => void, onClearAll: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-3 bg-white rounded-2xl border border-gray-100 shadow-sm hover:bg-gray-50 transition-all group"
      >
        <motion.div
          animate={unreadCount > 0 ? {
            rotate: [0, -10, 10, -10, 10, 0],
          } : {}}
          transition={{ repeat: Infinity, duration: 2, repeatDelay: 3 }}
        >
          <Bell className={cn("text-gray-500 group-hover:text-indigo-600 transition-colors", unreadCount > 0 && "text-indigo-600")} size={22} />
        </motion.div>
        {unreadCount > 0 && (
          <span className="absolute top-2 right-2 w-5 h-5 bg-red-500 text-white text-[10px] font-bold flex items-center justify-center rounded-full border-2 border-white shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute right-0 mt-3 w-80 md:w-96 bg-white rounded-3xl shadow-2xl border border-gray-100 z-50 overflow-hidden"
          >
            <div className="p-5 border-b border-gray-50 flex items-center justify-between bg-gray-50/50">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                Notifications
                {unreadCount > 0 && <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">{unreadCount} nouvelles</span>}
              </h3>
              {unreadCount > 0 && (
                <button 
                  onClick={onClearAll}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-700 transition-colors"
                >
                  Tout marquer comme lu
                </button>
              )}
            </div>

            <div className="max-h-[400px] overflow-y-auto">
              {notifications.length > 0 ? (
                <div className="divide-y divide-gray-50">
                  {notifications.map((notification) => (
                    <div 
                      key={notification.id} 
                      className={cn(
                        "p-5 hover:bg-gray-50 transition-colors cursor-pointer relative group",
                        !notification.read && "bg-indigo-50/30"
                      )}
                      onClick={() => {
                        if (!notification.read) onMarkAsRead(notification.id);
                      }}
                    >
                      <div className="flex gap-4">
                        <div className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm",
                          notification.type === 'success' ? "bg-emerald-50 text-emerald-600" :
                          notification.type === 'error' ? "bg-red-50 text-red-600" :
                          notification.type === 'warning' ? "bg-amber-50 text-amber-600" :
                          "bg-indigo-50 text-indigo-600"
                        )}>
                          {notification.type === 'success' ? <Check size={20} /> :
                           notification.type === 'error' ? <X size={20} /> :
                           notification.type === 'warning' ? <AlertCircle size={20} /> :
                           <Info size={20} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={cn("text-sm font-bold text-gray-900 mb-0.5", !notification.read && "pr-4")}>
                            {notification.title}
                          </p>
                          <p className="text-sm text-gray-600 leading-relaxed mb-2">
                            {notification.message}
                          </p>
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                            {format(parseISO(notification.createdAt), 'dd MMM, HH:mm', { locale: fr })}
                          </p>
                        </div>
                        {!notification.read && (
                          <div className="absolute top-6 right-5 w-2 h-2 bg-indigo-600 rounded-full shadow-sm shadow-indigo-200" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-12 text-center">
                  <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Bell className="text-gray-300" size={32} />
                  </div>
                  <p className="text-gray-500 font-medium">Aucune notification</p>
                  <p className="text-xs text-gray-400 mt-1">Vous êtes à jour !</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Dashboard View ---

function Dashboard({ profile, resources, bookings, onSendNotification }: { 
  profile: UserProfile, 
  resources: Resource[], 
  bookings: Booking[],
  onSendNotification: (userId: string, title: string, message: string, type: NotificationType) => Promise<void>
}) {
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const handleCancelBooking = async (id: string) => {
    try {
      await updateDoc(doc(db, 'bookings', id), { status: 'cancelled' });
      setCancellingId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bookings/${id}`);
    }
  };

  const stats = useMemo(() => {
    const now = new Date();
    const activeBookings = bookings.filter(b => b.status === 'confirmed' && isAfter(parseISO(b.endAt), now));
    const pendingBookings = bookings.filter(b => b.status === 'pending');
    const availableResources = resources.filter(r => r.status === 'available');
    
    return {
      active: activeBookings.length,
      pending: pendingBookings.length,
      available: availableResources.length,
      total: resources.length
    };
  }, [bookings, resources]);

  const chartData = useMemo(() => {
    const last7Days = Array.from({ length: 7 }).map((_, i) => {
      const date = format(addDays(new Date(), -i), 'yyyy-MM-dd');
      const count = bookings.filter(b => b.createdAt.startsWith(date)).length;
      return { name: format(addDays(new Date(), -i), 'EEE', { locale: fr }), count };
    }).reverse();
    return last7Days;
  }, [bookings]);

  const userBookings = bookings
    .filter(b => b.userId === profile.uid)
    .sort((a, b) => parseISO(b.startAt).getTime() - parseISO(a.startAt).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-6 md:space-y-8">
      <header>
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 tracking-tight">Bonjour, {profile.displayName} 👋</h1>
        <p className="text-gray-500 mt-1">Voici un aperçu de l'activité de Ge-IT aujourd'hui.</p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <StatCard label="Réservations actives" value={stats.active} icon={<Check className="text-emerald-600" />} color="emerald" />
        <StatCard label="En attente" value={stats.pending} icon={<Clock className="text-amber-600" />} color="amber" />
        <StatCard label="Ressources libres" value={stats.available} icon={<Package className="text-indigo-600" />} color="indigo" />
        <StatCard label="Taux d'occupation" value={`${Math.round((stats.active / (stats.total || 1)) * 100)}%`} icon={<LayoutDashboard className="text-sky-600" />} color="sky" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        <Card className="lg:col-span-2 p-4 md:p-8">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Activité des 7 derniers jours</h3>
          <div className="h-64 md:h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                <Tooltip 
                  cursor={{ fill: '#f9fafb' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 md:p-8">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Vos dernières réservations</h3>
          <div className="space-y-4">
            {userBookings.length > 0 ? userBookings.map(booking => (
              <div key={booking.id} className="flex items-center justify-between p-4 rounded-xl bg-gray-50 border border-gray-100">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900 truncate">
                    {resources.find(r => r.id === booking.resourceId)?.name || 'Ressource inconnue'}
                  </p>
                  <p className="text-xs text-gray-500">
                    {format(parseISO(booking.startAt), 'dd MMM, HH:mm', { locale: fr })}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <Badge variant={booking.status === 'confirmed' ? 'success' : booking.status === 'pending' ? 'warning' : booking.status === 'cancelled' ? 'neutral' : 'error'}>
                    {booking.status === 'confirmed' ? 'Confirmé' : booking.status === 'pending' ? 'En attente' : booking.status === 'cancelled' ? 'Annulé' : 'Refusé'}
                  </Badge>
                  
                  {(booking.status === 'pending' || booking.status === 'confirmed') && (
                    <>
                      {cancellingId === booking.id ? (
                        <div className="flex gap-2">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-red-600 font-bold p-1"
                            onClick={() => handleCancelBooking(booking.id)}
                          >
                            Confirmer
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="p-1"
                            onClick={() => setCancellingId(null)}
                          >
                            <X size={16} />
                          </Button>
                        </div>
                      ) : (
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="text-gray-400 hover:text-red-600 p-1"
                          onClick={() => setCancellingId(booking.id)}
                          title="Annuler la réservation"
                        >
                          <Trash2 size={16} />
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )) : (
              <div className="text-center py-12">
                <History className="mx-auto text-gray-300 mb-3" size={40} />
                <p className="text-gray-400 text-sm">Aucune réservation récente</p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, color }: { label: string, value: string | number, icon: React.ReactNode, color: string }) {
  const bgColors = {
    emerald: 'bg-emerald-50',
    amber: 'bg-amber-50',
    indigo: 'bg-indigo-50',
    sky: 'bg-sky-50',
  };
  return (
    <Card className="p-6 flex items-center gap-5">
      <div className={cn('w-14 h-14 rounded-2xl flex items-center justify-center', bgColors[color as keyof typeof bgColors])}>
        {icon}
      </div>
      <div>
        <p className="text-sm font-medium text-gray-500">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
      </div>
    </Card>
  );
}

// --- Calendar View ---

function CalendarView({ bookings, resources, profile, onSendNotification }: { 
  bookings: Booking[], 
  resources: Resource[], 
  profile: UserProfile,
  onSendNotification: (userId: string, title: string, message: string, type: NotificationType) => Promise<void>
}) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedResource, setSelectedResource] = useState<string | 'all'>('all');
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  const handleCancelBooking = async (id: string) => {
    try {
      await updateDoc(doc(db, 'bookings', id), { status: 'cancelled' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bookings/${id}`);
    }
  };

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  const filteredBookings = useMemo(() => {
    return bookings.filter(b => 
      (selectedResource === 'all' || b.resourceId === selectedResource) &&
      (b.status === 'confirmed' || b.status === 'pending' || b.status === 'cancelled')
    );
  }, [bookings, selectedResource]);

  return (
    <div className="space-y-6 md:space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 tracking-tight">Calendrier</h1>
          <p className="text-gray-500 mt-1">Consultez les disponibilités et planifiez vos réservations.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <select 
            className="bg-white border border-gray-200 rounded-xl px-4 py-2 text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
            value={selectedResource}
            onChange={(e) => setSelectedResource(e.target.value)}
          >
            <option value="all">Toutes les ressources</option>
            {resources.map(r => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <Button onClick={() => setShowBookingModal(true)}>
            <Plus size={18} />
            Nouvelle réservation
          </Button>
        </div>
      </header>

      <Card className="p-4 md:p-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
          <h2 className="text-xl font-bold text-gray-900 capitalize">
            {format(currentDate, 'MMMM yyyy', { locale: fr })}
          </h2>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCurrentDate(subMonths(currentDate, 1))}>
              <ChevronLeft size={18} />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCurrentDate(new Date())}>
              Aujourd'hui
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCurrentDate(addMonths(currentDate, 1))}>
              <ChevronRight size={18} />
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="min-w-[800px] grid grid-cols-7 gap-px bg-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
            {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(day => (
              <div key={day} className="bg-gray-50 py-3 text-center text-xs font-bold text-gray-400 uppercase tracking-wider">
                {day}
              </div>
            ))}
            {calendarDays.map((day, i) => {
              const dayBookings = filteredBookings.filter(b => isSameDay(parseISO(b.startAt), day));
              const isCurrentMonth = isSameDay(startOfMonth(day), monthStart);
              const isToday = isSameDay(day, new Date());

              return (
                <div 
                  key={i} 
                  className={cn(
                    'min-h-[140px] bg-white p-3 transition-colors hover:bg-gray-50/50',
                    !isCurrentMonth && 'bg-gray-50/30 text-gray-300'
                  )}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className={cn(
                      'text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full',
                      isToday ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200' : 'text-gray-700'
                    )}>
                      {format(day, 'd')}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {dayBookings.slice(0, 3).map(booking => (
                      <div 
                        key={booking.id} 
                        className={cn(
                          'text-[10px] px-2 py-1.5 rounded-md font-bold border shadow-sm',
                          booking.status === 'confirmed' 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                            : booking.status === 'pending'
                            ? 'bg-amber-50 text-amber-700 border-amber-100'
                            : 'bg-gray-50 text-gray-400 border-gray-100 line-through'
                        )}
                      >
                        <div className="flex justify-between items-center mb-0.5">
                          <span>{format(parseISO(booking.startAt), 'HH:mm')} - {format(parseISO(booking.endAt), 'HH:mm')}</span>
                        </div>
                        <div className="truncate text-gray-900">{resources.find(r => r.id === booking.resourceId)?.name}</div>
                        <div className="truncate text-[9px] font-medium opacity-70 italic">{booking.purpose}</div>
                      </div>
                    ))}
                    {dayBookings.length > 3 && (
                      <button 
                        onClick={() => setSelectedDay(day)}
                        className="w-full text-left text-[10px] text-indigo-600 hover:text-indigo-700 font-bold pl-2 py-1 hover:bg-indigo-50 rounded-md transition-colors"
                      >
                        + {dayBookings.length - 3} autres...
                      </button>
                    )}
                    {dayBookings.length > 0 && dayBookings.length <= 3 && (
                      <button 
                        onClick={() => setSelectedDay(day)}
                        className="w-full text-left text-[9px] text-gray-400 hover:text-indigo-600 font-medium pl-2 py-0.5 transition-colors"
                      >
                        Voir détails
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {selectedDay && (
        <DayBookingsModal 
          day={selectedDay} 
          bookings={filteredBookings.filter(b => isSameDay(parseISO(b.startAt), selectedDay))} 
          resources={resources}
          profile={profile}
          onCancel={handleCancelBooking}
          onClose={() => setSelectedDay(null)} 
        />
      )}

      {showBookingModal && (
        <BookingModal 
          onClose={() => setShowBookingModal(false)} 
          resources={resources} 
          profile={profile} 
          bookings={bookings}
          onSendNotification={onSendNotification}
        />
      )}
    </div>
  );
}

function DayBookingsModal({ day, bookings, resources, profile, onCancel, onClose }: { day: Date, bookings: Booking[], resources: Resource[], profile: UserProfile, onCancel: (id: string) => Promise<void>, onClose: () => void }) {
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden"
      >
        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
          <div>
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Réservations du jour</h2>
            <p className="text-sm text-gray-500 font-medium">{format(day, 'EEEE d MMMM yyyy', { locale: fr })}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X size={24} className="text-gray-400" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
          {bookings.length === 0 ? (
            <div className="text-center py-12">
              <History className="mx-auto text-gray-300 mb-3" size={40} />
              <p className="text-gray-400 font-medium">Aucune réservation pour ce jour</p>
            </div>
          ) : (
            bookings.sort((a, b) => parseISO(a.startAt).getTime() - parseISO(b.startAt).getTime()).map(booking => (
              <div key={booking.id} className="p-4 rounded-2xl border border-gray-100 bg-white shadow-sm hover:border-indigo-100 transition-colors">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-indigo-600" />
                    <span className="text-sm font-bold text-gray-900">
                      {format(parseISO(booking.startAt), 'HH:mm')} - {format(parseISO(booking.endAt), 'HH:mm')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={booking.status === 'confirmed' ? 'success' : booking.status === 'pending' ? 'warning' : 'neutral'}>
                      {booking.status === 'confirmed' ? 'Confirmé' : booking.status === 'pending' ? 'En attente' : 'Annulé'}
                    </Badge>
                    
                    {booking.userId === profile.uid && (booking.status === 'pending' || booking.status === 'confirmed') && (
                      <>
                        {cancellingId === booking.id ? (
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" className="text-red-600 p-1 text-[10px]" onClick={() => { onCancel(booking.id); setCancellingId(null); }}>OK</Button>
                            <Button variant="ghost" size="sm" className="p-1 text-[10px]" onClick={() => setCancellingId(null)}>X</Button>
                          </div>
                        ) : (
                          <button 
                            onClick={() => setCancellingId(booking.id)}
                            className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                            title="Annuler"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center">
                    <Package size={16} className="text-indigo-600" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">{resources.find(r => r.id === booking.resourceId)?.name}</p>
                    <p className="text-xs text-gray-500">{booking.userDisplayName}</p>
                  </div>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl">
                  <p className="text-xs text-gray-400 font-black uppercase tracking-widest mb-1">Motif</p>
                  <p className="text-sm text-gray-700 font-medium leading-relaxed">{booking.purpose}</p>
                </div>
              </div>
            ))
          )}
        </div>
        
        <div className="p-6 bg-gray-50 border-t border-gray-100">
          <Button className="w-full" onClick={onClose}>Fermer</Button>
        </div>
      </motion.div>
    </div>
  );
}

function BookingModal({ onClose, resources, profile, bookings, initialResourceId, onSendNotification }: { 
  onClose: () => void, 
  resources: Resource[], 
  profile: UserProfile, 
  bookings: Booking[], 
  initialResourceId?: string,
  onSendNotification: (userId: string, title: string, message: string, type: NotificationType) => Promise<void>
}) {
  const [step, setStep] = useState(initialResourceId ? 2 : 1);
  const [formData, setFormData] = useState({
    resourceId: initialResourceId || '',
    date: format(new Date(), 'yyyy-MM-dd'),
    startTime: '09:00',
    endTime: '10:00',
    purpose: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedResource = resources.find(r => r.id === formData.resourceId);

  const checkConflicts = () => {
    const dateObj = parseISO(formData.date);
    if (dateObj.getDay() === 0) return "Les réservations ne sont pas autorisées le dimanche.";

    const start = parseISO(`${formData.date}T${formData.startTime}`);
    const end = parseISO(`${formData.date}T${formData.endTime}`);

    if (isBefore(end, start)) return "L'heure de fin doit être après l'heure de début.";
    if (isBefore(start, new Date())) return "Vous ne pouvez pas réserver dans le passé.";

    const conflicts = bookings.filter(b => 
      b.resourceId === formData.resourceId &&
      (b.status === 'confirmed' || b.status === 'pending') &&
      (
        (isBefore(parseISO(b.startAt), end) && isAfter(parseISO(b.endAt), start))
      )
    );

    return conflicts.length > 0 ? "Ce créneau est déjà réservé pour cette ressource." : null;
  };

  const handleSubmit = async () => {
    const conflictError = checkConflicts();
    if (conflictError) {
      setError(conflictError);
      return;
    }

    setIsSubmitting(true);
    try {
      const startAt = new Date(`${formData.date}T${formData.startTime}`).toISOString();
      const endAt = new Date(`${formData.date}T${formData.endTime}`).toISOString();
      
      const newBooking: Omit<Booking, 'id'> = {
        resourceId: formData.resourceId,
        userId: profile.uid,
        userDisplayName: profile.displayName,
        startAt,
        endAt,
        status: 'pending',
        purpose: formData.purpose,
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'bookings'), newBooking);
      
      const resource = resources.find(r => r.id === formData.resourceId);
      await onSendNotification(
        profile.uid,
        'Demande de réservation envoyée',
        `Votre demande pour "${resource?.name || 'Ressource'}" le ${format(parseISO(startAt), 'dd/MM/yyyy')} est en attente de validation.`,
        'info'
      );
      
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'bookings');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden"
      >
        <div className="p-8 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Nouvelle réservation</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X size={24} className="text-gray-400" />
          </button>
        </div>

        <div className="p-6 md:p-8 space-y-6 max-h-[70vh] md:max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-center gap-3 text-red-700 text-sm">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          {step === 1 ? (
            <div className="space-y-4">
              <label className="block text-sm font-bold text-gray-700">Choisir une ressource</label>
              <div className="grid grid-cols-1 gap-3 max-h-60 overflow-y-auto p-1">
                {resources.filter(r => r.status === 'available').map(r => (
                  <button
                    key={r.id}
                    onClick={() => setFormData({ ...formData, resourceId: r.id })}
                    className={cn(
                      'flex items-center justify-between p-4 rounded-2xl border transition-all text-left',
                      formData.resourceId === r.id 
                        ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-100' 
                        : 'border-gray-100 hover:border-indigo-200'
                    )}
                  >
                    <div>
                      <p className="font-bold text-gray-900">{r.name}</p>
                      <p className="text-xs text-gray-500 capitalize">{r.type} • {r.capacity ? `${r.capacity} pers.` : 'Matériel'}</p>
                    </div>
                    {formData.resourceId === r.id && <Check size={20} className="text-indigo-600" />}
                  </button>
                ))}
              </div>
              <Button 
                className="w-full mt-4" 
                disabled={!formData.resourceId} 
                onClick={() => setStep(2)}
              >
                Suivant
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-100">
                <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
                  <Package size={20} className="text-indigo-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">Ressource sélectionnée</p>
                  <p className="text-sm font-bold text-gray-900">{selectedResource?.name}</p>
                </div>
                <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setStep(1)}>Modifier</Button>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Date</label>
                  <input 
                    type="date" 
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Début</label>
                    <input 
                      type="time" 
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                      value={formData.startTime}
                      onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Fin</label>
                    <input 
                      type="time" 
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                      value={formData.endTime}
                      onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Motif / Description</label>
                  <textarea 
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                    rows={3}
                    placeholder="Ex: Réunion d'équipe, Shooting photo..."
                    value={formData.purpose}
                    onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <Button variant="outline" className="flex-1" onClick={() => setStep(1)}>Retour</Button>
                <Button 
                  className="flex-[2]" 
                  disabled={isSubmitting || !formData.purpose} 
                  onClick={handleSubmit}
                >
                  {isSubmitting ? 'Envoi...' : 'Confirmer la demande'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// --- Resource Details Modal ---

function ResourceDetailsModal({ resource, onClose, onBook }: { resource: Resource, onClose: () => void, onBook: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden"
      >
        <div className="relative h-64 sm:h-80">
          <img 
            src={resource.imageUrl || `https://picsum.photos/seed/${encodeURIComponent(resource.name)}/1200/800`} 
            alt={resource.name}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/40 backdrop-blur-md rounded-full text-white transition-colors"
          >
            <X size={20} />
          </button>
          <div className="absolute bottom-4 left-6">
            <Badge variant={resource.status === 'available' ? 'success' : resource.status === 'maintenance' ? 'warning' : 'error'}>
              {resource.status}
            </Badge>
          </div>
        </div>

        <div className="p-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md uppercase tracking-wider mb-2 inline-block">
                {resource.type === 'room' ? 'Salle' : 'Équipement'}
              </span>
              <h2 className="text-3xl font-bold text-gray-900">{resource.name}</h2>
            </div>
            {resource.type === 'room' && (
              <div className="flex items-center gap-2 text-gray-500 bg-gray-50 px-4 py-2 rounded-2xl">
                <Users size={20} className="text-indigo-500" />
                <span className="font-bold">{resource.capacity} places</span>
              </div>
            )}
          </div>

          <div className="prose prose-indigo max-w-none mb-8">
            <p className="text-gray-600 leading-relaxed text-lg">
              {resource.description}
            </p>
          </div>

          <div className="flex gap-4">
            <Button variant="outline" className="flex-1" onClick={onClose}>Fermer</Button>
            <Button 
              className="flex-[2]" 
              onClick={onBook}
              disabled={resource.status !== 'available'}
            >
              Réserver maintenant
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// --- Resource Catalog ---

function ResourceCatalog({ resources, profile, bookings, onSendNotification }: { 
  resources: Resource[], 
  profile: UserProfile, 
  bookings: Booking[],
  onSendNotification: (userId: string, title: string, message: string, type: NotificationType) => Promise<void>
}) {
  const [filter, setFilter] = useState<'all' | 'room' | 'equipment'>('all');
  const [search, setSearch] = useState('');
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);
  const [preSelectedResourceId, setPreSelectedResourceId] = useState<string | null>(null);

  const filtered = resources.filter(r => 
    (filter === 'all' || r.type === filter) &&
    (r.name.toLowerCase().includes(search.toLowerCase()) || r.description.toLowerCase().includes(search.toLowerCase()))
  );

  const handleBook = (id: string) => {
    setPreSelectedResourceId(id);
    setShowBookingModal(true);
    setShowDetailsModal(false);
  };

  const handleShowDetails = (resource: Resource) => {
    setSelectedResource(resource);
    setShowDetailsModal(true);
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Catalogue des ressources</h1>
          <p className="text-gray-500 mt-1">Explorez nos salles et équipements disponibles.</p>
        </div>
      </header>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input 
            type="text" 
            placeholder="Rechercher une ressource..." 
            className="w-full pl-12 pr-4 py-3 rounded-2xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex bg-white p-1 rounded-2xl border border-gray-100 shadow-sm">
          {(['all', 'room', 'equipment'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'px-6 py-2 rounded-xl text-sm font-bold transition-all capitalize',
                filter === f ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100' : 'text-gray-500 hover:text-gray-900'
              )}
            >
              {f === 'all' ? 'Tout' : f === 'room' ? 'Salles' : 'Matériel'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filtered.map(resource => (
          <div key={resource.id}>
            <Card className="group hover:shadow-xl hover:shadow-indigo-50 transition-all duration-300">
              <div className="aspect-video bg-gray-100 relative overflow-hidden">
                <img 
                  src={resource.imageUrl || `https://picsum.photos/seed/${encodeURIComponent(resource.name)}/800/450`} 
                  alt={resource.name}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute top-4 right-4">
                  <Badge variant={resource.status === 'available' ? 'success' : resource.status === 'maintenance' ? 'warning' : 'error'}>
                    {resource.status}
                  </Badge>
                </div>
              </div>
              <div className="p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-bold text-gray-900">{resource.name}</h3>
                  <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md uppercase tracking-wider">
                    {resource.type}
                  </span>
                </div>
                <p className="text-gray-500 text-sm mb-6 line-clamp-2 leading-relaxed">
                  {resource.description}
                </p>
                <div className="flex items-center justify-between pt-6 border-t border-gray-50">
                  <div className="flex items-center gap-2 text-gray-400">
                    {resource.type === 'room' ? (
                      <>
                        <Users size={16} />
                        <span className="text-xs font-medium">{resource.capacity} personnes</span>
                      </>
                    ) : (
                      <>
                        <Package size={16} />
                        <span className="text-xs font-medium">Matériel pro</span>
                      </>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => handleShowDetails(resource)}>Détails</Button>
                    <Button 
                      size="sm" 
                      onClick={() => handleBook(resource.id)}
                      disabled={resource.status !== 'available'}
                    >
                      Réserver
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        ))}
      </div>

      {showBookingModal && (
        <BookingModal 
          onClose={() => {
            setShowBookingModal(false);
            setPreSelectedResourceId(null);
          }} 
          resources={resources} 
          profile={profile} 
          bookings={bookings}
          initialResourceId={preSelectedResourceId || undefined}
          onSendNotification={onSendNotification}
        />
      )}

      {showDetailsModal && selectedResource && (
        <ResourceDetailsModal 
          resource={selectedResource} 
          onClose={() => setShowDetailsModal(false)}
          onBook={() => handleBook(selectedResource.id)}
        />
      )}
    </div>
  );
}

// --- Profile View ---

function ProfileView({ profile }: { profile: UserProfile }) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    displayName: profile.displayName || '',
    classLevel: profile.classLevel || '',
    birthDate: profile.birthDate || '',
    userType: profile.userType || 'student',
    bio: profile.bio || '',
    phoneNumber: profile.phoneNumber || '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'users', profile.uid), formData);
      setIsEditing(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Mon Profil</h1>
          <p className="text-gray-500 mt-1">Gérez vos informations personnelles et votre statut.</p>
        </div>
        {!isEditing && (
          <Button onClick={() => setIsEditing(true)}>
            Modifier le profil
          </Button>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Sidebar */}
        <Card className="p-8 flex flex-col items-center text-center h-fit">
          <div className="w-24 h-24 bg-indigo-100 rounded-full flex items-center justify-center mb-4 ring-4 ring-indigo-50">
            <User size={48} className="text-indigo-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900">{profile.displayName}</h2>
          <p className="text-sm text-gray-500 mb-6">{profile.email}</p>
          <Badge variant={profile.role === 'admin' ? 'info' : profile.role === 'validator' ? 'warning' : 'neutral'}>
            {profile.role === 'admin' ? 'Administrateur' : profile.role === 'validator' ? 'Validateur' : 'Utilisateur'}
          </Badge>
          
          <div className="w-full mt-8 pt-8 border-t border-gray-50 space-y-4 text-left">
            <div className="flex items-center gap-3 text-gray-600">
              <GraduationCap size={18} className="text-gray-400" />
              <span className="text-sm font-medium">
                {profile.userType === 'professor' ? 'Professeur' : profile.userType === 'student' ? 'Étudiant' : 'Autre'}
              </span>
            </div>
            {profile.classLevel && (
              <div className="flex items-center gap-3 text-gray-600">
                <Users size={18} className="text-gray-400" />
                <span className="text-sm font-medium">{profile.classLevel}</span>
              </div>
            )}
            {profile.phoneNumber && (
              <div className="flex items-center gap-3 text-gray-600">
                <Phone size={18} className="text-gray-400" />
                <span className="text-sm font-medium">{profile.phoneNumber}</span>
              </div>
            )}
          </div>
        </Card>

        {/* Main Profile Info */}
        <div className="lg:col-span-2 space-y-8">
          {isEditing ? (
            <Card className="p-8">
              <form onSubmit={handleUpdateProfile} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Nom complet</label>
                    <input 
                      required
                      type="text" 
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                      value={formData.displayName}
                      onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Statut</label>
                    <select 
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                      value={formData.userType}
                      onChange={(e) => setFormData({ ...formData, userType: e.target.value as any })}
                    >
                      <option value="student">Étudiant</option>
                      <option value="professor">Professeur</option>
                      <option value="other">Autre</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Niveau / Classe</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                      placeholder="Ex: Master 2, L3 Informatique..."
                      value={formData.classLevel}
                      onChange={(e) => setFormData({ ...formData, classLevel: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Date de naissance</label>
                    <input 
                      type="date" 
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                      value={formData.birthDate}
                      onChange={(e) => setFormData({ ...formData, birthDate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Téléphone</label>
                    <input 
                      type="tel" 
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                      placeholder="06 00 00 00 00"
                      value={formData.phoneNumber}
                      onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Biographie</label>
                  <textarea 
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                    rows={4}
                    placeholder="Parlez-nous un peu de vous..."
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? 'Enregistrement...' : 'Enregistrer les modifications'}
                  </Button>
                  <Button variant="outline" onClick={() => setIsEditing(false)} disabled={isSubmitting}>
                    Annuler
                  </Button>
                </div>
              </form>
            </Card>
          ) : (
            <>
              <Card className="p-8">
                <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                  <FileText size={20} className="text-indigo-600" />
                  À propos
                </h3>
                <p className="text-gray-600 leading-relaxed">
                  {profile.bio || "Aucune biographie renseignée pour le moment."}
                </p>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6">
                  <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4">Informations scolaires</h4>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-500">Niveau</span>
                      <span className="text-sm font-bold text-gray-900">{profile.classLevel || 'Non renseigné'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-500">Statut</span>
                      <span className="text-sm font-bold text-gray-900 capitalize">{profile.userType || 'Étudiant'}</span>
                    </div>
                  </div>
                </Card>
                <Card className="p-6">
                  <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4">Détails personnels</h4>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-500">Date de naissance</span>
                      <span className="text-sm font-bold text-gray-900">
                        {profile.birthDate ? format(parseISO(profile.birthDate), 'dd MMMM yyyy', { locale: fr }) : 'Non renseignée'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-500">Membre depuis</span>
                      <span className="text-sm font-bold text-gray-900">
                        {format(parseISO(profile.createdAt), 'MMMM yyyy', { locale: fr })}
                      </span>
                    </div>
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// --- Admin Panel ---

function AdminPanel({ resources, bookings, users, profile, onSendNotification }: { 
  resources: Resource[], 
  bookings: Booking[], 
  users: UserProfile[], 
  profile: UserProfile,
  onSendNotification: (userId: string, title: string, message: string, type: NotificationType) => Promise<void>
}) {
  const [adminTab, setAdminTab] = useState<'validations' | 'resources' | 'users'>('validations');
  const [showAddResource, setShowAddResource] = useState(false);
  const [editingResource, setEditingResource] = useState<Resource | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const pendingBookings = bookings.filter(b => b.status === 'pending');

  const handleBookingAction = async (id: string, status: BookingStatus) => {
    console.log(`Attempting to ${status} booking ${id}...`);
    try {
      await updateDoc(doc(db, 'bookings', id), { status });
      console.log(`Booking ${id} successfully updated to ${status}`);
      
      // Send notification to the user
      const booking = bookings.find(b => b.id === id);
      if (booking) {
        const resource = resources.find(r => r.id === booking.resourceId);
        const resourceName = resource?.name || 'Ressource';
        
        let title = '';
        let message = '';
        let type: NotificationType = 'info';
        
        if (status === 'confirmed') {
          title = 'Réservation confirmée';
          message = `Votre réservation pour "${resourceName}" le ${format(parseISO(booking.startAt), 'dd/MM/yyyy')} à ${format(parseISO(booking.startAt), 'HH:mm')} a été confirmée.`;
          type = 'success';
        } else if (status === 'rejected') {
          title = 'Réservation refusée';
          message = `Votre réservation pour "${resourceName}" le ${format(parseISO(booking.startAt), 'dd/MM/yyyy')} a été refusée.`;
          type = 'error';
        }
        
        if (title) {
          await onSendNotification(booking.userId, title, message, type);
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bookings/${id}`);
    }
  };

  const handleDeleteResource = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'resources', id));
      setDeletingId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `resources/${id}`);
    }
  };

  const seedResources = async () => {
    setIsSeeding(true);
    const rooms = [
      { name: "Salle 1", img: "classroom" },
      { name: "Salle 2", img: "classroom" },
      { name: "Salle 3", img: "classroom" },
      { name: "Salle 4", img: "classroom" },
      { name: "Salle de prof", img: "office" }
    ];
    const equipment = [
      { name: "Projecteur", img: "projector" },
      { name: "Ordinateur", img: "laptop" },
      { name: "Marqueur", img: "markers" },
      { name: "Speaker", img: "speaker" },
      { name: "Micros", img: "microphone" },
      { name: "Tableau", img: "whiteboard" }
    ];

    try {
      for (const item of rooms) {
        if (!resources.some(r => r.name === item.name)) {
          await addDoc(collection(db, 'resources'), {
            name: item.name,
            type: 'room',
            status: 'available',
            description: `Salle de cours standard`,
            capacity: 30,
            imageUrl: `https://picsum.photos/seed/${item.img}/800/450`,
            createdAt: new Date().toISOString()
          });
        }
      }
      for (const item of equipment) {
        if (!resources.some(r => r.name === item.name)) {
          await addDoc(collection(db, 'resources'), {
            name: item.name,
            type: 'equipment',
            status: 'available',
            description: `Matériel pédagogique`,
            capacity: 1,
            imageUrl: `https://picsum.photos/seed/${item.img}/800/450`,
            createdAt: new Date().toISOString()
          });
        }
      }
      alert("Ressources initialisées avec succès !");
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'resources');
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Administration</h1>
          <p className="text-gray-500 mt-1">Gérez les demandes, les ressources et les utilisateurs.</p>
        </div>
        <div className="flex gap-3">
          {adminTab === 'resources' && (
            <>
              <Button variant="outline" onClick={seedResources} disabled={isSeeding}>
                <History size={18} />
                {isSeeding ? 'Initialisation...' : 'Initialiser les ressources'}
              </Button>
              <Button onClick={() => setShowAddResource(true)}>
                <Plus size={18} />
                Ajouter une ressource
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 mb-8 bg-white p-2 rounded-2xl border border-gray-100 shadow-sm w-fit max-w-full overflow-x-auto">
        <button
          onClick={() => setAdminTab('validations')}
          className={cn(
            'px-4 md:px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 whitespace-nowrap',
            adminTab === 'validations' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-gray-500 hover:text-gray-900'
          )}
        >
          <Clock size={18} />
          Validations
          {pendingBookings.length > 0 && (
            <span className={cn(
              'w-5 h-5 flex items-center justify-center rounded-full text-[10px]',
              adminTab === 'validations' ? 'bg-white text-indigo-600' : 'bg-indigo-600 text-white'
            )}>
              {pendingBookings.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setAdminTab('resources')}
          className={cn(
            'px-4 md:px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 whitespace-nowrap',
            adminTab === 'resources' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-gray-500 hover:text-gray-900'
          )}
        >
          <Package size={18} />
          Ressources
        </button>
        {profile.role === 'admin' && (
          <button
            onClick={() => setAdminTab('users')}
            className={cn(
              'px-4 md:px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 whitespace-nowrap',
              adminTab === 'users' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-gray-500 hover:text-gray-900'
            )}
          >
            <Users size={18} />
            Utilisateurs
          </button>
        )}
      </div>

      {adminTab === 'validations' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Utilisateur</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Ressource</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Période</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Motif</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {pendingBookings.length > 0 ? pendingBookings.map(booking => (
                  <tr key={booking.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-5">
                      <p className="text-sm font-bold text-gray-900">{booking.userDisplayName}</p>
                      <p className="text-xs text-gray-500">{booking.userId.slice(0, 8)}...</p>
                    </td>
                    <td className="px-6 py-5">
                      <p className="text-sm font-medium text-gray-700">
                        {resources.find(r => r.id === booking.resourceId)?.name}
                      </p>
                    </td>
                    <td className="px-6 py-5">
                      <p className="text-sm text-gray-700 font-medium">
                        {format(parseISO(booking.startAt), 'dd/MM/yyyy', { locale: fr })}
                      </p>
                      <p className="text-xs text-gray-500">
                        {format(parseISO(booking.startAt), 'HH:mm')} - {format(parseISO(booking.endAt), 'HH:mm')}
                      </p>
                    </td>
                    <td className="px-6 py-5">
                      <p className="text-sm text-gray-600 italic line-clamp-1">"{booking.purpose}"</p>
                    </td>
                    <td className="px-6 py-5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => handleBookingAction(booking.id, 'rejected')}
                        >
                          <X size={18} />
                        </Button>
                        <Button 
                          variant="secondary" 
                          size="sm" 
                          className="text-emerald-600 hover:bg-emerald-50"
                          onClick={() => handleBookingAction(booking.id, 'confirmed')}
                        >
                          <Check size={18} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center">
                          <Check className="text-gray-300" size={32} />
                        </div>
                        <p className="text-gray-400 font-medium">Aucune demande en attente</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {adminTab === 'resources' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {resources.map(resource => (
            <div key={resource.id}>
              <Card className="p-6">
                <div className="flex items-start justify-between mb-4">
                  {resource.imageUrl ? (
                    <div className="w-16 h-16 rounded-xl overflow-hidden shadow-sm border border-gray-100">
                      <img src={resource.imageUrl} alt={resource.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                  ) : (
                    <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center">
                      <Package className="text-indigo-600" size={24} />
                    </div>
                  )}
                  <Badge variant={resource.status === 'available' ? 'success' : 'warning'}>
                    {resource.status}
                  </Badge>
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-1">{resource.name}</h3>
                <p className="text-sm text-gray-500 mb-6 line-clamp-2">{resource.description}</p>
                <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                  <Button variant="ghost" size="sm" onClick={() => setEditingResource(resource)}>Modifier</Button>
                  {deletingId === resource.id ? (
                    <div className="flex gap-2">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-red-600 hover:bg-red-50 font-bold"
                        onClick={() => handleDeleteResource(resource.id)}
                      >
                        Confirmer
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => setDeletingId(null)}
                      >
                        Annuler
                      </Button>
                    </div>
                  ) : (
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="text-red-600 hover:bg-red-50"
                      onClick={() => setDeletingId(resource.id)}
                    >
                      <Trash2 size={16} className="mr-2" />
                      Supprimer
                    </Button>
                  )}
                </div>
              </Card>
            </div>
          ))}
        </div>
      )}

      {adminTab === 'users' && (
        <Card className="overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Utilisateur</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Email</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Statut</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Rôle</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {users.map(u => (
                <tr key={u.uid} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-6 py-5">
                    <p className="text-sm font-bold text-gray-900">{u.displayName}</p>
                    <p className="text-[10px] text-gray-400">{u.classLevel || 'Niveau non renseigné'}</p>
                  </td>
                  <td className="px-6 py-5">
                    <p className="text-sm text-gray-600">{u.email}</p>
                  </td>
                  <td className="px-6 py-5">
                    <span className="text-xs font-medium text-gray-600 capitalize">{u.userType || 'étudiant'}</span>
                  </td>
                  <td className="px-6 py-5">
                    <Badge variant={u.role === 'admin' ? 'info' : u.role === 'validator' ? 'warning' : 'neutral'}>
                      {u.role}
                    </Badge>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <Button variant="ghost" size="sm" onClick={() => setSelectedUser(u)}>Gérer</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {showAddResource && (
        <AddResourceModal onClose={() => setShowAddResource(false)} />
      )}

      {editingResource && (
        <EditResourceModal resource={editingResource} onClose={() => setEditingResource(null)} />
      )}

      {selectedUser && (
        <ManageUserModal user={selectedUser} onClose={() => setSelectedUser(null)} />
      )}
    </div>
  );
}

function ManageUserModal({ user, onClose }: { user: UserProfile, onClose: () => void }) {
  const [role, setRole] = useState(user.role);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleUpdateRole = async () => {
    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), { role });
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden"
      >
        <div className="p-8 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Gérer l'utilisateur</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X size={24} className="text-gray-400" />
          </button>
        </div>

        <div className="p-8 space-y-6">
          <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-2xl border border-gray-100">
            <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm">
              <User size={24} className="text-indigo-600" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">{user.displayName}</p>
              <p className="text-xs text-gray-500">{user.email}</p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">Rôle de l'utilisateur</label>
            <div className="grid grid-cols-1 gap-3">
              {[
                { id: 'user', label: 'Utilisateur', desc: 'Peut réserver des ressources' },
                { id: 'validator', label: 'Validateur', desc: 'Peut valider les demandes' },
                { id: 'admin', label: 'Administrateur', desc: 'Accès complet au système' }
              ].map((r) => (
                <button
                  key={r.id}
                  onClick={() => setRole(r.id as any)}
                  className={cn(
                    "flex flex-col p-4 rounded-2xl border text-left transition-all",
                    role === r.id ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-100" : "border-gray-100 hover:border-indigo-200"
                  )}
                >
                  <span className="font-bold text-gray-900">{r.label}</span>
                  <span className="text-xs text-gray-500">{r.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <Button variant="outline" className="flex-1" onClick={onClose}>Annuler</Button>
            <Button 
              className="flex-1" 
              disabled={isSubmitting || role === user.role} 
              onClick={handleUpdateRole}
            >
              {isSubmitting ? 'Mise à jour...' : 'Enregistrer'}
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function AddResourceModal({ onClose }: { onClose: () => void }) {
  const [formData, setFormData] = useState({
    name: '',
    type: 'room' as ResourceType,
    capacity: '',
    description: '',
    imageUrl: '',
    status: 'available' as ResourceStatus
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 800000) { // Keep it under 1MB limit (approx 800KB to be safe with base64 overhead)
        alert("L'image est trop volumineuse. Veuillez choisir une image de moins de 800 Ko.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, imageUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const capacityValue = formData.type === 'room' ? parseInt(formData.capacity) : null;
      const newResource: Omit<Resource, 'id'> = {
        ...formData,
        capacity: isNaN(capacityValue as number) ? null : capacityValue,
        createdAt: new Date().toISOString()
      };
      await addDoc(collection(db, 'resources'), newResource);
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'resources');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden"
      >
        <div className="p-8 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Ajouter une ressource</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X size={24} className="text-gray-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6 max-h-[80vh] overflow-y-auto">
          <div className="space-y-4">
            <div className="flex justify-center">
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-48 rounded-2xl border-2 border-dashed border-gray-200 hover:border-indigo-400 transition-colors flex flex-col items-center justify-center bg-gray-50 cursor-pointer overflow-hidden relative group"
              >
                {formData.imageUrl ? (
                  <>
                    <img src={formData.imageUrl} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Camera className="text-white" size={32} />
                    </div>
                  </>
                ) : (
                  <>
                    <Upload className="text-gray-400 mb-2" size={32} />
                    <p className="text-sm font-medium text-gray-500">Cliquez pour ajouter une photo</p>
                    <p className="text-[10px] text-gray-400 mt-1">PNG, JPG jusqu'à 800 Ko</p>
                  </>
                )}
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept="image/*" 
                  onChange={handleFileChange} 
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Nom de la ressource</label>
              <input 
                required
                type="text" 
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="Ex: Salle de conférence A"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Type</label>
                <select 
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as ResourceType })}
                >
                  <option value="room">Salle</option>
                  <option value="equipment">Matériel</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Capacité (si salle)</label>
                <input 
                  disabled={formData.type !== 'room'}
                  type="number" 
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none disabled:bg-gray-50"
                  placeholder="Ex: 10"
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Description</label>
              <textarea 
                required
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                rows={3}
                placeholder="Détails sur la ressource..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Ou URL de l'image (optionnel)</label>
              <input 
                type="url" 
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="https://exemple.com/image.jpg"
                value={formData.imageUrl.startsWith('data:') ? '' : formData.imageUrl}
                onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
              />
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <Button variant="outline" className="flex-1" type="button" onClick={onClose}>Annuler</Button>
            <Button className="flex-[2]" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Création...' : 'Créer la ressource'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

function EditResourceModal({ resource, onClose }: { resource: Resource, onClose: () => void }) {
  const [formData, setFormData] = useState({
    name: resource.name,
    type: resource.type,
    capacity: resource.capacity?.toString() || '',
    description: resource.description,
    imageUrl: resource.imageUrl || '',
    status: resource.status
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 800000) {
        alert("L'image est trop volumineuse. Veuillez choisir une image de moins de 800 Ko.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, imageUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const capacityValue = formData.type === 'room' ? parseInt(formData.capacity) : null;
      const updatedResource = {
        ...formData,
        capacity: isNaN(capacityValue as number) ? null : capacityValue,
      };
      await updateDoc(doc(db, 'resources', resource.id), updatedResource);
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `resources/${resource.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden"
      >
        <div className="p-8 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Modifier la ressource</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X size={24} className="text-gray-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6 max-h-[80vh] overflow-y-auto">
          <div className="space-y-4">
            <div className="flex justify-center">
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-48 rounded-2xl border-2 border-dashed border-gray-200 hover:border-indigo-400 transition-colors flex flex-col items-center justify-center bg-gray-50 cursor-pointer overflow-hidden relative group"
              >
                {formData.imageUrl ? (
                  <>
                    <img src={formData.imageUrl} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Camera className="text-white" size={32} />
                    </div>
                  </>
                ) : (
                  <>
                    <Upload className="text-gray-400 mb-2" size={32} />
                    <p className="text-sm font-medium text-gray-500">Cliquez pour changer la photo</p>
                  </>
                )}
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept="image/*" 
                  onChange={handleFileChange} 
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Nom de la ressource</label>
              <input 
                required
                type="text" 
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Type</label>
                <select 
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as ResourceType })}
                >
                  <option value="room">Salle</option>
                  <option value="equipment">Matériel</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Statut</label>
                <select 
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as ResourceStatus })}
                >
                  <option value="available">Disponible</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="unavailable">Indisponible</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Description</label>
              <textarea 
                required
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                rows={3}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <Button variant="outline" className="flex-1" type="button" onClick={onClose}>Annuler</Button>
            <Button className="flex-[2]" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Mise à jour...' : 'Enregistrer les modifications'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
