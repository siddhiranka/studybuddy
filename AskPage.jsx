import { useEffect, useRef, useState } from "react";
import { useTamboThread, useTamboThreadInput } from "@tambo-ai/react";

// Simple Markdown Formatter Component
const MarkdownText = ({ text }) => {
  if (!text) return null;
  // Safety check: ensure text is a string to prevent crashes
  if (typeof text !== 'string') return <span>{String(text)}</span>;
  
  // 1. Handle Code Blocks
  const codeBlocks = text.split(/```/);
  return (
    <div className="markdown-content">
      {codeBlocks.map((block, index) => {
        if (index % 2 === 1) {
          // Code block
          return <pre key={index} className="code-block"><code>{block}</code></pre>;
        }
        // Regular text with bolding and newlines
        return (
          <span key={index}>
            {block.split(/\*\*(.*?)\*\*/g).map((part, i) => {
              if (i % 2 === 1) return <strong key={i}>{part}</strong>;
              // Handle newlines in regular text
              return part.split('\n').map((segment, j, arr) => (
                <span key={`${i}-${j}`}>{segment}{j < arr.length - 1 && <br />}</span>
              ));
            })}
          </span>
        );
      })}
    </div>
  );
};

export default function AskPage({ compact, theme, onReset }) {
  const { thread } = useTamboThread();
  const { value, setValue, submit, isPending } = useTamboThreadInput()
  const [localInput, setLocalInput] = useState(""); // Local state to prevent prompt injection glitch
  const [isRecording, setIsRecording] = useState(false);
  const speechRecognition = useRef(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Clear input on mount to prevent lingering text from other tabs
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setLocalInput(prev => (prev ? prev + " " : "") + transcript);
      };

      recognition.onerror = (event) => {
        console.error("Speech recognition error", event.error);
        setIsRecording(false);
      };
      
      recognition.onstart = () => setIsRecording(true);
      recognition.onend = () => setIsRecording(false);

      speechRecognition.current = recognition;
    } else {
      console.warn("Speech Recognition not supported in this browser.");
    }

    // Cleanup on unmount
    return () => {
      if (speechRecognition.current) {
        speechRecognition.current.abort();
      }
    };
  }, []);

  useEffect(() => {
    setValue("");
    setLocalInput("");
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [thread.messages]);

  const toggleRecording = () => {
    if (!speechRecognition.current) return;

    if (isRecording) {
      speechRecognition.current.stop();
    } else {
      setLocalInput(''); // Clear input before starting
      speechRecognition.current.start();
    }
  };

  const handleReset = () => {
    onReset();
  };

  return (
    <div className="ask-page-container">
      {!compact && (
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px'}}>
          <h2 style={{margin: 0}}>Ask StudyBuddy</h2>
          <button onClick={handleReset} className="tab-button" style={{fontSize: '0.9rem'}} title="Clear conversation history">
            🗑️ New Chat
          </button>
        </div>
      )}

      <div className="chat-messages" style={{ flex: 1, overflowY: 'auto' }}>
        {thread.messages.map((m) => (
          <div key={m.id} className={`message-wrapper ${m.role === 'user' ? 'message-user' : 'message-buddy'}`}>
            <div className="message-role">{m.role === 'user' ? 'You' : 'StudyBuddy'}</div>
            <div>
              {Array.isArray(m.content)
                ? m.content.map((p, i) => (p.type === "text" ? <MarkdownText key={i} text={p.text.replace(/\(Role: Expert Tutor.*\)/, '')} /> : null))
                : <MarkdownText text={String(m.content).replace(/\(Role: Expert Tutor.*\)/, '')} />}
              {m.renderedComponent}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={(e) => { 
        e.preventDefault(); 
        if (localInput.trim()) {
          // Inject instructions silently
          setValue(`${localInput} (Role: Expert Tutor. Be concise. Use bullet points. Keep it short and fast.)`);
          
          // Use a small timeout to allow state to settle, wrapped in try-catch
          setTimeout(() => {
            try {
              submit();
              setLocalInput(""); // Clear local input
            } catch (e) { console.error("Submit error", e); }
          }, 10);
        }
      }} className="chat-form">
        <input
          className="chat-input"
          value={localInput}
          onChange={(e) => setLocalInput(e.target.value)}
          placeholder="Ask a question…"
          disabled={isRecording}
        />
        <button 
          type="button" 
          onClick={toggleRecording} 
          className="icon-btn" 
          title="Ask with your voice" 
          disabled={!speechRecognition.current}
          style={{ color: isRecording ? '#ef4444' : 'inherit', borderColor: isRecording ? '#ef4444' : 'transparent' }}
        >
          {isRecording ? '🗣️' : '🎤'}
        </button>
        <button type="submit" className="send-button" disabled={isPending || !localInput.trim()}>
          {isPending ? '...' : '➤'}
        </button>
      </form>
    </div>
  );
}