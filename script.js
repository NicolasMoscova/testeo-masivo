/* Actualizado por asistente: manejo de usuarios, registro, reserva y panel admin con cancelación y notificaciones */
// LocalStorage keys:
// - usuarios: array {usuario, clave, role, telefono, email}
// - turnos: array {id, username, date, time, durationMin, direccion, telefono, servicio, active:true}
// - notificaciones_username: array of messages
// - peluqueria_user: {username, role}

function loadUsuarios(){ return JSON.parse(localStorage.getItem('usuarios')||'[]'); }
function saveUsuarios(u){ localStorage.setItem('usuarios', JSON.stringify(u)); }
function loadTurnos(){ return JSON.parse(localStorage.getItem('turnos')||'[]'); }
function saveTurnos(t){ localStorage.setItem('turnos', JSON.stringify(t)); }
function currentUser(){ return JSON.parse(localStorage.getItem('peluqueria_user')||'null'); }
function setCurrentUser(u){ if(u) localStorage.setItem('peluqueria_user', JSON.stringify(u)); else localStorage.removeItem('peluqueria_user'); }

// Ensure admin exists
function ensureAdminExists(){
  let users = loadUsuarios();
  if(!users.some(x=> x.usuario==='Sergio' || x.username==='Sergio')){
    users.unshift({usuario:'Sergio',clave:'peluqueria',role:'admin', telefono:'', email:''});
    saveUsuarios(users);
    console.log('Admin Sergio creado en localStorage');
  }
}

// Utility: generate id
function genId(){ return 't_' + Math.random().toString(36).slice(2,9); }

document.addEventListener('DOMContentLoaded', function(){
  ensureAdminExists();
  // Load data from data.json into localStorage if empty users
  if(loadUsuarios().length===0){
    fetch('./data.json').then(r=>r.json()).then(data=>{ if(Array.isArray(data) && data.length) { saveUsuarios(data); ensureAdminExists(); } }).catch(()=>{});
  }
  // Login form
  const formLogin = document.getElementById('formLogin');
  if(formLogin){
    formLogin.addEventListener('submit', function(e){
      e.preventDefault();
      const usuario = document.getElementById('usuario').value.trim();
      const clave = document.getElementById('clave').value;
      const usuarios = loadUsuarios();
      const me = usuarios.find(x=> (x.usuario===usuario || x.username===usuario) && (x.clave===clave || x.password===clave));
      if(me){
        const username = me.usuario || me.username;
        setCurrentUser({username:username, role: me.role || 'user'});
        window.location.href = 'agenda.html';
      } else {
        alert('Usuario o contraseña incorrectos.');
      }
    });
  }

  // Register
  const formReg = document.getElementById('formRegister');
  if(formReg){
    formReg.addEventListener('submit', function(e){
      e.preventDefault();
      const usuario = (document.getElementById('regUsuario')||{}).value;
      const clave = (document.getElementById('regClave')||{}).value;
      const telefono = (document.getElementById('regPhone')||{}).value;
      const email = (document.getElementById('regEmail')||{}).value;
      if(!usuario || !clave || !telefono || !email){ alert('Completá todos los campos.'); return; }
      let usuarios = loadUsuarios();
      if(usuarios.find(x=> x.usuario===usuario || x.username===usuario)){ alert('El usuario ya existe'); return; }
      usuarios.push({usuario:usuario, clave:clave, role:'user', telefono:telefono, email:email});
      saveUsuarios(usuarios);
      alert('Registro completado. Ahora podés iniciar sesión.');
      window.location.href = 'login.html';
    });
  }

  // Agenda page behavior
  if(window.location.pathname.endsWith('agenda.html')){
    renderAgendaPage();
  }
});

