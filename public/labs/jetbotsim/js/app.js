// =========================================================================
    // 0. HỆ THỐNG ÂM THANH MÔ PHỎNG THỰC TẾ
    // =========================================================================
    let audioCtx = null;
    let motorOsc1 = null;
    let motorOsc2 = null;
    let motorFilter = null;
    let motorGain = null;
    let isAudioEnabled = true;

    function initAudio() {
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();

        motorOsc1 = audioCtx.createOscillator();
        motorOsc1.type = 'square';
        motorOsc1.frequency.setValueAtTime(60, audioCtx.currentTime);

        motorOsc2 = audioCtx.createOscillator();
        motorOsc2.type = 'sawtooth';
        motorOsc2.frequency.setValueAtTime(150, audioCtx.currentTime);

        motorFilter = audioCtx.createBiquadFilter();
        motorFilter.type = 'lowpass';
        motorFilter.frequency.setValueAtTime(300, audioCtx.currentTime);

        motorGain = audioCtx.createGain();
        motorGain.gain.setValueAtTime(0, audioCtx.currentTime);

        motorOsc1.connect(motorFilter);
        motorOsc2.connect(motorFilter);
        motorFilter.connect(motorGain);
        motorGain.connect(audioCtx.destination);

        motorOsc1.start();
        motorOsc2.start();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
    }

    function updateMotorAudio(speed) {
      if (!audioCtx || !isAudioEnabled) return;
      const absSpeed = Math.min(1.0, Math.abs(speed));
      if (absSpeed > 0.05) {
        const baseFreq = 60 + absSpeed * 120;
        motorOsc1.frequency.setTargetAtTime(baseFreq, audioCtx.currentTime, 0.05);
        motorOsc2.frequency.setTargetAtTime(baseFreq * 2.5, audioCtx.currentTime, 0.05);
        motorFilter.frequency.setTargetAtTime(300 + absSpeed * 800, audioCtx.currentTime, 0.05);
        const targetVolume = 0.08 + (absSpeed * 0.18);
        motorGain.gain.setTargetAtTime(targetVolume, audioCtx.currentTime, 0.05);
      } else {
        motorGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
      }
    }

    function playBeepSound(freq = 880, duration = 0.12) {
      if (!audioCtx || !isAudioEnabled) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    }

    function playSuccessChime() {
      if (!audioCtx || !isAudioEnabled) return;
      playBeepSound(523.25, 0.1);
      setTimeout(() => playBeepSound(659.25, 0.1), 100);
      setTimeout(() => playBeepSound(783.99, 0.2), 200);
    }

    function toggleAudio() {
      initAudio();
      isAudioEnabled = !isAudioEnabled;
      const icon = document.getElementById('audio-icon');
      const text = document.getElementById('audio-text');
      if (isAudioEnabled) {
        icon.className = "fa-solid fa-volume-high mr-1.5 text-blue-600";
        text.innerText = "Âm thanh: Bật";
      } else {
        icon.className = "fa-solid fa-volume-xmark mr-1.5 text-slate-400";
        text.innerText = "Âm thanh: Tắt";
        if (motorGain) motorGain.gain.setValueAtTime(0, audioCtx.currentTime);
      }
    }

    // =========================================================================
    // HỆ THỐNG ĐỒNG BỘ DANH SÁCH LỚP DÙNG CHUNG QUA GOOGLE SHEETS
    // =========================================================================
    let classList = ["Chung"];

    function loadClassList() {
      const cached = labStorage.getItem('jetbot_class_list');
      if (cached) {
        try { classList = JSON.parse(cached); } catch(e) {}
        renderClassDropdown();
      }

      window.jetbotLab.reportRequest()
        .then(res => res.json())
        .then(data => {
          if (data && data.classes && Array.isArray(data.classes)) {
            classList = Array.from(new Set(data.classes));
            labStorage.setItem('jetbot_class_list', JSON.stringify(classList));
            renderClassDropdown();
            renderClassManageList();
          }
        })
        .catch(() => {});
    }

    function renderClassDropdown() {
      const select = document.getElementById('student-class-select');
      if (!select) return;
      const currentVal = select.value;
      const savedClass = labStorage.getItem('jetbot_student_class');
      const selectedClass = savedClass || currentVal;
      const dropdownClasses = [...classList];
      // Keep the student's current choice if a fresh server list is stale or
      // a newly created class has not synced yet; never silently route it to Chung.
      if (selectedClass && !dropdownClasses.includes(selectedClass)) dropdownClasses.push(selectedClass);
      select.innerHTML = '';
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.innerText = 'Chọn lớp...';
      select.appendChild(placeholder);
      dropdownClasses.forEach(cls => {
        const opt = document.createElement('option');
        opt.value = cls;
        opt.innerText = `Lớp: ${cls}`;
        select.appendChild(opt);
      });
      if (selectedClass && dropdownClasses.includes(selectedClass)) select.value = selectedClass;
      else select.value = '';
    }

    function openClassModal() {
      renderClassManageList();
      const input = document.getElementById('input-new-class');
      if (input) input.value = '';
      document.getElementById('class-modal').classList.remove('hidden');
      setTimeout(() => document.getElementById('input-new-class')?.focus(), 100);
    }

    function closeClassModal() {
      document.getElementById('class-modal').classList.add('hidden');
    }

    // SỬA: HIỂN THỊ NÚT XÓA LỚP
    function renderClassManageList() {
      const container = document.getElementById('class-list-container');
      const badge = document.getElementById('class-count-badge');
      if (!container) return;
      container.innerHTML = '';
      if (badge) badge.innerText = `${classList.length} lớp`;

      classList.forEach((cls, idx) => {
        const item = document.createElement('div');
        item.className = "flex items-center justify-between px-3 py-1.5 bg-white border border-slate-200 rounded text-xs";
        item.innerHTML = `
          <span class="font-bold text-slate-800"><i class="fa-solid fa-users text-slate-400 mr-2"></i>${cls}</span>
          ${cls !== 'Chung'
            ? `<button onclick="deleteClass(${idx})" class="text-rose-500 hover:text-rose-700 font-bold px-1.5 py-0.5 rounded hover:bg-rose-50 transition"><i class="fa-solid fa-trash-can mr-1"></i>Xóa</button>`
            : `<span class="text-[10px] text-slate-400 italic">Mặc định</span>`}
        `;
        container.appendChild(item);
      });
    }

    // SỬA: HÀM XÓA LỚP CẬP NHẬT CẢ BỘ NHỚ LẪN GIAO DIỆN
    function deleteClass(index) {
      const className = classList[index];
      const wasSelected = labStorage.getItem('jetbot_student_class') === className;
      if (confirm(`Bạn có chắc muốn xóa lớp "${className}" khỏi danh sách?`)) {
        classList.splice(index, 1);
        if (wasSelected) labStorage.setItem('jetbot_student_class', 'Chung');
        labStorage.setItem('jetbot_class_list', JSON.stringify(classList));
        renderClassDropdown();
        renderClassManageList();

        window.jetbotLab.reportRequest({
          method: "POST",
          mode: "cors",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: JSON.stringify({
            action: "delete_class",
            className: className
          })
        }).then(async response => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const result = await response.json();
          if (!result || result.result !== "class_deleted") {
            throw new Error(result?.error || "Apps Script không xác nhận đã xóa lớp.");
          }
          logOutput(`✔ Đã xóa lớp [${className}]!`, "info");
        }).catch(error => {
          classList.splice(Math.min(index, classList.length), 0, className);
          if (wasSelected) labStorage.setItem('jetbot_student_class', className);
          else if (!labStorage.getItem('jetbot_student_class')) labStorage.setItem('jetbot_student_class', 'Chung');
          labStorage.setItem('jetbot_class_list', JSON.stringify(classList));
          renderClassDropdown();
          renderClassManageList();
          logOutput(`⚠ Chưa đồng bộ được việc xóa lớp [${className}]: ${error.message}. Đã khôi phục lớp trên giao diện.`, "err");
        });
      }
    }

    // SỬA: HÀM THÊM LỚP ĐƯỢC CẬP NHẬT NGAY LẬP TỨC TRÊN GIAO DIỆN
    function addNewClass() {
      const input = document.getElementById('input-new-class');
      if (!input) return;
      const name = input.value.trim().replace(/[/\\?*:[\]]/g, "_");
      if (!name) return;
      if (classList.includes(name)) {
        alert("Lớp này đã có trong danh sách!");
        return;
      }

      // 1. Cập nhật dữ liệu và giao diện ngay lập tức
      classList.push(name);
      labStorage.setItem('jetbot_class_list', JSON.stringify(classList));
      renderClassDropdown();
      renderClassManageList();
      input.value = '';

      // 2. Gửi đồng bộ lên Google Sheets
      window.jetbotLab.reportRequest({
        method: "POST",
        mode: "cors",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify({
          action: "add_class",
          className: name
        })
      }).then(async response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const result = await response.json();
        if (!result || result.result !== "class_added") {
          throw new Error(result?.error || "Apps Script không xác nhận đã thêm lớp.");
        }
        logOutput(`✔ Đã lưu lớp [${name}] lên hệ thống Cloud!`, "success");
        playSuccessChime();
      }).catch(err => {
        classList = classList.filter(cls => cls !== name);
        if (labStorage.getItem('jetbot_student_class') === name) {
          labStorage.setItem('jetbot_student_class', 'Chung');
        }
        labStorage.setItem('jetbot_class_list', JSON.stringify(classList));
        renderClassDropdown();
        renderClassManageList();
        input.value = name;
        logOutput(`⚠ Chưa đồng bộ được lớp [${name}]: ${err.message}. Lớp đã được gỡ khỏi danh sách cục bộ; hãy thử thêm lại.`, "err");
      });
    }

    document.getElementById('input-new-class')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addNewClass();
    });

    // =========================================================================
    // HỆ THỐNG GỬI BÁO CÁO VỀ GOOGLE SHEETS
    // =========================================================================

    let totalRunCount = 0;
    let examRunCount = 0;
    const sessionStartTime = Date.now();
    let examTimerInterval = null;
    let activeExamDeadline = 0;
    let activeExamStartedAt = 0;
    let examReportSubmitted = false;
    let activeExamStudentName = "";
    let activeExamClassName = "";

    function setExamIdentityLocked(locked) {
      const nameInput = document.getElementById('student-name-input');
      const classSelect = document.getElementById('student-class-select');
      if (nameInput) {
        nameInput.disabled = locked;
        nameInput.title = locked ? "Thông tin học sinh đã được chốt cho đề thi này." : "";
      }
      if (classSelect) {
        classSelect.disabled = locked;
        classSelect.title = locked ? "Thông tin học sinh đã được chốt cho đề thi này." : "";
      }
    }

    function saveActiveExamState() {
      let savedExam;
      try {
        savedExam = JSON.parse(labStorage.getItem('jetbot_active_exam') || 'null');
      } catch (error) {
        savedExam = null;
      }
      if (!savedExam) return;
      savedExam.deadline = activeExamDeadline;
      savedExam.startedAt = activeExamStartedAt;
      savedExam.submitted = examReportSubmitted;
      savedExam.runCount = examRunCount;
      savedExam.studentName = activeExamStudentName;
      savedExam.className = activeExamClassName;
      savedExam.reached = waypoints.map(wp => wp.reached);
      const codeEditor = document.getElementById('code-editor');
      if (codeEditor) savedExam.code = codeEditor.value;
      labStorage.setItem('jetbot_active_exam', JSON.stringify(savedExam));
    }

    function stopExamTimer() {
      if (examTimerInterval !== null) {
        clearInterval(examTimerInterval);
        examTimerInterval = null;
      }
    }

    function getExamDurationMinutes() {
      const input = document.getElementById('exam-duration-minutes');
      const enteredMinutes = Number(input?.value || labStorage.getItem('jetbot_exam_duration_minutes') || 10);
      const minutes = Math.max(1, Math.min(180, Math.floor(enteredMinutes) || 10));
      if (input) input.value = minutes;
      labStorage.setItem('jetbot_exam_duration_minutes', String(minutes));
      return minutes;
    }

    function updateExamTimerDisplay() {
      const timer = document.getElementById('exam-timer');
      if (!timer) return;
      if (!isRandomExamModeActive()) {
        timer.classList.add('hidden');
        return;
      }

      timer.classList.remove('hidden');
      if (examReportSubmitted) {
        timer.innerText = "Đã nộp bài";
        return;
      }

      const remainingSeconds = Math.max(0, Math.ceil((activeExamDeadline - Date.now()) / 1000));
      const minutes = Math.floor(remainingSeconds / 60).toString().padStart(2, '0');
      const seconds = (remainingSeconds % 60).toString().padStart(2, '0');
      timer.innerText = `Còn ${minutes}:${seconds}`;
      if (remainingSeconds <= 60) {
        timer.classList.remove('bg-amber-100', 'text-amber-900', 'border-amber-300');
        timer.classList.add('bg-rose-100', 'text-rose-800', 'border-rose-300');
      }
    }

    function startExamTimer() {
      stopExamTimer();
      updateExamTimerDisplay();
      if (examReportSubmitted || !isRandomExamModeActive()) return;

      const tick = () => {
        updateExamTimerDisplay();
        if (Date.now() < activeExamDeadline) return;
        stopExamTimer();
        if (isCodeRunning) stopRobotExecution();
        const progress = waypoints.length ? ` — ${getChallengeProgressStatus("Tiến độ cuối")}` : "";
        const status = `Hết thời gian${progress}`;
        submitStudentReport(status, { silentIfMissingName: true });
      };

      tick();
      if (!examReportSubmitted) examTimerInterval = setInterval(tick, 1000);
    }

    function returnToPracticeAfterExam() {
      if (!isRandomExamModeActive()) return;
      if (isCodeRunning && !stopExecutionRequested) stopRobotExecution();

      const lessonKey = currentTrackMode.slice('exam_'.length);
      const lessonSelect = document.getElementById('lesson-select');
      stopExamTimer();
      activeExamCodeTemplate = null;
      lastReportedCheckpointCount = 0;
      challengeCompletionReported = false;
      studentProgressReportedThisRun = false;
      studentManualInterventionThisRun = false;
      studentCodeRunEligible = false;
      studentCodeIssuedMovement = false;
      currentTrackMode = lessonKey;
      if (lessonSelect) {
        lessonSelect.value = lessonKey;
        lessonSelect.dispatchEvent(new Event('change'));
      }
      document.getElementById('trophy-modal').classList.add('hidden');
      updateExamNavigationLock();
      setExamIdentityLocked(false);
      checkExamStateForStudent();
      updateExamTimerDisplay();
      logOutput("🔓 Bài thi đã được nộp. Học sinh đã trở về chế độ thực hành.", "success");
    }

    function retryPendingStudentReport() {
      let payload;
      try {
        payload = JSON.parse(labStorage.getItem('jetbot_pending_student_report') || 'null');
      } catch (error) {
        payload = null;
      }
      if (!payload) return false;

      const btnSubmit = document.getElementById('btn-submit-report');
      if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1.5"></i> Đang gửi lại...`;
      }

      window.jetbotLab.reportRequest({
        method: "POST",
        mode: "cors",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(payload)
      }).then(async response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const result = await response.json();
        if (!result || result.result !== "success") {
          throw new Error(result?.error || "Apps Script không xác nhận đã ghi báo cáo.");
        }
        labStorage.removeItem('jetbot_pending_student_report');
        logOutput(`✔ Đã gửi lại báo cáo và Apps Script xác nhận đã ghi vào tab [${result.sheet || payload.className || "Chung"}].`, "success");
        if (btnSubmit) {
          btnSubmit.innerHTML = `<i class="fa-solid fa-paper-plane mr-1.5"></i> Nộp bài về GV`;
          btnSubmit.disabled = false;
        }
      }).catch(error => {
        logOutput(`⚠ Chưa nhận được xác nhận khi gửi lại báo cáo: ${error.message}. Báo cáo vẫn được lưu trên máy này. Hãy kiểm tra Sheet trước khi gửi lại để tránh ghi trùng.`, "err");
        if (btnSubmit) {
          btnSubmit.innerHTML = `<i class="fa-solid fa-rotate-right mr-1.5"></i> Gửi lại báo cáo`;
          btnSubmit.disabled = false;
        }
      });
      return true;
    }

    function submitStudentReport(status = "Đang thực hành", options = {}) {
      const inExam = isRandomExamModeActive();
      if (inExam && examReportSubmitted) return;
      if (!inExam && labStorage.getItem('jetbot_pending_student_report')) {
        retryPendingStudentReport();
        return;
      }

      const studentNameInput = document.getElementById('student-name-input');
      const studentClassSelect = document.getElementById('student-class-select');
      let studentName = inExam ? activeExamStudentName : (studentNameInput ? studentNameInput.value.trim() : "");
      let className = (inExam && activeExamClassName) || (studentClassSelect && studentClassSelect.value) ||
        labStorage.getItem('jetbot_student_class') || "Chung";

      if (!studentName) {
        if (options.silentIfMissingName) {
          studentName = "Chưa nhập tên";
        } else {
          studentName = prompt("Nhập Họ tên của học sinh để ghi nhận bài nộp:");
          if (!studentName) return;
          if (studentNameInput) studentNameInput.value = studentName;
          labStorage.setItem('jetbot_student_name', studentName);
        }
      }

      if (inExam) {
        examReportSubmitted = true;
        stopExamTimer();
        saveActiveExamState();
        updateExamTimerDisplay();
      }

      const activeLesson = document.getElementById('lesson-select').value;
      const currentCode = document.getElementById('code-editor').value;
      const durationSeconds = Math.round((Date.now() - (inExam ? activeExamStartedAt : sessionStartTime)) / 1000);

      const payload = {
        className: className,
        studentName: studentName,
        lesson: isRandomExamModeActive()
          ? `Bài thi ngẫu nhiên - ${activeLesson} (${currentTrackMode})`
          : `${activeLesson} (${currentTrackMode})`,
        runCount: inExam ? examRunCount : totalRunCount,
        duration: durationSeconds,
        status: status,
        code: currentCode
      };

      const btnSubmit = document.getElementById('btn-submit-report');
      if (btnSubmit) {
        btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1.5"></i> Đang nộp...`;
        btnSubmit.disabled = true;
      }

      const reportRequest = window.jetbotLab.reportRequest({
        method: "POST",
        mode: "cors",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(payload)
      });
      if (inExam) returnToPracticeAfterExam();

      reportRequest.then(async response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const result = await response.json();
        if (!result || result.result !== "success") {
          throw new Error(result?.error || "Apps Script không xác nhận đã ghi báo cáo.");
        }
        logOutput(`✔ Đã gửi báo cáo học sinh [${studentName} - Lớp ${className}] vào tab [${result.sheet || className}].`, "success");
        playSuccessChime();
        if (btnSubmit) {
          btnSubmit.innerHTML = `<i class="fa-solid fa-check mr-1.5"></i> Đã nộp thành công!`;
          btnSubmit.className = "text-xs px-2.5 py-1.5 bg-emerald-800 text-white rounded font-bold shadow-xs";
          setTimeout(() => {
            btnSubmit.innerHTML = `<i class="fa-solid fa-paper-plane mr-1.5"></i> Nộp bài về GV`;
            btnSubmit.className = "text-xs px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold transition flex items-center shadow-xs";
            btnSubmit.disabled = false;
          }, 3000);
        }
      }).catch(err => {
        labStorage.setItem('jetbot_pending_student_report', JSON.stringify(payload));
        logOutput(`⚠ Chưa nhận được xác nhận ghi báo cáo: ${err.message}. Báo cáo được lưu trên máy này; hãy kiểm tra Sheet trước khi gửi lại để tránh ghi trùng.`, "err");
        if (btnSubmit) {
          btnSubmit.innerHTML = `<i class="fa-solid fa-rotate-right mr-1.5"></i> Gửi lại báo cáo`;
          btnSubmit.disabled = false;
        }
      });
    }

    function getChallengeProgressStatus(prefix = "Đang thực hiện một phần") {
      const reachedCount = waypoints.filter(wp => wp.reached).length;
      const totalCount = waypoints.length;
      const progressPercent = totalCount ? Math.round((reachedCount / totalCount) * 100) : 0;
      const reachedLabels = waypoints.filter(wp => wp.reached).map(wp => wp.label);
      const detail = reachedLabels.length ? `; đã qua: ${reachedLabels.join(', ')}` : '';
      return `${prefix}: ${reachedCount}/${totalCount} checkpoint (${progressPercent}%)${detail}`;
    }

    // =========================================================================
    // 1. DATA MODELS: CODE MẪU GIÁO VIÊN & CODE KHUNG HỌC SINH
    // =========================================================================
    let isTeacherMode = false;
    let isExamActive = false;
    let TEACHER_PIN = "admin123";

    const TEACHER_CODES = {
      empty: `# Bước 1: Khởi tạo robot
from jetbot import Robot
import time

robot = Robot()

print("Robot tiến lên...")
robot.forward(speed=0.3)
time.sleep(1.0)

robot.stop()
print("Robot đã dừng lại.")`,

      square: `# Thử thách Hình Vuông (A -> B -> C -> D)
from jetbot import Robot
import time

robot = Robot()

def di_thang(giay):
    robot.forward(speed=0.35)
    time.sleep(giay)
    robot.stop()

def re_trai_90_do():
    robot.left(speed=0.3)
    time.sleep(0.89)
    robot.stop()

print("Bắt đầu thử thách đường vuông A-B-C-D...")
for i in range(4):
    print(f"-> Chạy cạnh thứ {i+1}...")
    di_thang(2.94)
    time.sleep(0.2)
    re_trai_90_do()
    time.sleep(0.2)

robot.stop()
print("🏆 Hoàn thành xuất sắc thử thách Hình Vuông (4/4 Checkpoints)!")`,

      zigzag: `# Thử thách Zic-zắc vượt chướng ngại vật
from jetbot import Robot
import time

robot = Robot()
print("Bắt đầu lộ trình Zic-zắc luồn cọc tiêu...")

# 1. Từ Xuất phát (100, 300) -> Điểm 1 (220, 180)
print("-> Bẻ lái hướng lên Điểm 1...")
robot.left(speed=0.3)
time.sleep(0.44)
robot.forward(speed=0.35)
time.sleep(2.50)

# 2. Từ Điểm 1 (220, 180) -> Điểm 2 (340, 400)
print("-> Bẻ lái hướng xuống Điểm 2...")
robot.right(speed=0.3)
time.sleep(1.05)
robot.forward(speed=0.35)
time.sleep(3.70)

# 3. Từ Điểm 2 (340, 400) -> Điểm 3 (460, 180)
print("-> Bẻ lái hướng lên Điểm 3...")
robot.left(speed=0.3)
time.sleep(1.21)
robot.forward(speed=0.35)
time.sleep(3.70)

# 4. Từ Điểm 3 (460, 180) -> Điểm Đích (560, 300)
print("-> Bẻ lái về Đích...")
robot.right(speed=0.3)
time.sleep(1.10)
robot.forward(speed=0.35)
time.sleep(2.30)

robot.stop()
print("🏆 Hoàn thành xuất sắc toàn bộ lộ trình Zic-zắc (4/4 Checkpoints)!")`,

      lesson2: `# Bài 2: Điều khiển toàn diện qua tay cầm PS4
import ipywidgets.widgets as widgets
from jetbot import Robot
import traitlets

robot = Robot()
controller = widgets.Controller(index=0)
display(controller)

traitlets.dlink((controller.axes[1], 'value'), (robot.left_motor, 'value'), transform=lambda x: -x)
traitlets.dlink((controller.axes[3], 'value'), (robot.right_motor, 'value'), transform=lambda x: -x)

print("✔ ĐÃ KÍCH HOẠT LIÊN KẾT TAY CẦM PS4!")
print("Học sinh hãy thao tác trực tiếp trên cần Analog L3/R3, cụm D-pad hoặc các nút bấm.")`,

      lesson3: `# Bài 3: Tự động tránh chướng ngại vật với LiDAR 360°
from jetbot import Robot
import time

robot = Robot()

print("Bắt đầu tuần tra tự động với LiDAR...")
for step in range(60):
    kc = robot.get_lidar_distance(0)
    print(f"Bước {step+1}: Khoảng cách = {kc:.2f} m")

    if kc < 0.65:
        print("--> CẢNH BÁO: Gần vật cản/tường! Lùi lại và quay đầu...")
        robot.stop()
        time.sleep(0.1)
        robot.backward(0.25)
        time.sleep(0.4)
        robot.left(0.4)
        time.sleep(0.5)
    else:
        robot.forward(0.35)
        time.sleep(0.15)

robot.stop()
print("Kết thúc hành trình.")`,

      b4_step1: `# Bước 1: Khởi tạo Camera, Tay cầm và thư mục lưu ảnh Dataset
import traitlets
import ipywidgets.widgets as widgets
from IPython.display import display
from jetbot import Robot, Camera, bgr8_to_jpeg
import os

robot = Robot()
camera = Camera.instance(width=224, height=224)
controller = widgets.Controller(index=0)

traitlets.dlink((controller.axes[1], 'value'), (robot.left_motor, 'value'), transform=lambda x: -x)
traitlets.dlink((controller.axes[3], 'value'), (robot.right_motor, 'value'), transform=lambda x: -x)

os.makedirs('dataset/free', exist_ok=True)
os.makedirs('dataset/blocked', exist_ok=True)

print("✔ Khung hình Live Camera và Tay cầm PS4 đã sẵn sàng ở bảng bên dưới.")`,

      b4_step2: `# Bước 2: Huấn luyện mô hình ResNet-18 với PyTorch
import torch
import torchvision
import time

print("Đang nạp kiến trúc mô hình ResNet-18...")
time.sleep(0.5)

NUM_EPOCHS = 5
for epoch in range(NUM_EPOCHS):
    time.sleep(0.7)
    acc = 0.72 + (epoch * 0.055)
    print(f"Epoch {epoch+1}/{NUM_EPOCHS} -> Loss: {(0.45 - epoch*0.07):.4f} | Accuracy: {acc*100:.1f}%")

print("✔ Đã lưu file trọng số mô hình: best_model.pth")`,

      b4_step4: `# Bước 3: JetBot tự hành tránh vật cản theo thời gian thực (Live Demo)
from jetbot import Robot, Camera
import time

robot = Robot()
camera = Camera.instance(width=224, height=224)

for step in range(80):
    prob_blocked = robot.get_camera_prob_blocked()
    if prob_blocked > 0.5:
        print(f"Bước {step+1}: prob={prob_blocked:.2f} -> Phát hiện vật cản! Tự rẽ trái...")
        robot.left(speed=0.4)
        time.sleep(0.3)
    else:
        robot.forward(speed=0.3)
        time.sleep(0.2)

robot.stop()`,

      b5_step1: `# Bài 5 - Bước 1: Thu thập ảnh hồi quy tọa độ bám đường (x, y)
import ipywidgets
from jetbot import Camera, bgr8_to_jpeg
import os

camera = Camera.instance(width=224, height=224)
DATASET_DIR = 'dataset_xy'
os.makedirs(DATASET_DIR, exist_ok=True)

print("✔ Khởi tạo camera bám làn thành công!")
print("Học sinh hãy nhấp chuột vào tâm đường phía xa trên khung camera để gán điểm (x, y).")`,

      b5_step2: `# Bài 5 - Bước 2: Huấn luyện mạng nơ-ron ResNet-18 Regression
import torch
import torchvision
import time

NUM_EPOCHS = 5
print("Đang nạp kiến trúc mạng ResNet-18 Regression...")
time.sleep(0.5)

for epoch in range(NUM_EPOCHS):
    time.sleep(0.8)
    mse_loss = 0.085 - (epoch * 0.014)
    print(f"Epoch {epoch+1}/{NUM_EPOCHS} -> Đang huấn luyện toàn bộ ảnh | MSE Loss: {mse_loss:.5f}")

print("✔ Huấn luyện thành công mô hình hồi quy bám làn!")
print("✔ Đã lưu file trọng số: best_steering_model_xy.pth")`,

      b5_step4: `# Bài 5 - Bước 3: Robot tự hành bám làn đường đua (Live Demo)
from jetbot import Robot, Camera
import time

robot = Robot()
camera = Camera.instance(width=224, height=224)

speed_gain = 0.28
steering_gain = 0.04
steering_kd = 0.01
last_error = 0.0

print("BẮT ĐẦU TỰ HÀNH BÁM LÀN ĐƯỜNG ĐUA...")

for step in range(150):
    x = robot.get_road_center_x()
    derivative = x - last_error
    steering = (x * steering_gain) + (derivative * steering_kd)
    last_error = x

    robot.left_motor.value = speed_gain - steering * 8
    robot.right_motor.value = speed_gain + steering * 8

    time.sleep(0.08)

robot.stop()
print("Kết thúc phiên chạy bám làn đường đua.")`
    };

    const STUDENT_TEMPLATES = {
      empty: `# Bài 1: Di chuyển cơ bản
from jetbot import Robot
import time

robot = Robot()

# TODO: Hãy điều khiển robot tiến lên trong 1.0 giây với tốc độ 0.3 rồi dừng lại
# Gợi ý:
# robot.forward(speed=...)
# time.sleep(...)
# robot.stop()

`,

      square: `# Thử thách Hình Vuông (A -> B -> C -> D)
from jetbot import Robot
import time

robot = Robot()

# Gợi ý: Mỗi cạnh dài 200px, chạy thẳng khoảng 2.94s ở tốc độ 0.35
# Góc quay 90 độ rẽ trái mất khoảng 0.89s ở tốc độ 0.3
def di_thang(giay=2.94):
    robot.forward(speed=0.35)
    time.sleep(giay)
    robot.stop()

def re_trai_90_do(giay=0.89):
    robot.left(speed=0.3)
    time.sleep(giay)
    robot.stop()

# Lặp 4 lần để đi qua 4 cạnh A -> B -> C -> D
for i in range(4):
    print(f"Đang chạy cạnh thứ {i+1}...")
    di_thang(2.94)
    time.sleep(0.2)
    re_trai_90_do(0.89)
    time.sleep(0.2)

robot.stop()
print("Hoàn thành thử thách!")`,

      zigzag: `# Thử thách Zic-zắc vượt chướng ngại vật
from jetbot import Robot
import time

robot = Robot()
print("Bắt đầu lộ trình Zic-zắc...")

# Gợi ý điều khiển xe luồn lách qua các cọc tiêu 1 -> 2 -> 3 -> Đích:
# 1. Hướng lên điểm 1: robot.left(0.3) trong 0.44s -> robot.forward(0.35) trong 2.50s
# 2. Hướng xuống điểm 2: robot.right(0.3) trong 1.05s -> robot.forward(0.35) trong 3.70s
# 3. Hướng lên điểm 3: robot.left(0.3) trong 1.21s -> robot.forward(0.35) trong 3.70s
# 4. Hướng về Đích: robot.right(0.3) trong 1.10s -> robot.forward(0.35) trong 2.30s
robot.stop()`,

      lesson2: `# Bài 2: Điều khiển qua tay cầm PS4
import ipywidgets.widgets as widgets
from jetbot import Robot
import traitlets

robot = Robot()
controller = widgets.Controller(index=0)
display(controller)

# TODO: Hãy liên kết controller.axes[1] và controller.axes[3] vào 2 động cơ xe
print("Nhấn Run để kích hoạt tay cầm.")`,

      lesson3: `# Bài 3: Tự động tránh vật cản bằng LiDAR 360°
from jetbot import Robot
import time

robot = Robot()

print("Bắt đầu tuần tra tự động với LiDAR...")
for step in range(60):
    kc = robot.get_lidar_distance(0)
    print(f"Bước {step+1}: Khoảng cách = {kc:.2f} m")

    # TODO: Nếu khoảng cách kc < 0.65m thì hãy dừng xe, lùi lại và quay đầu né
    if kc < 0.65:
        pass
    else:
        pass

robot.stop()`,

      b4_step1: `# Bài 4 - Bước 1: Data Collection
from jetbot import Robot, Camera, bgr8_to_jpeg
import ipywidgets.widgets as widgets
import traitlets
import os

robot = Robot()
camera = Camera.instance(width=224, height=224)
controller = widgets.Controller(index=0)

os.makedirs('dataset/free', exist_ok=True)
os.makedirs('dataset/blocked', exist_ok=True)
print("Sẵn sàng thu thập ảnh!")`,

      b4_step2: `# Bài 4 - Bước 2: Huấn luyện mạng ResNet-18
import torch
import torchvision
import time

print("Đang nạp kiến trúc mô hình ResNet-18...")
NUM_EPOCHS = 5

for epoch in range(NUM_EPOCHS):
    time.sleep(0.7)
    print(f"Epoch {epoch+1}/{NUM_EPOCHS} -> Đang huấn luyện...")

print("✔ Đã lưu file trọng số mô hình: best_model.pth")`,

      b4_step4: `# Bài 4 - Bước 3: Tự hành tránh vật cản bằng Camera AI
from jetbot import Robot, Camera
import time

robot = Robot()
camera = Camera.instance(width=224, height=224)

for step in range(80):
    prob_blocked = robot.get_camera_prob_blocked()
    if prob_blocked > 0.5:
        pass
    else:
        pass

robot.stop()`,

      b5_step1: `# Bài 5 - Bước 1: data_collection.ipynb
from jetbot import Camera
import os

camera = Camera.instance(width=224, height=224)
os.makedirs('dataset_xy', exist_ok=True)
print("Camera bám làn đã sẵn sàng.")`,

      b5_step2: `# Bài 5 - Bước 2: Huấn luyện mô hình Hồi quy góc lái
import torch
import time

NUM_EPOCHS = 5
for epoch in range(NUM_EPOCHS):
    time.sleep(0.8)
    print(f"Epoch {epoch+1}/{NUM_EPOCHS} -> Đang huấn luyện tọa độ x, y...")

print("✔ Đã lưu file trọng số: best_steering_model_xy.pth")`,

      b5_step4: `# Bài 5 - Bước 3: Tự hành bám làn theo thời gian thực (PID Steering)
from jetbot import Robot, Camera
import time

robot = Robot()
camera = Camera.instance(width=224, height=224)

speed_gain = 0.28
steering_gain = 0.04

for step in range(150):
    x = robot.get_road_center_x()
    time.sleep(0.08)

robot.stop()`
    };

    function getActiveCodeKey() {
      const lesson = document.getElementById('lesson-select').value;
      if (lesson === 'lesson1') {
        return currentTrackMode;
      } else if (lesson === 'lesson2') {
        return 'lesson2';
      } else if (lesson === 'lesson3') {
        return 'lesson3';
      } else if (lesson === 'lesson4') {
        return `b4_step${currentLesson4Step}`;
      } else {
        return `b5_step${currentLesson5Step}`;
      }
    }

    function updateCodeEditorContent() {
      const key = getActiveCodeKey();
      const editor = document.getElementById('code-editor');
      const template = isRandomExamModeActive() && activeExamCodeTemplate !== null
        ? activeExamCodeTemplate
        : (isTeacherMode
          ? (TEACHER_CODES[key] || STUDENT_TEMPLATES[key])
          : (STUDENT_TEMPLATES[key] || TEACHER_CODES[key]));
      editor.value = template || '';
      providedCodeTemplate = editor.value;
      studentCodeRunEligible = false;
      studentCodeIssuedMovement = false;
    }

    // =========================================================================
    // XỬ LÝ ẨN/HIỆN MẬT KHẨU & QUYỀN GIÁO VIÊN
    // =========================================================================
    function togglePinVisibility() {
      const pinInput = document.getElementById('input-teacher-pin');
      const eyeIcon = document.getElementById('pin-eye-icon');
      if (pinInput.type === 'password') {
        pinInput.type = 'text';
        eyeIcon.className = "fa-solid fa-eye-slash text-sm";
      } else {
        pinInput.type = 'password';
        eyeIcon.className = "fa-solid fa-eye text-sm";
      }
    }

    function handleTeacherAccess() {
      if (isTeacherMode) {
        isTeacherMode = false;
        document.getElementById('teacher-lock-icon').className = "fa-solid fa-lock mr-1.5 text-amber-600";
        document.getElementById('teacher-btn-text').innerText = "Hiện Code Mẫu (PIN)";
        document.getElementById('role-badge').className = "text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-medium border border-blue-200 flex items-center";
        document.getElementById('role-badge').innerHTML = `<i class="fa-solid fa-user-graduate text-[10px] mr-1"></i>Chế độ: Học sinh`;

        document.getElementById('btn-manage-classes').classList.add('hidden');
        document.getElementById('btn-manage-classes').classList.remove('flex');
        document.getElementById('btn-toggle-exam-control').classList.add('hidden');
        document.getElementById('btn-toggle-exam-control').classList.remove('flex');
        document.getElementById('exam-duration-control').classList.add('hidden');
        document.getElementById('exam-duration-control').classList.remove('flex');
        document.getElementById('btn-unlock-exam').classList.add('hidden');
        document.getElementById('btn-unlock-exam').classList.remove('flex');

        updateCodeEditorContent();
        logOutput("🔒 Đã chuyển về Chế độ Học sinh (Ẩn code mẫu).", "info");
      } else {
        const pinInput = document.getElementById('input-teacher-pin');
        pinInput.value = '';
        pinInput.type = 'password';
        document.getElementById('pin-eye-icon').className = "fa-solid fa-eye text-sm";
        document.getElementById('pin-error-msg').classList.add('hidden');
        document.getElementById('pin-modal').classList.remove('hidden');
        setTimeout(() => pinInput.focus(), 100);
      }
    }

    function closePinModal() {
      document.getElementById('pin-modal').classList.add('hidden');
    }

    function submitTeacherPin() {
      const enteredPin = document.getElementById('input-teacher-pin').value.trim();
      if (enteredPin === TEACHER_PIN) {
        isTeacherMode = true;
        closePinModal();

        document.getElementById('teacher-lock-icon').className = "fa-solid fa-lock-open mr-1.5 text-emerald-600";
        document.getElementById('teacher-btn-text').innerText = "Ẩn Code Mẫu (Học sinh)";
        document.getElementById('role-badge').className = "text-xs bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded font-bold border border-emerald-300 flex items-center";
        document.getElementById('role-badge').innerHTML = `<i class="fa-solid fa-chalkboard-user text-[10px] mr-1 text-emerald-600"></i>Chế độ: Giáo viên (Code Mẫu)`;

        const btnManage = document.getElementById('btn-manage-classes');
        btnManage.classList.remove('hidden');
        btnManage.classList.add('flex');

        const btnExamCtrl = document.getElementById('btn-toggle-exam-control');
        btnExamCtrl.classList.remove('hidden');
        btnExamCtrl.classList.add('flex');
        const examDurationControl = document.getElementById('exam-duration-control');
        examDurationControl.classList.remove('hidden');
        examDurationControl.classList.add('flex');
        const savedDuration = Number(labStorage.getItem('jetbot_exam_duration_minutes'));
        if (savedDuration > 0) document.getElementById('exam-duration-minutes').value = savedDuration;
        const btnUnlockExam = document.getElementById('btn-unlock-exam');
        btnUnlockExam.classList.remove('hidden');
        btnUnlockExam.classList.add('flex');

        updateCodeEditorContent();
        playSuccessChime();
        logOutput("🔓 Xác thực thành công! Đã mở quyền Quản lý & Kích hoạt Bài kiểm tra.", "success");
      } else {
        document.getElementById('pin-error-msg').classList.remove('hidden');
        playBeepSound(300, 0.15);
      }
    }

    document.getElementById('input-teacher-pin')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitTeacherPin();
      if (e.key === 'Escape') closePinModal();
    });

    // =========================================================================
    // KÍCH HOẠT CHẾ ĐỘ THI CỦA GIÁO VIÊN & ĐỒNG BỘ MÁY HỌC SINH
    // =========================================================================
    function toggleExamState() {
      if (!isTeacherMode) return;
      isExamActive = !isExamActive;

      const icon = document.getElementById('exam-toggle-icon');
      const text = document.getElementById('exam-toggle-text');
      const btn = document.getElementById('btn-toggle-exam-control');

      if (isExamActive) {
        icon.className = "fa-solid fa-toggle-on mr-1.5 text-emerald-600 text-sm";
        text.innerText = "Chế Độ Thi: ĐANG BẬT";
        btn.className = "flex items-center px-2.5 py-1 bg-emerald-100 border border-emerald-400 rounded text-emerald-900 font-bold shadow-xs";
        labStorage.setItem('jetbot_global_exam_active', 'true');
        logOutput("📢 GIÁO VIÊN ĐÃ MỞ BÀI KIỂM TRA! Toàn bộ học sinh đã thấy nút thi ngẫu nhiên.", "success");
      } else {
        icon.className = "fa-solid fa-toggle-off mr-1.5 text-rose-600 text-sm";
        text.innerText = "Chế Độ Thi: ĐÃ TẮT";
        btn.className = "flex items-center px-2.5 py-1 bg-rose-50 border border-rose-300 rounded text-rose-800 font-bold shadow-xs";
        labStorage.setItem('jetbot_global_exam_active', 'false');
        logOutput("🔒 Giáo viên đã đóng bài kiểm tra.", "info");
      }
      checkExamStateForStudent();
    }

    function unlockExamForNewTest() {
      if (!isTeacherMode) return;

      stopExamTimer();
      activeExamDeadline = 0;
      activeExamStartedAt = 0;
      examReportSubmitted = false;
      activeExamStudentName = "";
      activeExamClassName = "";
      labStorage.removeItem('jetbot_exam_locked');
      labStorage.removeItem('jetbot_active_exam');
      labStorage.setItem('jetbot_global_exam_active', 'false');
      isExamActive = false;

      const icon = document.getElementById('exam-toggle-icon');
      const text = document.getElementById('exam-toggle-text');
      const btn = document.getElementById('btn-toggle-exam-control');
      icon.className = "fa-solid fa-toggle-off mr-1.5 text-rose-600 text-sm";
      text.innerText = "Chế Độ Thi: ĐÃ TẮT";
      btn.className = "flex items-center px-2.5 py-1 bg-rose-50 border border-rose-300 rounded text-rose-800 font-bold shadow-xs";

      if (isRandomExamModeActive()) {
        const lessonKey = currentTrackMode.slice('exam_'.length);
        const lessonSelect = document.getElementById('lesson-select');
        activeExamCodeTemplate = null;
        currentTrackMode = lessonKey;
        if (lessonSelect) {
          lessonSelect.value = lessonKey;
          lessonSelect.dispatchEvent(new Event('change'));
        }
      }

      checkExamStateForStudent();
      updateExamNavigationLock();
      setExamIdentityLocked(false);
      updateExamTimerDisplay();
      logOutput("🔓 Đã mở khóa đề hiện tại. Bật lại chế độ thi để học sinh tạo đề mới.", "info");
    }

    function checkExamStateForStudent() {
      const active = labStorage.getItem('jetbot_global_exam_active') === 'true';
      const examLocked = labStorage.getItem('jetbot_exam_locked') === 'true';
      setExamIdentityLocked(isRandomExamModeActive());
      const examTag = document.getElementById('exam-status-tag');
      const examDurationInput = document.getElementById('exam-duration-minutes');
      if (examDurationInput) {
        examDurationInput.disabled = examLocked;
        examDurationInput.title = examLocked ? "Thời lượng áp dụng cho đề tiếp theo." : "";
      }

      if (examTag) {
        examTag.innerText = examLocked ? "ĐỀ ĐANG KHÓA" : "MỞ THI";
        if (active || examLocked) examTag.classList.remove('hidden');
        else examTag.classList.add('hidden');
      }

      ['1', '2', '3', '4', '5'].forEach(num => {
        const btn = document.getElementById(`btn-exam-mode-${num}`);
        if (btn) {
          if (active && !examLocked) {
            btn.classList.remove('hidden');
            btn.classList.add('inline-flex');
          } else {
            btn.classList.add('hidden');
            btn.classList.remove('inline-flex');
          }
        }
      });

      if (examLocked && !isRandomExamModeActive()) {
        restoreSavedExam();
      } else if (!examLocked && isRandomExamModeActive()) {
        stopExamTimer();
        activeExamDeadline = 0;
        activeExamStartedAt = 0;
        examReportSubmitted = false;
        const lessonKey = currentTrackMode.slice('exam_'.length);
        const lessonSelect = document.getElementById('lesson-select');
        activeExamCodeTemplate = null;
        document.getElementById('checkpoint-hud').classList.add('hidden');

        // Restore the regular lesson environment so its controls become usable again.
        currentTrackMode = lessonKey;
        if (lessonSelect) {
          lessonSelect.value = lessonKey;
          lessonSelect.dispatchEvent(new Event('change'));
        }
        updateExamNavigationLock();
        updateExamTimerDisplay();
        logOutput("🔓 Giáo viên đã mở khóa đề. Học sinh có thể tiếp tục thực hành.", "info");
      }
    }

    setInterval(checkExamStateForStudent, 2000);

    // =========================================================================
    // THUẬT TOÁN TẠO ĐỀ KIỂM TRA SA BÀN NGẪU NHIÊN CHO 5 BÀI HỌC
    // =========================================================================
    let activeExamSeed = 1;
    let activeExamRandomSeed = 1;

    function nextExamRandom() {
      activeExamRandomSeed = (activeExamRandomSeed * 48271) % 2147483647;
      return activeExamRandomSeed / 2147483647;
    }

    function restoreSavedExam() {
      let savedExam;
      try {
        savedExam = JSON.parse(labStorage.getItem('jetbot_active_exam') || 'null');
      } catch (error) {
        savedExam = null;
      }
      if (!savedExam || savedExam.submitted || !['lesson1', 'lesson2', 'lesson3', 'lesson4', 'lesson5'].includes(savedExam.lessonKey)) return false;

      const lessonSelect = document.getElementById('lesson-select');
      if (!lessonSelect) return false;
      lessonSelect.value = savedExam.lessonKey;
      lessonSelect.dispatchEvent(new Event('change'));
      startRandomExamMode(savedExam.lessonKey, {
        restore: true,
        seed: savedExam.seed,
        deadline: savedExam.deadline,
        startedAt: savedExam.startedAt,
        submitted: savedExam.submitted,
        runCount: savedExam.runCount,
        reached: savedExam.reached,
        code: savedExam.code,
        studentName: savedExam.studentName,
        className: savedExam.className
      });
      return true;
    }

    function startRandomExamMode(lessonKey, options = {}) {
      const restoring = options.restore === true;
      if (isRandomExamModeActive() && !restoring) {
        logOutput("⚠ Bạn đang làm bài kiểm tra. Không thể tạo lại đề hoặc đổi sang đề khác.", "info");
        return;
      }
      if (!restoring && labStorage.getItem('jetbot_exam_locked') === 'true') {
        logOutput("⚠ Đề hiện tại đang bị khóa. Chỉ giáo viên mới có thể mở khóa để tạo đề mới.", "info");
        return;
      }

      const nameInput = document.getElementById('student-name-input');
      const classSelect = document.getElementById('student-class-select');
      const currentStudentName = nameInput ? nameInput.value.trim() : "";
      const currentClassName = (classSelect && classSelect.value) || labStorage.getItem('jetbot_student_class') || "";
      if (!restoring && (!currentStudentName || !currentClassName)) {
        alert("Vui lòng nhập họ tên và chọn lớp trước khi bắt đầu bài thi.");
        if (!currentStudentName) nameInput?.focus();
        else classSelect?.focus();
        return;
      }
      activeExamStudentName = restoring
        ? String(options.studentName || currentStudentName || "Chưa nhập tên").trim()
        : currentStudentName;
      activeExamClassName = restoring
        ? String(options.className || currentClassName || "Chung").trim()
        : currentClassName;
      if (nameInput) nameInput.value = activeExamStudentName;
      labStorage.setItem('jetbot_student_name', activeExamStudentName);
      labStorage.setItem('jetbot_student_class', activeExamClassName);
      renderClassDropdown();
      if (classSelect) classSelect.value = activeExamClassName;
      setExamIdentityLocked(true);

      activeExamSeed = Number.isFinite(Number(options.seed)) && Number(options.seed) > 0
        ? Number(options.seed)
        : Math.floor(Math.random() * 2147483646) + 1;
      activeExamRandomSeed = activeExamSeed;
      examReportSubmitted = restoring && options.submitted === true;
      examRunCount = restoring ? Math.max(0, Number(options.runCount) || 0) : 0;
      const savedDeadline = Number(options.deadline);
      activeExamDeadline = restoring && savedDeadline > 0
        ? savedDeadline
        : Date.now() + getExamDurationMinutes() * 60 * 1000;
      const savedStartAt = Number(options.startedAt);
      activeExamStartedAt = restoring && savedStartAt > 0
        ? savedStartAt
        : activeExamDeadline - getExamDurationMinutes() * 60 * 1000;

      currentTrackMode = `exam_${lessonKey}`;
      challengeCompletionReported = false;
      boundaryShape = null;
      robot.trail = [];
      document.getElementById('trophy-modal').classList.add('hidden');
      document.getElementById('checkpoint-hud').classList.remove('hidden');

      if (lessonKey === 'lesson1') {
        // Bài 1: Zic-zắc ngẫu nhiên với các góc uốn lượn thay đổi
        document.getElementById('current-track-badge').innerText = "Sa bàn: 🎲 ĐỀ THI ZIC-ZẮC NGẪU NHIÊN";
        robot.startPos = { x: 80, y: 300, angle: 0 };
        waypoints = [];
        obstacles = [];

        const numTurns = 4;
        const stepX = (canvas.width - 200) / numTurns;
        let currentX = 80;
        let isUpper = nextExamRandom() > 0.5;

        for (let i = 0; i < numTurns; i++) {
          currentX += stepX;
          const randomY = isUpper ? Math.floor(130 + nextExamRandom() * 80) : Math.floor(340 + nextExamRandom() * 90);
          const label = (i === numTurns - 1) ? "Đích" : `${i + 1}`;
          waypoints.push({ x: currentX, y: randomY, label: label, reached: false });

          if (i < numTurns - 1) {
            obstacles.push({
              x: currentX,
              y: isUpper ? randomY + 55 : randomY - 55,
              r: 16,
              type: 'pylon'
            });
          }
          isUpper = !isUpper;
        }

        document.getElementById('code-editor').value = `# BÀI KIỂM TRA BÀI 1: VƯỢT SA BÀN ZIC-ZẮC NGẪU NHIÊN
from jetbot import Robot
import time

robot = Robot()
print("Bắt đầu bài kiểm tra...")

# TODO: Quan sát kỹ các góc uốn lượn và cọc tiêu để đưa xe về ĐÍCH



robot.stop()
print("Hoàn thành bài thi!")`;
        providedCodeTemplate = document.getElementById('code-editor').value;

      } else if (lessonKey === 'lesson2') {
        // Bài 2: Mê cung PS4 ngẫu nhiên - các bức tường mở cửa trái/phải ngẫu nhiên
        document.getElementById('ps4-track-badge').innerText = "Sa bàn: 🎲 ĐỀ THI MÊ CUNG NGẪU NHIÊN";
        robot.startPos = { x: 70, y: 80, angle: 0 };
        waypoints = [
          { x: 300, y: 80, label: '1', reached: false },
          { x: 300, y: 380, label: '2', reached: false },
          { x: 540, y: 240, label: 'Đích', reached: false }
        ];

        obstacles = [];
        const wall1DoorAtTop = nextExamRandom() > 0.5;
        if (wall1DoorAtTop) {
          obstacles.push({ x: 180, y: 160, w: 22, h: 320 });
        } else {
          obstacles.push({ x: 180, y: 0, w: 22, h: 320 });
        }

        const wall2DoorAtTop = nextExamRandom() > 0.5;
        if (wall2DoorAtTop) {
          obstacles.push({ x: 420, y: 160, w: 22, h: 320 });
        } else {
          obstacles.push({ x: 420, y: 0, w: 22, h: 320 });
        }

        obstacles.push({
          x: 300,
          y: Math.floor(180 + nextExamRandom() * 100),
          r: 16,
          type: 'pylon'
        });

      } else if (lessonKey === 'lesson3') {
        // Bài 3: Rải ngẫu nhiên 5 đến 8 khối hộp đỏ trên sàn
        document.getElementById('lidar-track-badge').innerText = "Sa bàn: 🎲 ĐỀ THI LIDAR VẬT CẢN NGẪU NHIÊN";
        robot.startPos = { x: 80, y: 250, angle: 0 };
        waypoints = [{ x: 540, y: 250, label: 'Đích', reached: false }];
        obstacles = [];

        const countBoxes = Math.floor(5 + nextExamRandom() * 4); // 5 đến 8 hộp
        for (let b = 0; b < countBoxes; b++) {
          obstacles.push({
            x: Math.floor(160 + nextExamRandom() * 320),
            y: Math.floor(80 + nextExamRandom() * 320),
            w: 42,
            h: 42
          });
        }

      } else if (lessonKey === 'lesson4' || lessonKey === 'lesson5') {
        // Bài 4 & 5: Đường đua sinh ngẫu nhiên bán kính và đặt vật cản bất ngờ
        robot.startPos = { x: raceTrack.cx, y: raceTrack.cy - raceTrack.ry, angle: 0 };
        waypoints = [];
        obstacles = [];

        // Thay đổi ngẫu nhiên độ cong đường đua
        raceTrack.rx = Math.floor(180 + nextExamRandom() * 50);
        raceTrack.ry = Math.floor(120 + nextExamRandom() * 40);

        // Đặt ngẫu nhiên 2 khối cản bất ngờ trên đường chạy
        const angle1 = Math.PI * 0.4;
        const angle2 = Math.PI * 1.3;
        obstacles.push({
          x: raceTrack.cx + Math.cos(angle1) * raceTrack.rx - 15,
          y: raceTrack.cy + Math.sin(angle1) * raceTrack.ry - 15,
          w: 30,
          h: 30
        });
        obstacles.push({
          x: raceTrack.cx + Math.cos(angle2) * raceTrack.rx - 15,
          y: raceTrack.cy + Math.sin(angle2) * raceTrack.ry - 15,
          w: 30,
          h: 30
        });
      }

      const examCodeEditor = document.getElementById('code-editor');
      if (examCodeEditor && !/^# Bài thi\b/im.test(examCodeEditor.value)) {
        examCodeEditor.value = `# Bài thi - ${lessonKey}\n${examCodeEditor.value}`;
      }
      if (examCodeEditor) {
        activeExamCodeTemplate = examCodeEditor.value;
        providedCodeTemplate = activeExamCodeTemplate;
        if (restoring && typeof options.code === 'string') {
          examCodeEditor.value = options.code;
        }
      }

      resetRobotPosition();
      if (restoring && Array.isArray(options.reached)) {
        waypoints.forEach((waypoint, index) => {
          waypoint.reached = options.reached[index] === true;
        });
      }
      updateCheckpointHUD();
      labStorage.setItem('jetbot_exam_locked', 'true');
      labStorage.setItem('jetbot_active_exam', JSON.stringify({
        lessonKey,
        seed: activeExamSeed,
        deadline: activeExamDeadline,
        startedAt: activeExamStartedAt,
        submitted: examReportSubmitted,
        runCount: examRunCount,
        studentName: activeExamStudentName,
        className: activeExamClassName,
        reached: waypoints.map(wp => wp.reached),
        code: examCodeEditor?.value || ''
      }));
      updateExamNavigationLock();
      startExamTimer();
      logOutput(`🎲 Đã kích hoạt Đề thi Sa bàn ngẫu nhiên cho [${lessonKey}]!`, "success");
      playSuccessChime();
    }

    const CHALLENGE_PRESETS = {
      empty: {
        name: "Sa bàn Trống",
        intro: `
          <h3 class="font-bold text-base text-slate-800">Bài 1: Làm quen chuyển động cơ bản</h3>
          <p>Học sinh thực hành gọi các hàm di chuyển: <code>robot.forward(speed)</code>, <code>robot.backward(speed)</code>, <code>robot.left(speed)</code>, <code>robot.right(speed)</code> và dừng xe với <code>robot.stop()</code>.</p>
        `
      },
      square: {
        name: "Thử thách: Hình Vuông (A-B-C-D)",
        intro: `
          <h3 class="font-bold text-base text-slate-800">Thử thách 1: Chạy theo đường Vuông A-B-C-D</h3>
          <p>Học sinh lập trình robot chạy thẳng và quay góc 90 độ lặp lại 4 lần để đi qua tất cả các điểm mốc theo thứ tự A -> B -> C -> D.</p>
        `
      },
      zigzag: {
        name: "Thử thách: Vượt cọc Zic-zắc",
        intro: `
          <h3 class="font-bold text-base text-slate-800">Thử thách 2: Luồn lách qua cọc tiêu Zic-zắc</h3>
          <p>Điều khiển xe bẻ lái uốn lượn vượt qua các cọc tiêu màu cam để lần lượt đi qua các điểm 1 -> 2 -> 3 -> Đích.</p>
        `
      }
    };

    const LESSON_4_STEPS = {
      1: {
        badge: "Bước 1: data_collection.ipynb",
        intro: `
          <h3 class="font-bold text-base text-slate-800">Bước 1: Thu thập tập dữ liệu ảnh (Data Collection)</h3>
          <p>Mở camera CSI 224x224. <b>Bấm Run để kết nối tay cầm PS4 hoặc kéo xe trên sa bàn</b> tới gần vật cản/vị trí trống rồi bấm <b>add free</b> hoặc <b>add blocked</b>.</p>
        `
      },
      2: {
        badge: "Bước 2: train_model_resnet18.ipynb",
        intro: `
          <h3 class="font-bold text-base text-slate-800">Bước 2: Huấn luyện mạng nơ-ron ResNet-18 (Classification)</h3>
          <p>Huấn luyện mạng phân loại hình ảnh (PyTorch ResNet-18) qua 5 Epochs, lưu lại trọng số <code>best_model.pth</code>.</p>
        `
      },
      4: {
        badge: "Bước 3: live_demo_resnet18_trt.ipynb",
        intro: `
          <h3 class="font-bold text-base text-slate-800">Bước 3: Chạy tự hành tránh vật cản bằng Camera AI (Live Demo)</h3>
          <p>Mô hình đọc từng khung hình từ camera để dự đoán xác suất bị chặn <code>prob_blocked</code>. Nếu <code>prob_blocked > 0.5</code>, robot tự rẽ trái.</p>
        `
      }
    };

    const LESSON_5_STEPS = {
      1: {
        badge: "Bước 1: data_collection.ipynb (Road Following)",
        intro: `
          <h3 class="font-bold text-base text-slate-800">Bài 5 - Bước 1: Thu thập dữ liệu bám làn (Image Regression)</h3>
          <p><b>Giữ chuột kéo xe</b> đặt vào nhiều vị trí khác nhau trên đường đua (lăn chuột để xoay hướng xe). Sau đó <b>nhấp chuột vào tâm đường</b> trên camera để gán điểm (x, y) và bấm Lưu ảnh.</p>
        `
      },
      2: {
        badge: "Bước 2: train_model.ipynb (ResNet-18 Regression)",
        intro: `
          <h3 class="font-bold text-base text-slate-800">Bài 5 - Bước 2: Huấn luyện mạng nơ-ron hồi quy góc lái</h3>
          <p>Mạng ResNet-18 huấn luyện qua toàn bộ số ảnh thực tế đã thu thập qua 5 Epochs (vòng lặp). Đoán tọa độ [x, y] để lái xe chính xác.</p>
        `
      },
      4: {
        badge: "Bước 3: live_demo_trt.ipynb (Bám làn tự hành)",
        intro: `
          <h3 class="font-bold text-base text-slate-800">Bài 5 - Bước 3: Tự hành bám làn theo thời gian thực (PID Steering)</h3>
          <p>Camera liên tục trích xuất tọa độ tâm đường $x \in [-1.0, 1.0]$. Thuật toán PID tự động điều chỉnh tốc độ 2 bánh xe để giữ xe luôn chạy chính giữa đường đua!</p>
        `
      }
    };

    // ==========================================
    // 2. SIMULATION & ROBOT ENGINE
    // ==========================================
    const canvas = document.getElementById('simCanvas');
    const ctx = canvas.getContext('2d');

    const camCanvas = document.getElementById('cameraCanvas');
    const camCtx = camCanvas.getContext('2d');

    const pipCamCanvas = document.getElementById('pipCameraCanvas');
    const pipCamCtx = pipCamCanvas.getContext('2d');

    let currentTrackMode = 'empty';
    let activeExamCodeTemplate = null;
    let currentLidarArena = 'maze';
    let currentPS4Maze = 'free';
    let currentLesson4Step = 1;
    let currentLesson5Step = 1;
    let zoomLevel = 1.0;

    function isRandomExamModeActive() {
      return currentTrackMode.startsWith('exam_');
    }

    function blockNavigationDuringExam() {
      if (!isRandomExamModeActive()) return false;
      logOutput("⚠ Bạn đang làm bài kiểm tra. Hãy hoàn thành đề hiện tại trước khi đổi bài hoặc sa bàn.", "info");
      return true;
    }

    function updateExamNavigationLock() {
      const examActive = isRandomExamModeActive();
      const lessonSelect = document.getElementById('lesson-select');
      if (lessonSelect) {
        lessonSelect.disabled = examActive;
        lessonSelect.title = examActive ? "Đang làm bài kiểm tra; không thể đổi bài." : "";
        lessonSelect.classList.toggle('opacity-60', examActive);
        lessonSelect.classList.toggle('cursor-not-allowed', examActive);
      }

      document.querySelectorAll('#challenge-control-box-1 button, #challenge-control-box-2 button, #challenge-control-box-3 button, #challenge-control-box-4 button, #challenge-control-box-5 button').forEach(button => {
        button.disabled = examActive;
        button.title = examActive ? "Đang làm bài kiểm tra; không thể đổi sa bàn hoặc tạo đề khác." : "";
        button.classList.toggle('opacity-60', examActive);
        button.classList.toggle('cursor-not-allowed', examActive);
      });
    }

    let freeCount = 0;
    let blockedCount = 0;
    let roadDatasetCount = 0;
    let datasetStore = [];

    let isGamepadLinked = false;
    let providedCodeTemplate = '';
    let studentCodeRunEligible = false;
    let studentCodeIssuedMovement = false;
    let studentProgressReportedThisRun = false;
    let studentManualInterventionThisRun = false;
    let lastReportedCheckpointCount = 0;
    let challengeCompletionReported = false;

    let roadTarget = { x: 0.0, y: 0.35, pixelX: 112, pixelY: 150 };

    const robot = {
      x: 300,
      y: 260,
      angle: 0,
      radius: 20,
      leftSpeed: 0,
      rightSpeed: 0,
      trail: [],
      startPos: { x: 300, y: 260, angle: 0 }
    };

    let waypoints = [];
    let obstacles = [];
    let boundaryShape = null;
    let obstacleCollisionActive = false;

    const raceTrack = {
      cx: 320, cy: 260, rx: 210, ry: 140, roadWidth: 70
    };

    function setupTrack(mode) {
      currentTrackMode = mode;
      challengeCompletionReported = false;
      lastReportedCheckpointCount = 0;
      studentProgressReportedThisRun = false;
      boundaryShape = null;
      robot.trail = [];
      document.getElementById('trophy-modal').classList.add('hidden');
      const hudCp = document.getElementById('checkpoint-hud');

      if (mode === 'empty') {
        hudCp.classList.add('hidden');
        robot.startPos = { x: 300, y: 260, angle: 0 };
        waypoints = [];
        obstacles = [];
      } else if (mode === 'square') {
        hudCp.classList.remove('hidden');
        robot.startPos = { x: 180, y: 380, angle: 0 };
        waypoints = [
          { x: 380, y: 380, label: 'A', reached: false },
          { x: 380, y: 180, label: 'B', reached: false },
          { x: 180, y: 180, label: 'C', reached: false },
          { x: 180, y: 380, label: 'D', reached: false }
        ];
        obstacles = [{ x: 280, y: 280, w: 40, h: 40 }];
      } else if (mode === 'zigzag') {
        hudCp.classList.remove('hidden');
        robot.startPos = { x: 100, y: 300, angle: 0 };
        waypoints = [
          { x: 220, y: 180, label: '1', reached: false },
          { x: 340, y: 400, label: '2', reached: false },
          { x: 460, y: 180, label: '3', reached: false },
          { x: 560, y: 300, label: 'Đích', reached: false }
        ];
        obstacles = [
          { x: 220, y: 300, r: 16, type: 'pylon' },
          { x: 340, y: 260, r: 16, type: 'pylon' },
          { x: 460, y: 300, r: 16, type: 'pylon' }
        ];
      } else if (mode === 'racetrack') {
        hudCp.classList.add('hidden');
        robot.startPos = { x: raceTrack.cx, y: raceTrack.cy - raceTrack.ry, angle: 0 };
        waypoints = [];
        obstacles = [];
      } else {
        hudCp.classList.add('hidden');
        robot.startPos = { x: 300, y: 250, angle: 0 };
        waypoints = [];
        obstacles = [];
      }

      resetRobotPosition();
      updateCheckpointHUD();
    }

    function setupPS4Maze(mazeType) {
      currentPS4Maze = mazeType;
      challengeCompletionReported = false;
      lastReportedCheckpointCount = 0;
      studentProgressReportedThisRun = false;
      currentTrackMode = 'ps4_' + mazeType;
      boundaryShape = null;
      robot.trail = [];
      document.getElementById('checkpoint-hud').classList.remove('hidden');

      if (mazeType === 'maze_s') {
        robot.startPos = { x: 80, y: 100, angle: 0 };
        waypoints = [
          { x: 540, y: 100, label: '1', reached: false },
          { x: 100, y: 260, label: '2', reached: false },
          { x: 540, y: 420, label: 'Đích', reached: false }
        ];
        obstacles = [
          { x: 180, y: 0, w: 22, h: 320 },
          { x: 360, y: 180, w: 22, h: 360 },
          { x: 180, y: 340, w: 90, h: 22 }
        ];
      } else if (mazeType === 'maze_room') {
        robot.startPos = { x: 90, y: 90, angle: 0 };
        waypoints = [
          { x: 540, y: 100, label: 'A', reached: false },
          { x: 540, y: 420, label: 'B', reached: false },
          { x: 100, y: 420, label: 'Đích', reached: false }
        ];
        obstacles = [
          { x: 220, y: 0, w: 22, h: 240 },
          { x: 220, y: 320, w: 22, h: 220 },
          { x: 420, y: 120, w: 22, h: 420 },
          { x: 320, y: 130, r: 16, type: 'pylon' },
          { x: 320, y: 350, r: 16, type: 'pylon' },
          { x: 510, y: 260, r: 16, type: 'pylon' }
        ];
      } else if (mazeType === 'maze_complex') {
        robot.startPos = { x: 80, y: 80, angle: 0 };
        waypoints = [
          { x: 320, y: 80, label: '1', reached: false },
          { x: 320, y: 260, label: '2', reached: false },
          { x: 540, y: 440, label: 'Đích', reached: false }
        ];
        obstacles = [
          { x: 160, y: 0, w: 22, h: 360 },
          { x: 160, y: 420, w: 180, h: 22 },
          { x: 400, y: 140, w: 22, h: 380 },
          { x: 240, y: 140, w: 180, h: 22 },
          { x: 480, y: 0, w: 22, h: 280 }
        ];
      } else {
        document.getElementById('checkpoint-hud').classList.add('hidden');
        robot.startPos = { x: 300, y: 250, angle: 0 };
        waypoints = [];
        obstacles = [];
      }

      resetRobotPosition();
      updateCheckpointHUD();
    }

    function setupLidarTrack(arenaType) {
      currentLidarArena = arenaType;
      currentTrackMode = 'lidar_' + arenaType;
      waypoints = [];
      robot.trail = [];
      document.getElementById('checkpoint-hud').classList.add('hidden');

      if (arenaType === 'maze') {
        boundaryShape = null;
        robot.startPos = { x: 90, y: 90, angle: 0 };
        obstacles = [
          { x: 180, y: 0, w: 20, h: 320 },
          { x: 340, y: 170, w: 20, h: 350 },
          { x: 490, y: 0, w: 20, h: 300 }
        ];
      } else if (arenaType === 'circle') {
        boundaryShape = { type: 'circle', x: 320, y: 260, r: 210 };
        robot.startPos = { x: 320, y: 260, angle: 0 };
        obstacles = [
          { x: 320, y: 180, r: 18, type: 'pylon' },
          { x: 250, y: 310, r: 18, type: 'pylon' },
          { x: 390, y: 310, r: 18, type: 'pylon' }
        ];
      } else if (arenaType === 'box') {
        boundaryShape = { type: 'box', x: 80, y: 60, w: 500, h: 380 };
        robot.startPos = { x: 330, y: 250, angle: 0 };
        obstacles = [
          { x: 230, y: 180, w: 50, h: 50 },
          { x: 380, y: 280, w: 50, h: 50 }
        ];
      } else {
        boundaryShape = null;
        robot.startPos = { x: 300, y: 250, angle: 0 };
        obstacles = [];
      }

      resetRobotPosition();
    }

    function addObstacleDirectly() {
      const forwardDist = 65;
      const targetX = robot.x + Math.cos(robot.angle) * forwardDist;
      const targetY = robot.y + Math.sin(robot.angle) * forwardDist;
      obstacles.push({ x: targetX - 15, y: targetY - 15, w: 30, h: 30 });
      logOutput("✔ Đã thêm 1 khối cản đỏ trước mũi xe!");
      playBeepSound(440, 0.08);
    }

    let isDraggingRobot = false;
    let dragHasMoved = false;

    function markManualRobotIntervention() {
      if (!isCodeRunning || !studentCodeRunEligible || studentManualInterventionThisRun) return;
      studentManualInterventionThisRun = true;
      logOutput("⚠ Đã phát hiện điều khiển robot bằng chuột trong khi chạy code. Lượt này sẽ không được tính hoàn thành.", "err");
    }

    canvas.addEventListener('mousedown', (e) => {
      initAudio();
      if (e.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      const clickX = (e.clientX - rect.left) / zoomLevel;
      const clickY = (e.clientY - rect.top) / zoomLevel;

      if (Math.hypot(clickX - robot.x, clickY - robot.y) <= robot.radius + 14) {
        isDraggingRobot = true;
        dragHasMoved = false;
        canvas.style.cursor = 'grabbing';
      }
    });

    canvas.addEventListener('mousemove', (e) => {
      if (isDraggingRobot) {
        dragHasMoved = true;
        markManualRobotIntervention();
        const rect = canvas.getBoundingClientRect();
        robot.x = (e.clientX - rect.left) / zoomLevel;
        robot.y = (e.clientY - rect.top) / zoomLevel;

        if (currentTrackMode === 'racetrack' || currentTrackMode.startsWith('exam_')) {
          const dx = robot.x - raceTrack.cx;
          const dy = robot.y - raceTrack.cy;
          robot.angle = Math.atan2(dy, dx) + Math.PI / 2;
        }
      }
    });

    window.addEventListener('mouseup', () => {
      if (isDraggingRobot) {
        isDraggingRobot = false;
        canvas.style.cursor = 'crosshair';
      }
    });

    canvas.addEventListener('click', (e) => {
      if (dragHasMoved) {
        dragHasMoved = false;
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const clickX = (e.clientX - rect.left) / zoomLevel;
      const clickY = (e.clientY - rect.top) / zoomLevel;

      if (Math.hypot(clickX - robot.x, clickY - robot.y) <= robot.radius + 15) return;
      if (currentTrackMode === 'racetrack') return;

      obstacles.push({ x: clickX - 15, y: clickY - 15, w: 30, h: 30 });
      playBeepSound(440, 0.06);
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const angleDelta = (e.deltaY > 0 ? 1 : -1) * (Math.PI / 18);
      robot.angle += angleDelta;
      markManualRobotIntervention();
    }, { passive: false });

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const clickX = (e.clientX - rect.left) / zoomLevel;
      const clickY = (e.clientY - rect.top) / zoomLevel;

      for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        if (obs.type === 'pylon') {
          if (Math.hypot(clickX - obs.x, clickY - obs.y) <= obs.r + 5) {
            obstacles.splice(i, 1);
            playBeepSound(330, 0.08);
            return;
          }
        } else {
          if (clickX >= obs.x - 5 && clickX <= obs.x + obs.w + 5 && clickY >= obs.y - 5 && clickY <= obs.y + obs.h + 5) {
            obstacles.splice(i, 1);
            playBeepSound(330, 0.08);
            return;
          }
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if (['TEXTAREA', 'INPUT'].includes(document.activeElement.tagName)) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
      initAudio();
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        tryMoveRobotTo(robot.x + Math.cos(robot.angle) * 4, robot.y + Math.sin(robot.angle) * 4);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        tryMoveRobotTo(robot.x - Math.cos(robot.angle) * 4, robot.y - Math.sin(robot.angle) * 4);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        robot.angle -= 0.08;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        robot.angle += 0.08;
      }
    });

    function undoLastObstacle() { if (obstacles.length > 0) obstacles.pop(); }
    function clearAllObstacles() { obstacles = []; }

    function resetRobotPosition() {
      lastPhysicsTime = performance.now();
      robot.x = robot.startPos.x;
      robot.y = robot.startPos.y;
      robot.angle = robot.startPos.angle;
      robot.leftSpeed = 0;
      robot.rightSpeed = 0;
      obstacleCollisionActive = false;
      waypoints.forEach(wp => wp.reached = false);
      updateCheckpointHUD();
    }

    function clearTrails() { robot.trail = []; }

    function zoomArena(delta) {
      zoomLevel = Math.max(0.6, Math.min(2.0, zoomLevel + delta));
      document.getElementById('zoom-level-text').innerText = `${Math.round(zoomLevel * 100)}%`;
    }

    function updateCheckpointHUD() {
      if (waypoints.length === 0) return;
      const reachedCount = waypoints.filter(wp => wp.reached).length;
      document.getElementById('cp-count').innerText = `${reachedCount}/${waypoints.length}`;
      if (!isTeacherMode && studentManualInterventionThisRun) return;
      if (reachedCount === waypoints.length && waypoints.length > 0 && !challengeCompletionReported) {
        challengeCompletionReported = true;
        document.getElementById('trophy-modal').classList.remove('hidden');
        playSuccessChime();
        studentProgressReportedThisRun = true;
        lastReportedCheckpointCount = reachedCount;
        submitStudentReport("Hoàn thành xuất sắc toàn bộ chặng", {
          silentIfMissingName: isRandomExamModeActive()
        });
      } else if (reachedCount > lastReportedCheckpointCount && reachedCount < waypoints.length) {
        if (!isRandomExamModeActive()) {
          submitStudentReport(getChallengeProgressStatus("Đạt tiến độ một phần"));
        } else {
          saveActiveExamState();
        }
        studentProgressReportedThisRun = true;
        lastReportedCheckpointCount = reachedCount;
      }
    }

    function resizeCanvas() {
      canvas.width = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
    }
    window.addEventListener('resize', resizeCanvas);

    // ==========================================
    // 3. LIDAR & CAMERA FPV & ALBUM DATASET
    // ==========================================
    function getDistanceAndColorInDirection(angleOffsetDeg) {
      const totalAngle = robot.angle + (angleOffsetDeg * Math.PI / 180);
      const maxRange = 360;
      const step = 3;

      for (let r = 0; r < maxRange; r += step) {
        const checkX = robot.x + Math.cos(totalAngle) * r;
        const checkY = robot.y + Math.sin(totalAngle) * r;

        if (boundaryShape) {
          if (boundaryShape.type === 'circle') {
            const distCenter = Math.hypot(checkX - boundaryShape.x, checkY - boundaryShape.y);
            if (distCenter >= boundaryShape.r) return { dist: r / 100.0, color: '#a855f7' };
          } else if (boundaryShape.type === 'box') {
            if (checkX <= boundaryShape.x || checkX >= boundaryShape.x + boundaryShape.w ||
                checkY <= boundaryShape.y || checkY >= boundaryShape.y + boundaryShape.h) {
              return { dist: r / 100.0, color: '#a855f7' };
            }
          }
        } else {
          if (checkX <= 10 || checkX >= canvas.width - 10 || checkY <= 10 || checkY >= canvas.height - 10) {
            return { dist: r / 100.0, color: '#475569' };
          }
        }

        for (let obs of obstacles) {
          if (obs.type === 'pylon') {
            const dx = checkX - obs.x;
            const dy = checkY - obs.y;
            if (dx*dx + dy*dy <= obs.r*obs.r) return { dist: r / 100.0, color: '#f97316' };
          } else {
            if (checkX >= obs.x && checkX <= obs.x + obs.w && checkY >= obs.y && checkY <= obs.y + obs.h) {
              return { dist: r / 100.0, color: '#ef4444' };
            }
          }
        }
      }
      return { dist: maxRange / 100.0, color: null };
    }

    function getDistanceInDirection(angleOffsetDeg) {
      return getDistanceAndColorInDirection(angleOffsetDeg).dist;
    }

    function getObstaclePenetrationAt(obs, x, y) {
      if (obs.type === 'pylon') {
        return robot.radius + obs.r - Math.hypot(x - obs.x, y - obs.y);
      }

      const dx = Math.max(obs.x - x, 0, x - (obs.x + obs.w));
      const dy = Math.max(obs.y - y, 0, y - (obs.y + obs.h));
      const distanceOutside = Math.hypot(dx, dy);
      if (distanceOutside > 0) return robot.radius - distanceOutside;

      const distanceToNearestEdge = Math.min(x - obs.x, obs.x + obs.w - x, y - obs.y, obs.y + obs.h - y);
      return robot.radius + distanceToNearestEdge;
    }

    function robotOverlapsObstacleAt(x, y) {
      return obstacles.some(obs => getObstaclePenetrationAt(obs, x, y) > 0);
    }

    function tryMoveRobotTo(x, y) {
      if (boundaryShape && boundaryShape.type === 'box') {
        x = Math.max(boundaryShape.x + robot.radius, Math.min(boundaryShape.x + boundaryShape.w - robot.radius, x));
        y = Math.max(boundaryShape.y + robot.radius, Math.min(boundaryShape.y + boundaryShape.h - robot.radius, y));
      }

      const previousPenetrations = obstacles.map(obs => getObstaclePenetrationAt(obs, robot.x, robot.y));
      const nextPenetrations = obstacles.map(obs => getObstaclePenetrationAt(obs, x, y));
      const blocked = nextPenetrations.some((penetration, index) => {
        if (penetration <= 0) return false;
        // Nếu robot được kéo đặt vào vật cản, cho phép em điều khiển xe thoát ra.
        return !(previousPenetrations[index] > 0 && penetration < previousPenetrations[index] - 0.01);
      });

      if (blocked) {
        reportObstacleCollision();
        return false;
      }

      robot.x = x;
      robot.y = y;
      if (!robotOverlapsObstacleAt(x, y)) obstacleCollisionActive = false;
      return true;
    }

    function reportObstacleCollision() {
      if (!obstacleCollisionActive) {
        logOutput("💥 Va chạm vật cản! Robot bị chặn lại. Hãy lùi hoặc đổi hướng.", "err");
        playBeepSound(240, 0.12);
      }
      obstacleCollisionActive = true;
    }

    function calculateCameraProbBlocked() {
      let minCameraDist = 3.5;
      for (let a = -25; a <= 25; a += 8) {
        const d = getDistanceInDirection(a);
        if (d < minCameraDist) minCameraDist = d;
      }
      let prob = 0.05;
      if (minCameraDist < 0.65) {
        prob = Math.min(0.98, 0.5 + (0.65 - minCameraDist) * 1.5);
      } else if (minCameraDist < 1.2) {
        prob = Math.max(0.08, 0.45 - (minCameraDist - 0.65) * 0.4);
      }
      return prob;
    }

    function calculateRoadCenterX() {
      const dx = robot.x - raceTrack.cx;
      const dy = robot.y - raceTrack.cy;
      const angleOnTrack = Math.atan2(dy, dx);

      const tangentAngle = angleOnTrack + Math.PI / 2;
      let headingDiff = robot.angle - tangentAngle;
      while (headingDiff > Math.PI) headingDiff -= Math.PI * 2;
      while (headingDiff < -Math.PI) headingDiff += Math.PI * 2;

      const currentRadius = Math.hypot(dx, dy);
      const idealRadius = Math.hypot(Math.cos(angleOnTrack) * raceTrack.rx, Math.sin(angleOnTrack) * raceTrack.ry);
      const crossTrackError = (currentRadius - idealRadius) / (raceTrack.roadWidth / 2);

      const targetSteerX = Math.max(-1.0, Math.min(1.0, crossTrackError * 0.7 + headingDiff * 0.5));
      return targetSteerX;
    }

    let currentPipSize = 190;

    function setPipSize(sizePx) {
      currentPipSize = Math.max(120, Math.min(360, sizePx));
      pipCamCanvas.width = currentPipSize;
      pipCamCanvas.height = currentPipSize;
      document.getElementById('pip-res-label').innerText = `${currentPipSize}px`;
    }

    const pipHandle = document.getElementById('pip-resize-handle');
    let isResizingPip = false;
    let startResizeX = 0;
    let startPipSize = 190;

    pipHandle.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      isResizingPip = true;
      startResizeX = e.clientX;
      startPipSize = currentPipSize;
      document.body.style.cursor = 'nwse-resize';
    });

    window.addEventListener('mousemove', (e) => {
      if (!isResizingPip) return;
      const deltaX = startResizeX - e.clientX;
      setPipSize(startPipSize + deltaX);
    });

    window.addEventListener('mouseup', () => {
      if (isResizingPip) {
        isResizingPip = false;
        document.body.style.cursor = 'default';
      }
    });

    pipHandle.addEventListener('touchstart', (e) => {
      e.stopPropagation();
      isResizingPip = true;
      startResizeX = e.touches[0].clientX;
      startPipSize = currentPipSize;
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (!isResizingPip || e.touches.length === 0) return;
      const deltaX = startResizeX - e.touches[0].clientX;
      setPipSize(startPipSize + deltaX);
    }, { passive: true });

    window.addEventListener('touchend', () => {
      isResizingPip = false;
    });

    function renderVirtualCameraView() {
      const renderOnContext = (targetCtx, w, h) => {
        targetCtx.fillStyle = '#0f172a';
        targetCtx.fillRect(0, 0, w, h / 2);
        targetCtx.fillStyle = '#1e293b';
        targetCtx.fillRect(0, h / 2, w, h / 2);

        const fov = 65;
        const numRays = 112;
        const colWidth = w / numRays;

        for (let i = 0; i < numRays; i++) {
          const rayAngle = -fov/2 + (i / numRays) * fov;
          const rayRes = getDistanceAndColorInDirection(rayAngle);
          const dist = Math.max(0.15, rayRes.dist * Math.cos(rayAngle * Math.PI / 180));

          if (rayRes.color && dist < 3.2) {
            const wallHeight = Math.min(h, Math.max(8, (1.1 / dist) * (h / 2)));
            const top = (h / 2) - wallHeight / 2;

            targetCtx.fillStyle = rayRes.color;
            targetCtx.fillRect(i * colWidth, top, colWidth + 0.5, wallHeight);

            targetCtx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.8, dist / 3.0)})`;
            targetCtx.fillRect(i * colWidth, top, colWidth + 0.5, wallHeight);
          }
        }

        if (currentTrackMode === 'racetrack' || currentTrackMode.startsWith('exam_')) {
          const centerXOffset = calculateRoadCenterX() * (w * 0.31);

          targetCtx.fillStyle = '#334155';
          targetCtx.beginPath();
          targetCtx.moveTo(0, h);
          targetCtx.lineTo(w, h);
          targetCtx.lineTo((w / 2) + centerXOffset + (w * 0.18), h * 0.51);
          targetCtx.lineTo((w / 2) + centerXOffset - (w * 0.18), h * 0.51);
          targetCtx.closePath();
          targetCtx.fill();

          targetCtx.strokeStyle = '#facc15';
          targetCtx.lineWidth = Math.max(2, w * 0.015);
          targetCtx.setLineDash([6, 5]);
          targetCtx.beginPath();
          targetCtx.moveTo((w / 2) + centerXOffset, h * 0.51);
          targetCtx.lineTo(w / 2, h);
          targetCtx.stroke();
          targetCtx.setLineDash([]);

          const targetRatioX = roadTarget.pixelX / 224;
          const targetRatioY = roadTarget.pixelY / 224;
          targetCtx.beginPath();
          targetCtx.arc(targetRatioX * w, targetRatioY * h, Math.max(4, w * 0.026), 0, Math.PI * 2);
          targetCtx.fillStyle = '#10b981';
          targetCtx.fill();
          targetCtx.strokeStyle = '#ffffff';
          targetCtx.lineWidth = 1.5;
          targetCtx.stroke();
        }

        targetCtx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        targetCtx.lineWidth = 1;
        targetCtx.beginPath();
        targetCtx.moveTo((w / 2) - 8, h / 2); targetCtx.lineTo((w / 2) + 8, h / 2);
        targetCtx.moveTo(w / 2, (h / 2) - 8); targetCtx.lineTo(w / 2, (h / 2) + 8);
        targetCtx.stroke();
      };

      renderOnContext(camCtx, 224, 224);

      const currentLesson = document.getElementById('lesson-select').value;
      const pipBox = document.getElementById('pip-camera-box');
      if (currentLesson === 'lesson4' || currentLesson === 'lesson5') {
        pipBox.classList.remove('hidden');
        renderOnContext(pipCamCtx, currentPipSize, currentPipSize);
      } else {
        pipBox.classList.add('hidden');
      }
    }

    camCanvas.addEventListener('click', (e) => {
      if (document.getElementById('lesson-select').value !== 'lesson5') return;
      const rect = camCanvas.getBoundingClientRect();
      roadTarget.pixelX = e.clientX - rect.left;
      roadTarget.pixelY = e.clientY - rect.top;

      roadTarget.x = ((roadTarget.pixelX / 224.0) - 0.5) * 2.0;
      roadTarget.y = 1.0 - (roadTarget.pixelY / 224.0);

      document.getElementById('target-x-val').innerText = roadTarget.x.toFixed(2);
      document.getElementById('target-y-val').innerText = roadTarget.y.toFixed(2);
      playBeepSound(600, 0.05);
    });

    function saveRoadSnapshot() {
      roadDatasetCount++;
      document.getElementById('count-road').innerText = roadDatasetCount;
      const snapshotUrl = camCanvas.toDataURL('image/jpeg', 0.8);
      datasetStore.push({
        dataUrl: snapshotUrl,
        type: 'road',
        label: `x: ${roadTarget.x.toFixed(2)}, y: ${roadTarget.y.toFixed(2)}`,
        x: roadTarget.x,
        y: roadTarget.y
      });
      updateDatasetBadges();
      logOutput(`[DATASET_XY] Đã lưu 1 ảnh hồi quy: x=${roadTarget.x.toFixed(2)}, y=${roadTarget.y.toFixed(2)}`);
      playBeepSound(800, 0.08);
    }

    function captureDataset(label) {
      const snapshotUrl = camCanvas.toDataURL('image/jpeg', 0.8);
      if (label === 'free') {
        freeCount++;
        document.getElementById('count-free').innerText = freeCount;
        datasetStore.push({ dataUrl: snapshotUrl, type: 'collision', label: 'free' });
        logOutput(`[DATASET] Đã lưu 1 ảnh vào 'dataset/free'`);
        playBeepSound(700, 0.08);
      } else {
        blockedCount++;
        document.getElementById('count-blocked').innerText = blockedCount;
        datasetStore.push({ dataUrl: snapshotUrl, type: 'collision', label: 'blocked' });
        logOutput(`[DATASET] Đã lưu 1 ảnh vào 'dataset/blocked'`, "err");
        playBeepSound(400, 0.08);
      }
      updateDatasetBadges();
    }

    function updateDatasetBadges() {
      document.getElementById('total-photos-badge').innerText = datasetStore.length;
    }

    function resetDataset() {
      if (datasetStore.length === 0) {
        logOutput("Bộ dữ liệu ảnh hiện đang trống.", "info");
        return;
      }
      datasetStore = [];
      freeCount = 0;
      blockedCount = 0;
      roadDatasetCount = 0;
      document.getElementById('count-free').innerText = '0';
      document.getElementById('count-blocked').innerText = '0';
      document.getElementById('count-road').innerText = '0';
      updateDatasetBadges();
      renderGallery();
      logOutput("🧹 Đã làm mới và xoá toàn bộ dữ liệu ảnh trong Dataset!", "info");
    }

    function toggleGalleryModal() {
      const modal = document.getElementById('gallery-modal');
      const isHidden = modal.classList.contains('hidden');
      if (isHidden) {
        renderGallery();
        modal.classList.remove('hidden');
      } else {
        modal.classList.add('hidden');
      }
    }

    function renderGallery() {
      const container = document.getElementById('gallery-container');
      const emptyText = document.getElementById('gallery-empty-text');
      container.innerHTML = '';

      if (datasetStore.length === 0) {
        emptyText.classList.remove('hidden');
        return;
      }
      emptyText.classList.add('hidden');

      datasetStore.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = "bg-slate-100 p-2 rounded-lg border border-slate-300 flex flex-col items-center space-y-1";

        let badgeColor = "bg-slate-700 text-white";
        if (item.label === 'free') badgeColor = "bg-emerald-600 text-white";
        else if (item.label === 'blocked') badgeColor = "bg-rose-600 text-white";
        else badgeColor = "bg-teal-600 text-white";

        card.innerHTML = `
          <div class="relative w-full aspect-square rounded overflow-hidden border border-slate-300">
            <img src="${item.dataUrl}" class="w-full h-full object-cover">
          </div>
          <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${badgeColor} text-center w-full truncate">
            #${index + 1}: ${item.label}
          </span>
        `;
        container.appendChild(card);
      });
    }

    // ==========================================
    // 4. RENDER LOOP & KIỂM TRA ĐIỀU KIỆN CHECKPOINT TUẦN TỰ
    // ==========================================
    let lastPhysicsTime = performance.now();

    function updatePhysics() {
      const now = performance.now();
      let dt = (now - lastPhysicsTime) / 1000;
      lastPhysicsTime = now;
      if (dt <= 0 || dt > 0.1) dt = 0.01667;
      const timeScale = dt / (1 / 60);

      const wheelBase = 32;
      const v = (robot.leftSpeed + robot.rightSpeed) * 1.8;
      // Canvas Y points downward, so positive angular change turns right.
      // A faster left wheel must therefore produce a positive (right) turn.
      const omega = (robot.leftSpeed - robot.rightSpeed) / wheelBase * 45;

      robot.angle += omega * 0.035 * timeScale;
      let nextX = robot.x + Math.cos(robot.angle) * v * 0.9 * timeScale;
      let nextY = robot.y + Math.sin(robot.angle) * v * 0.9 * timeScale;

      updateMotorAudio(Math.max(Math.abs(robot.leftSpeed), Math.abs(robot.rightSpeed)));

      if (boundaryShape && boundaryShape.type === 'circle') {
        const d = Math.hypot(nextX - boundaryShape.x, nextY - boundaryShape.y);
        if (d > boundaryShape.r - robot.radius) {
          const a = Math.atan2(nextY - boundaryShape.y, nextX - boundaryShape.x);
          nextX = boundaryShape.x + Math.cos(a) * (boundaryShape.r - robot.radius);
          nextY = boundaryShape.y + Math.sin(a) * (boundaryShape.r - robot.radius);
        }
      } else if (boundaryShape && boundaryShape.type === 'box') {
        nextX = Math.max(boundaryShape.x + robot.radius, Math.min(boundaryShape.x + boundaryShape.w - robot.radius, nextX));
        nextY = Math.max(boundaryShape.y + robot.radius, Math.min(boundaryShape.y + boundaryShape.h - robot.radius, nextY));
      } else {
        nextX = Math.max(25, Math.min(canvas.width - 25, nextX));
        nextY = Math.max(25, Math.min(canvas.height - 25, nextY));
      }

      if (Math.abs(v) > 0.0001) {
        tryMoveRobotTo(nextX, nextY);
      } else if (!robotOverlapsObstacleAt(robot.x, robot.y)) {
        obstacleCollisionActive = false;
      }

      if (Math.abs(v) > 0.05 || Math.abs(omega) > 0.05) {
        if (robot.trail.length === 0 || Math.hypot(robot.x - robot.trail[robot.trail.length - 1].x, robot.y - robot.trail[robot.trail.length - 1].y) > 4) {
          robot.trail.push({ x: robot.x, y: robot.y });
          if (robot.trail.length > 500) robot.trail.shift();
        }
      }

      // CHỈ TÍNH ĐIỂM CHÂKPOINT KHI XE TỰ CHẠY BẰNG CODE (KHÔNG TÍNH KHI KÉO CHUỘT)
      const activeLesson = document.getElementById('lesson-select').value;
      const isTeleopCodeQualified = activeLesson === 'lesson2' && isGamepadLinked && (isTeacherMode || studentCodeRunEligible);
      const isAutonomyCodeQualified = activeLesson !== 'lesson2' && isCodeRunning && (isTeacherMode || (studentCodeRunEligible && studentCodeIssuedMovement));
      if (waypoints.length > 0 && (isTeleopCodeQualified || isAutonomyCodeQualified) &&
          !isDraggingRobot && (isTeacherMode || !studentManualInterventionThisRun)) {
        const nextTargetIndex = waypoints.findIndex(wp => !wp.reached);
        if (nextTargetIndex !== -1) {
          const nextWp = waypoints[nextTargetIndex];
          if (Math.hypot(robot.x - nextWp.x, robot.y - nextWp.y) < 32) {
            nextWp.reached = true;
            playBeepSound(900, 0.08);
            updateCheckpointHUD();
          }
        }
      }

      document.getElementById('hud-x').innerText = robot.x.toFixed(0);
      document.getElementById('hud-y').innerText = robot.y.toFixed(0);
      document.getElementById('hud-angle').innerText = `${Math.round((robot.angle * 180 / Math.PI) % 360)}°`;
      document.getElementById('hud-ml').innerText = robot.leftSpeed.toFixed(2);
      document.getElementById('hud-mr').innerText = robot.rightSpeed.toFixed(2);
      document.getElementById('hud-lidar').innerText = `${getDistanceInDirection(0).toFixed(2)} m`;
    }

    let arenaPalette = {};
    function updateArenaPalette() {
      const dark = document.documentElement.dataset.theme === 'dark';
      arenaPalette = dark
        ? { grid: '#35312b', boundary: '#b99c78', boundaryFill: 'rgba(185,156,120,.04)', trail: '#a7875c', rayFront: 'rgba(251,146,60,.85)', rays: 'rgba(219,159,100,.18)', camera: 'rgba(166,187,169,.5)', cameraFill: 'rgba(166,187,169,.09)' }
        : { grid: '#e6dfd2', boundary: '#ab8153', boundaryFill: 'rgba(171,129,83,.04)', trail: '#b98750', rayFront: 'rgba(194,65,12,.75)', rays: 'rgba(171,111,60,.19)', camera: 'rgba(75,116,100,.5)', cameraFill: 'rgba(75,116,100,.08)' };
    }
    updateArenaPalette();
    window.addEventListener('jetbot:theme', updateArenaPalette);

    function drawArena() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(zoomLevel, zoomLevel);

      ctx.strokeStyle = arenaPalette.grid;
      ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = 0; x < canvas.width / zoomLevel; x += gridSize) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height / zoomLevel); ctx.stroke();
      }
      for (let y = 0; y < canvas.height / zoomLevel; y += gridSize) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width / zoomLevel, y); ctx.stroke();
      }

      if (currentTrackMode === 'racetrack' || currentTrackMode.startsWith('exam_lesson4') || currentTrackMode.startsWith('exam_lesson5')) {
        ctx.beginPath();
        ctx.ellipse(raceTrack.cx, raceTrack.cy, raceTrack.rx, raceTrack.ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = raceTrack.roadWidth;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(raceTrack.cx, raceTrack.cy, raceTrack.rx + raceTrack.roadWidth/2, raceTrack.ry + raceTrack.roadWidth/2, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(raceTrack.cx, raceTrack.cy, raceTrack.rx - raceTrack.roadWidth/2, raceTrack.ry - raceTrack.roadWidth/2, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(raceTrack.cx, raceTrack.cy, raceTrack.rx, raceTrack.ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 10]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (boundaryShape) {
        if (boundaryShape.type === 'circle') {
          ctx.beginPath();
          ctx.arc(boundaryShape.x, boundaryShape.y, boundaryShape.r, 0, Math.PI * 2);
          ctx.strokeStyle = arenaPalette.boundary;
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.fillStyle = arenaPalette.boundaryFill;
          ctx.fill();
        } else if (boundaryShape.type === 'box') {
          ctx.strokeStyle = arenaPalette.boundary;
          ctx.lineWidth = 4;
          ctx.strokeRect(boundaryShape.x, boundaryShape.y, boundaryShape.w, boundaryShape.h);
          ctx.fillStyle = arenaPalette.boundaryFill;
          ctx.fillRect(boundaryShape.x, boundaryShape.y, boundaryShape.w, boundaryShape.h);
        }
      }

      if (currentTrackMode === 'square') {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.strokeRect(180, 180, 200, 200);
        ctx.setLineDash([]);
      } else if (currentTrackMode === 'zigzag' || currentTrackMode === 'exam_lesson1') {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        if (waypoints.length > 0) {
          ctx.moveTo(robot.startPos.x, robot.startPos.y);
          waypoints.forEach(wp => ctx.lineTo(wp.x, wp.y));
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const nextTargetIndex = waypoints.findIndex(wp => !wp.reached);

      waypoints.forEach((wp, idx) => {
        ctx.beginPath();
        ctx.arc(wp.x, wp.y, 16, 0, Math.PI * 2);

        if (wp.reached) {
          ctx.fillStyle = '#10b981';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
        } else if (idx === nextTargetIndex) {
          ctx.fillStyle = '#f59e0b';
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 4;
        } else {
          ctx.fillStyle = '#475569';
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 2;
        }

        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wp.label, wp.x, wp.y);
      });

      obstacles.forEach(obs => {
        if (obs.type === 'pylon') {
          ctx.beginPath();
          ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
          ctx.fillStyle = '#f97316';
          ctx.fill();
          ctx.strokeStyle = '#ea580c';
          ctx.lineWidth = 3;
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
          ctx.strokeStyle = '#b91c1c';
          ctx.lineWidth = 2;
          ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        }
      });

      if (robot.trail.length > 1) {
        ctx.strokeStyle = arenaPalette.trail;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(robot.trail[0].x, robot.trail[0].y);
        for (let i = 1; i < robot.trail.length; i++) {
          ctx.lineTo(robot.trail[i].x, robot.trail[i].y);
        }
        ctx.stroke();
      }

      for (let angle = 0; angle < 360; angle += 15) {
        const dist = getDistanceInDirection(angle) * 100;
        const rad = robot.angle + (angle * Math.PI / 180);
        ctx.beginPath();
        ctx.moveTo(robot.x, robot.y);
        ctx.lineTo(robot.x + Math.cos(rad) * dist, robot.y + Math.sin(rad) * dist);
        if (angle === 0) {
          ctx.strokeStyle = arenaPalette.rayFront;
          ctx.lineWidth = 2.5;
        } else {
          ctx.strokeStyle = arenaPalette.rays;
          ctx.lineWidth = 1;
        }
        ctx.stroke();
      }

      ctx.strokeStyle = arenaPalette.camera;
      ctx.fillStyle = arenaPalette.cameraFill;
      ctx.beginPath();
      ctx.moveTo(robot.x, robot.y);
      const leftCone = robot.angle - (32.5 * Math.PI / 180);
      const rightCone = robot.angle + (32.5 * Math.PI / 180);
      ctx.lineTo(robot.x + Math.cos(leftCone) * 90, robot.y + Math.sin(leftCone) * 90);
      ctx.arc(robot.x, robot.y, 90, leftCone, rightCone);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(robot.x, robot.y);
      ctx.rotate(robot.angle);

      ctx.fillStyle = '#c75b2a';
      ctx.beginPath();
      ctx.arc(0, 0, robot.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f5bb86';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#443b33';
      ctx.fillRect(-8, -robot.radius - 4, 16, 5);
      ctx.fillRect(-8, robot.radius - 1, 16, 5);

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(robot.radius - 6, -5, 8, 10);
      ctx.fillStyle = '#fbd7ad';
      ctx.beginPath();
      ctx.arc(robot.radius + 2, 0, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(5, 0, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      ctx.restore();
    }

    let renderFrame = 0;
    let simulationStarted = false;
    function mainLoop() {
      if (document.hidden) return;
      updatePhysics();
      drawArena();
      renderVirtualCameraView();
      pollHardwareGamepad();
      renderFrame = requestAnimationFrame(mainLoop);
    }

    // =========================================================================
    // 5. PYTHON RUNTIME INTERPRETER
    // =========================================================================
    let isCodeRunning = false;
    let stopExecutionRequested = false;

    function setRunningStateUI(running) {
      const btnRun = document.getElementById('btn-run-cell');
      const iconRun = document.getElementById('icon-run');
      const labelRun = document.getElementById('label-run');
      const btnStop = document.getElementById('btn-stop-cell');

      if (running) {
        btnRun.className = "flex items-center px-3 py-1 bg-emerald-600 text-white rounded font-bold shadow-md animate-pulse";
        iconRun.className = "fa-solid fa-spinner fa-spin mr-1.5 text-white";
        labelRun.innerText = "Đang chạy…";
        btnStop.className = "flex items-center px-3 py-1 bg-white border-2 border-red-500 rounded hover:bg-red-50 shadow-xs text-red-600 font-bold";
      } else {
        btnRun.className = "flex items-center px-3 py-1 bg-white border border-gray-300 rounded hover:bg-emerald-50 shadow-xs font-semibold text-emerald-700 transition duration-150";
        iconRun.className = "fa-solid fa-play mr-1.5 text-emerald-600";
        labelRun.innerText = "Chạy code";
        btnStop.className = "flex items-center px-3 py-1 bg-white border border-gray-300 rounded hover:bg-red-50 shadow-xs text-red-600 font-semibold transition duration-150";
      }
    }

    function logOutput(msg, type = "info") {
      const out = document.getElementById('code-output');
      const div = document.createElement('div');
      if (type === "err") div.className = "text-rose-400 font-bold";
      else if (type === "success") div.className = "text-emerald-300 font-semibold";
      else div.className = "text-slate-300";
      div.innerText = msg;
      out.appendChild(div);
      out.scrollTop = out.scrollHeight;
    }

    function clearOutputLog() {
      const out = document.getElementById('code-output');
      out.innerHTML = `<div class="text-slate-500 italic">Đã xóa sạch nhật ký.</div>`;
    }

    async function sleepAsync(seconds) {
      const ms = Math.max(10, seconds * 1000);
      const start = Date.now();
      while (Date.now() - start < ms) {
        if (stopExecutionRequested) throw new Error("Chương trình đã bị người dùng dừng lại.");
        await new Promise(r => setTimeout(r, 20));
      }
    }

    function normalizeStudentCode(code) {
      return code.split('\n')
        .map(line => line.replace(/#.*$/, '').replace(/\s+/g, ''))
        .filter(Boolean)
        .join('\n');
    }

    function qualifiesStudentCodeForChallenge(code) {
      if (!code || !code.trim()) return false;
      if (!isTeacherMode && normalizeStudentCode(code) === normalizeStudentCode(providedCodeTemplate)) return false;

      const lesson = document.getElementById('lesson-select').value;
      if (lesson === 'lesson2') {
        // Bài PS4 yêu cầu code thiết lập liên kết; học sinh điều khiển tay cầm theo lộ trình.
        return code.includes('traitlets.dlink') || code.includes('widgets.Controller');
      }
      return /robot\.(?:forward|backward|left|right)\s*\(/.test(code) ||
        /robot\.get_(?:lidar_distance|camera_prob_blocked|road_center_x)\s*\(/.test(code);
    }

    const pyRobot = {
      forward: (speed = 0.3) => { if (isCodeRunning && studentCodeRunEligible) studentCodeIssuedMovement = true; robot.leftSpeed = speed; robot.rightSpeed = speed; },
      backward: (speed = 0.3) => { if (isCodeRunning && studentCodeRunEligible) studentCodeIssuedMovement = true; robot.leftSpeed = -speed; robot.rightSpeed = -speed; },
      left: (speed = 0.3) => { if (isCodeRunning && studentCodeRunEligible) studentCodeIssuedMovement = true; robot.leftSpeed = -speed; robot.rightSpeed = speed; },
      right: (speed = 0.3) => { if (isCodeRunning && studentCodeRunEligible) studentCodeIssuedMovement = true; robot.leftSpeed = speed; robot.rightSpeed = -speed; },
      stop: () => { robot.leftSpeed = 0; robot.rightSpeed = 0; },
      left_motor: { value: 0 },
      right_motor: { value: 0 },
      get_lidar_distance: (angleDeg = 0) => getDistanceInDirection(angleDeg),
      get_camera_prob_blocked: () => calculateCameraProbBlocked(),
      get_road_center_x: () => calculateRoadCenterX()
    };

    // Kiểm tra cú pháp mô phỏng hỗ trợ trước khi chạy. Những dòng khởi tạo thư viện
    // trong bài học được chấp nhận như mã khung; cú pháp Python khác sẽ báo lỗi rõ ràng.
    function validatePythonSubset(code) {
      const lines = code.split('\n');
      const declaredFunctions = new Set();
      const supportedAssignmentNames = new Set([
        'robot', 'camera', 'controller', 'NUM_EPOCHS', 'DATASET_DIR',
        'speed_gain', 'steering_gain', 'steering_kd', 'last_error',
        'kc', 'prob_blocked', 'x', 'derivative', 'steering', 'acc', 'mse_loss'
      ]);
      const hasLidarLoop = /robot\.get_lidar_distance\s*\(/.test(code);
      const hasCameraAvoidanceLoop = /robot\.get_camera_prob_blocked\s*\(/.test(code);
      const hasKnownCondition = /if\s+kc\s*<\s*0\.65\s*:/.test(code) ||
        /if\s+prob_blocked\s*>\s*0\.5\s*:/.test(code);

      for (let index = 0; index < lines.length; index++) {
        const rawLine = lines[index];
        const line = rawLine.trim();
        const lineNumber = index + 1;
        if (!line || line.startsWith('#')) continue;

        const unsupported = (hint) => {
          throw new Error(`Lỗi dòng ${lineNumber}: cú pháp “${line}” chưa được hỗ trợ. ${hint}`);
        };

        if (/^(import\s+|from\s+)/.test(line)) {
          if (/^(?:import\s+(?:time|os|torch|torchvision|traitlets|ipywidgets(?:\.widgets)?)(?:\s+as\s+\w+)?|from\s+(?:jetbot|IPython\.display)\s+import\s+[\w, ]+)\s*$/.test(line)) continue;
          unsupported('Hãy dùng các thư viện có sẵn trong bài mẫu (jetbot, time, ipywidgets, traitlets, os, torch, torchvision).');
        }

        const defMatch = line.match(/^def\s+([a-zA-Z_]\w*)\s*\((.*?)\)\s*:\s*$/);
        if (defMatch) {
          const params = defMatch[2].trim();
          if (params && !/^[a-zA-Z_]\w*(?:\s*=\s*-?\d+(?:\.\d+)?\s*)?(?:,\s*[a-zA-Z_]\w*(?:\s*=\s*-?\d+(?:\.\d+)?\s*)?)*$/.test(params)) {
            unsupported('Trong mô phỏng, hàm chỉ hỗ trợ tham số đơn giản và giá trị mặc định dạng số.');
          }
          declaredFunctions.add(defMatch[1]);
          continue;
        }

        if (/^for\b/.test(line)) {
          if (/^for\s+[a-zA-Z_]\w*\s+in\s+range\s*\(\s*\d+\s*\)\s*:\s*$/.test(line)) continue;
          if (/^for\s+epoch\s+in\s+range\s*\(\s*NUM_EPOCHS\s*\)\s*:\s*$/.test(line) && code.includes('NUM_EPOCHS')) continue;
          unsupported('Vòng lặp hiện hỗ trợ dạng `for i in range(4):` với số lần lặp cụ thể.');
        }

        if (/^if\b/.test(line)) {
          if ((/^if\s+kc\s*<\s*0\.65\s*:\s*$/.test(line) && hasLidarLoop) ||
              (/^if\s+prob_blocked\s*>\s*0\.5\s*:\s*$/.test(line) && hasCameraAvoidanceLoop)) continue;
          unsupported('Điều kiện hiện hỗ trợ `if kc < 0.65:` trong bài LiDAR hoặc `if prob_blocked > 0.5:` trong bài camera.');
        }
        if (line === 'else:') {
          if (hasKnownCondition) continue;
          unsupported('`else:` cần đi sau một điều kiện được mô phỏng hỗ trợ.');
        }
        if (line === 'pass') {
          if (hasKnownCondition) continue;
          unsupported('`pass` chỉ được dùng trong khung điều kiện của bài LiDAR hoặc bài camera.');
        }

        if (/^print\s*\(.*\)\s*$/.test(line)) continue;
        if (/^time\.sleep\s*\(\s*(?:\d+(?:\.\d+)?|[a-zA-Z_]\w*)\s*\)\s*$/.test(line)) continue;
        if (/^robot\.(?:forward|backward|left|right)\s*\(\s*(?:(?:speed\s*=\s*)?-?\d+(?:\.\d+)?\s*)?\)\s*$/.test(line)) continue;
        if (/^robot\.stop\s*\(\s*\)\s*$/.test(line)) continue;
        if (/^(?:display\s*\(\s*controller\s*\)|traitlets\.dlink\s*\(.*\)|os\.makedirs\s*\(.*\))\s*$/.test(line)) continue;

        if (/^[a-zA-Z_]\w*\s*\(.*\)\s*$/.test(line)) {
          const callName = line.match(/^([a-zA-Z_]\w*)\s*\(/)[1];
          if (declaredFunctions.has(callName)) continue;
          unsupported('Chỉ có thể gọi các hàm robot, `print`, `time.sleep` hoặc hàm do học sinh tự định nghĩa.');
        }

        const assignment = line.match(/^(?:[a-zA-Z_]\w*|robot\.(?:left_motor|right_motor)\.value)\s*=\s*(.+)$/);
        if (assignment) {
          const assignmentName = line.slice(0, line.indexOf('=')).trim();
          if (!assignmentName.startsWith('robot.') && !supportedAssignmentNames.has(assignmentName)) {
            unsupported('Phép gán biến tùy ý chưa được mô phỏng. Hãy dùng các biến có sẵn trong bài hoặc viết lệnh robot trực tiếp.');
          }
          const rhs = assignment[1].trim();
          const knownCall = /^(?:Robot\s*\(\s*\)|Camera\.instance\s*\(.*\)|widgets\.Controller\s*\(.*\)|robot\.(?:get_lidar_distance|get_camera_prob_blocked|get_road_center_x)\s*\(.*\))$/.test(rhs);
          const scalar = /^-?\d+(?:\.\d+)?$/.test(rhs) || /^(['"]).*\1$/.test(rhs);
          const arithmetic = /^[a-zA-Z0-9_.+\-*/()%\s]+$/.test(rhs) && !/[\[\]{}]/.test(rhs) && !/\w+\s*\(/.test(rhs);
          if (knownCall || scalar || arithmetic) continue;
          unsupported('Phép gán hiện chỉ hỗ trợ số, chuỗi, biểu thức số đơn giản và các hàm khởi tạo/cảm biến trong bài mẫu.');
        }

        unsupported('Hãy dùng lệnh robot, `time.sleep`, `print`, vòng `for range(...)` hoặc cú pháp điều kiện được gợi ý trong bài.');
      }
    }

    async function executeSingleStatement(stmt, env) {
      if (stopExecutionRequested) throw new Error("Chương trình đã bị dừng.");
      stmt = stmt.trim();
      if (!stmt || stmt.startsWith('#')) return;

      if (stmt.startsWith('time.sleep')) {
        const m = stmt.match(/time\.sleep\s*\(\s*([\w.]+)\s*\)/);
        if (m) {
          const duration = Object.prototype.hasOwnProperty.call(env.vars, m[1]) ? env.vars[m[1]] : m[1];
          const seconds = Number(duration);
          if (!Number.isFinite(seconds)) throw new Error(`Không đọc được thời gian trong lệnh “${stmt}”. Hãy dùng số giây, ví dụ time.sleep(1.0).`);
          await sleepAsync(seconds);
        }
        return;
      }

      if (stmt.includes('robot.forward')) {
        const m = stmt.match(/robot\.forward\s*\(\s*(?:speed\s*=\s*)?([\d\.]*)\s*\)/);
        const spd = m && m[1] ? parseFloat(m[1]) : 0.35;
        pyRobot.forward(spd);
        logOutput(`-> robot.forward(speed=${spd})`);
        return;
      }
      if (stmt.includes('robot.backward')) {
        const m = stmt.match(/robot\.backward\s*\(\s*(?:speed\s*=\s*)?([\d\.]*)\s*\)/);
        const spd = m && m[1] ? parseFloat(m[1]) : 0.35;
        pyRobot.backward(spd);
        logOutput(`-> robot.backward(speed=${spd})`);
        return;
      }
      if (stmt.includes('robot.left')) {
        const m = stmt.match(/robot\.left\s*\(\s*(?:speed\s*=\s*)?([\d\.]*)\s*\)/);
        const spd = m && m[1] ? parseFloat(m[1]) : 0.3;
        pyRobot.left(spd);
        logOutput(`-> robot.left(speed=${spd})`);
        return;
      }
      if (stmt.includes('robot.right')) {
        const m = stmt.match(/robot\.right\s*\(\s*(?:speed\s*=\s*)?([\d\.]*)\s*\)/);
        const spd = m && m[1] ? parseFloat(m[1]) : 0.3;
        pyRobot.right(spd);
        logOutput(`-> robot.right(speed=${spd})`);
        return;
      }
      if (stmt.includes('robot.stop')) {
        pyRobot.stop();
        logOutput(`-> robot.stop()`);
        return;
      }

      if (stmt.startsWith('print')) {
        const m = stmt.match(/print\s*\(\s*(?:f?["'])(.*?)(?:["'])\s*\)/);
        if (m) logOutput(m[1]);
        else logOutput(stmt);
        return;
      }

      const callMatch = stmt.match(/^([a-zA-Z_]\w*)\s*\((.*?)\)$/);
      if (callMatch) {
        const fnName = callMatch[1];
        const argStr = callMatch[2].trim();
        if (env.funcs[fnName]) {
          const fnDef = env.funcs[fnName];
          const localEnv = { ...env, vars: { ...env.vars } };
          if (fnDef.params.length > 0 && argStr) {
            const passedArgs = argStr.split(',').map(s => s.trim());
            fnDef.params.forEach((paramName, idx) => {
              const val = passedArgs[idx] !== undefined ? passedArgs[idx] : fnDef.defaults[paramName];
              localEnv.vars[paramName] = !isNaN(val) ? parseFloat(val) : val;
            });
          }
          await executeBlock(fnDef.body, localEnv);
          return;
        }
      }
    }

    async function executeBlock(lines, env) {
      let i = 0;
      while (i < lines.length) {
        if (stopExecutionRequested) throw new Error("Chương trình đã bị dừng.");
        const rawLine = lines[i];
        const trimmed = rawLine.trim();

        if (!trimmed || trimmed.startsWith('#')) { i++; continue; }

        if (trimmed.startsWith('def ')) {
          const defMatch = trimmed.match(/^def\s+([a-zA-Z_]\w*)\s*\((.*?)\)\s*:/);
          if (defMatch) {
            const fnName = defMatch[1];
            const rawParams = defMatch[2].split(',').map(s => s.trim()).filter(Boolean);
            const params = [];
            const defaults = {};
            rawParams.forEach(p => {
              if (p.includes('=')) {
                const parts = p.split('=').map(s => s.trim());
                params.push(parts[0]);
                defaults[parts[0]] = parts[1];
              } else params.push(p);
            });

            const fnBody = [];
            i++;
            while (i < lines.length) {
              const nextLine = lines[i];
              if (!nextLine.trim()) { i++; continue; }
              const indent = nextLine.match(/^\s*/)[0].length;
              if (indent > 0) { fnBody.push(nextLine.trim()); i++; }
              else break;
            }
            env.funcs[fnName] = { params, defaults, body: fnBody };
            continue;
          }
        }

        if (trimmed.startsWith('for ')) {
          const forMatch = trimmed.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+range\s*\(\s*(\d+)\s*\)\s*:/);
          if (forMatch) {
            const varName = forMatch[1];
            const count = parseInt(forMatch[2]);
            const loopBody = [];
            i++;
            while (i < lines.length) {
              const nextLine = lines[i];
              if (!nextLine.trim()) { i++; continue; }
              const indent = nextLine.match(/^\s*/)[0].length;
              if (indent > 0) { loopBody.push(nextLine.trim()); i++; }
              else break;
            }

            for (let c = 0; c < count; c++) {
              if (stopExecutionRequested) break;
              env.vars[varName] = c;

              if (loopBody.some(l => l.includes('get_lidar_distance') || l.includes('kc <') || l.includes('kc<'))) {
                const kc = pyRobot.get_lidar_distance(0);
                logOutput(`Bước ${c+1}: LiDAR = ${kc.toFixed(2)} m`);

                if (kc < 0.65) {
                  logOutput(`--> GẶP VẬT CẢN/TƯỜNG (${kc.toFixed(2)}m)! Đang dừng, lùi và quay né...`, "err");
                  playBeepSound(880, 0.15);
                  pyRobot.stop();
                  await sleepAsync(0.1);
                  pyRobot.backward(0.28);
                  await sleepAsync(0.4);
                  pyRobot.left(0.4);
                  await sleepAsync(0.5);
                } else {
                  pyRobot.forward(0.35);
                  await sleepAsync(0.15);
                }
              }
              else if (loopBody.some(l => l.includes('get_road_center_x'))) {
                const x = pyRobot.get_road_center_x();
                const steerGain = parseFloat(document.getElementById('slider-steer-gain')?.value || 0.04);
                const speedGain = parseFloat(document.getElementById('slider-speed-gain')?.value || 0.28);
                const steering = x * steerGain * 8;

                robot.leftSpeed = Math.max(-0.6, Math.min(0.6, speedGain - steering));
                robot.rightSpeed = Math.max(-0.6, Math.min(0.6, speedGain + steering));

                if (c % 10 === 0) {
                  logOutput(`[Step ${c+1}] Road Center X = ${x.toFixed(3)} -> L:${robot.leftSpeed.toFixed(2)}, R:${robot.rightSpeed.toFixed(2)}`);
                }
                await sleepAsync(0.08);
              }
              else if (loopBody.some(l => l.includes('prob_blocked'))) {
                const prob = pyRobot.get_camera_prob_blocked();
                if (prob > 0.5) {
                  logOutput(`[Step ${c+1}] prob_blocked = ${prob.toFixed(2)} -> Gặp vật cản! Tự rẽ trái...`, "err");
                  playBeepSound(880, 0.15);
                  pyRobot.left(0.4);
                  await sleepAsync(0.35);
                } else {
                  pyRobot.forward(0.3);
                  await sleepAsync(0.2);
                }
              } else {
                await executeBlock(loopBody, env);
              }
            }
            continue;
          }
        }

        await executeSingleStatement(trimmed, env);
        i++;
      }
    }

    async function runCurrentCell() {
      initAudio();
      if (isCodeRunning) return;
      const isExamRun = isRandomExamModeActive();
      isCodeRunning = true;
      stopExecutionRequested = false;

      totalRunCount++;
      if (isExamRun) {
        examRunCount++;
        saveActiveExamState();
      }
      setRunningStateUI(true);

      const code = document.getElementById('code-editor').value;
      studentCodeRunEligible = qualifiesStudentCodeForChallenge(code);
      studentCodeIssuedMovement = false;
      studentProgressReportedThisRun = false;
      studentManualInterventionThisRun = false;
      let runFailure = "";
      const out = document.getElementById('code-output');
      out.innerHTML = `<div class="text-sky-300">⏳ Đang thực thi mã nguồn Python (Lần ${totalRunCount})...</div>`;

      try {
        validatePythonSubset(code);
        if (code.includes('traitlets.dlink') || code.includes('widgets.Controller')) {
          isGamepadLinked = true;

          const lb = document.getElementById('ps4-lightbar-element');
          lb.style.background = '#38bdf8';
          lb.style.boxShadow = '0 0 10px #38bdf8';

          const badge = document.getElementById('link-status-badge');
          if (badge) {
            badge.className = "text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-300";
            badge.innerHTML = `<i class="fa-solid fa-link mr-1"></i>Đã kết nối lệnh thành công (Sẵn sàng lái)`;
          }

          logOutput("✔ Kết nối Widget Gamepad PS4 thành công qua traitlets.dlink!", "success");
          logOutput("✔ Giờ đây tay cầm đã được kích hoạt để điều khiển động cơ robot.");
          playSuccessChime();
        } else if (code.includes('NUM_EPOCHS') && code.includes('best_steering_model_xy')) {
          const totalPhotos = datasetStore.length > 0 ? datasetStore.length : 50;
          logOutput(`🚀 Bắt đầu huấn luyện mô hình với ${totalPhotos} ảnh trong tập Dataset...`);
          for (let ep = 1; ep <= 5; ep++) {
            if (stopExecutionRequested) break;
            await sleepAsync(0.7);
            const mse = (0.08 - ep * 0.013).toFixed(5);
            logOutput(`Epoch ${ep}/5 -> Đã duyệt qua ${totalPhotos} ảnh | MSE Loss: ${mse}`);
            playBeepSound(500 + ep * 80, 0.06);
          }
          logOutput("✔ Đã lưu file trọng số: best_steering_model_xy.pth", "success");
          playSuccessChime();
        } else if (code.includes('torchvision') && code.includes('best_model.pth')) {
          const totalPhotos = datasetStore.length > 0 ? datasetStore.length : 40;
          logOutput(`🚀 Bắt đầu huấn luyện phân loại Collision Avoidance (${totalPhotos} ảnh)...`);
          for (let ep = 1; ep <= 5; ep++) {
            if (stopExecutionRequested) break;
            await sleepAsync(0.7);
            const acc = (72 + ep * 5.2).toFixed(1);
            logOutput(`Epoch ${ep}/5 -> Duyệt qua ${totalPhotos} ảnh | Accuracy: ${acc}%`);
            playBeepSound(500 + ep * 80, 0.06);
          }
          logOutput("✔ Đã lưu file trọng số mô hình: best_model.pth", "success");
          playSuccessChime();
        } else {
          const lines = code.split('\n');
          const env = { funcs: {}, vars: {} };
          await executeBlock(lines, env);
          logOutput("✔ Hoàn thành chương trình!", "success");
          playSuccessChime();
        }
      } catch (err) {
        runFailure = err.message;
        logOutput(`⚠ ${err.message}`, "err");
      } finally {
        const reachedCount = waypoints.filter(wp => wp.reached).length;
        if (!isExamRun && studentCodeRunEligible && studentCodeIssuedMovement && waypoints.length > 0 &&
            (reachedCount < waypoints.length || studentManualInterventionThisRun) &&
            (studentManualInterventionThisRun || !studentProgressReportedThisRun)) {
          const outcome = runFailure ? `Dừng do lỗi: ${runFailure}` :
            (studentManualInterventionThisRun ? "Lượt chạy có điều khiển chuột thủ công, không được tính hoàn thành" :
              (stopExecutionRequested ? "Học sinh đã dừng lượt chạy" : "Kết thúc lượt chạy"));
          if (!studentManualInterventionThisRun) {
            submitStudentReport(`${getChallengeProgressStatus("Đạt tiến độ một phần")} — ${outcome}`);
          } else {
            submitStudentReport(`Không công nhận hoàn thành do điều khiển chuột thủ công trong lúc chạy code — ${outcome}`);
          }
          studentProgressReportedThisRun = true;
        }
        // Lệnh di chuyển của JetBot giữ tốc độ động cơ sau khi cell kết thúc.
        // Chỉ dừng tự động khi người dùng bấm Dừng hoặc chương trình gặp lỗi.
        if (stopExecutionRequested || runFailure) pyRobot.stop();
        isCodeRunning = false;
        setRunningStateUI(false);
      }
    }

    function stopRobotExecution() {
      stopExecutionRequested = true;
      pyRobot.stop();

      const btnStop = document.getElementById('btn-stop-cell');
      btnStop.className = "flex items-center px-3 py-1 bg-red-600 text-white rounded font-bold shadow-md transition duration-150";
      setTimeout(() => {
        btnStop.className = "flex items-center px-3 py-1 bg-white border border-gray-300 rounded hover:bg-red-50 shadow-xs text-red-600 font-semibold transition duration-150";
      }, 500);

      isGamepadLinked = false;
      const lb = document.getElementById('ps4-lightbar-element');
      lb.style.background = '#64748b';
      lb.style.boxShadow = 'none';

      const badge = document.getElementById('link-status-badge');
      if (badge) {
        badge.className = "text-[11px] px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold border border-amber-300";
        badge.innerHTML = `<i class="fa-solid fa-link-slash mr-1"></i>Chưa kết nối lệnh (Bấm Run để kết nối)`;
      }

      setRunningStateUI(false);
      playBeepSound(250, 0.2);
      logOutput("🛑 Đã dừng khẩn cấp toàn bộ robot và ngắt liên kết tay cầm.", "err");
    }

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runCurrentCell();
      }
    });

    // ==========================================
    // 6. THAY ĐỔI BÀI & CÁC BƯỚC
    // ==========================================
    function switchPS4Maze(mazeType) {
      if (blockNavigationDuringExam()) return;
      ['free', 'maze_s', 'maze_room', 'maze_complex'].forEach(k => {
        const btn = document.getElementById(`btn-ps4-${k}`);
        if (btn) btn.className = "px-2.5 py-1 text-xs bg-white hover:bg-blue-100 text-slate-700 font-semibold border border-gray-300 rounded shadow-xs transition";
      });
      const activeBtn = document.getElementById(`btn-ps4-${mazeType}`);
      if (activeBtn) activeBtn.className = "px-2.5 py-1 text-xs bg-blue-600 text-white font-semibold rounded shadow-xs transition";

      const badge = document.getElementById('ps4-track-badge');
      if (mazeType === 'maze_s') badge.innerText = "Sa bàn: Mê cung chữ S (1 -> 2 -> Đích)";
      else if (mazeType === 'maze_room') badge.innerText = "Sa bàn: Vượt phòng (A -> B -> Đích)";
      else if (mazeType === 'maze_complex') badge.innerText = "Sa bàn: Mê cung đa ngõ (1 -> 2 -> Đích)";
      else badge.innerText = "Sa bàn: Tự do";

      setupPS4Maze(mazeType);
      updateCodeEditorContent();
    }

    function switchLesson4Step(stepNum) {
      if (blockNavigationDuringExam()) return;
      currentLesson4Step = stepNum;
      [1, 2, 4].forEach(n => {
        const btn = document.getElementById(`btn-b4-step${n}`);
        if (btn) btn.className = "px-2.5 py-1 text-xs bg-white hover:bg-indigo-100 text-slate-700 font-semibold border border-gray-300 rounded shadow-xs transition";
      });
      const activeBtn = document.getElementById(`btn-b4-step${stepNum}`);
      if (activeBtn) activeBtn.className = "px-2.5 py-1 text-xs bg-indigo-600 text-white font-semibold rounded shadow-xs transition";

      const stepData = LESSON_4_STEPS[stepNum];
      document.getElementById('step-badge-4').innerText = stepData.badge;
      document.getElementById('lesson-intro-block').innerHTML = stepData.intro;

      document.getElementById('widget-collector-controls').classList.toggle('hidden', stepNum !== 1);
      document.getElementById('widget-road-collection').classList.add('hidden');
      document.getElementById('widget-road-live-sliders').classList.add('hidden');

      updateCodeEditorContent();
    }

    function switchLesson5Step(stepNum) {
      if (blockNavigationDuringExam()) return;
      currentLesson5Step = stepNum;
      [1, 2, 4].forEach(n => {
        const btn = document.getElementById(`btn-b5-step${n}`);
        if (btn) btn.className = "px-2.5 py-1 text-xs bg-white hover:bg-teal-100 text-slate-700 font-semibold border border-gray-300 rounded shadow-xs transition";
      });
      const activeBtn = document.getElementById(`btn-b5-step${stepNum}`);
      if (activeBtn) activeBtn.className = "px-2.5 py-1 text-xs bg-teal-600 text-white font-semibold rounded shadow-xs transition";

      const stepData = LESSON_5_STEPS[stepNum];
      document.getElementById('step-badge-5').innerText = stepData.badge;
      document.getElementById('lesson-intro-block').innerHTML = stepData.intro;

      document.getElementById('widget-collector-controls').classList.add('hidden');
      document.getElementById('widget-road-collection').classList.toggle('hidden', stepNum !== 1);
      document.getElementById('widget-road-live-sliders').classList.toggle('hidden', stepNum !== 4);

      updateCodeEditorContent();
    }

    function switchTrackChallenge(mode) {
      if (blockNavigationDuringExam()) return;
      ['empty', 'square', 'zigzag'].forEach(k => {
        const btn = document.getElementById(`btn-mode-${k}`);
        if (btn) btn.className = "px-2.5 py-1 text-xs bg-white hover:bg-slate-100 text-slate-700 font-semibold border border-gray-300 rounded shadow-xs transition";
      });
      const activeBtn = document.getElementById(`btn-mode-${mode}`);
      if (activeBtn) activeBtn.className = "px-2.5 py-1 text-xs bg-blue-600 text-white font-semibold rounded shadow-xs transition";

      const preset = CHALLENGE_PRESETS[mode];
      document.getElementById('current-track-badge').innerText = `Sa bàn: ${preset.name}`;
      document.getElementById('lesson-intro-block').innerHTML = preset.intro;

      setupTrack(mode);
      updateCodeEditorContent();
    }

    function switchLidarArena(arenaType) {
      if (blockNavigationDuringExam()) return;
      ['maze', 'circle', 'box', 'free'].forEach(k => {
        const btn = document.getElementById(`btn-lidar-${k}`);
        if (btn) btn.className = "px-2.5 py-1 text-xs bg-white hover:bg-purple-100 text-slate-700 font-semibold border border-gray-300 rounded shadow-xs transition";
      });
      const activeBtn = document.getElementById(`btn-lidar-${arenaType === 'freeroam' ? 'free' : arenaType}`);
      if (activeBtn) activeBtn.className = "px-2.5 py-1 text-xs bg-purple-700 text-white font-semibold rounded shadow-xs transition";

      const badge = document.getElementById('lidar-track-badge');
      if (arenaType === 'maze') badge.innerText = "Môi trường: Mê cung Tường";
      else if (arenaType === 'circle') badge.innerText = "Môi trường: Đấu trường Tròn";
      else if (arenaType === 'box') badge.innerText = "Môi trường: Phòng kín Chữ nhật";
      else badge.innerText = "Môi trường: Tự do";

      setupLidarTrack(arenaType);
      updateCodeEditorContent();
    }

    function resetNotebookCode() {
      updateCodeEditorContent();
      logOutput("Đã khôi phục lại code.", "info");
    }

    document.getElementById('lesson-select').addEventListener('change', (e) => {
      if (isRandomExamModeActive()) {
        e.target.value = currentTrackMode.slice('exam_'.length);
        blockNavigationDuringExam();
        return;
      }

      const key = e.target.value;
      const sub1 = document.getElementById('challenge-control-box-1');
      const sub2 = document.getElementById('challenge-control-box-2');
      const sub3 = document.getElementById('challenge-control-box-3');
      const sub4 = document.getElementById('challenge-control-box-4');
      const sub5 = document.getElementById('challenge-control-box-5');
      const gamepadPanel = document.getElementById('gamepad-ui-panel');
      const cameraPanel = document.getElementById('camera-ui-panel');

      isGamepadLinked = false;
      const lb = document.getElementById('ps4-lightbar-element');
      if (lb) { lb.style.background = '#64748b'; lb.style.boxShadow = 'none'; }
      const badge = document.getElementById('link-status-badge');
      if (badge) {
        badge.className = "text-[11px] px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold border border-amber-300";
        badge.innerHTML = `<i class="fa-solid fa-link-slash mr-1"></i>Chưa kết nối lệnh (Bấm Run để kết nối)`;
      }

      sub1.classList.add('hidden');
      sub2.classList.add('hidden');
      sub3.classList.add('hidden');
      sub4.classList.add('hidden');
      sub5.classList.add('hidden');
      gamepadPanel.classList.add('hidden');
      cameraPanel.classList.add('hidden');

      if (key === 'lesson1') {
        sub1.classList.remove('hidden');
        switchTrackChallenge('empty');
      } else if (key === 'lesson2') {
        sub2.classList.remove('hidden');
        gamepadPanel.classList.remove('hidden');
        document.getElementById('lesson-intro-block').innerHTML = `
          <h3 class="font-bold text-base text-slate-800">Bài 2: Điều khiển qua tay cầm PS4 (Teleoperation)</h3>
          <p>Nhấn <b>Run</b> để kích hoạt lệnh kết nối <code>traitlets.dlink</code>, sau đó điều khiển robot vượt qua các trạm kiểm soát theo đúng thứ tự (1 -> 2 -> Đích).</p>
        `;
        switchPS4Maze('free');
      } else if (key === 'lesson3') {
        sub3.classList.remove('hidden');
        document.getElementById('lesson-intro-block').innerHTML = `
          <h3 class="font-bold text-base text-slate-800">Bài 3: Tự hành tránh vật cản với cảm biến LiDAR 360°</h3>
          <p>Robot phát hiện các bức tường bao quanh và tự động lùi, quay đầu chuyển hướng.</p>
        `;
        switchLidarArena('maze');
      } else if (key === 'lesson4') {
        sub4.classList.remove('hidden');
        cameraPanel.classList.remove('hidden');
        gamepadPanel.classList.remove('hidden');
        waypoints = [];
        document.getElementById('checkpoint-hud').classList.add('hidden');
        boundaryShape = null;
        currentTrackMode = 'empty';
        robot.startPos = { x: 260, y: 260, angle: 0 };
        obstacles = [
          { x: 380, y: 240, w: 40, h: 40 },
          { x: 260, y: 130, r: 18, type: 'pylon' }
        ];
        resetRobotPosition();
        switchLesson4Step(1);
      } else if (key === 'lesson5') {
        sub5.classList.remove('hidden');
        cameraPanel.classList.remove('hidden');
        setupTrack('racetrack');
        switchLesson5Step(1);
      }
    });

    document.getElementById('slider-speed-gain')?.addEventListener('input', (e) => {
      document.getElementById('val-speed-gain').innerText = e.target.value;
    });
    document.getElementById('slider-steer-gain')?.addEventListener('input', (e) => {
      document.getElementById('val-steer-gain').innerText = e.target.value;
    });
    document.getElementById('slider-steer-kd')?.addEventListener('input', (e) => {
      document.getElementById('val-steer-kd').innerText = e.target.value;
    });

    // ==========================================
    // 7. RESIZER SPLITTER & VIEW CONTROLS
    // ==========================================
    const resizer = document.getElementById('resizer-bar');
    const leftPanel = document.getElementById('notebook-panel');
    const rightPanel = document.getElementById('arena-panel');
    let isDragging = false;

    resizer.addEventListener('mousedown', () => {
      isDragging = true;
      resizer.classList.add('resizing');
      document.body.style.cursor = 'col-resize';
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const totalWidth = window.innerWidth;
      const newLeftWidth = (e.clientX / totalWidth) * 100;
      if (newLeftWidth > 20 && newLeftWidth < 80) {
        leftPanel.style.width = `${newLeftWidth}%`;
        rightPanel.style.width = `${100 - newLeftWidth}%`;
        resizeCanvas();
      }
    });

    document.addEventListener('mouseup', () => {
      if (isDragging) {
        isDragging = false;
        resizer.classList.remove('resizing');
        document.body.style.cursor = 'default';
        resizeCanvas();
      }
    });

    let isFullArena = false;
    const toggleArenaBtn = document.getElementById('btn-toggle-arena');
    const toggleArenaText = document.getElementById('toggle-arena-text');

    toggleArenaBtn.addEventListener('click', () => {
      isFullArena = !isFullArena;
      if (isFullArena) {
        leftPanel.style.display = 'none';
        resizer.style.display = 'none';
        rightPanel.style.width = '100%';
        toggleArenaText.innerText = 'Thu gọn sa bàn';
      } else {
        leftPanel.style.display = 'block';
        resizer.style.display = 'block';
        leftPanel.style.width = '50%';
        rightPanel.style.width = '50%';
        toggleArenaText.innerText = 'Phóng to sa bàn';
      }
      setTimeout(resizeCanvas, 50);
    });

    // =========================================================================
    // 8. TAY CẦM PS4
    // =========================================================================
    function flashLightbar(colorHex = '#f43f5e') {
      if (!isGamepadLinked) return;
      const lb = document.getElementById('ps4-lightbar-element');
      lb.style.background = colorHex;
      lb.style.boxShadow = `0 0 14px ${colorHex}`;
      setTimeout(() => {
        lb.style.background = '#38bdf8';
        lb.style.boxShadow = '0 0 10px #38bdf8';
      }, 350);
    }

    function setupHoldButton(btnId, onStart, onEnd) {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      const start = (e) => {
        e.preventDefault();
        initAudio();
        if (!isGamepadLinked) {
          logOutput("⚠ Chưa liên kết tay cầm! Hãy bấm Run ô lệnh code trước.", "err");
          playBeepSound(300, 0.1);
          return;
        }
        markManualRobotIntervention();
        onStart();
      };
      const stop = (e) => {
        e.preventDefault();
        if (!isGamepadLinked) return;
        onEnd();
      };

      btn.addEventListener('mousedown', start);
      btn.addEventListener('mouseup', stop);
      btn.addEventListener('mouseleave', stop);

      btn.addEventListener('touchstart', start, { passive: false });
      btn.addEventListener('touchend', stop);
      btn.addEventListener('touchcancel', stop);
    }

    setupHoldButton('dpad-up', () => {
      robot.leftSpeed = 0.4; robot.rightSpeed = 0.4;
      flashLightbar('#10b981');
      logOutput("[D-PAD LÊN] -> Xe tiến");
    }, () => { robot.leftSpeed = 0; robot.rightSpeed = 0; });

    setupHoldButton('dpad-down', () => {
      robot.leftSpeed = -0.35; robot.rightSpeed = -0.35;
      flashLightbar('#f59e0b');
      logOutput("[D-PAD XUỐNG] -> Xe lùi");
    }, () => { robot.leftSpeed = 0; robot.rightSpeed = 0; });

    setupHoldButton('dpad-left', () => {
      robot.leftSpeed = -0.35; robot.rightSpeed = 0.35;
      flashLightbar('#38bdf8');
      logOutput("[D-PAD TRÁI] -> Xe rẽ trái");
    }, () => { robot.leftSpeed = 0; robot.rightSpeed = 0; });

    setupHoldButton('dpad-right', () => {
      robot.leftSpeed = 0.35; robot.rightSpeed = -0.35;
      flashLightbar('#38bdf8');
      logOutput("[D-PAD PHẢI] -> Xe rẽ phải");
    }, () => { robot.leftSpeed = 0; robot.rightSpeed = 0; });

    document.getElementById('btn-cross').addEventListener('click', () => {
      initAudio();
      if (!isGamepadLinked) return;
      robot.leftSpeed = 0; robot.rightSpeed = 0;
      flashLightbar('#ef4444');
      logOutput("[NÚT X] -> Phanh khẩn cấp!", "err");
      playBeepSound(400, 0.1);
    });

    document.getElementById('btn-triangle').addEventListener('click', () => {
      initAudio();
      if (!isGamepadLinked) return;
      markManualRobotIntervention();
      flashLightbar('#10b981');
      robot.leftSpeed = 0.5; robot.rightSpeed = 0.5;
      logOutput("[NÚT TAM GIÁC] -> Tiến thẳng");
    });

    document.getElementById('btn-square').addEventListener('click', () => {
      initAudio();
      if (!isGamepadLinked) return;
      markManualRobotIntervention();
      flashLightbar('#ec4899');
      robot.leftSpeed = -0.35; robot.rightSpeed = 0.35;
      logOutput("[NÚT VUÔNG] -> Rẽ trái");
      setTimeout(() => { robot.leftSpeed = 0; robot.rightSpeed = 0; }, 400);
    });

    document.getElementById('btn-circle').addEventListener('click', () => {
      initAudio();
      if (!isGamepadLinked) return;
      markManualRobotIntervention();
      flashLightbar('#f43f5e');
      robot.leftSpeed = 0.35; robot.rightSpeed = -0.35;
      logOutput("[NÚT TRÒN] -> Rẽ phải");
      setTimeout(() => { robot.leftSpeed = 0; robot.rightSpeed = 0; }, 400);
    });

    const tp = document.getElementById('ps4-touchpad-element');
    const tpText = document.getElementById('touchpad-coords');
    let tpActive = false;

    function handleTouchpadMove(clientX, clientY) {
      if (!isGamepadLinked) return;
      const rect = tp.getBoundingClientRect();
      const normX = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width - 0.5) * 2));
      const normY = Math.max(-1, Math.min(1, -((clientY - rect.top) / rect.height - 0.5) * 2));
      tpText.innerText = `X:${normX.toFixed(2)} Y:${normY.toFixed(2)}`;
      robot.leftSpeed = Math.max(-0.8, Math.min(0.8, normY + normX * 0.5));
      robot.rightSpeed = Math.max(-0.8, Math.min(0.8, normY - normX * 0.5));
    }

    tp.addEventListener('mousedown', (e) => {
      initAudio();
      if (!isGamepadLinked) {
        logOutput("⚠ Chưa liên kết tay cầm! Hãy bấm Run ô lệnh code trước.", "err");
        return;
      }
      markManualRobotIntervention();
      tpActive = true; flashLightbar('#38bdf8'); handleTouchpadMove(e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', (e) => { if (tpActive) handleTouchpadMove(e.clientX, e.clientY); });
    window.addEventListener('mouseup', () => {
      if (tpActive) { tpActive = false; robot.leftSpeed = 0; robot.rightSpeed = 0; tpText.innerText = "X:0 Y:0"; }
    });

    tp.addEventListener('touchstart', (e) => {
      initAudio();
      if (!isGamepadLinked) return;
      markManualRobotIntervention();
      tpActive = true; flashLightbar('#38bdf8');
      handleTouchpadMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    window.addEventListener('touchmove', (e) => {
      if (tpActive && e.touches.length > 0) handleTouchpadMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    window.addEventListener('touchend', () => {
      if (tpActive) { tpActive = false; robot.leftSpeed = 0; robot.rightSpeed = 0; tpText.innerText = "X:0 Y:0"; }
    });

    function handleSpecialButton(btnName) {
      if (!isGamepadLinked) return;
      flashLightbar('#a855f7');
      if (btnName === 'PS') {
        robot.leftSpeed = 0; robot.rightSpeed = 0;
        logOutput("[NÚT PS] -> Trở về trạng thái nghỉ");
      } else {
        logOutput(`[NÚT ${btnName}] -> Đã nhận lệnh`);
      }
    }

    function setupVirtualJoystick(baseId, handleId, axisCallback) {
      const base = document.getElementById(baseId);
      const handle = document.getElementById(handleId);
      let active = false;
      const maxDist = 24;

      function handleMove(clientX, clientY) {
        const rect = base.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        let dy = clientY - centerY;
        let dx = clientX - centerX;

        let dist = Math.hypot(dx, dy);
        if (dist > maxDist) {
          dx = (dx / dist) * maxDist;
          dy = (dy / dist) * maxDist;
        }

        handle.style.transform = `translate(${dx}px, ${dy}px)`;
        const normalizedY = dy / maxDist;

        if (isGamepadLinked) {
          axisCallback(normalizedY);
        } else {
          if (axisCallback.name === 'leftCallback') document.getElementById('val-axis-1').innerText = normalizedY.toFixed(2);
          if (axisCallback.name === 'rightCallback') document.getElementById('val-axis-3').innerText = normalizedY.toFixed(2);
        }
      }

      base.addEventListener('mousedown', (e) => {
        initAudio();
        if (isGamepadLinked) markManualRobotIntervention();
        active = true;
        handleMove(e.clientX, e.clientY);
      });
      window.addEventListener('mousemove', (e) => { if (active) handleMove(e.clientX, e.clientY); });
      window.addEventListener('mouseup', () => {
        if (!active) return;
        active = false;
        handle.style.transform = `translate(0px, 0px)`;
        if (isGamepadLinked) axisCallback(0);
      });

      base.addEventListener('touchstart', (e) => {
        initAudio();
        if (isGamepadLinked) markManualRobotIntervention();
        active = true;
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      window.addEventListener('touchmove', (e) => { if (active) handleMove(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
      window.addEventListener('touchend', () => {
        if (!active) return;
        active = false;
        handle.style.transform = `translate(0px, 0px)`;
        if (isGamepadLinked) axisCallback(0);
      });
    }

    setupVirtualJoystick('stick-left', 'stick-left-handle', function leftCallback(val) {
      document.getElementById('val-axis-1').innerText = val.toFixed(2);
      if (isGamepadLinked) robot.leftSpeed = -val;
    });

    setupVirtualJoystick('stick-right', 'stick-right-handle', function rightCallback(val) {
      document.getElementById('val-axis-3').innerText = val.toFixed(2);
      if (isGamepadLinked) robot.rightSpeed = -val;
    });

    // =========================================================================
    // 9. QUÉT GAMEPAD CHUẨN XÁC
    // =========================================================================
    function pollHardwareGamepad() {
      const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
      let gp = null;

      for (let p of gamepads) {
        if (p && p.connected) {
          gp = p;
          break;
        }
      }

      const statusBadge = document.getElementById('hardware-gamepad-status');

      if (gp) {
        if (statusBadge && !statusBadge.innerHTML.includes("Đã cắm")) {
          statusBadge.className = "text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-300";
          statusBadge.innerHTML = `<i class="fa-solid fa-gamepad mr-1"></i>Đã cắm: ${gp.id.substring(0, 16)}...`;
        }

        if (isGamepadLinked) {
          let rawL = 0;
          if (gp.axes.length > 1) {
            rawL = gp.axes[1];
          }

          let rawR = 0;
          if (gp.axes.length >= 6) {
            rawR = gp.axes[5];
          } else if (gp.axes.length >= 4) {
            if (Math.abs(gp.axes[3]) <= 0.95 || Math.abs(gp.axes[2]) <= 0.95) {
              rawR = gp.axes.length > 3 ? gp.axes[3] : gp.axes[2];
            }
          }

          const deadzone = 0.15;
          let spdL = 0;
          let spdR = 0;

          if (Math.abs(rawL) > deadzone) {
            spdL = -rawL;
            document.getElementById('val-axis-1').innerText = rawL.toFixed(2);
          } else {
            document.getElementById('val-axis-1').innerText = "0.00";
          }

          if (Math.abs(rawR) > deadzone) {
            spdR = -rawR;
            document.getElementById('val-axis-3').innerText = rawR.toFixed(2);
          } else {
            document.getElementById('val-axis-3').innerText = "0.00";
          }

          if (gp.buttons) {
            if (gp.buttons[0]?.pressed) {
              spdL = 0; spdR = 0;
            } else if (gp.buttons[3]?.pressed) {
              spdL = 0.45; spdR = 0.45;
            } else if (gp.buttons[2]?.pressed) {
              spdL = -0.35; spdR = 0.35;
            } else if (gp.buttons[1]?.pressed) {
              spdL = 0.35; spdR = -0.35;
            } else if (gp.buttons[12]?.pressed) {
              spdL = 0.4; spdR = 0.4;
            } else if (gp.buttons[13]?.pressed) {
              spdL = -0.35; spdR = -0.35;
            } else if (gp.buttons[14]?.pressed) {
              spdL = -0.35; spdR = 0.35;
            } else if (gp.buttons[15]?.pressed) {
              spdL = 0.35; spdR = -0.35;
            }
          }

          robot.leftSpeed = spdL;
          robot.rightSpeed = spdR;
        }
      }
    }

    // =========================================================================
    // KHỞI ĐỘNG VÀ LẮNG NGHE SỰ KIỆN HỌC SINH
    // =========================================================================
    window.addEventListener('jetbot:init', () => {
      resizeCanvas();
      loadClassList();
      const savedName = labStorage.getItem('jetbot_student_name');
      if (savedName) {
        const inputElem = document.getElementById('student-name-input');
        if (inputElem) inputElem.value = savedName;
      }
      switchTrackChallenge('empty');
      updateCodeEditorContent();
      checkExamStateForStudent();
      renderFrame = requestAnimationFrame(mainLoop);
      simulationStarted = true;
      window.jetbotLab.ready();
    });

    document.getElementById('student-name-input')?.addEventListener('input', (e) => {
      labStorage.setItem('jetbot_student_name', e.target.value.trim());
    });

    document.getElementById('student-class-select')?.addEventListener('change', (e) => {
      labStorage.setItem('jetbot_student_class', e.target.value);
    });

    document.getElementById('exam-duration-minutes')?.addEventListener('change', () => {
      getExamDurationMinutes();
    });

    document.getElementById('code-editor')?.addEventListener('input', () => {
      if (isRandomExamModeActive() && !examReportSubmitted) saveActiveExamState();
    });
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(renderFrame);
      pyRobot.stop();
      if (document.hidden) {
        if (audioCtx?.state === 'running') audioCtx.suspend().catch(() => {});
      } else if (simulationStarted) {
        lastPhysicsTime = performance.now();
        renderFrame = requestAnimationFrame(mainLoop);
      }
    });
    window.addEventListener('jetbot:cleanup', () => {
      stopExecutionRequested = true;
      pyRobot.stop();
      cancelAnimationFrame(renderFrame);
      if (audioCtx) {
        motorOsc1?.stop(); motorOsc2?.stop();
        motorOsc1?.disconnect(); motorOsc2?.disconnect();
        motorFilter?.disconnect(); motorGain?.disconnect();
        audioCtx.close().catch(() => {});
      }
    });
