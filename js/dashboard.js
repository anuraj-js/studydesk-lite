// NOTE: esc() is defined in utils.js (loaded before this file)

let use24 = false;

const studyMessages = {
  lateNight:    ['Still awake?','Night owl mode.','Still grinding?','Late-night session?','You\'re still here?','Midnight study mode.'],
  earlyMorning: ['Early bird mode.','Up early today?','Fresh day, fresh start.','Morning grind begins.','Coffee first?','Early start. Nice.'],
  morning:      ['Let\'s get productive.','Time to lock in.','Brain: online.','Ready to cook?','Let\'s make progress.','Study mode: ON.'],
  afternoon:    ['Still got time.','Keep it rolling.','Back to the grind.','Don\'t lose momentum.','Time to lock in.','Let\'s get it done.'],
  evening:      ['Evening grind?','Let\'s finish strong.','Time to lock in.','One more session?','Study mode: ON.','Let\'s get this done.'],
  lateEvening:  ['Still grinding?','Night mode activated.','One last push?','Almost there.','Keep going.','Lock in mode.'],
  veryLate:     ['Bro, it\'s late.','Still here? Respect.','Night owl spotted.','Still studying?','One last session?','Don\'t forget to sleep.']
};

function getStudyMessage(h) {
  let msgs;
  if      (h >= 0  && h < 5)  msgs = studyMessages.lateNight;
  else if (h >= 5  && h < 8)  msgs = studyMessages.earlyMorning;
  else if (h >= 8  && h < 12) msgs = studyMessages.morning;
  else if (h >= 12 && h < 17) msgs = studyMessages.afternoon;
  else if (h >= 17 && h < 20) msgs = studyMessages.evening;
  else if (h >= 20 && h < 23) msgs = studyMessages.lateEvening;
  else                         msgs = studyMessages.veryLate;
  return msgs[Math.floor(Math.random() * msgs.length)];
}

