// Adds "Phone Subtitles" to the signed-in user's menus in Jellyfin's web app.
(() => {
  'use strict';
  const setup = new URL('../PhoneSubs/setup', document.baseURI).href;
  const PHONE = 'M17 1.01 7 1c-1.1 0-2 .9-2 2v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99M17 19H7V5h10z';

  function insert(near, label) {
    const link = near.cloneNode(true);
    link.classList.remove('lnkSubtitlePreferences', 'lnkUserProfile');
    link.classList.add('lnkPhoneSubtitles');
    link.href = setup;
    link.querySelector(label).textContent = 'Phone Subtitles';
    near.after(link);
    return link;
  }

  // The dropdown under the profile picture (Jellyfin 12's default layout).
  function addToDropdown() {
    const near = document.querySelector('#app-user-menu a[href^="#/mypreferencesmenu"]');
    if (!near || near.parentNode.querySelector('.lnkPhoneSubtitles')) return;
    const path = insert(near, '.MuiListItemText-primary').querySelector('svg path');
    if (path) path.setAttribute('d', PHONE);
  }

  // The settings page, which the profile picture opens directly in the older layout.
  function addToSettings() {
    const page = document.querySelector('#myPreferencesMenuPage:not(.hide)');
    if (!page || page.querySelector('.lnkPhoneSubtitles')) return;
    const near = page.querySelector('.lnkSubtitlePreferences') || page.querySelector('.lnkUserProfile');
    if (!near) return;

    // An admin can open another user's settings here, but the setup page is always for the signed-in user.
    const shown = /[?&]userId=([^&]+)/i.exec(near.getAttribute('href') || '');
    const me = window.ApiClient && window.ApiClient.getCurrentUserId && window.ApiClient.getCurrentUserId();
    if (shown && me && shown[1] !== me) return;

    const icon = insert(near, '.listItemBodyText').querySelector('.listItemIcon');
    if (icon) { icon.classList.remove('closed_caption', 'person'); icon.classList.add('smartphone'); }
  }

  const add = () => { addToDropdown(); addToSettings(); };
  new MutationObserver(add).observe(document.body, { childList: true, subtree: true });
  add();
})();
