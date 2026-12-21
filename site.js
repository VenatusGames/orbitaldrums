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

const booking = find('.booking form');
booking?.addEventListener('input', e => {
  e.target.setCustomValidity('');
  booking.querySelector('[role=status]').textContent = '';
});
booking?.addEventListener('submit', async e => {
  e.preventDefault();
  const button = booking.querySelector('button[type=submit]');
  const status = booking.querySelector('[role=status]');
  if (button.disabled) return;
  for (const field of booking.querySelectorAll('[required]')) {
    if (!field.value.trim()) {
      field.setCustomValidity('Please fill out this field.');
      field.reportValidity();
      return;
    }
  }

  // Keep a regular form action for browsers without JavaScript.
  const endpoint = new URL(booking.action);
  endpoint.pathname = '/ajax' + endpoint.pathname;
  const data = new FormData(booking);
  const controller = new AbortController();
  const slow = setTimeout(() => {
    status.textContent = 'Still sending. Please keep this page open.';
  }, 10000);
  const timeout = setTimeout(() => controller.abort(), 60000);
  const label = button.textContent;
  button.disabled = true;
  button.textContent = 'Sending…';
  booking.setAttribute('aria-busy', 'true');
  status.classList.remove('error');
  status.textContent = '';
  try {
    const response = await fetch(endpoint, {
      method: 'POST', headers: {Accept:'application/json'}, body: data, signal: controller.signal
    });
    const result = await response.json();
    if (/activat|confirm your email/i.test(result.message || '')) {
      status.classList.add('error');
      status.textContent = 'The form is awaiting activation. Please email orbitaldrumline@gmail.com directly.';
      return;
    }
    if (!response.ok || ![true, 'true'].includes(result.success)) throw new Error('Submission unconfirmed');
    const current = new FormData(booking);
    if ([...data].every(([key, value]) => current.get(key) === value)) booking.reset();
    status.textContent = 'Thanks! Your inquiry was submitted. We’ll reply by email.';
  } catch {
    status.classList.add('error');
    status.textContent = 'We couldn’t confirm your submission. Try again or email orbitaldrumline@gmail.com.';
  } finally {
    clearTimeout(slow);
    clearTimeout(timeout);
    booking.removeAttribute('aria-busy');
    button.disabled = false;
    button.textContent = label;
  }
});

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
