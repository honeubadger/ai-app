import { 
  db, 
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  where, 
  orderBy,
  serverTimestamp 
} from '../lib/firebase';

export interface PlannerEvent {
  id: string;
  title: string;
  dayIndex: number; // 0-6 (Mon-Sun)
  startHour: number; // 0-23
  duration: number;
  color: string;
  completed: boolean;
  createdBy: string;
  createdAt?: any;
}

export interface Plan {
  id: string;
  name: string;
  ownerId: string;
  collaborators: string[];
}

export interface UserSettings {
  theme: 'dark' | 'light';
  accentColor: string;
  fontSize: 'xs' | 'sm' | 'base' | 'lg' | 'xl';
  fontAlignment: 'left' | 'center' | 'right';
  hourGrouping: number;
}

const EVENTS_COLLECTION = 'events';
const PLANS_COLLECTION = 'plans';
const USERS_COLLECTION = 'users';

export const subscribeToPlanEvents = (planId: string, callback: (events: PlannerEvent[]) => void) => {
  const q = query(
    collection(db, PLANS_COLLECTION, planId, EVENTS_COLLECTION),
    orderBy('startHour', 'asc')
  );
  
  return onSnapshot(q, (snapshot) => {
    const events = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as PlannerEvent[];
    callback(events);
  }, (error) => {
    console.error("Error subscribing to events:", error);
    // Return empty list on error to avoid crashing
    callback([]);
  });
};

export const subscribeToUserPlans = (userId: string, callback: (plans: Plan[]) => void) => {
  // Query plans where user is owner or collaborator
  // Note: Firestore doesn't support OR across different fields easily without composite indexes or separate queries
  // But for simple "my plans", we can just query ownerId and separately collaborators array contains
  // For simplicity, we'll just query ownerId first.
  const q = query(collection(db, PLANS_COLLECTION), where('ownerId', '==', userId));
  
  return onSnapshot(q, (snapshot) => {
    const plans = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Plan[];
    callback(plans);
  });
};

export const createEvent = async (planId: string, event: Omit<PlannerEvent, 'id' | 'createdAt'>) => {
  const eventRef = doc(collection(db, PLANS_COLLECTION, planId, EVENTS_COLLECTION));
  await setDoc(eventRef, {
    ...event,
    id: eventRef.id,
    createdAt: serverTimestamp()
  });
};

export const updateEvent = async (planId: string, eventId: string, updates: Partial<PlannerEvent>) => {
  const eventRef = doc(db, PLANS_COLLECTION, planId, EVENTS_COLLECTION, eventId);
  await updateDoc(eventRef, updates);
};

export const deleteEvent = async (planId: string, eventId: string) => {
  await deleteDoc(doc(db, PLANS_COLLECTION, planId, EVENTS_COLLECTION, eventId));
};

export const saveUserSettings = async (userId: string, settings: UserSettings) => {
  const userRef = doc(db, USERS_COLLECTION, userId);
  await setDoc(userRef, { settings }, { merge: true });
};

export const subscribeToUserSettings = (userId: string, callback: (settings: UserSettings | null) => void) => {
  return onSnapshot(doc(db, USERS_COLLECTION, userId), (doc) => {
    if (doc.exists()) {
      callback(doc.data().settings as UserSettings);
    } else {
      callback(null);
    }
  });
};
