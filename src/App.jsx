import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Check, Trophy, Star, User, Home, Calendar, ShoppingBag, Gift, Coins, Settings, Users, AlertCircle, LogIn, LogOut, Loader2, HelpCircle, Smartphone, Share, Menu, Database } from 'lucide-react';

// --- Firebase Imports ---
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged, signInWithCustomToken } from 'firebase/auth';
import { getFirestore, doc, onSnapshot, setDoc, getDoc } from 'firebase/firestore';

// --- CONFIGURATION FIREBASE ---
// Vérifiez que vos codes sont bien ici !
const firebaseConfig = {
  apiKey: "AIzaSyAHdSlajtmngTzKFh3uYbikRF0GB2vEQrU",
  authDomain: "superfamille-3a6dd.firebaseapp.com",
  projectId: "superfamille-3a6dd",
  storageBucket: "superfamille-3a6dd.firebasestorage.app",
  messagingSenderId: "944890714856",
  appId: "1:944890714856:web:9732c62395e61223b3875d",
  measurementId: "G-Y1F4B258FQ"
};

// --- Initialisation Robuste de Firebase ---
let app;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}
const auth = getAuth(app);
const db = getFirestore(app);

const FamilyTasks = () => {
  // --- État Global & Connexion ---
  const [user, setUser] = useState(null);
  const [familyId, setFamilyId] = useState('');
  const [inputFamilyId, setInputFamilyId] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showInstallHelp, setShowInstallHelp] = useState(false); 

  // --- État Application ---
  const [activeTab, setActiveTab] = useState('tasks');
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [redemptions, setRedemptions] = useState([]);

  // --- État Formulaires ---
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPoints, setNewTaskPoints] = useState(10);
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [isPenaltyMode, setIsPenaltyMode] = useState(false);
  const [newRewardTitle, setNewRewardTitle] = useState('');
  const [newRewardCost, setNewRewardCost] = useState(50);
  const [newRewardIcon, setNewRewardIcon] = useState('🎁');
  const [selectedBuyerId, setSelectedBuyerId] = useState('');
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberIcon, setNewMemberIcon] = useState('👶');
  const [newMemberColor, setNewMemberColor] = useState('bg-blue-500');

  // --- AUTHENTIFICATION ---
  useEffect(() => {
    const initAuth = async () => {
      try {
         await signInAnonymously(auth);
      } catch (err) {
        console.error("Auth failed", err);
        alert("Erreur d'authentification : " + err.message);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      const savedFamilyId = localStorage.getItem('super_famille_id');
      if (savedFamilyId && currentUser) {
        setFamilyId(savedFamilyId);
        setIsLoggedIn(true);
      } else {
        setIsLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // --- SYNC DB ---
  useEffect(() => {
    if (!user || !familyId) return;
    setIsLoading(true);

    const docRef = doc(db, 'families', `family_${familyId}`);

    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setMembers(data.members || []);
        setTasks(data.tasks || []);
        setRewards(data.rewards || []);
        setRedemptions(data.redemptions || []);
      } else {
        // Données par défaut pour une nouvelle famille
        const defaultData = {
          members: [
            { id: 1, name: 'Maman', color: 'bg-pink-500', icon: '👩', score: 0 },
            { id: 2, name: 'Papa', color: 'bg-blue-500', icon: '👨', score: 0 }
          ],
          tasks: [],
          rewards: [
            { id: 1, title: 'Soirée Pizza', cost: 100, icon: '🍕' },
            { id: 2, title: '1h de Console', cost: 50, icon: '🎮' }
          ],
          redemptions: []
        };
        // Initialisation affichage
        setMembers(defaultData.members);
        setTasks(defaultData.tasks);
        setRewards(defaultData.rewards);
        setRedemptions(defaultData.redemptions);
      }
      setIsLoading(false);
    }, (error) => {
      console.error("Erreur Sync:", error);
      alert("Erreur de synchronisation (Lecture) : \n" + error.message + "\n\n Vérifiez vos règles Firestore (Mode Test).");
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user, familyId]);

  // --- CALCUL SCORE LIVE ---
  const getMemberScore = (memberId) => {
    const memberTasks = tasks.filter(t => t.assigneeId === memberId && t.completed);
    const taskPoints = memberTasks.reduce((acc, curr) => acc + curr.points, 0);
    const memberRedemptions = redemptions.filter(r => r.memberId === memberId);
    const spentPoints = memberRedemptions.reduce((acc, curr) => acc + curr.cost, 0);
    return taskPoints - spentPoints;
  };
  const membersWithScore = members.map(m => ({...m, score: getMemberScore(m.id)}));

  // --- SAUVEGARDE DB ---
  const saveToDb = async (updates) => {
    if (!familyId) return;
    const docRef = doc(db, 'families', `family_${familyId}`);
    try {
      await setDoc(docRef, updates, { merge: true });
    } catch (e) {
      console.error("Save error", e);
      // ICI : On affiche l'erreur à l'utilisateur pour comprendre le problème
      alert("Erreur d'enregistrement (Écriture) : \n" + e.message + "\n\n Astuce : Avez-vous activé le 'Mode Test' dans Firestore ?");
    }
  };

  // --- ACTIONS ---
  const handleLogin = (e) => {
    e.preventDefault();
    if (!inputFamilyId.trim()) return;
    const cleanId = inputFamilyId.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleanId) return;
    setFamilyId(cleanId);
    localStorage.setItem('super_famille_id', cleanId);
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('super_famille_id');
    setIsLoggedIn(false);
    setFamilyId('');
    setMembers([]);
    setTasks([]);
  };

  const addTask = (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const pointsValue = isPenaltyMode ? -Math.abs(Number(newTaskPoints)) : Math.abs(Number(newTaskPoints));
    const assignee = newTaskAssignee || (members[0]?.id || 0);
    const newTask = {
      id: Date.now(),
      title: newTaskTitle,
      points: pointsValue,
      assigneeId: Number(assignee),
      completed: isPenaltyMode, 
    };
    saveToDb({ tasks: [newTask, ...tasks] });
    setNewTaskTitle('');
  };

  const toggleTask = (taskId) => {
    const newTasks = tasks.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t);
    saveToDb({ tasks: newTasks });
  };

  const deleteTask = (taskId) => {
    saveToDb({ tasks: tasks.filter(t => t.id !== taskId) });
  };

  const addReward = (e) => {
    e.preventDefault();
    if (!newRewardTitle.trim()) return;
    const newReward = { id: Date.now(), title: newRewardTitle, cost: Number(newRewardCost), icon: newRewardIcon };
    saveToDb({ rewards: [...rewards, newReward] });
    setNewRewardTitle('');
  };

  const deleteReward = (id) => saveToDb({ rewards: rewards.filter(r => r.id !== id) });

  const buyReward = (reward) => {
    const buyerId = Number(selectedBuyerId) || members[0]?.id;
    const buyer = membersWithScore.find(m => m.id === buyerId);
    if (!buyer || buyer.score < reward.cost) return alert("Pas assez de points !");
    if (window.confirm(`Acheter "${reward.title}" ?`)) {
      const newRedemption = { id: Date.now(), memberId: buyer.id, rewardTitle: reward.title, cost: reward.cost, timestamp: new Date() };
      saveToDb({ redemptions: [newRedemption, ...redemptions] });
    }
  };

  const addMember = (e) => {
    e.preventDefault();
    if (!newMemberName.trim()) {
      alert("Veuillez entrer un nom !");
      return;
    }
    const newMember = { id: Date.now(), name: newMemberName, color: newMemberColor, icon: newMemberIcon };
    saveToDb({ members: [...members, newMember] });
    setNewMemberName('');
  };

  const deleteMember = (id) => {
    if (window.confirm("Supprimer ?")) saveToDb({ members: members.filter(m => m.id !== id) });
  };

  const updateMember = (id, field, value) => {
    saveToDb({ members: members.map(m => m.id === id ? { ...m, [field]: value } : m) });
  };

  // --- RENDER HELPERS ---
  const sortedMembers = [...membersWithScore].sort((a, b) => b.score - a.score);
  const getAssigneeColor = (id) => members.find(m => m.id === id)?.color || 'bg-gray-400';
  const getAssigneeName = (id) => members.find(m => m.id === id)?.name || 'Inconnu';

  // --- ÉCRAN LOADING ---
  if (isLoading && isLoggedIn) {
    return <div className="min-h-screen bg-indigo-600 flex items-center justify-center text-white"><Loader2 className="animate-spin" size={48} /></div>;
  }

  // --- ÉCRAN LOGIN ---
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full text-center">
          <div className="bg-indigo-100 p-4 rounded-full inline-flex mb-6 text-indigo-600"><Home size={48} /></div>
          <h1 className="text-3xl font-bold text-slate-800 mb-2">Super Famille</h1>
          <p className="text-slate-500 mb-8">Synchronisez vos tâches sur tous vos appareils.</p>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="text-left">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1 ml-1">Code Famille</label>
              <input type="text" value={inputFamilyId} onChange={(e) => setInputFamilyId(e.target.value)} placeholder="Ex: MAISON123" className="w-full p-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-center text-xl font-bold tracking-widest uppercase focus:border-indigo-500 focus:outline-none" />
            </div>
            <button type="submit" className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg transition flex items-center justify-center gap-2"><LogIn size={20} /> Rejoindre</button>
          </form>
        </div>
      </div>
    );
  }

  // --- APPLICATION PRINCIPALE ---
  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 pb-24">
      
      {/* HEADER */}
      <header className="bg-indigo-600 text-white p-6 shadow-lg rounded-b-3xl mb-8">
        <div className="max-w-5xl mx-auto">
          <div className="flex justify-between items-start mb-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-white/20 rounded-full"><Home size={28} /></div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold">Super Famille</h1>
                <div className="flex items-center gap-2 text-indigo-200 text-xs md:text-sm">
                   <span className="bg-indigo-800 px-2 py-0.5 rounded text-white font-mono">{familyId}</span>
                   <button onClick={handleLogout} className="flex items-center gap-1 hover:text-white underline"><LogOut size={12} /> Quitter</button>
                </div>
              </div>
            </div>
            {/* Bouton Aide Installation */}
            <button 
              onClick={() => setShowInstallHelp(true)}
              className="bg-white/20 hover:bg-white/30 p-2 rounded-full text-white transition"
              title="Installer sur téléphone"
            >
              <Smartphone size={24} />
            </button>
          </div>

          <div className="flex justify-center flex-wrap gap-2">
            <div className="bg-indigo-800/50 p-1 rounded-xl flex gap-1">
              <button onClick={() => setActiveTab('tasks')} className={`px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition ${activeTab === 'tasks' ? 'bg-white text-indigo-600' : 'text-indigo-200'}`}><Check size={18} /> Missions</button>
              <button onClick={() => setActiveTab('rewards')} className={`px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition ${activeTab === 'rewards' ? 'bg-white text-indigo-600' : 'text-indigo-200'}`}><ShoppingBag size={18} /> Boutique</button>
              <button onClick={() => setActiveTab('family')} className={`px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition ${activeTab === 'family' ? 'bg-white text-indigo-600' : 'text-indigo-200'}`}><Users size={18} /> Famille</button>
            </div>
          </div>
        </div>
      </header>

      {/* MODAL AIDE INSTALLATION */}
      {showInstallHelp && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setShowInstallHelp(false)}>
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold flex items-center gap-2"><Smartphone className="text-indigo-600" /> Installation</h3>
              <button onClick={() => setShowInstallHelp(false)} className="text-slate-400 hover:text-slate-600"><Plus size={24} className="rotate-45" /></button>
            </div>
            
            <div className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <h4 className="font-bold text-slate-700 mb-2 flex items-center gap-2">🤖 Sur Android (Chrome)</h4>
                <ol className="text-sm text-slate-600 space-y-2 list-decimal list-inside">
                  <li>Appuyez sur les <strong>3 points</strong> <Menu className="inline w-3 h-3" /> en haut à droite.</li>
                  <li>Cherchez <strong>"Ajouter à l'écran d'accueil"</strong> ou "Installer l'application".</li>
                  <li>Validez : l'icône apparaîtra sur votre téléphone !</li>
                </ol>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <h4 className="font-bold text-slate-700 mb-2 flex items-center gap-2">🍎 Sur iPhone (Safari)</h4>
                <ol className="text-sm text-slate-600 space-y-2 list-decimal list-inside">
                  <li>Appuyez sur le bouton <strong>Partager</strong> <Share className="inline w-3 h-3" /> en bas.</li>
                  <li>Faites défiler vers le bas.</li>
                  <li>Touchez <strong>"Sur l'écran d'accueil"</strong>.</li>
                </ol>
              </div>
            </div>
            <button onClick={() => setShowInstallHelp(false)} className="w-full mt-6 py-3 bg-indigo-600 text-white font-bold rounded-xl">J'ai compris !</button>
          </div>
        </div>
      )}

      {/* CONTENU PRINCIPAL */}
      <main className="max-w-5xl mx-auto p-4 space-y-6">
        
        {/* SCORE BOARD */}
        {members.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {sortedMembers.map((member, index) => (
              <div key={member.id} className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center relative">
                {index === 0 && member.score > 0 && <div className="absolute -top-2 -right-2 bg-yellow-400 text-white text-[10px] px-2 py-1 rounded-full font-bold shadow-sm">LEADER 👑</div>}
                <div className={`${member.color} w-12 h-12 rounded-full flex items-center justify-center text-2xl shadow-inner text-white mb-2`}>{member.icon}</div>
                <h3 className="font-bold text-sm text-slate-800">{member.name}</h3>
                <div className={`font-black text-sm mt-1 ${member.score < 0 ? 'text-red-500' : 'text-indigo-600'}`}>{member.score} pts</div>
              </div>
            ))}
          </div>
        )}

        {/* TABS */}
        {activeTab === 'tasks' && (
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-4">
              <div className={`bg-white p-4 rounded-2xl shadow-md border-l-4 ${isPenaltyMode ? 'border-red-500' : 'border-indigo-500'}`}>
                <div className="flex gap-2 mb-3 bg-slate-100 p-1 rounded-lg">
                  <button onClick={() => setIsPenaltyMode(false)} className={`flex-1 py-1.5 text-xs font-bold rounded-md ${!isPenaltyMode ? 'bg-white shadow text-indigo-600' : 'text-slate-400'}`}>MISSION (+)</button>
                  <button onClick={() => setIsPenaltyMode(true)} className={`flex-1 py-1.5 text-xs font-bold rounded-md ${isPenaltyMode ? 'bg-white shadow text-red-500' : 'text-slate-400'}`}>BÊTISE (-)</button>
                </div>
                <form onSubmit={addTask} className="flex flex-col gap-3">
                  <input type="text" placeholder={isPenaltyMode ? "Quelle bêtise ?" : "Quelle mission ?"} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} />
                  <div className="flex gap-2">
                    <select className="flex-1 p-3 bg-slate-50 border border-slate-200 rounded-xl" value={newTaskAssignee} onChange={(e) => setNewTaskAssignee(e.target.value)}>
                      <option value="">Qui ?</option>
                      {members.map(m => (<option key={m.id} value={m.id}>{m.icon} {m.name}</option>))}
                    </select>
                    <input type="number" className={`w-20 p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold ${isPenaltyMode ? 'text-red-500' : 'text-indigo-600'}`} value={newTaskPoints} onChange={(e) => setNewTaskPoints(e.target.value)} />
                  </div>
                  <button type="submit" className={`w-full py-3 font-bold rounded-xl text-white ${isPenaltyMode ? 'bg-red-500' : 'bg-indigo-600'}`}>{isPenaltyMode ? 'SANCTIONNER' : 'AJOUTER'}</button>
                </form>
              </div>

              <div className="space-y-2">
                {tasks.filter(t => !t.completed && t.points > 0).map(task => (
                  <div key={task.id} className="bg-white p-3 rounded-xl shadow-sm border border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <button onClick={() => toggleTask(task.id)} className="w-6 h-6 rounded-full border-2 border-slate-300 hover:bg-green-500 hover:border-green-500" />
                      <div>
                        <div className="font-bold text-slate-800 text-sm">{task.title}</div>
                        <div className="flex gap-2 text-[10px]">
                          <span className={`${getAssigneeColor(task.assigneeId)} text-white px-1.5 py-0.5 rounded`}>{getAssigneeName(task.assigneeId)}</span>
                          <span className="bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded font-bold">{task.points} pts</span>
                        </div>
                      </div>
                    </div>
                    <button onClick={() => deleteTask(task.id)} className="text-slate-300 hover:text-red-400"><Trash2 size={16} /></button>
                  </div>
                ))}
                {tasks.filter(t => !t.completed && t.points > 0).length === 0 && <div className="text-center py-8 text-slate-400 text-sm">Rien à faire... pour l'instant !</div>}
              </div>
            </div>

            <div>
              <h3 className="font-bold text-slate-600 mb-2 text-sm uppercase">Derniers événements</h3>
              <div className="bg-slate-100 rounded-2xl p-3 space-y-2">
                {tasks.filter(t => t.completed).sort((a,b) => b.id - a.id).slice(0, 8).map(task => (
                  <div key={task.id} className={`p-2 rounded-lg flex items-center gap-2 text-xs ${task.points < 0 ? 'bg-red-100 text-red-800' : 'bg-white text-slate-600'}`}>
                    <span className="font-bold">{task.points > 0 ? '+' : ''}{task.points}</span>
                    <span className="truncate flex-1">{task.title}</span>
                    <span className="opacity-50">{getAssigneeName(task.assigneeId)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        
        {/* SIMPLIFICATION POUR LA VUE MOBILE DES AUTRES ONGLETS (Rewards/Family restent similaires mais compacts) */}
        {activeTab === 'rewards' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
             {/* Ajout rapide */}
             <div className="bg-white p-4 rounded-2xl border border-slate-200">
               <h3 className="font-bold text-sm mb-2">Ajouter récompense</h3>
               <form onSubmit={addReward} className="flex gap-2">
                 <input type="text" placeholder="Titre" className="flex-1 p-2 bg-slate-50 rounded-lg text-sm" value={newRewardTitle} onChange={(e) => setNewRewardTitle(e.target.value)} />
                 <input type="number" placeholder="Coût" className="w-16 p-2 bg-slate-50 rounded-lg text-sm" value={newRewardCost} onChange={(e) => setNewRewardCost(e.target.value)} />
                 <button type="submit" className="bg-slate-800 text-white px-3 rounded-lg">+</button>
               </form>
             </div>
             <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <h3 className="font-bold text-sm mb-2">Acheteur</h3>
                <select className="w-full p-2 bg-slate-50 rounded-lg text-sm font-bold" value={selectedBuyerId} onChange={(e) => setSelectedBuyerId(e.target.value)}>
                    {membersWithScore.map(m => (<option key={m.id} value={m.id}>{m.icon} {m.name} ({m.score})</option>))}
                </select>
             </div>
             {rewards.map(r => {
                const buyer = membersWithScore.find(m => m.id === Number(selectedBuyerId));
                const can = buyer ? buyer.score >= r.cost : false;
                return (
                  <button key={r.id} onClick={() => buyReward(r)} disabled={!can} className={`p-4 rounded-2xl border-2 flex items-center justify-between text-left ${can ? 'border-indigo-100 bg-white' : 'border-slate-100 bg-slate-50 opacity-50'}`}>
                    <div className="flex items-center gap-3">
                      <div className="text-2xl">{r.icon}</div>
                      <div>
                        <div className="font-bold text-sm">{r.title}</div>
                        <div className="text-xs font-bold text-indigo-600">{r.cost} pts</div>
                      </div>
                    </div>
                    <div className="text-xs bg-slate-100 px-2 py-1 rounded">Acheter</div>
                  </button>
                )
             })}
          </div>
        )}

        {activeTab === 'family' && (
           <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                 <form onSubmit={addMember} className="flex gap-2">
                   <input type="text" placeholder="Nom" className="flex-1 p-2 bg-slate-50 rounded-lg" value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} />
                   <button type="submit" className="bg-indigo-600 text-white px-4 rounded-lg font-bold">Ajouter</button>
                 </form>
              </div>
              {members.map(m => (
                <div key={m.id} className="bg-white p-3 rounded-xl flex items-center gap-3 shadow-sm">
                  <div className={`${m.color} w-10 h-10 rounded-full flex items-center justify-center text-xl text-white`}>{m.icon}</div>
                  <div className="flex-1 font-bold">{m.name}</div>
                  <button onClick={() => deleteMember(m.id)} className="text-red-300"><Trash2 size={18} /></button>
                </div>
              ))}
           </div>
        )}

      </main>
    </div>
  );
};

export default FamilyTasks;
