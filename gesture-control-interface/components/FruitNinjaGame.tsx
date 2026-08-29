"use client"

import { useState, useEffect, useRef, forwardRef, useImperativeHandle } from "react"
import { Play, ArrowLeft, ArrowRight, Lock, RotateCcw, Trophy, Heart, Volume2, VolumeX, Maximize2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// Types
export interface FruitNinjaGameRef {
  handleGestureSlice: (x: number, y: number) => void;
  triggerSwipeSlice: (direction: "left" | "right" | "random") => void;
}

type LevelConfig = {
  id: number;
  name: string;
  description: string;
  targetScore: number; // 0 for infinite
  spawnInterval: number; // ms
  spawnCountMin: number;
  spawnCountMax: number;
  minSpeedY: number;
  maxSpeedY: number;
  gravity: number;
  fruitRadius: number;
  metaDesc: string;
}

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  active: boolean;
}

type FruitHalf = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  rotSpeed: number;
}

type Fruit = {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  emoji: string;
  color: string;
  rotation: number;
  rotSpeed: number;
  isSliced: boolean;
  half1?: FruitHalf;
  half2?: FruitHalf;
}

type TrailPoint = {
  x: number;
  y: number;
  time: number;
}

type FloatingText = {
  id: string;
  x: number;
  y: number;
  text: string;
  alpha: number;
  scale: number;
  color: string;
}

// Level configurations
const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: "Nivel 1: Iniciación",
    description: "Corte elemental. Frutas lentas y espaciadas para aprender el ritmo.",
    targetScore: 15,
    spawnInterval: 3000,
    spawnCountMin: 1,
    spawnCountMax: 2,
    minSpeedY: -9,
    maxSpeedY: -7,
    gravity: 0.12,
    fruitRadius: 30,
    metaDesc: "Objetivo: Cortar 15 frutas"
  },
  {
    id: 2,
    name: "Nivel 2: Destreza",
    description: "Aceleración media. Grupos pequeños de frutas ascendiendo.",
    targetScore: 30,
    spawnInterval: 2500,
    spawnCountMin: 2,
    spawnCountMax: 3,
    minSpeedY: -10,
    maxSpeedY: -8,
    gravity: 0.14,
    fruitRadius: 28,
    metaDesc: "Objetivo: Cortar 30 frutas"
  },
  {
    id: 3,
    name: "Nivel 3: Precisión",
    description: "Objetivos pequeños. Frutas compactas de alta velocidad.",
    targetScore: 45,
    spawnInterval: 2000,
    spawnCountMin: 2,
    spawnCountMax: 3,
    minSpeedY: -12,
    maxSpeedY: -10,
    gravity: 0.16,
    fruitRadius: 20,
    metaDesc: "Objetivo: Cortar 45 frutas pequeñas"
  },
  {
    id: 4,
    name: "Nivel 4: Velocidad",
    description: "Lanzamientos constantes. Mide tus reflejos con lanzamientos ráfaga.",
    targetScore: 60,
    spawnInterval: 1700,
    spawnCountMin: 3,
    spawnCountMax: 4,
    minSpeedY: -13,
    maxSpeedY: -10,
    gravity: 0.18,
    fruitRadius: 25,
    metaDesc: "Objetivo: Cortar 60 frutas"
  },
  {
    id: 5,
    name: "Nivel 5: Modo Frenesí",
    description: "Caos total de frutas. Ráfagas densas simultáneas.",
    targetScore: 80,
    spawnInterval: 1300,
    spawnCountMin: 4,
    spawnCountMax: 6,
    minSpeedY: -14,
    maxSpeedY: -11,
    gravity: 0.20,
    fruitRadius: 26,
    metaDesc: "Objetivo: Cortar 80 frutas"
  },
  {
    id: 6,
    name: "Modo Infinito",
    description: "Sobrevive tanto como puedas. El juego termina tras perder 3 vidas.",
    targetScore: 0,
    spawnInterval: 2200,
    spawnCountMin: 2,
    spawnCountMax: 4,
    minSpeedY: -11,
    maxSpeedY: -8,
    gravity: 0.15,
    fruitRadius: 27,
    metaDesc: "Objetivo: Puntuación máxima con 3 vidas"
  }
];

const FRUIT_EMOJIS = [
  { emoji: "🍉", color: "#f87171" }, // watermelon - red
  { emoji: "🍎", color: "#ef4444" }, // apple - red
  { emoji: "🍊", color: "#f97316" }, // orange - orange
  { emoji: "🍓", color: "#f43f5e" }, // strawberry - pink/red
  { emoji: "🍌", color: "#eab308" }  // banana - yellow
];

// Sound Synthesizer via Web Audio API (with Throttling)
class SoundSynth {
  private ctx: AudioContext | null = null;
  public isMuted: boolean = false;
  private activeVoices: number = 0;