// --- Agenda functions ---
function renderAgendaPage(){
  const user = currentUser();
  const adminPanel = document.getElementById('adminPanel');
  const adminList = document.getElementById('adminTurnList');
  const userList = document.getElementById('misTurnos');
  const formReserva = document.getElementById('formReserva');
  const notifEl = document.getElementById('userNotifications');

  // render notifications for logged user
  if(notifEl){
    notifEl.innerHTML = '';
    if(user){
      const key = 'notificaciones_' + user.username;
      const notes = JSON.parse(localStorage.getItem(key)||'[]');
      if(notes.length===0) notifEl.innerHTML = '<li>No hay notificaciones</li>';
      else notes.forEach(n=>{ const li=document.createElement('li'); li.textContent = n; notifEl.appendChild(li); });
    }
  }

  // admin view: show active turnos list and hide reservation form
  if(user && user.username==='Sergio'){
    if(adminPanel) adminPanel.style.display = 'block';
    if(formReserva) formReserva.style.display = 'none';
    renderAdminList();
  } else {
    if(adminPanel) adminPanel.style.display = 'none';
    if(formReserva) formReserva.style.display = 'block';
    renderUserTurnos();
  }

  // attach form submit for reservations (only for non-admin users)
  if(formReserva){
    formReserva.addEventListener('submit', function(e){
      e.preventDefault();
      const fecha = document.getElementById('resFecha').value;
      const hora = document.getElementById('resHora').value;
      const dur = parseInt((document.getElementById('resDur')||{value:30}).value,10) || 30;
      const direccion = (document.getElementById('resDireccion')||{}).value;
      const tel = (document.getElementById('resTelefono')||{}).value;
      const servicio = (document.getElementById('resServicio')||{}).value;
      if(!fecha || !hora || !direccion || !tel || !servicio){ alert('Completá todos los campos.'); return; }
      // date constraints: today .. +1 month and Tue-Sat
      const today = new Date(); today.setHours(0,0,0,0);
      const selected = new Date(fecha + 'T00:00:00');
      const max = new Date(); max.setMonth(max.getMonth()+1); max.setHours(0,0,0,0);
      if(selected < today || selected > max){ alert('La fecha debe ser entre hoy y un mes desde hoy.'); return; }
      const day = selected.getUTCDay(); if(day===0 || day===1){ alert('Solo se permiten turnos de martes a sabado.'); return; }
      // time constraints 08:00 - 19:00
      const [hh,mm] = hora.split(':').map(x=>parseInt(x,10));
      if(hh < 8 || hh > 19 || (hh===19 && mm>0)){ alert('Hora fuera del rango permitido (08:00-19:00).'); return; }
      // overlap & 30 minutes gap checks
      const turnos = loadTurnos().filter(t=> t.date===fecha && t.active !== false);
      const tStart = new Date(); tStart.setHours(hh,mm,0,0);
      const tEnd = new Date(tStart.getTime() + dur*60000);
      for(const ot of turnos){
        const [oh,om] = ot.time.split(':').map(x=>parseInt(x,10));
        const oStart = new Date(); oStart.setHours(oh,om,0,0);
        const oEnd = new Date(oStart.getTime() + (ot.durationMin||30)*60000);
        if(!(tEnd <= oStart || tStart >= oEnd)){ alert('Ese horario ya está reservado (se sobrepone).'); return; }
        if(Math.abs((tStart.getTime()-oEnd.getTime())/60000) < 30 || Math.abs((tEnd.getTime()-oStart.getTime())/60000) < 30){ alert('Deben quedar al menos 30 minutos entre turnos.'); return; }
      }
      // create turno
      const cur = currentUser(); if(!cur){ alert('Tenés que iniciar sesión para reservar.'); return; }
      const turno = { id: genId(), username: cur.username, date: fecha, time: hora, durationMin: dur, direccion: direccion, telefono: tel, servicio: servicio, active: true };
      const all = loadTurnos(); all.push(turno); saveTurnos(all);
      alert('Turno reservado correctamente.');
      renderUserTurnos();
      renderAdminList();
    }, {once:false});
  }

  // helper functions
  function renderAdminList(){
    if(!adminList) return;
    adminList.innerHTML = '';
    const all = loadTurnos().filter(t=> t.active !== false);
    if(all.length===0){ adminList.innerHTML = '<li>No hay turnos activos</li>'; return; }
    for(const t of all){
      const li = document.createElement('li');
      li.innerHTML = `<strong>${t.username}</strong> — ${t.date} ${t.time} — ${t.servicio} — ${t.telefono} — ${t.direccion} 
        <button class="btn small" data-id="${t.id}" style="margin-left:8px">Cancelar</button>`;
      adminList.appendChild(li);
    }
    // attach cancel handlers
    adminList.querySelectorAll('button[data-id]').forEach(btn=>{
      btn.addEventListener('click', function(){
        const id = this.getAttribute('data-id');
        const reason = prompt('Motivo de la cancelación (se notificará al usuario):');
        if(reason === null) return;
        // mark turno inactive and save reason in user's notifications
        let all = loadTurnos();
        const idx = all.findIndex(x=> x.id===id);
        if(idx===-1) { alert('Turno no encontrado'); return; }
        const turno = all[idx];
        all[idx].active = false;
        saveTurnos(all);
        // store notification
        const key = 'notificaciones_' + turno.username;
        const notes = JSON.parse(localStorage.getItem(key)||'[]');
        notes.push(`Tu turno del ${turno.date} a las ${turno.time} fue cancelado: ${reason}`);
        localStorage.setItem(key, JSON.stringify(notes));
        alert('Turno cancelado y usuario notificado.');
        renderAdminList();
        renderUserTurnos();
      });
    });
  }

  function renderUserTurnos(){
    const cont = document.getElementById('misTurnos');
    if(!cont) return;
    const user = currentUser();
    const all = loadTurnos().filter(t=> t.active !== false);
    let list = [];
    if(user && user.username==='Sergio') list = []; // admin has no personal turnos
    else if(user) list = all.filter(x=> x.username===user.username);
    cont.innerHTML = '';
    if(list.length===0){ cont.innerHTML = '<li>No hay turnos</li>'; return; }
    for(const t of list){
      const li = document.createElement('li');
      li.innerHTML = `${t.date} ${t.time} — ${t.servicio} — ${t.telefono} — ${t.direccion}`;
      cont.appendChild(li);
    }
  }
}

// utility genId for turnos
function genId(){ return 't_' + Math.random().toString(36).slice(2,9); }
