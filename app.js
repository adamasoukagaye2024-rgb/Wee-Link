/* WEE Link – application (JavaScript Vanilla) */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  /* ---------- Constantes ---------- */
  const PLANS = {
    trial:    { label: 'Essai gratuit', price: 0,    info: '0 FCFA / 3 jours' },
    pro:      { label: 'Pro',           price: 1500, info: '1 500 FCFA / mois' },
    business: { label: 'Business',      price: 3500, info: '3 500 FCFA / mois' }
  };
  const $ = (id) => document.getElementById(id);

  /* ---------- Stockage (localStorage sécurisé) ---------- */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); }
      catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { toast('Stockage local indisponible.', 'error'); }
    },
    del(key) { try { localStorage.removeItem(key); } catch { /* rien */ } }
  };

  /* ---------- Toasts ---------- */
  function toast(msg, type = 'success') {
    const el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' error' : '');
    el.textContent = msg;
    $('toasts')?.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  /* ---------- Modales ---------- */
  let lastFocus = null;
  function openModal(id) {
    lastFocus = document.activeElement;
    const m = $(id);
    if (!m) return;
    m.hidden = false;
    m.querySelector('input')?.focus();
  }
  function closeModals() {
    document.querySelectorAll('.modal').forEach((m) => { m.hidden = true; });
    lastFocus?.focus?.();
  }
  document.querySelectorAll('.modal').forEach((m) => {
    m.addEventListener('click', (e) => { if (e.target === m) closeModals(); });          // clic sur le fond
    m.querySelector('[data-close]')?.addEventListener('click', closeModals);             // bouton X
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModals(); }); // touche Échap

  /* ---------- Navigation Landing / Dashboard ---------- */
  function showDashboard() {
    $('landing').hidden = true;
    $('dashboard').hidden = false;
    window.scrollTo(0, 0);
    renderDashboard();
  }
  function showLanding() {
    $('dashboard').hidden = true;
    $('landing').hidden = false;
    window.scrollTo(0, 0);
  }

  /* ---------- Authentification ---------- */
  let mode = 'login';
  function setMode(m) {
    mode = m;
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === m));
    $('nameWrap').hidden = m !== 'signup';
    $('authSubmit').textContent = m === 'signup' ? 'Créer mon compte' : 'Se connecter';
    $('aPass')?.setAttribute('autocomplete', m === 'signup' ? 'new-password' : 'current-password');
    $('authErr').textContent = '';
  }
  document.querySelectorAll('[data-auth]').forEach((b) =>
    b.addEventListener('click', () => { setMode(b.dataset.auth); openModal('mAuth'); }));
  document.querySelectorAll('.tabs button').forEach((b) =>
    b.addEventListener('click', () => setMode(b.dataset.tab)));

  $('authForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('aName').value.trim();
    const email = $('aEmail').value.trim().toLowerCase();
    const pass = $('aPass').value;
    const err = (t) => { $('authErr').textContent = t; };

    if (mode === 'signup' && name.length < 2) return err('Entrez votre nom complet.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err('Entrez une adresse email valide.');
    if (pass.length < 6) return err('Le mot de passe doit contenir au moins 6 caractères.');

    // Démo : pas de serveur, on conserve simplement l'utilisateur localement
    const old = store.get('weelink_user', null);
    const finalName = name || (old?.email === email && old.name) || email.split('@')[0];
    store.set('weelink_user', { email, name: finalName });
    if (!store.get('weelink_plan', null)) store.set('weelink_plan', 'trial');

    $('authForm').reset();
    closeModals();
    showDashboard();                       // redirection automatique
    toast('Bienvenue sur WEE Link !');
  });

  $('logoutBtn')?.addEventListener('click', () => {
    store.del('weelink_user');
    showLanding();
    toast('Vous êtes déconnecté.');
  });

  /* ---------- Dashboard ---------- */
  const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'monnom';

  function renderDashboard() {
    const user = store.get('weelink_user', null);
    if (!user) return showLanding();
    const first = user.name.split(' ')[0];
    $('dUser').textContent = user.name;
    $('welcome').textContent = `Bienvenue, ${first}`;
    $('pubUrl').textContent = `weelink.com/${slug(user.name)}`;
    const plan = store.get('weelink_plan', 'trial');
    $('planBadge').textContent = PLANS[plan]?.label || PLANS.trial.label;
    renderLinks();
  }

  function renderLinks() {
    const links = store.get('weelink_links', []);
    const ul = $('linkList');
    ul.replaceChildren();
    links.forEach((l, i) => {
      const li = document.createElement('li');
      const box = document.createElement('div');
      const t = document.createElement('strong');
      const a = document.createElement('a');
      const del = document.createElement('button');
      t.textContent = l.title;
      a.textContent = l.url; a.href = l.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      del.className = 'del'; del.type = 'button'; del.textContent = 'Supprimer';
      del.setAttribute('aria-label', `Supprimer ${l.title}`);
      del.addEventListener('click', () => {
        const all = store.get('weelink_links', []);
        all.splice(i, 1);
        store.set('weelink_links', all);
        renderLinks();
        toast('Lien supprimé.');
      });
      box.append(t, a);
      li.append(box, del);
      ul.appendChild(li);
    });
    $('emptyMsg').hidden = links.length > 0;
  }

  $('copyBtn')?.addEventListener('click', async () => {
    const url = 'https://' + $('pubUrl').textContent;
    try { await navigator.clipboard.writeText(url); toast('Adresse copiée.'); }
    catch { toast('Copie impossible : sélectionnez l’adresse à la main.', 'error'); }
  });

  /* ---------- Ajout de lien ---------- */
  $('addLinkBtn')?.addEventListener('click', () => { $('linkErr').textContent = ''; openModal('mLink'); });

  $('linkForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = $('lTitle').value.trim();
    let url = $('lUrl').value.trim();
    const err = (t) => { $('linkErr').textContent = t; };
    if (!title) return err('Entrez un titre pour le lien.');
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    try {
      const u = new URL(url);
      if (!u.hostname.includes('.')) throw new Error('hôte');
    } catch { return err('Entrez une URL valide, par exemple https://instagram.com/nom.'); }

    const links = store.get('weelink_links', []);
    links.push({ title, url });
    store.set('weelink_links', links);
    $('linkForm').reset();
    closeModals();
    renderLinks();
    toast('Lien ajouté.');
  });

  /* ---------- Abonnements et paiement Orange Money ---------- */
  let pendingPlan = null;

  function choosePlan(plan) {
    if (!store.get('weelink_user', null)) {              // il faut être connecté
      toast('Créez un compte ou connectez-vous pour choisir une formule.', 'error');
      setMode('signup'); openModal('mAuth');
      return;
    }
    if (!PLANS[plan]) return;
    if (PLANS[plan].price === 0) {                       // essai gratuit : pas de paiement
      store.set('weelink_plan', plan);
      showDashboard();
      toast('Essai gratuit activé pour 3 jours.');
      return;
    }
    pendingPlan = plan;
    $('payInfo').textContent = `Formule ${PLANS[plan].label} : ${PLANS[plan].info}`;
    $('payErr').textContent = '';
    openModal('mPay');
  }
  document.querySelectorAll('[data-plan]').forEach((b) =>
    b.addEventListener('click', () => choosePlan(b.dataset.plan)));
  $('manageBtn')?.addEventListener('click', () => {
    showLanding();
    document.getElementById('tarifs')?.scrollIntoView();
  });

  // Paiement réel si OrangeMoneyService est configuré, sinon simulation locale
  async function processPayment(phone, amount) {
    try {
      if (typeof OrangeMoneyService !== 'undefined') {
        const svc = new OrangeMoneyService();
        const ready = typeof svc.isConfigured === 'function' ? svc.isConfigured() : false;
        if (ready && typeof svc.pay === 'function') {
          const res = await svc.pay({ phone, amount });
          return res?.success !== false;
        }
      }
    } catch (e) { console.warn('Service Orange Money indisponible, simulation locale.', e); }
    await new Promise((r) => setTimeout(r, 1500));       // simulation
    return true;
  }

  $('payForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const phone = $('pPhone').value.replace(/[\s.-]/g, '').replace(/^(\+221|00221)/, '');
    if (!/^(77|78)\d{7}$/.test(phone)) { $('payErr').textContent = 'Entrez un numéro Orange Money valide (77 ou 78, 9 chiffres).'; return; }
    if (!pendingPlan) return;
    const btn = $('payBtn');
    btn.disabled = true; btn.textContent = 'Paiement en cours…';
    const ok = await processPayment(phone, PLANS[pendingPlan].price);
    btn.disabled = false; btn.textContent = 'Payer';
    if (!ok) { $('payErr').textContent = 'Le paiement a échoué. Réessayez.'; return; }
    store.set('weelink_plan', pendingPlan);
    toast(`Formule ${PLANS[pendingPlan].label} activée.`);
    pendingPlan = null;
    $('payForm').reset();
    closeModals();
    showDashboard();
  });

  /* ---------- Démarrage : session persistante ---------- */
  if (store.get('weelink_user', null)) showDashboard();
});