  private init() {
    if (this.isMuted) return;
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  private playWithThrottle(playFn: () => void, durationMs: number) {
    this.init();
    if (!this.ctx || this.isMuted) return;
    if (this.activeVoices >= 3) return; // Cap concurrent voices at 3
    this.activeVoices++;
    try {
      playFn();
    } catch (e) {
      console.warn("Audio Context execution failed:", e);
    }
    setTimeout(() => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    }, durationMs);
  }

  playWhoosh() {
    this.playWithThrottle(() => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(60, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(600, this.ctx.currentTime + 0.15);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(200, this.ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.15);

      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.12, this.ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

      osc.start(this.ctx.currentTime);
      osc.stop(this.ctx.currentTime + 0.15);
    }, 150);
  }

  playSquish() {
    this.playWithThrottle(() => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      const bufferSize = this.ctx.sampleRate * 0.08;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = buffer;

      const noiseFilter = this.ctx.createBiquadFilter();
      noiseFilter.type = "bandpass";
      noiseFilter.frequency.setValueAtTime(900, now);
      noiseFilter.frequency.exponentialRampToValueAtTime(150, now + 0.08);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.2, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);

      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();

      osc.connect(oscGain);
      oscGain.connect(this.ctx.destination);

      osc.type = "triangle";
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.1);

      oscGain.gain.setValueAtTime(0.18, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      noiseSource.start(now);
      osc.start(now);

      noiseSource.stop(now + 0.08);
      osc.stop(now + 0.1);
    }, 100);
  }

  playCombo(count: number) {
    this.playWithThrottle(() => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const baseFreq = 392; // G4
      const intervals = [0, 2, 4, 7, 9, 12];

      for (let i = 0; i < Math.min(count, 5); i++) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = "sine";
        const factor = Math.pow(2, (intervals[i] || 12) / 12);
        const freq = baseFreq * factor;
        const timeOffset = i * 0.08;

        osc.frequency.setValueAtTime(freq, now + timeOffset);
        gain.gain.setValueAtTime(0.001, now + timeOffset);
        gain.gain.linearRampToValueAtTime(0.08, now + timeOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + timeOffset + 0.22);

        osc.start(now + timeOffset);
        osc.stop(now + timeOffset + 0.22);
      }
    }, 220 + count * 80);
  }
}

const audioSynth = new SoundSynth();

