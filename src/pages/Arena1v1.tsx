import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Copy, Check, KeyRound, Radio, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  UiverseMagicButton,
  UiverseNeoBrutalButton,
  UiverseSpotlightBentoCard,
  UiverseHexagonRadio,
  UiverseQuantumLoader,
  UiverseEloBadge,
  UiverseServerTimer,
  UiverseFloatingInput,
  UiverseGlassModal,
  UiverseSegmentedTabs,
} from '../components/uiverse';
import { Leaderboard } from './Leaderboard';
import { MathFormula, RichMathText } from '../components/uiverse/MathFormula';
import {
  buildIsomorphicExamPacket,
  calculateArenaQuestionScore,
  calculateFairEloDelta,
  sealExamPacketAnswers,
  gradeQuestionInstance,
} from '../utils/fairnessEngine';
import {
  duelNetwork,
  sanitizeDuelPin,
  isValidDuelPin,
  type DuelRoomData,
} from '../utils/duelNetworkEngine';
import {
  generateNoctoriumIsomorphicPacket,
} from '../utils/noctoriumBankEngine';
import { playMechanicalClick, playSuccessChime, playWarningBuzzer } from '../utils/soundEffects';
import type { GeneratedQuestionInstance, NoctoriumGradeCode } from '../types';
import { KienMascot } from '../components/mascot/KienMascot';
import { FptBrandBadge } from '../components/branding/FptBrandMark';

const NOCTORIUM_ARENA_POOLS: {
  id: string;
  label: string;
  gradeCode: NoctoriumGradeCode | 'ALL';
  mappedSubjectId: string;
}[] = [
  { id: 'noc_xfm', label: '🏆 Toán 12 · Thi Thử (151 Dạng)', gradeCode: 'XFM', mappedSubjectId: 'math12' },
  { id: 'noc_81v', label: '📐 Toán 11 · GDPT 2018 (118 Dạng)', gradeCode: '81V', mappedSubjectId: 'math11' },
  { id: 'noc_k68', label: '📏 Toán 10 · GDPT 2018 (58 Dạng)', gradeCode: 'K68', mappedSubjectId: 'math10' },
  { id: 'noc_thcs', label: '🎓 Toán THCS 6–9 (88 Dạng)', gradeCode: 'THCS9', mappedSubjectId: 'math10' },
];

