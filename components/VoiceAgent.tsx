
import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { MicIcon, SquareIcon } from './icons';
import { mockProducts, mockSales } from '../data/mockData';

const VoiceAgent: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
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

  // Generate system instruction with current data context
  const getSystemInstruction = () => {
    const productSummary = mockProducts.map(p => 
      `${p.brand} ${p.model} (Stok: ${p.stock}, Harga: ${new Intl.NumberFormat('id-ID').format(p.sellPrice)})`
    ).join('\n');
    
    const totalSales = mockSales.reduce((sum, s) => sum + s.total, 0);
    const totalTx = mockSales.length;

    return `Anda adalah SiBos, asisten suara AI untuk toko SiBosGadget. 
    Karakter Anda: Profesional, ramah, dan ringkas.
    Tugas: Menjawab pertanyaan tentang stok barang, harga, dan performa penjualan.
    
    Data Toko Saat Ini:
    ${productSummary}
    
    Total Penjualan: Rp ${new Intl.NumberFormat('id-ID').format(totalSales)} dari ${totalTx} transaksi.
    
    Jawablah pertanyaan dengan singkat dan jelas dalam Bahasa Indonesia.`;
  };

  const connect = async () => {
    setIsConnecting(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // Initialize Audio Contexts
      // Input: 16kHz required by Gemini
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      // Output: 24kHz required by Gemini
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      outputNodeRef.current = outputAudioContextRef.current.createGain();
      outputNodeRef.current.connect(outputAudioContextRef.current.destination);

      // Get Microphone Stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      inputStreamRef.current = stream;

      const config = {
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            setIsConnecting(false);
            setIsActive(true);
            
            // Setup Audio Input Processing
            if (!inputAudioContextRef.current) return;
            
            const source = inputAudioContextRef.current.createMediaStreamSource(stream);
            sourceRef.current = source;
            
            // Buffer size 4096, 1 input channel, 1 output channel
            const processor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;
            
            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              
              if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then(session => {
                   session.sendRealtimeInput({ media: pcmBlob });
                });
              }
            };
            
            source.connect(processor);
            processor.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            
            if (base64Audio && outputAudioContextRef.current && outputNodeRef.current) {
                const ctx = outputAudioContextRef.current;
                
                // Ensure smooth playback timing
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                
                const audioBuffer = await decodeAudioData(
                    decode(base64Audio),
                    ctx,
                    24000,
                    1
                );
                
                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputNodeRef.current);
                
                source.addEventListener('ended', () => {
                    sourcesRef.current.delete(source);
                });
                
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                sourcesRef.current.add(source);
            }
            
            const interrupted = message.serverContent?.interrupted;
            if (interrupted) {
                sourcesRef.current.forEach(s => s.stop());
                sourcesRef.current.clear();
                nextStartTimeRef.current = 0;
            }
          },
          onclose: () => {
            disconnect();
          },
          onerror: (e: any) => {
            console.error(e);
            disconnect();
          }
        },
        config: {
             responseModalities: [Modality.AUDIO],
             speechConfig: {
                 voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
             },
             systemInstruction: getSystemInstruction(),
        }
      };

      sessionPromiseRef.current = ai.live.connect(config);

    } catch (error) {
      console.error("Connection failed", error);
      setIsConnecting(false);
      alert("Gagal mengaktifkan Voice AI. Pastikan izin mikrofon diberikan.");
    }
  };

  const disconnect = () => {
    // Stop Microphone
    if (inputStreamRef.current) {
      inputStreamRef.current.getTracks().forEach(track => track.stop());
      inputStreamRef.current = null;
    }
    
    // Disconnect Nodes
    if (sourceRef.current) sourceRef.current.disconnect();
    if (processorRef.current) processorRef.current.disconnect();
    
    // Close Contexts
    if (inputAudioContextRef.current) inputAudioContextRef.current.close();
    if (outputAudioContextRef.current) outputAudioContextRef.current.close();
    
    // Close Session (Not explicitly available on promise, rely on track stop or page unload usually, 
    // but the library might handle it. For this demo, we just reset state).
    // Ideally: session.close() if we had the session object stored.
    
    setIsActive(false);
    setIsConnecting(false);
    sessionPromiseRef.current = null;
    nextStartTimeRef.current = 0;
    sourcesRef.current.clear();
  };

  const toggleSession = () => {
    if (isActive) {
      disconnect();
    } else {
      connect();
    }
  };

  // --- Audio Utils ---
  
  function createBlob(data: Float32Array) {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        // Clamp and convert to 16-bit PCM
        const s = Math.max(-1, Math.min(1, data[i]));
        int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return {
        data: encode(new Uint8Array(int16.buffer)),
        mimeType: 'audio/pcm;rate=16000',
    };
  }

  function encode(bytes: Uint8Array) {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function decode(base64: string) {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }

  async function decodeAudioData(
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number,
    numChannels: number,
  ): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
        }
    }
    return buffer;
  }

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <button
        onClick={toggleSession}
        disabled={isConnecting}
        className={`relative flex items-center justify-center w-16 h-16 rounded-full shadow-lg transition-all duration-300 transform hover:scale-105 focus:outline-none 
        ${isActive ? 'bg-red-500 hover:bg-red-600' : 'bg-indigo-600 hover:bg-indigo-700'} 
        ${isConnecting ? 'cursor-wait opacity-80' : ''}`}
      >
        {/* Pulsing effect when active */}
        {isActive && (
            <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 animate-ping"></span>
        )}
        
        {isActive ? (
            <SquareIcon className="w-6 h-6 text-white relative z-10" />
        ) : (
            <MicIcon className={`w-8 h-8 text-white relative z-10 ${isConnecting ? 'animate-pulse' : ''}`} />
        )}
      </button>
      
      {/* Tooltip/Label */}
      <div className="absolute bottom-20 right-0 w-max bg-gray-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
        {isActive ? 'Matikan AI' : 'Tanya SiBos'}
      </div>
    </div>
  );
};

export default VoiceAgent;