export const FruitNinjaGame = forwardRef<FruitNinjaGameRef, { onGestureSlice?: (gestureId: any) => void }>(
  ({ onGestureSlice }, ref) => {
    // Game States
    const [isPlaying, setIsPlaying] = useState(false);
    const [activeLevel, setActiveLevel] = useState<LevelConfig | null>(null);
    const [activeSlide, setActiveSlide] = useState(0);
    const [score, setScore] = useState(0);
    const [highScore, setHighScore] = useState(0);
    const [lives, setLives] = useState(3);
    const [gameResult, setGameResult] = useState<"win" | "lose" | null>(null);
    const [completedLevels, setCompletedLevels] = useState<number[]>([]);
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);

    // Canvas & Container references
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    // Pre-allocated object pool for 40 particles to prevent Garbage Collection lag spikes
    const preallocatedParticles = Array.from({ length: 40 }, () => ({
      x: 0, y: 0, vx: 0, vy: 0, radius: 0, color: "", alpha: 0, life: 0, active: false
    })) as Particle[];

    // Game loop mutable states
    const stateRef = useRef({
      fruits: [] as Fruit[],
      particles: preallocatedParticles,
      trail: [] as TrailPoint[],
      floatingTexts: [] as FloatingText[],
      score: 0,
      lives: 3,
      slicedInStrokeCount: 0,
      lastStrokeTime: 0,
      isMouseDown: false,
      levelTarget: 15,
      isInfinite: false,
      gameActive: false,
    });

    // Load achievements from localStorage
    useEffect(() => {
      if (typeof window !== "undefined") {
        const savedLevels = localStorage.getItem("ademan_ninja_completed_levels");
        if (savedLevels) {
          try {
            setCompletedLevels(JSON.parse(savedLevels));
          } catch (e) {
            console.error(e);
          }
        }
        const savedRecord = localStorage.getItem("ademan_ninja_record");
        if (savedRecord) {
          setHighScore(parseInt(savedRecord, 10));
        }
        const savedMute = localStorage.getItem("ademan_ninja_muted");
        if (savedMute) {
          const muteValue = savedMute === "true";
          setIsMuted(muteValue);
          audioSynth.isMuted = muteValue;
        }
      }
    }, []);

    // Fullscreen event listener
    useEffect(() => {
      const handleFullscreenChange = () => {
        const isCurrentlyFull = document.fullscreenElement === containerRef.current;
        setIsFullscreen(isCurrentlyFull);
        // Trigger resize
        setTimeout(() => resizeCanvas(), 50);
      };

      document.addEventListener("fullscreenchange", handleFullscreenChange);
      document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
      window.addEventListener("resize", resizeCanvas);

      return () => {
        document.removeEventListener("fullscreenchange", handleFullscreenChange);
        document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
        window.removeEventListener("resize", resizeCanvas);
      };
    }, []);

    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      if (document.fullscreenElement === container) {
        // Find best size fitting window with 8:5 ratio
        const targetAspect = 8 / 5;
        let w = window.innerWidth;
        let h = window.innerHeight;
        if (w / h > targetAspect) {
          w = h * targetAspect;
        } else {
          h = w / targetAspect;
        }
        canvas.width = w;
        canvas.height = h;
      } else {
        canvas.width = 800;
        canvas.height = 500;
      }
    };

    const enterFullscreen = () => {
      if (containerRef.current) {
        const c = containerRef.current;
        if (c.requestFullscreen) {
          c.requestFullscreen();
        } else if ((c as any).webkitRequestFullscreen) {
          (c as any).webkitRequestFullscreen();
        }
      }
    };

    const exitFullscreen = () => {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      }
    };

    const toggleMute = () => {
      const nextMute = !isMuted;
      setIsMuted(nextMute);
      audioSynth.isMuted = nextMute;
      if (typeof window !== "undefined") {
        localStorage.setItem("ademan_ninja_muted", String(nextMute));
      }
    };

    // Carousel keyboard arrows Navigation
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (isPlaying) return;
        if (e.key === "ArrowLeft") {
          setActiveSlide((prev) => Math.max(0, prev - 1));
        } else if (e.key === "ArrowRight") {
          setActiveSlide((prev) => Math.min(LEVELS.length - 1, prev + 1));
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isPlaying]);

    // Expose slice functions
    useImperativeHandle(ref, () => ({
      handleGestureSlice: (x, y) => {
        if (!stateRef.current.gameActive) return;
        registerPoint(x, y);
      },
      triggerSwipeSlice: (direction) => {
        if (!stateRef.current.gameActive || !canvasRef.current) return;
        audioSynth.playWhoosh();
        const canvas = canvasRef.current;
        const pts: { x: number; y: number }[] = [];
        const stepCount = 8;
        
        let startX = 0, startY = 0, endX = 0, endY = 0;
        if (direction === "left") {
          startX = 700; startY = 100;
          endX = 100; endY = 400;
        } else if (direction === "right") {
          startX = 100; startY = 100;
          endX = 700; endY = 400;
        } else {
          startX = Math.random() * 300 + 50;
          startY = Math.random() * 200 + 50;
          endX = startX + 400;
          endY = startY + 200;
        }

        // Interpolate trail points instantly
        for (let i = 0; i <= stepCount; i++) {
          const t = i / stepCount;
          const px = startX + (endX - startX) * t;
          const py = startY + (endY - startY) * t;
          pts.push({ x: px, y: py });
        }

        stateRef.current.slicedInStrokeCount = 0;
        pts.forEach((p) => {
          stateRef.current.trail.push({ x: p.x, y: p.y, time: Date.now() });
          checkCollisions(p.x, p.y);
        });

        if (stateRef.current.slicedInStrokeCount > 1) {
          const comboNum = stateRef.current.slicedInStrokeCount;
          audioSynth.playCombo(comboNum);
          
          const midX = (startX + endX) / 2;
          const midY = (startY + endY) / 2;
          stateRef.current.floatingTexts.push({
            id: crypto.randomUUID(),
            x: midX,
            y: midY - 20,
            text: `Combo x${comboNum}`,
            alpha: 1,
            scale: 1.2,
            color: "#ffffff"
          });
        }
      }
    }));

    const registerPoint = (x: number, y: number) => {
      const now = Date.now();
      
      // If it's a new separate drag stroke, reset combo and play whoosh
      if (now - stateRef.current.lastStrokeTime > 220) {
        if (stateRef.current.slicedInStrokeCount > 1) {
          const count = stateRef.current.slicedInStrokeCount;
          audioSynth.playCombo(count);
          if (stateRef.current.trail.length > 2) {
            const mid = stateRef.current.trail[Math.floor(stateRef.current.trail.length / 2)];
            stateRef.current.floatingTexts.push({
              id: crypto.randomUUID(),
              x: mid.x,
              y: mid.y - 20,
              text: `Combo x${count}`,
              alpha: 1,
              scale: 1.2,
              color: "#ffffff"
            });
          }
        }
        stateRef.current.slicedInStrokeCount = 0;
        audioSynth.playWhoosh();
      }

      stateRef.current.trail.push({ x, y, time: now });
      // Limit trail buffer size to 9 points max
      if (stateRef.current.trail.length > 9) {
        stateRef.current.trail.shift();
      }
      stateRef.current.lastStrokeTime = now;

      checkCollisions(x, y);
    };

    const checkCollisions = (x: number, y: number) => {
      const state = stateRef.current;
      state.fruits.forEach((fruit) => {
        if (fruit.isSliced) return;

        const dist = Math.hypot(fruit.x - x, fruit.y - y);
        if (dist <= fruit.radius + 15) {
          fruit.isSliced = true;
          audioSynth.playSquish();
          state.slicedInStrokeCount++;

          // Splits halves velocities
          fruit.half1 = {
            x: fruit.x,
            y: fruit.y,
            vx: fruit.vx - 2.5,
            vy: fruit.vy - 1,
            rotation: fruit.rotation,
            rotSpeed: -fruit.rotSpeed - 0.05
          };
          fruit.half2 = {
            x: fruit.x,
            y: fruit.y,
            vx: fruit.vx + 2.5,
            vy: fruit.vy - 1,
            rotation: fruit.rotation,
            rotSpeed: fruit.rotSpeed + 0.05
          };

          // Re-use particles from pool (spawn max 6 per cut)
          let particlesSpawned = 0;
          for (let i = 0; i < state.particles.length; i++) {
            if (particlesSpawned >= 6) break;
            const p = state.particles[i];
            if (!p.active) {
              const angle = Math.random() * Math.PI * 2;
              const force = Math.random() * 3.5 + 2;
              p.x = fruit.x;
              p.y = fruit.y;
              p.vx = Math.cos(angle) * force;
              p.vy = Math.sin(angle) * force - 0.8;
              p.radius = Math.random() * 2.5 + 2;
              p.color = fruit.color;
              p.alpha = 1;
              p.life = 1.0;
              p.active = true;
              particlesSpawned++;
            }
          }

          // Floating score text
          state.floatingTexts.push({
            id: crypto.randomUUID(),
            x: fruit.x,
            y: fruit.y - 10,
            text: "+1",
            alpha: 1,
            scale: 1,
            color: "#ffffff"
          });

          // Update scores
          state.score += 1;
          setScore(state.score);

          // Level success verification
          if (!state.isInfinite && state.score >= state.levelTarget) {
            handleGameWin();
          }
        }
      });
    };

    // Render loop and Delta-Time update
    useEffect(() => {
      if (!isPlaying || !activeLevel) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Reset loop variables
      stateRef.current.score = 0;
      stateRef.current.lives = 3;
      stateRef.current.levelTarget = activeLevel.targetScore;
      stateRef.current.isInfinite = activeLevel.id === 6;
      stateRef.current.fruits = [];
      stateRef.current.floatingTexts = [];
      stateRef.current.gameActive = true;
      stateRef.current.slicedInStrokeCount = 0;

      // Reset pre-allocated particles
      stateRef.current.particles.forEach((p) => {
        p.active = false;
      });

      setScore(0);
      setLives(3);
      setGameResult(null);

      // Trigger resize canvas layout
      resizeCanvas();

      let animFrameId: number;
      let spawnerTimerId: NodeJS.Timeout;
      let lastTime = performance.now();

      // Periodic fruit spawner
      const spawnFruit = () => {
        if (!stateRef.current.gameActive) return;
        const count = Math.floor(
          Math.random() * (activeLevel.spawnCountMax - activeLevel.spawnCountMin + 1) +
            activeLevel.spawnCountMin
        );

        for (let i = 0; i < count; i++) {
          // Virtual canvas coordinate dimensions are constant 800x500
          const rx = Math.random() * 480 + 160;
          const ry = 530; // launch from virtual bottom

          const targetX = 400 + (Math.random() * 200 - 100);
          const flightTime = Math.random() * 30 + 40;
          const vx = (targetX - rx) / flightTime;
          const vy = Math.random() * (activeLevel.maxSpeedY - activeLevel.minSpeedY) + activeLevel.minSpeedY;
          
          const selection = FRUIT_EMOJIS[Math.floor(Math.random() * FRUIT_EMOJIS.length)];

          stateRef.current.fruits.push({
            id: crypto.randomUUID(),
            x: rx,
            y: ry,
            vx,
            vy,
            radius: activeLevel.fruitRadius,
            emoji: selection.emoji,
            color: selection.color,
            rotation: Math.random() * Math.PI,
            rotSpeed: Math.random() * 0.08 - 0.04,
            isSliced: false
          });
        }

        const nextTime = activeLevel.spawnInterval * (Math.random() * 0.4 + 0.8);
        spawnerTimerId = setTimeout(spawnFruit, nextTime);
      };

      spawnerTimerId = setTimeout(spawnFruit, 800);

      // Render Frame Callback
      const render = (time: number) => {
        // Delta time normalization (approx 1 at 60fps)
        const dt = Math.min(3.0, (time - lastTime) / 16.666);
        lastTime = time;

        // Clear Canvas Buffer
        ctx.fillStyle = "#09090b";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Scale rendering context to fit actual canvas size while maintaining internal coordinates constant (800x500)
        ctx.save();
        ctx.scale(canvas.width / 800, canvas.height / 500);

        // Draw background layout lines (tactical B&W grid)
        ctx.strokeStyle = "rgba(255, 255, 255, 0.035)";
        ctx.lineWidth = 1;
        const gridSize = 40;
        for (let x = 0; x < 800; x += gridSize) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, 500);
          ctx.stroke();
        }
        for (let y = 0; y < 500; y += gridSize) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(800, y);
          ctx.stroke();
        }

        const state = stateRef.current;

        // 1. Update and Render Particles from Object Pool
        state.particles.forEach((p) => {
          if (!p.active) return;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 0.16 * dt; // gravity
          p.life -= 0.025 * dt;
          p.alpha = Math.max(0, p.life);

          if (p.life <= 0 || p.alpha < 0.05 || p.y > 520) {
            p.active = false;
            return;
          }

          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // 2. Update and Render Fruits
        state.fruits = state.fruits.filter((fruit) => {
          if (!fruit.isSliced) {
            fruit.x += fruit.vx * dt;
            fruit.y += fruit.vy * dt;
            fruit.vy += activeLevel.gravity * dt;
            fruit.rotation += fruit.rotSpeed * dt;

            ctx.save();
            ctx.translate(fruit.x, fruit.y);
            ctx.rotate(fruit.rotation);
            ctx.font = `bold ${fruit.radius * 2}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(fruit.emoji, 0, 0);
            ctx.restore();

            // Offscreen check
            if (fruit.y > 580 && fruit.vy > 0) {
              state.lives -= 1;
              setLives(state.lives);
              if (state.lives <= 0) {
                handleGameOver();
              }
              return false; // delete missed fruit
            }
            return true;
          } else {
            // Sliced halves movement
            const h1 = fruit.half1!;
            const h2 = fruit.half2!;

            h1.x += h1.vx * dt;
            h1.y += h1.vy * dt;
            h1.vy += (activeLevel.gravity + 0.1) * dt;
            h1.rotation += h1.rotSpeed * dt;

            h2.x += h2.vx * dt;
            h2.y += h2.vy * dt;
            h2.vy += (activeLevel.gravity + 0.1) * dt;
            h2.rotation += h2.rotSpeed * dt;

            // Draw half 1 (left)
            ctx.save();
            ctx.translate(h1.x, h1.y);
            ctx.rotate(h1.rotation);
            ctx.beginPath();
            ctx.rect(-fruit.radius, -fruit.radius, fruit.radius, fruit.radius * 2);
            ctx.clip();
            ctx.font = `bold ${fruit.radius * 2}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(fruit.emoji, 0, 0);
            ctx.restore();

            // Draw half 2 (right)
            ctx.save();
            ctx.translate(h2.x, h2.y);
            ctx.rotate(h2.rotation);
            ctx.beginPath();
            ctx.rect(0, -fruit.radius, fruit.radius, fruit.radius * 2);
            ctx.clip();
            ctx.font = `bold ${fruit.radius * 2}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(fruit.emoji, 0, 0);
            ctx.restore();

            // Discard halves earlier when out of bounds to save memory/rendering
            return h1.y < 560 && h2.y < 560;
          }
        });

        // 3. Render Blade Trail (Optimized: No slow shadow blurs)
        const now = Date.now();
        state.trail = state.trail.filter((pt) => now - pt.time < 120);

        if (state.trail.length > 1) {
          ctx.save();
          ctx.lineCap = "round";
          ctx.lineJoin = "round";

          // Glow stroke: thick semi-transparent white
          for (let i = 1; i < state.trail.length; i++) {
            const p1 = state.trail[i - 1];
            const p2 = state.trail[i];
            const age = now - p2.time;
            const ratio = Math.max(0, 1 - age / 120);

            ctx.strokeStyle = `rgba(255, 255, 255, ${ratio * 0.25})`;
            ctx.lineWidth = ratio * 14;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }

          // Core stroke: thin opaque white
          for (let i = 1; i < state.trail.length; i++) {
            const p1 = state.trail[i - 1];
            const p2 = state.trail[i];
            const age = now - p2.time;
            const ratio = Math.max(0, 1 - age / 120);

            ctx.strokeStyle = `rgba(255, 255, 255, ${ratio * 0.95})`;
            ctx.lineWidth = ratio * 5;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 4. Update and Render Floating Texts
        state.floatingTexts = state.floatingTexts.filter((t) => {
          t.y -= 1.2 * dt;
          t.alpha -= 0.025 * dt;

          ctx.save();
          ctx.globalAlpha = Math.max(0, t.alpha);
          ctx.fillStyle = t.color;
          ctx.font = `bold ${Math.round(18 * t.scale)}px monospace`;
          ctx.textAlign = "center";
          ctx.fillText(t.text, t.x, t.y);
          ctx.restore();

          return t.alpha > 0;
        });

        ctx.restore(); // Restore scaled context

        // Request next frame
        if (state.gameActive) {
          animFrameId = requestAnimationFrame(render);
        }
      };

      // Start render loop
      animFrameId = requestAnimationFrame(render);

      return () => {
        stateRef.current.gameActive = false;
        cancelAnimationFrame(animFrameId);
        clearTimeout(spawnerTimerId);
      };
    }, [isPlaying, activeLevel]);

    const handleGameOver = () => {
      stateRef.current.gameActive = false;
      setGameResult("lose");
      setIsPlaying(false);
      exitFullscreen(); // Auto exit fullscreen on game over
      
      if (stateRef.current.isInfinite && stateRef.current.score > highScore) {
        setHighScore(stateRef.current.score);
        if (typeof window !== "undefined") {
          localStorage.setItem("ademan_ninja_record", String(stateRef.current.score));
        }
      }
    };

    const handleGameWin = () => {
      stateRef.current.gameActive = false;
      setGameResult("win");
      setIsPlaying(false);
      exitFullscreen(); // Auto exit fullscreen on win

      if (activeLevel) {
        const nextCompleted = Array.from(new Set([...completedLevels, activeLevel.id]));
        setCompletedLevels(nextCompleted);
        if (typeof window !== "undefined") {
          localStorage.setItem("ademan_ninja_completed_levels", JSON.stringify(nextCompleted));
        }
      }
    };

    const nextSlide = () => {
      setActiveSlide((prev) => Math.min(LEVELS.length - 1, prev + 1));
    };

    const prevSlide = () => {
      setActiveSlide((prev) => Math.max(0, prev - 1));
    };

    const startGame = (lvl: LevelConfig) => {
      setActiveLevel(lvl);
      setIsPlaying(true);
      // Native Fullscreen API synchronous call
      enterFullscreen();
    };

    const exitGame = () => {
      setIsPlaying(false);
      setActiveLevel(null);
      setGameResult(null);
      exitFullscreen();
    };

    // Pointer events coordinate scaling to 800x500 virtual screen
    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.pointerType !== "mouse") {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const scaleX = 800 / rect.width;
      const scaleY = 500 / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;

      stateRef.current.trail = [];
      registerPoint(x, y);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const scaleX = 800 / rect.width;
      const scaleY = 500 / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;

      const state = stateRef.current;
      const lastPt = state.trail[state.trail.length - 1];
      let distance = 0;
      if (lastPt) {
        distance = Math.hypot(x - lastPt.x, y - lastPt.y);
      }

      // Slice on hover movement with threshold (> 3.5 pixels) to filter stationary hover
      if (!lastPt || distance > 3.5) {
        registerPoint(x, y);
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.pointerType !== "mouse") {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch (err) {
          // pointer capture might already be released
        }
      }
      
      if (stateRef.current.slicedInStrokeCount > 1) {
        const count = stateRef.current.slicedInStrokeCount;
        audioSynth.playCombo(count);
        if (stateRef.current.trail.length > 2) {
          const mid = stateRef.current.trail[Math.floor(stateRef.current.trail.length / 2)];
          stateRef.current.floatingTexts.push({
            id: crypto.randomUUID(),
            x: mid.x,
            y: mid.y - 20,
            text: `Combo x${count}`,
            alpha: 1,
            scale: 1.2,
            color: "#ffffff"
          });
        }
      }
      stateRef.current.slicedInStrokeCount = 0;
    };

    const handlePointerLeave = () => {
      stateRef.current.trail = [];
    };

    const slideLevel = LEVELS[activeSlide];
    const isUnlocked = activeSlide === 0 || activeSlide === 5 || completedLevels.includes(slideLevel.id - 1);

    return (
      <div ref={containerRef} className="w-full flex flex-col items-center justify-center select-none bg-zinc-950 p-2 md:p-6 rounded-2xl border border-zinc-800 relative">
        
        {/* Escape Fullscreen Floating Button */}
        {isFullscreen && isPlaying && (
          <Button
            variant="outline"
            size="sm"
            onClick={exitGame}
            className="absolute top-4 right-4 z-50 border-zinc-850 bg-zinc-900/90 text-white hover:bg-zinc-800 text-xs px-3 shadow-md"
          >
            Mudar a Menú (Esc)
          </Button>
        )}

        {/* Top bar controls */}
        {!isFullscreen && (
          <div className="w-full max-w-4xl flex items-center justify-between mb-4 px-2">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold tracking-wide text-zinc-300 font-mono">
                {isPlaying && activeLevel ? activeLevel.name : "MODO JUEGO - ARCADE"}
              </h2>
              {isPlaying && activeLevel && activeLevel.id !== 6 && (
                <span className="rounded-full bg-zinc-900 border border-zinc-800 px-3 py-0.5 font-mono text-[10px] uppercase text-zinc-400">
                  {score} / {activeLevel.targetScore} cortes
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                onClick={toggleMute}
                className="border-zinc-800 text-zinc-400 hover:text-white bg-zinc-900"
              >
                {isMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
              </Button>
              {isPlaying && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={exitGame}
                  className="border-zinc-800 text-xs text-white bg-zinc-900 hover:bg-zinc-800"
                >
                  Salir al Menú
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Game Canvas Board */}
        <div 
          className={cn(
            "w-full max-w-4xl relative overflow-hidden flex flex-col justify-center items-center rounded-xl",
            isFullscreen 
              ? "w-screen h-screen rounded-none border-none bg-zinc-950 flex justify-center items-center" 
              : "min-h-[460px] aspect-[8/5] bg-zinc-950 border border-zinc-800"
          )}
        >
          {!isPlaying ? (
            /* Level Select Menu Carousel Screen */
            <div className="w-full h-full flex flex-col items-center justify-between p-8 text-center bg-zinc-950 relative">
              <div className="absolute inset-0 tactical-grid opacity-20 pointer-events-none" />

              <div className="z-10 mt-2">
                <span className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1 text-[0.65rem] font-mono uppercase tracking-[0.2em] text-zinc-400">
                  Entrenamiento Gestual
                </span>
                <h1 className="text-2xl font-bold tracking-tight text-white mt-3">
                  Fruit Ninja Arcade
                </h1>
                <p className="text-xs text-zinc-400 max-w-sm mx-auto mt-1.5 leading-relaxed">
                  Corta frutas rebanándolas con tu cursor de ratón o simulando ademanes gestuales.
                </p>
              </div>

              {/* Carousel navigation slide */}
              <div className="z-10 w-full flex items-center justify-between max-w-lg my-4">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={prevSlide}
                  disabled={activeSlide === 0}
                  className="border-zinc-800 bg-zinc-900 text-white disabled:opacity-30 disabled:pointer-events-none"
                >
                  <ArrowLeft className="size-4" />
                </Button>

                {/* Level card content */}
                <div className="flex-1 mx-6 rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 backdrop-blur-sm min-h-[160px] flex flex-col justify-between items-center relative">
                  {!isUnlocked && (
                    <div className="absolute inset-0 rounded-xl bg-black/80 flex flex-col items-center justify-center text-zinc-500 gap-2 z-20">
                      <Lock className="size-6 text-zinc-400" />
                      <span className="text-[10px] font-mono uppercase tracking-wider">Nivel Bloqueado</span>
                      <span className="text-[9px] text-zinc-500">Completa el nivel anterior para desbloquear</span>
                    </div>
                  )}

                  <div className="text-center">
                    <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest">
                      {slideLevel.id === 6 ? "Modo Libre" : `Nivel ${slideLevel.id}`}
                    </span>
                    <h3 className="text-lg font-bold text-white mt-1">{slideLevel.name}</h3>
                    <p className="text-xs text-zinc-400 mt-2 max-w-[240px] leading-relaxed">
                      {slideLevel.description}
                    </p>
                  </div>

                  <div className="mt-4 font-mono text-[10px] text-white bg-zinc-800/80 px-3 py-1 rounded-md border border-zinc-700">
                    {slideLevel.metaDesc}
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="icon"
                  onClick={nextSlide}
                  disabled={activeSlide === LEVELS.length - 1}
                  className="border-zinc-800 bg-zinc-900 text-white disabled:opacity-30 disabled:pointer-events-none"
                >
                  <ArrowRight className="size-4" />
                </Button>
              </div>

              {/* Carousel indicator dots */}
              <div className="z-10 flex gap-1.5 justify-center mb-2">
                {LEVELS.map((_, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      "size-1.5 rounded-full transition-all",
                      idx === activeSlide ? "bg-white w-4" : "bg-zinc-800"
                    )}
                  />
                ))}
              </div>

              {/* Start Level CTA Button */}
              <div className="z-10 w-full max-w-xs mt-2 mb-2">
                {isUnlocked ? (
                  <Button
                    onClick={() => startGame(slideLevel)}
                    className="w-full bg-white text-black hover:bg-zinc-200 gap-2 text-xs py-5"
                  >
                    <Play className="size-4 fill-current" />
                    Iniciar Nivel
                  </Button>
                ) : (
                  <Button
                    disabled
                    className="w-full bg-zinc-800 text-zinc-500 border border-zinc-700 cursor-not-allowed text-xs py-5"
                  >
                    <Lock className="size-4 mr-2" />
                    Nivel Bloqueado
                  </Button>
                )}
              </div>
            </div>
          ) : (
            /* Active gameplay canvas */
            <div className="w-full h-full relative cursor-crosshair flex items-center justify-center">
              
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerLeave}
                className={cn(
                  "bg-zinc-950",
                  isFullscreen ? "max-w-full max-h-full object-contain" : "w-full h-full block"
                )}
              />

              {/* Score HUD Overlay */}
              <div className="absolute top-4 left-4 pointer-events-none flex flex-col font-mono text-white gap-0.5">
                <span className="text-[10px] text-zinc-500 uppercase tracking-widest">PUNTUACIÓN</span>
                <span className="text-2xl font-bold">{score}</span>
              </div>

              {/* Target / Lives HUD Overlay */}
              <div className="absolute top-4 right-4 pointer-events-none flex flex-col items-end font-mono text-white gap-0.5">
                {activeLevel.id === 6 ? (
                  <>
                    <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">VIDAS</span>
                    <span className="text-sm flex gap-1 mt-1 text-white select-none">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <span key={i} className="text-base select-none">
                          {i < lives ? "●" : "○"}
                        </span>
                      ))}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[10px] text-zinc-500 uppercase tracking-widest">META</span>
                    <span className="text-sm font-semibold">{activeLevel.targetScore} cortes</span>
                  </>
                )}
              </div>

              {/* Record Record (Infinite Mode) */}
              {activeLevel.id === 6 && highScore > 0 && (
                <div className="absolute bottom-4 left-4 pointer-events-none flex items-center gap-1.5 font-mono text-zinc-500 text-[10px]">
                  <Trophy className="size-3" />
                  <span>RÉCORD: {highScore}</span>
                </div>
              )}
            </div>
          )}

          {/* Game Over / Win Result screen */}
          {gameResult && (
            <div className="absolute inset-0 bg-black/95 flex flex-col justify-center items-center text-center p-8 z-30 animate-fade-in">
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-1 text-[0.65rem] font-mono uppercase tracking-[0.2em] text-zinc-400">
                Fin de la Partida
              </span>
              
              {gameResult === "win" ? (
                <>
                  <h1 className="text-3xl font-bold tracking-tight text-white mt-4">
                    ¡Nivel Completado!
                  </h1>
                  <p className="text-sm text-zinc-400 mt-2 max-w-sm leading-relaxed">
                    Excelente coordinación gestual. Lograste rebanar {score} frutas a tiempo y has desbloqueado el siguiente nivel.
                  </p>
                </>
              ) : (
                <>
                  <h1 className="text-3xl font-bold tracking-tight text-white mt-4">
                    ¡Se acabaron las Vidas!
                  </h1>
                  <p className="text-sm text-zinc-400 mt-2 max-w-sm leading-relaxed">
                    Buen intento. Obtuviste un puntaje total de {score} cortes. ¡Sigue entrenando tus ademanes!
                  </p>
                </>
              )}

              <div className="flex gap-4 mt-8 w-full max-w-xs justify-center">
                <Button
                  onClick={() => activeLevel && startGame(activeLevel)}
                  className="flex-1 bg-white text-black hover:bg-zinc-200 text-xs py-4"
                >
                  <RotateCcw className="size-4 mr-2" />
                  Reintentar
                </Button>
                <Button
                  onClick={exitGame}
                  variant="outline"
                  className="flex-1 border-zinc-800 bg-zinc-900 text-white hover:bg-zinc-850 text-xs py-4"
                >
                  Ver Niveles
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Help section */}
        {!isFullscreen && (
          <div className="w-full max-w-4xl border border-zinc-800 rounded-xl bg-zinc-900/60 p-4 mt-4 font-mono text-[10px] text-zinc-400 flex items-start gap-3">
            <Trophy className="size-4 shrink-0 text-white mt-0.5" />
            <div className="flex-1">
              <span className="text-white font-semibold">Tip de Calibración:</span> Si usas simulaciones de gestos desde el panel, las tarjetas de ademán simularán tajos directos en el Canvas. También puedes deslizar el puntero directamente para jugar de forma dual.
            </div>
          </div>
        )}
      </div>
    );
  }
);

FruitNinjaGame.displayName = "FruitNinjaGame";
