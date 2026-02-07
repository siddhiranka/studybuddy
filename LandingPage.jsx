import { useState } from "react";
import { auth, db } from "./firebase";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";

export default function LandingPage({ onLogin }) {
  const [showModal, setShowModal] = useState(false);
  const [isLogin, setIsLogin] = useState(false);
  const [step, setStep] = useState(1); // 1: Level Selection, 2: Details
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState({
    level: "",
    course: "",
    username: "",
    email: "",
    password: "",
  });

  const levels = [
    "High School",
    "Undergraduate",
    "Graduate / Master's",
    "PhD / Research",
    "Professional",
    "Self-Learner"
  ];

  const handleLevelSelect = (level) => {
    setFormData({ ...formData, level });
    setStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      let currentUser;

      if (isLogin) {
        const userCredential = await signInWithEmailAndPassword(auth, formData.email, formData.password);
        currentUser = userCredential.user;
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
        currentUser = userCredential.user;
      }

      // Auth successful. Try to sync with Firestore, but don't block login if it fails.
      try {
        // Create a promise that rejects after 2 seconds to prevent hanging
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error("Timeout")), 2000)
        );

        const dbOperation = async () => {
          if (isLogin) {
            const docRef = doc(db, "users", currentUser.uid);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              return { ...docSnap.data(), uid: currentUser.uid };
            }
          } else {
            await updateProfile(currentUser, { displayName: formData.username });
            const userData = {
              username: formData.username,
              email: formData.email,
              course: formData.course,
              level: formData.level,
              uid: currentUser.uid
            };
            await setDoc(doc(db, "users", currentUser.uid), userData);
            return userData;
          }
          return null;
        };

        // Race the DB operation against the timeout
        const userData = await Promise.race([dbOperation(), timeoutPromise]);
        
        if (userData) {
            onLogin(userData);
            return;
        }
      } catch (dbErr) {
        console.warn("Firestore sync failed or timed out, proceeding with local data:", dbErr);
      }

      // Fallback login
      onLogin({ 
        uid: currentUser.uid, 
        email: currentUser.email, 
        username: currentUser.displayName || formData.username || "Student",
        course: formData.course || "General", 
        level: formData.level || "Self-Learner" 
      });

    } catch (err) {
      console.error("Auth Error:", err);
      setError(err.message ? err.message.replace("Firebase: ", "") : "Authentication failed");
      setLoading(false);
    }
  };

  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="landing-container">
      <nav className="landing-nav">
        <div className="logo">StudyBuddy 🎓</div>
        <div className="nav-links">
          <span onClick={() => scrollToSection('features')}>Features</span>
          <span onClick={() => scrollToSection('about')}>About</span>
          <button className="start-btn" onClick={() => { setIsLogin(true); setShowModal(true); }} style={{marginLeft: '20px'}}>
            Login
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="landing-content" style={{ minHeight: '80vh' }}>
        <div className="landing-text">
          <h1>Your AI Study <span className="highlight">Companion</span></h1>
          <p style={{ fontSize: '1.2rem', color: 'var(--text-secondary)', marginBottom: '30px' }}>
            Master any subject with personalized study plans, interactive quizzes, and 24/7 doubt solving.
          </p>
          <button className="start-btn" onClick={() => { setIsLogin(false); setShowModal(true); }}>
            Get Started Free
          </button>
        </div>
        <div className="landing-image">
          <img src="https://img.freepik.com/free-vector/online-learning-isometric-concept_1284-17947.jpg" alt="Study" />
        </div>
      </div>

      {/* Features Section */}
      <div id="features" className="section-container">
        <h2 className="section-title">Why Choose StudyBuddy?</h2>
        <div className="features-grid">
          <div className="feature-card">
            <span className="feature-icon">🤖</span>
            <h3>AI Tutor</h3>
            <p>Ask any question and get instant, accurate explanations tailored to your level.</p>
          </div>
          <div className="feature-card">
            <span className="feature-icon">📅</span>
            <h3>Smart Planning</h3>
            <p>Get a customized study schedule that fits your routine and goals.</p>
          </div>
          <div className="feature-card">
            <span className="feature-icon">📝</span>
            <h3>Interactive Quizzes</h3>
            <p>Test your knowledge with dynamic quizzes generated from your course material.</p>
          </div>
        </div>
      </div>

      {/* About Section */}
      <div id="about" className="section-container alt-bg">
        <h2 className="section-title">About Us</h2>
        <div className="about-content">
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: '1.8rem', marginBottom: '1rem', color: 'var(--text-color)' }}>
              Empowering Your <span className="highlight">Learning Journey</span>
            </h3>
            <p>
              StudyBuddy was born from a simple belief: <strong>education should adapt to the student, not the other way around.</strong> We combine advanced AI with proven learning techniques to create a tutor that is available 24/7, patient, and infinitely knowledgeable.
            </p>
            <p style={{ marginTop: '1rem' }}>
              Our mission is to remove the frustration from studying. Whether you are tackling complex calculus, learning a new language, or preparing for professional certifications, we provide the tools to help you understand faster and retain more.
            </p>
            <div style={{ display: 'flex', gap: '30px', marginTop: '30px' }}>
              <div><strong style={{ fontSize: '1.5rem', color: 'var(--primary-color)' }}>24/7</strong><br/><span style={{ fontSize: '0.9rem' }}>AI Support</span></div>
              <div><strong style={{ fontSize: '1.5rem', color: 'var(--primary-color)' }}>100%</strong><br/><span style={{ fontSize: '0.9rem' }}>Personalized</span></div>
              <div><strong style={{ fontSize: '1.5rem', color: 'var(--primary-color)' }}>∞</strong><br/><span style={{ fontSize: '0.9rem' }}>Possibilities</span></div>
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <img src="https://img.freepik.com/free-vector/team-goals-concept-illustration_114360-5158.jpg" alt="Team" style={{ width: '100%', borderRadius: '12px', boxShadow: 'var(--shadow)' }} />
          </div>
        </div>
      </div>

      {/* Login / Setup Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={(e) => { if(e.target === e.currentTarget) setShowModal(false) }}>
          <form className="login-form" onSubmit={handleSubmit}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <h2>{isLogin ? "Welcome Back" : "Setup Your Profile"}</h2>
              <button type="button" onClick={() => setShowModal(false)} style={{background:'none', border:'none', fontSize:'1.5rem', cursor:'pointer'}}>×</button>
            </div>
            
            {error && <div style={{color: 'red', fontSize: '0.9rem', background: '#ffebee', padding: '10px', borderRadius: '4px'}}>{error}</div>}

            {isLogin ? (
              <>
                <label>Email</label>
                <input type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                
                <label>Password</label>
                <input type="password" required value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
                
                <button type="submit" className="start-btn" disabled={loading}>{loading ? "Logging in..." : "Login"}</button>
                <p style={{textAlign: 'center', fontSize: '0.9rem'}}>New here? <span style={{color: '#4a90e2', cursor: 'pointer'}} onClick={() => setIsLogin(false)}>Create account</span></p>
              </>
            ) : (
              step === 1 ? (
                <>
                <p>Select your education level:</p>
                <div className="level-grid">
                  {levels.map((lvl) => (
                    <div key={lvl} className="level-btn" onClick={() => handleLevelSelect(lvl)}>
                      {lvl}
                    </div>
                  ))}
                </div>
                <p style={{textAlign: 'center', fontSize: '0.9rem', marginTop: '20px'}}>Already have an account? <span style={{color: '#4a90e2', cursor: 'pointer'}} onClick={() => setIsLogin(true)}>Login</span></p>
                </>
              ) : (
              <>
                <button type="button" className="back-btn" onClick={() => setStep(1)}>← Back to Levels</button>
                
                <label>What is your specific goal?</label>
                <input 
                  type="text" 
                  placeholder="e.g., Master Calculus, Learn React, Biology 101..." 
                  value={formData.course}
                  onChange={(e) => setFormData({...formData, course: e.target.value})}
                  required
                />
                <p style={{fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '-10px'}}>Think of yourself: What do you want to achieve?</p>

                <label>Your Name</label>
                <input 
                  type="text" 
                  placeholder="Enter your name" 
                  value={formData.username}
                  onChange={(e) => setFormData({...formData, username: e.target.value})}
                  required
                />

                <label>Email Address</label>
                <input 
                  type="email" 
                  placeholder="Enter your email" 
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  required
                />
                
                <label>Password</label>
                <input 
                  type="password" 
                  placeholder="Create a password" 
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  required
                />

                <button type="submit" className="start-btn" disabled={loading}>{loading ? "Creating Account..." : "Start Learning"}</button>
              </>
              )
            )}
          </form>
        </div>
      )}
    </div>
  );
}