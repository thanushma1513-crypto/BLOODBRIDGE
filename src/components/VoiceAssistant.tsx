import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, X, ArrowRight, Bot } from 'lucide-react';

export type VoiceRequestDraft = {
  requesterName: string; hospital: string; patientName: string; bloodGroup: string;
  patientAge: string; units: string; phone: string; condition: string; description: string;
};

const emptyDraft: VoiceRequestDraft = {
  requesterName: '', hospital: '', patientName: '', bloodGroup: 'B+',
  patientAge: '', units: '1', phone: '', condition: '', description: '',
};
const questions: { key: keyof VoiceRequestDraft; label: string; prompt: string; type?: string }[] = [
  { key: 'requesterName', label: 'Your name', prompt: 'First, what is your name?' },
  { key: 'hospital', label: 'Hospital or care centre', prompt: 'Which hospital or care centre is this for?' },
  { key: 'patientName', label: 'Patient name', prompt: 'What is the patient’s name? You can say patient if you prefer not to share it.' },
  { key: 'bloodGroup', label: 'Blood group', prompt: 'What blood group is needed? For example, B positive or O negative.' },
  { key: 'patientAge', label: 'Patient age', prompt: 'How old is the patient?', type: 'number' },
  { key: 'units', label: 'Units needed', prompt: 'How many units are needed?', type: 'number' },
  { key: 'phone', label: 'Contact phone', prompt: 'What phone number should donors call?' },
  { key: 'condition', label: 'Emergency condition', prompt: 'Briefly, what is the emergency condition?' },
];

export default function VoiceAssistant({ onComplete, onClose }: { onComplete: (draft: VoiceRequestDraft) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(emptyDraft);
  const [step, setStep] = useState(0);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState('Type your answer, or use the microphone to speak.');
  const [supported, setSupported] = useState(true);
  const recognition = useRef<any>(null);
  const question = questions[step];

  useEffect(() => () => { recognition.current?.stop(); window.speechSynthesis?.cancel(); }, []);

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const feminine = /female|zira|heera|lekha|kalpana|swara|priya|neerja|susan|aria|jenny|samantha|karen|moira|tessa|veena|siri/i;
    const englishIndia = voices.filter(voice => voice.lang.toLowerCase().startsWith('en-in'));
    const selected = englishIndia.find(voice => feminine.test(voice.name))
      || voices.find(voice => voice.lang.toLowerCase().startsWith('en') && feminine.test(voice.name))
      || englishIndia[0]
      || voices.find(voice => voice.lang.toLowerCase().startsWith('en'));
    if (selected) { utterance.voice = selected; utterance.lang = selected.lang; }
    else utterance.lang = 'en-IN';
    utterance.rate = 0.91; utterance.pitch = 1.08;
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => speak(question.prompt), 300);
    return () => window.clearTimeout(timer);
  }, [step]);

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { setSupported(false); setMessage('Voice input is unavailable in this browser. Please type your answer.'); return; }
    const current = new SpeechRecognition();
    recognition.current = current;
    current.lang = 'en-IN'; current.interimResults = false; current.maxAlternatives = 1;
    current.onstart = () => { setListening(true); setMessage('Listening… speak now.'); };
    current.onresult = (event: any) => {
      const transcript = String(event.results?.[0]?.[0]?.transcript || '').trim();
      if (transcript) { setDraft(previous => ({ ...previous, [question.key]: transcript })); setMessage(`Heard: “${transcript}”`); }
    };
    current.onerror = () => setMessage('I could not hear that clearly. Please try again or type your answer.');
    current.onend = () => setListening(false);
    current.start();
  };

  const next = () => {
    const value = draft[question.key].trim();
    if (!value) { setMessage('Please provide this detail, or type “Not provided”.'); return; }
    if (question.key === 'bloodGroup') {
      const normalized = value.toUpperCase().replace(/POSITIVE/g, '+').replace(/NEGATIVE/g, '-').replace(/\s/g, '');
      const match = normalized.match(/^(AB|A|B|O)[+-]$/);
      if (!match) { setMessage('Please say a blood group such as A positive, B negative, or O positive.'); return; }
      setDraft(previous => ({ ...previous, bloodGroup: match[0] }));
    }
    if (question.key === 'units' && (!Number(value) || Number(value) > 20)) { setMessage('Please enter a number of units from 1 to 20.'); return; }
    if (question.key === 'patientAge' && (!Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 120)) { setMessage('Please enter a patient age from 0 to 120.'); return; }
    if (step < questions.length - 1) { setStep(step + 1); setMessage('Type your answer, or use the microphone to speak.'); }
    else onComplete({ ...draft, [question.key]: value, description: 'Emergency blood request created with voice guidance.' });
  };

  return <div className="voice-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="voice-card" role="dialog" aria-modal="true" aria-labelledby="voice-title">
      <button className="voice-close" onClick={onClose} aria-label="Close voice assistant"><X size={20}/></button>
      <span className="voice-badge"><Bot size={16}/> BLOOD BRIDGE VOICE GUIDE</span>
      <h2 id="voice-title">Let’s make an emergency request.</h2>
      <p className="voice-intro">I’m Mira. I’ll speak each question in a female voice when your device has one. You can speak or type your answers, then review the request before sending it.</p>
      <div className="voice-progress"><span style={{ width: `${((step + 1) / questions.length) * 100}%` }}/></div>
      <div className="voice-step">QUESTION {step + 1} OF {questions.length}</div>
      <div className="voice-question">{question.prompt}</div>
      <label className="voice-label" htmlFor="voice-answer">{question.label}</label>
      <input id="voice-answer" autoFocus type={question.type || 'text'} value={draft[question.key]} onChange={event => setDraft(previous => ({ ...previous, [question.key]: event.target.value }))} onKeyDown={event => { if (event.key === 'Enter') next(); }} placeholder="Your answer" />
      <div className="voice-status" aria-live="polite">{message}</div>
      <div className="voice-actions">
        <button className={`voice-mic ${listening ? 'is-listening' : ''}`} onClick={startListening} type="button">{listening ? <MicOff size={18}/> : <Mic size={18}/>} {listening ? 'Listening' : 'Speak answer'}</button>
        <button className="voice-say" onClick={() => speak(question.prompt)} type="button" aria-label="Read question aloud"><Volume2 size={18}/> Hear question</button>
      </div>
      {!supported && <p className="voice-hint">Microphone speech recognition works in supported browsers such as Chrome. Keyboard input is always available.</p>}
      <div className="voice-footer"><button type="button" onClick={() => { if (step > 0) { setStep(step - 1); setMessage('Type your answer, or use the microphone to speak.'); } else onClose(); }}>{step > 0 ? 'Back' : 'Cancel'}</button><button className="primary" type="button" onClick={next}>{step === questions.length - 1 ? 'Review request' : 'Continue'} <ArrowRight size={17}/></button></div>
    </section>
  </div>;
}
