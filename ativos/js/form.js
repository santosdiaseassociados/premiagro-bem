// Formulário da campanha Verão do Bem: máscaras, prévia dos uploads, validação
// e envio (multipart/form-data) para o webhook do Make definido em data-webhook.
(function () {
  const digits = v => (v || '').replace(/\D/g, '');
  const masks = {
    whatsapp(v) {
      const d = digits(v).slice(0, 11);
      if (d.length <= 2) return d.length ? '(' + d : '';
      if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
      if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
      return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    },
    cpf(v) {
      const d = digits(v).slice(0, 11);
      return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
    }
  };
  document.querySelectorAll('[data-mask]').forEach(input => {
    input.addEventListener('input', () => { input.value = masks[input.dataset.mask](input.value); });
  });

  // @ do Instagram: o "@" fica fixo fora do campo; aceita link colado e limpa o que não é usuário
  const instaUser = v => (v || '').trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/[/?#].*$/, '')
    .replace(/^@+/, '');
  document.querySelectorAll('input[name=instagram]').forEach(input => {
    input.addEventListener('input', () => {
      const clean = instaUser(input.value).replace(/[^A-Za-z0-9._]/g, '').slice(0, 30);
      if (clean !== input.value) input.value = clean;
    });
  });

  // Prévia dos uploads
  document.querySelectorAll('.upload input[type=file]').forEach(input => {
    const root = input.closest('.upload');
    const text = root.querySelector('.upload__text');
    const ico = root.querySelector('.upload__ico');
    const original = { text: text.textContent, ico: ico.innerHTML };
    input.addEventListener('change', () => {
      const f = input.files && input.files[0];
      clearError(input);
      if (!f) { root.classList.remove('is-filled'); text.textContent = original.text; ico.innerHTML = original.ico; return; }
      root.classList.add('is-filled');
      text.textContent = f.name;
      const url = URL.createObjectURL(f);
      ico.innerHTML = `<img src="${url}" alt="">`;
    });
  });

  // ---------- Validação ----------
  const cpfValido = cpf => {
    const d = digits(cpf);
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    const calc = n => {
      let s = 0;
      for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i);
      const r = (s * 10) % 11;
      return r === 10 ? 0 : r;
    };
    return calc(9) === +d[9] && calc(10) === +d[10];
  };
  const emailValido = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

  function fieldBox(el) { return el.closest('.field, .upload, .check'); }
  const instaValido = v => /^(?!.*\.\.)(?!\.)[A-Za-z0-9._]{1,30}(?<!\.)$/.test(v);
  function setError(el, msg) {
    const box = fieldBox(el); if (!box) return;
    box.classList.add('has-error');
    el.setAttribute('aria-invalid', 'true');
    let m = box.querySelector('.field__error');
    if (!m) { m = document.createElement('span'); m.className = 'field__error'; m.id = (el.id || el.name) + '-erro'; box.appendChild(m); }
    m.textContent = msg;
    el.setAttribute('aria-describedby', m.id);
  }
  function clearError(el) {
    const box = fieldBox(el); if (!box) return;
    box.classList.remove('has-error');
    el.removeAttribute('aria-invalid');
    const m = box.querySelector('.field__error'); if (m) m.remove();
  }
  document.querySelectorAll('form[data-webhook] input').forEach(el => {
    el.addEventListener(el.type === 'checkbox' || el.type === 'file' ? 'change' : 'input', () => clearError(el));
  });

  function validate(form) {
    const f = n => form.elements[n];
    const errors = [];
    const need = (el, ok, msg) => { if (!ok) { setError(el, msg); errors.push(el); } };
    need(f('nome'), f('nome').value.trim().split(/\s+/).length >= 2, 'Informe seu nome completo.');
    need(f('whatsapp'), [10, 11].includes(digits(f('whatsapp').value).length), 'Informe o WhatsApp com DDD.');
    need(f('cpf'), cpfValido(f('cpf').value), 'Informe um CPF válido.');
    need(f('email'), emailValido(f('email').value), 'Informe um e-mail válido.');
    need(f('cidade'), f('cidade').value.trim().length >= 2, 'Informe sua cidade.');
    need(f('pet'), f('pet').value.trim().length >= 2, 'Informe o nome e a raça do seu pet.');
    need(f('nota_fiscal'), f('nota_fiscal').files.length > 0, 'Envie a foto da nota fiscal.');
    need(f('instagram'), instaValido(instaUser(f('instagram').value)), 'Informe seu user do Instagram.');
    need(f('aceite'), f('aceite').checked, 'É preciso aceitar o regulamento.');
    return errors;
  }

  // ---------- Imagens: reduz fotos grandes antes de enviar ----------
  async function compress(file, maxSide = 1800, quality = 0.82) {
    try {
      if (!/^image\//.test(file.type) || file.type === 'image/gif') return file;
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
      if (scale === 1 && file.size < 1.5 * 1024 * 1024) { bmp.close && bmp.close(); return file; }
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close && bmp.close();
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', quality));
      return blob && blob.size < file.size ? blob : file;
    } catch (_) { return file; } // formato que o navegador não lê: envia o original
  }
  const ext = f => (f.type === 'image/jpeg' ? 'jpg' : (f.type.split('/')[1] || 'jpg'));

  // O webhook do Make recusa envios acima de 5 MB (no total). Deixa uma folga para os outros campos.
  const MAX_FOTO = 4.8 * 1024 * 1024;
  const MSG_FOTO_GRANDE = 'Foto muito grande ou em formato não suportado. Envie uma captura de tela ou uma foto em JPG.';
  class FotoGrandeError extends Error {}

  // ---------- Envio ----------
  document.querySelectorAll('form[data-webhook]').forEach(form => {
    const btn = form.querySelector('button[type=submit]');
    const label = btn ? btn.firstChild.textContent : '';
    let status = form.querySelector('.form__status');
    if (!status) { status = document.createElement('p'); status.className = 'form__status full'; status.setAttribute('role', 'alert'); form.appendChild(status); }
    let sending = false;

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (sending) return;
      status.textContent = ''; status.classList.remove('is-error');
      form.querySelectorAll('.has-error input').forEach(clearError);
      const errors = validate(form);
      if (errors.length) {
        errors[0].focus({ preventScroll: true });
        errors[0].closest('.field, .upload, .check').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      sending = true;
      form.classList.add('is-sending');
      if (btn) { btn.disabled = true; btn.firstChild.textContent = 'Enviando seu cadastro…'; }

      try {
        const el = n => form.elements[n];
        const cpf = digits(el('cpf').value);
        const now = new Date();
        const fd = new FormData();
        fd.append('nome', el('nome').value.trim());
        fd.append('whatsapp', digits(el('whatsapp').value));
        fd.append('whatsapp_formatado', el('whatsapp').value.trim());
        fd.append('email', el('email').value.trim().toLowerCase());
        fd.append('cpf', cpf);
        fd.append('cidade', el('cidade').value.trim());
        fd.append('pet', el('pet').value.trim());
        fd.append('aceite_regulamento', 'sim');
        fd.append('campanha', 'Verão do Bem · Premiagro Bem + Supermercados ABC');
        fd.append('data_envio', now.toISOString());
        fd.append('data_envio_local', now.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }));
        fd.append('pagina', location.origin + location.pathname);
        const qs = new URLSearchParams(location.search);
        ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(k => { if (qs.get(k)) fd.append(k, qs.get(k)); });

        const nf = await compress(el('nota_fiscal').files[0]);
        // Se a foto não pôde ser reduzida (ex.: HEIC no Chrome) e continua grande, nem tenta enviar
        if (nf.size > MAX_FOTO) throw new FotoGrandeError();
        const insta = instaUser(el('instagram').value);
        fd.append('instagram', insta);
        fd.append('instagram_formatado', '@' + insta);
        fd.append('instagram_link', 'https://www.instagram.com/' + insta + '/');
        fd.append('nota_fiscal', nf, `nota-fiscal-${cpf}.${ext(nf)}`);

        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 45000);
        const res = await fetch(form.dataset.webhook, { method: 'POST', body: fd, signal: ctrl.signal });
        clearTimeout(timer);
        if (res.status === 413) throw new FotoGrandeError(); // o Make recusou pelo tamanho
        if (!res.ok) throw new Error('HTTP ' + res.status);

        window.location.href = form.getAttribute('action') || 'obrigado';
      } catch (err) {
        sending = false;
        form.classList.remove('is-sending');
        if (btn) { btn.disabled = false; btn.firstChild.textContent = label; }
        status.classList.add('is-error');
        if (err instanceof FotoGrandeError) {
          const foto = form.elements['nota_fiscal'];
          setError(foto, MSG_FOTO_GRANDE);
          status.textContent = 'Não foi possível enviar a foto da nota fiscal. Veja a orientação no campo da foto.';
          foto.closest('.upload').scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (err && err.name === 'AbortError') {
          status.textContent = 'O envio demorou demais. Verifique sua conexão e tente novamente.';
        } else {
          status.textContent = 'Não conseguimos enviar seu cadastro agora. Verifique sua conexão e tente novamente.';
        }
      }
    });
  });

  // Todos os botões "Quero Concorrer" rolam até o formulário e focam o primeiro campo
  document.querySelectorAll('a[href="#cadastro"]').forEach(a => {
    a.addEventListener('click', e => {
      const target = document.getElementById('cadastro');
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      setTimeout(() => { const f = target.querySelector('input'); f && f.focus({ preventScroll: true }); }, 650);
      history.replaceState(null, '', '#cadastro');
    });
  });
})();
