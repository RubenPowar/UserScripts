// ==UserScript==
// @name         CamelButton
// @version      1.2
// @description  Adds a 🐪 button next to Amazon prices that opens the product on CamelCamelCamel
// @author       Ruben
// @match        *://*.amazon.co.uk/*
// @match        *://*.amazon.com/*
// @match        *://*.amazon.de/*
// @match        *://*.amazon.fr/*
// @match        *://*.amazon.es/*
// @match        *://*.amazon.it/*
// @match        *://*.amazon.ca/*
// @match        *://*.amazon.com.au/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  // Amazon's price containers, newest layout first.
  const PRICES = [
    '#corePrice_feature_div .a-price .a-offscreen',
    '#price_inside_buybox',
    '#priceblock_ourprice',
    '#priceblock_dealprice',
    '.a-price.aok-align-center .a-offscreen',
    '#apex_offerDisplay_desktop .a-price',
    '#corePriceDisplay_desktop_feature_div .a-price',
  ];

  // CamelCamelCamel has a site per Amazon country: uk., de., fr. and so on.
  const country = location.hostname.split('amazon.')[1];
  const camel = { 'com': '', 'co.uk': 'uk.', 'com.au': 'au.' }[country] ?? `${country}.`;

  const style = document.createElement('style');
  style.textContent = `
    #ccc-camel-btn {
      display: inline-flex; position: relative; top: -2px;
      margin-left: 8px; padding: 2px 5px; border-radius: 6px;
      font-size: 22px; line-height: 1; vertical-align: middle;
      text-decoration: none; transition: background 0.15s ease;
    }
    #ccc-camel-btn:hover { background: rgba(0,0,0,0.07); }
  `;
  document.head.appendChild(style);

  // Amazon loads the price late, and swaps the product without loading a new
  // page when you pick another colour or size. So keep checking that there is
  // a button and that it's for the product now in the address.
  function update() {
    const asin = location.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/)?.[1];
    let btn = document.getElementById('ccc-camel-btn');
    if (btn && btn.dataset.asin === asin) return;
    btn?.remove();
    if (!asin) return;

    const price = PRICES.map(sel => document.querySelector(sel)).find(Boolean);
    if (!price) return;

    btn = document.createElement('a');
    btn.id = 'ccc-camel-btn';
    btn.dataset.asin = asin;
    btn.href = `https://${camel}camelcamelcamel.com/product/${asin}`;
    btn.target = '_blank';
    btn.rel = 'noopener noreferrer';
    btn.title = 'View price history on CamelCamelCamel';
    btn.textContent = '🐪';
    (price.closest('.a-price') || price).insertAdjacentElement('afterend', btn);
  }

  update();
  setInterval(update, 500);
})();