function getGreeting(h) {
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function updateGreeting() {
  const h        = new Date().getHours();
  const userName = localStorage.getItem('sdl-username') || 'Student';
  document.getElementById('greeting').textContent     = `${getGreeting(h)}, ${userName}!`;
  document.getElementById('studyMessage').textContent = getStudyMessage(h);
}

function initClock() {
  const clockEl   = document.getElementById('clock');
  const dateEl    = document.getElementById('date');
  const toggleBtn = document.getElementById('clockToggle');

  function formatTime(d) {
    return d.toLocaleTimeString('en-US', {
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: !use24
    });
  }

  function formatDate(d) {
    return d.toLocaleDateString('en-US', {
      weekday: 'long', month: 'short', day: 'numeric', year: 'numeric'
    });
  }

  function update() {
    const now = new Date();
    clockEl.textContent = formatTime(now);
    dateEl.textContent  = formatDate(now);
  }

  function syncToggleLabel() {
    toggleBtn.innerHTML = use24
      ? '<i class="fa-regular fa-clock"></i> Switch to 12-Hour'
      : '<i class="fa-regular fa-clock"></i> Switch to 24-Hour';
  }

  syncToggleLabel();
  update();
  setInterval(update, 1000);

  toggleBtn.addEventListener('click', () => {
    use24 = !use24;
    localStorage.setItem('sdl-clock-24', use24 ? '1' : '0');
    syncToggleLabel();
    update();
  });
}

function initStats() {
  const tasks = Storage.getTasks();
  const today = new Date(); today.setHours(0,0,0,0);

  document.getElementById('statPending').textContent   = tasks.filter(t => !t.completed).length;
  document.getElementById('statCompleted').textContent = tasks.filter(t =>  t.completed).length;

  const now  = new Date();
  // The "Next Exam" stat only counts exams, never events.
  // Sort before find so imported/unsorted data doesn't surface the wrong exam
  const next = Storage.getExams()
    .slice()
    .sort((a, b) => new Date(a.date + 'T' + (a.time || '23:59')) - new Date(b.date + 'T' + (b.time || '23:59')))
    .find(e => Storage.getExamType(e) === 'exam' &&
               new Date(e.date + 'T' + (e.time || '23:59')) >= now);

  if (next) {
    const diff = Math.round((new Date(next.date + 'T00:00:00') - today) / 864e5);
    document.getElementById('statExam').textContent = diff === 0 ? 'Today' : diff + 'd';
  } else {
    document.getElementById('statExam').textContent = '—';
  }

  document.getElementById('statSessions').textContent = Storage.getTodaySessions();
}

function initRecentTasks() {
  const el    = document.getElementById('recentTasks');
  const tasks = Storage.getTasks().filter(t => !t.completed).slice(0, 4);

  if (!tasks.length) {
    el.innerHTML = '<div class="empty-state">No pending tasks</div>';
    return;
  }

  el.innerHTML = tasks.map(t => {
    const safeId = esc(t.id);
    const safeDueDate = esc(t.dueDate || '');
    const safePriority = ['low', 'medium', 'high'].includes(t.priority)
      ? t.priority
      : 'medium';

    return `
      <div class="task-item">
        <input type="checkbox" class="task-checkbox" data-id="${safeId}" />
        <div class="task-content">
          <div class="task-title">${esc(t.title)}</div>
          ${t.dueDate ? `<div class="task-due"><i class="fa-regular fa-calendar"></i> ${safeDueDate}</div>` : ''}
        </div>
        <span class="badge badge-${safePriority}">${esc(safePriority)}</span>
      </div>
    `;
  }).join('');

  el.querySelectorAll('.task-checkbox').forEach(cb => {
    cb.addEventListener('change', () => {
      Storage.toggleTask(cb.dataset.id);
      initStats();
      initRecentTasks();
    });
  });
}

function initUpcomingExams() {
  const el    = document.getElementById('upcomingExams');
  const today = new Date(); today.setHours(0,0,0,0);

  // Sort before filtering so imported/unsorted data appears in correct order
  const exams = Storage.getExams()
    .slice()
    .sort((a, b) => new Date(a.date + 'T' + (a.time || '23:59')) - new Date(b.date + 'T' + (b.time || '23:59')))
    .filter(e => new Date(e.date + 'T' + (e.time || '23:59')) >= new Date())
    .slice(0, 4);

  if (!exams.length) {
    el.innerHTML = '<div class="empty-state">No upcoming exams or events</div>';
    return;
  }

  el.innerHTML = exams.map(e => {
    const isEvent = Storage.getExamType(e) === 'event';
    const icon    = isEvent ? 'fa-flag' : 'fa-graduation-cap';
    // Events have no name, so their second line shows the type instead
    const second  = isEvent ? 'Event' : esc(e.name);
    const diff    = Math.round((new Date(e.date + 'T00:00:00') - today) / 864e5);
    const msLeft  = new Date(e.date + 'T' + (e.time || '23:59')) - new Date();
    const urgent  = msLeft < 3 * 864e5;
    const label   = diff === 0 ? 'Today!' : diff === 1 ? '1 day' : diff + ' days';
    return `
      <div class="exam-item">
        <div>
          <div class="exam-subject"><i class="fa-solid ${icon} type-icon"></i>${esc(e.subject)}</div>
          <div class="exam-date">${second} &middot; ${new Date(e.date + 'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})}</div>
        </div>
        <div class="exam-countdown ${urgent ? 'urgent' : ''}">${label}</div>
      </div>
    `;
  }).join('');
}

document.addEventListener('DOMContentLoaded', () => {
  use24 = localStorage.getItem('sdl-clock-24') === '1';

  if (!localStorage.getItem('sdl-username')) {
    localStorage.setItem('sdl-username', 'Student');
  }

  updateGreeting();
  initClock();
  initStats();
  initRecentTasks();
  initUpcomingExams();
});