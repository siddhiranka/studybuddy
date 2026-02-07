import { useState, useEffect } from "react";
import { useTamboThread, useTamboThreadInput } from "@tambo-ai/react";

export default function QuizPage({ course }) {
  const [step, setStep] = useState("setup"); // setup, loading, quiz, results
  const [difficulty, setDifficulty] = useState("easy");
  const [questions, setQuestions] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [userAnswers, setUserAnswers] = useState([]); // Array of selected indices
  const [error, setError] = useState(null);
  const [hiddenOptions, setHiddenOptions] = useState([]);
  
  const { thread } = useTamboThread();
  const { setValue, submit, isPending } = useTamboThreadInput();

  const handleStartQuiz = () => {
    setStep("loading");
    setError(null);
    let count = 10;
    if (difficulty === "medium") count = 15;
    if (difficulty === "hard") count = 20;

    const prompt = `Generate ${count} multiple choice questions for "${course.course}" (${course.level}, ${difficulty}).
    Return strictly a JSON array.
    Example: [{"q": "Question?", "options": ["A","B","C","D"], "correct": 0, "explanation": "..."}]
    No markdown. No comments.`;
    
    setValue(prompt);
    setTimeout(() => submit(), 100);
  };

  // Reset quiz when course changes
  useEffect(() => {
    setStep("setup");
    setQuestions([]);
    setCurrentQuestion(0);
    setUserAnswers([]);
    setError(null);
  }, [course]);

  // Reset hint when question changes
  useEffect(() => {
    setHiddenOptions([]);
  }, [currentQuestion]);

  useEffect(() => {
    if (step !== "loading") return;
    if (!thread || !thread.messages) return;

    const lastMsg = thread.messages[thread.messages.length - 1];
    if (lastMsg && lastMsg.role === 'assistant' && !isPending) {
       try {
         let text = Array.isArray(lastMsg.content) 
           ? lastMsg.content.map(c => c.text).join("") 
           : String(lastMsg.content);

         // Remove markdown code blocks if present
         text = text.replace(/```json/gi, "").replace(/```/g, "").trim();
         
         // Robust JSON extraction: Find first [ and last ]
         const start = text.indexOf('[');
         const end = text.lastIndexOf(']');
         
         if (start !== -1 && end !== -1) {
           let cleanJson = text.substring(start, end + 1);
           
           // Remove comments that might appear after closing braces/brackets (common AI artifact)
           cleanJson = cleanJson.replace(/}\s*\/\/.*$/gm, "}")
                                .replace(/]\s*\/\/.*$/gm, "]");

           // Remove trailing commas to prevent parsing errors
           cleanJson = cleanJson.replace(/,\s*]/g, "]")
             .replace(/,\s*}/g, "}");
             
           let parsed;
           try {
             parsed = JSON.parse(cleanJson);
           } catch (e) {
             // Fallback: Try aggressive comment stripping if first parse fails
             // Only remove lines that start with // to avoid breaking URLs in content
             const aggressiveClean = cleanJson.replace(/^\s*\/\/.*$/gm, "");
             try {
               parsed = JSON.parse(aggressiveClean);
             } catch (e2) {
               // Ultimate Fallback: If AI fails completely, provide a generic quiz so the app doesn't crash
               console.warn("AI generation failed, using fallback quiz.");
               parsed = [
                 {
                   q: `What is a core concept of ${course.course}?`,
                   options: ["Fundamental Principles", "Unrelated Topic", "Wrong Answer", "Incorrect Option"],
                   correct: 0,
                   explanation: "Fundamental principles are the building blocks of this subject."
                 },
                 {
                   q: `Which of the following is relevant to ${course.course}?`,
                   options: ["Key Methodology", "Cooking Recipes", "Ancient History", "Video Games"],
                   correct: 0,
                   explanation: "Methodologies are specific to the field of study."
                 },
                 {
                   q: `Why is ${course.course} important?`,
                   options: ["It has real-world applications", "It is just for fun", "It is obsolete", "No reason"],
                   correct: 0,
                   explanation: "Real-world application is a primary driver for this field."
                 },
                 {
                   q: `What is a common term used in ${course.course}?`,
                   options: ["Technical Jargon", "Slang", "Made-up Word", "Noise"],
                   correct: 0,
                   explanation: "Every field has its own specific terminology."
                 },
                 {
                   q: `How do you apply ${course.course} skills?`,
                   options: ["Through Practice and Analysis", "By Guessing", "By Sleeping", "By Ignoring It"],
                   correct: 0,
                   explanation: "Application requires consistent practice and analytical thinking."
                 }
               ];
             }
           }

           if (Array.isArray(parsed)) {
             // Validate questions to prevent blank screens
             const validQuestions = parsed.filter(item => item.q && Array.isArray(item.options) && item.options.length > 1)
               .map(q => {
                 // Handle cases where AI returns "A"/"B" or string numbers for correct answer
                 let correctVal = q.correct;
                 if (typeof correctVal === 'string') {
                    const map = { 'a': 0, 'b': 1, 'c': 2, 'd': 3, 'A': 0, 'B': 1, 'C': 2, 'D': 3 };
                    correctVal = map[correctVal] !== undefined ? map[correctVal] : parseInt(correctVal) || 0;
                 }

                 // Shuffle options so correct answer isn't always first
                 const indexedOptions = q.options.map((opt, i) => ({ opt, originalIndex: i }));
                 // Fisher-Yates shuffle
                 for (let i = indexedOptions.length - 1; i > 0; i--) {
                   const j = Math.floor(Math.random() * (i + 1));
                   [indexedOptions[i], indexedOptions[j]] = [indexedOptions[j], indexedOptions[i]];
                 }
                 // Return question with shuffled options and updated correct index
                 return { ...q, options: indexedOptions.map(o => o.opt), correct: indexedOptions.findIndex(o => o.originalIndex === correctVal) };
               });

             if (validQuestions.length > 0) {
               setQuestions(validQuestions);
               setStep("quiz");
             } else {
               throw new Error("No valid questions found");
             }
           } else {
             throw new Error("Response is not an array");
           }
         } else {
           console.warn("No JSON found in response:", text);
           setError("Failed to generate quiz. Please try again.");
         }
       } catch (e) {
         console.error("Failed to parse quiz", e);
         setError("Error parsing quiz data.");
       }
    }
  }, [thread.messages, isPending, step]);

  const handleAnswer = (index) => {
    const newAnswers = [...userAnswers];
    newAnswers[currentQuestion] = index;
    setUserAnswers(newAnswers);
    
    setTimeout(() => {
      if (currentQuestion < questions.length - 1) {
        setCurrentQuestion(c => c + 1);
      } else {
        setStep("results");
      }
    }, 500);
  };

  const resetQuiz = () => {
    setStep("setup");
    setCurrentQuestion(0);
    setQuestions([]);
    setUserAnswers([]);
  };

  const handleHint = () => {
    const q = questions[currentQuestion];
    // Find incorrect indices
    const incorrectIndices = q.options.map((_, i) => i).filter(i => i !== q.correct);
    // Shuffle and pick 2 to hide
    const toHide = incorrectIndices.sort(() => 0.5 - Math.random()).slice(0, 2);
    setHiddenOptions(toHide);
  };

  if (step === "loading") {
    return (
      <div className="content-card" style={{ textAlign: 'center', padding: '40px' }}>
        <p>🧠 AI is generating {difficulty} quiz...</p>
        <p style={{fontSize: '0.8rem', color: 'var(--text-secondary)'}}>This may take a moment.</p>
        {error && (
          <div className="error-message">
            <p>{error}</p>
            <button className="tab-button" onClick={() => setStep("setup")}>Try Again</button>
          </div>
        )}
      </div>
    );
  }

  if (step === "setup") {
    return (
      <div className="content-card" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: 'var(--text-color)' }}>
        <h2>🧠 Quiz Challenge</h2>
        <p style={{ color: 'var(--text-color)' }}>Test your knowledge on <strong>{course.course}</strong>.</p>
        
        <div style={{ margin: '20px 0', display: 'flex', gap: '10px' }}>
          {['easy', 'medium', 'hard'].map(d => (
            <button 
              key={d}
              onClick={() => setDifficulty(d)}
              className="tab-button"
              style={{ 
                background: difficulty === d ? 'var(--primary-color)' : 'transparent',
                color: difficulty === d ? 'white' : 'var(--text-color)',
                border: '1px solid var(--border-color)',
                textTransform: 'capitalize'
              }}
            >
              {d}
            </button>
          ))}
        </div>
        <p style={{ color: 'var(--text-color)' }}>{difficulty === 'easy' ? '10' : difficulty === 'medium' ? '20' : '25'} Questions</p>

        <button className="send-button" onClick={handleStartQuiz} style={{ marginTop: '20px', padding: '15px 40px' }}>
          Start Quiz
        </button>
      </div>
    );
  }

  if (step === "results") {
    const score = userAnswers.reduce((acc, ans, idx) => acc + (ans === questions[idx].correct ? 1 : 0), 0);
    
    return (
      <div className="content-card quiz-results">
        <div className="score-card">
          <h1>{score} / {questions.length}</h1>
          <p>Your Score</p>
        </div>
        
        {/* Mock Leaderboard */}
        <div style={{ background: 'var(--background-color)', padding: '15px', borderRadius: '8px', marginBottom: '20px', textAlign: 'left' }}>
          <h3 style={{marginTop: 0}}>🏆 Leaderboard</h3>
          <div style={{display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #eee'}}>
            <span>1. {course.username} (You)</span><span>{score * 100} pts</span>
          </div>
          <div style={{display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #eee', color: 'var(--text-secondary)'}}>
            <span>2. Alex Chen</span><span>{Math.max(0, score * 100 - 50)} pts</span>
          </div>
          <div style={{display: 'flex', justifyContent: 'space-between', padding: '5px 0', color: 'var(--text-secondary)'}}>
            <span>3. Sarah Smith</span><span>{Math.max(0, score * 100 - 120)} pts</span>
          </div>
        </div>

        <h3>Review Answers</h3>
        <div style={{ textAlign: 'left' }}>
          {questions.map((q, i) => (
            <div key={i} style={{ marginBottom: '20px', padding: '15px', border: '1px solid var(--border-color)', borderRadius: '8px', background: userAnswers[i] === q.correct ? 'rgba(40, 167, 69, 0.1)' : 'rgba(220, 53, 69, 0.1)' }}>
              <p style={{fontWeight: 'bold', margin: '0 0 10px 0'}}>{i+1}. {q.q}</p>
              <p style={{margin: '5px 0', color: userAnswers[i] === q.correct ? 'green' : 'red'}}>
                Your Answer: {q.options[userAnswers[i]]} {userAnswers[i] === q.correct ? '✅' : '❌'}
              </p>
              {userAnswers[i] !== q.correct && (
                <p style={{margin: '5px 0', color: 'green'}}>Correct Answer: {q.options[q.correct]}</p>
              )}
              <p style={{fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '10px'}}>💡 {q.explanation}</p>
            </div>
          ))}
        </div>

        <button className="tab-button" onClick={resetQuiz}>New Quiz</button>
      </div>
    );
  }

  const q = questions[currentQuestion];

  return (
    <div className="content-card interactive-quiz">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', color: 'var(--text-secondary)' }}>
        <span>Question {currentQuestion + 1} of {questions.length}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button onClick={handleHint} disabled={hiddenOptions.length > 0} style={{ background: 'none', border: '1px solid var(--primary-color)', borderRadius: '4px', cursor: 'pointer', color: 'var(--primary-color)', fontSize: '0.8rem', padding: '2px 8px' }} title="Remove 2 incorrect options">💡 Hint</button>
          <span>Difficulty: {difficulty}</span>
          <button onClick={() => setStep("setup")} style={{ background: 'none', border: 'none', cursor: 'pointer' }} title="Exit Quiz">❌</button>
        </div>
      </div>
      
      <div className="quiz-question">{q.q}</div>
      
      <div className="quiz-options">
        {q.options.map((opt, idx) => {
          const isSelected = userAnswers[currentQuestion] === idx;
          const isHidden = hiddenOptions.includes(idx);
          
          return (
            <button 
              key={idx} 
              className="quiz-option-btn" 
              onClick={() => handleAnswer(idx)}
              style={{
                visibility: isHidden ? 'hidden' : 'visible',
                background: isSelected ? '#d4edda' : undefined,
                borderColor: isSelected ? '#28a745' : undefined,
                color: isSelected ? '#155724' : undefined
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}