'use strict';

const find = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const menu = find('.menu');
const stage = find('.stage');

// Keep old Canva links usable, including local previews opened from disk.
function oldLinks() {
  const routes = {'#page-2':'about-us', '#page-3':'contact-us', '#page-4':'support', '#page-5':'gallery'};
  const slug = routes[location.hash];
  if (slug) location.replace(slug + (location.protocol === 'file:' ? '/index.html' : '/'));
}
if (stage) {
  oldLinks();
  window.addEventListener('hashchange', oldLinks);
  if (matchMedia('(pointer:fine)').matches) {
    window.addEventListener('pointermove', event => {
      if (!motion.matches) return;
      stage.style.setProperty('--dx', (event.clientX / innerWidth - .5) * 10 + 'px');
      stage.style.setProperty('--dy', (event.clientY / innerHeight - .5) * 10 + 'px');
    }, {passive:true});
  }
}

if (location.protocol === 'file:') {
  // Standalone file previews have opaque origins and cannot share a transition.
  const local = document.createElement('style');
  local.textContent = '@view-transition{navigation:none}';
  document.head.append(local);
} else if (location.protocol.startsWith('http')) {
  document.querySelectorAll('a[href$="index.html"]').forEach(link => {
    link.href = link.href.replace(/index\.html$/, '');
  });
}

const sky = find('.sky');
for (let n = 0; n < 42; n++) {
  const star = document.createElement('i');
  star.className = 'star';
  Object.assign(star.style, {
    left: Math.random() * 100 + '%',
    top: Math.random() * 100 + '%',
    width: 1 + Math.random() * 2.2 + 'px',
    animationDelay: -Math.random() * 9 + 's',
    animationDuration: 1.8 + Math.random() * 4 + 's'
  });
  sky.append(star);
}

if (menu) {
  const open = () => menu.getAttribute('aria-expanded') === 'true';
  const toggle = value => menu.setAttribute('aria-expanded', value);
  menu.addEventListener('click', () => toggle(!open()));
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) toggle(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && open()) {
      toggle(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', e => {
    if (!e.target.closest('.mast')) toggle(false);
  });
}

const dialog = find('dialog');
if (dialog) {
  const items = Array.from(document.querySelectorAll('.person, .photo'));
  const slide = find('.slide');
  const counter = find('.count');
  let current = 0;
  let start;

  function show(index, direction = 0) {
    current = (index + items.length) % items.length;
    const item = items[current];
    const profile = item.classList.contains('person');
    const visual = item.querySelector(profile ? '.portrait' : 'img').cloneNode(true);
    const photo = profile ? visual.querySelector('img') : visual;
    photo.loading = 'eager';
    if (profile) {
      const wrapper = document.createElement('div');
      wrapper.className = 'profile';
      const info = document.createElement('div');
      info.append(item.nextElementSibling.content.cloneNode(true));
      wrapper.append(visual, info);
      slide.replaceChildren(wrapper);
    } else {
      slide.replaceChildren(visual);
    }
    dialog.setAttribute('aria-label', photo.alt);
    counter.textContent = (current + 1) + ' / ' + items.length;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    if (motion.matches && direction) {
      slide.animate([{opacity:.2, transform:'translateX(' + direction * 24 + 'px)'},{opacity:1,transform:'none'}],
        {duration:320,easing:'cubic-bezier(.2,.82,.2,1)'});
    }
  }

  const step = dir => show(current + dir, dir);
  items.forEach((item, i) => item.addEventListener('click', () => show(i)));
  find('.prev').onclick = () => step(-1);
  find('.next').onclick = () => step(1);
  find('.close').onclick = () => dialog.close();
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
  });
  slide.addEventListener('touchstart', e => {start = e.touches.length === 1 ? e.touches[0] : null}, {passive:true});
  slide.addEventListener('touchend', e => {
    if (!start) return;
    const dx = start.clientX - e.changedTouches[0].clientX;
    const dy = start.clientY - e.changedTouches[0].clientY;
    if (Math.abs(dx) > Math.max(52, Math.abs(dy) * 1.4)) step(Math.sign(dx));
    start = null;
  });
}