export const Arena1v1: React.FC = () => {
  const {
    currentUser,
    subjects,
    questions,
    systemSettings,
    addToast,
    arenaPreset,
    clearArenaPreset,
    recordArenaMatchResult,
  } = useApp();

  // Stable ID for cross-tab guest vs host identification even when both tabs use guest session
  const sessionActorIdRef = useRef<string>(
    currentUser?.id ||
      `guest_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString().slice(-4)}`
  );
  const actorId = currentUser?.id ? `${currentUser.id}` : sessionActorIdRef.current;

  const player = currentUser || {
    id: sessionActorIdRef.current,
    fullName: 'Thí Sinh Khách',
    className: 'Cấp THPT',
    eloRating: 1200,
    role: 'STUDENT' as const,
    calibrationMatchesPlayed: 0,
  };

  const [arenaView, setArenaView] = useState<'arena' | 'leaderboard'>('arena');
  const [phase, setPhase] = useState<
    'lobby' | 'searching' | 'room_waiting' | 'duel' | 'finished'
  >('lobby');
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [activeTargetMaDang, setActiveTargetMaDang] = useState<string | undefined>(undefined);
  const [activePresetTitle, setActivePresetTitle] = useState<string | undefined>(undefined);
  const [duelMode, setDuelMode] = useState<'RADAR' | 'PIN_ROOM'>('RADAR');
  const [activeRoom, setActiveRoom] = useState<DuelRoomData | null>(null);
  const [roomRole, setRoomRole] = useState<'HOST' | 'GUEST'>('HOST');
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinCopied, setPinCopied] = useState(false);

  const [duelQuestions, setDuelQuestions] = useState<GeneratedQuestionInstance[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const qIndexRef = useRef(qIndex);
  qIndexRef.current = qIndex;
  const [playerScore, setPlayerScore] = useState(0);
  const [opponentScore, setOpponentScore] = useState(0);
  const [playerLocked, setPlayerLocked] = useState<string | null>(null);
  const [roundOutcome, setRoundOutcome] = useState<'CORRECT' | 'WRONG' | null>(null);
  const [opponentLocked, setOpponentLocked] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [duelSecondsLeft, setDuelSecondsLeft] = useState(180);
  const questionStartMsRef = useRef<number>(Date.now());
  const duelDeadlineAtMsRef = useRef<number | null>(null);
  const roundAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasRecordedRef = useRef<boolean>(false);
  const [savedMatchSummary, setSavedMatchSummary] = useState<{
    eloDelta: number;
    xpEarned: number;
    newElo: number;
  } | null>(null);

  const isPinRoomDuel = duelMode === 'PIN_ROOM' && activeRoom !== null;

  const opponent = isPinRoomDuel
    ? {
        name:
          roomRole === 'HOST'
            ? activeRoom.guestName || 'Đang chờ đối thủ...'
            : activeRoom.hostName,
        className: `Phòng PIN #${activeRoom.pin}`,
        elo:
          roomRole === 'HOST'
            ? activeRoom.guestElo || 1200
            : activeRoom.hostElo || 1200,
      }
    : {
        name: 'AI Pacemaker [Đối Thủ Máy Chuẩn ELO]',
        className: 'Hệ Thống Đấu Tập Cấp THPT',
        elo: player.role === 'SUPER_ADMIN' ? 1500 : player.eloRating,
      };

  useEffect(() => {
    if (!arenaPreset) return;
    const gc = arenaPreset.gradeCode;
    if (gc === 'XFM') setSelectedSubject('noc_xfm');
    else if (gc === '81V') setSelectedSubject('noc_81v');
    else if (gc === 'K68') setSelectedSubject('noc_k68');
    else if (gc && gc.startsWith('THCS')) setSelectedSubject('noc_thcs');
    else setSelectedSubject(arenaPreset.subjectId || 'noc_xfm');
    setActiveTargetMaDang(arenaPreset.targetMaDang);
    setActivePresetTitle(arenaPreset.title);
    setArenaView('arena');
    setPhase('lobby');
  }, [arenaPreset]);

  const resolveMappedSubjectId = (subId: string): string => {
    const noc = NOCTORIUM_ARENA_POOLS.find((p) => p.id === subId);
    return noc ? noc.mappedSubjectId : subId;
  };

  const mcCountBySubject = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of questions) {
      if (q.questionType === 'MULTIPLE_CHOICE') {
        counts[q.subjectId] = (counts[q.subjectId] ?? 0) + 1;
      }
    }
    return counts;
  }, [questions]);

  const isSelectedSubjectReady = useMemo(() => {
    if (selectedSubject === 'all') return Object.keys(mcCountBySubject).length > 0;
    if (NOCTORIUM_ARENA_POOLS.some((p) => p.id === selectedSubject)) return true;
    return (mcCountBySubject[selectedSubject] ?? 0) > 0;
  }, [selectedSubject, mcCountBySubject]);

  const launchDuelWithSeed = (
    subjectId: string,
    seed: string,
    targetMaDangOverride?: string
  ) => {
    const nocPool = NOCTORIUM_ARENA_POOLS.find((p) => p.id === subjectId);
    const maDang = targetMaDangOverride ?? activeTargetMaDang;

    let rawQuestions: GeneratedQuestionInstance[];
    if (nocPool || maDang) {
      const gradeCode: NoctoriumGradeCode | 'ALL' =
        nocPool?.gradeCode || arenaPreset?.gradeCode || 'XFM';
      const nocPacket = generateNoctoriumIsomorphicPacket(
        {
          requestId: `arena_${Date.now()}`,
          mode: 'MA_DANG_DRILL',
          title: activePresetTitle || nocPool?.label || 'Đấu trí Học thuật Đối kháng 1-1',
          gradeCode,
          targetMaDang: maDang,
          part1Count: 5,
          part2Count: 0,
          part3Count: 0,
          durationMinutes: 15,
        },
        questions,
        seed
      );
      rawQuestions = nocPacket.questions;
    } else {
      const mcQuestions = questions.filter((q) => q.questionType === 'MULTIPLE_CHOICE');
      const packet = buildIsomorphicExamPacket(mcQuestions, subjectId, seed, 5);
      rawQuestions = packet.questions;
    }

    setDuelQuestions(sealExamPacketAnswers(rawQuestions));
    setQIndex(0);
    setPlayerScore(0);
    setOpponentScore(0);
    setPlayerLocked(null);
    setRoundOutcome(null);
    setOpponentLocked(false);
    setLockoutSeconds(0);
    duelDeadlineAtMsRef.current = Date.now() + 180 * 1000;
    setDuelSecondsLeft(180);
    questionStartMsRef.current = Date.now();
    setPhase('duel');
  };

  // Subscribe to cross-tab BroadcastChannel + storage events for active PIN Room
  useEffect(() => {
    if (!activeRoom) return;
    const pin = activeRoom.pin;
    duelNetwork.subscribe(pin, (updatedRoom) => {
      setActiveRoom(updatedRoom);

      if (roomRole === 'HOST' && updatedRoom.status === 'READY') {
        addToast(
          'success',
          `🎮 ${updatedRoom.guestName || 'Đối thủ'} đã vào phòng PIN ${pin}!`,
          'Bấm "Bắt Đầu Trận Đấu" để cả hai cùng bước vào 5 câu hỏi đẳng cấu.'
        );
      }

      if (updatedRoom.status === 'PLAYING') {
        setOpponentScore(
          roomRole === 'HOST' ? updatedRoom.guestScore : updatedRoom.hostScore
        );
        const oppLockedRound =
          roomRole === 'HOST'
            ? updatedRoom.guestLockedRound
            : updatedRoom.hostLockedRound;
        setOpponentLocked(oppLockedRound >= qIndexRef.current);

        // Synchronize match clock with authoritative server start time
        if (updatedRoom.startedAt) {
          const durationSec = updatedRoom.matchDurationSeconds ?? 180;
          duelDeadlineAtMsRef.current = updatedRoom.startedAt + durationSec * 1000;
          const syncedRemaining = Math.max(0, Math.ceil((duelDeadlineAtMsRef.current - Date.now()) / 1000));
          setDuelSecondsLeft(syncedRemaining);
        }

        if (phaseRef.current === 'room_waiting') {
          launchDuelWithSeed(updatedRoom.subjectId, updatedRoom.questionSeed);
        }
      }

      if (updatedRoom.status === 'FINISHED') {
        setPhase('finished');
        setOpponentScore(
          roomRole === 'HOST' ? updatedRoom.guestScore : updatedRoom.hostScore
        );
      }
    });

    return () => {
      duelNetwork.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoom?.pin, roomRole]);

  useEffect(() => {
    if (phase === 'finished' && isPinRoomDuel && !hasRecordedRef.current) {
      hasRecordedRef.current = true;
      const recorded = recordArenaMatchResult({
        pin: activeRoom?.pin,
        opponentName: opponent.name,
        opponentElo: opponent.elo,
        myScore: playerScore,
        oppScore: opponentScore,
        subjectId: resolveMappedSubjectId(activeRoom?.subjectId || selectedSubject),
      });
      if (recorded) {
        setSavedMatchSummary(recorded);
      }
    }
    if (phase === 'lobby') {
      hasRecordedRef.current = false;
      setSavedMatchSummary(null);
    }
  }, [
    phase,
    playerScore,
    opponentScore,
    opponent.name,
    opponent.elo,
    isPinRoomDuel,
    selectedSubject,
    activeRoom?.subjectId,
    recordArenaMatchResult,
  ]);

  const startMatchmaking = () => {
    if (!isSelectedSubjectReady) {
      addToast(
        'warning',
        'Môn học chưa có ngân hàng câu hỏi 1v1',
        'Vui lòng chọn Toán hoặc một gói Noctorium đang mở ở sảnh đấu.'
      );
      return;
    }
    if (systemSettings.maintenanceMode && player.role !== 'SUPER_ADMIN') {
      addToast(
        'warning',
        'Đấu trường đang tạm bảo trì',
        systemSettings.maintenanceMessage || 'Quản trị viên đang tạm khóa phòng đấu ELO.'
      );
      return;
    }
    playMechanicalClick();
    setDuelMode('RADAR');
    setActiveRoom(null);
    hasRecordedRef.current = false;
    setSavedMatchSummary(null);
    launchDuelWithSeed(selectedSubject, `duel_${actorId}_${Date.now()}`);
  };

  const handleCreatePrivateRoom = async () => {
    if (!isSelectedSubjectReady) {
      addToast(
        'warning',
        'Môn học chưa có ngân hàng câu hỏi 1v1',
        'Vui lòng chọn Toán hoặc một gói Noctorium đang mở trước khi tạo phòng.'
      );
      return;
    }
    if (systemSettings.maintenanceMode && player.role !== 'SUPER_ADMIN') {
      addToast(
        'warning',
        'Đấu trường đang tạm bảo trì',
        systemSettings.maintenanceMessage || 'Không thể tạo phòng mới trong chế độ bảo trì.'
      );
      return;
    }
    playMechanicalClick();
    hasRecordedRef.current = false;
    setSavedMatchSummary(null);
    try {
      const created = await duelNetwork.createRoomAsync({
        hostUserId: actorId,
        hostName: player.fullName,
        hostElo: player.eloRating,
        subjectId: selectedSubject,
      });
      setDuelMode('PIN_ROOM');
      setRoomRole('HOST');
      setActiveRoom(created);
      setPhase('room_waiting');
      addToast(
        'success',
        `🔑 Đã tạo phòng đấu liên thiết bị PIN ${created.pin}`,
        'Gửi mã PIN 6 số cho bạn bè ở bất kỳ thiết bị nào để cùng vào phòng thời gian thực.'
      );
    } catch (err) {
      addToast(
        'warning',
        'Không thể tạo phòng đấu',
        err instanceof Error ? err.message : 'Hệ thống đang tạm bảo trì.'
      );
    }
  };

  const handleJoinPrivateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    playMechanicalClick();
    setPinError('');
    const clean = sanitizeDuelPin(pinInput);
    if (!isValidDuelPin(clean)) {
      setPinError('Vui lòng nhập đủ 6 chữ số mã PIN phòng.');
      return;
    }

    const res = await duelNetwork.joinRoomAsync(
      clean,
      `${actorId}_guest`,
      currentUser?.fullName ? `${currentUser.fullName} (Khách)` : 'Đối Thủ Thách Đấu',
      player.eloRating
    );

    if (!res.success || !res.room) {
      setPinError(res.error || 'Không thể tham gia phòng.');
      return;
    }

    hasRecordedRef.current = false;
    setSavedMatchSummary(null);
    setDuelMode('PIN_ROOM');
    setRoomRole('GUEST');
    setActiveRoom(res.room);
    setPinModalOpen(false);
    setPinInput('');
    setPhase('room_waiting');
    addToast(
      'success',
      `✓ Đã vào phòng PIN ${res.room.pin}!`,
      `Đang đồng bộ trực tuyến với chủ phòng ${res.room.hostName}...`
    );
  };

  const handleStartPinRoomMatch = async () => {
    if (!activeRoom) return;
    playMechanicalClick();
    const started = await duelNetwork.startMatchAsync(activeRoom.pin);
    if (started) {
      setActiveRoom(started);
      launchDuelWithSeed(started.subjectId, started.questionSeed);
    }
  };

  // Duel global countdown & lockout timer (wall-clock anchored)
  useEffect(() => {
    if (phase !== 'duel') {
      if (roundAdvanceTimerRef.current) {
        clearTimeout(roundAdvanceTimerRef.current);
        roundAdvanceTimerRef.current = null;
      }
      return;
    }
    if (duelDeadlineAtMsRef.current === null) {
      duelDeadlineAtMsRef.current = Date.now() + Math.max(0, duelSecondsLeft) * 1000;
    }
    const interval = setInterval(() => {
      const deadline = duelDeadlineAtMsRef.current ?? Date.now();
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setDuelSecondsLeft(next);
      if (next <= 0) {
        clearInterval(interval);
        setPhase('finished');
      }
      setLockoutSeconds((l) => (l > 0 ? l - 1 : 0));
    }, 1000);
    return () => {
      clearInterval(interval);
      if (roundAdvanceTimerRef.current) {
        clearTimeout(roundAdvanceTimerRef.current);
        roundAdvanceTimerRef.current = null;
      }
    };
  }, [phase]);

  // Simulate Radar AI opponent locking in answer
  useEffect(() => {
    if (phase !== 'duel' || isPinRoomDuel) return;
    setOpponentLocked(false);
    const delay = 4000 + Math.floor(Math.random() * 4000);
    const timer = setTimeout(() => {
      setOpponentLocked(true);
    }, delay);
    return () => clearTimeout(timer);
  }, [phase, qIndex, isPinRoomDuel]);

  const handleSelectOption = (label: 'A' | 'B' | 'C' | 'D') => {
    if (lockoutSeconds > 0 || playerLocked) return;
    const currentQ = duelQuestions[qIndex];
    const usedSec = (Date.now() - questionStartMsRef.current) / 1000;
    const grade = gradeQuestionInstance(currentQ, label);
    const isCorrect = grade.isFullyCorrect;

    const scoreRes = calculateArenaQuestionScore({
      isCorrect,
      difficultyTier: currentQ.difficultyTier,
      timeUsedSeconds: usedSec,
      maxTimeSeconds: currentQ.estimatedSeconds || 45,
    });

    if (scoreRes.isSpamGuessPenalty) {
      playWarningBuzzer();
      setLockoutSeconds(scoreRes.lockoutSeconds);
      addToast(
        'warning',
        'Tạm khóa chọn đáp án: bạn trả lời sai trong 3 giây đầu!',
        'Bạn chọn sai trong 3 giây đầu tiên. Hệ thống tạm khóa thao tác chọn lại trong 3 giây!'
      );
      return;
    }

    setPlayerLocked(label);
    setRoundOutcome(isCorrect ? 'CORRECT' : 'WRONG');
    const nextScore = isCorrect ? playerScore + scoreRes.score : playerScore;
    if (isCorrect) {
      playSuccessChime();
      setPlayerScore(nextScore);
    }

    if (isPinRoomDuel && activeRoom) {
      const isLast = qIndex >= duelQuestions.length - 1;
      void duelNetwork
        .updatePlayerProgressAsync(activeRoom.pin, roomRole, {
          score: nextScore,
          questionIndex: isLast ? qIndex : qIndex + 1,
          lockedRound: qIndex,
          finished: isLast,
        })
        .then((synced) => {
          if (synced) {
            setActiveRoom(synced);
          }
        });
    } else {
      const oppCorrect = Math.random() > 0.35;
      if (oppCorrect) {
        const botTiming = Math.max(4, usedSec + 2);
        const botScore = calculateArenaQuestionScore({ isCorrect: true, difficultyTier: currentQ.difficultyTier, timeUsedSeconds: botTiming, maxTimeSeconds: currentQ.estimatedSeconds || 45 });
        setOpponentScore((s) => s + botScore.score);
      }
    }

    if (roundAdvanceTimerRef.current) {
      clearTimeout(roundAdvanceTimerRef.current);
    }
    roundAdvanceTimerRef.current = setTimeout(() => {
      roundAdvanceTimerRef.current = null;
      if (qIndex < duelQuestions.length - 1) {
        setQIndex((i) => i + 1);
        setPlayerLocked(null);
        setRoundOutcome(null);
        if (!isPinRoomDuel) {
          setOpponentLocked(false);
        }
        questionStartMsRef.current = Date.now();
      } else if (!isPinRoomDuel) {
        setPhase('finished');
      }
    }, 900);
  };

  const totalScoreSum = Math.max(1, playerScore + opponentScore);
  const playerRatio =
    playerScore === 0 && opponentScore === 0
      ? 50
      : Math.round((playerScore / totalScoreSum) * 100);

  const eloResult = calculateFairEloDelta({
    playerElo: player.eloRating,
    opponentElo: opponent.elo,
    actualOutcome: playerScore > opponentScore ? 1 : playerScore === opponentScore ? 0.5 : 0,
    calibrationMatchesPlayed: player.calibrationMatchesPlayed,
    integrityStatus: 'CLEAN',
    isSandbox: player.role === 'SUPER_ADMIN',
  });

  return (
    <>
      <div className="max-w-5xl mx-auto px-6 pt-8 pb-2 flex flex-wrap items-center justify-between gap-3">
        <UiverseSegmentedTabs
          tabs={[
            { id: 'arena', label: '⚡ Phòng Đấu 1v1 (PIN)' },
            { id: 'leaderboard', label: '🏆 Bảng Xếp Hạng ELO' },
          ]}
          activeId={arenaView}
          onChange={(id) => setArenaView(id as 'arena' | 'leaderboard')}
        />
      </div>

      {arenaView === 'leaderboard' ? (
        <Leaderboard />
      ) : (
        <div className="max-w-5xl mx-auto px-6 pb-10 pt-4 space-y-8">
      {phase === 'lobby' && (
        <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)">
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E0D4] dark:border-[#27272A] pb-4">
              <div className="flex items-center gap-4">
                <div className="hidden sm:block shrink-0">
                  <KienMascot expression="guide" size={70} interactive />
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <FptBrandBadge label="ĐẤU TRƯỜNG FPT SCHOOL" compact />
                    <span className="font-mono text-xs font-bold text-[#F97316] dark:text-[#FB923C]">
                      BOT AI LUYỆN TẬP · PHÒNG PIN WEBSOCKET
                    </span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
                    Đấu 1-1 trực tiếp
                  </h1>
                </div>
              </div>
              <UiverseEloBadge
                elo={player.eloRating}
                isSandbox={player.role === 'SUPER_ADMIN'}
              />
            </div>

            <div className="space-y-3">
              {activeTargetMaDang && (
                <div className="p-3.5 rounded-2xl bg-[#FFF7ED] dark:bg-orange-950/50 border border-[#FED7AA] dark:border-orange-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="font-mono text-[11px] font-extrabold text-[#C2410C] dark:text-[#FB923C]">
                      🎯 CHẾ ĐỘ ĐẤU CHUYÊN ĐỀ TỪ KHO 415 DẠNG · MÃ {activeTargetMaDang}
                    </div>
                    <div className="text-xs font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
                      {activePresetTitle || `Bốc ngẫu nhiên 5 câu đẳng cấu tốc độ thuộc dạng ${activeTargetMaDang}`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTargetMaDang(undefined);
                      setActivePresetTitle(undefined);
                      clearArenaPreset();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] cursor-pointer"
                  >
                    ✕ Bỏ lọc dạng bài
                  </button>
                </div>
              )}

              <label className="text-xs font-bold text-[#3F3B36] dark:text-[#D4D4D8]">
                Chọn Môn Hoặc Gói Đề Toán 415 Dạng (5 Câu Đẳng Cấu · 3 Phút):
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSubject('all');
                    setActiveTargetMaDang(undefined);
                    setActivePresetTitle(undefined);
                    clearArenaPreset();
                  }}
                  className={`p-3 rounded-xl border text-left text-xs font-bold cursor-pointer transition-all ${
                    selectedSubject === 'all'
                      ? 'border-[#F97316] bg-[#FFF7ED] dark:bg-[#0C4A6E]/40 text-[#C2410C] dark:text-[#FB923C] shadow-[0_2px_0_#F97316]'
                      : 'border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  ⚡ Tổng Hợp THPT
                </button>
                {subjects.slice(0, 4).map((s) => {
                  const hasBank = (mcCountBySubject[s.id] ?? 0) > 0;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={!hasBank}
                      title={
                        hasBank
                          ? s.name
                          : `${s.name} hiện chưa có ngân hàng câu hỏi trắc nghiệm Đấu trường`
                      }
                      onClick={() => {
                        if (!hasBank) return;
                        setSelectedSubject(s.id);
                        setActiveTargetMaDang(undefined);
                        setActivePresetTitle(undefined);
                        clearArenaPreset();
                      }}
                      className={`p-3 rounded-xl border text-left text-xs font-bold transition-all flex items-center justify-between gap-1.5 ${
                        !hasBank
                          ? 'border-[#E6E0D4] dark:border-[#27272A] bg-[#F3EFE6] dark:bg-[#18181B] text-[#78716C] dark:text-[#71717A] opacity-65 cursor-not-allowed'
                          : selectedSubject === s.id
                          ? 'border-[#F97316] bg-[#FFF7ED] dark:bg-[#0C4A6E]/40 text-[#C2410C] dark:text-[#FB923C] shadow-[0_2px_0_#F97316] cursor-pointer'
                          : 'border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] cursor-pointer'
                      }`}
                    >
                      <span>{s.shortName}</span>
                      {!hasBank && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/5">
                          Chưa có đề
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {NOCTORIUM_ARENA_POOLS.map((pool) => (
                  <button
                    key={pool.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubject(pool.id);
                      setActiveTargetMaDang(undefined);
                      setActivePresetTitle(pool.label);
                      clearArenaPreset();
                    }}
                    className={`p-2.5 rounded-xl border text-left text-xs font-bold cursor-pointer transition-all ${
                      selectedSubject === pool.id
                        ? 'border-[#F97316] bg-[#FFF7ED] dark:bg-[#0C4A6E]/40 text-[#C2410C] dark:text-[#FB923C] shadow-[0_2px_0_#F97316]'
                        : 'border-[#E6E0D4] dark:border-[#27272A] bg-[#FAF7F2] dark:bg-[#202024] text-[#57534E] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                    }`}
                  >
                    {pool.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Dual Mode Selector: Radar Matchmaking vs 6-Digit PIN Private Room */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="p-5 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#FFEDD5] dark:bg-orange-950/70 text-[#F97316] dark:text-[#FB923C] flex items-center justify-center">
                    <Radio className="w-5 h-5" />
                  </div>
                  <div className="font-display font-bold text-base text-[#1C1917] dark:text-[#F4F4F5]">
                    Quét Radar Toàn Quốc (±100 ELO)
                  </div>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                    Đấu tập với Bot AI Pacemaker theo trình độ; dùng phòng PIN để đấu trực tiếp cùng
                    bằng với bộ đề đẳng cấu tốc độ 180 giây.
                  </p>
                </div>
                <UiverseMagicButton onClick={startMatchmaking} className="w-full">
                  🤖 Đấu tập với Bot AI
                </UiverseMagicButton>
              </div>

              <div className="p-5 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] dark:bg-orange-950/70 text-[#F97316] dark:text-[#FB923C] flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div className="font-display font-bold text-base text-[#1C1917] dark:text-[#F4F4F5]">
                    Thách Đấu Bạn Bè (Mã PIN 6 Số)
                  </div>
                  <p className="text-xs text-[#57534E] dark:text-[#A1A1AA] leading-relaxed">
                    Tạo phòng riêng nhận mã PIN 6 số hoặc nhập PIN của bạn bè để so tài
                    đồng bộ thời gian thực qua 2 tab trình duyệt cùng bộ 5 câu hỏi.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <UiverseNeoBrutalButton
                    accent="indigo"
                    onClick={handleCreatePrivateRoom}
                    className="w-full"
                  >
                    🔑 Tạo Phòng Mới
                  </UiverseNeoBrutalButton>
                  <UiverseNeoBrutalButton
                    accent="cyan"
                    onClick={() => {
                      setPinError('');
                      setPinModalOpen(true);
                    }}
                    className="w-full"
                  >
                    🚪 Nhập Mã PIN
                  </UiverseNeoBrutalButton>
                </div>
              </div>
            </div>
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {/* Room Waiting Lobby (6-Digit PIN Sync) */}
      {phase === 'room_waiting' && activeRoom && (
        <UiverseSpotlightBentoCard spotlightColor="rgba(249, 115, 22, 0.14)">
          <div className="space-y-6 text-center py-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#FFF7ED] dark:bg-orange-950/60 border border-[#FED7AA] dark:border-orange-800 font-mono text-xs font-bold text-[#C2410C] dark:text-[#FB923C]">
              <Users className="w-4 h-4" />
              <span>PHÒNG ĐẤU RIÊNG THỜI GIAN THỰC · PIN 6 SỐ</span>
            </div>

            <div className="space-y-2">
              <div className="p-3 rounded-xl bg-[#FFF7ED] dark:bg-orange-950/40 border border-[#FED7AA] dark:border-orange-800 text-xs text-[#9A3412] dark:text-orange-200 max-w-xl mx-auto text-left leading-relaxed">
                <strong>🌐 Đấu trường 1v1 Liên Thiết Bị (WebSocket Realtime + Polling 800ms):</strong> Phòng PIN 6 số được đồng bộ trực tiếp qua máy chủ. Hai học sinh trên 2 máy tính hoặc điện thoại khác nhau chỉ cần nhập cùng mã PIN bên dưới để đồng bộ điểm số, thứ tự câu hỏi và đồng hồ hiệp đấu tức thì.
              </div>
              <div className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
                Chia sẻ mã PIN 6 số dưới đây cho đối thủ trên thiết bị khác (→ Nhập Mã PIN):
              </div>
              <div className="inline-flex items-center gap-3 px-6 py-4 rounded-2xl bg-[#FAF7F2] dark:bg-[#202024] border-2 border-[#F97316]">
                <span
                  data-testid="arena-room-pin"
                  className="font-mono text-4xl font-black tracking-[0.25em] text-[#F97316] dark:text-[#FB923C] tabular-nums"
                >
                  {activeRoom.pin}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    navigator.clipboard?.writeText(activeRoom.pin).catch(() => undefined);
                    setPinCopied(true);
                    setTimeout(() => setPinCopied(false), 1800);
                  }}
                  className="p-2 rounded-xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#D8D0C5] dark:border-[#3F3F46] text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] hover:border-[#F97316] cursor-pointer flex items-center gap-1"
                >
                  {pinCopied ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
                  <span>{pinCopied ? 'Đã chép' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* 2-Player Matchup Slots */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto text-left">
              <div className="p-4 rounded-2xl bg-[#FFF7ED] dark:bg-orange-950/40 border border-[#FED7AA] dark:border-orange-800 space-y-1">
                <div className="font-mono text-[11px] font-bold text-[#F97316] dark:text-[#FB923C]">
                  CHỦ PHÒNG (HOST)
                </div>
                <div className="font-bold text-base text-[#1C1917] dark:text-[#F4F4F5]">
                  {activeRoom.hostName}
                </div>
                <div className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  {activeRoom.hostElo} ELO · Sẵn sàng
                </div>
              </div>

              <div
                className={`p-4 rounded-2xl border space-y-1 ${
                  activeRoom.guestUserId
                    ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#A7F3D0] dark:border-emerald-800'
                    : 'bg-[#FAF7F2] dark:bg-[#202024] border-dashed border-[#D5CBB8] dark:border-[#3F3F46]'
                }`}
              >
                <div className="font-mono text-[11px] font-bold text-[#57534E] dark:text-[#A1A1AA]">
                  ĐỐI THỦ (GUEST)
                </div>
                <div className="font-bold text-base text-[#1C1917] dark:text-[#F4F4F5]">
                  {activeRoom.guestName || 'Đang chờ đối thủ nhập PIN...'}
                </div>
                <div className="font-mono text-xs text-[#57534E] dark:text-[#A1A1AA]">
                  {activeRoom.guestUserId
                    ? `${activeRoom.guestElo ?? 1200} ELO · Đã kết nối ✓`
                    : 'WebSocket Realtime & REST 800ms đang mở'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {roomRole === 'HOST' && (
                <UiverseMagicButton
                  variant="emerald"
                  onClick={handleStartPinRoomMatch}
                >
                  {activeRoom.status === 'READY'
                    ? '⚔️ Bắt Đầu Trận Đấu Ngay (2 Người)'
                    : '⚡ Bắt Đầu Ngay (Cho Phép Vào Sớm)'}
                </UiverseMagicButton>
              )}
              <UiverseNeoBrutalButton
                accent="rose"
                onClick={() => {
                  const pinToRemove = activeRoom.pin;
                  setActiveRoom(null);
                  setPhase('lobby');
                  void duelNetwork.removeRoomAsync(pinToRemove).catch(() => {
                    duelNetwork.removeRoom(pinToRemove);
                  });
                }}
              >
                Hủy & Quay Lại Lobby
              </UiverseNeoBrutalButton>
            </div>
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {phase === 'searching' && (
        <UiverseSpotlightBentoCard className="py-16 text-center space-y-6">
          <UiverseQuantumLoader label="Đang quét Radar ghép trận trong vùng ±100 ELO & Sinh bộ 5 câu đẳng cấu..." />
          <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
            Đã tìm thấy đối thủ phù hợp: {opponent.name} ({opponent.elo} ELO)
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {phase === 'duel' && !duelQuestions[qIndex] && (
        <UiverseSpotlightBentoCard className="py-12 text-center space-y-4">
          <div className="text-4xl">🛡️</div>
          <h2 className="font-display text-xl font-bold text-[#1C1917] dark:text-[#F4F4F5]">
            Chưa có ngân hàng câu hỏi Đấu trường cho môn học này
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A1A1AA] max-w-md mx-auto">
            Môn học bạn chọn hiện chưa có đủ câu hỏi trắc nghiệm Đấu trí 1v1. Vui lòng quay lại sảnh đấu để chọn môn Toán hoặc gói Noctorium.
          </p>
          <div className="pt-2">
            <UiverseNeoBrutalButton
              accent="amber"
              onClick={() => {
                setDuelQuestions([]);
                setActiveRoom(null);
                setPhase('lobby');
              }}
            >
              ← Quay lại sảnh đấu
            </UiverseNeoBrutalButton>
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {phase === 'duel' && duelQuestions[qIndex] && (
        <div className="space-y-6">
          <UiverseSpotlightBentoCard>
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <div>
                  <div className="font-bold text-[#F97316] dark:text-[#FB923C]">
                    {player.fullName} (Bạn)
                  </div>
                  <div className="font-mono text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                    {playerScore} pts
                  </div>
                </div>

                <UiverseServerTimer
                  remainingSeconds={duelSecondsLeft}
                  totalSeconds={180}
                />

                <div className="text-right">
                  <div className="font-bold text-[#57534E] dark:text-[#D4D4D8]">
                    {opponent.name}
                  </div>
                  <div className="font-mono text-lg font-extrabold text-[#1C1917] dark:text-[#F4F4F5] tabular-nums">
                    {opponentScore} pts
                  </div>
                </div>
              </div>

              <div className="w-full h-3 rounded-full bg-[#EFECE4] dark:bg-[#27272A] border border-[#DFD7C8] dark:border-[#3F3F46] overflow-hidden flex">
                <div
                  className="h-full bg-[#F97316] dark:bg-[#FB923C] transition-all duration-300"
                  style={{ width: `${playerRatio}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#57534E] dark:text-[#A1A1AA] font-semibold">
                  Hiệp {qIndex + 1} / {duelQuestions.length}
                  {isPinRoomDuel && activeRoom ? ` · PIN ${activeRoom.pin}` : ''}
                </span>
                <span
                  className={
                    opponentLocked
                      ? 'text-[#B45309] dark:text-[#FBBF24] font-bold'
                      : 'text-[#78716C] dark:text-[#A1A1AA]'
                  }
                >
                  {opponentLocked
                    ? '🔒 Đối thủ đã khóa đáp án (Ẩn kết quả)'
                    : '⏳ Đối thủ đang suy nghĩ...'}
                </span>
              </div>
            </div>
          </UiverseSpotlightBentoCard>

          <UiverseSpotlightBentoCard className="space-y-5">
            {lockoutSeconds > 0 && (
              <div className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-rose-950/50 border border-[#E11D48] text-xs font-mono font-bold text-[#BE123C] dark:text-[#FDA4AF] text-center">
                ⚠️ Chế tài Ngăn chặn Thao tác Chọn Ngẫu nhiên Thiếu Tư duy: Tạm khóa chọn đáp án trong {lockoutSeconds} giây...
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
              <span>
                CÂU {qIndex + 1} · {duelQuestions[qIndex].topicName} · TIER{' '}
                {duelQuestions[qIndex].difficultyTier}
              </span>
              {duelQuestions[qIndex].maDang && (
                <span className="px-2 py-0.5 rounded bg-[#FFF7ED] dark:bg-orange-950/60 border border-[#FED7AA] dark:border-orange-800 text-[#C2410C] dark:text-[#FB923C]">
                  {duelQuestions[qIndex].maDang}
                </span>
              )}
            </div>

            <p className="text-base sm:text-lg font-semibold text-[#1C1917] dark:text-[#F4F4F5]">
              <RichMathText text={duelQuestions[qIndex].renderedContent} />
            </p>

            {duelQuestions[qIndex].formulaLatex && (
              <div className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#202024] border border-[#E6E0D4] dark:border-[#27272A] inline-block text-[#1C1917] dark:text-[#F4F4F5]">
                <MathFormula latex={duelQuestions[qIndex].formulaLatex} />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {duelQuestions[qIndex].shuffledOptions?.map((opt) => (
                <UiverseHexagonRadio
                  key={opt.label}
                  label={opt.label}
                  text={opt.text}
                  latex={opt.latex}
                  selected={playerLocked === opt.label}
                  disabled={lockoutSeconds > 0 || !!playerLocked}
                  isCorrectAnswer={
                    playerLocked === opt.label && roundOutcome === 'CORRECT'
                  }
                  isWrongSelection={
                    playerLocked === opt.label && roundOutcome === 'WRONG'
                  }
                  onSelect={() => handleSelectOption(opt.label)}
                />
              ))}
            </div>
          </UiverseSpotlightBentoCard>
        </div>
      )}

      {phase === 'finished' && (
        <UiverseSpotlightBentoCard className="text-center space-y-6 py-10">
          <div className="flex justify-center">
            <KienMascot
              expression={
                playerScore > opponentScore
                  ? 'celebrate'
                  : playerScore === opponentScore
                  ? 'praise'
                  : 'encourage'
              }
              size={86}
              interactive
            />
          </div>
          <div className="text-xs font-mono font-bold text-[#F97316] dark:text-[#FB923C]">
            {isPinRoomDuel ? 'KẾT QUẢ PHÒNG PIN THỜI GIAN THỰC' : 'KẾT QUẢ ĐẤU TẬP VỚI BOT · KHÔNG TÍNH ELO'}
          </div>
          <h2 className="font-display text-3xl font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
            {playerScore > opponentScore
              ? '🏆 Chiến Thắng Thuyết Phục!'
              : playerScore === opponentScore
              ? '🤝 Trận Đấu Hòa Kịch Tính!'
              : '⚔️ Trận Đấu Kết Thúc — Cố Gắng Ở Hiệp Sau!'}
          </h2>
          <div className="flex items-center justify-center gap-8 font-mono text-xl">
            <div className="text-[#F97316] dark:text-[#FB923C] font-bold">
              Bạn: {playerScore} pts
            </div>
            <div className="text-[#78716C] dark:text-[#A1A1AA]">VS</div>
            <div className="text-[#57534E] dark:text-[#D4D4D8] font-bold">
              Đối thủ: {opponentScore} pts
            </div>
          </div>
          <div className="text-sm font-mono font-bold text-[#059669] dark:text-[#34D399]">
            {eloResult.reason}
          </div>
          {savedMatchSummary && (
            <div className="inline-flex items-center gap-3 px-4 py-2 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#10B981]/40 text-xs font-mono font-bold text-[#047857] dark:text-[#34D399]">
              <span>
                ✅ Đã lưu Hồ sơ ELO mới: {savedMatchSummary.newElo} (
                {savedMatchSummary.eloDelta >= 0 ? '+' : ''}
                {savedMatchSummary.eloDelta} ELO)
              </span>
              <span>·</span>
              <span>+{savedMatchSummary.xpEarned} XP</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <UiverseMagicButton
              onClick={() => {
                setActiveRoom(null);
                setPhase('lobby');
              }}
            >
              ⚔️ Quay Lại Sảnh Đấu Trường
            </UiverseMagicButton>
            <UiverseNeoBrutalButton
              accent="indigo"
              onClick={() => setArenaView('leaderboard')}
            >
              Xem Bảng Xếp Hạng ELO
            </UiverseNeoBrutalButton>
          </div>
        </UiverseSpotlightBentoCard>
      )}

      {/* Join Private Room by 6-Digit PIN Modal */}
      <UiverseGlassModal
        isOpen={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        title="🔑 Nhập Mã PIN 6 Số Để Vào Phòng Bạn Bè"
      >
        <form onSubmit={handleJoinPrivateRoom} className="space-y-4">
          <p className="text-xs text-[#57534E] dark:text-[#A1A1AA]">
            Nhập mã PIN gồm 6 chữ số do chủ phòng chia sẻ. Hệ thống đồng bộ bộ đề giữa hai thiết bị qua WebSocket (REST dự phòng).
          </p>

          <UiverseFloatingInput
            label="Mã PIN 6 chữ số (VD: 849201)"
            value={pinInput}
            onChange={(e) => {
              setPinError('');
              setPinInput(sanitizeDuelPin(e.target.value));
            }}
            maxLength={6}
            inputMode="numeric"
            autoFocus
          />

          {pinError && (
            <div className="p-3 rounded-xl bg-[#FFF1F2] dark:bg-rose-950/50 border border-[#FECDD3] dark:border-rose-800 text-xs font-semibold text-[#BE123C] dark:text-[#FDA4AF]">
              ⚠️ {pinError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPinModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E6E0D4] dark:border-[#3F3F46] text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA] cursor-pointer"
            >
              Đóng
            </button>
            <UiverseMagicButton type="submit" variant="emerald">
              ✓ Tham Gia Phòng Đấu
            </UiverseMagicButton>
          </div>
        </form>
      </UiverseGlassModal>
        </div>
      )}
    </>
  );
};
