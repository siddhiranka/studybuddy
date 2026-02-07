import { useState, useEffect } from "react";
import { useTamboThread, useTamboThreadInput } from "@tambo-ai/react";

export default function PlanPage({ course }) {
  const [plan, setPlan] = useState([]);
  const [completedItems, setCompletedItems] = useState([]);
  const { thread } = useTamboThread();
  const [loading, setLoading] = useState(false);
  const { setValue, submit, isPending } = useTamboThreadInput();
  
  const generatePlan = () => {
    setLoading(true);
    const prompt = `Create a 5-day study plan for: "${course.course}".
    Return raw JSON array: [{"day": "Day 1", "title": "Topic", "desc": "Summary", "points": ["Task 1", "Task 2"]}].
    No markdown. Be concise.`;
    setValue(prompt);
    // Small delay to ensure value is set before submit
    setTimeout(() => submit(), 100);
  };

  const handleToggleComplete = (index) => {
    setCompletedItems(prev =>
        prev.includes(index)
            ? prev.filter(i => i !== index)
            : [...prev, index]
    );
  };

  useEffect(() => {
    setPlan([]);
    setCompletedItems([]);
    generatePlan();
  }, [course]);

  useEffect(() => {
    if (!loading) return;
    
    const lastMsg = thread.messages[thread.messages.length - 1];
    if (lastMsg && lastMsg.role === 'assistant' && !isPending) {
       try {
         let text = Array.isArray(lastMsg.content) 
           ? lastMsg.content.map(c => c.text).join("") 
           : String(lastMsg.content);
         
         // Clean markdown
         text = text.replace(/```json/g, "").replace(/```/g, "").trim();
         
         // Extract JSON
         const jsonMatch = text.match(/\[\s*\{[\s\S]*\}\s*\]/);
         if (jsonMatch) {
           let cleanJson = jsonMatch[0];
           // Clean comments and trailing commas
           cleanJson = cleanJson.replace(/}\s*\/\/.*$/gm, "}")
                                .replace(/]\s*\/\/.*$/gm, "]")
                                .replace(/,\s*]/g, "]")
                                .replace(/,\s*}/g, "}");
           setPlan(JSON.parse(cleanJson));
           setLoading(false);
         }
       } catch (e) {
         console.error("Failed to parse plan", e);
       }
    }
  }, [thread.messages, isPending, loading]);

  const progress = plan.length > 0 ? (completedItems.length / plan.length) * 100 : 0;

  return (
    <div className="content-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2>📅 Study Plan</h2>
          <p style={{ color: 'var(--text-secondary)' }}>
            Target: <strong>{course.course}</strong> ({course.level})
          </p>
        </div>
        <button className="tab-button" onClick={generatePlan} disabled={loading || isPending}>
          {loading ? 'Generating...' : 'Regenerate'}
        </button>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Progress</span>
            <span style={{ fontSize: '0.9rem', fontWeight: 'bold' }}>{Math.round(progress)}%</span>
        </div>
        <div style={{ height: '8px', background: 'var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ width: `${progress}%`, height: '100%', background: 'var(--primary-color)', transition: 'width 0.3s ease' }} />
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <p>✨ AI is crafting your personalized schedule...</p>
        </div>
      ) : (
        <div className="timeline-container">
          {plan.map((item, index) => (
            <div key={index} className={`timeline-item ${completedItems.includes(index) ? 'completed' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <div className="timeline-day">{item.day}</div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                  <input
                      type="checkbox"
                      checked={completedItems.includes(index)}
                      onChange={() => handleToggleComplete(index)}
                  />
                  {completedItems.includes(index) ? 'Completed' : 'Mark as Complete'}
                </label>
              </div>
              <h3 style={{ margin: '0 0 8px 0', fontSize: '1.1rem' }}>{item.title}</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>{item.desc}</p>
              {item.points && (
                <ul style={{ marginTop: '15px', paddingLeft: '20px', color: 'var(--text-color)' }}>
                  {item.points.map((pt, i) => <li key={i} style={{ marginBottom: '5px' }}>{pt}</li>)}
                </ul>
              )}
            </div>
          ))}
          {plan.length === 0 && !loading && <p>No plan generated yet.</p>}
        </div>
      )}
    </div>
  );
}