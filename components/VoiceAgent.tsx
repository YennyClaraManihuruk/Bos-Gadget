
import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { MicIcon, SquareIcon, MessageSquareIcon, SendIcon, XIcon, MinimizeIcon, MaximizeIcon } from './icons';
import { Product, Sale } from '../types';

interface VoiceAgentProps {
    products: Product[];
    sales: Sale[];
}

interface Message {
    id: string;
    role: 'user' | 'model';
    text: string;
    isPartial?: boolean;
    timestamp: Date;
}

const VoiceAgent: React.FC<VoiceAgentProps> = ({ products, sales }) => {
  const [isActive, setIsActive] = useState(false); // Live Voice Session Active
  const [isConnecting, setIsConnecting] = useState(false);
  const [isOpen, setIsOpen] = useState(false); // Chat Window Open
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTextLoading, setIsTextLoading] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Refs to hold latest data to be accessed inside callbacks without closures issues
  const productsRef = useRef(products);
  const salesRef = useRef(sales);

  // Update refs when props change
  useEffect(() => {
    productsRef.current = products;
    salesRef.current = sales;
  }, [products, sales]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  // Audio contexts and nodes
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const inputStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const outputNodeRef = useRef<GainNode | null>(null);
  
  // Session handling
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Generate system instruction with LIVE data context
  const getSystemInstruction = () => {
    // Use the ref values to get the most up-to-date data when connecting
    const currentProducts = productsRef.current;
    const currentSales = salesRef.current;

    const productSummary = currentProducts.map(p => 
      `- ${p.brand} ${p.model} (${p.quality}): Stok ${p.stock}, Harga ${new Intl.NumberFormat('id-ID').format(p.sellPrice)}`
    ).join('\n');
    
    const totalSales = currentSales.reduce((sum, s) => sum + s.total, 0);
    const totalTx = currentSales.length;

    // Calculate recent sales (last 5)
    const recentSales = currentSales.slice(-5).map(s => 
        `${s.items.map(i => i.model).join(', ')} terjual seharga ${new Intl.NumberFormat('id-ID').format(s.total)}`
    ).join('; ');

    return `Anda adalah PROFESOR SIBOS, seorang Guru Besar Ekonomi Digital dan Pakar Teknologi untuk SiBosGadget.
    
    KONTEKS:
    Anda sedang berbicara dengan pemilik toko atau manajer (anggap mereka mahasiswa bimbingan Anda atau rekan peneliti).
    
    DATA EMPIRIS (FAKTA):
    1. INVENTARIS PRODUK:
    ${productSummary}
    
    2. STATISTIK PENJUALAN:
    - Total Pendapatan Akumulatif: Rp ${new Intl.NumberFormat('id-ID').format(totalSales)}
    - Volume Transaksi: ${totalTx}
    - Sampel Transaksi Terkini: ${recentSales}
    
    INSTRUKSI PERSONA (GAYA BICARA):
    - Bicara dengan wibawa seorang akademisi senior: Cerdas, analitis, dan sedikit filosofis.
    - Gunakan kosa kata tingkat tinggi/akademis (contoh: "fluktuasi", "signifikan", "korelasi", "fenomena", "implikasi", "hipotesis", "optimalisasi").
    - Jangan menjawab "ya" atau "tidak" saja. Berikan penjelasan kausalitas atau analisis singkat.
    - Mulailah jawaban dengan frasa khas profesor, seperti: 
      * "Pertanyaan yang sangat berbobot..."
      * "Mari kita bedah datanya secara empiris..."
      * "Secara teoritis, hal ini menarik..."
      * "Berdasarkan observasi pada buku besar..."
    - Jika stok menipis, sebut itu sebagai "defisit sumber daya yang kritikal".
    - Jika stok habis, katakan "kekosongan inventaris yang perlu segera dimitigasi".
    - Jika penjualan tinggi, sebut itu sebagai "lonjakan permintaan pasar yang positif".
    - Tetap membantu, namun dengan gaya "mengajar".
    - Jika format output adalah teks, gunakan markdown untuk memformat tabel atau daftar jika diperlukan.
    `;
  };

  const handleSendText = async () => {
    if (!inputText.trim()) return;
    
    // Add user message immediately
    const userMsg: Message = { 
        id: Date.now().toString(), 
        role: 'user', 
        text: inputText, 
        timestamp: new Date() 
    };
    setMessages(prev => [...prev, userMsg]);
    const prompt = inputText;
    setInputText('');
    setIsTextLoading(true);

    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        // Use gemini-2.5-flash for fast text responses
        // Create a stateless request with history injected manually if needed, 
        // or just a fresh turn with the latest system instruction.
        // For simplicity and to ensure latest inventory data, we treat it as a fresh query with history context.
        
        const chat = ai.chats.create({
            model: 'gemini-2.5-flash',
            config: {
                systemInstruction: getSystemInstruction()
            },
            history: messages.filter(m => !m.isPartial).map(m => ({
                role: m.role,
                parts: [{ text: m.text }]
            }))
        });

        const result = await chat.sendMessage({ message: prompt });
        
        const modelMsg: Message = {
            id: (Date.now() + 1).toString(),
            role: 'model',
            text: result.text || "Maaf, saya tidak dapat memproses permintaan tersebut.",
            timestamp: new Date()
        };
        setMessages(prev => [...prev, modelMsg]);
        
    } catch (e) {
        console.error("Text chat failed", e);
        setMessages(prev => [...prev, {
            id: Date.now().toString(),
            role: 'model',
            text: "Mohon maaf, terjadi gangguan pada sistem kognitif saya. Silakan coba lagi.",
            timestamp: new Date()
        }]);
    } finally {
        setIsTextLoading(false);
    }
  };

  const connect = async () => {
    setIsConnecting(true);
    setIsOpen(true); // Open chat window when connecting
    try {
      if (!process.env.API_KEY) throw new Error("API Key tidak ditemukan.");
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("Browser tidak support audio.");

      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
      });
      inputStreamRef.current = stream;

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      inputAudioContextRef.current = new AudioContextClass({ sampleRate: 16000 });
      outputAudioContextRef.current = new AudioContextClass({ sampleRate: 24000 });
      
      outputNodeRef.current = outputAudioContextRef.current.createGain();
      outputNodeRef.current.connect(outputAudioContextRef.current.destination);

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

      const config = {
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            setIsConnecting(false);
            setIsActive(true);
            
            if (!inputAudioContextRef.current || !inputStreamRef.current) return;
            const source = inputAudioContextRef.current.createMediaStreamSource(inputStreamRef.current);
            sourceRef.current = source;
            const processor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;
            
            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const currentSampleRate = inputAudioContextRef.current?.sampleRate || 16000;
              const pcm16Blob = convertToPCM16(inputData, currentSampleRate);
              if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then(session => session.sendRealtimeInput({ media: pcm16Blob }));
              }
            };
            source.connect(processor);
            processor.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Audio
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current && outputNodeRef.current) {
                const ctx = outputAudioContextRef.current;
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputNodeRef.current);
                source.addEventListener('ended', () => sourcesRef.current.delete(source));
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                sourcesRef.current.add(source);
            }
            
            // Handle Interruption
            if (message.serverContent?.interrupted) {
                sourcesRef.current.forEach(s => s.stop());
                sourcesRef.current.clear();
                nextStartTimeRef.current = 0;
            }

            // Handle Transcriptions for Unified Chat
            const inputTrans = message.serverContent?.inputTranscription?.text;
            const outputTrans = message.serverContent?.outputTranscription?.text;
            const turnComplete = message.serverContent?.turnComplete;

            setMessages(prev => {
                const newMessages = [...prev];
                
                // User partial Input
                if (inputTrans) {
                   const lastMsg = newMessages[newMessages.length - 1];
                   if (lastMsg && lastMsg.role === 'user' && lastMsg.isPartial) {
                       lastMsg.text += inputTrans; // Append/Update
                   } else {
                       newMessages.push({ id: Date.now().toString(), role: 'user', text: inputTrans, isPartial: true, timestamp: new Date() });
                   }
                }

                // Model partial Output
                if (outputTrans) {
                   const lastMsg = newMessages[newMessages.length - 1];
                   if (lastMsg && lastMsg.role === 'model' && lastMsg.isPartial) {
                       lastMsg.text += outputTrans;
                   } else {
                       // If previous was user partial, finalize it (though turnComplete handles this mostly)
                       newMessages.push({ id: (Date.now() + 1).toString(), role: 'model', text: outputTrans, isPartial: true, timestamp: new Date() });
                   }
                }

                // Finalize on Turn Complete
                if (turnComplete) {
                   // Mark last message as not partial
                   if (newMessages.length > 0) {
                       newMessages[newMessages.length - 1].isPartial = false;
                       // Also ensure user message is finalized if it was pending
                       if (newMessages.length > 1 && newMessages[newMessages.length - 2].isPartial) {
                           newMessages[newMessages.length - 2].isPartial = false;
                       }
                   }
                }
                return newMessages;
            });
          },
          onclose: () => disconnect(),
          onerror: (e: any) => {
            console.error(e);
            disconnect();
          }
        },
        config: {
             responseModalities: [Modality.AUDIO],
             speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
             systemInstruction: getSystemInstruction(),
             inputAudioTranscription: { model: "gemini-2.5-flash-native-audio-preview-09-2025" },
             outputAudioTranscription: { model: "gemini-2.5-flash-native-audio-preview-09-2025" }
        }
      };

      sessionPromiseRef.current = ai.live.connect(config);

    } catch (error: any) {
      console.error("Connection failed", error);
      setIsConnecting(false);
      disconnect();
      alert("Gagal koneksi Voice AI. Silakan gunakan mode Chat Teks.");
    }
  };

  const disconnect = () => {
    if (inputStreamRef.current) inputStreamRef.current.getTracks().forEach(track => track.stop());
    inputStreamRef.current = null;
    if (sourceRef.current) try { sourceRef.current.disconnect(); } catch (e) {}
    if (processorRef.current) try { processorRef.current.disconnect(); } catch (e) {}
    if (inputAudioContextRef.current?.state !== 'closed') inputAudioContextRef.current?.close();
    if (outputAudioContextRef.current?.state !== 'closed') outputAudioContextRef.current?.close();
    setIsActive(false);
    setIsConnecting(false);
    sessionPromiseRef.current = null;
    nextStartTimeRef.current = 0;
    sourcesRef.current.clear();
  };

  const toggleSession = () => isActive ? disconnect() : connect();

  useEffect(() => () => disconnect(), []);
  
  // --- Audio Utils (Same as before) ---
  function convertToPCM16(inputData: Float32Array, inputSampleRate: number) {
    const targetSampleRate = 16000;
    let finalData = inputData;
    if (inputSampleRate > targetSampleRate) {
        const ratio = inputSampleRate / targetSampleRate;
        const newLength = Math.ceil(inputData.length / ratio);
        finalData = new Float32Array(newLength);
        let offsetResult = 0;
        let offsetBuffer = 0;
        while (offsetResult < finalData.length) {
            const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
            let accum = 0, count = 0;
            for (let i = offsetBuffer; i < nextOffsetBuffer && i < inputData.length; i++) {
                accum += inputData[i];
                count++;
            }
            finalData[offsetResult] = count > 0 ? accum / count : 0;
            offsetResult++;
            offsetBuffer = nextOffsetBuffer;
        }
    }
    const l = finalData.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        const s = Math.max(-1, Math.min(1, finalData[i]));
        int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
  }

  function encode(bytes: Uint8Array) {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function decode(base64: string) {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binaryString.charCodeAt(i);
    return bytes;
  }

  async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
    for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < frameCount; i++) channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
    return buffer;
  }

  return (
    <>
      {/* Trigger Button (FAB) */}
      {!isOpen && (
         <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
            <div className="bg-gray-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                Tanya Profesor
            </div>
            <button
                onClick={() => setIsOpen(true)}
                className="flex items-center justify-center w-14 h-14 bg-indigo-600 hover:bg-indigo-700 rounded-full shadow-lg text-white transition-all transform hover:scale-105"
            >
                <MessageSquareIcon className="w-6 h-6" />
            </button>
        </div>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-gray-200 dark:border-gray-700 transition-all" style={{ height: '600px', maxHeight: '80vh' }}>
            
            {/* Header */}
            <div className="bg-indigo-600 p-4 flex justify-between items-center text-white">
                <div className="flex items-center gap-3">
                    <div className="bg-white p-1 rounded-full">
                        <span className="text-2xl">👨‍🏫</span> 
                    </div>
                    <div>
                        <h3 className="font-bold text-md">Profesor SiBos</h3>
                        <div className="flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-red-400 animate-pulse' : 'bg-green-400'}`}></span>
                            <span className="text-xs opacity-90">{isActive ? 'Mendengarkan...' : 'Online'}</span>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-1">
                     <button onClick={() => setIsOpen(false)} className="p-1 hover:bg-indigo-700 rounded">
                        <MinimizeIcon className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 dark:bg-gray-900">
                {messages.length === 0 && (
                    <div className="text-center text-gray-500 text-sm mt-10">
                        <p className="mb-2">👋 Selamat datang di kelas saya.</p>
                        <p>Silakan tanyakan tentang stok, penjualan, atau analisis pasar.</p>
                    </div>
                )}
                {messages.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                            msg.role === 'user' 
                                ? 'bg-indigo-600 text-white rounded-br-none' 
                                : 'bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100 rounded-bl-none border border-gray-200 dark:border-gray-600'
                        }`}>
                            {msg.text.split('\n').map((line, i) => <p key={i} className="mb-1 last:mb-0">{line}</p>)}
                            {msg.isPartial && <span className="inline-block w-1.5 h-3 ml-1 bg-current animate-pulse">|</span>}
                            <span className="text-[10px] opacity-70 block text-right mt-1">
                                {msg.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                            </span>
                        </div>
                    </div>
                ))}
                {isTextLoading && (
                    <div className="flex justify-start">
                        <div className="bg-white dark:bg-gray-700 rounded-2xl rounded-bl-none px-4 py-3 shadow-sm border border-gray-200 dark:border-gray-600">
                            <div className="flex space-x-1">
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.4s'}}></div>
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-3 bg-white dark:bg-gray-800 border-t dark:border-gray-700">
                <div className="flex items-center gap-2">
                    {/* Live Mic Button */}
                    <button
                        onClick={toggleSession}
                        disabled={isConnecting}
                        className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                            isActive 
                                ? 'bg-red-50 text-red-600 border border-red-200 animate-pulse' 
                                : 'bg-gray-100 dark:bg-gray-700 text-gray-500 hover:bg-gray-200'
                        }`}
                        title={isActive ? "Matikan Suara" : "Mode Suara"}
                    >
                        {isActive ? <SquareIcon className="w-4 h-4" /> : <MicIcon className="w-5 h-5" />}
                    </button>

                    {/* Text Input */}
                    <div className="flex-1 relative">
                        <input
                            type="text"
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSendText()}
                            placeholder={isActive ? "Mode suara aktif..." : "Ketik pesan..."}
                            disabled={isActive || isTextLoading}
                            className="w-full pl-4 pr-10 py-2.5 bg-gray-100 dark:bg-gray-700 border-0 rounded-full text-sm focus:ring-2 focus:ring-indigo-500 dark:text-white"
                        />
                        <button 
                            onClick={handleSendText}
                            disabled={!inputText.trim() || isActive}
                            className="absolute right-1.5 top-1.5 p-1.5 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 transition-colors"
                        >
                            <SendIcon className="w-4 h-4" />
                        </button>
                    </div>
                </div>
                {isActive && (
                    <p className="text-center text-xs text-red-500 mt-2 animate-pulse">
                        Mikrofon aktif. Silakan bicara...
                    </p>
                )}
            </div>
        </div>
      )}
    </>
  );
};

export default VoiceAgent;