function setupBooking(form) {
  const button = form.querySelector('button[type=submit]');
  const status = form.querySelector('[role=status]');
  const help = form.querySelector('.booking-help');
  const copyNote = help.querySelector('.copy-note');
  const manualCopy = help.querySelector('textarea');
  const endpoint = new URL(form.action);
  endpoint.pathname = '/ajax' + endpoint.pathname;
  let unconfirmed = false;

  function showStatus(text, showHelp = false) {
    status.classList.toggle('error', showHelp);
    status.textContent = text;
    help.hidden = !showHelp;
    const bounds = status.getBoundingClientRect();
    if (bounds.top > 0 && bounds.top < innerHeight + 100 && bounds.bottom > innerHeight) {
      status.scrollIntoView({block: 'nearest'});
    }
  }

  function clearCopy() {
    manualCopy.hidden = true;
    manualCopy.value = '';
    copyNote.textContent = '';
  }

  help.querySelector('.copy-inquiry').addEventListener('click', async () => {
    const data = new FormData(form);
    const text = [
      'Orbital Drumline booking inquiry', '',
      'Name: ' + data.get('name'), 'Email: ' + data.get('email'),
      'Date: ' + (data.get('date') || 'To be confirmed'),
      'Location: ' + (data.get('location') || 'To be confirmed'),
      '', data.get('message')
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      copyNote.textContent = 'Inquiry details copied.';
    } catch {
      manualCopy.value = text;
      manualCopy.hidden = false;
      manualCopy.select();
      copyNote.textContent = 'Select and copy the text below.';
    }
  });

  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    clearCopy();
    if (!button.disabled && !unconfirmed) showStatus('');
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    for (const field of form.querySelectorAll('[required]')) {
      if (!field.value.trim()) {
        field.setCustomValidity('Please fill out this field.');
        field.reportValidity();
        return;
      }
    }
    if (unconfirmed && !window.confirm('Your previous inquiry may already have arrived. Send another copy?')) return;

    const data = new FormData(form);
    const controller = new AbortController();
    clearCopy();
    showStatus('');
    button.disabled = true;
    button.textContent = 'Sending…';
    unconfirmed = false;

    // FormSubmit can deliver the email before its HTTP response arrives.
    // Offer a fallback promptly while still listening for that same response.
    const slow = setTimeout(() => {
      button.hidden = true;
      showStatus('Delivery unconfirmed. Your inquiry may already be in our inbox. Please avoid resending while we wait for confirmation.', true);
    }, 10000);
    const timeout = setTimeout(() => controller.abort(), 120000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: {Accept:'application/json'}, body: data, signal: controller.signal
      });
      const result = await response.json();
      if (/activat|confirm your email/i.test(result.message || '')) {
        showStatus('The form is awaiting activation. Please email us directly.', true);
        return;
      }
      if (!response.ok || ![true, 'true'].includes(result.success)) throw new Error('Submission unconfirmed');
      const current = new FormData(form);
      const unchanged = [...data].every(([key, value]) => current.get(key) === value);
      if (unchanged) form.reset();
      showStatus(unchanged ? 'Thanks! Your inquiry was submitted. We’ll reply by email.'
        : 'Your original inquiry was submitted. Your latest edits are still here.');
    } catch {
      unconfirmed = true;
      showStatus('Delivery unconfirmed. Your inquiry may already have arrived. Keep a copy for your records before deciding whether to resend.', true);
    } finally {
      clearTimeout(slow);
      clearTimeout(timeout);
      button.disabled = false;
      button.hidden = false;
      button.textContent = unconfirmed ? 'Send again' : 'Send inquiry';
    }
  });
}

const booking = find('.booking form');
if (booking) setupBooking(booking);

const share = find('#share');
share?.addEventListener('click', async () => {
  const url = 'https://orbitaldrums.com/';
  const status = find('[role=status]');
  try {
    if (navigator.share) {
      await navigator.share({title:'Orbital Drumline', url});
    } else {
      await navigator.clipboard.writeText(url);
      status.textContent = 'Site link copied.';
    }
  } catch (error) {
    if (error.name !== 'AbortError') status.textContent = 'Share this link: ' + url;
  }
});
