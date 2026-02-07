import { useState, useEffect } from "react";
import { useTamboThread, useTamboThreadInput } from "@tambo-ai/react";

const gradients = [
  "linear-gradient(135deg, #FF9A9E 0%, #FECFEF 100%)",
  "linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)",
  "linear-gradient(135deg, #84fab0 0%, #8fd3f4 100%)",
  "linear-gradient(135deg, #fccb90 0%, #d57eeb 100%)",
  "linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)",
  "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
  "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)",
  "linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)"
];

export default function FlashcardsPage({ course }) {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [flippedIndices, setFlippedIndices] = useState({});
  const { thread } = useTamboThread();
  const { setValue, submit, isPending } = useTamboThreadInput();

  const generateCards = () => {
    setLoading(true);
    setCards([]);
    setFlippedIndices({});
    
    const prompt = `Generate 12 concise flashcards for: "${course.course}" (${course.level}).
    Return raw JSON array: [{"front": "Term", "back": "Definition"}].
    No markdown. No extra text. Be fast.`;
    
    setValue(prompt);
    setTimeout(() => submit(), 100);
  };

  useEffect(() => {
    if (!loading) return;
    const lastMsg = thread.messages[thread.messages.length - 1];
    
    if (lastMsg && lastMsg.role === 'assistant' && !isPending) {
      try {
        let text = Array.isArray(lastMsg.content) 
          ? lastMsg.content.map(c => c.text).join("") 
          : String(lastMsg.content);
        
        // Robust JSON extraction using Regex to find the array
        const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();
        const jsonMatch = cleanText.match(/\[\s*\{[\s\S]*\}\s*\]/);
        
        if (jsonMatch) {
          let cleanJson = jsonMatch[0];
          // Clean comments and trailing commas
          cleanJson = cleanJson.replace(/}\s*\/\/.*$/gm, "}")
                               .replace(/]\s*\/\/.*$/gm, "]")
                               .replace(/,\s*]/g, "]")
                               .replace(/,\s*}/g, "}");

          const parsed = JSON.parse(cleanJson);
          // Normalize keys to ensure content always shows (fixes "purple box" issue)
          const normalizedCards = parsed.map(card => {
            const keys = Object.keys(card);
            let frontKey = keys.find(k => ['front', 'term', 'question', 'concept', 'q', 'word'].includes(k.toLowerCase()));
            let backKey = keys.find(k => ['back', 'definition', 'answer', 'ans', 'a', 'meaning', 'explanation', 'def'].includes(k.toLowerCase()));
            
            // Fallback: Use position if keys are not identified
            if (!frontKey && keys.length > 0) frontKey = keys[0];
            if (!backKey && keys.length > 1) backKey = keys[1];

            return {
              front: card[frontKey] || "Front",
              back: card[backKey] || "Back"
            };
          });
          setCards(normalizedCards);
          setLoading(false);
        }
      } catch (e) {
        console.error("Failed to parse cards", e);
      }
    }
  }, [thread.messages, isPending, loading]);

  const toggleFlip = (index) => {
    setFlippedIndices(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const handleSpeak = (text, e) => {
    e.stopPropagation();
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="content-card" style={{ textAlign: 'center', minHeight: '400px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2>⚡ Flashcards</h2>
        <button className="tab-button" onClick={generateCards} disabled={loading || isPending}>
          {loading ? 'Generating...' : 'New Deck'}
        </button>
      </div>

      {loading && <p>🧠 AI is preparing your study deck...</p>}

      {!loading && cards.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '30px', padding: '20px', overflowY: 'auto', maxHeight: '70vh' }}>
          {cards.map((card, index) => {
            const gradient = gradients[index % gradients.length];
            return (
            <div 
              key={index}
              onClick={() => toggleFlip(index)}
              style={{
                perspective: '1000px',
                height: '200px',
                cursor: 'pointer'
              }}
            >
              <div style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                transition: 'transform 0.6s',
                transformStyle: 'preserve-3d',
                transform: flippedIndices[index] ? 'rotateY(180deg)' : 'rotateY(0deg)',
              }}>
                {/* Front */}
                <div style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', background: gradient, color: '#000', borderRadius: '12px', border: '2px solid #000', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '15px', fontSize: '1.1rem', fontWeight: 'bold', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', textShadow: 'none', overflow: 'hidden' }}>
                  <button onClick={(e) => handleSpeak(card.front, e)} style={{ position: 'absolute', top: '10px', right: '10px', background: 'transparent', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#000', opacity: 0.7 }} title="Listen">🔊</button>
                  {card.front}
                </div>
                {/* Back */}
                <div style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', background: 'var(--background-color)', color: 'var(--text-color)', border: '2px solid #000', borderRadius: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '15px', fontSize: '1rem', transform: 'rotateY(180deg)', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', overflow: 'hidden', overflowY: 'auto' }}>
                  <button onClick={(e) => handleSpeak(card.back, e)} style={{ position: 'absolute', top: '10px', right: '10px', background: 'transparent', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: 'var(--text-secondary)' }} title="Listen">🔊</button>
                  {card.back}
                </div>
              </div>
            </div>
          );
          })}
        </div>
      )}

      {!loading && cards.length === 0 && (
        <div style={{ marginTop: '50px', color: 'var(--text-secondary)' }}>
          <p>Click "New Deck" to generate flashcards for <strong>{course.course}</strong>.</p>
        </div>
      )}
    </div>
  );
}