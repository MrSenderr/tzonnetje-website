/* Telt bezoeken aan de website (31 december 2026).
 *
 * De server telt ook robots mee; dit draait alleen als de pagina echt in een
 * browser opent. Een bezoek is een willekeurig nummer dat de browser vergeet
 * zodra het tabblad sluit: geen naam, geen cookie. Er gaat alleen mee welke
 * pagina het is, nooit wat er verder in het adres staat. Te zien in de
 * beheerapp onder De zaak → Server → Bezoeken; de controle staat in de
 * databasefunctie site_bezoek_melden (repo boskma-foodservice).
 *
 * Een nieuwe pagina op de site moet ook in die functie staan, anders telt hij
 * niet mee. Tellen mag de site nooit hinderen: het faalt stil. */
(function () {
  try {
    if (!/^(www\.)?snackerietzonnetje\.nl$/.test(location.hostname) || navigator.webdriver) return;
    // De server geeft contact.html ook zonder .html; dat is dezelfde pagina.
    const pad = location.pathname;
    const pagina = pad === '/' || pad === '/index.html' ? '/' : pad.endsWith('.html') ? pad : `${pad}.html`;
    let sessie = sessionStorage.getItem('zonnetje.bezoek');
    if (!sessie) {
      sessie = crypto.randomUUID();
      sessionStorage.setItem('zonnetje.bezoek', sessie);
    }
    fetch('https://xukzumqddeateztmjpzf.supabase.co/rest/v1/rpc/site_bezoek_melden', {
      method: 'POST',
      // De publieke sleutel: geeft alleen toegang tot wat voor iedereen open staat.
      headers: { apikey: 'sb_publishable_xlhdyoQLmHy_hMAHaijaWw_sRYejifx', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_site: 'website', p_sessie: sessie, p_pagina: pagina,
      }),
      keepalive: true,
    }).catch(() => {});
  } catch { /* geen opslag of een oude browser: dan telt dit bezoek niet */ }
})();
