import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar.tsx';
import AdminDashboard from './components/AdminDashboard.tsx';
import ProblemSolver from './components/ProblemSolver.tsx';
import Login from './components/Auth.tsx';
import { User, UserRole, PhysicsSolution, Feedback, VerifiedExample } from './types';

// Initial Mock Users - Sadece ilk açılışta veritabanı boşsa kullanılır
const MOCK_USERS: User[] = [
  { username: 'admin', role: UserRole.ADMIN, isBanned: false, registrationDate: '2023-01-01' },
  { username: 'ogrenci1', role: UserRole.USER, isBanned: false, registrationDate: '2023-10-15', sessionLimitMinutes: 45 },
  { username: 'ogrenci2', role: UserRole.USER, isBanned: true, registrationDate: '2023-10-20' },
];

function App() {
  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('fizikAppUsers');
    return saved ? JSON.parse(saved) : MOCK_USERS;
  });

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState('login'); 
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);

  const [verifiedExamples, setVerifiedExamples] = useState<VerifiedExample[]>(() => {
    const saved = localStorage.getItem('fizikAppVerifiedExamples');
    return saved ? JSON.parse(saved) : [];
  });

  const [globalSessionLimit, setGlobalSessionLimit] = useState<number>(() => {
    const saved = localStorage.getItem('appSessionLimit');
    return saved ? parseInt(saved) : 30; 
  });
  const [timeLeft, setTimeLeft] = useState<number>(0);

  useEffect(() => {
    localStorage.setItem('fizikAppUsers', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem('fizikAppVerifiedExamples', JSON.stringify(verifiedExamples));
  }, [verifiedExamples]);

  useEffect(() => {
    const storedUser = localStorage.getItem('fizikAppUser');
    if (storedUser) {
      const user = JSON.parse(storedUser);
      const dbUser = users.find(u => u.username === user.username);

      if (!dbUser) {
        localStorage.removeItem('fizikAppUser');
        return;
      }

      if (dbUser.isBanned && dbUser.role !== UserRole.ADMIN) {
        localStorage.removeItem('fizikAppUser');
        return;
      }

      setCurrentUser(dbUser);

      if (dbUser.role === UserRole.USER) {
        const limit = dbUser.sessionLimitMinutes !== undefined ? dbUser.sessionLimitMinutes : globalSessionLimit;
        setTimeLeft(limit * 60);
      }
      setCurrentView(dbUser.role === UserRole.ADMIN ? 'admin' : 'home');
    }
  }, [users, globalSessionLimit]); 

  useEffect(() => {
    let interval: any;
    if (currentUser && currentUser.role === UserRole.USER && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            handleLogout();
            alert("Kullanım süreniz doldu! Devam etmek için lütfen yönetici ile iletişime geçin.");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [currentUser, timeLeft]);

  const handleLogin = (loginAttemptUser: User) => {
    const dbUser = users.find(u => u.username === loginAttemptUser.username);

    if (loginAttemptUser.role === UserRole.ADMIN) {
       if (!dbUser) {
         setUsers([...users, loginAttemptUser]);
       }
       setCurrentUser(loginAttemptUser);
       localStorage.setItem('fizikAppUser', JSON.stringify(loginAttemptUser));
       setCurrentView('admin');
       return;
    }

    if (!dbUser) {
      alert("Kayıt bulunamadı. Lütfen önce kayıt olun.");
      return;
    }

    if (dbUser.isBanned) {
      alert("Bu hesaba erişim engellenmiştir.");
      return;
    }

    setCurrentUser(dbUser);
    localStorage.setItem('fizikAppUser', JSON.stringify(dbUser));

    if (dbUser.role === UserRole.USER) {
      const limit = dbUser.sessionLimitMinutes !== undefined ? dbUser.sessionLimitMinutes : globalSessionLimit;
      setTimeLeft(limit * 60);
    }

    setCurrentView('home');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('fizikAppUser');
    setCurrentView('login');
    setTimeLeft(0);
  };

  const handleRegister = (username: string) => {
    if (users.find(u => u.username === username)) {
      alert("Kullanıcı adı alınmış.");
      return false;
    }
    const newUser: User = {
      username,
      role: UserRole.USER,
      isBanned: false,
      registrationDate: new Date().toISOString().split('T')[0],
    };

    setUsers(prevUsers => [...prevUsers, newUser]);

    setCurrentUser(newUser);
    localStorage.setItem('fizikAppUser', JSON.stringify(newUser));

    const limit = globalSessionLimit;
    setTimeLeft(limit * 60);

    setCurrentView('home');

    return true;
  };

  const handleBanUser = (username: string) => {
    setUsers(users.map(u => 
      u.username === username ? { ...u, isBanned: !u.isBanned } : u
    ));
  };

  const handleUpdateUserLimit = (username: string, minutes: number) => {
     setUsers(users.map(u => 
      u.username === username ? { ...u, sessionLimitMinutes: minutes } : u
    ));
    alert(`${username} için süre sınırı ${minutes} dakika olarak ayarlandı.`);
  };

  const handleFeedbackSubmit = (question: string, solution: PhysicsSolution) => {
    const newFeedback: Feedback = {
      id: Math.random().toString(36).substr(2, 9),
      userQuestion: question,
      aiResponse: solution,
      status: 'pending'
    };
    setFeedbacks(prev => [newFeedback, ...prev]);
  };

  const handleAddToKnowledgeBase = (example: VerifiedExample) => {
    setVerifiedExamples(prev => [...prev, example]);
  };

  const handleUpdateGlobalSettings = (newSettings: { sessionLimit: number }) => {
    setGlobalSessionLimit(newSettings.sessionLimit);
    localStorage.setItem('appSessionLimit', newSettings.sessionLimit.toString());
    alert("Genel varsayılan süre güncellendi.");
  };

  const renderView = () => {
    if (!currentUser) {
      return <Login onLogin={handleLogin} onRegister={handleRegister} />;
    }

    if (currentView === 'admin') {
       if (currentUser.role !== UserRole.ADMIN) {
         setCurrentView('home');
         return null;
       }
       return (
         <AdminDashboard 
           users={users} 
           feedbacks={feedbacks}
           onBanUser={handleBanUser} 
           onUpdateUserLimit={handleUpdateUserLimit}
           onUpdateSettings={handleUpdateGlobalSettings}
           onFeedbackSubmit={handleFeedbackSubmit}
           onAddToKnowledgeBase={handleAddToKnowledgeBase}
           currentSessionLimit={globalSessionLimit}
           verifiedExamples={verifiedExamples}
         />
       );
    }

    if (currentView === 'home') {
      return (
        <ProblemSolver 
          onFeedbackSubmit={handleFeedbackSubmit} 
          verifiedExamples={verifiedExamples} 
        />
      );
    }

    return null;
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar 
        currentUser={currentUser} 
        onLogout={handleLogout} 
        timeLeft={timeLeft}
        onNavigate={(view) => {
           if (view === 'admin' && currentUser?.role !== UserRole.ADMIN) return;
           if (view === 'login' && currentUser) return;
           setCurrentView(view);
        }} 
      />
      <main className="flex-grow">
        {renderView()}
      </main>
      <footer className="bg-slate-900 text-slate-400 py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm">
          <p>&copy; 2025 FizikÇözücü Pro. Tüm hakları saklıdır.</p>
        </div>
      </footer>
    </div>
  );
}

export default App;