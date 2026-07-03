/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  Trophy, 
  Flame, 
  Award, 
  CheckCircle, 
  AlertTriangle, 
  BookOpen, 
  Send, 
  RefreshCw, 
  Compass, 
  HelpCircle, 
  Code, 
  Copy, 
  ArrowRight, 
  Check, 
  Zap,
  Sliders,
  ChevronRight,
  Info,
  Layers,
  ThumbsUp,
  Brain
} from 'lucide-react';
import { LESSONS } from './data/lessons';
import { Mission, EvaluationResult, UserProgress } from './types';

export default function App() {
  // Modes: 'tutorial' | 'missions' | 'sandbox'
  const [activeTab, setActiveTab] = useState<'tutorial' | 'missions' | 'sandbox'>('tutorial');
  
  // State for Missions
  const [missions, setMissions] = useState<Mission[]>([]);
  const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
  
  // State for Tutorials
  const [selectedLessonId, setSelectedLessonId] = useState<string>("role-persona");
  const [tutorialPrompt, setTutorialPrompt] = useState<string>("");
  const [tutorialGoal, setTutorialGoal] = useState<string>("");

  // Sandbox State
  const [sandboxPrompt, setSandboxPrompt] = useState<string>("");
  const [sandboxGoal, setSandboxGoal] = useState<string>("เขียนบทความสรุปสั้นๆ สไตล์คุยสนุก");

  // Shared Playground Editor State (active prompt being worked on)
  const [userPrompt, setUserPrompt] = useState<string>("");
  
  // API Evaluation status
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);
  const [evaluationResult, setEvaluationResult] = useState<EvaluationResult | null>(null);

  // User Progress and Gamification
  const [progress, setProgress] = useState<UserProgress>({
    completedMissions: {},
    totalPoints: 120, // default starting points
    badges: ["มือใหม่หัดพิมพ์"]
  });
  const [streak, setStreak] = useState<number>(1);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [showNotification, setShowNotification] = useState<{message: string, type: 'success' | 'info'} | null>(null);

  // Load Initial Data (Missions & Progress)
  useEffect(() => {
    // Load local storage progress
    const savedProgress = localStorage.getItem('prompt_lab_progress');
    const savedStreak = localStorage.getItem('prompt_lab_streak');
    if (savedProgress) {
      try {
        setProgress(JSON.parse(savedProgress));
      } catch (e) {
        console.error("Error reading progress", e);
      }
    }
    if (savedStreak) {
      setStreak(parseInt(savedStreak, 10));
    }

    // Fetch missions from our Express API
    fetchMissions();
  }, []);

  const fetchMissions = async () => {
    try {
      const response = await fetch('/api/missions');
      const json = await response.json();
      if (json.success && json.missions) {
        setMissions(json.missions);
        // Default select first mission
        if (json.missions.length > 0) {
          setSelectedMission(json.missions[0]);
        }
      }
    } catch (error) {
      console.error("Error fetching missions", error);
    }
  };

  const saveProgress = (newProgress: UserProgress) => {
    setProgress(newProgress);
    localStorage.setItem('prompt_lab_progress', JSON.stringify(newProgress));
  };

  // Switch tab and sync initial prompts
  const handleTabChange = (tab: 'tutorial' | 'missions' | 'sandbox') => {
    setActiveTab(tab);
    setEvaluationResult(null);
    setEvaluationError(null);
    
    if (tab === 'tutorial') {
      const activeLesson = LESSONS.find(l => l.id === selectedLessonId);
      setUserPrompt(activeLesson?.sections[0].exampleOk || "");
    } else if (tab === 'missions' && selectedMission) {
      setUserPrompt("");
    } else if (tab === 'sandbox') {
      setUserPrompt(sandboxPrompt || "คุณคือผู้เชี่ยวชาญด้าน... ช่วย...");
    }
  };

  // Sync lesson select
  const selectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    setEvaluationResult(null);
    setEvaluationError(null);
    const lesson = LESSONS.find(l => l.id === lessonId);
    if (lesson) {
      setUserPrompt(lesson.sections[0].exampleOk);
    }
  };

  // Sync mission select
  const selectMission = (mission: Mission) => {
    setSelectedMission(mission);
    setEvaluationResult(null);
    setEvaluationError(null);
    setUserPrompt("");
  };

  // Submit Prompt for AI evaluation
  const handleEvaluate = async () => {
    if (!userPrompt.trim()) {
      triggerNotification("กรุณากรอก Prompt ของคุณก่อนส่งวิเคราะห์นะจ๊ะ!", "info");
      return;
    }

    setIsEvaluating(true);
    setEvaluationError(null);
    setEvaluationResult(null);

    const isFreeSandbox = activeTab === 'sandbox' || activeTab === 'tutorial';
    const payload = {
      missionId: activeTab === 'missions' ? selectedMission?.id : selectedLessonId,
      userPrompt: userPrompt,
      isFreeSandbox: isFreeSandbox,
      targetGoal: activeTab === 'sandbox' ? sandboxGoal : `เรียนรู้เนื้อเรื่อง: ${selectedLessonId}`
    };

    try {
      const response = await fetch('/api/evaluate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      
      if (result.success && result.data) {
        setEvaluationResult(result.data);
        
        // Handle gamification scores
        if (activeTab === 'missions' && selectedMission) {
          const score = result.data.score_total;
          const currentHighScore = progress.completedMissions[selectedMission.id] || 0;
          
          if (score > currentHighScore) {
            const updatedCompleted = {
              ...progress.completedMissions,
              [selectedMission.id]: score
            };
            
            // Calculate new total points
            const scoreDiff = score - currentHighScore;
            const extraPoints = scoreDiff * 10; // 10 XP per point increase
            const newPoints = progress.totalPoints + extraPoints;
            
            // Badges unlocking logic
            const newBadges = [...progress.badges];
            if (newPoints >= 200 && !newBadges.includes("นักวิศวกรรมข้อมูล")) {
              newBadges.push("นักวิศวกรรมข้อมูล");
              triggerNotification("🎉 ปลดล็อกตราเกียรติยศใหม่: นักวิศวกรรมข้อมูล!", "success");
            }
            if (newPoints >= 400 && !newBadges.includes("ปรมาจารย์สร้างสรรค์")) {
              newBadges.push("ปรมาจารย์สร้างสรรค์");
              triggerNotification("🏆 ปลดล็อกตราเกียรติยศใหม่: ปรมาจารย์สร้างสรรค์!", "success");
            }
            if (score >= 90 && !newBadges.includes("นักคิดคำสั่งระดับท็อป")) {
              newBadges.push("นักคิดคำสั่งระดับท็อป");
              triggerNotification("🔥 ปลดล็อกตราเกียรติยศใหม่: นักคิดคำสั่งระดับท็อป!", "success");
            }

            const updatedProgress = {
              completedMissions: updatedCompleted,
              totalPoints: newPoints,
              badges: newBadges
            };
            
            saveProgress(updatedProgress);
            
            // Increment streak optionally
            const newStreak = streak + 1;
            setStreak(newStreak);
            localStorage.setItem('prompt_lab_streak', newStreak.toString());
          }
        } else {
          // sandbox/tutorial points
          const newPoints = progress.totalPoints + 15; // 15 XP for practicing
          const updatedProgress = {
            ...progress,
            totalPoints: newPoints
          };
          saveProgress(updatedProgress);
        }
      } else {
        setEvaluationError(result.error || "ไม่สามารถวิเคราะห์ผลลัพธ์ได้ในขณะนี้");
      }
    } catch (err: any) {
      console.error("Evaluation request error:", err);
      setEvaluationError("เกิดข้อผิดพลาดในการติดต่อระบบหลังบ้านหลัก");
    } finally {
      setIsEvaluating(false);
    }
  };

  const triggerNotification = (message: string, type: 'success' | 'info') => {
    setShowNotification({ message, type });
    setTimeout(() => {
      setShowNotification(null);
    }, 4000);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedPrompt(true);
    triggerNotification("คัดลอกคำสั่งไปยังคลิปบอร์ดแล้ว!", "success");
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  // Helper buttons to append structure to the prompt
  const injectBoilerplate = (type: string) => {
    let textToAppend = "";
    switch (type) {
      case "role":
        textToAppend = "\n[สวมบทบาท]: คุณคือผู้เชี่ยวชาญผู้มีประสบการณ์ด้านนี้โดยตรง มีน้ำเสียงอบอุ่นและเป็นกันเอง";
        break;
      case "constraint":
        textToAppend = "\n[เงื่อนไขหลัก]: อธิบายสั้นๆ กระชับ ห้ามเขียนประโยคซ้ำซ้อน และแสดงข้อมูลเป็นข้อๆ (Bullet Points)";
        break;
      case "example":
        textToAppend = "\n[ตัวอย่างรูปแบบผลลัพธ์]:\n1. ข้อมูลวิเคราะห์แรก\n2. ประเด็นที่สำคัญอย่างย่อย";
        break;
      default:
        break;
    }
    setUserPrompt(prev => prev + textToAppend);
    triggerNotification("แทรกคำสั่งช่วยเหลือแล้ว!", "info");
  };

  // Score status configuration (color and text label based on rating)
  const getScoreRating = (score: number) => {
    if (score >= 90) return { label: "ปรมาจารย์วิศวกร (Prompt Master)", color: "text-emerald-500 bg-emerald-500/10 border-emerald-500/30" };
    if (score >= 75) return { label: "ผู้ชำนาญการ (Advanced Creator)", color: "text-blue-500 bg-blue-500/10 border-blue-500/30" };
    if (score >= 50) return { label: "นักเรียนฝึกหัด (Skillful Student)", color: "text-amber-500 bg-amber-500/10 border-amber-500/30" };
    return { label: "มือใหม่ริเริ่มพิมพ์ (Beginner Apprentice)", color: "text-pink-500 bg-pink-500/10 border-pink-500/30" };
  };

  const currentLesson = LESSONS.find(l => l.id === selectedLessonId);

  return (
    <div id="prompt-lab-root" className="min-h-screen bg-[#f3f5fc] text-slate-800 flex flex-col font-sans select-none antialiased">
      {/* Toast Notification */}
      {showNotification && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-6 py-4 rounded-2xl shadow-2xl border-2 transition-all duration-300 transform translate-y-0 scale-100 ${
          showNotification.type === 'success' 
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
            : 'bg-indigo-50 border-indigo-200 text-indigo-800'
        }`}>
          {showNotification.type === 'success' ? <CheckCircle className="w-5 h-5 text-emerald-600" /> : <Info className="w-5 h-5 text-indigo-600" />}
          <span className="font-bold text-sm">{showNotification.message}</span>
        </div>
      )}

      {/* Top Header Banner */}
      <header id="app-header" className="sticky top-0 z-40 bg-white border-b-4 border-indigo-100 px-4 md:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white font-black text-2xl shadow-[0_4px_0_rgba(49,46,129,1)] transition-transform hover:scale-105">
            P
          </div>
          <div>
            <h1 className="text-2xl font-black text-indigo-950 tracking-tight flex items-center gap-2">
              PROMPT<span className="text-pink-500 font-extrabold px-1.5 py-0.5 rounded-lg bg-pink-100 text-sm">LAB</span>
            </h1>
            <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest hidden md:block">Interactive AI Studio</p>
          </div>
        </div>

        {/* Gamification Indicator */}
        <div className="flex items-center gap-3 md:gap-5">
          {/* Daily Streak */}
          <div className="flex items-center gap-2 bg-pink-50 px-4 py-2.5 rounded-2xl border-2 border-pink-100 shadow-sm">
            <span className="text-xl">🔥</span>
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-pink-400 uppercase leading-none">ความต่อเนื่อง</span>
              <span className="text-sm font-black text-pink-700 leading-tight">{streak} วันติดกัน</span>
            </div>
          </div>

          {/* User Score XP */}
          <div className="flex items-center gap-2 bg-yellow-50 px-4 py-2.5 rounded-2xl border-2 border-yellow-200 shadow-sm">
            <span className="text-xl">🏆</span>
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-yellow-600 uppercase leading-none">คะแนนสะสม</span>
              <span className="text-sm font-black text-yellow-800 leading-tight">{progress.totalPoints} XP</span>
            </div>
          </div>

          {/* User Badges Avatar */}
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-pink-500 rounded-full border-2 border-white shadow-[0_3px_0_rgba(99,102,241,0.2)] flex items-center justify-center">
              <span className="text-sm text-white font-bold">🎓</span>
            </div>
            <div className="hidden lg:flex flex-col">
              <span className="text-xs font-bold text-slate-800">{localStorage.getItem('user_display_name') || 'ผู้เรียน Prompt'}</span>
              <span className="text-[9px] font-black text-indigo-500 uppercase">
                {progress.badges[progress.badges.length - 1] || 'เด็กวิทย์หัดโค้ด'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Interactive Nav Bar (Mode Selector) */}
      <section className="bg-gradient-to-r from-indigo-900 via-indigo-950 to-slate-900 text-white px-4 py-6 md:py-8 shadow-inner">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <span className="text-xs font-black text-pink-400 tracking-widest uppercase block mb-1">ยินดีต้อนรับสู่สตูดิโอการศึกษาคำสั่ง</span>
            <h2 className="text-2xl md:text-3xl font-black tracking-tight text-white">
              สร้างทักษะควบคุม AI ด้วยพลังแห่งวิศวกรรมคำสั่ง 🚀
            </h2>
            <p className="text-indigo-200 text-sm mt-1 max-w-2xl font-normal">
              เรียนรู้กฎสี่ข้อมหัศจรรย์: การตั้งบทบาท, การระบุบริบทดิบ, คำสั่งเฉพาะทาง และข้อบังคับรูปแบบผลลัพธ์
            </p>
          </div>

          {/* Tab Button Container with playfulness styling */}
          <div className="flex bg-indigo-950/80 p-1.5 rounded-2xl border-2 border-indigo-800/60 self-start md:self-center">
            <button 
              onClick={() => handleTabChange('tutorial')}
              className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all ${
                activeTab === 'tutorial' 
                  ? 'bg-indigo-600 text-white shadow-[0_3px_0_rgba(49,46,129,1)]' 
                  : 'text-indigo-300 hover:text-white hover:bg-indigo-900/40'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>เรียนรู้ทีละขั้นตอน</span>
            </button>
            <button 
              onClick={() => handleTabChange('missions')}
              className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all ${
                activeTab === 'missions' 
                  ? 'bg-pink-600 text-white shadow-[0_3px_0_rgba(157,23,77,1)]' 
                  : 'text-indigo-300 hover:text-white hover:bg-indigo-900/40'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>ตะลุยภารกิจจริง</span>
            </button>
            <button 
              onClick={() => handleTabChange('sandbox')}
              className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all ${
                activeTab === 'sandbox' 
                  ? 'bg-amber-600 text-white shadow-[0_3px_0_rgba(146,64,14,1)]' 
                  : 'text-indigo-300 hover:text-white hover:bg-indigo-900/40'
              }`}
            >
              <Brain className="w-4 h-4" />
              <span>ลานเล่นอิสระ (Sandbox)</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Grid View */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN - Practice, Lectures, Goals */}
        <section className="lg:col-span-7 flex flex-col gap-6">

          {/* 1. TUTORIAL TAB AREA */}
          {activeTab === 'tutorial' && (
            <div className="bg-white rounded-3xl p-6 md:p-8 border-b-8 border-indigo-100 shadow-xl flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <span className="bg-indigo-600 text-white px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase self-start shadow-sm">
                  101 LECTURE & PRACTICE
                </span>
                <h3 className="text-xl md:text-2xl font-black text-slate-900">ทักษะวิศวกรรมคำสั่งพื้นฐานทั้ง 4 คอร์ส</h3>
                <p className="text-slate-500 text-sm">เลือกหัวข้อบทเรียนเพื่อเจาะลึกทฤษฎี ตัวอย่างที่ดีและไม่ดี พร้อมทดลองเขียนฝึกซ้อมส่งประเมินคะแนน</p>
              </div>

              {/* Grid of Tutorial Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {LESSONS.map((lesson) => (
                  <button
                    key={lesson.id}
                    onClick={() => selectLesson(lesson.id)}
                    className={`p-4 rounded-2xl border-2 text-left transition-all relative overflow-hidden ${
                      selectedLessonId === lesson.id
                        ? 'bg-indigo-50/60 border-indigo-600 shadow-md ring-2 ring-indigo-500/20'
                        : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${lesson.color} flex items-center justify-center text-white shadow-sm flex-shrink-0`}>
                        {lesson.id === 'role-persona' && <Award className="w-5 h-5" />}
                        {lesson.id === 'context-details' && <Compass className="w-5 h-5" />}
                        {lesson.id === 'task-instruction' && <Zap className="w-5 h-5" />}
                        {lesson.id === 'constraints-formats' && <Sliders className="w-5 h-5" />}
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm leading-tight">{lesson.title}</h4>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{lesson.summary}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Selected Lesson Details View */}
              {currentLesson && (
                <div className="bg-slate-50 rounded-2xl p-5 border-2 border-slate-100 space-y-4">
                  <div className="flex items-center gap-2 border-b-2 border-slate-200/50 pb-2">
                    <span className="text-xl">💡</span>
                    <h4 className="font-black text-indigo-950 text-base">แก่นสารของบทเรียน: {currentLesson.title}</h4>
                  </div>

                  <div className="space-y-4">
                    {currentLesson.sections.map((section, idx) => (
                      <div key={idx} className="space-y-1.5 text-sm">
                        <h5 className="font-bold text-slate-800">{section.title}</h5>
                        <p className="text-slate-600 leading-relaxed text-xs">{section.content}</p>
                        
                        {/* Examples Comparison */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2 pt-2">
                          <div className="bg-rose-50 border-2 border-rose-100 rounded-xl p-3 text-xs">
                            <span className="text-xs font-black text-rose-600 block mb-1">🔴 ตัวอย่างที่กำกวม (ทั่วไป)</span>
                            <p className="text-rose-950 italic">"{section.exampleOk}"</p>
                          </div>
                          <div className="bg-emerald-50 border-2 border-emerald-100 rounded-xl p-3 text-xs">
                            <span className="text-xs font-black text-emerald-600 block mb-1">🟢 ตัวอย่างที่เจาะจง (มีพลัง)</span>
                            <p className="text-emerald-950 italic">"{section.exampleBetter}"</p>
                            <button 
                              onClick={() => {
                                setUserPrompt(section.exampleBetter);
                                triggerNotification("นำเข้าตัวอย่างที่ดีเข้าไปยังหน้ากระดาษพิมพ์แล้ว!", "success");
                              }}
                              className="mt-2 text-[10px] font-bold text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1"
                            >
                              ลองนำตัวอย่างนี้ไปทดลองวิเคราะห์ <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. MISSIONS TAB AREA */}
          {activeTab === 'missions' && (
            <div className="bg-white rounded-3xl p-6 md:p-8 border-b-8 border-indigo-100 shadow-xl flex flex-col gap-6">
              <div className="flex flex-col gap-1.5">
                <span className="bg-pink-600 text-white px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase self-start shadow-sm">
                  PROMPT ENGINEERING QUESTS
                </span>
                <h3 className="text-xl md:text-2xl font-black text-slate-900">ท้าทายสมรภูมิภารกิจจำลอง</h3>
                <p className="text-slate-500 text-sm">
                  ทดสอบทักษะการสั่งการขั้นสูงด้วยภารกิจที่กำหนดโจทย์ บริบท และเงื่อนไขที่ยากขึ้นเพื่อล่า XP สูงสุด
                </p>
              </div>

              {/* Missions Grid list */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {missions.length > 0 ? (
                  missions.map((mission) => {
                    const highScore = progress.completedMissions[mission.id];
                    const isCompleted = highScore !== undefined;
                    return (
                      <button
                        key={mission.id}
                        onClick={() => selectMission(mission)}
                        className={`p-4 rounded-2xl border-2 text-left transition-all flex flex-col justify-between ${
                          selectedMission?.id === mission.id
                            ? 'bg-pink-50/50 border-pink-500 shadow-md ring-2 ring-pink-500/10'
                            : 'bg-white hover:bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${
                              mission.difficulty.includes("ง่าย") 
                                ? 'bg-emerald-100 text-emerald-800' 
                                : mission.difficulty.includes("ปานกลาง")
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}>
                              ระดับ {mission.difficulty}
                            </span>
                            {isCompleted && (
                              <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 flex items-center gap-1">
                                <Check className="w-3 h-3 stroke-[3]" /> {highScore} คะแนน
                              </span>
                            )}
                          </div>
                          <h4 className="font-extrabold text-slate-900 text-sm leading-tight line-clamp-2">{mission.title}</h4>
                          <p className="text-xs text-slate-500 line-clamp-2">{mission.description}</p>
                        </div>
                        <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-bold">
                          <span>{mission.category}</span>
                          <span className="text-pink-600 hover:underline flex items-center gap-1">
                            เริ่มเล่นด่านนี้ <ChevronRight className="w-3 h-3" />
                          </span>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <div className="col-span-2 text-center py-6 text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" />
                    กำลังเรียกข้อมูลด่านภารกิจหลังบ้าน...
                  </div>
                )}
              </div>

              {/* Active Selected Mission Requirements */}
              {selectedMission && (
                <div className="bg-indigo-50 border-2 border-indigo-100 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center gap-2 border-b border-indigo-200/50 pb-2">
                    <span className="text-xl">🎯</span>
                    <div>
                      <h4 className="font-black text-indigo-950 text-base leading-tight">โจทย์ปัจจุบัน: {selectedMission.title}</h4>
                      <p className="text-xs text-indigo-500 font-bold mt-0.5">{selectedMission.description}</p>
                    </div>
                  </div>

                  <div className="space-y-3 text-xs leading-relaxed text-indigo-900">
                    <div>
                      <strong className="block text-[11px] uppercase text-indigo-500 tracking-wider">บริบท/ข้อมูลนำเข้า (Raw Data context):</strong>
                      <div className="bg-white/80 p-3 rounded-xl border border-indigo-100 mt-1 italic max-h-24 overflow-y-auto">
                        "{selectedMission.context}"
                      </div>
                    </div>

                    <div>
                      <strong className="block text-[11px] uppercase text-indigo-500 tracking-wider">กฎเกณฑ์เงื่อนไขบังคับ (Mission Requirements):</strong>
                      <ul className="list-disc pl-5 space-y-1 mt-1 font-semibold">
                        {selectedMission.requirements.map((req, index) => (
                          <li key={index}>{req}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. SANDBOX TAB AREA */}
          {activeTab === 'sandbox' && (
            <div className="bg-white rounded-3xl p-6 md:p-8 border-b-8 border-indigo-100 shadow-xl flex flex-col gap-6">
              <div className="flex flex-col gap-1.5">
                <span className="bg-amber-600 text-white px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase self-start shadow-sm">
                  UNLIMITED SANDBOX
                </span>
                <h3 className="text-xl md:text-2xl font-black text-slate-900">สนามทดลองเล่นอิสระ</h3>
                <p className="text-slate-500 text-sm">
                  ไม่มีกรอบ ไม่บังคับหัวข้อ ทดลองสร้างสรรค์ Prompt ที่คุณต้องการใช้ทำงานจริงเพื่อรับข้อเสนอแนะในการปรับปรุงระดับโปรโมชั่น
                </p>
              </div>

              <div className="space-y-3 bg-amber-50/50 border-2 border-amber-100 rounded-2xl p-5">
                <label className="block text-xs font-black text-amber-800 uppercase tracking-wider">
                  คุณกำลังจะสั่ง AI ไปเพื่อบรรลุวัตถุประสงค์อะไร? (Target Goal)
                </label>
                <input 
                  type="text" 
                  value={sandboxGoal}
                  onChange={(e) => setSandboxGoal(e.target.value)}
                  placeholder="เช่น เขียนโค้ดหมากรุก Python, ตอบคำถามความรู้รอบตัว, แต่งกลอนแปดแสนซาบซึ้ง..."
                  className="w-full bg-white rounded-xl border-2 border-slate-200 p-3 text-sm focus:outline-none focus:border-amber-500 text-slate-800 placeholder:text-slate-400 font-medium"
                />
                <p className="text-[11px] text-amber-700 leading-tight">
                  💡 ระบบจะทำการปรับแต่งเกณฑ์วิเคราะห์และการให้คะแนนเพื่อให้ตรงกับความประสงค์สูงสุดตามประเภทงานที่คุณระบุข้างต้น
                </p>
              </div>
            </div>
          )}

          {/* SHARED PROMPT WORKSHOP (THE WORKSPACE EDITOR) */}
          <div className="bg-white rounded-3xl p-6 md:p-8 border-b-8 border-indigo-200 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">
                แบบร่างคำสั่งของคุณ (YOUR PROMPT EDITOR)
              </label>
              <span className="text-[11px] text-slate-400 font-bold">
                จำนวนอักขระ: {userPrompt.length} ตัวอักษร
              </span>
            </div>

            {/* Practical workspace textarea */}
            <div className="relative group">
              <textarea
                value={userPrompt}
                onChange={(e) => setUserPrompt(e.target.value)}
                className="w-full bg-slate-50 rounded-2xl border-2 border-slate-200 focus:border-indigo-500 p-4 md:p-6 text-base md:text-lg text-slate-700 focus:outline-none min-h-[200px] md:min-h-[240px] resize-none font-medium placeholder:text-slate-300 transition-all shadow-inner"
                placeholder={
                  activeTab === 'missions' 
                    ? `พิจารณาโจทย์แง่มุมต่างๆ แล้วเขียนสุดยอด Prompt เพื่อเคลียร์เงื่อนไขของภารกิจ "${selectedMission?.title}" ที่นี่...` 
                    : "ลองเขียนคำสั่งที่มี โครงสร้างบทบาท, ข้อมูลนำเข้า, และจำกัดผลลัพธ์ลงตรงนี้..."
                }
              />

              {/* Injectable Assistance Helper tags */}
              <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5 max-w-[80%]">
                <button
                  type="button"
                  onClick={() => injectBoilerplate('role')}
                  className="bg-indigo-100 hover:bg-indigo-200 text-indigo-800 text-[10px] md:text-xs font-bold px-2.5 py-1.5 rounded-lg border border-indigo-200 flex items-center gap-1 transition-all"
                >
                  <Award className="w-3.5 h-3.5 text-indigo-600" /> + สวมบทบาท
                </button>
                <button
                  type="button"
                  onClick={() => injectBoilerplate('constraint')}
                  className="bg-pink-100 hover:bg-pink-200 text-pink-800 text-[10px] md:text-xs font-bold px-2.5 py-1.5 rounded-lg border border-pink-200 flex items-center gap-1 transition-all"
                >
                  <Sliders className="w-3.5 h-3.5 text-pink-600" /> + ระบุกฎเกณฑ์
                </button>
                <button
                  type="button"
                  onClick={() => injectBoilerplate('example')}
                  className="bg-amber-100 hover:bg-amber-200 text-amber-800 text-[10px] md:text-xs font-bold px-2.5 py-1.5 rounded-lg border border-amber-200 flex items-center gap-1 transition-all"
                >
                  <Code className="w-3.5 h-3.5 text-amber-600" /> + ใส่ตัวอย่างดีไซน์
                </button>
              </div>

              {/* Clear button */}
              {userPrompt && (
                <button
                  onClick={() => setUserPrompt("")}
                  className="absolute top-3 right-3 p-1.5 bg-slate-200 hover:bg-slate-300 text-slate-600 rounded-lg text-xs font-bold transition-all"
                  title="ล้างกล่องข้อความ"
                >
                  ล้างคำสั่ง
                </button>
              )}
            </div>

            {/* Submission triggers with beautiful bouncy look */}
            <div className="flex flex-col sm:flex-row gap-3 mt-2">
              <button
                onClick={handleEvaluate}
                disabled={isEvaluating}
                className={`flex-1 px-8 py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-black rounded-2xl shadow-[0_6px_0_rgba(49,46,129,1)] active:translate-y-1 active:shadow-[0_2px_0_rgba(49,46,129,1)] transition-all flex items-center justify-center gap-2 text-base`}
              >
                {isEvaluating ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>กำลังส่งวิเคราะห์ด้วยพลังประมวลผล...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5 text-indigo-200" />
                    <span>ส่งประเมินผลคะแนน (Evaluate Prompt)</span>
                  </>
                )}
              </button>
              
              {/* Optional Reset / Suggest default to help */}
              {activeTab === 'missions' && selectedMission && (
                <button
                  onClick={() => {
                    setUserPrompt(`[สวมบทบาท]: \n[ข้อมูลดิบ]: ${selectedMission.context}\n[คำสั่ง]: `);
                    triggerNotification("เตรียมโครงสร้างเบื้องต้นให้แล้ว!", "info");
                  }}
                  className="px-5 py-4 bg-slate-100 hover:bg-slate-200 border-2 border-slate-300/80 text-slate-700 font-extrabold rounded-2xl transition-all text-sm"
                >
                  ขอโครงร่างด่วน
                </button>
              )}
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN - Real-time Analysis, Scores, Simulated Response */}
        <aside className="lg:col-span-5 flex flex-col gap-6">
          
          {/* A. EVALUATION RESULTS & SCORE */}
          <div className="bg-white rounded-3xl p-6 border-b-8 border-pink-100 shadow-xl flex flex-col gap-6">
            <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 border-b border-slate-100 pb-3">
              <span>ผลลัพธ์ประเมินวิเคราะห์</span>
              <span className="text-[10px] bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full font-bold">REAL-TIME REPORT</span>
            </h3>

            {evaluationResult ? (
              <div className="space-y-6">
                
                {/* Score Circle & Tier Medal Badge */}
                <div className="flex items-center gap-4 bg-gradient-to-r from-pink-500/10 to-indigo-500/10 p-4 rounded-2xl border-2 border-pink-100">
                  <div className="w-20 h-20 bg-pink-500 rounded-full flex flex-col items-center justify-center text-white shadow-lg shadow-pink-500/20 shrink-0">
                    <span className="text-[10px] font-bold uppercase opacity-80 leading-none">คะแนนรวม</span>
                    <span className="text-3xl font-black">{evaluationResult.score_total}</span>
                    <span className="text-[9px] font-bold">/ 100</span>
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-pink-600 uppercase tracking-wide">ลำดับฝีมือปัจจุบันของคุณ</h4>
                    <p className="text-base font-black text-slate-800 leading-tight mt-0.5">
                      {getScoreRating(evaluationResult.score_total).label}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">ได้รับ <span className="text-yellow-600 font-bold">+{evaluationResult.score_total * 10} XP</span> จากการพยายามครั้งนี้!</p>
                  </div>
                </div>

                {/* Individual 4 Criteria Metrics */}
                <div className="space-y-3">
                  <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest">คะแนนแบ่งตามเกณฑ์วิศวกรรม</h4>
                  
                  {/* Criterion 1 */}
                  <div className="space-y-1">
                    <div className="flex justify-between font-bold text-xs text-slate-700">
                      <span>1. ความชัดเจนและเจตนา (Clarity)</span>
                      <span className="text-indigo-600">{evaluationResult.score_clarity}/25 คะแนน</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-500 rounded-full transition-all duration-500" style={{ width: `${(evaluationResult.score_clarity / 25) * 100}%` }}></div>
                    </div>
                  </div>

                  {/* Criterion 2 */}
                  <div className="space-y-1">
                    <div className="flex justify-between font-bold text-xs text-slate-700">
                      <span>2. การสวมบทบาท (Roleplay)</span>
                      <span className="text-pink-600">{evaluationResult.score_role}/25 คะแนน</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-pink-500 rounded-full transition-all duration-500" style={{ width: `${(evaluationResult.score_role / 25) * 100}%` }}></div>
                    </div>
                  </div>

                  {/* Criterion 3 */}
                  <div className="space-y-1">
                    <div className="flex justify-between font-bold text-xs text-slate-700">
                      <span>3. บริบทและข้อมูลนำเข้า (Context)</span>
                      <span className="text-teal-600">{evaluationResult.score_context}/25 คะแนน</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-teal-500 rounded-full transition-all duration-500" style={{ width: `${(evaluationResult.score_context / 25) * 100}%` }}></div>
                    </div>
                  </div>

                  {/* Criterion 4 */}
                  <div className="space-y-1">
                    <div className="flex justify-between font-bold text-xs text-slate-700">
                      <span>4. ข้อจำกัดและรูปแบบ (Constraints)</span>
                      <span className="text-amber-600">{evaluationResult.score_constraints}/25 คะแนน</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full transition-all duration-500" style={{ width: `${(evaluationResult.score_constraints / 25) * 100}%` }}></div>
                    </div>
                  </div>
                </div>

                {/* General Teacher Feedback */}
                <div className="p-4 bg-indigo-50/70 border-l-4 border-indigo-600 rounded-r-2xl text-xs space-y-1">
                  <span className="text-xs font-black text-indigo-950 block">💬 คำวิจารณ์โดยสังเขป:</span>
                  <p className="text-indigo-900 leading-relaxed font-medium">{evaluationResult.feedback_general}</p>
                </div>

                {/* Strengths List (จุดเด่น) */}
                {evaluationResult.feedback_strengths && evaluationResult.feedback_strengths.length > 0 && (
                  <div className="space-y-1.5 text-xs bg-emerald-50 border border-emerald-100 p-3.5 rounded-xl">
                    <span className="text-xs font-black text-emerald-700 block mb-1">🟢 จุดเด่นที่คุณทำได้ดีมาก:</span>
                    <ul className="list-disc pl-4 space-y-1 text-emerald-950 font-medium">
                      {evaluationResult.feedback_strengths.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Improvements List (จุดปรับปรุง) */}
                {evaluationResult.feedback_improvements && evaluationResult.feedback_improvements.length > 0 && (
                  <div className="space-y-1.5 text-xs bg-pink-50 border border-pink-100 p-3.5 rounded-xl">
                    <span className="text-xs font-black text-pink-700 block mb-1">💡 สิ่งที่สามารถเพิ่มประสิทธิภาพได้อีก:</span>
                    <ul className="list-disc pl-4 space-y-1 text-pink-950 font-medium">
                      {evaluationResult.feedback_improvements.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

              </div>
            ) : isEvaluating ? (
              <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
                <RefreshCw className="w-10 h-10 text-indigo-600 animate-spin" />
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">กำลังป้อนคำสั่งให้ศาสตราจารย์ AI วิเคราะห์...</h4>
                  <p className="text-xs text-slate-400 mt-1">กระบวนการนี้จะจำลองการตอบสนองจริง ใช้เวลาสักครู่</p>
                </div>
              </div>
            ) : evaluationError ? (
              <div className="p-4 bg-rose-50 border-2 border-rose-100 rounded-2xl flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-xs text-rose-950">
                  <h4 className="font-bold">เกิดข้อผิดพลาดในการวิเคราะห์</h4>
                  <p className="mt-1 font-medium">{evaluationError}</p>
                  <button 
                    onClick={handleEvaluate}
                    className="mt-2 text-rose-700 hover:underline font-black flex items-center gap-1"
                  >
                    ลองส่งใหม่อีกครั้ง <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl">
                <Sliders className="w-8 h-8 mx-auto mb-2 opacity-50 text-indigo-400" />
                <p className="text-xs px-6 font-semibold leading-relaxed">ยังไม่มีผลประเมินผลคำสั่ง<br />เขียน Prompt ของคุณที่กล่องพิมพ์ด้านข้าง แล้วกดส่งได้เลย!</p>
              </div>
            )}
          </div>

          {/* B. SIMULATION & SUGGESTED PROMPT PREVIEW */}
          <div className="bg-slate-900 rounded-3xl p-6 border-b-8 border-slate-950 shadow-xl text-slate-100 flex flex-col gap-5">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>AI Output Simulation Preview</span>
            </h3>

            {evaluationResult ? (
              <div className="space-y-4">
                {/* Simulated Response text area */}
                <div className="space-y-1">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">ผลลัพธ์ที่จะได้จริงจาก Prompt คุณ:</span>
                  <div className="bg-slate-800/80 rounded-2xl p-4 text-xs font-mono leading-relaxed text-slate-200 border border-slate-700 max-h-48 overflow-y-auto whitespace-pre-wrap">
                    {evaluationResult.simulated_output}
                  </div>
                </div>

                {/* Best Suggested Prompt for self-study */}
                <div className="bg-gradient-to-br from-yellow-500/10 via-amber-500/5 to-transparent rounded-2xl p-4 border border-yellow-500/30 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-yellow-500 uppercase tracking-widest flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> แนะนำคำสั่งที่ทรงพลังที่สุด (Ideal Prompt):
                    </span>
                    <button
                      onClick={() => copyToClipboard(evaluationResult.suggested_prompt)}
                      className="text-[10px] font-black bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-400 px-2 py-1 rounded-lg transition-all flex items-center gap-1"
                    >
                      {copiedPrompt ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedPrompt ? 'คัดลอกสำเร็จ' : 'คัดลอกนำไปเรียนรู้'}</span>
                    </button>
                  </div>
                  
                  <div className="text-xs font-medium text-amber-100 leading-relaxed bg-slate-950/60 p-3 rounded-xl border border-yellow-500/10 select-all italic whitespace-pre-wrap">
                    "{evaluationResult.suggested_prompt}"
                  </div>

                  <button
                    onClick={() => {
                      setUserPrompt(evaluationResult.suggested_prompt);
                      triggerNotification("แทนที่แบบร่างด้วยวิศวกรรมคำสั่งที่สมบูรณ์แบบ!", "success");
                    }}
                    className="w-full text-center text-[10px] font-bold text-yellow-400 hover:text-yellow-300 hover:underline pt-1 block"
                  >
                    ลองวางสุดยอดคำสั่งแนะนำนี้ลงในเครื่องมือพิมพ์เพื่อทดสอบวิเคราะห์คะแนน 🌟
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-10">
                <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center text-3xl mb-4 mx-auto border border-slate-700/80 shadow-inner">
                  🤖
                </div>
                <p className="text-xs text-slate-400 px-6 font-semibold italic leading-relaxed">"ระบบจำลองสถานการณ์รอประมวลผลคำสั่งของคุณ..." <br />ลองใช้แนวทางด้านบนช่วยขัดเกลา Prompt ของคุณให้ดีขึ้น</p>
              </div>
            )}
          </div>

          {/* C. THE BADGE DRAWER */}
          <div className="bg-white rounded-3xl p-5 border-b-4 border-indigo-100 shadow-xl">
            <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center justify-between">
              <span>เข็มกลัดรางวัลและตราประทับ ({progress.badges.length})</span>
              <Award className="w-4 h-4 text-pink-500" />
            </h4>
            
            <div className="flex flex-wrap gap-2">
              {progress.badges.map((badge, index) => (
                <div 
                  key={index}
                  className="bg-indigo-50 border border-indigo-100 rounded-xl px-3 py-2 flex items-center gap-2 shadow-sm"
                >
                  <span className="text-base">⭐</span>
                  <span className="text-xs font-black text-indigo-950">{badge}</span>
                </div>
              ))}
              <div className="border border-dashed border-slate-200 rounded-xl px-3 py-2 flex items-center gap-2 opacity-50">
                <span className="text-xs font-bold text-slate-400">? ปลดล็อกเพิ่มเติมด้วยการสะสม XP</span>
              </div>
            </div>
          </div>

        </aside>

      </main>

      {/* Playful Informational Bottom Footer with responsive size */}
      <footer id="app-footer-info" className="mt-auto bg-indigo-950 text-indigo-200 border-t-4 border-indigo-900 px-4 md:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-bold uppercase tracking-wider">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
          <span>© 2026 PROMPT LAB ACADEMY — EXPERIMENT & DISCOVER PROMPT ENGINEERING</span>
        </div>
        <div className="flex gap-6 text-[10px] text-indigo-400">
          <span>ความมั่นคงโครงสร้าง: เสถียรระดับสูง</span>
          <span>โมเดลหลัก: GEMINI-3.5-FLASH</span>
        </div>
      </footer>
    </div>
  );
}
