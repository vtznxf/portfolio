'use strict';

(() => {
  const find = selector => document.querySelector(selector);
  const menu = find('#menu');
  const toggle = find('.toggle');
  const header = find('#topo');
  const mobile = matchMedia('(max-width: 980px)');
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const links = [...document.querySelectorAll('#menu a, .contact-link')];
  const sections = links.map(a => find(a.hash));

  function setOpen(open) {
    menu.hidden = mobile.matches && !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      menu.scrollTop = 0;
      menu.querySelector('a').focus({ preventScroll:true });
    }
  }
  function syncMenu() {
    toggle.hidden = !mobile.matches;
    setOpen(false);
  }
  syncMenu();
  mobile.addEventListener('change', syncMenu);
  toggle.addEventListener('click', () => setOpen(menu.hidden));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mobile.matches && !menu.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', event => {
    if (event.target.closest('.toggle')) return;
    if (!header.contains(event.target) || event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('focusin', event => {
    if (!header.contains(event.target) && mobile.matches && !menu.hidden) setOpen(false);
  });

  let current = -1, frame = 0;
  function update() {
    frame = 0;
    const marker = Math.max(header.offsetHeight + 24, innerHeight * .30);
    let index = 0;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= marker) index = i;
    });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 3) index = sections.length - 1;
    if (index !== current) {
      links[current]?.removeAttribute('aria-current');
      links[index].setAttribute('aria-current', 'location');
      current = index;
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  update();
  addEventListener('scroll', schedule, { passive:true });
  addEventListener('resize', schedule);
  addEventListener('load', schedule);
  document.addEventListener('toggle', schedule, true);

  const time = find('[data-zone]');
  const format = new Intl.DateTimeFormat('pt-BR', {
    hour:'2-digit', minute:'2-digit', timeZone:time.dataset.zone
  });
  function tick() {
    const now = new Date();
    time.dateTime = now.toISOString();
    time.textContent = format.format(now);
    find('#year').textContent = String(now.getFullYear());
  }
  tick();
  setInterval(tick, 15000);
  if (!quiet.matches && 'IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const hit of entries) {
        if (!hit.isIntersecting) continue;
        hit.target.classList.add('entered');
        reveal.unobserve(hit.target);
      }
    }, { rootMargin:'0px 0px -3% 0px' });
    document.querySelectorAll('.section .heading, .skill, .timeline article, .project').forEach(el => reveal.observe(el));
  }

  const form = find('#form');
  const endpoint = form.dataset.endpoint;
  const email = form.dataset.email;
  const result = find('#result');
  const submit = form.querySelector('[type=submit]');
  const subject = form.elements.assunto;
  const copy = find('[data-copy]');
  const feedback = find('#copy-status');
  form.hidden = false;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email);
      feedback.textContent = 'E-mail copiado.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(find('.email a'));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      feedback.textContent = 'Endereço selecionado. Use a opção de copiar do dispositivo.';
    }
  });
  document.querySelectorAll('[data-quote]').forEach(a => {
    a.addEventListener('click', () => {
      subject.value = a.dataset.quote || 'Solicitação de orçamento';
      result.textContent = '';
    });
  });
  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    result.textContent = '';
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(data)) data[key] = data[key].trim();
    const errors = {
      nome: data.nome.length < 2 || /[\u0000-\u001F]/.test(data.nome) ? 'Informe seu nome.' : '',
      email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) ? 'Confira o endereço de e-mail.' : '',
      mensagem: data.mensagem.length < 10 ? 'Escreva pelo menos 10 caracteres, sem contar os espaços nas pontas.' : ''
    };
    for (const [key, error] of Object.entries(errors)) form.elements[key].setCustomValidity(error);
    if (!form.reportValidity()) return;
    if (!endpoint) {
      const body = [data.mensagem, '', data.nome, data.email].join('\r\n');
      const title = data.assunto.replace(/[\r\n]/g, ' ');
      result.textContent = 'Se o aplicativo não abrir, copie o e-mail de contato e envie sua mensagem manualmente.';
      location.href = 'mailto:' + email + '?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
      return;
    }
    submit.disabled = true;
    result.textContent = 'Enviando…';
    try {
      const response = await fetch(endpoint, {
        method:'POST', headers:{ 'Content-Type':'application/json', Accept:'application/json' },
        body:JSON.stringify(data), redirect:'error', mode:'same-origin', credentials:'omit',
        signal:AbortSignal.timeout(15000)
      });
      if (!response.ok || (await response.json()).ok !== true) throw new Error('Resposta sem confirmação');
      form.reset();
      result.textContent = 'Mensagem recebida. Obrigado pelo contato!';
    } catch {
      result.textContent = 'Não foi possível confirmar o envio. Sua mensagem foi mantida. Você também pode usar o e-mail de contato.';
    } finally {
      submit.disabled = false;
    }
  });
})();
