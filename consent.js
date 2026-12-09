/* Stagnum · consentimento e Google Consent Mode v2 / GTM.
 * O contêiner GTM só carrega após consentimento opcional. O ID aleatório só é criado
 * após consentimento de analytics; não há fingerprinting de características do dispositivo.
 */
(() => {
  'use strict';
  const VERSION = 1;
  const GTM_ID = 'GTM-NCB7TT8T';
  const CONSENT_COOKIE = 'stagnum_consent';
  const VISITOR_COOKIE = 'stagnum_visitor_id';
  const MAX_AGE = 60 * 60 * 24 * 180;
  const cookiePath = location.hostname.endsWith('.github.io') ? '/stagnum-website/' : '/';
  const expiry = `; Path=${cookiePath}; SameSite=Lax` + (location.protocol === 'https:' ? '; Secure' : '');
  const getCookie = name => document.cookie.split('; ').find(row => row.startsWith(name + '='))?.slice(name.length + 1) || '';
  const setCookie = (name, value) => { document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${MAX_AGE}${expiry}`; };
  const deleteCookie = name => { document.cookie = `${name}=; Max-Age=0${expiry}`; };
  const parseConsent = () => {
    try {
      const p = JSON.parse(decodeURIComponent(getCookie(CONSENT_COOKIE)));
      return p?.v === VERSION && typeof p.analytics === 'boolean' && typeof p.marketing === 'boolean' ? p : null;
    } catch { return null; }
  };

  // Deve executar antes de qualquer inclusão futura do GTM/gtag.
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', {
    analytics_storage: 'denied', ad_storage: 'denied',
    ad_user_data: 'denied', ad_personalization: 'denied',
    functionality_storage: 'granted', security_storage: 'granted',
    wait_for_update: 500
  });

  const existing = parseConsent();
  const GA_DISABLE = 'ga-disable-G-H6ZYV18YC9';
  window[GA_DISABLE] = !existing?.analytics;
  const consentState = current => ({
    analytics_storage: current.analytics ? 'granted' : 'denied',
    ad_storage: current.marketing ? 'granted' : 'denied',
    ad_user_data: current.marketing ? 'granted' : 'denied',
    ad_personalization: current.marketing ? 'granted' : 'denied'
  });
  if (existing) window.gtag('consent', 'update', consentState(existing));

  let gtmLoaded = false;
  function loadGTM(current) {
    if (gtmLoaded || !(current?.analytics || current?.marketing)) return;
    gtmLoaded = true;
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
    document.head.append(script);
  }

  function visitorId() {
    const prior = getCookie(VISITOR_COOKIE);
    if (prior) return decodeURIComponent(prior);
    if (!window.crypto?.randomUUID) return null;
    const id = crypto.randomUUID();
    setCookie(VISITOR_COOKIE, id);
    return id;
  }
  function syncVisitor(consent) {
    if (consent.analytics) return visitorId();
    deleteCookie(VISITOR_COOKIE);
    return null;
  }
  // Um consentimento salvo pode recuperar seu ID; sem consentimento, não é gerado.
  if (existing) {
    const id = syncVisitor(existing);
    if (id) window.dataLayer.push({ event: 'stagnum_visitor_ready', stagnum_visitor_id: id });
    loadGTM(existing);
  }

  function save(analytics, marketing) {
    const consent = { v: VERSION, analytics: !!analytics, marketing: !!marketing, at: new Date().toISOString() };
    const previous = parseConsent();
    // Disable GA before updating consent, including automatic events.
    window[GA_DISABLE] = !consent.analytics;
    setCookie(CONSENT_COOKIE, JSON.stringify(consent));
    const restart = gtmLoaded && (previous?.analytics !== consent.analytics || previous?.marketing !== consent.marketing);
    if (!consent.analytics) {
      deleteCookie(VISITOR_COOKIE);
      window.dataLayer.push({ stagnum_visitor_id: null });
      // Remove cookies for this GA destination at the site path and root.
      for (const name of ['_ga', '_ga_H6ZYV18YC9']) {
        for (const path of new Set([cookiePath, '/'])) {
          document.cookie = `${name}=; Max-Age=0; Path=${path}; SameSite=Lax`;
          document.cookie = `${name}=; Max-Age=0; Path=${path}; Domain=${location.hostname}; SameSite=Lax`;
        }
      }
    }
    // Reinitialize loaded tags on changed permissions, including late analytics opt-in.
    if (restart) { location.reload(); return; }
    const id = syncVisitor(consent);
    window.gtag('consent', 'update', consentState(consent));
    window.dataLayer.push({ event: 'stagnum_consent_updated', consent_analytics: consent.analytics, consent_marketing: consent.marketing });
    if (id) window.dataLayer.push({ event: 'stagnum_visitor_ready', stagnum_visitor_id: id });
    loadGTM(consent);
    // Integrações futuras podem ler window.StagnumPrivacy.getVisitorId() depois do opt-in.
    window.dispatchEvent(new CustomEvent('stagnum:consent', { detail: { analytics: consent.analytics, marketing: consent.marketing, hasVisitorId: !!id } }));
    banner.hidden = true;
    modal.hidden = true;
  }

  let banner, modal;
  function openPreferences() {
    const state = parseConsent();
    modal.querySelector('#stagnum-analytics').checked = !!state?.analytics;
    modal.querySelector('#stagnum-marketing').checked = !!state?.marketing;
    modal.hidden = false;
    modal.querySelector('#stagnum-analytics').focus();
  }
  function render() {
    const style = document.createElement('link');
    style.rel = 'stylesheet'; style.href = 'consent.css';
    document.head.append(style);

    banner = document.createElement('aside');
    banner.id = 'stagnum-cookie-banner'; banner.className = 'stagnum-cookie-banner';
    banner.setAttribute('aria-label', 'Preferências de privacidade');
    banner.innerHTML = `<div class="stagnum-cookie-copy"><strong>Privacidade e cookies</strong><p>Usamos cookies necessários para lembrar suas escolhas. Se autorizar estatísticas ou marketing, poderemos carregar ferramentas de mensuração através do Google Tag Manager.</p><a href="privacidade.html">Saiba como tratamos seus dados</a></div><div class="stagnum-cookie-actions"><button type="button" data-consent="reject">Rejeitar opcionais</button><button type="button" data-consent="settings">Personalizar</button><button type="button" class="stagnum-cookie-primary" data-consent="accept">Aceitar todos</button></div>`;

    modal = document.createElement('div');
    modal.id = 'stagnum-cookie-modal'; modal.className = 'stagnum-cookie-modal'; modal.hidden = true;
    modal.innerHTML = `<div class="stagnum-cookie-panel" role="dialog" aria-modal="true" aria-labelledby="stagnum-cookie-title"><h2 id="stagnum-cookie-title">Preferências de privacidade</h2><p>Você pode alterar sua decisão quando quiser. As opções de análise e marketing começam desativadas.</p><div class="stagnum-cookie-option"><span><strong>Necessários</strong><small>Guardar sua preferência de consentimento.</small></span><span class="stagnum-cookie-required">Sempre ativos</span></div><label class="stagnum-cookie-option"><span><strong>Estatísticas</strong><small>Permitem medir visitas e interações com o Google Analytics e criar um identificador aleatório de visitante.</small></span><input id="stagnum-analytics" type="checkbox"></label><label class="stagnum-cookie-option"><span><strong>Marketing</strong><small>Autoriza futuras tags de publicidade e personalização.</small></span><input id="stagnum-marketing" type="checkbox"></label><div class="stagnum-cookie-actions"><button type="button" data-consent="cancel">Voltar</button><button type="button" data-consent="reject">Rejeitar opcionais</button><button class="stagnum-cookie-primary" type="button" data-consent="save">Salvar escolhas</button></div></div>`;

    document.body.append(banner, modal);
    banner.hidden = !!existing;
    document.querySelectorAll('[data-consent="accept"]').forEach(el => el.addEventListener('click', () => save(true, true)));
    document.querySelectorAll('[data-consent="reject"]').forEach(el => el.addEventListener('click', () => save(false, false)));
    document.querySelectorAll('[data-consent="settings"]').forEach(el => el.addEventListener('click', openPreferences));
    modal.querySelector('[data-consent="save"]').addEventListener('click', () => save(modal.querySelector('#stagnum-analytics').checked, modal.querySelector('#stagnum-marketing').checked));
    modal.querySelector('[data-consent="cancel"]').addEventListener('click', () => { modal.hidden = true; });
    modal.addEventListener('click', event => { if (event.target === modal) modal.hidden = true; });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !modal.hidden) modal.hidden = true; });

    const foot = document.querySelector('.footer-end, .site-footer, .seo-footer');
    if (foot) {
      const link = document.createElement('button');
      link.type = 'button'; link.className = 'stagnum-privacy-link'; link.textContent = 'Preferências de cookies';
      link.addEventListener('click', openPreferences);
      foot.append(link);
    }

    // Tagueamento centralizado: somente após autorização de estatísticas.
    const pageName = location.pathname.split('/').pop()?.replace(/\.html$/, '') || 'home';
    const page = pageName === 'index' ? 'home' : pageName;
    const services = {'servicos':'catalogo','filtracao-piscinas':'filtracao_piscinas','aquecimento-piscinas':'aquecimento_piscinas','instalacao-saunas':'instalacao_saunas'};
    const allowed = () => !!parseConsent()?.analytics && !window[GA_DISABLE];
    const emit = (event, data = {}) => {
      if (!allowed()) return;
      window.dataLayer.push({event, page_name: page, page_path: location.pathname,
        service_name: services[page] || '', cta_id:'', cta_text:'', cta_position:'',
        cta_intent:'', project_name:'', photo_label:'', target_page:'', project_filter:'', ...data});
    };
    let serviceSeen = false;
    function trackService() {
      if (allowed() && services[page] && !serviceSeen) {
        serviceSeen = true; emit('view_service');
      }
    }
    trackService();
    window.addEventListener('stagnum:consent', trackService);
    const slug = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,80);
    document.addEventListener('click', event => {
      if (!allowed()) return;
      const target = event.target;
      const dot = target.closest?.('.photo-dot');
      if (dot) {
        emit('gallery_interaction', {project_name: dot.closest('.photo-project')?.querySelector('h3')?.textContent.trim() || '', photo_label: dot.getAttribute('aria-label') || ''});
        return;
      }
      const tab = target.closest?.('.tab[data-filter]');
      if (tab) { emit('filter_project', {project_filter: tab.dataset.filter}); return; }
      const a = target.closest?.('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      const whatsapp = /^https:\/\/wa\.me\/5521998543141(?:[/?#]|$)/.test(href);
      const phone = /^tel:\+5521(?:998543141|995209339)$/.test(href);
      const cta = a.matches('.btn,.button,.seo-button,.service-row,.work-actions a,.projects-heading a,.seo-service-grid a,.work-gallery-link');
      if (!whatsapp && !phone && !cta) return;
      const position = a.closest('footer') ? 'footer' : a.closest('header') ? 'header' :
        a.closest('.closing,.cta') ? 'closing' : a.closest('.hero,.seo-hero,.page-hero') ? 'hero' :
        a.closest('.projects,.photo-portfolio') ? 'portfolio' : a.closest('.services,.seo-service-links') ? 'services' : 'content';
      const label = (a.querySelector('h3,strong')?.textContent || a.textContent).replace(/\s+/g,' ').replace(/\s*\+\s*$/,'').trim().slice(0,100);
      const intent = /solicitar or[cç]amento/i.test(label) ? 'quote' : whatsapp || phone || href === '#contato' ? 'contact' : 'explore';
      const destination = whatsapp ? 'whatsapp' : phone ? 'phone' : href.split(/[?#]/)[0].replace(/\.html$/,'') || 'section';
      const project = a.matches('.work-gallery-link') ? a.closest('.work')?.querySelector('h3')?.textContent.trim() || '' : '';
      const data = {cta_id: [page,position,slug(label),...(project ? [slug(project)] : [])].join('_'),cta_text:label,cta_position:position,cta_intent:intent,target_page:destination,...(project ? {project_name:project} : {})};
      // Um clique corresponde a um único evento comercial; orçamento é um parâmetro.
      emit(whatsapp ? 'click_whatsapp' : phone ? 'click_phone' : 'click_cta', data);
    });
    // Não envia texto digitado na busca: pode conter informação pessoal.
    const search = document.querySelector('#obra-search');
    let searchTimer;
    search?.addEventListener('input', () => {
      clearTimeout(searchTimer);
      if (allowed() && search.value.trim()) searchTimer = setTimeout(() => {
        if (search.value.trim()) emit('search_project');
      }, 700);
    });

  }
  window.StagnumPrivacy = Object.freeze({
    getConsent: () => parseConsent(),
    getVisitorId: () => parseConsent()?.analytics ? getCookie(VISITOR_COOKIE) && decodeURIComponent(getCookie(VISITOR_COOKIE)) : null,
    openPreferences
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();
})();
