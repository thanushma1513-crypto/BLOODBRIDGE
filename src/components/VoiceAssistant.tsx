import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, X, ArrowRight, Bot } from 'lucide-react';
import { translate, type Language } from '../i18n';

export type VoiceRequestDraft = {
  requesterName: string; hospital: string; patientName: string; bloodGroup: string;
  patientAge: string; units: string; phone: string; condition: string; description: string;
};

const emptyDraft: VoiceRequestDraft = {
  requesterName: '', hospital: '', patientName: '', bloodGroup: 'B+',
  patientAge: '', units: '1', phone: '', condition: '', description: '',
};
const questions: Record<Language, { key: keyof VoiceRequestDraft; label: string; prompt: string; type?: string }[]> = {
  en: [
    { key: 'requesterName', label: 'Your name', prompt: 'First, what is your name?' },
    { key: 'hospital', label: 'Hospital or care centre', prompt: 'Which hospital or care centre is this for?' },
    { key: 'patientName', label: 'Patient name', prompt: 'What is the patient’s name? You can say patient if you prefer not to share it.' },
    { key: 'bloodGroup', label: 'Blood group', prompt: 'What blood group is needed? For example, B positive or O negative.' },
    { key: 'patientAge', label: 'Patient age', prompt: 'How old is the patient?', type: 'number' },
    { key: 'units', label: 'Units needed', prompt: 'How many units are needed?', type: 'number' },
    { key: 'phone', label: 'Contact phone', prompt: 'What phone number should donors call?' },
    { key: 'condition', label: 'Emergency condition', prompt: 'Briefly, what is the emergency condition?' },
  ],
  te: [
    { key: 'requesterName', label: 'Your name', prompt: 'ముందుగా, మీ పేరు ఏమిటి?' },
    { key: 'hospital', label: 'Hospital or care centre', prompt: 'ఏ ఆసుపత్రి లేదా సంరక్షణ కేంద్రం కోసం ఈ అభ్యర్థన?' },
    { key: 'patientName', label: 'Patient name', prompt: 'రోగి పేరు ఏమిటి? పేరు చెప్పకూడదనుకుంటే, రోగి అని చెప్పండి.' },
    { key: 'bloodGroup', label: 'Blood group', prompt: 'ఏ రక్త గ్రూప్ కావాలి? ఉదాహరణకు బి పాజిటివ్ లేదా ఓ నెగటివ్.' },
    { key: 'patientAge', label: 'Patient age', prompt: 'రోగి వయస్సు ఎంత?', type: 'number' },
    { key: 'units', label: 'Units needed', prompt: 'ఎన్ని యూనిట్లు కావాలి?', type: 'number' },
    { key: 'phone', label: 'Contact phone', prompt: 'దాతలు సంప్రదించాల్సిన ఫోన్ నంబర్ ఏమిటి?' },
    { key: 'condition', label: 'Emergency condition', prompt: 'అత్యవసర పరిస్థితి ఏమిటో క్లుప్తంగా చెప్పండి.' },
  ],
  hi: [
    { key: 'requesterName', label: 'Your name', prompt: 'सबसे पहले, आपका नाम क्या है?' },
    { key: 'hospital', label: 'Hospital or care centre', prompt: 'यह अनुरोध किस अस्पताल या देखभाल केंद्र के लिए है?' },
    { key: 'patientName', label: 'Patient name', prompt: 'मरीज़ का नाम क्या है? नाम साझा न करना चाहें तो मरीज़ कह सकते हैं।' },
    { key: 'bloodGroup', label: 'Blood group', prompt: 'कौन सा रक्त समूह चाहिए? जैसे बी पॉज़िटिव या ओ नेगेटिव।' },
    { key: 'patientAge', label: 'Patient age', prompt: 'मरीज़ की उम्र कितनी है?', type: 'number' },
    { key: 'units', label: 'Units needed', prompt: 'कितनी यूनिट चाहिए?', type: 'number' },
    { key: 'phone', label: 'Contact phone', prompt: 'दाता किस फ़ोन नंबर पर संपर्क करें?' },
    { key: 'condition', label: 'Emergency condition', prompt: 'आपातकालीन स्थिति संक्षेप में बताएँ।' },
  ],
};

