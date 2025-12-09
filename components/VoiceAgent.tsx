
import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { MicIcon, SquareIcon } from './icons';
import { Product, Sale } from '../types';

interface VoiceAgentProps {
    products: Product[];
    sales: Sale[];
}

const VoiceAgent: React.FC<VoiceAgentProps> = ({ products, sales }) => {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  
  // Refs to hold latest data to be accessed inside callbacks without closures issues
  const productsRef = useRef(products);
  const salesRef = useRef(sales);

  // Update refs when props change
  useEffect(() => {
    productsRef.current = products;
    salesRef.current = sales;
  }, [products, sales]);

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
    `;
  };

  const connect = async () => {
    setIsConnecting(true);
    try {
      // 0. Check API Key
      if (!process.env.API_KEY) {
        throw new Error("API Key tidak ditemukan.");
      }

      // 1. Check Browser Support
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Browser Anda tidak mendukung akses mikrofon.");
      }

      // 2. Get Microphone Stream FIRST
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1
        }
      });
      inputStreamRef.current = stream;

      // 3. Initialize Audio Contexts
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      
      // Attempt to use 16kHz, but browser might override to 44.1/48kHz
      inputAudioContextRef.current = new AudioContextClass({ sampleRate: 16000 });
      outputAudioContextRef.current = new AudioContextClass({ sampleRate: 24000 });
      
      outputNodeRef.current = outputAudioContextRef.current.createGain();
      outputNodeRef.current.connect(outputAudioContextRef.current.destination);

      // 4. Initialize GenAI Client
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

      const config = {
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            setIsConnecting(false);
            setIsActive(true);
            
            // Setup Audio Input Processing
            if (!inputAudioContextRef.current || !inputStreamRef.current) return;
            
            const source = inputAudioContextRef.current.createMediaStreamSource(inputStreamRef.current);
            sourceRef.current = source;
            
            // ScriptProcessor is deprecated but widely supported for simple tasks. 
            // Buffer size 4096 gives enough data for processing without too much latency.
            const processor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;
            
            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              // Explicitly downsample to 16000Hz if the context is running higher
              const currentSampleRate = inputAudioContextRef.current?.sampleRate || 16000;
              const pcm16Blob = convertToPCM16(inputData, currentSampleRate);
              
              if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then(session => {
                   session.sendRealtimeInput({ media: pcm16Blob });
                });
              }
            };
            
            source.connect(processor);
            processor.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            
            if (base64Audio && outputAudioContextRef.current && outputNodeRef.current) {
                const ctx = outputAudioContextRef.current;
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

    } catch (error: any) {
      console.error("Connection failed", error);
      setIsConnecting(false);
      disconnect();

      let errorMessage = "Gagal mengaktifkan Voice AI.";
      if (error.name === 'NotFoundError' || error.message?.includes('device not found')) {
          errorMessage = "Mikrofon tidak ditemukan. Pastikan perangkat Anda memiliki mikrofon.";
      } else if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
          errorMessage = "Akses mikrofon ditolak. Mohon izinkan akses di pengaturan browser.";
      }
      
      alert(errorMessage);
    }
  };

  const disconnect = () => {
    if (inputStreamRef.current) {
      inputStreamRef.current.getTracks().forEach(track => track.stop());
      inputStreamRef.current = null;
    }
    
    if (sourceRef.current) {
        try { sourceRef.current.disconnect(); } catch (e) {}
    }
    if (processorRef.current) {
        try { processorRef.current.disconnect(); } catch (e) {}
    }
    
    if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
        inputAudioContextRef.current.close();
    }
    if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
        outputAudioContextRef.current.close();
    }
    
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

  useEffect(() => {
      return () => {
          disconnect();
      }
  }, []);
  
  // --- Audio Processing Utils ---

  /**
   * Resamples (if necessary) and converts Float32 audio data to Int16 PCM.
   * Target sample rate is fixed at 16000Hz for Gemini.
   */
  function convertToPCM16(inputData: Float32Array, inputSampleRate: number) {
    const targetSampleRate = 16000;
    let finalData = inputData;

    // Downsample if input rate is higher than target
    if (inputSampleRate > targetSampleRate) {
        const ratio = inputSampleRate / targetSampleRate;
        const newLength = Math.ceil(inputData.length / ratio);
        finalData = new Float32Array(newLength);
        let offsetResult = 0;
        let offsetBuffer = 0;
        
        while (offsetResult < finalData.length) {
            const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
            // Use simple averaging (boxcar filter) for downsampling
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

    // Convert Float32 (-1.0 to 1.0) to Int16 (-32768 to 32767)
    const l = finalData.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        const s = Math.max(-1, Math.min(1, finalData[i]));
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
        {isActive && (
            <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 animate-ping"></span>
        )}
        
        {isActive ? (
            <SquareIcon className="w-6 h-6 text-white relative z-10" />
        ) : (
            <MicIcon className={`w-8 h-8 text-white relative z-10 ${isConnecting ? 'animate-pulse' : ''}`} />
        )}
      </button>
      
      <div className="absolute bottom-20 right-0 w-max bg-gray-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
        {isActive ? 'Akhiri Kuliah' : 'Tanya Profesor'}
      </div>
    </div>
  );
};

export default VoiceAgent;
