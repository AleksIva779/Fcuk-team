// === ДАННЫЕ ИЗ SUPABASE ===
const SUPABASE_URL = 'https://ycecomkydzsquzapjxed.supabase.co';
const SUPABASE_KEY = 'sb_publishable_db5pWWvcWKUATevgfplJWA_jc_GvQv2';
// ==========================

const headers = {
  'apikey': SUPABASE_KEY,
  'Authorization': 'Bearer ' + SUPABASE_KEY,
  'Content-Type': 'application/json',
  'Prefer': 'return=representation'
};

// Лёгкая замена библиотеки Supabase на встроенный fetch
const db = {
  from: (table) => ({
    select: () => ({
      order: async (col) => {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*&order=${col}.asc`, { headers });
        return { data: res.ok ? await res.json() : [] };
      }
    }),
    insert: async (rows) => {
      await fetch(`${SUPABASE_URL}/rest/v1/${table}`, { method: 'POST', headers, body: JSON.stringify(rows) });
    },
    update: (vals) => ({
      eq: async (col, val) => {
        await fetch(`${SUPABASE_URL}/rest/v1/${table}?${col}=eq.${val}`, { method: 'PATCH', headers, body: JSON.stringify(vals) });
      }
    }),
    delete: () => ({
      eq: async (col, val) => {
        await fetch(`${SUPABASE_URL}/rest/v1/${table}?${col}=eq.${val}`, { method: 'DELETE', headers });
      }
    })
  })
};

let entries = [];
let profiles = [
  { id: 1, name: 'Алекс Ива', role: 'Кодер' },
  { id: 2, name: 'Куб', role: 'Спрайтер' },
  { id: 3, name: 'Грэймур', role: 'Спрайтер' }
];
let currentUser = JSON.parse(localStorage.getItem('isaac_mod_user') || 'null');
let currentFilter = 'all';
let tempSpriteBase64 = '';

function playUnlockSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.09);
      osc.stop(ctx.currentTime + i * 0.09 + 0.25);
    });
  } catch (e) {}
}

function showToast(text) {
  const toast = document.getElementById('toast');
  document.getElementById('toast-text').textContent = text;
  toast.classList.add('show');
  playUnlockSound();
  setTimeout(() => toast.classList.remove('show'), 4000);
}

async function init() {
  renderProfileModal();
  await loadProfiles();
  await loadEntries();

  if (currentUser) {
    document.getElementById('profile-modal').classList.remove('open');
    updateUserLabel();
  }

  setInterval(loadEntries, 5000);
}

async function loadProfiles() {
  const { data } = await db.from('team_profiles').select('*').order('id');
  if (data && data.length > 0) {
    profiles = data;
    renderProfileModal();
  }
}

async function loadEntries() {
  const { data } = await db.from('mod_entries').select('*').order('id');
  if (data) {
    entries = data;
    renderAll();
  }
}

function renderProfileModal() {
  const btns = document.getElementById('profile-buttons');
  const renames = document.getElementById('rename-inputs');
  btns.innerHTML = '';
  renames.innerHTML = '';

  profiles.forEach(p => {
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.textContent = `${p.name} (${p.role})`;
    btn.onclick = () => selectUser(p);
    btns.appendChild(btn);

    renames.innerHTML += `
      <div class="form-group">
        <label>${p.role}:</label>
        <input type="text" id="prof-name-${p.id}" value="${p.name}" />
      </div>
    `;
  });
}

function selectUser(profile) {
  currentUser = profile;
  localStorage.setItem('isaac_mod_user', JSON.stringify(profile));
  document.getElementById('profile-modal').classList.remove('open');
  updateUserLabel();
}

function openProfileModal() {
  document.getElementById('profile-modal').classList.add('open');
}

async function saveProfileNames() {
  for (const p of profiles) {
    const newName = document.getElementById(`prof-name-${p.id}`).value.trim();
    if (newName && newName !== p.name) {
      await db.from('team_profiles').update({ name: newName }).eq('id', p.id);
    }
  }
  await loadProfiles();
  showToast('Имена команды обновлены!');
}

function updateUserLabel() {
  if (currentUser) {
    document.getElementById('current-user-label').innerHTML =
      `Профиль: <b>${currentUser.name}</b> (${currentUser.role})`;
  }
}
function renderAll() {
  const total = entries.length;
  const completed = entries.filter(e => e.has_code && e.has_sprite).length;
  const coded = entries.filter(e => e.has_code).length;
  const sprited = entries.filter(e => e.has_sprite).length;

  document.getElementById('stat-total').textContent = `${completed} / ${total}`;
  document.getElementById('stat-code').textContent = coded;
  document.getElementById('stat-sprite').textContent = sprited;

  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
  document.getElementById('progress-fill').style.width = pct + '%';

  const scores = {};
  entries.forEach(e => {
    if (e.has_code && e.coder_name) scores[e.coder_name] = (scores[e.coder_name] || 0) + 1;
    if (e.has_sprite && e.spriter_name) scores[e.spriter_name] = (scores[e.spriter_name] || 0) + 1;
  });
  const lb = document.getElementById('team-leaderboard');
  lb.innerHTML = Object.entries(scores)
    .sort((a, b) => b[1] - a[1])
    .map(([name, pts]) => `<div>• <b>${name}</b>: ${pts}</div>`)
    .join('') || 'Пока пусто';

  const itemsDone = entries.filter(e => e.category === 'item' && e.has_code && e.has_sprite).length;
  const trinketsDone = entries.filter(e => e.category === 'trinket' && e.has_code && e.has_sprite).length;

  const milestones = [
    { label: 'Первый предмет готов', done: completed >= 1 },
    { label: '5 готовых записей', done: completed >= 5 },
    { label: '10 готовых записей', done: completed >= 10 },
    { label: '25 готовых записей', done: completed >= 25 },
    { label: '5 тринкетов готово', done: trinketsDone >= 5 },
    { label: '15 предметов готово', done: itemsDone >= 15 },
  ];

  document.getElementById('completion-marks').innerHTML = milestones.map(m => `
    <div class="mark ${m.done ? 'done' : ''}">
      <span class="mark-icon">${m.done ? '🩸' : ''}</span>
      <span>${m.label}</span>
    </div>
  `).join('');

  const filtered = entries.filter(e => {
    if (currentFilter === 'item') return e.category === 'item';
    if (currentFilter === 'trinket') return e.category === 'trinket';
    if (currentFilter === 'need_code') return !e.has_code;
    if (currentFilter === 'need_sprite') return !e.has_sprite;
    return true;
  });

  const grid = document.getElementById('collection-grid');
  grid.innerHTML = filtered.map(e => {
    const isComplete = e.has_code && e.has_sprite;
    let visual = `<span class="unknown-q">?</span>`;

    if (e.sprite_base64) {
      const silClass = (!e.has_code && e.has_sprite) ? 'silhouette' : '';
      visual = `<div class="${silClass}"><img src="${e.sprite_base64}" alt="${e.name}" /></div>`;
    } else if (e.has_code) {
      visual = `<span class="unknown-q" style="font-size: 14px;">LUA</span>`;
    }

    const typeTag = e.category === 'trinket' ? 'Тринкет' : `Q${e.quality}`;

    return `
      <div class="item-slot ${isComplete ? 'complete' : ''}" onclick="openEditModal(${e.id})">
        <div style="font-size: 14px; color: #66523b;">${typeTag}</div>
        <div class="sprite-box">${visual}</div>
        <div class="item-title" title="${e.name}">${e.name}</div>
        <div class="badges">
          <span class="badge ${e.has_code ? 'ok' : ''}">Код</span>
          <span class="badge ${e.has_sprite ? 'ok' : ''}">Арт</span>
        </div>
      </div>
    `;
  }).join('');
}

function setFilter(filter, btnEl) {
  currentFilter = filter;
  document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
  btnEl.classList.add('active');
  renderAll();
}

function rollRandomIdea() {
  const incomplete = entries.filter(e => !(e.has_code && e.has_sprite));
  if (incomplete.length === 0) {
    showToast('Все задачи закрыты! Пора придумывать новые!');
    return;
  }
  const randomEntry = incomplete[Math.floor(Math.random() * incomplete.length)];
  openEditModal(randomEntry.id);
}

function openNewModal() {
  document.getElementById('modal-heading').textContent = 'НОВАЯ ИДЕЯ';
  document.getElementById('edit-id').value = '';
  document.getElementById('edit-category').value = 'item';
  document.getElementById('edit-name').value = '';
  document.getElementById('edit-quality').value = '1';
  document.getElementById('edit-desc').value = '';
  document.getElementById('edit-has-code').checked = false;
  document.getElementById('edit-has-sprite').checked = false;
  document.getElementById('edit-sprite-file').value = '';
  document.getElementById('sprite-preview-wrap').style.display = 'none';
  document.getElementById('coder-tag').textContent = '';
  document.getElementById('spriter-tag').textContent = '';
  document.getElementById('delete-btn').style.display = 'none';
  tempSpriteBase64 = '';
  document.getElementById('item-modal').classList.add('open');
}

function openEditModal(id) {
  const e = entries.find(item => item.id === id);
  if (!e) return;

  document.getElementById('modal-heading').textContent = 'РЕДАКТИРОВАНИЕ';
  document.getElementById('edit-id').value = e.id;
  document.getElementById('edit-category').value = e.category;
  document.getElementById('edit-name').value = e.name;
  document.getElementById('edit-quality').value = e.quality;
  document.getElementById('edit-desc').value = e.description || '';
  document.getElementById('edit-has-code').checked = e.has_code;
  document.getElementById('edit-has-sprite').checked = e.has_sprite;
  document.getElementById('edit-sprite-file').value = '';
  document.getElementById('coder-tag').textContent = e.coder_name ? `Кодил: ${e.coder_name}` : '';
  document.getElementById('spriter-tag').textContent = e.spriter_name ? `Рисовал: ${e.spriter_name}` : '';
  document.getElementById('delete-btn').style.display = 'inline-block';

  tempSpriteBase64 = e.sprite_base64 || '';
  if (tempSpriteBase64) {
    document.getElementById('sprite-preview').src = tempSpriteBase64;
    document.getElementById('sprite-preview-wrap').style.display = 'block';
  } else {
    document.getElementById('sprite-preview-wrap').style.display = 'none';
  }

  document.getElementById('item-modal').classList.add('open');
}

function closeItemModal() {
  document.getElementById('item-modal').classList.remove('open');
}

document.getElementById('edit-sprite-file').addEventListener('change', function(ev) {
  const file = ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(event) {
    tempSpriteBase64 = event.target.result;
    document.getElementById('sprite-preview').src = tempSpriteBase64;
    document.getElementById('sprite-preview-wrap').style.display = 'block';
    document.getElementById('edit-has-sprite').checked = true;
  };
  reader.readAsDataURL(file);
});

async function saveEntry() {
  const id = document.getElementById('edit-id').value;
  const name = document.getElementById('edit-name').value.trim();
  if (!name) return alert('Введи название!');

  const hasCode = document.getElementById('edit-has-code').checked;
  const hasSprite = document.getElementById('edit-has-sprite').checked;
  const userName = currentUser ? currentUser.name : 'Неизвестный';

  const oldEntry = id ? entries.find(item => item.id == id) : null;

  const payload = {
    category: document.getElementById('edit-category').value,
    name: name,
    quality: parseInt(document.getElementById('edit-quality').value),
    description: document.getElementById('edit-desc').value.trim(),
    has_code: hasCode,
    has_sprite: hasSprite,
    sprite_base64: tempSpriteBase64,
    coder_name: hasCode ? (oldEntry?.coder_name || userName) : '',
    spriter_name: hasSprite ? (oldEntry?.spriter_name || userName) : ''
  };

  if (id) {
    await db.from('mod_entries').update(payload).eq('id', id);
  } else {
    await db.from('mod_entries').insert([payload]);
  }

  const wasComplete = oldEntry && oldEntry.has_code && oldEntry.has_sprite;
  if (!wasComplete && hasCode && hasSprite) {
    showToast(`«${name}» полностью готов!`);
  }

  closeItemModal();
  loadEntries();
}

async function deleteEntry() {
  const id = document.getElementById('edit-id').value;
  if (id && confirm('Точно удалить эту запись?')) {
    await db.from('mod_entries').delete().eq('id', id);
    closeItemModal();
    loadEntries();
  }
}

init();
