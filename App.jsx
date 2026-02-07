import { useState, useEffect } from "react";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { signOut, onAuthStateChanged } from "firebase/auth";
import { db, auth } from "./firebase";
import AskPage from "./AskPage";
import PlanPage from "./PlanPage";
import QuizPage from "./QuizPage";
import LandingPage from "./LandingPage";
import FlashcardsPage from "./FlashcardsPage";
import { TamboProvider } from "@tambo-ai/react";
import { tamboComponents, tamboTools } from "./tambo";

export default function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("ask");
  const [theme, setTheme] = useState("light");
  const [showSettings, setShowSettings] = useState(false);
  const [chatKey, setChatKey] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Pomodoro State
  const [showTimer, setShowTimer] = useState(false);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [timerActive, setTimerActive] = useState(false);

  useEffect(() => {
    let interval = null;
    if (timerActive && timeLeft > 0) {
      interval = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    } else if (timeLeft === 0 && timerActive) {
      setTimerActive(false);
      const audio = new Audio("https://actions.google.com/sounds/v1/alarms/beep_short.ogg");
      audio.play().catch(e => console.error("Audio play failed", e));
      alert("⏰ Time's up! Take a break.");
    }
    return () => clearInterval(interval);
  }, [timerActive, timeLeft]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  useEffect(() => {
    if (user) {
      localStorage.setItem("tambo_user", JSON.stringify(user));
    }
  }, [user]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        // Try to load from local storage first for immediate AND correct data
        const cached = localStorage.getItem("tambo_user");
        let initialUser = null;
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (parsed.uid === currentUser.uid) initialUser = parsed;
          } catch (e) {}
        }

        setUser(initialUser || {
          uid: currentUser.uid,
          email: currentUser.email,
          username: currentUser.displayName || "Student",
          course: "General",
          level: "Self-Learner"
        });
        setLoading(false);

        // Fetch full profile in background
        try {
          const docRef = doc(db, "users", currentUser.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setUser({ ...docSnap.data(), uid: currentUser.uid });
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      } else {
        setUser(null);
        localStorage.removeItem("tambo_user");
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  if (loading) return <div style={{height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center'}}>Loading...</div>;

  if (!user) {
    return (
      <div data-theme={theme} style={{ minHeight: '100vh', background: 'var(--background-color)', color: 'var(--text-color)', position: 'relative' }}>
        <div style={{ position: 'absolute', top: '20px', right: '20px', zIndex: 1000 }}>
          <button className="theme-toggle" onClick={toggleTheme} style={{ background: 'var(--surface-color)', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}>
            {theme === "light" ? "🌙" : "☀️"}
          </button>
        </div>
        <LandingPage onLogin={setUser} />
      </div>
    );
  }

  const resetChat = () => {
    if (confirm("Start a new chat? This will clear the current conversation.")) {
      setChatKey(k => k + 1);
    }
  }

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    
    const formData = new FormData(e.target);
    const updates = {
      username: formData.get("username"),
      course: formData.get("course"),
      level: formData.get("level"),
    };

    try {
      if (!user?.uid) throw new Error("User ID missing. Please sign out and log in again.");

      // Add timeout to prevent hanging
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error("Network timeout")), 5000)
      );

      await Promise.race([
        setDoc(doc(db, "users", user.uid), updates, { merge: true }),
        timeoutPromise
      ]);
      
      setUser(prev => ({ ...prev, ...updates }));
      setShowSettings(false);
    } catch (err) {
      console.error("Failed to update profile:", err);
      // If it's a network issue, update locally anyway so the user isn't blocked
      if (err.message === "Network timeout" || err.code === "unavailable") {
        setUser(prev => ({ ...prev, ...updates }));
        setShowSettings(false);
        alert("Profile updated locally (offline mode).");
      } else {
        alert(`Failed to save changes: ${err.message}`);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="app-layout" data-theme={theme}>
      <header className="app-header">
        <div className="user-info" onClick={() => { signOut(auth); setUser(null); }} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }} title="Sign Out / Go to Landing Page">
          <span style={{ fontSize: '1.5rem' }}>🎓</span>
          <span style={{ fontWeight: 'bold', fontSize: '1.1rem' }}>StudyBuddy</span>
        </div>
        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
          <button className="icon-btn" onClick={() => setShowTimer(!showTimer)} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer' }} title="Pomodoro Timer">⏱️</button>
          <button className="icon-btn" onClick={() => setShowSettings(true)} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer' }} title="Settings">⚙️</button>
          <button className="theme-toggle" onClick={toggleTheme} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer' }}>
            {theme === "light" ? "🌙" : "☀️"}
          </button>
        </div>
      </header>

      <main className="main-content">
        <nav className="tabs-nav" style={{ position: 'sticky', top: 0, zIndex: 100, background: 'var(--background-color)', padding: '10px 0', borderBottom: '1px solid var(--border-color)' }}>
          <div className="nav-buttons">
            <button className="tab-button" onClick={() => setTab("ask")} disabled={tab === 'ask'}>Ask</button>
            <button className="tab-button" onClick={() => setTab("plan")} disabled={tab === 'plan'}>Study Plan</button>
            <button className="tab-button" onClick={() => setTab("quiz")} disabled={tab === 'quiz'}>Quiz Me</button>
            <button className="tab-button" onClick={() => setTab("flashcards")} disabled={tab === 'flashcards'}>Flashcards</button>
          </div>
        </nav>

        {tab === "ask" && <AskPage key={chatKey} theme={theme} onReset={resetChat} />}
        
        {tab === "plan" && (
          <TamboProvider apiKey={import.meta.env.VITE_TAMBO_API_KEY} components={tamboComponents} tools={tamboTools}>
            <PlanPage course={user} />
          </TamboProvider>
        )}
        {tab === "quiz" && (
          <TamboProvider apiKey={import.meta.env.VITE_TAMBO_API_KEY} components={tamboComponents} tools={tamboTools}>
            <QuizPage course={user} />
          </TamboProvider>
        )}
        {tab === "flashcards" && (
          <TamboProvider apiKey={import.meta.env.VITE_TAMBO_API_KEY} components={tamboComponents} tools={tamboTools}>
            <FlashcardsPage course={user} />
          </TamboProvider>
        )}
      </main>

      {showSettings && (
        <div className="modal-overlay" onClick={(e) => { if(e.target === e.currentTarget) setShowSettings(false) }} style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
        }}>
          <div className="content-card" style={{ width: '90%', maxWidth: '500px', padding: '30px', borderRadius: '16px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', background: 'var(--background-color)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px' }}>
              <h2 style={{ margin: 0 }}>Profile Settings</h2>
              <button onClick={() => setShowSettings(false)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>×</button>
            </div>

            <form onSubmit={handleUpdateProfile} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', fontSize: '0.9rem' }}>Display Name</label>
                <input name="username" defaultValue={user.username} required style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--background-color)', color: 'var(--text-color)' }} />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', fontSize: '0.9rem' }}>Current Goal / Course</label>
                <input name="course" defaultValue={user.course} required style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--background-color)', color: 'var(--text-color)' }} />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', fontSize: '0.9rem' }}>Education Level</label>
                <select name="level" defaultValue={user.level} style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--background-color)', color: 'var(--text-color)' }}>
                  {["High School", "Undergraduate", "Graduate / Master's", "PhD / Research", "Professional", "Self-Learner"].map(l => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: '15px', marginTop: '10px' }}>
                <button type="submit" className="send-button" disabled={isSaving} style={{ flex: 1, padding: '12px' }}>{isSaving ? "Saving..." : "Save Changes"}</button>
                <button type="button" onClick={() => { signOut(auth); setUser(null); setShowSettings(false); }} style={{ padding: '12px', border: '1px solid #ff4444', color: '#ff4444', background: 'transparent', borderRadius: '8px', cursor: 'pointer' }}>Sign Out</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pomodoro Timer Popup */}
      {showTimer && (
        <div style={{
          position: 'fixed', top: '70px', right: '20px', width: '200px', padding: '20px',
          background: 'var(--background-color)', borderRadius: '12px', boxShadow: '0 5px 20px rgba(0,0,0,0.2)',
          zIndex: 900, border: '1px solid var(--border-color)', textAlign: 'center'
        }}>
          <h3 style={{ margin: '0 0 10px 0' }}>🍅 Focus Timer</h3>
          <div style={{ fontSize: '2.5rem', fontWeight: 'bold', fontFamily: 'monospace', marginBottom: '15px' }}>
            {formatTime(timeLeft)}
          </div>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button className="tab-button" onClick={() => setTimerActive(!timerActive)}>{timerActive ? 'Pause' : 'Start'}</button>
            <button className="icon-btn" onClick={() => { setTimerActive(false); setTimeLeft(25 * 60); }}>↺</button>
          </div>
        </div>
      )}
    </div>
  );
}