export default function VoiceAssistant({ onComplete, onClose, language, onLanguageDetected }: { onComplete: (draft: VoiceRequestDraft) => void; onClose: () => void; language: Language; onLanguageDetected: (language: Language) => void }) {
  const [draft, setDraft] = useState(emptyDraft);
  const [step, setStep] = useState(0);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState(() => translate('Type your answer, or use the microphone to speak.', language));
  const [supported, setSupported] = useState(true);
  const recognition = useRef<any>(null);
  const tr = (text: string) => translate(text, language);
  const question = questions[language][step];

  useEffect(() => () => { recognition.current?.stop(); window.speechSynthesis?.cancel(); }, []);

  const speak = (text: string, spokenLanguage: Language = language) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const feminine = /female|zira|heera|lekha|kalpana|swara|priya|neerja|susan|aria|jenny|samantha|karen|moira|tessa|veena|siri/i;
    const languageTag = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' }[spokenLanguage];
    const localVoices = voices.filter(voice => voice.lang.toLowerCase().startsWith(languageTag.toLowerCase().slice(0, 2)));
    const selected = localVoices.find(voice => feminine.test(voice.name))
      || localVoices.find(voice => spokenLanguage === 'te' ? /female|veena|lekha|kalpana|swara/i.test(voice.name) : feminine.test(voice.name))
      || localVoices[0];
    if (selected) { utterance.voice = selected; utterance.lang = selected.lang; }
    else utterance.lang = languageTag;
    utterance.rate = 0.91; utterance.pitch = 1.08;
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => speak(question.prompt), 300);
    return () => window.clearTimeout(timer);
  }, [step, language]);

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { setSupported(false); setMessage(tr('Voice input is unavailable in this browser. Please type your answer.')); return; }
    const current = new SpeechRecognition();
    recognition.current = current;
    current.lang = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' }[language]; current.interimResults = false; current.maxAlternatives = 1;
    current.onstart = () => { setListening(true); setMessage(tr('Listening… speak now.')); };
    current.onresult = (event: any) => {
      const transcript = String(event.results?.[0]?.[0]?.transcript || '').trim();
      if (transcript) {
        const detected: Language = /[\u0C00-\u0C7F]/.test(transcript) ? 'te' : /[\u0900-\u097F]/.test(transcript) ? 'hi' : language;
        onLanguageDetected(detected);
        setDraft(previous => ({ ...previous, [question.key]: transcript }));
        setMessage(`${translate('Heard:', detected)} “${transcript}”`);
        speak(detected === 'te' ? 'విన్నాను. ధన్యవాదాలు. కొనసాగించడానికి బటన్ నొక్కండి.' : detected === 'hi' ? 'मैंने सुन लिया। धन्यवाद। आगे बढ़ने के लिए बटन दबाएँ।' : 'I heard you. Thank you. Press continue when you are ready.', detected);
      }
    };
    current.onerror = () => { setMessage(tr('I could not hear that clearly. Please try again or type your answer.')); speak(language === 'te' ? 'క్షమించండి, స్పష్టంగా వినిపించలేదు. మళ్లీ ప్రయత్నించండి లేదా టైప్ చేయండి.' : language === 'hi' ? 'माफ़ कीजिए, मैं साफ़ नहीं सुन पाई। फिर से बोलें या टाइप करें।' : 'Sorry, I could not hear clearly. Please try again or type your answer.'); };
    current.onend = () => setListening(false);
    current.start();
  };

  const next = () => {
    const value = draft[question.key].trim();
    if (!value) { setMessage(tr('Please provide this detail, or type “Not provided”.')); speak(language === 'te' ? 'దయచేసి ఈ వివరాన్ని చెప్పండి లేదా టైప్ చేయండి.' : language === 'hi' ? 'कृपया यह जानकारी बोलें या टाइप करें।' : 'Please tell me this detail or type your answer.'); return; }
    if (question.key === 'bloodGroup') {
      const normalized = value.toUpperCase().replace(/POSITIVE|పాజిటివ్|पॉज़िटिव|पॉजिटिव/g, '+').replace(/NEGATIVE|నెగటివ్|नेगेटिव/g, '-').replace(/ఏబి|ఎబి|ఏ బి|ఎ బి|एबी|ए बी/g, 'AB').replace(/ఏ|ఎ|ए/g, 'A').replace(/బి|బీ|बी/g, 'B').replace(/ఓ|ओ/g, 'O').replace(/\s/g, '');
      const match = normalized.match(/^(AB|A|B|O)[+-]$/);
      if (!match) { setMessage(tr('Please say a blood group such as A positive, B negative, or O positive.')); speak(language === 'te' ? 'ఏ పాజిటివ్, బి నెగటివ్ లేదా ఓ పాజిటివ్ వంటి రక్త గ్రూప్ చెప్పండి.' : language === 'hi' ? 'ए पॉज़िटिव, बी नेगेटिव या ओ पॉज़िटिव जैसा रक्त समूह बताएँ।' : 'Please say a blood group such as A positive, B negative, or O positive.'); return; }
      setDraft(previous => ({ ...previous, bloodGroup: match[0] }));
    }
    if (question.key === 'units' && (!Number(value) || Number(value) > 20)) { setMessage(tr('Please enter a number of units from 1 to 20.')); return; }
    if (question.key === 'patientAge' && (!Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 120)) { setMessage(tr('Please enter a patient age from 0 to 120.')); return; }
    if (step < questions.length - 1) { setStep(step + 1); setMessage(tr('Type your answer, or use the microphone to speak.')); }
    else onComplete({ ...draft, [question.key]: value, description: 'Emergency blood request created with voice guidance.' });
  };

  return <div className="voice-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="voice-card" role="dialog" aria-modal="true" aria-labelledby="voice-title">
      <button className="voice-close" onClick={onClose} aria-label="Close voice assistant"><X size={20}/></button>
      <span className="voice-badge"><Bot size={16}/> BLOOD BRIDGE • AIRA</span>
      <h2 id="voice-title">{tr('Let’s make an emergency request.')}</h2>
      <p className="voice-intro">{tr('I’m AIRA. I’ll speak each question in a female voice when your device has one. You can speak or type your answers, then review the request before sending it.')}</p>
      <p className="voice-language-hint">{tr('Speak English, Telugu, or Hindi. AIRA will follow the language it recognizes.')}</p>
      <div className="voice-progress"><span style={{ width: `${((step + 1) / questions.length) * 100}%` }}/></div>
      <div className="voice-step">{language === 'te' ? `ప్రశ్న ${step + 1} / ${questions.length}` : language === 'hi' ? `सवाल ${step + 1} / ${questions.length}` : `QUESTION ${step + 1} OF ${questions.length}`}</div>
      <div className="voice-question">{question.prompt}</div>
      <label className="voice-label" htmlFor="voice-answer">{question.label}</label>
      <input id="voice-answer" autoFocus type={question.type || 'text'} value={draft[question.key]} onChange={event => setDraft(previous => ({ ...previous, [question.key]: event.target.value }))} onKeyDown={event => { if (event.key === 'Enter') next(); }} placeholder={tr('Your answer')} />
      <div className="voice-status" aria-live="polite">{message}</div>
      <div className="voice-actions">
        <button className={`voice-mic ${listening ? 'is-listening' : ''}`} onClick={startListening} type="button">{listening ? <MicOff size={18}/> : <Mic size={18}/>} {listening ? tr('Listening') : tr('Speak answer')}</button>
        <button className="voice-say" onClick={() => speak(question.prompt)} type="button" aria-label={tr('Read question aloud')}><Volume2 size={18}/> {tr('Hear question')}</button>
      </div>
      {!supported && <p className="voice-hint">{tr('Microphone speech recognition works in supported browsers such as Chrome. Keyboard input is always available.')}</p>}
      <div className="voice-footer"><button type="button" onClick={() => { if (step > 0) { setStep(step - 1); setMessage(tr('Type your answer, or use the microphone to speak.')); } else onClose(); }}>{step > 0 ? tr('Back') : tr('Cancel')}</button><button className="primary" type="button" onClick={next}>{step === questions[language].length - 1 ? tr('Review request') : tr('Continue')} <ArrowRight size={17}/></button></div>
    </section>
  </div>;
}
