import { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';



export const EntityCore = ({ 
  onIntentDetected, 
  entityName = 'javits' 
}: { 
  onIntentDetected: (intent: 'learning' | 'finance' | string | null) => void,
  entityName?: string
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [language, setLanguage] = useState<'vi-VN' | 'en-US'>('vi-VN');
  const [inputMode, setInputMode] = useState<'text' | 'voice'>('text');
  const [systemResponse, setSystemResponse] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [apiStatus, setApiStatus] = useState<'checking' | 'ready' | 'missing'>('checking');
  
  // Audio Refs for performance
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const microphoneStreamRef = useRef<MediaStream | null>(null);
  const volumeRef = useRef<number>(0);
  const isAISpeakingRef = useRef(false);
  const aiSpeakTimeRef = useRef(0);
  const isPausedForAISpeechRef = useRef(false);
  
  useEffect(() => {
    fetch('/api/v1/public/chat', { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (data?.data?.ready) {
          setApiStatus('ready');
        } else {
          setApiStatus('missing');
        }
      })
      .catch(() => setApiStatus('missing'));
  }, []);
  
  // Voice & Wake Word states
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [wakeWord, setWakeWord] = useState(entityName.toLowerCase());
  const [isWakeWordMode, setIsWakeWordMode] = useState(false);
  const [isTrainingWakeWord, setIsTrainingWakeWord] = useState(false);
  const isTrainingRef = useRef(false);
  
  const isAwakeRef = useRef(false);
  const awakeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef(isListening);
  const isWakeWordModeRef = useRef(isWakeWordMode);
  const wakeWordRef = useRef(wakeWord);

  useEffect(() => {
    isWakeWordModeRef.current = isWakeWordMode;
  }, [isWakeWordMode]);
  
  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  useEffect(() => {
    wakeWordRef.current = wakeWord;
  }, [wakeWord]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        const availableVoices = window.speechSynthesis.getVoices();
        setVoices(availableVoices);
        if (availableVoices.length > 0) {
           const langPrefix = language.split('-')[0] || 'vi';
           const defaultVoice = availableVoices.find(v => v.lang.startsWith(langPrefix)) || availableVoices.find(v => v.lang.startsWith('en')) || availableVoices[0];
           if (defaultVoice) setSelectedVoiceURI(defaultVoice.voiceURI);
        }
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, [language]);

  
  // Three.js animation setup
  useEffect(() => {
    if (!mountRef.current) return;
    
    const w = mountRef.current.clientWidth;
    const h = mountRef.current.clientHeight;
    
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, w / h, 0.1, 1000);
    camera.position.z = 5;
    
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    mountRef.current.appendChild(renderer.domElement);
    
    // Create Wireframe Sphere
    const geometry = new THREE.IcosahedronGeometry(2, 2);
    // Dynamic material color
    const material = new THREE.MeshBasicMaterial({ 
      color: 0x4f46e5, // indigo-600
      wireframe: true,
      transparent: true,
      opacity: 0.6
    });
    const sphere = new THREE.Mesh(geometry, material);
    scene.add(sphere);
    
    // Create particles
    const particlesGeometry = new THREE.BufferGeometry();
    const particlesCount = 500;
    const posArray = new Float32Array(particlesCount * 3);
    for(let i = 0; i < particlesCount * 3; i++) {
      posArray[i] = (Math.random() - 0.5) * 10;
    }
    particlesGeometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    const particlesMaterial = new THREE.PointsMaterial({
      size: 0.05,
      color: 0x818cf8, // indigo-400
    });
    const particlesMesh = new THREE.Points(particlesGeometry, particlesMaterial);
    scene.add(particlesMesh);
    
    // Create Sprite for Entity Name
    const textCanvas = document.createElement('canvas');
    textCanvas.width = 512;
    textCanvas.height = 256;
    const textCtx = textCanvas.getContext('2d');
    if (textCtx) {
      textCtx.font = 'Bold 90px system-ui, sans-serif';
      textCtx.textAlign = 'center';
      textCtx.textBaseline = 'middle';
      
      // Glow effect
      textCtx.shadowColor = '#e879f9'; // fuchsia
      textCtx.shadowBlur = 30;
      textCtx.fillStyle = '#ffffff';
      
      textCtx.fillText(entityName.toUpperCase(), 256, 128);
      textCtx.fillText(entityName.toUpperCase(), 256, 128); // double draw for stronger glow
    }
    
    const textTexture = new THREE.CanvasTexture(textCanvas);
    const spriteMaterial = new THREE.SpriteMaterial({ map: textTexture, transparent: true, depthTest: false });
    const textSprite = new THREE.Sprite(spriteMaterial);
    textSprite.scale.set(3, 1.5, 1);
    scene.add(textSprite);
    
    let animationFrameId: number;
    let time = 0;
    
    const animate = () => {
      time += 0.01;
      // Base rotation
      sphere.rotation.x += 0.002;
      sphere.rotation.y += 0.003;
      
      particlesMesh.rotation.y -= 0.001;
      
      let targetScale = 1 + Math.sin(time * 2) * 0.02;
      let targetColor = new THREE.Color(0x4f46e5); // indigo-600
      let pTargetColor = new THREE.Color(0x818cf8); // indigo-400
      
      const isListeningNow = mountRef.current?.getAttribute('data-listening') === 'true';
      const isTypingNow = mountRef.current?.getAttribute('data-typing') === 'true';

      if (isAISpeakingRef.current) {
        // AI Speaking: rhythmic pulsing
        const elapsed = performance.now() - aiSpeakTimeRef.current;
        const pulse = Math.sin(elapsed * 0.005) * 0.5 + 0.5; // 0 to 1
        targetScale = 1 + pulse * 0.3;
        targetColor = new THREE.Color(0x06b6d4); // cyan-500
        pTargetColor = new THREE.Color(0x22d3ee); // cyan-400
        particlesMesh.rotation.y += 0.005; // Spin faster
      } else if (isListeningNow) {
        // User speaking: volume based
        const normalizedVol = volumeRef.current / 128; // ~ 0 to 1
        targetScale = 1 + (normalizedVol * 0.6);
        targetColor = new THREE.Color(0xd946ef); // fuchsia-500
        pTargetColor = new THREE.Color(0xe879f9); // fuchsia-400
        if (normalizedVol > 0.1) {
          particlesMesh.rotation.y -= 0.005;
        }
      } else if (isTypingNow) {
        targetScale = 1.05;
        targetColor = new THREE.Color(0x8b5cf6); // violet-500
        pTargetColor = new THREE.Color(0xa78bfa); // violet-400
      }

      sphere.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.15);
      material.color.lerp(targetColor, 0.1);
      particlesMaterial.color.lerp(pTargetColor, 0.1);

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(animate);
    };
    
    animate();
    
    const handleResize = () => {
      if (!mountRef.current) return;
      const nw = mountRef.current.clientWidth;
      const nh = mountRef.current.clientHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);
    
    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      if (mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }
      geometry.dispose();
      material.dispose();
      particlesGeometry.dispose();
      particlesMaterial.dispose();
      textTexture.dispose();
      spriteMaterial.dispose();
      renderer.dispose();
    };
  }, []);

  // Update DOM attribute for Three.js animation read
  useEffect(() => {
    if (mountRef.current) {
      mountRef.current.setAttribute('data-typing', String(isTyping));
      mountRef.current.setAttribute('data-listening', String(isListening));
    }
  }, [isTyping, isListening]);

  // Audio Analyzer Cleanup
  useEffect(() => {
    return () => {
      stopAudioAnalyser();
    };
  }, []);

  const startAudioAnalyser = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      microphoneStreamRef.current = stream;
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioContextRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      
        const updateVolume = () => {
        if (!analyserRef.current || !isListeningRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i]!;
        }
        volumeRef.current = sum / dataArray.length;
        if (isListeningRef.current) {
          requestAnimationFrame(updateVolume);
        }
      };
      updateVolume();
    } catch (err) {
      console.error('Error accessing microphone for visualizer:', err);
    }
  };

  const stopAudioAnalyser = () => {
    if (microphoneStreamRef.current) {
      microphoneStreamRef.current.getTracks().forEach(track => track.stop());
      microphoneStreamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    volumeRef.current = 0;
  };

  const speakAndDisplay = (responseText: string, triggerIntent?: 'learning' | 'finance' | string | null) => {
    setSystemResponse(responseText);
    // Don't clear input instantly so user can see what they said!

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(responseText);
      utterance.lang = language;
      const voice = voices.find(v => v.voiceURI === selectedVoiceURI);
      if (voice) utterance.voice = voice;
      
      utterance.onstart = () => {
        isAISpeakingRef.current = true;
        aiSpeakTimeRef.current = performance.now();
        if (isListeningRef.current && recognitionRef.current) {
          isPausedForAISpeechRef.current = true;
          try { recognitionRef.current.stop(); } catch(e) {}
        }
      };
      utterance.onend = () => {
        isAISpeakingRef.current = false;
        if (isPausedForAISpeechRef.current && recognitionRef.current) {
          isPausedForAISpeechRef.current = false;
          try { recognitionRef.current.start(); } catch(e) {}
        }
      };
      utterance.onerror = () => {
        isAISpeakingRef.current = false;
        if (isPausedForAISpeechRef.current && recognitionRef.current) {
          isPausedForAISpeechRef.current = false;
          try { recognitionRef.current.start(); } catch(e) {}
        }
      };

      window.speechSynthesis.speak(utterance);
    }

    if (triggerIntent) {
      setTimeout(() => {
        onIntentDetected(triggerIntent);
      }, 1000);
    }

    setTimeout(() => {
      setSystemResponse(null);
    }, 6000);
  };

  const handleInputAnalysis = async (text: string) => {
    if (!text.trim()) return;
    const lower = text.toLowerCase();
    
    // 1. Check for specific demo triggers first
    
    // Close commands
    if (lower.includes('đóng tất cả') || lower.includes('đóng màn hình') || lower.includes('dọn dẹp') || lower.includes('close all')) {
      speakAndDisplay(language === 'vi-VN' ? 'Đã đóng tất cả các bảng điều khiển.' : 'Closed all panels.', 'close:all');
      return;
    }
    if (lower.includes('đóng facebook') || lower.includes('tắt facebook')) {
      speakAndDisplay(language === 'vi-VN' ? 'Đã đóng Facebook.' : 'Closed Facebook.', 'close:facebook');
      return;
    }
    if (lower.includes('đóng youtube') || lower.includes('tắt youtube') || lower.includes('tắt nhạc') || lower.includes('đóng nhạc')) {
      speakAndDisplay(language === 'vi-VN' ? 'Đã tắt nhạc.' : 'Music stopped.', 'close:youtube');
      return;
    }
    if (lower.includes('đóng tài chính') || lower.includes('tắt tài chính') || lower.includes('đóng báo cáo')) {
      speakAndDisplay(language === 'vi-VN' ? 'Đã đóng báo cáo tài chính.' : 'Closed financial report.', 'close:finance');
      return;
    }
    if (lower.includes('đóng tiến độ') || lower.includes('đóng học tập') || lower.includes('tắt tiến độ')) {
      speakAndDisplay(language === 'vi-VN' ? 'Đã đóng tiến độ học tập.' : 'Closed learning progress.', 'close:learning');
      return;
    }

    if (lower.includes('mở camera') || lower.includes('bật camera') || lower.includes('mở ai camera') || lower.includes('bật ai camera')) {
      speakAndDisplay(language === 'vi-VN' ? 'Đang kích hoạt hệ thống thị giác nhân tạo.' : 'Activating AI vision system.', 'toggle_camera_on');
      return;
    }
    
    if (lower.includes('tắt camera') || lower.includes('đóng camera') || lower.includes('tắt ai camera') || lower.includes('đóng ai camera')) {
      speakAndDisplay(language === 'vi-VN' ? 'Đã tắt hệ thống thị giác.' : 'AI vision system deactivated.', 'toggle_camera_off');
      return;
    }

    if (lower.includes('youtube') || lower.includes('nhạc') || lower.includes('video')) {
      const queryMatch = text.match(/(?:(?:mở|tìm|phát|bật)\s+)?(?:youtube|nhạc|video)?\s*(.+)/i);
      let query = queryMatch ? queryMatch[1]?.trim() || '' : '';
      const qLower = query.toLowerCase();
      
      const fillerWords = ['đi', 'nhé', 'nào', 'với', 'thôi', 'nhạc', 'youtube', 'video'];
      if (!query || fillerWords.includes(qLower)) {
        query = 'nhạc hot trend tiktok mới nhất';
      } else if (qLower === 'trung' || qLower === 'trung quốc' || qLower === 'hoa' || qLower.includes('nhạc trung')) {
        query = 'nhạc trung hot tiktok';
      } else if (qLower === 'hàn' || qLower === 'hàn quốc' || qLower === 'kpop' || qLower.includes('nhạc hàn')) {
        query = 'nhạc hàn hot tiktok';
      }
      
      speakAndDisplay(
        language === 'vi-VN' ? `Đang mở YouTube: ${query}` : `Opening YouTube: ${query}`, 
        `youtube:${query}`
      );
      return;
    }

    if (lower.includes('tiến độ') || lower.includes('học tập') || lower.includes('learning')) {
      speakAndDisplay(language === 'vi-VN' ? 'Đang truy xuất tiến độ học tập của bạn.' : 'Retrieving your learning progress.', 'learning');
      return;
    } 
    if (lower.includes('tài chính') || lower.includes('chi tiêu') || lower.includes('finance')) {
      speakAndDisplay(language === 'vi-VN' ? 'Đây là báo cáo tài chính gần nhất của bạn.' : 'Here is your recent financial report.', 'finance');
      return;
    }

    if (lower.includes('facebook') || lower.includes('mở facebook')) {
      speakAndDisplay(language === 'vi-VN' ? 'Đang mở Facebook trên giao diện mô phỏng.' : 'Opening Facebook simulation.', 'facebook');
      return;
    }
    
    if (lower.includes('gia sư') || lower.includes('tìm người dạy')) {
      speakAndDisplay(language === 'vi-VN' ? 'Đang tìm kiếm danh sách gia sư phù hợp.' : 'Searching for suitable tutors.', 'tutor');
      return;
    }
    
    if (lower.includes('youtube') || lower.includes('mở kênh') || lower.includes('tìm video')) {
      let searchQuery = lower
        .replace('tìm kiếm trên youtube', '')
        .replace('tìm kiếm youtube', '')
        .replace('tìm trên youtube', '')
        .replace('tìm youtube', '')
        .replace('mở kênh trên youtube', '')
        .replace('mở kênh youtube', '')
        .replace('youtube', '')
        .replace('mở kênh', '')
        .replace('tìm video', '')
        .replace('tìm kiếm', '')
        .replace(wakeWordRef.current.toLowerCase(), '')
        .trim();
        
      if (!searchQuery || searchQuery === 'ơi') {
        searchQuery = 'nhạc lofi chill';
      }
      
      speakAndDisplay(language === 'vi-VN' ? `Đang tìm kiếm ${searchQuery} trên YouTube.` : `Searching ${searchQuery} on YouTube.`, `youtube:${searchQuery}`);
      return;
    }
    
    // 2. Act as a real internet assistant using Free LLM (Pollinations AI)
    const query = lower.replace(wakeWordRef.current.toLowerCase(), '').trim();
    if (!query || query === 'ơi' || query === 'hi' || query === 'hello' || query === 'chào') {
      speakAndDisplay(language === 'vi-VN' ? 'Chào bạn, tôi đang nghe đây.' : 'Hello, I am listening.');
      return;
    }
    
    try {
      speakAndDisplay(language === 'vi-VN' ? 'Đang suy nghĩ...' : 'Thinking...');
      
      const res = await fetch(`/api/v1/public/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          systemInstruction: `Bạn là trợ lý ảo AI tên là ${entityName}. Hãy trả lời ngắn gọn, trực diện trong 1-2 câu. Ngôn ngữ: ${language}. Không dùng markdown.`,
          message: query,
        })
      });
      
      if (res.status === 429) {
        speakAndDisplay(language === 'vi-VN' ? 'Hệ thống đã hết token. Vui lòng quay lại sau.' : 'System out of tokens. Please try again later.');
        return;
      }
      
      const data = await res.json();
      const responseText = data?.data || '';
      
      if (responseText) {
         speakAndDisplay(responseText);
      } else {
         speakAndDisplay(language === 'vi-VN' ? 'Xin lỗi, tôi không có câu trả lời lúc này.' : 'Sorry, I have no answer right now.');
      }
    } catch (e) {
      speakAndDisplay(language === 'vi-VN' ? 'Xin lỗi, tôi đang mất kết nối.' : 'Sorry, I lost connection.');
    }
  };

  // Train custom wake word
  const handleTrainWakeWord = () => {
    isTrainingRef.current = true;
    setIsTrainingWakeWord(true);
    
    // Stop background listening temporarily
    if (isListeningRef.current && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }

    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Trình duyệt không hỗ trợ nhận diện giọng nói.");
      setIsTrainingWakeWord(false);
      isTrainingRef.current = false;
      return;
    }
    
    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.continuous = false;
    recognition.interimResults = false;
    
    recognition.onresult = (e: any) => {
      const transcript = e.results[0][0].transcript.toLowerCase().replace(/[.,!?]/g, '').trim();
      if (transcript) {
        setWakeWord(transcript);
        speakAndDisplay(language === 'vi-VN' ? `Đã ghi nhận tên gọi: ${transcript}` : `Wake word updated to: ${transcript}`);
      }
    };
    recognition.onend = () => {
      setIsTrainingWakeWord(false);
      isTrainingRef.current = false;
      // Restart background listening
      setTimeout(() => {
        if (!isListeningRef.current) toggleListening();
      }, 500);
    };
    recognition.onerror = () => {
      setIsTrainingWakeWord(false);
      isTrainingRef.current = false;
      speakAndDisplay(language === 'vi-VN' ? 'Lỗi thu âm, vui lòng thử lại.' : 'Recording error, please try again.');
      // Restart background listening
      setTimeout(() => {
        if (!isListeningRef.current) toggleListening();
      }, 500);
    };
    
    try {
      recognition.start();
    } catch (e) {
      isTrainingRef.current = false;
      setIsTrainingWakeWord(false);
    }
  };

  // Speech Recognition
  const toggleListening = () => {
    if (isListeningRef.current) {
      setIsListening(false);
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      return;
    }
    
    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Trình duyệt không hỗ trợ nhận diện giọng nói (Web Speech API). Hãy dùng Chrome/Edge.");
      return;
    }
    
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = language;
    recognition.continuous = isWakeWordModeRef.current;
    recognition.interimResults = true;
    
    recognition.onstart = () => {
      setIsListening(true);
      startAudioAnalyser();
    };
    recognition.onend = () => {
      if (isPausedForAISpeechRef.current) {
        return; // stay paused while AI is speaking
      }
      if (!isTrainingRef.current && isWakeWordModeRef.current && recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch(e) {}
      } else {
        setIsListening(false);
        stopAudioAnalyser();
      }
    };
    recognition.onerror = (e: any) => {
      console.error(e);
      if (e.error !== 'no-speech') {
        setIsListening(false);
        stopAudioAnalyser();
      }
    };
    recognition.onresult = (e: any) => {
      let finalTranscript = '';
      let interimTranscript = '';
      
      for (let i = e.resultIndex; i < e.results.length; ++i) {
        if (e.results[i].isFinal) {
          finalTranscript += e.results[i][0].transcript;
        } else {
          interimTranscript += e.results[i][0].transcript;
        }
      }
      
      const currentText = finalTranscript || interimTranscript;
      if (currentText) {
        setInputText(currentText);
      }
      
      if (finalTranscript) {
         let lower = finalTranscript.toLowerCase();
         lower = lower.replace(/[.,!?]/g, ''); // strip punctuation
         const currentWakeWord = wakeWordRef.current.toLowerCase();
         
         let command = '';
         if (isWakeWordModeRef.current) {
           if (lower.includes(currentWakeWord)) {
             isAwakeRef.current = true;
             command = lower.split(currentWakeWord)[1]?.trim() || '';
           } else if (isAwakeRef.current) {
             command = lower.trim();
           }

           if (isAwakeRef.current) {
             if (awakeTimeoutRef.current) clearTimeout(awakeTimeoutRef.current);
             awakeTimeoutRef.current = setTimeout(() => {
               isAwakeRef.current = false;
             }, 10000); // stay awake for 10 seconds

             if (command && command.length > 0) {
               isAwakeRef.current = false;
               if (awakeTimeoutRef.current) clearTimeout(awakeTimeoutRef.current);
               handleInputAnalysis(command);
             } else if (lower.includes(currentWakeWord)) {
               speakAndDisplay(language === 'vi-VN' ? 'Vâng, tôi đang nghe đây.' : 'Yes, I am listening.');
             }
           }
         } else {
           // Manual mode: no wake word required
           handleInputAnalysis(finalTranscript);
         }
      }
    };
    
    recognition.start();
  };



  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);
    setIsTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      handleInputAnalysis(e.target.value);
    }, 1000);
  };

  const toggleListeningRef = useRef(toggleListening);
  useEffect(() => {
    toggleListeningRef.current = toggleListening;
  }, [toggleListening]);

  useEffect(() => {
    const handleFist = () => {
      setInputMode('voice');
      if (!isListeningRef.current && toggleListeningRef.current) {
        toggleListeningRef.current();
      }
    };
    
    const handleOpenPalm = () => {
      // Dừng AI đang nói
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      isAISpeakingRef.current = false;
      
      // Phát lệnh đóng media/youtube
      onIntentDetected('close:youtube');
    };

    window.addEventListener('aigesture_fist', handleFist);
    window.addEventListener('aigesture_open_palm', handleOpenPalm);
    
    return () => {
      window.removeEventListener('aigesture_fist', handleFist as any);
      window.removeEventListener('aigesture_open_palm', handleOpenPalm as any);
    };
  }, [onIntentDetected]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      setIsTyping(false);
      handleInputAnalysis(inputText);
    }
  };

  return (
    <div className="relative w-full h-full flex-1 flex items-center justify-center overflow-hidden">
      {/* 3D Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 z-0" />
      
      {/* API Status Badge */}
      <div className="absolute top-6 left-6 z-50 flex items-center gap-2 bg-slate-900/40 backdrop-blur-xl border border-slate-700/30 px-4 py-2 rounded-full shadow-[0_4px_24px_-4px_rgba(0,0,0,0.5)]">
        {apiStatus === 'checking' && (
          <>
            <div className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse shadow-[0_0_8px_rgba(250,204,21,0.6)]"></div>
            <span className="text-xs font-semibold text-slate-300 tracking-wide">SYSTEM CHECK</span>
          </>
        )}
        {apiStatus === 'ready' && (
          <>
            <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.8)]"></div>
            <span className="text-xs font-semibold text-cyan-50 tracking-wide uppercase">Javits Online</span>
          </>
        )}
        {apiStatus === 'missing' && (
          <>
            <div className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.8)]"></div>
            <span className="text-xs font-semibold text-rose-300 tracking-wide">OFFLINE</span>
          </>
        )}
      </div>

      {/* Settings Button */}
      <div className="absolute top-6 right-6 z-50">
        <button 
          onClick={(e) => { e.stopPropagation(); setShowSettings(!showSettings); }}
          className="p-3 bg-slate-900/50 hover:bg-slate-800/80 text-slate-400 hover:text-cyan-400 rounded-full border border-slate-700/50 backdrop-blur-md transition-all shadow-lg"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
        
        {/* Settings Dropdown */}
        {showSettings && (
          <div 
            className="absolute top-14 right-0 w-64 bg-slate-900/90 backdrop-blur-xl border border-slate-700/50 rounded-2xl shadow-2xl p-4 flex flex-col gap-4 animate-in fade-in slide-in-from-top-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-white/80 border-b border-slate-700/50 pb-2">Cài đặt Thực thể</h3>
            
            <div className="flex flex-col gap-2 pt-2 border-t border-slate-700/50">
              <span className="text-xs text-cyan-400 bg-cyan-950/30 px-3 py-2 rounded-lg border border-cyan-900/50 text-center">
                Luôn nghe tên "{wakeWord}"
              </span>
              <button 
                onClick={handleTrainWakeWord}
                disabled={isTrainingWakeWord}
                className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-cyan-400 rounded-lg text-sm transition-colors disabled:opacity-50"
              >
                {isTrainingWakeWord ? 'Đang nghe tên mới...' : 'Huấn luyện lại tên gọi'}
              </button>
            </div>
          </div>
        )}
      </div>
      
      {/* Overlay Content */}
      <div className="relative z-10 flex flex-col items-center justify-end w-full max-w-2xl px-6 pb-20">
        
        {/* Language & Voice Selectors */}
        <div className="flex flex-wrap items-center justify-center gap-4 mb-4 z-50">
          <select 
            value={language} 
            onChange={(e) => setLanguage(e.target.value as 'vi-VN' | 'en-US')}
            className="bg-slate-900/50 backdrop-blur-md text-cyan-300 border border-slate-700/50 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-cyan-500 transition-colors"
          >
            <option value="vi-VN">Tiếng Việt</option>
            <option value="en-US">English</option>
          </select>
          <select 
            value={selectedVoiceURI} 
            onChange={(e) => setSelectedVoiceURI(e.target.value)}
            className="bg-slate-900/50 backdrop-blur-md text-cyan-300 border border-slate-700/50 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-cyan-500 transition-colors max-w-[200px] truncate"
          >
            {voices.filter(v => v.lang.startsWith(language.split('-')[0] || 'vi')).map(v => (
              <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>
            ))}
          </select>
        </div>

        {/* Input Mode Toggle */}
        <div className="flex bg-slate-900/40 p-1.5 rounded-full border border-slate-700/30 mb-6 backdrop-blur-xl shadow-xl">
          <button 
            onClick={() => {
              setInputMode('text');
              if (isListeningRef.current && recognitionRef.current) {
                setIsListening(false);
                recognitionRef.current.stop();
              }
            }}
            className={`px-8 py-2.5 rounded-full text-sm font-semibold tracking-wide transition-all duration-300 ${inputMode === 'text' ? 'bg-gradient-to-r from-indigo-500/30 to-violet-500/30 text-indigo-200 shadow-[inset_0_0_12px_rgba(99,102,241,0.2)]' : 'text-slate-400 hover:text-white'}`}
          >
            Văn bản
          </button>
          <button 
            onClick={() => {
              setInputMode('voice');
            }}
            className={`px-8 py-2.5 rounded-full text-sm font-semibold tracking-wide transition-all duration-300 flex items-center gap-2 ${inputMode === 'voice' ? 'bg-gradient-to-r from-fuchsia-500/30 to-pink-500/30 text-fuchsia-200 shadow-[inset_0_0_12px_rgba(217,70,239,0.2)]' : 'text-slate-400 hover:text-white'}`}
          >
            Giọng nói
          </button>
        </div>

        {/* System Response Subtitle */}
        {systemResponse && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none w-full max-w-lg text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="inline-block bg-slate-900/80 backdrop-blur-md border border-fuchsia-500/30 text-fuchsia-100 px-6 py-3 rounded-2xl shadow-[0_0_20px_rgba(217,70,239,0.2)] text-lg font-medium">
              {systemResponse}
            </div>
          </div>
        )}

        {/* Live User Transcription for Voice Debugging */}
        {isListening && inputText && (
          <div className="mb-4 w-full text-center animate-in fade-in duration-300">
            <span className="text-white/50 text-sm font-mono tracking-wide bg-black/40 px-4 py-1 rounded-full backdrop-blur-sm">
              Bạn nói: "{inputText}"
            </span>
          </div>
        )}

        {/* Input Area */}
        <div className="w-full relative group max-w-3xl">
          <div className={`absolute -inset-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-fuchsia-500 rounded-3xl blur-md opacity-20 transition duration-1000 ${isTyping || isListening ? 'opacity-70 animate-pulse' : 'group-hover:opacity-40'}`}></div>
          <div className="relative flex items-center bg-slate-900/60 backdrop-blur-2xl border border-slate-700/50 rounded-3xl shadow-[0_8px_32px_rgba(0,0,0,0.4)] p-3 transition-all min-h-[72px]">
            {inputMode === 'text' ? (
              <input 
                type="text" 
                value={inputText}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Nhập lệnh hoặc câu hỏi cho hệ thống..."
                className="flex-1 bg-transparent border-none text-white px-5 py-3 focus:outline-none focus:ring-0 text-lg placeholder-slate-400/70 font-light"
              />
            ) : (
              <div className="flex-1 px-5 py-3 text-lg flex items-center font-light">
                {isListening ? (
                  <div className="flex items-center gap-4 w-full">
                    {inputText ? (
                      <span className="text-white flex-1">{inputText}</span>
                    ) : (
                      <span className="text-fuchsia-300/80 animate-pulse flex-1">Đang lắng nghe...</span>
                    )}
                    {/* Visualizer bars */}
                    <div className="flex items-end gap-1 h-6">
                      {[...Array(5)].map((_, i) => (
                        <div 
                          key={i} 
                          className="w-1 bg-fuchsia-400 rounded-full animate-pulse" 
                          style={{ 
                            height: `${Math.random() * 100}%`,
                            animationDelay: `${i * 0.1}s`,
                            animationDuration: '0.5s'
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <span className="text-slate-400/80 text-base italic">Bấm vào biểu tượng Micro để kích hoạt nhận diện giọng nói...</span>
                )}
              </div>
            )}
            
            {inputMode === 'voice' && (
              <div className="flex items-center gap-4 ml-2 border-l border-slate-700/50 pl-4 pr-1">
                <div className="flex flex-col gap-1.5">
                  <label className="flex items-center gap-2 text-xs text-cyan-300 cursor-pointer hover:text-cyan-200 transition-colors bg-cyan-950/40 px-3 py-1.5 rounded-lg border border-cyan-800/50">
                    <input 
                      type="checkbox" 
                      checked={isWakeWordMode} 
                      onChange={(e) => {
                        setIsWakeWordMode(e.target.checked);
                        if (isListening && recognitionRef.current) {
                          recognitionRef.current.stop();
                        }
                      }} 
                      className="accent-cyan-400 w-3.5 h-3.5"
                    />
                    Luôn nghe "{wakeWord}"
                  </label>
                  <button 
                    onClick={handleTrainWakeWord}
                    disabled={isTrainingWakeWord}
                    className="text-[10px] text-cyan-400/60 hover:text-cyan-300 text-left px-1 transition-colors uppercase tracking-wider font-semibold"
                  >
                    {isTrainingWakeWord ? 'Đang cập nhật...' : 'Đổi tên gọi'}
                  </button>
                </div>
                <button 
                  onClick={toggleListening}
                  className={`p-4 rounded-2xl transition-all duration-300 flex items-center justify-center ${isListening ? 'bg-gradient-to-br from-fuchsia-500/30 to-purple-600/30 text-fuchsia-300 animate-pulse border border-fuchsia-400/50 shadow-[0_0_24px_rgba(217,70,239,0.4)]' : 'bg-slate-800/80 text-slate-400 border border-slate-700/50 hover:text-cyan-300 hover:bg-slate-700 hover:border-cyan-500/30 hover:shadow-[0_0_16px_rgba(34,211,238,0.2)]'}`}
                  title="Bật/Tắt Micro"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
