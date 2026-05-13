import { useState, useEffect, FormEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  onAuthStateChanged, 
  auth, 
  loginWithGoogle, 
  logout, 
  FirebaseUser,
  db,
  doc,
  collection,
  setDoc,
  isFirebaseConfigured
} from './lib/firebase';
import { 
  PlannerEvent, 
  Plan, 
  UserSettings, 
  subscribeToPlanEvents, 
  subscribeToUserPlans, 
  createEvent, 
  updateEvent, 
  deleteEvent, 
  subscribeToUserSettings,
  saveUserSettings
} from './services/plannerService';
import { exportToCSV, cn } from './lib/utils';
import { requestNotificationPermission, sendNotification } from './services/notificationService';
import CalendarGrid from './components/CalendarGrid';
import { 
  LogOut, 
  Settings, 
  Download, 
  Plus, 
  Calendar as CalendarIcon,
  ChevronDown,
  User as UserIcon,
  Bell,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  accentColor: '#3b82f6', // blue-500
  fontSize: 'sm',
  fontAlignment: 'left',
  hourGrouping: 1
};

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [activePlan, setActivePlan] = useState<Plan | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [events, setEvents] = useState<PlannerEvent[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  
  // Modals state
  const [showEventModal, setShowEventModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<PlannerEvent | null>(null);
  const [newDay, setNewDay] = useState(0);
  const [newHour, setNewHour] = useState(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsLoading(false);
      if (u) {
        requestNotificationPermission();
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) return;

    const unsubSettings = subscribeToUserSettings(user.uid, (s) => {
      if (s) setSettings(s);
    });

    const unsubPlans = subscribeToUserPlans(user.uid, (p) => {
      setPlans(p);
      if (p.length > 0 && !activePlan) {
        setActivePlan(p[0]);
      }
    });

    return () => {
      unsubSettings();
      unsubPlans();
    };
  }, [user]);

  useEffect(() => {
    if (!activePlan) return;
    const unsubEvents = subscribeToPlanEvents(activePlan.id, (e) => {
      setEvents(e);
    });
    return unsubEvents;
  }, [activePlan]);

  const handleAddEvent = (day: number, hour: number) => {
    setNewDay(day);
    setNewHour(hour);
    setEditingEvent(null);
    setShowEventModal(true);
  };

  const handleEditEvent = (event: PlannerEvent) => {
    setEditingEvent(event);
    setShowEventModal(true);
  };

  const handleCreateOrUpdateEvent = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activePlan || !user) return;

    const formData = new FormData(e.currentTarget);
    const title = formData.get('title') as string;
    const duration = parseInt(formData.get('duration') as string);
    const color = formData.get('color') as string;

    const eventData = {
      title,
      dayIndex: editingEvent ? editingEvent.dayIndex : newDay,
      startHour: editingEvent ? editingEvent.startHour : newHour,
      duration,
      color,
      completed: editingEvent ? editingEvent.completed : false,
      createdBy: user.uid
    };

    if (editingEvent) {
      await updateEvent(activePlan.id, editingEvent.id, eventData);
    } else {
      await createEvent(activePlan.id, eventData);
    }

    setShowEventModal(false);
  };

  const handleToggleComplete = async (event: PlannerEvent) => {
    if (!activePlan) return;
    const newStatus = !event.completed;
    await updateEvent(activePlan.id, event.id, { completed: newStatus });
    
    if (newStatus) {
      sendNotification("Goal Completed!", { body: `You finished: ${event.title}` });
    }
  };

  const handleDeleteEvent = async (id: string) => {
    if (!activePlan) return;
    await deleteEvent(activePlan.id, id);
  };

  const handleExport = () => {
    if (activePlan) {
      exportToCSV(events, activePlan.name);
    }
  };

  const handleLogin = async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    setLoginError(null);
    try {
      await loginWithGoogle();
    } catch (error: any) {
      if (error.code !== 'auth/cancelled-popup-request') {
        setLoginError(error.message || "Failed to sign in.");
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }} 
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-xl"
        >
          <div className="flex items-center justify-center mb-8">
            <div className="w-16 h-16 bg-blue-500 rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.3)]">
              <CalendarIcon className="w-8 h-8 text-white" />
            </div>
          </div>
          <h1 className="text-3xl font-bold text-white text-center mb-2">SyncPlan</h1>
          <p className="text-white/40 text-center mb-8">Collaborative weekly planning made simple.</p>
          
          {!isFirebaseConfigured ? (
            <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl mb-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-500 mt-0.5" />
                <div>
                  <h3 className="text-amber-500 font-semibold text-sm">Firebase Setup Pending</h3>
                  <p className="text-amber-500/70 text-xs mt-1">
                    The database is currently provisioning. Please wait a moment for the configuration to sync. 
                    If this persists, ensures you've accepted terms in AI Studio.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {loginError && (
                <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-500 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  {loginError}
                </div>
              )}
              <button 
                onClick={handleLogin}
                disabled={isSigningIn}
                className={cn(
                  "w-full py-3 px-4 bg-white text-black font-semibold rounded-xl flex items-center justify-center gap-3 transition-all",
                  isSigningIn ? "opacity-50 cursor-not-allowed" : "hover:bg-white/90"
                )}
              >
                {isSigningIn ? (
                  <motion.div 
                    animate={{ rotate: 360 }} 
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    className="w-5 h-5 border-2 border-black border-t-transparent rounded-full"
                  />
                ) : (
                  <UserIcon className="w-5 h-5" />
                )}
                {isSigningIn ? "Signing in..." : "Sign in with Google"}
              </button>
            </>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className={cn(
      "min-h-screen bg-[#050505] text-white flex flex-col font-sans",
      settings.theme === 'light' && "bg-white text-black"
    )}>
      {/* Top Bar */}
      <header className="h-16 border-b border-white/10 px-4 md:px-8 flex items-center justify-between bg-black/20 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
              <CalendarIcon className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight hidden sm:inline-block">SyncPlan</span>
          </div>

          <div className="h-6 w-px bg-white/10 hidden sm:block" />

          <div className="relative group">
            <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-white/10 transition-colors">
              <span className="font-medium text-white/80">{activePlan?.name || "No Plan Selected"}</span>
              <ChevronDown className="w-4 h-4 text-white/40" />
            </button>
            {/* Simple Plan Dropdown Mock */}
            <div className="absolute top-full left-0 mt-2 w-48 bg-[#0a0a0a] border border-white/10 rounded-xl shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 p-1">
              {plans.map(p => (
                <button 
                  key={p.id}
                  onClick={() => setActivePlan(p)}
                  className="w-full text-left p-2 rounded-lg hover:bg-white/10 transition-colors text-sm"
                >
                  {p.name}
                </button>
              ))}
              <div className="h-px bg-white/5 my-1" />
              <button className="w-full text-left p-2 rounded-lg hover:bg-white/10 transition-colors text-sm text-blue-400 flex items-center gap-2">
                <Plus className="w-4 h-4" />
                New Plan
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={handleExport}
            className="p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition-all"
            title="Export CSV"
          >
            <Download className="w-5 h-5" />
          </button>
          <button 
            onClick={() => setShowSettingsModal(true)}
            className="p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition-all"
          >
            <Settings className="w-5 h-5" />
          </button>
          <button 
            onClick={logout}
            className="p-2 text-white/60 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-all"
          >
            <LogOut className="w-5 h-5" />
          </button>
          <div className="w-8 h-8 rounded-full overflow-hidden border border-white/20 bg-white/5 ml-2">
            <img src={user.photoURL || ''} alt={user.displayName || ''} className="w-full h-full object-cover" />
          </div>
        </div>
      </header>

      {/* Main Grid */}
      <main className="flex-1 p-4 md:p-8 overflow-hidden">
        <CalendarGrid 
          events={events}
          settings={settings}
          onAddEvent={handleAddEvent}
          onEditEvent={handleEditEvent}
          onToggleComplete={handleToggleComplete}
          onDeleteEvent={handleDeleteEvent}
        />
      </main>

      {/* Event Modal */}
      <AnimatePresence>
        {showEventModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowEventModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-[#0a0a0a] border border-white/10 rounded-2xl p-6 shadow-2xl"
            >
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                {editingEvent ? <Settings className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                {editingEvent ? 'Edit Task' : 'New Task'}
              </h2>
              
              <form onSubmit={handleCreateOrUpdateEvent} className="space-y-4">
                <div>
                  <label className="text-[11px] uppercase tracking-widest text-white/40 font-mono mb-1 block">Title</label>
                  <input 
                    name="title" 
                    defaultValue={editingEvent?.title}
                    required
                    autoFocus
                    placeholder="E.g. Team Standup"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 focus:border-blue-500 outline-none transition-colors"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] uppercase tracking-widest text-white/40 font-mono mb-1 block">Duration (hrs)</label>
                    <input 
                      name="duration" 
                      type="number" 
                      min="1" 
                      max="24"
                      defaultValue={editingEvent?.duration || 1}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 focus:border-blue-500 outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] uppercase tracking-widest text-white/40 font-mono mb-1 block">Color</label>
                    <select 
                      name="color"
                      defaultValue={editingEvent?.color || settings.accentColor}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 focus:border-blue-500 outline-none transition-colors"
                    >
                      <option value="#3b82f6" className="bg-blue-500">Blue</option>
                      <option value="#ef4444" className="bg-red-500">Red</option>
                      <option value="#10b981" className="bg-green-500">Green</option>
                      <option value="#f59e0b" className="bg-amber-500">Amber</option>
                      <option value="#a855f7" className="bg-purple-500">Purple</option>
                      <option value="#ec4899" className="bg-pink-500">Pink</option>
                    </select>
                  </div>
                </div>

                <div className="pt-4 flex gap-3">
                  <button 
                    type="button"
                    onClick={() => setShowEventModal(false)}
                    className="flex-1 py-2.5 px-4 bg-white/5 hover:bg-white/10 rounded-xl transition-all font-medium"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 py-2.5 px-4 bg-blue-500 hover:bg-blue-600 rounded-xl transition-all font-semibold"
                  >
                    {editingEvent ? 'Save Changes' : 'Create Task'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettingsModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettingsModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-[#0a0a0a] border border-white/10 rounded-2xl p-6 shadow-2xl"
            >
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Appearance Settings
              </h2>
              
              <div className="space-y-6">
                <div>
                  <label className="text-[11px] uppercase tracking-widest text-white/40 font-mono mb-2 block">Font Size</label>
                  <div className="flex bg-white/5 rounded-xl p-1 gap-1">
                    {(['xs', 'sm', 'base', 'lg'] as const).map(size => (
                      <button
                        key={size}
                        onClick={() => setSettings(s => ({ ...s, fontSize: size }))}
                        className={cn(
                          "flex-1 py-1 rounded-lg text-xs uppercase transition-all",
                          settings.fontSize === size ? "bg-white/20 text-white" : "text-white/40 hover:text-white/60"
                        )}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] uppercase tracking-widest text-white/40 font-mono mb-2 block">Alignment</label>
                  <div className="flex bg-white/5 rounded-xl p-1 gap-1">
                    {(['left', 'center', 'right'] as const).map(align => (
                      <button
                        key={align}
                        onClick={() => setSettings(s => ({ ...s, fontAlignment: align }))}
                        className={cn(
                          "flex-1 py-1 rounded-lg text-xs uppercase transition-all",
                          settings.fontAlignment === align ? "bg-white/20 text-white" : "text-white/40 hover:text-white/60"
                        )}
                      >
                        {align}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] uppercase tracking-widest text-white/40 font-mono mb-2 block">Hour Grouping</label>
                  <div className="flex bg-white/5 rounded-xl p-1 gap-1">
                    {([1, 2, 3, 4, 6] as const).map(group => (
                      <button
                        key={group}
                        onClick={() => setSettings(s => ({ ...s, hourGrouping: group }))}
                        className={cn(
                          "flex-1 py-1 rounded-lg text-xs transition-all",
                          settings.hourGrouping === group ? "bg-white/20 text-white" : "text-white/40 hover:text-white/60"
                        )}
                      >
                        {group}h
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-4">
                  <button 
                    onClick={async () => {
                      if (user) await saveUserSettings(user.uid, settings);
                      setShowSettingsModal(false);
                    }}
                    className="w-full py-3 bg-blue-500 hover:bg-blue-600 rounded-xl font-semibold transition-all shadow-[0_4px_15px_rgba(59,130,246,0.3)]"
                  >
                    Apply & Save
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      
      {/* Floating Action Button (Mobile) */}
      <button 
        onClick={() => handleAddEvent(new Date().getDay() === 0 ? 6 : new Date().getDay() - 1, new Date().getHours())}
        className="fixed bottom-6 right-6 w-14 h-14 bg-blue-500 rounded-full flex items-center justify-center shadow-lg hover:bg-blue-600 active:scale-95 transition-all md:hidden z-[60]"
      >
        <Plus className="w-6 h-6 text-white" />
      </button>

      {/* Sync Status Banner if disconnected */}
      {!activePlan && plans.length === 0 && user && (
        <div className="fixed bottom-0 left-0 right-0 p-4 z-[70] flex justify-center">
          <motion.div 
            initial={{ y: 100 }}
            animate={{ y: 0 }}
            className="bg-amber-500 text-black px-6 py-3 rounded-full flex items-center gap-3 shadow-xl font-medium"
          >
            <AlertCircle className="w-5 h-5" />
            No active plan detected.
            <button 
              onClick={async () => {
                // Mock Plan Creation for first time
                const planRef = doc(collection(db, 'plans'));
                await setDoc(planRef, {
                  id: planRef.id,
                  name: 'My Central Plan',
                  ownerId: user.uid,
                  collaborators: [],
                  createdAt: new Date().toISOString()
                });
              }}
              className="bg-black text-white px-4 py-1 rounded-full text-sm hover:bg-black/80 transition-colors"
            >
              Create Default Plan
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
